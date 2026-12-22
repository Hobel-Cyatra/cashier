use crate::preferences::{Preferences, Theme};
use rusqlite::Connection;
use rusqlite_migration::{M, Migrations};
use std::{error::Error, fs, path::Path, sync::Mutex, time::Duration};

pub mod cash;
#[cfg(test)]
mod tests;

const MIGRATIONS: &[M<'_>] = &[M::up(include_str!("../migrations/001_initial.sql"))];
pub const UNSUPPORTED_SCHEMA: &str = "Versi basis data tidak didukung. Tutup aplikasi dan hubungi administrator untuk mencadangkan serta mereset basis data praproduksi.";

fn migrate(connection: &mut Connection) -> Result<()> {
    let version: i64 = connection.pragma_query_value(None, "user_version", |r| r.get(0))?;
    let marked: i64 = connection.pragma_query_value(None, "application_id", |r| r.get(0))?;
    let has_tables: bool = connection.query_row(
        "SELECT EXISTS(SELECT 1 FROM sqlite_schema WHERE type='table')",
        [],
        |r| r.get(0),
    )?;
    if !matches!(
        (version, marked, has_tables),
        (0, 0, false) | (1, 1212367705, true)
    ) {
        return Err(UNSUPPORTED_SCHEMA.into());
    }
    use rusqlite::functions::FunctionFlags;
    connection.create_scalar_function(
        "uuid_v7",
        0,
        FunctionFlags::SQLITE_UTF8 | FunctionFlags::SQLITE_INNOCUOUS,
        |_| Ok(Id::new().to_string()),
    )?;
    connection.create_scalar_function(
        "is_uuid_v7",
        1,
        FunctionFlags::SQLITE_UTF8
            | FunctionFlags::SQLITE_INNOCUOUS
            | FunctionFlags::SQLITE_DETERMINISTIC,
        |args| Ok(args.get::<String>(0)?.parse::<Id>().is_ok()),
    )?;
    Migrations::from_slice(MIGRATIONS).to_latest(connection)?;
    Ok(())
}

type Result<T> = std::result::Result<T, Box<dyn Error + Send + Sync>>;

pub struct Database(Mutex<Connection>);

impl Database {
    pub fn open(directory: &Path) -> Result<Self> {
        fs::create_dir_all(directory)?;
        let mut connection = Connection::open(directory.join("cashier.sqlite3"))?;
        connection.busy_timeout(Duration::from_secs(5))?;
        connection.pragma_update(None, "foreign_keys", true)?;
        migrate(&mut connection)?;
        connection.pragma_update(None, "journal_mode", "WAL")?;
        let contract: (i64, String, i64) = connection.query_row(
            "SELECT version,currency,scale FROM money_contract ORDER BY version DESC LIMIT 1",
            [],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )?;
        if contract.0 != 1 || contract.1 != "IDR" || contract.2 != 6 {
            return Err("Unsupported money contract. Migration required.".into());
        }
        Ok(Self(Mutex::new(connection)))
    }

    pub fn preferences(&self, ticket: Option<&str>) -> AppResult<Preferences> {
        if let Some(ticket) = ticket.filter(|s| !s.is_empty()) {
            return self.transact(false, |c| {
                if let Some((user, stored)) = current(c)?
                    && ticket == stored
                {
                    let theme: String =
                        c.query_row("SELECT theme FROM users WHERE id=?", [user.id], |r| {
                            r.get(0)
                        })?;
                    return Ok(Preferences {
                        theme: Theme::parse(&theme).ok_or_else(Fault::internal)?,
                    });
                }
                Ok(Preferences {
                    theme: Theme::System,
                })
            });
        }
        Ok(Preferences {
            theme: Theme::System,
        })
    }

    pub fn set_theme(&self, ticket: &str, theme: Theme) -> AppResult<()> {
        self.authorized(ticket, true, |c, a| {
            c.execute(
                "UPDATE users SET theme=? WHERE id=?",
                params![theme.as_str(), a.id],
            )?;
            Ok(())
        })
    }
}

use crate::identity::{self, Action, Id, Owner, Profile, Store};
use rusqlite::{OptionalExtension, TransactionBehavior, params};
use serde::Serialize;
use serde_json::{Value, json};

#[derive(Debug, Serialize)]
pub struct Fault {
    pub field: String,
    pub message: String,
    #[serde(skip)]
    incident: bool,
}
pub type AppResult<T> = std::result::Result<T, Fault>;
impl Fault {
    pub fn new(field: &str, message: &str) -> Self {
        Self {
            field: field.into(),
            message: message.into(),
            incident: false,
        }
    }
    pub fn internal() -> Self {
        Self {
            field: String::new(),
            message: "Data tidak dapat diproses. Coba lagi atau hubungi administrator.".into(),
            incident: true,
        }
    }
    fn expired() -> Self {
        Self::new(
            "sessionExpired",
            "Sesi login telah berakhir. Silakan masuk kembali.",
        )
    }
    pub fn denied() -> Self {
        Self::new("", "Anda tidak memiliki izin untuk tindakan ini.")
    }
}
impl From<rusqlite::Error> for Fault {
    fn from(error: rusqlite::Error) -> Self {
        crate::log_failure(&format!("Database operation failed: {error}"));
        Self::internal()
    }
}
pub fn now() -> String {
    chrono::Local::now().format("%Y-%m-%dT%H:%M:%S").to_string()
}

#[derive(Debug)]
pub struct Actor {
    pub id: Id,
    pub username: String,
    pub owner: bool,
    pub permissions: Vec<String>,
}
impl Actor {
    pub fn can(&self, code: &str) -> bool {
        self.owner || self.permissions.iter().any(|p| p == code)
    }
    pub fn require(&self, code: &str) -> AppResult<()> {
        if self.can(code) {
            Ok(())
        } else {
            Err(Fault::denied())
        }
    }
    pub fn module(&self, key: &str) -> bool {
        matches!(key, "cash" | "counter" | "system" | "user" | "me")
            && (self.owner
                || key == "me"
                || self
                    .permissions
                    .iter()
                    .any(|p| p.split('.').next() == Some(key) && p.ends_with(".read")))
    }
    #[cfg(test)]
    pub fn owner() -> Self {
        Self {
            id: "01900000-0000-7000-8000-000000000001".parse().unwrap(),
            username: "owner".into(),
            owner: true,
            permissions: vec![],
        }
    }
}

#[cfg(test)]
pub fn test_db() -> Connection {
    let mut c = Connection::open_in_memory().unwrap();
    c.pragma_update(None, "foreign_keys", true).unwrap();
    migrate(&mut c).unwrap();
    c.execute("INSERT INTO users(id,username,name,password_hash,owner,created_at,created_by) VALUES(?1,'owner','Owner','!',1,?2,?1)",params![Actor::owner().id,now()]).unwrap();
    c
}

pub fn audit(
    c: &Connection,
    actor: &Actor,
    code: &str,
    entity_id: Id,
    notes: &str,
) -> AppResult<()> {
    let mut parts = code.splitn(3, '.');
    let (Some(module), Some(entity), Some(operation)) = (parts.next(), parts.next(), parts.next())
    else {
        return Err(Fault::internal());
    };
    c.execute("INSERT INTO activity(module,entity,operation,actor,entity_id,notes,occurred_at) VALUES (?,?,?,?,?,?,?)",params![module,entity,operation,actor.id,entity_id,notes,now()])?;
    Ok(())
}

fn list<T>(
    c: &Connection,
    sql: &str,
    args: impl rusqlite::Params,
    map: impl FnMut(&rusqlite::Row<'_>) -> rusqlite::Result<T>,
) -> AppResult<Vec<T>> {
    Ok(c.prepare(sql)?
        .query_map(args, map)?
        .collect::<rusqlite::Result<Vec<_>>>()?)
}
fn actor(c: &Connection, id: Id) -> AppResult<Actor> {
    let (username, owner) =
        c.query_row("SELECT username,owner FROM users WHERE id=?", [id], |r| {
            Ok((r.get(0)?, r.get(1)?))
        })?;
    let permissions = list(
        c,
        "SELECT DISTINCT code FROM role_permissions JOIN permissions ON permissions.id=permission_id JOIN user_roles USING(role_id) WHERE user_id=? ORDER BY code",
        [id],
        |r| r.get(0),
    )?;
    Ok(Actor {
        id,
        username,
        owner,
        permissions,
    })
}
fn current(c: &Connection) -> AppResult<Option<(Actor, String)>> {
    let record:Option<(Id,String)>=c.query_row("SELECT u.id,l.ticket FROM login l JOIN users u ON l.user_id=u.id WHERE l.day=? AND u.state='active'
 AND (u.owner=1 OR EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id))
 AND NOT EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON ur.role_id=r.id WHERE ur.user_id=u.id AND r.archived_at IS NOT NULL)",
 [&now()[..10]],|r|Ok((r.get(0)?,r.get(1)?))).optional()?;
    match record {
        Some((id, ticket)) => Ok(Some((actor(c, id)?, ticket))),
        None => Ok(None),
    }
}

fn stage(c: &Connection) -> AppResult<&'static str> {
    if !c.query_row("SELECT EXISTS(SELECT 1 FROM users)", [], |r| {
        r.get::<_, bool>(0)
    })? {
        return Ok("owner");
    }
    if !c.query_row("SELECT EXISTS(SELECT 1 FROM store)", [], |r| {
        r.get::<_, bool>(0)
    })? {
        return Ok("store");
    }
    Ok("login")
}

fn profile(c: &Connection, id: Id) -> AppResult<Value> {
    Ok(c.query_row("SELECT username,name,mobile,email,phone,address,npwp,state FROM users WHERE id=?",[id],|r|Ok(json!({
 "id":id,"username":r.get::<_,String>(0)?,"name":r.get::<_,String>(1)?,"mobile":r.get::<_,String>(2)?,
 "email":r.get::<_,String>(3)?,"phone":r.get::<_,String>(4)?,"address":r.get::<_,String>(5)?,"npwp":r.get::<_,String>(6)?,"state":r.get::<_,String>(7)?
 })))?)
}
fn unique(
    c: &Connection,
    id: Option<Id>,
    username: &str,
    mobile: &str,
    email: &str,
) -> AppResult<()> {
    let conflict=c.query_row("SELECT CASE WHEN username=?2 OR mobile=?2 OR email=?2 THEN 'username' WHEN ?3<>'' AND (mobile=?3 OR username=?3) THEN 'mobile' ELSE 'email' END
 FROM users WHERE id IS NOT ?1 AND (username=?2 OR mobile=?2 OR email=?2 OR (?3<>'' AND (mobile=?3 OR username=?3)) OR (?4<>'' AND email=?4)) LIMIT 1",
 params![id,username,mobile,email],|r|r.get::<_,String>(0)).optional()?;
    if let Some(field) = conflict {
        return Err(Fault::new(
            &field,
            match field.as_str() {
                "mobile" => "Nomor HP sudah digunakan. Masukkan nomor lain.",
                "username" => "Username sudah digunakan. Pilih username lain.",
                _ => "Email sudah digunakan. Masukkan email lain.",
            },
        ));
    }
    Ok(())
}

impl Database {
    pub fn transact<T>(
        &self,
        write: bool,
        operation: impl FnOnce(&Connection) -> AppResult<T>,
    ) -> AppResult<T> {
        let mut lock = self.0.lock().map_err(|_| Fault::internal())?;
        let tx = lock.transaction_with_behavior(if write {
            TransactionBehavior::Immediate
        } else {
            TransactionBehavior::Deferred
        })?;
        match operation(&tx) {
            Ok(result) => {
                tx.commit()?;
                Ok(result)
            }
            Err(failure) => {
                tx.rollback()?;
                if failure.incident
                    && let Ok(Some((actor, _))) = current(&lock)
                {
                    // Keep the incident separate from the failed write and omit technical details.
                    let _ = audit(
                        &lock,
                        &actor,
                        "system.error.record",
                        actor.id,
                        "Operasi basis data gagal.",
                    );
                }
                Err(failure)
            }
        }
    }
    pub fn authorized<T>(
        &self,
        ticket: &str,
        write: bool,
        operation: impl FnOnce(&Connection, &Actor) -> AppResult<T>,
    ) -> AppResult<T> {
        self.transact(write, |c| {
            let (user, stored) = current(c)?.ok_or_else(Fault::expired)?;
            if ticket != stored {
                return Err(Fault::expired());
            }
            operation(c, &user)
        })
    }
    pub fn launch(&self) -> AppResult<Value> {
        self.transact(false, |c| {
            let stage = stage(c)?;
            if stage != "login" {
                return Ok(json!({"stage":stage}));
            }
            let store: String = c.query_row("SELECT name FROM store", [], |r| r.get(0))?;
            let Some((actor, ticket)) = current(c)? else {
                return Ok(json!({"stage":"login","store":store}));
            };
            let mut user = profile(c, actor.id)?;
            let pins: String =
                c.query_row("SELECT pins FROM users WHERE id=?", [actor.id], |r| {
                    r.get(0)
                })?;
            user["pins"] = serde_json::from_str(&pins).map_err(|_| Fault::internal())?;
            user["owner"] = json!(actor.owner);
            user["permissions"] = json!(actor.permissions);
            Ok(json!({"stage":"home","user":user,"ticket":ticket,"store":store}))
        })
    }
    pub fn register_owner(&self, input: Owner) -> AppResult<()> {
        self.transact(true, |c| create_owner(c, input))
    }
    pub fn finish_setup(&self, input: Store) -> AppResult<()> {
        self.transact(true, |c| {
            if stage(c)? != "store" {
                return Err(Fault::denied());
            }
            if input.name.trim().chars().count() < 3 {
                return Err(Fault::new("name", "Masukkan nama toko minimal 3 karakter."));
            }
            if input.address.trim().chars().count() < 10 {
                return Err(Fault::new(
                    "address",
                    "Masukkan alamat toko minimal 10 karakter.",
                ));
            }
            if !input.company.is_empty() && input.company.trim().chars().count() < 3 {
                return Err(Fault::new(
                    "company",
                    "Masukkan nama perusahaan minimal 3 karakter.",
                ));
            }
            if input.mobile.is_empty() {
                return Err(Fault::new("mobile", "Masukkan nomor HP toko."));
            }
            identity::contact(&input.mobile, "")?;
            let owner = c.query_row("SELECT id FROM users WHERE owner=1", [], |r| r.get(0))?;
            let store = Id::new();
            c.execute(
                "INSERT INTO store(id,name,address,company,phone,mobile,npwp,created_at,created_by) VALUES(?,?,?,?,?,?,?,?,?)",
                params![
                    store,
                    input.name.trim(),
                    input.address.trim(),
                    input.company.trim(),
                    input.phone,
                    input.mobile,
                    input.npwp,
                    now(), owner
                ],
            )?;
            audit(c, &actor(c, owner)?, "system.store.create", store, &input.name)
        })
    }
    pub fn login(&self, identifier: &str, password: &str) -> AppResult<()> {
        self.transact(true, |c| sign_in(c, identifier, password))
    }
    pub fn logout(&self, ticket: &str) -> AppResult<()> {
        self.authorized(ticket, true, |c, a| {
            c.execute("DELETE FROM login", [])?;
            audit(c, a, "user.login.close", a.id, "")
        })
    }
}

impl Database {
    pub fn admin_snapshot(&self, ticket: &str, section: &str) -> AppResult<Value> {
        self.authorized(ticket, false, |c, a| admin_data(c, a, section))
    }

    pub fn admin_action(&self, ticket: &str, request: Action) -> AppResult<Value> {
        self.authorized(ticket, true, |c, a| apply_action(c, a, request))
    }
}

fn create_owner(c: &Connection, input: Owner) -> AppResult<()> {
    if stage(c)? != "owner" {
        return Err(Fault::denied());
    }
    identity::validate_user(
        &input.name,
        &input.username,
        &input.mobile,
        &input.email,
        &input.phone,
    )?;
    let hash = identity::new_hash(&input.password, &input.confirm)?;
    let id = Id::new();
    c.execute("INSERT INTO users(id,name,username,password_hash,mobile,email,phone,owner,created_at,created_by) VALUES(?1,?2,?3,?4,?5,?6,?7,1,?8,?1)",params![id,input.name.trim(),input.username,hash,input.mobile,input.email,input.phone,now()])?;
    audit(c, &actor(c, id)?, "user.account.create", id, "System Owner")
}

fn sign_in(c: &Connection, identifier: &str, password: &str) -> AppResult<()> {
    if stage(c)? != "login" || current(c)?.is_some() {
        return Err(Fault::denied());
    }
    if identifier.trim().chars().count() < 3 {
        return Err(Fault::new(
            "identifier",
            "Masukkan username, nomor HP, atau email minimal 3 karakter.",
        ));
    }
    let invalid = || {
        Fault::new(
            "password",
            "Identitas atau password salah. Periksa kembali data login Anda.",
        )
    };
    let (id, stored, state): (Id, String, String) = c
        .query_row(
            "SELECT id,password_hash,state FROM users WHERE username=?1 OR mobile=?1 OR email=?1",
            [identifier.trim()],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )
        .optional()?
        .ok_or_else(invalid)?;
    if !identity::matches(password, &stored) {
        return Err(invalid());
    }
    if state != "active" {
        return Err(Fault::new(
            "identifier",
            "Akun tidak aktif. Hubungi administrator untuk mengaktifkannya kembali.",
        ));
    }
    c.execute(
        "INSERT INTO login(user_id,day,ticket) VALUES(?,?,?) ON CONFLICT(singleton) DO UPDATE SET user_id=excluded.user_id,day=excluded.day,ticket=excluded.ticket",
        params![id, &now()[..10], identity::ticket()?],
    )?;
    let (actor, _) = current(c)?.ok_or_else(invalid)?;
    audit(c, &actor, "user.login.open", id, "")
}

fn admin_data(c: &Connection, a: &Actor, section: &str) -> AppResult<Value> {
    let mut data = json!({});
    match section {
        "accounts" | "roles" | "permissions" => {
            let entity = match section {
                "accounts" => "account",
                "roles" => "role",
                _ => "permission",
            };
            a.require(&format!("user.{entity}.read"))?;
            if section == "accounts" {
                let users = list(
                    c,
                    "SELECT id,username,owner FROM users ORDER BY owner DESC,username",
                    [],
                    |r| {
                        Ok((
                            r.get::<_, Id>(0)?,
                            r.get::<_, String>(1)?,
                            r.get::<_, bool>(2)?,
                        ))
                    },
                )?;
                let mut accounts = vec![];
                for (id, username, owner) in users {
                    if owner {
                        accounts.push(json!({"id":id,"username":username,"owner":true}));
                        continue;
                    }
                    let mut account = profile(c, id)?;
                    account["manageable"] = json!(can_manage(c, a, id)?);
                    account["roles"] = json!(list(
                        c,
                        "SELECT role_id FROM user_roles WHERE user_id=?",
                        [id],
                        |r| r.get::<_, Id>(0)
                    )?);
                    accounts.push(account)
                }
                data["accounts"] = json!(accounts);
            }
            if section == "roles"
                || (section == "accounts"
                    && (a.can("user.role.read")
                        || a.can("user.account.create")
                        || a.can("user.account.update")))
            {
                let mut roles = list(
                    c,
                    "SELECT id,name,builtin,archived_at FROM roles ORDER BY archived_at IS NOT NULL,created_at,name",
                    [],
                    |r| {
                        Ok(
                            json!({"id":r.get::<_,Id>(0)?,"name":r.get::<_,String>(1)?,"builtin":r.get::<_,bool>(2)?,"archived":r.get::<_,Option<String>>(3)?}),
                        )
                    },
                )?;
                for role in &mut roles {
                    let codes = role_codes(
                        c,
                        serde_json::from_value(role["id"].clone())
                            .map_err(|_| Fault::internal())?,
                    )?;
                    role["manageable"] = json!(codes.iter().all(|code| a.can(code)));
                    if section == "roles" && a.can("user.permission.read") {
                        role["permissions"] = json!(codes);
                    }
                }
                data["roles"] = json!(roles);
            }
            if section != "accounts" && a.can("user.permission.read") {
                data["permissions"] = json!(list(
                    c,
                    "SELECT code,entity,label,description FROM permissions ORDER BY code",
                    [],
                    |r| Ok(
                        json!({"code":r.get::<_,String>(0)?,"entity":r.get::<_,String>(1)?,"label":r.get::<_,String>(2)?,"description":r.get::<_,String>(3)?})
                    )
                )?);
            }
        }
        "rules" => {
            a.require("system.rule.read")?;
            data["rules"] = json!(list(
                c,
                "SELECT kind,enabled,minimum FROM description_rules ORDER BY CASE kind WHEN 'opening' THEN 0 WHEN 'income' THEN 1 WHEN 'expense' THEN 2 WHEN 'transfer' THEN 3 WHEN 'adjustment' THEN 4 ELSE 5 END",
                [],
                |r| Ok(
                    json!({"kind":r.get::<_,String>(0)?,"enabled":r.get::<_,bool>(1)?,"minimum":r.get::<_,i64>(2)?})
                )
            )?);
        }
        "activity" => {
            a.require("system.activity.read")?;
            data["entries"] = json!(list(
                c,
                "SELECT l.id,l.module,l.entity,l.operation,u.username,l.entity_id,l.notes,l.occurred_at FROM activity l JOIN users u ON u.id=l.actor ORDER BY l.occurred_at DESC,l.id DESC",
                [],
                |r| Ok(
                    json!({"id":r.get::<_,Id>(0)?,"module":r.get::<_,String>(1)?,"entity":r.get::<_,String>(2)?,"operation":r.get::<_,String>(3)?,"actor":r.get::<_,String>(4)?,"entityId":r.get::<_,Id>(5)?,"notes":r.get::<_,String>(6)?,"time":r.get::<_,String>(7)?})
                )
            )?);
        }
        _ => return Err(Fault::denied()),
    }
    Ok(data)
}

fn apply_action(c: &Connection, a: &Actor, request: Action) -> AppResult<Value> {
    let mut result = Value::Null;
    match &request {
        Action::User { .. } | Action::Reset { .. } | Action::Status { .. } => {
            a.require("user.account.read")?
        }
        Action::Role { .. } | Action::Archive { .. } => a.require("user.role.read")?,
        Action::Rule { .. } => a.require("system.rule.read")?,
        Action::Delete { .. } => a.require("system.activity.read")?,
        _ => {}
    }
    match request {
        Action::Profile { profile: p } => {
            update_profile(c, a, a.id, &p)?;
            audit(c, a, "me.profile.update", a.id, "")?;
        }
        Action::Password {
            current,
            password,
            confirm,
        } => {
            let stored: String =
                c.query_row("SELECT password_hash FROM users WHERE id=?", [a.id], |r| {
                    r.get(0)
                })?;
            if !identity::matches(&current, &stored) {
                return Err(Fault::new(
                    "current",
                    "Password saat ini salah. Masukkan kembali.",
                ));
            }
            let hash = identity::new_hash(&password, &confirm)?;
            c.execute(
                "UPDATE users SET password_hash=?,modified_at=?,modified_by=? WHERE id=?",
                params![hash, now(), a.id, a.id],
            )?;
            audit(c, a, "me.password.update", a.id, "")?;
        }
        Action::Pins { pins } => {
            if pins
                .iter()
                .enumerate()
                .any(|(i, p)| !a.module(p) || pins[..i].contains(p))
            {
                return Err(Fault::denied());
            }
            c.execute(
                "UPDATE users SET pins=?,modified_at=?,modified_by=? WHERE id=?",
                params![json!(pins).to_string(), now(), a.id, a.id],
            )?;
        }
        Action::User {
            id,
            profile: p,
            roles,
        } => {
            let code = if id.is_some() {
                "user.account.update"
            } else {
                "user.account.create"
            };
            a.require(code)?;
            if roles.is_empty() {
                return Err(Fault::new("roles", "Pilih minimal satu peran aktif."));
            }
            for (i, role) in roles.iter().enumerate() {
                check_role(c, a, *role)?;
                if roles[..i].contains(role)
                    || !c.query_row(
                        "SELECT EXISTS(SELECT 1 FROM roles WHERE id=? AND archived_at IS NULL)",
                        [role],
                        |r| r.get::<_, bool>(0),
                    )?
                {
                    return Err(Fault::new("roles", "Pilih peran aktif yang berbeda."));
                }
            }
            let id = if let Some(id) = id {
                if !can_manage(c, a, id)? {
                    return Err(Fault::denied());
                }
                update_profile(c, a, id, &p)?;
                c.execute("DELETE FROM user_roles WHERE user_id=?", [id])?;
                id
            } else {
                identity::validate_user(&p.name, &p.username, &p.mobile, &p.email, &p.phone)?;
                unique(c, None, &p.username, &p.mobile, &p.email)?;
                let password = identity::generated_password()?;
                let hash = identity::new_hash(&password, &password)?;
                let id = Id::new();
                c.execute("INSERT INTO users(id,username,name,mobile,email,address,phone,npwp,password_hash,created_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
 params![id,p.username,p.name.trim(),p.mobile,p.email,p.address.trim(),p.phone,p.npwp,hash,now(),a.id])?;
                result = json!(password);
                id
            };
            for role in &roles {
                c.execute(
                    "INSERT INTO user_roles(user_id,role_id) VALUES(?,?)",
                    params![id, role],
                )?;
            }
            audit(
                c,
                a,
                code,
                id,
                &format!(
                    "{} · Peran {}",
                    p.username,
                    roles
                        .iter()
                        .map(Id::to_string)
                        .collect::<Vec<_>>()
                        .join(", ")
                ),
            )?;
        }
        Action::Status { id, state } => {
            a.require("user.account.status")?;
            if !can_manage(c, a, id)? || !matches!(state.as_str(), "active" | "disabled") {
                return Err(Fault::denied());
            }
            c.execute(
                "UPDATE users SET state=?,modified_at=?,modified_by=? WHERE id=?",
                params![state, now(), a.id, id],
            )?;
            audit(
                c,
                a,
                "user.account.status",
                id,
                match state.as_str() {
                    "active" => "Aktif",
                    _ => "Nonaktif",
                },
            )?;
        }
        Action::Reset { id } => {
            a.require("user.account.reset")?;
            if !can_manage(c, a, id)? {
                return Err(Fault::denied());
            }
            let password = identity::generated_password()?;
            let hash = identity::new_hash(&password, &password)?;
            c.execute(
                "UPDATE users SET password_hash=?,modified_at=?,modified_by=? WHERE id=?",
                params![hash, now(), a.id, id],
            )?;
            audit(c, a, "user.account.reset", id, "")?;
            result = json!(password);
        }
        Action::Role {
            id,
            name,
            permissions,
        } => {
            let code = if id.is_some() {
                "user.role.update"
            } else {
                "user.role.create"
            };
            a.require(code)?;
            a.require("user.permission.read")?;
            if let Some(role_id) = id {
                check_role(c, a, role_id)?;
            }
            if !permissions.iter().all(|p| a.can(p)) {
                return Err(Fault::new(
                    "permissions",
                    "Anda hanya dapat memberikan izin yang Anda miliki.",
                ));
            }
            let name = name.trim();
            if name.is_empty() {
                return Err(Fault::new("name", "Masukkan nama peran."));
            }
            if c.query_row(
                "SELECT EXISTS(SELECT 1 FROM roles WHERE name=? AND id IS NOT ?)",
                params![name, id],
                |r| r.get::<_, bool>(0),
            )? {
                return Err(Fault::new(
                    "name",
                    "Nama peran sudah digunakan. Masukkan nama lain.",
                ));
            }
            let id = if let Some(id) = id {
                if c.execute("UPDATE roles SET name=?,modified_at=?,modified_by=? WHERE id=? AND builtin=0 AND archived_at IS NULL",params![name,now(),a.id,id])?!=1{return Err(Fault::denied())}
                c.execute("DELETE FROM role_permissions WHERE role_id=?", [id])?;
                id
            } else {
                let id = Id::new();
                c.execute(
                    "INSERT INTO roles(id,name,created_at,created_by) VALUES(?,?,?,?)",
                    params![id, name, now(), a.id],
                )?;
                id
            };
            for perm in permissions {
                if c.execute("INSERT OR IGNORE INTO role_permissions(role_id,permission_id) SELECT ?,id FROM permissions WHERE code=?",params![id,perm])?!=1{return Err(Fault::new("permissions","Pilih izin yang tersedia tanpa duplikasi."))}
            }
            audit(c, a, code, id, name)?;
        }
        Action::Archive { id } => {
            a.require("user.role.archive")?;
            check_role(c, a, id)?;
            if c.execute("UPDATE roles SET archived_at=?,archived_by=? WHERE id=? AND builtin=0 AND archived_at IS NULL",params![now(),a.id,id])?!=1{return Err(Fault::denied())}
            audit(c, a, "user.role.archive", id, "")?;
        }
        Action::Rule {
            kind,
            enabled,
            minimum,
        } => {
            a.require("system.rule.update")?;
            if !(0..=i64::from(i32::MAX)).contains(&minimum) || (enabled && minimum == 0) {
                return Err(Fault::new(
                    "minimum",
                    "Masukkan jumlah karakter yang valid. Gunakan minimal 1 jika aturan aktif.",
                ));
            }
            if c.execute("UPDATE description_rules SET enabled=?,minimum=?,modified_at=?,modified_by=? WHERE kind=?",params![enabled,minimum,now(),a.id,kind])?!=1{return Err(Fault::denied())}
            let id = c.query_row(
                "SELECT id FROM description_rules WHERE kind=?",
                [&kind],
                |r| r.get(0),
            )?;
            let label = match kind.as_str() {
                "opening" => "Saldo awal",
                "income" => "Pemasukan",
                "expense" => "Pengeluaran",
                "adjustment" => "Penyesuaian",
                "reversal" => "Pembalikan",
                _ => "Transfer",
            };
            audit(
                c,
                a,
                "system.rule.update",
                id,
                &format!(
                    "{label} · {}",
                    if enabled {
                        format!("{minimum} karakter")
                    } else {
                        "Nonaktif".into()
                    }
                ),
            )?;
        }
        Action::Delete { id } => {
            a.require("system.activity.delete")?;
            if c.execute("DELETE FROM activity WHERE id=?", [id])? != 1 {
                return Err(Fault::new("", "Entri log sudah tidak tersedia."));
            }
        }
    }
    Ok(result)
}

fn role_codes(c: &Connection, id: Id) -> AppResult<Vec<String>> {
    list(
        c,
        "SELECT code FROM role_permissions JOIN permissions ON permissions.id=permission_id WHERE role_id=?",
        [id],
        |r| r.get(0),
    )
}
fn check_role(c: &Connection, a: &Actor, id: Id) -> AppResult<()> {
    if role_codes(c, id)?.iter().all(|code| a.can(code)) {
        Ok(())
    } else {
        Err(Fault::new(
            "roles",
            "Pilih peran dengan izin yang Anda miliki.",
        ))
    }
}
fn can_manage(c: &Connection, a: &Actor, id: Id) -> AppResult<bool> {
    if id == a.id {
        return Ok(false);
    }
    let target = actor(c, id)?;
    Ok(!target.owner && target.permissions.iter().all(|p| a.can(p)))
}
fn update_profile(c: &Connection, a: &Actor, id: Id, p: &Profile) -> AppResult<()> {
    identity::validate_user(&p.name, &p.username, &p.mobile, &p.email, &p.phone)?;
    unique(c, Some(id), &p.username, &p.mobile, &p.email)?;
    if c.execute("UPDATE users SET name=?,mobile=?,email=?,address=?,phone=?,npwp=?,modified_at=?,modified_by=? WHERE id=? AND username=? COLLATE BINARY",
 params![p.name.trim(),p.mobile,p.email,p.address.trim(),p.phone,p.npwp,now(),a.id,id,p.username])?!=1{return Err(Fault::new("username","Username tidak dapat diubah."))}
    Ok(())
}
