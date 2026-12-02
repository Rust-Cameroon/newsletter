---
title: "À qui appartient cette chaîne ?"
description: "Une expérience sur les emprunts avec un message du compilateur et une petite modification."
date: "2026-12-02"
category: "Notes Rust"
author: "Rust Cameroon"
---

Créez une chaîne et passez-la à une fonction qui prend un `String`. Essayez ensuite de l’afficher une seconde fois. Le compilateur indique que la valeur a été déplacée car la fonction possède désormais la chaîne.

## Emprunter le texte

```rust
fn greet(name: &str) {
    println!("Bonjour, {name}!");
}

fn main() {
    let name = String::from("Douala");
    greet(&name);
    println!("{name}");
}
```

Une référence partagée permet à la fonction de lire le texte. Le code appelant conserve la propriété de la chaîne.
