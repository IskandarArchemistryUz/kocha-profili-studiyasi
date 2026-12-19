use std::time::Duration;

use url::Url;

/// HTTP holati muvaffaqiyatli bo'lsa, WebView ga o'tishga ruxsat beriladi.
/// Bu dastlabki DNS, oflayn va 5xx holatlarini mahalliy sahifa bilan almashtiradi.
pub async fn lab_is_reachable(url: &Url) -> bool {
    let Ok(client) = reqwest::Client::builder().timeout(Duration::from_secs(8)).build() else {
        return false;
    };
    match client.get(url.clone()).send().await {
        Ok(response) => response.status().is_success(),
        Err(_) => false,
    }
}
