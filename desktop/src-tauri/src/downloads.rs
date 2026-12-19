use std::{
    collections::HashMap,
    fs,
    path::{Path, PathBuf},
    sync::{atomic::{AtomicU64, Ordering}, Mutex},
};

use tauri::{webview::DownloadEvent, Manager, Runtime, Webview};
use tauri_plugin_dialog::DialogExt;
use url::Url;

static NEXT_DOWNLOAD_ID: AtomicU64 = AtomicU64::new(0);

#[derive(Default)]
pub struct DownloadState {
    pending: Mutex<HashMap<PathBuf, String>>,
}

pub fn clean_file_name(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .map(|character| match character {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' | '\0' => '_',
            character if character.is_control() => '_',
            character => character,
        })
        .collect();
    let trimmed = cleaned.trim_matches(|c: char| c == '.' || c.is_whitespace());
    let safe = if trimmed.is_empty() { "archemistry-yuklama" } else { trimmed };
    let safe = escape_windows_reserved_name(safe);
    truncate_preserving_extension(&safe, 180)
}

fn escape_windows_reserved_name(name: &str) -> String {
    let (stem, extension) = split_extension(name);
    let device_name = stem
        .trim_end_matches(|c: char| c == '.' || c.is_whitespace())
        .to_ascii_uppercase();
    let reserved = matches!(device_name.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        || device_name
            .strip_prefix("COM")
            .or_else(|| device_name.strip_prefix("LPT"))
            .is_some_and(|number| matches!(number, "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9"));

    if reserved {
        format!("{stem}_{extension}")
    } else {
        name.to_owned()
    }
}

fn split_extension(name: &str) -> (&str, &str) {
    match name.rsplit_once('.') {
        Some((stem, extension)) if !stem.is_empty() && !extension.is_empty() => {
            (&name[..stem.len()], &name[stem.len()..])
        }
        _ => (name, ""),
    }
}

fn truncate_preserving_extension(name: &str, maximum_chars: usize) -> String {
    if name.chars().count() <= maximum_chars {
        return name.to_owned();
    }
    let (stem, extension) = split_extension(name);
    let extension_chars = extension.chars().count();
    if extension_chars >= maximum_chars {
        return extension.chars().take(maximum_chars).collect();
    }
    let stem_limit = maximum_chars - extension_chars;
    format!("{}{}", stem.chars().take(stem_limit).collect::<String>(), extension)
}

pub fn suggested_file_name(url: &Url, destination: &Path) -> String {
    destination
        .file_name()
        .and_then(|name| name.to_str())
        .or_else(|| url.path_segments().and_then(|mut parts| parts.next_back()))
        .map(clean_file_name)
        .filter(|name| !name.is_empty())
        .unwrap_or_else(|| "archemistry-yuklama".to_owned())
}

fn temporary_destination(name: &str) -> Option<PathBuf> {
    let directory = std::env::temp_dir().join("archemistry-lab-downloads");
    fs::create_dir_all(&directory).ok()?;
    let id = NEXT_DOWNLOAD_ID.fetch_add(1, Ordering::Relaxed);
    Some(directory.join(format!("{}-{}-{}", std::process::id(), id, name)))
}

/// The download callback runs on the webview's event path. It never blocks that
/// thread with a native dialog: WebView2 first writes to a temporary path, then
/// the Finished event opens an asynchronous save dialog and moves the completed
/// file on a worker thread. Cancelling the dialog removes the temporary file.
pub fn handle_download<R: Runtime>(webview: Webview<R>, event: DownloadEvent<'_>) -> bool {
    match event {
        DownloadEvent::Requested { url, destination } => {
            let name = suggested_file_name(&url, destination);
            let Some(temporary_path) = temporary_destination(&name) else {
                return false;
            };
            let state = webview.app_handle().state::<DownloadState>();
            let Ok(mut pending) = state.pending.lock() else {
                return false;
            };
            pending.insert(temporary_path.clone(), name);
            *destination = temporary_path;
            true
        }
        DownloadEvent::Finished { path, success, .. } => {
            let Some(temporary_path) = path else {
                return true;
            };
            // `Finished` may borrow its path in some Tauri 2 minor releases;
            // own it before the dialog callback and worker outlive this event.
            let temporary_path = temporary_path.to_path_buf();
            let name = webview
                .app_handle()
                .state::<DownloadState>()
                .pending
                .lock()
                .ok()
                .and_then(|mut pending| pending.remove(&temporary_path));
            if !success {
                let _ = fs::remove_file(&temporary_path);
                return true;
            }
            let Some(name) = name else {
                let _ = fs::remove_file(&temporary_path);
                return true;
            };
            webview.app_handle().dialog().file().set_file_name(name).save_file(move |selected| {
                let destination = selected.and_then(|file| file.into_path().ok());
                std::thread::spawn(move || match destination {
                    Some(destination) => move_completed_download(&temporary_path, &destination),
                    None => {
                        let _ = fs::remove_file(&temporary_path);
                    }
                });
            });
            true
        }
        _ => true,
    }
}

fn move_completed_download(source: &Path, destination: &Path) {
    if fs::rename(source, destination).is_err() && fs::copy(source, destination).is_ok() {
        let _ = fs::remove_file(source);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cleans_windows_file_name_characters() {
        assert_eq!(clean_file_name(" reja:<2026>.dxf "), "reja__2026_.dxf");
        assert_eq!(clean_file_name("..."), "archemistry-yuklama");
    }

    #[test]
    fn keeps_webview_download_name_for_blob_urls() {
        let url = Url::parse("blob:https://archemistry.uz/123").unwrap();
        assert_eq!(suggested_file_name(&url, Path::new("C:/Temp/master reja.obj")), "master reja.obj");
    }

    #[test]
    fn escapes_reserved_windows_device_names() {
        assert_eq!(clean_file_name("CON"), "CON_");
        assert_eq!(clean_file_name("nul.txt"), "nul_.txt");
        assert_eq!(clean_file_name("COM1.csv"), "COM1_.csv");
        assert_eq!(clean_file_name("LPT9"), "LPT9_");
    }

    #[test]
    fn truncation_keeps_the_extension() {
        let input = format!("{}.dxf", "a".repeat(200));
        let cleaned = clean_file_name(&input);
        assert_eq!(cleaned.chars().count(), 180);
        assert!(cleaned.ends_with(".dxf"));
    }
}
