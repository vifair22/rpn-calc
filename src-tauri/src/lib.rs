mod commands;
mod math;
mod menu;
mod state;
mod update;

use std::sync::Mutex;

use tauri::Manager;

use crate::commands::{apply, clear, pop, push, swap, unary};
#[cfg(desktop)]
use crate::menu::show_context_menu;
use crate::state::AppState;
use crate::update::check_for_app_update;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .setup(|app| {
            #[cfg(desktop)]
            menu::setup_menu(app)?;
            #[cfg(not(target_os = "ios"))]
            if let Some(window) = app.get_webview_window("main") {
                let window = window.clone();
                tauri::async_runtime::spawn(async move {
                    check_for_app_update(window).await;
                });
            }
            Ok(())
        })
        .manage(AppState {
            stack: Mutex::new(Vec::new()),
        });
    #[cfg(desktop)]
    let builder = builder.on_menu_event(menu::handle_menu_event);
    #[cfg(desktop)]
    let builder =
        builder.invoke_handler(tauri::generate_handler![
            push, pop, clear, apply, swap, unary, show_context_menu
        ]);
    #[cfg(not(desktop))]
    let builder =
        builder.invoke_handler(tauri::generate_handler![push, pop, clear, apply, swap, unary]);
    builder
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
