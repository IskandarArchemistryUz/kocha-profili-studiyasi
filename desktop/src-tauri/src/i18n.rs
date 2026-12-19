#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Language {
    Uz,
    En,
    Ru,
}

impl Language {
    pub const fn code(self) -> &'static str {
        match self {
            Self::Uz => "uz",
            Self::En => "en",
            Self::Ru => "ru",
        }
    }
}

/// Tizim tili bo'sh bo'lsa yoki qo'llab-quvvatlanmasa, inglizchaga qaytadi.
pub fn choose_language(locale: Option<&str>) -> Language {
    let code = locale.unwrap_or_default().replace('_', "-").to_ascii_lowercase();
    match code.split('-').next() {
        Some("uz") => Language::Uz,
        Some("ru") => Language::Ru,
        _ => Language::En,
    }
}

pub fn system_language() -> Language {
    choose_language(sys_locale::get_locale().as_deref())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn chooses_supported_base_language() {
        assert_eq!(choose_language(Some("uz-UZ")), Language::Uz);
        assert_eq!(choose_language(Some("ru_RU")), Language::Ru);
    }

    #[test]
    fn falls_back_to_english() {
        assert_eq!(choose_language(Some("tr-TR")), Language::En);
        assert_eq!(choose_language(None), Language::En);
    }
}
