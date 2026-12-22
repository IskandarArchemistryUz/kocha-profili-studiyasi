mod downloads;
mod i18n;
mod nav;
mod offline;
mod updater;

use tauri::{
    webview::NewWindowResponse, AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};
use tauri_plugin_opener::OpenerExt;

const MAIN_WINDOW: &str = "main";

/// Har sahifa yuklanishidan oldin: sayt desktopda ekanini biladi (window.__ARCHEMISTRY_DESKTOP__),
/// tanishtiruv (marketing) sahifasi desktopda ochilmaydi — darhol «Loyihalarim» (/app/) ga.
const DESKTOP_INIT: &str = concat!(
    "window.__ARCHEMISTRY_DESKTOP__ = Object.freeze({ version: '",
    env!("CARGO_PKG_VERSION"),
    "' });",
    "(function(){var l=location;if(/(^|\\.)archemistry\\.uz$/.test(l.hostname)&&(l.pathname==='/'||l.pathname==='/index.html')){l.replace('/app/');}})();"
);

fn move_main_to(window: &WebviewWindow, url: &url::Url) -> tauri::Result<()> {
    window.eval(format!("window.location.replace({:?});", url.as_str()))
}

fn show_offline(window: &WebviewWindow, language: i18n::Language) -> tauri::Result<()> {
    // Windows (WebView2) da ilova sahifalari http://tauri.localhost, macOS/Linux da tauri://localhost.
    let base = if cfg!(windows) { "http://tauri.localhost" } else { "tauri://localhost" };
    window.eval(format!(
        "window.location.replace({:?});",
        format!("{base}/offline.html?lang={}", language.code())
    ))
}

async fn open_lab_or_offline(window: WebviewWindow, lab_url: url::Url, language: i18n::Language) {
    if offline::lab_is_reachable(&lab_url).await {
        let _ = move_main_to(&window, &lab_url);
    } else {
        let _ = show_offline(&window, language);
    }
    // The native window is created hidden. By the time it is shown, the local
    // splash has already been replaced with either the Lab or offline page.
    let _ = window.show();
}

fn local_app_page(window: &WebviewWindow, expected_page: &str) -> Result<(), String> {
    let url = window.url().map_err(|error| error.to_string())?;
    let local_protocol = (url.scheme() == "tauri" && url.host_str() == Some("localhost"))
        || (url.scheme() == "https" && url.host_str() == Some("tauri.localhost"));
    if local_protocol && url.path().ends_with(expected_page) {
        Ok(())
    } else {
        Err("Bu buyruq faqat ilovaning mahalliy sahifasida ishlaydi.".to_owned())
    }
}

#[tauri::command]
async fn retry_connection( window: WebviewWindow) -> Result<(), String> {
    local_app_page(&window, "/offline.html")?;
    let lab_url = nav::configured_lab_url(std::env::var("LAB_URL").ok().as_deref());
    open_lab_or_offline(window, lab_url, i18n::system_language()).await;
    Ok(())
}

#[tauri::command]
async fn install_update(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    local_app_page(&window, "/update.html")?;
    updater::install_update(app).await
}

pub fn run() {
    tauri::Builder::default()
        .manage(downloads::DownloadState::default())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .invoke_handler(tauri::generate_handler![retry_connection, install_update])
        .setup(|app| {
            let language = i18n::system_language();
            let lab_url = nav::configured_lab_url(std::env::var("LAB_URL").ok().as_deref());
            let nav_url = lab_url.clone();
            let initial_lab_url = lab_url.clone();
            let opener = app.handle().clone();
            let new_window_opener = app.handle().clone();
            let window = WebviewWindowBuilder::new(app, MAIN_WINDOW, WebviewUrl::App("splash.html".into()))
                .title("Archemistry Lab")
                .inner_size(1280.0, 800.0)
                .min_inner_size(1024.0, 640.0)
                .visible(false)
                .initialization_script(DESKTOP_INIT)
                .on_navigation(move |url| {
                    if nav::is_allowed_navigation(url, &nav_url) {
                        // Ish jarayonida fon tekshiruvi yoʻq: soxta «oflayn» saqlanmagan ishni yopib yuborardi.
                        true
                    } else {
                        let _ = opener.opener().open_url(url.as_str(), None::<&str>);
                        false
                    }
                })
                .on_new_window(move |url, _features| {
                    if nav::is_allowed_navigation(&url, &lab_url) {
                        return NewWindowResponse::Allow;
                    }
                    let _ = new_window_opener.opener().open_url(url.as_str(), None::<&str>);
                    NewWindowResponse::Deny
                })
                .on_download(downloads::handle_download)
                .build()?;

            tauri::async_runtime::spawn(open_lab_or_offline(window, initial_lab_url, language));
            let update_app = app.handle().clone();
            tauri::async_runtime::spawn(async move { updater::check_for_update(update_app, language).await });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Archemistry Lab ishga tushmadi");
}
