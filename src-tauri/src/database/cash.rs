use super::{Actor, AppResult, Fault, audit, now};
use crate::identity::Id;
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

mod database;
mod money;
pub use database::{blockers, execute, snapshot};
pub use money::Money;

#[cfg(test)]
mod tests;

#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "camelCase", deny_unknown_fields)]
pub enum Request {
    Account {
        name: String,
        kind: String,
        amount: String,
        #[serde(default)]
        description: String,
    },
    Transaction {
        kind: String,
        account: Option<Id>,
        destination: Option<Id>,
        amount: Option<String>,
        description: String,
        post: bool,
        reversal: Option<Id>,
    },
    Post {
        id: Id,
    },
    Adjust {
        session: Id,
        description: String,
    },
    Settings {
        settings: Settings,
    },
    Tariff {
        id: Option<Id>,
        kind: String,
        lower: String,
        upper: String,
        fee: String,
    },
    RemoveTariff {
        id: Id,
    },
    Activate {
        accounts: Vec<Id>,
    },
    Open {
        actual: String,
        confirmation: String,
    },
    Payment(Payment),
    Close {
        session: Id,
        closing: String,
    },
    PostSession {
        session: Id,
    },
}

#[derive(Deserialize, Serialize, Default)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Defaults {
    receiver: Option<Id>,
    source: Option<Id>,
    fee_account: Option<Id>,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Settings {
    sale: Option<Id>,
    voucher: Option<Id>,
    withdrawal: Defaults,
    transfer: Defaults,
    topup: Defaults,
    platform_fee: String,
    platform_source: Option<Id>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Payment {
    session: Id,
    kind: String,
    amount: String,
    receiver: Id,
    source: Option<Id>,
    fee_account: Option<Id>,
    fee: Option<String>,
    platform_fee: Option<String>,
    platform_source: Option<Id>,
    outgoing: Option<String>,
    #[serde(default)]
    notes: String,
}

fn invalid(field: &str) -> Fault {
    Fault::new(
        field,
        "Pilih nilai yang tersedia. Perbarui halaman jika data telah berubah.",
    )
}

fn overflow() -> Fault {
    Fault::new(
        "",
        "Hasil perhitungan melebihi batas penyimpanan. Kurangi nominal transaksi atau biaya.",
    )
}

fn amount(text: &str, field: &str) -> AppResult<Money> {
    Money::parse(text).ok_or_else(|| {
        Fault::new(
            field,
            "Masukkan nominal dalam batas penyimpanan dengan maksimal 6 angka setelah koma.",
        )
    })
}

fn nonnegative(text: &str, field: &str) -> AppResult<Money> {
    let value = amount(text, field)?;
    if value.0 < 0 {
        return Err(Fault::new(field, "Masukkan nominal minimal Rp0."));
    }
    Ok(value)
}

fn positive(text: &str, field: &str) -> AppResult<Money> {
    let value = amount(text, field)?;
    if value.0 <= 0 {
        return Err(Fault::new(field, "Masukkan nominal lebih dari Rp0."));
    }
    Ok(value)
}

fn service(kind: &str) -> bool {
    matches!(kind, "withdrawal" | "transfer" | "topup")
}

fn principal(text: &str, field: &str) -> AppResult<Money> {
    let value = positive(text, field)?;
    if value > Money::MAX_PRINCIPAL {
        return Err(Fault::new(field, "Masukkan nominal maksimal Rp10.000.000."));
    }
    Ok(value)
}

fn difference(left: Money, right: Money) -> AppResult<Money> {
    left.0.checked_sub(right.0).map(Money).ok_or_else(overflow)
}

fn add(left: Money, right: Money) -> AppResult<Money> {
    left.checked_add(right).ok_or_else(overflow)
}
