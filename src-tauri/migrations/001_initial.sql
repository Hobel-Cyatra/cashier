PRAGMA application_id=1212367705;

CREATE TABLE users (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    mobile TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '' COLLATE NOCASE,
    phone TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    npwp TEXT NOT NULL DEFAULT '',
    state TEXT NOT NULL DEFAULT 'active' CHECK(state IN ('active','disabled')),
    owner INTEGER NOT NULL DEFAULT 0 CHECK(owner IN (0,1)),
    theme TEXT NOT NULL DEFAULT 'system' CHECK(theme IN ('system','light','dark')),
    pins TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    created_by TEXT REFERENCES users(id),
    modified_at TEXT,
    modified_by TEXT REFERENCES users(id)
) STRICT;

CREATE UNIQUE INDEX one_owner ON users(owner) WHERE owner=1;
CREATE UNIQUE INDEX user_mobile ON users(mobile) WHERE mobile<>'';
CREATE UNIQUE INDEX user_email ON users(email) WHERE email<>'';

CREATE TABLE store (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    singleton INTEGER NOT NULL UNIQUE DEFAULT 1 CHECK(singleton=1),
    name TEXT NOT NULL,
    address TEXT NOT NULL,
    company TEXT NOT NULL,
    phone TEXT NOT NULL,
    mobile TEXT NOT NULL,
    npwp TEXT NOT NULL,
    created_at TEXT NOT NULL,
    created_by TEXT NOT NULL REFERENCES users(id)
) STRICT;

CREATE TABLE login (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    singleton INTEGER NOT NULL UNIQUE DEFAULT 1 CHECK(singleton=1),
    user_id TEXT NOT NULL REFERENCES users(id),
    day TEXT NOT NULL,
    ticket TEXT NOT NULL
) STRICT;

CREATE TABLE roles (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    builtin INTEGER NOT NULL DEFAULT 0 CHECK(builtin IN (0,1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by TEXT REFERENCES users(id),
    modified_at TEXT,
    modified_by TEXT REFERENCES users(id),
    archived_at TEXT,
    archived_by TEXT REFERENCES users(id)
) STRICT;

CREATE TABLE permissions (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    code TEXT NOT NULL UNIQUE,
    entity TEXT NOT NULL,
    label TEXT NOT NULL,
    description TEXT NOT NULL
) STRICT;

CREATE TABLE role_permissions (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    role_id TEXT NOT NULL REFERENCES roles(id),
    permission_id TEXT NOT NULL REFERENCES permissions(id),
    UNIQUE(role_id,permission_id)
) STRICT;

CREATE TABLE user_roles (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    user_id TEXT NOT NULL REFERENCES users(id),
    role_id TEXT NOT NULL REFERENCES roles(id),
    UNIQUE(user_id,role_id)
) STRICT;

INSERT INTO permissions(code,entity,label,description) VALUES
    ('cash.account.read', 'Akun kas', 'Lihat', 'Mengizinkan tindakan lihat pada akun kas.'),
    ('cash.account.create', 'Akun kas', 'Tambah', 'Mengizinkan tindakan tambah pada akun kas.'),
    ('cash.transaction.read', 'Transaksi kas', 'Lihat', 'Mengizinkan tindakan lihat pada transaksi kas.'),
    ('cash.transaction.create', 'Transaksi kas', 'Tambah', 'Mengizinkan tindakan tambah pada transaksi kas.'),
    ('cash.transaction.post', 'Transaksi kas', 'Bukukan', 'Mengizinkan tindakan bukukan pada transaksi kas.'),
    ('cash.transaction.adjust', 'Transaksi kas', 'Sesuaikan selisih awal', 'Mengizinkan tindakan sesuaikan selisih awal pada transaksi kas.'),
    ('cash.setting.read', 'Pengaturan Kas Cepat', 'Lihat', 'Mengizinkan tindakan lihat pada pengaturan Kas Cepat.'),
    ('cash.setting.update', 'Pengaturan Kas Cepat', 'Edit', 'Mengizinkan tindakan edit pada pengaturan Kas Cepat.'),
    ('cash.session.read', 'Hasil sesi', 'Lihat', 'Mengizinkan tindakan lihat pada hasil sesi.'),
    ('cash.session.post', 'Hasil sesi', 'Bukukan', 'Mengizinkan tindakan bukukan pada hasil sesi.'),
    ('counter.account.read', 'Akun Kas Cepat', 'Lihat', 'Mengizinkan tindakan lihat pada akun Kas Cepat.'),
    ('counter.account.update', 'Akun Kas Cepat', 'Edit', 'Mengizinkan tindakan edit pada akun Kas Cepat.'),
    ('counter.session.read', 'Sesi kasir', 'Lihat', 'Mengizinkan tindakan lihat pada sesi kasir.'),
    ('counter.session.open', 'Sesi kasir', 'Buka', 'Mengizinkan tindakan buka pada sesi kasir.'),
    ('counter.session.close', 'Sesi kasir', 'Tutup', 'Mengizinkan tindakan tutup pada sesi kasir.'),
    ('counter.transaction.read', 'Transaksi Kas Cepat', 'Lihat', 'Mengizinkan tindakan lihat pada transaksi Kas Cepat.'),
    ('counter.transaction.create', 'Transaksi Kas Cepat', 'Tambah', 'Mengizinkan tindakan tambah pada transaksi Kas Cepat.'),
    ('counter.transaction.custom', 'Transaksi Kas Cepat', 'Catat transaksi kustom', 'Mengizinkan tindakan catat transaksi kustom pada transaksi Kas Cepat.'),
    ('counter.transaction.fee', 'Transaksi Kas Cepat', 'Ubah biaya jasa', 'Mengizinkan tindakan ubah biaya jasa pada transaksi Kas Cepat.'),
    ('counter.history.read', 'Riwayat sesi', 'Lihat', 'Mengizinkan tindakan lihat pada riwayat sesi.'),
    ('user.account.read', 'Pengguna', 'Lihat', 'Mengizinkan tindakan lihat pada pengguna.'),
    ('user.account.create', 'Pengguna', 'Tambah', 'Mengizinkan tindakan tambah pada pengguna.'),
    ('user.account.update', 'Pengguna', 'Edit', 'Mengizinkan tindakan edit pada pengguna.'),
    ('user.account.reset', 'Pengguna', 'Atur ulang password', 'Mengizinkan tindakan atur ulang password pada pengguna.'),
    ('user.account.status', 'Pengguna', 'Ubah status', 'Mengizinkan tindakan ubah status pada pengguna.'),
    ('user.role.read', 'Peran', 'Lihat', 'Mengizinkan tindakan lihat pada peran.'),
    ('user.role.create', 'Peran', 'Tambah', 'Mengizinkan tindakan tambah pada peran.'),
    ('user.role.update', 'Peran', 'Edit', 'Mengizinkan tindakan edit pada peran.'),
    ('user.role.archive', 'Peran', 'Arsipkan', 'Mengizinkan tindakan arsipkan pada peran.'),
    ('user.permission.read', 'Daftar izin', 'Lihat', 'Mengizinkan tindakan lihat pada daftar izin.'),
    ('system.rule.read', 'Aturan keterangan', 'Lihat', 'Mengizinkan tindakan lihat pada aturan keterangan.'),
    ('system.rule.update', 'Aturan keterangan', 'Edit', 'Mengizinkan tindakan edit pada aturan keterangan.'),
    ('system.activity.read', 'Log aktivitas', 'Lihat', 'Mengizinkan tindakan lihat pada log aktivitas.'),
    ('system.activity.delete', 'Log aktivitas', 'Hapus', 'Mengizinkan tindakan hapus pada log aktivitas.');

INSERT INTO roles(name,builtin) VALUES
    ('Kas Admin',1),('Kas Counter Admin',1),('User Admin',1),('System Admin',1);

INSERT INTO role_permissions(role_id,permission_id)
SELECT r.id, p.id FROM permissions p JOIN roles r
    ON r.name=CASE substr(p.code,1,instr(p.code,'.')-1)
        WHEN 'cash' THEN 'Kas Admin' WHEN 'counter' THEN 'Kas Counter Admin'
        WHEN 'user' THEN 'User Admin' WHEN 'system' THEN 'System Admin'
    END;

CREATE TABLE description_rules (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    kind TEXT NOT NULL UNIQUE,
    enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
    minimum INTEGER NOT NULL CHECK(minimum>=0),
    modified_at TEXT,
    modified_by TEXT REFERENCES users(id)
) STRICT;

INSERT INTO description_rules(kind,enabled,minimum) VALUES
    ('opening',0,0),('income',1,3),('expense',1,3),('transfer',1,3),
    ('adjustment',1,50),('reversal',1,100);

CREATE TABLE activity (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    module TEXT NOT NULL,
    entity TEXT NOT NULL,
    operation TEXT NOT NULL,
    actor TEXT NOT NULL REFERENCES users(id),
    entity_id TEXT NOT NULL,
    notes TEXT NOT NULL,
    occurred_at TEXT NOT NULL
) STRICT;

CREATE TABLE money_contract (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    version INTEGER NOT NULL UNIQUE,
    currency TEXT NOT NULL,
    scale INTEGER NOT NULL
) STRICT;
INSERT INTO money_contract(version,currency,scale) VALUES (1, 'IDR', 6);

CREATE TABLE cash_accounts (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    kind TEXT NOT NULL CHECK(kind IN ('cash','bank','wallet')),
    balance INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1)),
    created_at TEXT NOT NULL,
    created_by TEXT NOT NULL REFERENCES users(id),
    modified_at TEXT,
    modified_by TEXT REFERENCES users(id)
) STRICT;

CREATE TABLE cash_settings (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    singleton INTEGER NOT NULL UNIQUE DEFAULT 1 CHECK(singleton=1),
    sale TEXT REFERENCES cash_accounts(id),
    voucher TEXT REFERENCES cash_accounts(id),
    withdrawal_receiver TEXT REFERENCES cash_accounts(id),
    withdrawal_source TEXT REFERENCES cash_accounts(id),
    withdrawal_fee_account TEXT REFERENCES cash_accounts(id),
    transfer_receiver TEXT REFERENCES cash_accounts(id),
    transfer_source TEXT REFERENCES cash_accounts(id),
    transfer_fee_account TEXT REFERENCES cash_accounts(id),
    topup_receiver TEXT REFERENCES cash_accounts(id),
    topup_source TEXT REFERENCES cash_accounts(id),
    topup_fee_account TEXT REFERENCES cash_accounts(id),
    platform_fee INTEGER NOT NULL DEFAULT 0 CHECK(platform_fee>=0),
    platform_source TEXT REFERENCES cash_accounts(id),
    modified_at TEXT,
    modified_by TEXT REFERENCES users(id)
) STRICT;
INSERT INTO cash_settings DEFAULT VALUES;

CREATE TABLE cash_tariffs (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    kind TEXT NOT NULL CHECK(kind IN ('withdrawal','transfer','topup')),
    lower_bound INTEGER NOT NULL CHECK(lower_bound>=0),
    upper_bound INTEGER NOT NULL CHECK(upper_bound>lower_bound AND upper_bound<=10000000000000),
    fee INTEGER NOT NULL CHECK(fee>=0),
    created_at TEXT NOT NULL,
    created_by TEXT NOT NULL REFERENCES users(id),
    modified_at TEXT,
    modified_by TEXT REFERENCES users(id)
) STRICT;

CREATE TABLE cash_sessions (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    drawer TEXT NOT NULL REFERENCES cash_accounts(id),
    actual INTEGER NOT NULL CHECK(actual>=0),
    closing INTEGER CHECK(closing>=0),
    created_at TEXT NOT NULL,
    created_by TEXT NOT NULL REFERENCES users(id),
    closed_at TEXT,
    closed_by TEXT REFERENCES users(id),
    CHECK((closed_at IS NULL)=(closing IS NULL) AND (closed_at IS NULL)=(closed_by IS NULL))
) STRICT;
CREATE UNIQUE INDEX single_running_session ON cash_sessions((1)) WHERE closed_at IS NULL;

CREATE TABLE cash_session_accounts (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    session TEXT NOT NULL REFERENCES cash_sessions(id),
    account TEXT NOT NULL REFERENCES cash_accounts(id),
    opening INTEGER NOT NULL,
    adjustment INTEGER NOT NULL DEFAULT 0,
    incoming INTEGER NOT NULL DEFAULT 0 CHECK(incoming>=0),
    outgoing INTEGER NOT NULL DEFAULT 0 CHECK(outgoing>=0),
    UNIQUE(session,account)
) STRICT;

CREATE TABLE cash_entries (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    kind TEXT NOT NULL CHECK(kind IN ('opening','income','expense','transfer','adjustment','reversal','session')),
    description TEXT NOT NULL,
    session TEXT REFERENCES cash_sessions(id),
    reversal TEXT UNIQUE REFERENCES cash_entries(id),
    created_at TEXT NOT NULL,
    created_by TEXT NOT NULL REFERENCES users(id),
    posted_at TEXT,
    posted_by TEXT REFERENCES users(id),
    UNIQUE(session,kind),
    CHECK((kind='reversal')=(reversal IS NOT NULL)),
    CHECK((posted_at IS NULL)=(posted_by IS NULL))
) STRICT;
CREATE TABLE cash_lines (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    entry TEXT NOT NULL REFERENCES cash_entries(id),
    account TEXT NOT NULL REFERENCES cash_accounts(id),
    amount INTEGER NOT NULL,
    UNIQUE(entry,account)
) STRICT;

CREATE TABLE cash_payments (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    session TEXT NOT NULL REFERENCES cash_sessions(id),
    kind TEXT NOT NULL CHECK(kind IN ('sale','voucher','withdrawal','transfer','topup','custom')),
    amount INTEGER NOT NULL CHECK(amount>0),
    fee INTEGER NOT NULL CHECK(fee>=0),
    platform_fee INTEGER NOT NULL CHECK(platform_fee>=0),
    total INTEGER NOT NULL CHECK(total>=amount),
    notes TEXT NOT NULL,
    created_at TEXT NOT NULL,
    created_by TEXT NOT NULL REFERENCES users(id)
) STRICT;
CREATE INDEX cash_payments_by_session ON cash_payments(session);

CREATE TABLE cash_components (
    id TEXT PRIMARY KEY DEFAULT (uuid_v7()) CHECK(is_uuid_v7(id)),
    payment TEXT NOT NULL REFERENCES cash_payments(id),
    component TEXT NOT NULL CHECK(component IN ('principal','fee','platform','sale','voucher','custom')),
    direction TEXT NOT NULL CHECK(direction IN ('in','out')),
    account TEXT NOT NULL REFERENCES cash_accounts(id),
    amount INTEGER NOT NULL CHECK(amount>=0),
    UNIQUE(payment,component,direction)
) STRICT;
