// The whole Rust side of an app that uses the settings screen is two plugins:
//
//     tauri::Builder::default()
//         .plugin(tauri_plugin_http::init())
//         .plugin(tauri_plugin_ai_sdk_catalog::init())
//
// Everything else in this file is for trying the example safely: files of its
// own instead of the real ones, and a way to check itself with nobody at the
// screen.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::Manager;
use tauri_plugin_ai_sdk_catalog::{Builder as Catalog, KeyStore};

/// How this run was started, for the page.
#[derive(Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
struct Mode {
    /// The real places, the system keychain and the vendors' real endpoints.
    real: bool,
    /// Nobody is at the screen: the page runs its checks and reports.
    self_check: bool,
}

/// One check the page made.
#[derive(Deserialize)]
struct Line {
    ok: bool,
    text: String,
}

#[tauri::command]
fn mode(how: tauri::State<'_, Mode>) -> Mode {
    *how
}

/// Prints one check's outcome as soon as the page has it, so a check that
/// never ends shows which it is.
#[tauri::command]
fn self_check_line(line: Line) {
    println!(
        "{} {}",
        if line.ok { "ok    " } else { "FAILED" },
        line.text
    );
}

/// Counts the page's checks and ends the app with its verdict.
#[tauri::command]
fn self_check_done(app: tauri::AppHandle, lines: Vec<Line>) {
    let failed = lines.iter().filter(|line| !line.ok).count();
    println!("{} checks, {failed} failed", lines.len());
    app.exit(if failed == 0 { 0 } else { 1 });
}

fn main() {
    // --real              the real places and the system keychain, as a real app has them
    // --self-check <dir>  files in <dir>, no window: run the checks and quit
    // otherwise           files in `.sandbox/` beside the example, keys in a file there
    let args: Vec<String> = std::env::args().collect();
    let real = args.iter().any(|arg| arg == "--real");
    let self_check = args
        .iter()
        .position(|arg| arg == "--self-check")
        .and_then(|at| args.get(at + 1))
        .map(PathBuf::from);
    let sandbox = self_check
        .clone()
        .unwrap_or_else(|| PathBuf::from(env!("CARGO_MANIFEST_DIR")).with_file_name(".sandbox"));
    let catalog = if real {
        Catalog::new()
    } else {
        Catalog::new()
            .app_dir(sandbox.join("app"))
            .key_store(KeyStore::File)
    };
    let how = Mode {
        real,
        self_check: self_check.is_some(),
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .plugin(catalog.build())
        .manage(how)
        .invoke_handler(tauri::generate_handler![
            mode,
            self_check_line,
            self_check_done
        ])
        .setup(move |app| {
            // The window starts hidden (tauri.conf.json) and is shown here, unless
            // nobody is to look at it.
            if !how.self_check
                && let Some(window) = app.get_webview_window("main")
            {
                window.show()?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("the example could not start");
}
