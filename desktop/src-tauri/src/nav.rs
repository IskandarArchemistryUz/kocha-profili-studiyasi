use url::Url;

pub const DEFAULT_LAB_URL: &str = "https://archemistry.uz/app/";

const TRUSTED_EXACT_HOSTS: &[&str] = &["accounts.google.com"];

/// Toʻlov tizimlari (server/src/payments.js: checkout.paycom.uz, my.click.uz, *.multicard.uz) — domen va uning subdomenlari.
const TRUSTED_PAYMENT_DOMAINS: &[&str] = &["paycom.uz", "payme.uz", "click.uz", "multicard.uz"];

fn is_payment_host(host: &str) -> bool {
    TRUSTED_PAYMENT_DOMAINS
        .iter()
        .any(|domain| host == *domain || host.strip_suffix(domain).is_some_and(|rest| rest.ends_with('.')))
}

pub fn configured_lab_url(value: Option<&str>) -> Url {
    value
        .and_then(|candidate| Url::parse(candidate).ok())
        .filter(is_valid_lab_url)
        .unwrap_or_else(|| Url::parse(DEFAULT_LAB_URL).expect("default Lab URL is valid"))
}

fn is_valid_lab_url(url: &Url) -> bool {
    (url.scheme() == "https" && is_archemistry_host(url.host_str()))
        || (url.scheme() == "http" && url.host_str() == Some("localhost"))
}

fn is_archemistry_host(host: Option<&str>) -> bool {
    host.is_some_and(|host| host == "archemistry.uz" || host.ends_with(".archemistry.uz"))
}

/// Ilovaning o'z sahifalari: Windows/Android da http(s)://tauri.localhost, macOS/Linux da tauri://localhost.
pub fn is_local_app_url(url: &Url) -> bool {
    (url.scheme() == "tauri" && url.host_str() == Some("localhost"))
        || (matches!(url.scheme(), "http" | "https") && url.host_str() == Some("tauri.localhost"))
}

/// `about:blank` avval ochilib, keyin manzili beriladigan mavjud oqim uchun kerak.
pub fn is_allowed_navigation(url: &Url, lab_url: &Url) -> bool {
    if url.as_str() == "about:blank" || is_local_app_url(url) {
        return true;
    }
    if url.scheme() == "https" {
        return is_archemistry_host(url.host_str())
            || url.host_str().is_some_and(|host| TRUSTED_EXACT_HOSTS.contains(&host) || is_payment_host(host));
    }
    url.scheme() == "http"
        && lab_url.scheme() == "http"
        && url.host_str() == Some("localhost")
        && url.origin() == lab_url.origin()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn url(value: &str) -> Url { Url::parse(value).unwrap() }

    #[test]
    fn permits_only_archemistry_subdomains_over_https() {
        let lab = url(DEFAULT_LAB_URL);
        assert!(is_allowed_navigation(&url("https://archemistry.uz/app/"), &lab));
        assert!(is_allowed_navigation(&url("https://api.archemistry.uz/me"), &lab));
        assert!(!is_allowed_navigation(&url("https://notarchemistry.uz/"), &lab));
        assert!(!is_allowed_navigation(&url("http://archemistry.uz/app/"), &lab));
    }

    #[test]
    fn permits_known_sign_in_and_payment_hosts_exactly() {
        let lab = url(DEFAULT_LAB_URL);
        assert!(is_allowed_navigation(&url("https://accounts.google.com/o/oauth2/auth"), &lab));
        assert!(is_allowed_navigation(&url("https://checkout.payme.uz/pay"), &lab));
        assert!(!is_allowed_navigation(&url("https://evil.accounts.google.com/"), &lab));
        assert!(is_allowed_navigation(&url("https://checkout.paycom.uz/abc"), &lab));
        assert!(is_allowed_navigation(&url("https://mesh.multicard.uz/pay"), &lab));
        assert!(!is_allowed_navigation(&url("https://evilpaycom.uz/"), &lab));
    }

    #[test]
    fn permits_bundled_app_pages_on_every_platform() {
        let lab = url(DEFAULT_LAB_URL);
        assert!(is_allowed_navigation(&url("tauri://localhost/offline.html"), &lab));
        assert!(is_allowed_navigation(&url("http://tauri.localhost/offline.html"), &lab));
        assert!(!is_allowed_navigation(&url("http://tauri.localhost.evil.uz/"), &lab));
    }

    #[test]
    fn permits_localhost_only_when_it_is_the_configured_lab() {
        let local = configured_lab_url(Some("http://localhost:5173/app/"));
        assert!(is_allowed_navigation(&url("http://localhost:5173/app/"), &local));
        assert!(!is_allowed_navigation(&url("http://localhost:5174/app/"), &local));
    }

}
