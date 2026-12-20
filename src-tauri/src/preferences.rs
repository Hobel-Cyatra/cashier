use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Theme {
    System,
    Light,
    Dark,
}

impl Theme {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::System => "system",
            Self::Light => "light",
            Self::Dark => "dark",
        }
    }

    pub fn parse(value: &str) -> Option<Self> {
        [Self::System, Self::Light, Self::Dark]
            .into_iter()
            .find(|theme| theme.as_str() == value)
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Preferences {
    pub theme: Theme,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_the_ipc_payload_and_serializes_the_response() {
        let payload = r#"{"theme":"dark"}"#;
        let request: Preferences = serde_json::from_str(payload).unwrap();
        assert_eq!(request.theme, Theme::Dark);
        assert_eq!(serde_json::to_string(&request).unwrap(), payload);

        for invalid in [
            r#"{}"#,
            r#"{"theme":"g80"}"#,
            r#"{"theme":"dark","sql":"SELECT 1"}"#,
        ] {
            assert!(serde_json::from_str::<Preferences>(invalid).is_err());
        }
    }

    #[test]
    fn accepts_only_known_theme_values() {
        for theme in [Theme::System, Theme::Light, Theme::Dark] {
            assert_eq!(Theme::parse(theme.as_str()), Some(theme));
        }
        for invalid in ["", "Dark", "dark ", "g10", "' OR 1=1"] {
            assert_eq!(Theme::parse(invalid), None);
        }
    }
}
