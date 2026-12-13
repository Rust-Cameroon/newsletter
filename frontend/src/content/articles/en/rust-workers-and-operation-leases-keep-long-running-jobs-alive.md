---
title: "Rust Workers and Operation Leases: Keep Long Running Jobs Alive"
description: >-
  A hands-on guide to durable background operations, worker wakeups, lease
  expiry, and recovery. The complete Rust example below runs on your laptop.


  A browser sends a request. A server replies. That model is enough for a fast database read or a small update. It becomes awkward when the request starts a cloud instance, imports a large file, or waits for another service. The client may disconnect, the reverse proxy may time out, or the server may restart. Keeping the HTTP connection open does not make the work durable.
date: 2026-12-13T21:59:00.000+01:00
image: frontend/public/uploads/screenshot-2026-12-13-at-22.21.46.png
category: Server Design
author: Christian Yemele
---
A background operation changes the contract. The server records what the user asked for and returns an operation ID immediately. A worker reads that record and performs the slow steps. The client checks `GET /operations/{id}` for progress. The operation record survives a process restart.

```text
Client --POST--> API --insert queued--> Database
   |              |                       ^
   +--202 + id----+                       | claim/checkpoint
                                           |
                                   Worker A or Worker B
Client --GET /operations/id--------------> API reads database
```

## When is this useful?

Use this pattern when work can outlive an HTTP request, must survive a crash, or can be picked up by another process. Provisioning, media conversion, imports, email delivery, and deployment steps are common examples. A direct call remains simpler for short work that finishes reliably within the request deadline. A lease adds coordination and recovery; it does not make every job faster or guarantee that an external side effect happens exactly once.

The durable operation has a **state** (`queued`, `running`, or `succeeded`), a **step** to resume from, and a temporary **lease**. The lease records an owner, a fresh token, and an expiry. Claiming is atomic: two workers cannot claim the same available operation at the same instant. The worker renews its lease while it works. If it dies, the expiry passes and another worker may claim the same operation at its saved step.

A stopped worker can also wake up late. Its old token must fail every progress update. This is why checking only the worker name is insufficient. The token changes on each claim, even when a process reuses its name.

## Build the small Rust project

The example uses SQLite so it needs no separate database server. It has two worker threads and a small HTTP server. Run these commands in a new directory:

```rust
cargo new operation-leases-demo
cd operation-leases-demo
cargo add rusqlite@0.32 --features bundled
```

Replace \`src/main.rs\` with the following complete program. If you have the OpenFlows source checkout, the same file is at \`examples/operation-leases-demo/src/main.rs\`.

````
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use std::{
    env,
    io::{Read, Write},
    net::{TcpListener, TcpStream},
    sync::{Arc, Condvar, Mutex},
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};

const LEASE_SECS: i64 = 3;
type Result<T> = std::result::Result<T, Box<dyn std::error::Error + Send + Sync>>;

fn now() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_secs() as i64
}
fn db(path: &str) -> Result<Connection> {
    let c = Connection::open(path)?;
    c.busy_timeout(Duration::from_secs(5))?;
    c.execute_batch(
        "PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS operations (
          id INTEGER PRIMARY KEY, state TEXT NOT NULL DEFAULT 'queued',
          step INTEGER NOT NULL DEFAULT 0, owner TEXT, token INTEGER NOT NULL DEFAULT 0,
          expires_at INTEGER, attempts INTEGER NOT NULL DEFAULT 0
        );",
    )?;
    Ok(c)
}

#[derive(Debug, Clone)]
struct Claim {
    id: i64,
    step: i64,
    token: i64,
}

fn claim(c: &mut Connection, owner: &str) -> Result<Option<Claim>> {
    let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let found: Option<(i64, i64, i64)> = tx
        .query_row(
            "SELECT id, step, token FROM operations
         WHERE state IN ('queued','running') AND (expires_at IS NULL OR expires_at <= ?1)
         ORDER BY id LIMIT 1",
            [now()],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )
        .optional()?;
    let result = if let Some((id, step, old_token)) = found {
        let token = old_token + 1;
        tx.execute(
            "UPDATE operations SET state='running', owner=?1, token=?2,
                    expires_at=?3, attempts=attempts+1 WHERE id=?4",
            params![owner, token, now() + LEASE_SECS, id],
        )?;
        Some(Claim { id, step, token })
    } else {
        None
    };
    tx.commit()?;
    Ok(result)
}

fn heartbeat(c: &Connection, owner: &str, job: &Claim) -> Result<bool> {
    Ok(c.execute(
        "UPDATE operations SET expires_at=?1 WHERE id=?2 AND owner=?3
                  AND token=?4 AND state='running' AND expires_at>?5",
        params![now() + LEASE_SECS, job.id, owner, job.token, now()],
    )? == 1)
}

fn checkpoint(c: &Connection, owner: &str, job: &Claim, next: i64) -> Result<bool> {
    Ok(c.execute(
        "UPDATE operations SET step=?1, state=CASE WHEN ?1=3 THEN 'succeeded' ELSE 'running' END,
                  owner=CASE WHEN ?1=3 THEN NULL ELSE owner END,
                  expires_at=CASE WHEN ?1=3 THEN NULL ELSE expires_at END
                  WHERE id=?2 AND owner=?3 AND token=?4 AND state='running'
                  AND expires_at>?5 AND step=?6",
        params![next, job.id, owner, job.token, now(), job.step],
    )? == 1)
}

fn worker(path: String, owner: String, wake: Arc<(Mutex<u64>, Condvar)>) -> Result<()> {
    let mut c = db(&path)?;
    loop {
        if let Some(mut job) = claim(&mut c, &owner)? {
            println!(
                "{owner} claimed {} at step {} (token {})",
                job.id, job.step, job.token
            );
            while job.step < 3 {
                // Each step represents an idempotent action. A real adapter should
                // look up its stable action ID before repeating an external call.
                for _ in 0..4 {
                    thread::sleep(Duration::from_secs(1));
                    if !heartbeat(&c, &owner, &job)? {
                        println!("{owner} lost lease for {}", job.id);
                        break;
                    }
                }
                if !heartbeat(&c, &owner, &job)? {
                    break;
                }
                let next = job.step + 1;
                if !checkpoint(&c, &owner, &job, next)? {
                    break;
                }
                println!("{owner} saved operation {} step {next}/3", job.id);
                job.step = next;
            }
        } else {
            // Notification lowers latency; timeout still finds expired leases
            // after a process dies or a notification is missed.
            let (lock, cv) = &*wake;
            let generation = lock.lock().unwrap();
            let observed = *generation;
            drop(
                cv.wait_timeout_while(generation, Duration::from_secs(1), |g| *g == observed)
                    .unwrap(),
            );
        }
    }
}

fn respond(mut stream: TcpStream, path: &str, wake: &Arc<(Mutex<u64>, Condvar)>) -> Result<()> {
    stream.set_read_timeout(Some(Duration::from_secs(2)))?;
    let mut input = [0u8; 4096];
    let n = stream.read(&mut input)?;
    let first = String::from_utf8_lossy(&input[..n]);
    let route = first.lines().next().unwrap_or("");
    let c = db(path)?;
    let (status, body) = if route == "POST /operations HTTP/1.1"
        || route == "POST /operations HTTP/1.0"
    {
        c.execute("INSERT INTO operations DEFAULT VALUES", [])?;
        let id = c.last_insert_rowid();
        let (lock, cv) = &**wake;
        *lock.lock().unwrap() += 1;
        cv.notify_all();
        (
            "202 Accepted",
            format!("{{\"id\":{id},\"state\":\"queued\"}}"),
        )
    } else if let Some(id) = route
        .strip_prefix("GET /operations/")
        .and_then(|s| s.split_whitespace().next())
        .and_then(|s| s.parse::<i64>().ok())
    {
        let row: Option<(String, i64, i64)> = c
            .query_row(
                "SELECT state, step, attempts FROM operations WHERE id=?1",
                [id],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )
            .optional()?;
        match row {
            Some((state, step, attempts)) => (
                "200 OK",
                format!(
                    "{{\"id\":{id},\"state\":\"{state}\",\"step\":{step},\"attempts\":{attempts}}}"
                ),
            ),
            None => ("404 Not Found", "{\"error\":\"not found\"}".to_string()),
        }
    } else {
        ("404 Not Found", "{\"error\":\"not found\"}".to_string())
    };
    write!(stream, "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len())?;
    Ok(())
}

fn main() -> Result<()> {
    let path = env::args().nth(1).unwrap_or_else(|| "operations.db".into());
    db(&path)?;
    let wake = Arc::new((Mutex::new(0), Condvar::new()));
    for i in 0..2 {
        let (path, wake) = (path.clone(), wake.clone());
        thread::spawn(move || {
            if let Err(e) = worker(path, format!("worker-{i}"), wake) {
                eprintln!("worker failed: {e}");
            }
        });
    }
    let listener = TcpListener::bind("127.0.0.1:37891")?;
    println!("listening on http://127.0.0.1:37891; database: {path}");
    for stream in listener.incoming() {
        let (stream, path, wake) = (stream?, path.clone(), wake.clone());
        thread::spawn(move || {
            if let Err(e) = respond(stream, &path, &wake) {
                eprintln!("request failed: {e}");
            }
        });
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn expired_claim_rejects_stale_worker_and_resumes_step() -> Result<()> {
        let path = format!(
            "{}/lease-test-{}.db",
            env::temp_dir().display(),
            std::process::id()
        );
        let mut c = db(&path)?;
        c.execute("INSERT INTO operations DEFAULT VALUES", [])?;
        let a = claim(&mut c, "a")?.unwrap();
        assert!(claim(&mut c, "b")?.is_none());
        assert!(checkpoint(&c, "a", &a, 1)?);
        c.execute("UPDATE operations SET expires_at=0 WHERE id=?1", [a.id])?;
        let b = claim(&mut c, "b")?.unwrap();
        assert_eq!(b.step, 1);
        assert_ne!(a.token, b.token);
        assert!(!checkpoint(&c, "a", &a, 2)?);
        assert!(checkpoint(&c, "b", &b, 2)?);
        drop(c);
        let _ = std::fs::remove_file(&path);
        Ok(())
    }
}
```
````

```
cargo run
```

```
curl -i -X POST http://127.0.0.1:37891/operations
curl http://127.0.0.1:37891/operations/1
```

The POST returns `202 Accepted` with an ID. The GET response starts as `queued` or `running`, then reaches `succeeded` with `step: 3`. Each step takes about four seconds so you can see the transitions. The `attempts` field counts claims, including recovery claims.

## How the workers wake up

After the POST inserts a row, the server increments a shared generation counter and calls `Condvar::notify_all()`. Both workers are allowed to wake, but the SQLite `IMMEDIATE` transaction serializes claims; only one gets that row. A notification is a speed hint, not the durable queue. The workers also wake every second and scan the database. That periodic scan finds operations after a missed notification or after a crashed process is restarted. In a multi-instance deployment, a local condition variable only wakes threads in one process. You still need polling or a shared notification service.

The claim transaction is short. It selects an eligible row, changes its state to `running`, sets `owner`, increments `token`, and sets `expires_at`. It commits before the slow work begins. A database transaction must not stay open during the external action.

## Watch recovery happen

Start the server and POST an operation. Wait until its GET response says `step: 1`, then stop the server with Ctrl-C before step 3. Restart `cargo run` using the same `operations.db` file. After the three-second lease expires, a worker claims the `running` operation again. It starts from saved step 1, not step 0. The terminal shows a new token and the GET response shows `attempts: 2`.

The included test makes the critical race deterministic:

```
cargo test
```
It gives worker A a claim, saves step 1, expires that claim, and gives worker B a fresh claim. A's stale checkpoint is rejected while B's succeeds. The database update checks owner, token, expiry, and expected step; zero updated rows means the caller lost authority.

## What this example simplifies

The three steps only sleep. Real work may call a cloud API or send a payment. A crash can happen **after** the remote action succeeds but **before** the step is saved. Repeating that call could duplicate the side effect. Give each logical step a stable action ID, such as `operation-42:create-resource`. On retry, ask the provider whether that action already happened, or use its idempotency-key feature. The claim token changes on recovery; the action ID stays the same. For non-idempotent external APIs, design a reconciliation path before enabling automatic retries.

This demo also omits request idempotency keys, failure and retry states, backoff, authentication, and separate worker processes. These belong in a production service. A repeated POST can create a second operation; an idempotency key and unique database constraint can make repeated client requests return the original ID. A failed step should record an error and a `retry_at` time, while terminal failures should stop being claimed.

OpenFlows uses this same architecture at larger scale: PostgreSQL operations, typed operation kinds, `FOR UPDATE SKIP LOCKED` for concurrent claims, 30-second leases, 10-second heartbeats, and a per-claim token checked on updates. Its provisioning workers poll for work and resume eligible operations after lease expiry. The local condition-variable wakeup in this teaching example illustrates an optional latency improvement; the durable database record and polling are what make recovery possible.

The useful mental model is simple: **HTTP accepts the intent; the database remembers it; a leased worker advances it; checkpoints let another worker continue.**
