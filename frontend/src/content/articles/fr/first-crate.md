---
title: "Votre premier projet Rust avec Cargo"
description: "Écrivez une petite application en ligne de commande et prenez le compilateur comme guide."
date: "2026-12-02"
category: "Guide pratique"
author: "Rust Cameroon"
---

Une fois Rust et Cargo installés, ouvrez un terminal dans le dossier de vos projets.

```sh
cargo new bonjour
cd bonjour
cargo run
```

Cargo crée un manifeste et un programme dans `src/main.rs`. Remplacez le texte de `println!` par une salutation dans une langue que vous parlez. Relancez le programme.

## Écouter le compilateur

Retirez la parenthèse fermante de la salutation et lancez `cargo check`. Lisez le premier diagnostic, corrigez la ligne et vérifiez à nouveau.

Poursuivez avec [le livre Rust](https://doc.rust-lang.org/book/) et adaptez votre programme pour demander un prénom.
