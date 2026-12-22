use super::super::list as rows;
use super::*;
use rusqlite::{OptionalExtension, Row, params};

pub fn blockers(c: &Connection) -> AppResult<Vec<(Id, String)>> {
    rows(c, "SELECT s.id,s.closed_at FROM cash_sessions s LEFT JOIN cash_entries e ON e.session=s.id AND e.kind='session'
        WHERE s.closed_at IS NOT NULL AND e.posted_at IS NULL ORDER BY s.closed_at,s.id",[],|r|Ok((r.get(0)?,r.get(1)?)))
}

fn account(c: &Connection, id: Option<Id>, field: &str, cash: bool) -> AppResult<Id> {
    let id = id.ok_or_else(|| Fault::new(field, "Pilih akun yang akan digunakan."))?;
    let kind: Option<String> = c
        .query_row("SELECT kind FROM cash_accounts WHERE id=?", [id], |r| {
            r.get(0)
        })
        .optional()?;
    if kind.is_none() {
        return Err(invalid(field));
    }
    if cash && kind.as_deref() != Some("cash") {
        return Err(Fault::new(field, "Pilih akun bertipe Tunai."));
    }
    Ok(id)
}

fn check_description(c: &Connection, kind: &str, description: &str) -> AppResult<()> {
    let min: Option<u32> = c
        .query_row(
            "SELECT minimum FROM description_rules WHERE kind=? AND enabled=1",
            [kind],
            |r| r.get(0),
        )
        .optional()?;
    if let Some(n) = min
        && description.trim().chars().count() < n as usize
    {
        return Err(Fault::new(
            "description",
            &format!("Isi keterangan minimal {n} karakter."),
        ));
    }
    Ok(())
}

type Lines = Vec<(Id, Money)>;

fn entry_lines(c: &Connection, id: Id) -> AppResult<Lines> {
    rows(
        c,
        "SELECT account,amount FROM cash_lines WHERE entry=? ORDER BY account",
        [id],
        |r| Ok((r.get(0)?, Money(r.get(1)?))),
    )
}

fn reverse(c: &Connection, reversal: Option<Id>) -> AppResult<Lines> {
    let id = reversal.ok_or_else(|| invalid("reversal"))?;
    let allowed: bool = c.query_row(
        "SELECT EXISTS(SELECT 1 FROM cash_entries WHERE id=?1 AND posted_at IS NOT NULL
        AND session IS NULL AND kind IN ('income','expense','transfer','adjustment')
        AND NOT EXISTS (SELECT 1 FROM cash_entries WHERE reversal=?1))",
        [id],
        |r| r.get(0),
    )?;
    if !allowed {
        return Err(Fault::new(
            "reversal",
            "Pilih transaksi yang sudah dibukukan dan belum pernah dibalik.",
        ));
    }
    entry_lines(c, id)?
        .into_iter()
        .map(|(account, amount)| Ok((account, difference(Money(0), amount)?)))
        .collect()
}

struct Entry<'a> {
    kind: &'a str,
    description: &'a str,
    session: Option<Id>,
    reversal: Option<Id>,
    lines: Lines,
}

fn save_entry(c: &Connection, a: &Actor, e: Entry, post: bool) -> AppResult<Id> {
    if e.kind != "session" {
        check_description(c, e.kind, e.description).map_err(|mut err| {
            if e.session.is_some() && err.field == "description" {
                err.field = "adjustmentDescription".into();
            }
            err
        })?;
    }
    let id = Id::new();
    c.execute("INSERT INTO cash_entries(id,kind,description,session,reversal,created_at,created_by) VALUES(?,?,?,?,?,?,?)",
        params![id,e.kind,e.description.trim(),e.session,e.reversal,now(),a.id])?;
    for (account, value) in e.lines {
        c.execute(
            "INSERT INTO cash_lines(entry,account,amount) VALUES(?,?,?)",
            params![id, account, value.0],
        )?;
    }
    if post {
        post_entry(c, a, id, e.session)?;
    }
    Ok(id)
}

fn post_entry(c: &Connection, a: &Actor, id: Id, session: Option<Id>) -> AppResult<()> {
    let time = now();
    let changed=c.execute("UPDATE cash_entries SET posted_at=?,posted_by=? WHERE id=? AND posted_at IS NULL AND session IS ?",
        params![time,a.id,id,session])?;
    if changed != 1 {
        return Err(Fault::new(
            "",
            "Transaksi ini bukan draf yang dapat dibukukan. Perbarui daftar transaksi.",
        ));
    }
    for (account, change) in entry_lines(c, id)? {
        let lock: Option<Id> = c
            .query_row(
                "SELECT s.id FROM cash_sessions s JOIN cash_session_accounts b ON b.session=s.id
            WHERE s.closed_at IS NULL AND b.account=?",
                [account],
                |r| r.get(0),
            )
            .optional()?;
        // Only the server-generated drawer correction can reference a running session.
        if let Some(locked) = lock
            && lock != session
        {
            return Err(Fault::new(
                "",
                &format!(
                    "Akun masih digunakan oleh sesi #{locked}. Simpan draf atau tunggu hingga sesi ditutup."
                ),
            ));
        }
        let current = Money(c.query_row(
            "SELECT balance FROM cash_accounts WHERE id=?",
            [account],
            |r| r.get(0),
        )?);
        let balance = add(current, change)?;
        c.execute(
            "UPDATE cash_accounts SET balance=?,modified_at=?,modified_by=? WHERE id=?",
            params![balance.0, time, a.id, account],
        )?;
    }
    Ok(())
}

fn settings(c: &Connection) -> AppResult<Settings> {
    Ok(c.query_row("SELECT sale,voucher,withdrawal_receiver,withdrawal_source,withdrawal_fee_account,
        transfer_receiver,transfer_source,transfer_fee_account,topup_receiver,topup_source,topup_fee_account,
        platform_fee,platform_source FROM cash_settings WHERE singleton=1",[],|r|{
        let defaults=|n:usize|->rusqlite::Result<Defaults>{Ok(Defaults{receiver:r.get(n)?,source:r.get(n+1)?,fee_account:r.get(n+2)?})};
        Ok(Settings{sale:r.get(0)?,voucher:r.get(1)?,withdrawal:defaults(2)?,transfer:defaults(5)?,topup:defaults(8)?,
            platform_fee:decimal(r,11)?,platform_source:r.get(12)?})
    })?)
}

fn save_settings(c: &Connection, a: &Actor, s: Settings) -> AppResult<()> {
    let fee = nonnegative(&s.platform_fee, "platformFee")?;
    let w = s.withdrawal;
    let t = s.transfer;
    let u = s.topup;
    for (field, id) in [
        ("sale", s.sale),
        ("voucher", s.voucher),
        ("withdrawalReceiver", w.receiver),
        ("withdrawalSource", w.source),
        ("withdrawalFeeAccount", w.fee_account),
        ("transferReceiver", t.receiver),
        ("transferSource", t.source),
        ("transferFeeAccount", t.fee_account),
        ("topupReceiver", u.receiver),
        ("topupSource", u.source),
        ("topupFeeAccount", u.fee_account),
        ("platformSource", s.platform_source),
    ] {
        if id.is_some() || (field == "platformSource" && fee.0 > 0) {
            account(c, id, field, matches!(field, "sale" | "withdrawalSource"))?;
        }
    }
    c.execute("UPDATE cash_settings SET sale=?,voucher=?,withdrawal_receiver=?,withdrawal_source=?,withdrawal_fee_account=?,
        transfer_receiver=?,transfer_source=?,transfer_fee_account=?,topup_receiver=?,topup_source=?,topup_fee_account=?,
        platform_fee=?,platform_source=?,modified_at=?,modified_by=? WHERE singleton=1",params![s.sale,s.voucher,w.receiver,w.source,w.fee_account,
        t.receiver,t.source,t.fee_account,u.receiver,u.source,u.fee_account,fee.0,s.platform_source,now(),a.id])?;
    Ok(())
}

fn decimal(r: &Row<'_>, i: usize) -> rusqlite::Result<String> {
    Ok(Money(r.get(i)?).decimal())
}

fn open_session(c: &Connection, a: &Actor, actual: Money, confirmation: &str) -> AppResult<Id> {
    if !blockers(c)?.is_empty() {
        return Err(Fault::new(
            "",
            "Sesi sebelumnya belum dibukukan. Periksa menu Kas Cepat di modul Kas.",
        ));
    }
    if active_id(c)?.is_some() {
        return Err(Fault::new(
            "",
            "Sudah ada sesi berjalan. Perbarui halaman untuk melanjutkan.",
        ));
    }
    let drawer = settings(c)?
        .sale
        .ok_or_else(|| Fault::new("", "Atur akun tunai penjualan di modul Kas."))?;
    let opening = c
        .query_row(
            "SELECT balance FROM cash_accounts WHERE id=? AND kind='cash' AND active=1",
            [drawer],
            |r| Ok(Money(r.get(0)?)),
        )
        .optional()?
        .ok_or_else(|| Fault::new("", "Aktifkan akun tunai penjualan di Pengaturan Akun."))?;
    if difference(actual, opening)?.0 != 0 && confirmation != "Saya memutuskan selesaikan nanti" {
        return Err(Fault::new(
            "confirmation",
            "Ketik Saya memutuskan selesaikan nanti untuk menunda penyelesaian selisih.",
        ));
    }
    let id = Id::new();
    c.execute(
        "INSERT INTO cash_sessions(id,drawer,actual,created_at,created_by) VALUES(?,?,?,?,?)",
        params![id, drawer, actual.0, now(), a.id],
    )?;
    c.execute("INSERT INTO cash_session_accounts(session,account,opening) SELECT ?,id,balance FROM cash_accounts WHERE active=1",[id])?;
    Ok(id)
}

fn active_id(c: &Connection) -> AppResult<Option<Id>> {
    Ok(c.query_row(
        "SELECT id FROM cash_sessions WHERE closed_at IS NULL",
        [],
        |r| r.get(0),
    )
    .optional()?)
}

fn discrepancy(c: &Connection, session: Id) -> AppResult<(Id, Money)> {
    let (drawer,actual,opening,adjustment)=c.query_row("SELECT s.drawer,s.actual,b.opening,b.adjustment FROM cash_sessions s
        JOIN cash_session_accounts b ON b.session=s.id AND b.account=s.drawer WHERE s.id=? AND s.closed_at IS NULL",
        [session],|r|Ok((r.get(0)?,Money(r.get(1)?),Money(r.get(2)?),Money(r.get(3)?)))).optional()?.ok_or_else(||invalid(""))?;
    Ok((drawer, difference(actual, add(opening, adjustment)?)?))
}

fn close_session(c: &Connection, a: &Actor, session: Id, closing: Money) -> AppResult<()> {
    if discrepancy(c, session)?.1.0 != 0 {
        return Err(Fault::new(
            "",
            "Selesaikan selisih saldo awal dan perbarui saldo sebelum menutup sesi.",
        ));
    }
    let time = now();
    let lines=rows(c,"SELECT account,incoming,outgoing FROM cash_session_accounts WHERE session=? ORDER BY account",[session],
        |r|Ok((r.get(0)?,Money(r.get(1)?),Money(r.get(2)?))))?.into_iter()
        .map(|(id,received,spent)|Ok((id,difference(received,spent)?))).collect::<AppResult<_>>()?;
    c.execute(
        "UPDATE cash_sessions SET closing=?,closed_at=?,closed_by=? WHERE id=?",
        params![closing.0, time, a.id, session],
    )?;
    let description = format!(
        "Hasil sesi #{session} {} closed by {}",
        &time[..10],
        a.username
    );
    save_entry(
        c,
        a,
        Entry {
            kind: "session",
            description: &description,
            session: Some(session),
            reversal: None,
            lines,
        },
        false,
    )?;
    Ok(())
}

fn save_payment(c: &Connection, a: &Actor, p: Payment) -> AppResult<Id> {
    if active_id(c)? != Some(p.session) {
        return Err(Fault::new("", "Sesi ini tidak aktif. Perbarui halaman."));
    }
    let kind = p.kind.as_str();
    let is_service = service(kind);
    let has_platform = matches!(kind, "transfer" | "topup");
    if !is_service && !matches!(kind, "sale" | "voucher" | "custom") {
        return Err(invalid("kind"));
    }
    if !is_service && (p.fee.is_some() || p.fee_account.is_some())
        || !has_platform && (p.platform_fee.is_some() || p.platform_source.is_some())
        || kind != "custom" && p.outgoing.is_some()
        || matches!(kind, "sale" | "voucher") && p.source.is_some()
    {
        return Err(invalid("kind"));
    }
    if kind == "custom" {
        a.require("counter.transaction.custom")?;
    }
    let amount = if is_service {
        principal(&p.amount, "amount")?
    } else {
        positive(&p.amount, "amount")?
    };
    let member = |id: Option<Id>, field: &str| -> AppResult<Id> {
        let id = account(c, id, field, kind == "withdrawal" && field == "source")?;
        let active: bool = c.query_row(
            "SELECT EXISTS(SELECT 1 FROM cash_session_accounts WHERE session=? AND account=?)",
            [p.session, id],
            |r| r.get(0),
        )?;
        if !active {
            return Err(Fault::new(field, "Pilih akun yang aktif dalam sesi ini."));
        }
        Ok(id)
    };
    let receiver = member(Some(p.receiver), "receiver")?;
    let mut fee = Money(0);
    let mut platform = Money(0);
    let mut components = vec![(
        receiver,
        "in",
        if is_service { "principal" } else { kind },
        amount,
    )];
    if is_service {
        let tariff=c.query_row("SELECT fee FROM cash_tariffs WHERE kind=?1 AND lower_bound<?2 AND upper_bound>=?2",
            params![kind,amount.0],|r|Ok(Money(r.get(0)?))).optional()?
            .ok_or_else(||Fault::new("amount","Belum ada tarif untuk nominal pokok ini. Periksa nominal atau atur rentang tarif di modul Kas."))?;
        fee = nonnegative(p.fee.as_deref().unwrap_or_default(), "fee")?;
        if fee != tariff && !a.can("counter.transaction.fee") {
            return Err(Fault::new(
                "fee",
                "Biaya jasa berbeda dari tarif. Perbarui halaman untuk memakai tarif yang berlaku.",
            ));
        }
        let source = member(p.source, "source")?;
        let fee_account = member(p.fee_account, "feeAccount")?;
        components.push((fee_account, "in", "fee", fee));
        components.push((source, "out", "principal", amount));
        if has_platform {
            platform = nonnegative(p.platform_fee.as_deref().unwrap_or_default(), "platformFee")?;
            components.push((receiver, "in", "platform", platform));
            if platform.0 > 0 || p.platform_source.is_some() {
                components.push((
                    member(p.platform_source, "platformSource")?,
                    "out",
                    "platform",
                    platform,
                ));
            }
        }
    } else if kind == "custom" {
        let outgoing = positive(p.outgoing.as_deref().unwrap_or_default(), "outgoing")?;
        components.push((member(p.source, "source")?, "out", "custom", outgoing));
    }
    let total = add(add(amount, fee)?, platform)?;
    let id = Id::new();
    c.execute("INSERT INTO cash_payments(id,session,kind,amount,fee,platform_fee,total,notes,created_at,created_by)
        VALUES(?,?,?,?,?,?,?,?,?,?)",params![id,p.session,kind,amount.0,fee.0,platform.0,total.0,p.notes.trim(),now(),a.id])?;
    let mut deltas = std::collections::BTreeMap::<Id, (Money, Money)>::new();
    for (account, direction, component, value) in components {
        c.execute("INSERT INTO cash_components(payment,component,direction,account,amount) VALUES(?,?,?,?,?)",
            params![id,component,direction,account,value.0])?;
        let (incoming, outgoing) = deltas.entry(account).or_default();
        let target = if direction == "in" {
            incoming
        } else {
            outgoing
        };
        *target = add(*target, value)?;
    }
    for (account, (received, spent)) in deltas {
        let (opening,adjustment,incoming,outgoing,actual)=c.query_row("SELECT b.opening,b.adjustment,b.incoming,b.outgoing,
                CASE WHEN s.drawer=b.account THEN s.actual END FROM cash_session_accounts b JOIN cash_sessions s ON s.id=b.session
                WHERE b.session=? AND b.account=?",[p.session,account],
            |r|Ok((Money(r.get(0)?),Money(r.get(1)?),Money(r.get(2)?),Money(r.get(3)?),r.get::<_,Option<i64>>(4)?)))?;
        let incoming = add(incoming, received)?;
        let outgoing = add(outgoing, spent)?;
        // Net both directions before testing the final running balance for overflow.
        let net = difference(incoming, outgoing)?;
        add(add(opening, adjustment)?, net)?;
        // A deferred correction must remain possible after every drawer payment.
        if let Some(actual) = actual {
            add(Money(actual), net)?;
        }
        c.execute(
            "UPDATE cash_session_accounts SET incoming=?,outgoing=? WHERE session=? AND account=?",
            params![incoming.0, outgoing.0, p.session, account],
        )?;
    }
    Ok(id)
}

pub fn execute(c: &Connection, a: &Actor, request: Request) -> AppResult<()> {
    let code = match &request {
        Request::Account { .. } => "cash.account.create",
        Request::Transaction { .. } => "cash.transaction.create",
        Request::Post { .. } => "cash.transaction.post",
        Request::Adjust { .. } => "cash.transaction.adjust",
        Request::Settings { .. } | Request::Tariff { .. } | Request::RemoveTariff { .. } => {
            "cash.setting.update"
        }
        Request::Activate { .. } => "counter.account.update",
        Request::Open { .. } => "counter.session.open",
        Request::Payment(_) => "counter.transaction.create",
        Request::Close { .. } => "counter.session.close",
        Request::PostSession { .. } => "cash.session.post",
    };
    a.require(code)?;
    let entity = code.rsplit_once('.').unwrap().0;
    a.require(&format!("{entity}.read"))?;
    let id = match request {
        Request::Account {
            name,
            kind,
            amount,
            description,
        } => {
            let name = name.trim();
            if name.is_empty() {
                return Err(Fault::new("name", "Isi nama akun kas."));
            }
            if !matches!(kind.as_str(), "cash" | "bank" | "wallet") {
                return Err(invalid("kind"));
            }
            let opening = nonnegative(&amount, "amount")?;
            let duplicate: bool = c.query_row(
                "SELECT EXISTS(SELECT 1 FROM cash_accounts WHERE name=?)",
                [name],
                |r| r.get(0),
            )?;
            if duplicate {
                return Err(Fault::new(
                    "name",
                    "Nama akun sudah digunakan. Pilih nama lain.",
                ));
            }
            let id = Id::new();
            c.execute(
                "INSERT INTO cash_accounts(id,name,kind,created_at,created_by) VALUES(?,?,?,?,?)",
                params![id, name, kind, now(), a.id],
            )?;
            save_entry(
                c,
                a,
                Entry {
                    kind: "opening",
                    description: &description,
                    session: None,
                    reversal: None,
                    lines: vec![(id, opening)],
                },
                true,
            )?;
            id
        }
        Request::Transaction {
            kind,
            account: source,
            destination,
            amount: input,
            description,
            post,
            reversal,
        } => {
            if post {
                a.require("cash.transaction.post")?;
            }
            let lines = if kind == "reversal" {
                if input.is_some() || source.is_some() || destination.is_some() {
                    return Err(invalid("reversal"));
                }
                reverse(c, reversal)?
            } else {
                if reversal.is_some() || destination.is_some() && kind != "transfer" {
                    return Err(invalid("kind"));
                }
                let id = account(c, source, "account", false)?;
                let text = input.as_deref().unwrap_or_default();
                match kind.as_str() {
                    "income" => vec![(id, positive(text, "amount")?)],
                    "expense" => vec![(id, difference(Money(0), positive(text, "amount")?)?)],
                    "adjustment" => {
                        let value = amount(text, "amount")?;
                        if value.0 == 0 {
                            return Err(Fault::new(
                                "amount",
                                "Isi nominal penyesuaian selain nol.",
                            ));
                        }
                        vec![(id, value)]
                    }
                    "transfer" => {
                        let dest = account(c, destination, "destination", false)?;
                        if dest == id {
                            return Err(Fault::new(
                                "destination",
                                "Pilih akun tujuan yang berbeda dari akun asal.",
                            ));
                        }
                        let value = positive(text, "amount")?;
                        vec![(id, difference(Money(0), value)?), (dest, value)]
                    }
                    _ => return Err(invalid("kind")),
                }
            };
            let id = save_entry(
                c,
                a,
                Entry {
                    kind: &kind,
                    description: &description,
                    session: None,
                    reversal,
                    lines,
                },
                post,
            )?;
            if post {
                audit(c, a, "cash.transaction.post", id, "")?;
            }
            id
        }
        Request::Post { id } => {
            post_entry(c, a, id, None)?;
            id
        }
        Request::Adjust {
            session,
            description,
        } => {
            let (drawer, value) = discrepancy(c, session)?;
            if value.0 == 0 {
                return Err(Fault::new(
                    "",
                    "Tidak ada selisih saldo awal yang perlu disesuaikan.",
                ));
            }
            let id = save_entry(
                c,
                a,
                Entry {
                    kind: "adjustment",
                    description: &description,
                    session: Some(session),
                    reversal: None,
                    lines: vec![(drawer, value)],
                },
                true,
            )?;
            c.execute(
                "UPDATE cash_session_accounts SET adjustment=? WHERE session=? AND account=?",
                params![value.0, session, drawer],
            )?;
            id
        }
        Request::Settings { settings } => {
            save_settings(c, a, settings)?;
            c.query_row("SELECT id FROM cash_settings WHERE singleton=1", [], |r| {
                r.get(0)
            })?
        }
        Request::Tariff {
            id,
            kind,
            lower,
            upper,
            fee,
        } => {
            if !service(&kind) {
                return Err(invalid("kind"));
            }
            let lower = nonnegative(&lower, "lower")?;
            if lower >= Money::MAX_PRINCIPAL {
                return Err(Fault::new(
                    "lower",
                    "Isi batas bawah kurang dari Rp10.000.000.",
                ));
            }
            let upper = principal(&upper, "upper")?;
            if lower >= upper {
                return Err(Fault::new(
                    "upper",
                    "Isi batas atas lebih besar dari batas bawah.",
                ));
            }
            let fee = nonnegative(&fee, "fee")?;
            let overlap: bool = c.query_row(
                "SELECT EXISTS(SELECT 1 FROM cash_tariffs WHERE kind=? AND id IS NOT ?
                AND lower_bound<? AND upper_bound>?)",
                params![kind, id, upper.0, lower.0],
                |r| r.get(0),
            )?;
            if overlap {
                return Err(Fault::new(
                    "upper",
                    "Rentang tarif bertumpang tindih. Pilih batas yang berbeda.",
                ));
            }
            if let Some(id) = id {
                let n=c.execute("UPDATE cash_tariffs SET kind=?,lower_bound=?,upper_bound=?,fee=?,modified_at=?,modified_by=? WHERE id=?",
                    params![kind,lower.0,upper.0,fee.0,now(),a.id,id])?;
                if n != 1 {
                    return Err(invalid(""));
                }
                id
            } else {
                let id = Id::new();
                c.execute("INSERT INTO cash_tariffs(id,kind,lower_bound,upper_bound,fee,created_at,created_by) VALUES(?,?,?,?,?,?,?)",
                    params![id,kind,lower.0,upper.0,fee.0,now(),a.id])?;
                id
            }
        }
        Request::RemoveTariff { id } => {
            if c.execute("DELETE FROM cash_tariffs WHERE id=?", [id])? != 1 {
                return Err(invalid(""));
            }
            id
        }
        Request::Activate { accounts } => {
            let previous: Vec<Id> =
                rows(c, "SELECT id FROM cash_accounts WHERE active=1", [], |r| {
                    r.get(0)
                })?;
            let time = now();
            for id in previous.iter().filter(|id| !accounts.contains(id)) {
                c.execute(
                    "UPDATE cash_accounts SET active=0,modified_at=?,modified_by=? WHERE id=?",
                    params![time, a.id, id],
                )?;
                audit(c, a, code, *id, "Nonaktif")?;
            }
            for id in accounts {
                if c.execute(
                    "UPDATE cash_accounts SET active=1,modified_at=?,modified_by=? WHERE id=?",
                    params![time, a.id, id],
                )? != 1
                {
                    return Err(invalid("accounts"));
                }
                if !previous.contains(&id) {
                    audit(c, a, code, id, "Aktif")?;
                }
            }
            return Ok(());
        }
        Request::Open {
            actual,
            confirmation,
        } => open_session(c, a, nonnegative(&actual, "actual")?, &confirmation)?,
        Request::Payment(p) => save_payment(c, a, p)?,
        Request::Close { session, closing } => {
            close_session(c, a, session, nonnegative(&closing, "closing")?)?;
            session
        }
        Request::PostSession { session } => {
            let id = c
                .query_row(
                    "SELECT e.id FROM cash_entries e JOIN cash_sessions s ON s.id=e.session
                WHERE e.kind='session' AND s.closed_at IS NOT NULL AND s.id=?",
                    [session],
                    |r| r.get(0),
                )
                .optional()?
                .ok_or_else(|| invalid(""))?;
            post_entry(c, a, id, Some(session))?;
            session
        }
    };
    audit(c, a, code, id, "")
}

fn entries(c: &Connection) -> AppResult<Vec<Value>> {
    let mut lines = std::collections::BTreeMap::<Id, Vec<Value>>::new();
    let mut stmt =
        c.prepare("SELECT entry,account,amount FROM cash_lines ORDER BY entry,account")?;
    let mut cursor = stmt.query([])?;
    while let Some(r) = cursor.next()? {
        lines
            .entry(r.get(0)?)
            .or_default()
            .push(json!({"account":r.get::<_,Id>(1)?,"amount":decimal(r,2)?}));
    }
    rows(
        c,
        "SELECT id,kind,description,created_at,posted_at,session,reversal FROM cash_entries ORDER BY created_at,id",
        [],
        |r| {
            let id: Id = r.get(0)?;
            let posted: Option<String> = r.get(4)?;
            Ok(
                json!({"id":id,"kind":r.get::<_,String>(1)?,"description":r.get::<_,String>(2)?,
            "created":r.get::<_,String>(3)?,"status":if posted.is_some(){"posted"}else{"draft"},"posted":posted,
            "session":r.get::<_,Option<Id>>(5)?,"reversal":r.get::<_,Option<Id>>(6)?,"lines":lines.remove(&id).unwrap_or_default()}),
            )
        },
    )
}

fn payments(
    c: &Connection,
    session: Id,
    closed: Option<&str>,
    closer: Option<&str>,
) -> AppResult<Vec<Value>> {
    let mut lines = std::collections::BTreeMap::<Id, Vec<Value>>::new();
    let mut stmt = c.prepare_cached(
        "SELECT b.payment,b.component,b.direction,b.account,b.amount FROM cash_components b
        JOIN cash_payments p ON b.payment=p.id WHERE p.session=? ORDER BY b.payment,b.component,b.direction",
    )?;
    let mut cursor = stmt.query([session])?;
    while let Some(r) = cursor.next()? {
        lines.entry(r.get(0)?).or_default().push(
            json!({"component":r.get::<_,String>(1)?,"direction":r.get::<_,String>(2)?,
            "account":r.get::<_,Id>(3)?,"amount":decimal(r,4)?}),
        );
    }
    rows(c,"SELECT p.id,p.kind,p.created_at,u.username,p.amount,p.fee,p.platform_fee,p.total,p.notes FROM cash_payments p
        JOIN users u ON u.id=p.created_by WHERE p.session=? ORDER BY p.created_at,p.id",[session],|r|{
        let id:Id=r.get(0)?;
        let kind:String=r.get(1)?;
        let mut notes:String=r.get(8)?;
        if notes.is_empty() && let (Some(date),Some(username))=(closed,closer) {
            let label=match kind.as_str(){
                "sale"=>"Penjualan","voucher"=>"Voucher Wi-Fi","withdrawal"=>"Pemasukan tarik tunai",
                "transfer"=>"Pemasukan transfer","topup"=>"Pemasukan top up",_=>"Kustom",
            };
            notes=format!("{label} {} closed by {username}",date.split('T').next().unwrap_or(date));
        }
        Ok(json!({"id":id,"kind":kind,"created":r.get::<_,String>(2)?,"cashier":r.get::<_,String>(3)?,
            "amount":decimal(r,4)?,"fee":decimal(r,5)?,"platformFee":decimal(r,6)?,"total":decimal(r,7)?,
            "notes":notes,"lines":lines.remove(&id).unwrap_or_default()}))
    })
}

enum SessionView {
    Ledger,
    Payments,
    Balances,
    History,
}

fn session_details(c: &Connection, id: Id, view: SessionView) -> AppResult<Value> {
    let show_balances = matches!(view, SessionView::Balances | SessionView::History);
    let show_payments = matches!(view, SessionView::Payments | SessionView::History);
    let show_opening = !matches!(view, SessionView::Payments);
    let (drawer,actual,closing,opened,closed,cashier,closer,posted)=c.query_row("SELECT s.drawer,s.actual,s.closing,s.created_at,
        s.closed_at,u.username,v.username,e.posted_at IS NOT NULL FROM cash_sessions s JOIN users u ON u.id=s.created_by
        LEFT JOIN users v ON v.id=s.closed_by LEFT JOIN cash_entries e ON e.session=s.id AND e.kind='session' WHERE s.id=?",[id],|r|{
            Ok((r.get::<_,Id>(0)?,Money(r.get(1)?),r.get::<_,Option<i64>>(2)?.map(|n|Money(n).decimal()),r.get::<_,String>(3)?,
                r.get::<_,Option<String>>(4)?,r.get::<_,String>(5)?,r.get::<_,Option<String>>(6)?,r.get::<_,bool>(7)?))
        })?;
    let status = if closed.is_none() {
        "active"
    } else if posted {
        "posted"
    } else {
        "draft"
    };
    let actual = if show_opening { actual } else { Money(0) };
    let difference_at_open = if show_opening && closed.is_none() {
        discrepancy(c, id)?.1
    } else {
        Money(0)
    };
    let mut accounts = Vec::new();
    for (account, opening, adjustment, received, spent) in rows(
        c,
        "SELECT account,opening,adjustment,incoming,outgoing FROM cash_session_accounts
        WHERE session=? ORDER BY account",
        [id],
        |r| {
            Ok((
                r.get::<_, Id>(0)?,
                Money(r.get(1)?),
                Money(r.get(2)?),
                Money(r.get(3)?),
                Money(r.get(4)?),
            ))
        },
    )? {
        let (opening, adjustment) = if show_opening {
            (opening, adjustment)
        } else {
            (Money(0), Money(0))
        };
        let (incoming, outgoing) = if show_balances {
            (received, spent)
        } else {
            (Money(0), Money(0))
        };
        let balance = add(add(opening, adjustment)?, difference(incoming, outgoing)?)?;
        accounts.push(json!({"account":account,"opening":opening.decimal(),"adjustment":adjustment.decimal(),
            "incoming":incoming.decimal(),"outgoing":outgoing.decimal(),"balance":balance.decimal()}));
    }
    let transactions = if show_payments {
        payments(c, id, closed.as_deref(), closer.as_deref())?
    } else {
        vec![]
    };
    Ok(
        json!({"id":id,"status":status,"opened":opened,"closed":closed,"cashier":cashier,"closer":closer,"drawer":drawer,
        "actual":actual.decimal(),"closing":closing,"discrepancy":difference_at_open.decimal(),"accounts":accounts,"transactions":transactions}),
    )
}

pub fn snapshot(c: &Connection, a: &Actor, counter: bool) -> AppResult<Value> {
    if !a.module(if counter { "counter" } else { "cash" }) {
        return Err(Fault::denied());
    }
    let read_accounts = a.can(if counter {
        "counter.account.read"
    } else {
        "cash.account.read"
    });
    let read_entries = !counter && a.can("cash.transaction.read");
    let read_payments = counter && a.can("counter.transaction.read");
    let read_settings = read_payments || !counter && a.can("cash.setting.read");
    let read_sessions = counter && a.can("counter.session.read");
    let history = a.can(if counter {
        "counter.history.read"
    } else {
        "cash.session.read"
    });
    let active_view = if read_entries {
        Some(SessionView::Ledger)
    } else if counter && history || read_sessions && read_payments {
        Some(SessionView::History)
    } else if read_sessions {
        Some(SessionView::Balances)
    } else if read_payments {
        Some(SessionView::Payments)
    } else {
        None
    };
    let active = match active_view {
        Some(view) => active_id(c)?
            .map(|id| session_details(c, id, view))
            .transpose()?,
        None => None,
    };
    let mut sessions = Vec::new();
    if history {
        for id in rows(
            c,
            "SELECT id FROM cash_sessions WHERE closed_at IS NOT NULL ORDER BY closed_at,id",
            [],
            |r| r.get(0),
        )? {
            sessions.push(session_details(c, id, SessionView::History)?);
        }
    }
    let transactions = if read_entries { entries(c)? } else { vec![] };
    let mut rules = json!({});
    if !counter && (read_accounts || read_entries) {
        for (kind, rule) in rows(
            c,
            "SELECT kind,enabled,minimum FROM description_rules",
            [],
            |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    json!({"enabled":r.get::<_,bool>(1)?,"minimum":r.get::<_,i64>(2)?}),
                ))
            },
        )? {
            rules[kind] = rule;
        }
    }
    let settings = if read_settings {
        settings(c)?
    } else {
        let sale = if read_sessions {
            c.query_row(
                "SELECT sale FROM cash_settings WHERE singleton=1",
                [],
                |r| r.get(0),
            )?
        } else {
            None
        };
        Settings {
            sale,
            voucher: None,
            withdrawal: Defaults::default(),
            transfer: Defaults::default(),
            topup: Defaults::default(),
            platform_fee: "0".into(),
            platform_source: None,
        }
    };
    let tariffs = if read_settings {
        rows(
            c,
            "SELECT id,kind,lower_bound,upper_bound,fee FROM cash_tariffs ORDER BY kind,lower_bound",
            [],
            |r| {
                Ok(
                    json!({"id":r.get::<_,Id>(0)?,"kind":r.get::<_,String>(1)?,"lower":decimal(r,2)?,"upper":decimal(r,3)?,"fee":decimal(r,4)?}),
                )
            },
        )?
    } else {
        vec![]
    };
    let all_names = read_accounts || read_entries || !counter && read_settings;
    let accounts=rows(c,"SELECT id,name,kind,balance,active FROM cash_accounts a WHERE ?1
        OR (?2 AND (active=1 OR id=?3)) OR EXISTS (SELECT 1 FROM cash_session_accounts b JOIN cash_sessions s ON s.id=b.session
        WHERE b.account=a.id AND ((?4 AND s.closed_at IS NOT NULL) OR (?5 AND s.closed_at IS NULL))) ORDER BY a.created_at,a.id",
        params![all_names,read_sessions,settings.sale,history,active.is_some()],|r|{
            let active:bool=r.get(4)?;
            let balance=if (!counter && read_accounts) || active && read_sessions{
                decimal(r,3)?
            }else{"0".into()};
            Ok(json!({"id":r.get::<_,Id>(0)?,"name":r.get::<_,String>(1)?,"kind":r.get::<_,String>(2)?,"balance":balance,"active":active}))
        })?;
    Ok(
        json!({"accounts":accounts,"active":active,"sessions":sessions,"settings":settings,"transactions":transactions,"tariffs":tariffs,
        "rules":rules,"blockers":if counter || history {blockers(c)?}else{vec![]}}),
    )
}
