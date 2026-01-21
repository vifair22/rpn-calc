#[cfg(desktop)]
use tauri::menu::{
    AboutMetadata, ContextMenu, MenuBuilder, MenuEvent, MenuItem, PredefinedMenuItem,
    SubmenuBuilder,
};
#[cfg(desktop)]
use tauri::{App, AppHandle, Emitter, LogicalPosition, Manager, Position, Window};

#[cfg(desktop)]
#[tauri::command]
pub(crate) fn show_context_menu(
    window: Window,
    x: f64,
    y: f64,
    can_cut: bool,
    can_copy: bool,
    can_paste: bool,
) -> Result<(), String> {
    let handle = window.app_handle();
    let cut_item =
        MenuItem::with_id(handle, "context_cut", "Cut", can_cut, None::<&str>)
            .map_err(|err| err.to_string())?;
    let copy_item =
        MenuItem::with_id(handle, "context_copy", "Copy", can_copy, None::<&str>)
            .map_err(|err| err.to_string())?;
    let paste_item =
        MenuItem::with_id(handle, "context_paste", "Paste", can_paste, None::<&str>)
            .map_err(|err| err.to_string())?;
    let menu = MenuBuilder::new(handle)
        .items(&[&cut_item, &copy_item, &paste_item])
        .build()
        .map_err(|err| err.to_string())?;
    menu
        .popup_at(window, Position::Logical(LogicalPosition::new(x, y)))
        .map_err(|err| err.to_string())
}

#[cfg(desktop)]
pub(crate) fn handle_menu_event(app: &AppHandle, event: MenuEvent) {
    let action = if event.id() == "context_cut" {
        "cut"
    } else if event.id() == "context_copy" {
        "copy"
    } else if event.id() == "context_paste" {
        "paste"
    } else {
        return;
    };
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.emit("context_menu_action", action);
    }
}

#[cfg(desktop)]
pub(crate) fn setup_menu(app: &App) -> tauri::Result<()> {
    if cfg!(debug_assertions) {
        return Ok(());
    }
    let handle = app.handle();
    let about = PredefinedMenuItem::about(handle, Some("RPN Calc"), Some(AboutMetadata::default()))?;
    let quit = PredefinedMenuItem::quit(handle, Some("Quit"))?;
    let app_menu = SubmenuBuilder::new(handle, "RPN Calc")
        .item(&about)
        .separator()
        .item(&quit)
        .build()?;
    let edit_menu = SubmenuBuilder::new(handle, "Edit")
        .cut()
        .copy()
        .paste()
        .build()?;
    let menu = MenuBuilder::new(handle)
        .items(&[&app_menu, &edit_menu])
        .build()?;
    app.set_menu(menu)?;
    Ok(())
}
