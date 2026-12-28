mod files;

use tauri::webview::PageLoadEvent;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();

    // Una sola ventana: dos copias abiertas podrían pisarse los cambios
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        use tauri::Manager;
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.unminimize();
            let _ = window.set_focus();
        }
    }));

    builder
        .plugin(tauri_plugin_dialog::init())
        // Solo se usa desde Rust: la interfaz no tiene permiso para leer ni escribir archivos
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            files::export_file,
            files::write_backup
        ])
        // La ventana nace oculta y aparece ya pintada, sin destello inicial
        .on_page_load(|webview, payload| {
            if payload.event() == PageLoadEvent::Finished {
                #[cfg(desktop)]
                let _ = webview.window().show();
                #[cfg(mobile)]
                let _ = webview;
            }
        })
        .run(tauri::generate_context!())
        .expect("no se pudo iniciar Multinote");
}
