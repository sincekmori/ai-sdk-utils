const COMMANDS: &[&str] = &["load", "save", "lookup", "set_key"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS).build();
}
