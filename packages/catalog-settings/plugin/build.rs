//! Writes the permission of each command, for an app's capability files.

const COMMANDS: &[&str] = &["load", "save", "lookup", "set_key", "open_docs"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS).build();
}
