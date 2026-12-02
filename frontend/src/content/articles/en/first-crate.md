---
title: "Your first Rust project with Cargo"
description: "Start with a tiny command-line greeting, then make the compiler part of your editing loop."
date: "2026-12-02"
category: "Field guide"
author: "Rust Cameroon"
---

With Rust and Cargo installed, open a terminal in the directory where you keep your projects.

```sh
cargo new bonjour
cd bonjour
cargo run
```

Cargo creates a package manifest and a small program in `src/main.rs`. Open that file and change the greeting inside `println!` to a message in a language you speak. Run it again to see your edit.

## Let the compiler help

Remove the closing parenthesis from the greeting and run `cargo check`. Read the first diagnostic, repair the line, and check again. This gives you a quick feedback loop without building the final executable.

For the next exercise, follow [the Rust Book](https://doc.rust-lang.org/book/) and turn your greeting into a program that asks for a name.
