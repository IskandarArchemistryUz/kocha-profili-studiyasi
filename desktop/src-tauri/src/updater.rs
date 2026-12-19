use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_updater::UpdaterExt;

use crate::i18n::Language;

pub async fn check_for_update(app: AppHandle, language: Language) {
    let Ok(updater) = app.updater() else {
        return;
    };
    if let Ok(Some(_)) = updater.check().await {
        let _ = open_update_window(&app, language);
    }
}

fn open_update_window(app: &AppHandle, language: Language) -> tauri::Result<()> {
    if app.get_webview_window("update").is_some() {
        return Ok(());
    }
    WebviewWindowBuilder::new(
        app,
        "update",
        WebviewUrl::App(format!("update.html?lang={}", language.code()).into()),
    )
    .title("Archemistry Lab")
    .inner_size(420.0, 235.0)
    .resizable(false)
    .build()?;
    Ok(())
}

pub async fn install_update(app: AppHandle) -> Result<(), String> {
    let update = app
        .updater()
        .map_err(|error| error.to_string())?
        .check()
        .await
        .map_err(|error| error.to_string())?
        .ok_or_else(|| "Yangi versiya topilmadi.".to_owned())?;
    update
        .download_and_install(|_, _| {}, || {})
        .await
        .map_err(|error| error.to_string())?;
    app.restart();
}
