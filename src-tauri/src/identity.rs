use crate::database::{AppResult, Fault};
use argon2::{
    Argon2,
    password_hash::{PasswordHasher, PasswordVerifier, phc::PasswordHash},
};
use rusqlite::{
    ToSql,
    types::{FromSql, FromSqlResult, ToSqlOutput, ValueRef},
};
use serde::{Deserialize, Serialize};
use std::{fmt, str::FromStr};
use uuid::{Uuid, Variant, Version};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(try_from = "String")]
pub struct Id(Uuid);

impl Id {
    pub(crate) fn new() -> Self {
        Self(Uuid::now_v7())
    }
}

impl fmt::Display for Id {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.0.fmt(f)
    }
}

impl FromStr for Id {
    type Err = &'static str;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        const INVALID: &str = "ID harus berupa UUIDv7 dengan huruf kecil dan tanda hubung.";
        let uuid = Uuid::parse_str(value).map_err(|_| INVALID)?;
        if uuid.get_version() != Some(Version::SortRand)
            || uuid.get_variant() != Variant::RFC4122
            || uuid.to_string() != value
        {
            return Err(INVALID);
        }
        Ok(Self(uuid))
    }
}

impl TryFrom<String> for Id {
    type Error = &'static str;

    fn try_from(value: String) -> Result<Self, Self::Error> {
        value.parse()
    }
}

impl ToSql for Id {
    fn to_sql(&self) -> rusqlite::Result<ToSqlOutput<'_>> {
        Ok(ToSqlOutput::from(self.to_string()))
    }
}

impl FromSql for Id {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        value
            .as_str()?
            .parse()
            .map_err(|err: &str| rusqlite::types::FromSqlError::Other(err.into()))
    }
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Owner {
    pub name: String,
    pub username: String,
    pub password: String,
    pub confirm: String,
    pub mobile: String,
    pub email: String,
    pub phone: String,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Store {
    pub name: String,
    pub company: String,
    pub address: String,
    pub mobile: String,
    pub phone: String,
    pub npwp: String,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Profile {
    pub name: String,
    pub username: String,
    pub address: String,
    pub mobile: String,
    pub email: String,
    pub phone: String,
    pub npwp: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields, tag = "action", rename_all = "camelCase")]
pub enum Action {
    Profile {
        profile: Profile,
    },
    Password {
        current: String,
        password: String,
        confirm: String,
    },
    Pins {
        pins: Vec<String>,
    },
    User {
        id: Option<Id>,
        profile: Profile,
        roles: Vec<Id>,
    },
    Reset {
        id: Id,
    },
    Status {
        id: Id,
        state: String,
    },
    Role {
        id: Option<Id>,
        name: String,
        permissions: Vec<String>,
    },
    Archive {
        id: Id,
    },
    Rule {
        kind: String,
        enabled: bool,
        minimum: i64,
    },
    Delete {
        id: Id,
    },
}

pub fn contact(mobile: &str, phone: &str) -> AppResult<()> {
    if !mobile.is_empty()
        && (!mobile.starts_with("081")
            || mobile.len() < 9
            || !mobile.bytes().all(|b| b.is_ascii_digit()))
    {
        return Err(Fault::new(
            "mobile",
            "Masukkan nomor HP berawalan 081 dengan minimal 9 angka.",
        ));
    }
    if !phone.is_empty() && (phone.len() < 3 || !phone.bytes().all(|b| b.is_ascii_digit())) {
        return Err(Fault::new(
            "phone",
            "Masukkan minimal 3 angka untuk nomor telepon.",
        ));
    }
    Ok(())
}
pub fn validate_user(
    name: &str,
    username: &str,
    mobile: &str,
    email: &str,
    phone: &str,
) -> AppResult<()> {
    if name.trim().chars().count() < 3 || !name.chars().all(|c| c.is_alphabetic() || c == ' ') {
        return Err(Fault::new(
            "name",
            "Masukkan nama minimal 3 karakter berupa huruf dan spasi.",
        ));
    }
    if username.len() < 3
        || !username
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit())
    {
        return Err(Fault::new(
            "username",
            "Gunakan minimal 3 huruf kecil atau angka tanpa spasi.",
        ));
    }
    contact(mobile, phone)?;
    if !email.is_empty()
        && (email.chars().any(char::is_whitespace)
            || !email.split_once('@').is_some_and(|(user, host)| {
                !user.is_empty()
                    && !host.contains('@')
                    && host.contains('.')
                    && host.split('.').all(|s| !s.is_empty())
            }))
    {
        return Err(Fault::new(
            "email",
            "Masukkan alamat email yang valid, misalnya nama@toko.id.",
        ));
    }
    Ok(())
}
pub fn new_hash(password: &str, confirm: &str) -> AppResult<String> {
    if password.chars().count() < 8
        || !password.chars().any(char::is_lowercase)
        || !password.chars().any(char::is_uppercase)
    {
        return Err(Fault::new(
            "password",
            "Gunakan minimal 8 karakter dengan huruf besar dan kecil.",
        ));
    }
    if password != confirm {
        return Err(Fault::new("confirm", "Ketik ulang password yang sama."));
    }
    let hash: PasswordHash = Argon2::default()
        .hash_password(password.as_bytes())
        .map_err(|_| Fault::internal())?;
    Ok(hash.to_string())
}
pub fn matches(password: &str, stored: &str) -> bool {
    PasswordHash::new(stored).is_ok_and(|hash| {
        Argon2::default()
            .verify_password(password.as_bytes(), &hash)
            .is_ok()
    })
}

fn random<const N: usize>() -> AppResult<[u8; N]> {
    let mut bytes = [0; N];
    getrandom::fill(&mut bytes).map_err(|_| Fault::internal())?;
    Ok(bytes)
}
pub fn ticket() -> AppResult<String> {
    Ok(u128::from_le_bytes(random()?).to_string())
}
pub fn generated_password() -> AppResult<String> {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
    loop {
        let candidate: String = random::<12>()?
            .into_iter()
            .map(|b| char::from(ALPHABET[usize::from(b & 63)]))
            .collect();
        if candidate.bytes().any(|b| b.is_ascii_lowercase())
            && candidate.bytes().any(|b| b.is_ascii_uppercase())
        {
            return Ok(candidate);
        }
    }
}
