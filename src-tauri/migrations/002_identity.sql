CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    mobile TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '' COLLATE NOCASE,
    phone TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    npwp TEXT NOT NULL DEFAULT '',
    state TEXT NOT NULL DEFAULT 'active' CHECK(state IN ('active','disabled','locked')),
    owner INTEGER NOT NULL DEFAULT 0 CHECK(owner IN (0,1)),
    pins TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    created_by INTEGER REFERENCES users(id),
    modified_at TEXT,
    modified_by INTEGER REFERENCES users(id)
) STRICT;

CREATE UNIQUE INDEX one_owner ON users(owner) WHERE owner=1;
CREATE UNIQUE INDEX user_mobile ON users(mobile) WHERE mobile<>'';
CREATE UNIQUE INDEX user_email ON users(email) WHERE email<>'';

CREATE TABLE store (
    id INTEGER PRIMARY KEY CHECK(id=1),
    name TEXT NOT NULL,
    address TEXT NOT NULL,
    company TEXT NOT NULL,
    phone TEXT NOT NULL,
    mobile TEXT NOT NULL,
    npwp TEXT NOT NULL,
    created_at TEXT NOT NULL,
    created_by INTEGER NOT NULL REFERENCES users(id)
) STRICT;

CREATE TABLE login (
    id INTEGER PRIMARY KEY CHECK(id=1),
    user_id INTEGER NOT NULL REFERENCES users(id),
    day TEXT NOT NULL,
    ticket TEXT NOT NULL
) STRICT;

CREATE TABLE roles (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    builtin INTEGER NOT NULL DEFAULT 0 CHECK(builtin IN (0,1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id),
    modified_at TEXT,
    modified_by INTEGER REFERENCES users(id),
    archived_at TEXT,
    archived_by INTEGER REFERENCES users(id)
) STRICT;

CREATE TABLE permissions (
    code TEXT PRIMARY KEY,
    entity TEXT NOT NULL,
    label TEXT NOT NULL,
    description TEXT NOT NULL
) STRICT;

CREATE TABLE role_permissions (
    role_id INTEGER NOT NULL REFERENCES roles(id),
    code TEXT NOT NULL REFERENCES permissions(code),
    PRIMARY KEY(role_id,code)
) STRICT;

CREATE TABLE user_roles (
    user_id INTEGER NOT NULL REFERENCES users(id),
    role_id INTEGER NOT NULL REFERENCES roles(id),
    PRIMARY KEY(user_id,role_id)
) STRICT;

INSERT INTO permissions VALUES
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

INSERT INTO roles(id,name,builtin) VALUES
    (1,'Kas Admin',1),(2,'Kas Counter Admin',1),(3,'User Admin',1),(4,'System Admin',1);

INSERT INTO role_permissions
SELECT CASE substr(code,1,instr(code,'.')-1)
    WHEN 'cash' THEN 1 WHEN 'counter' THEN 2 WHEN 'user' THEN 3 WHEN 'system' THEN 4
END, code FROM permissions;

CREATE TABLE description_rules (
    kind TEXT PRIMARY KEY,
    enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
    minimum INTEGER NOT NULL CHECK(minimum>=0),
    modified_at TEXT,
    modified_by INTEGER REFERENCES users(id)
) STRICT;

INSERT INTO description_rules(kind,enabled,minimum) VALUES
    ('opening',0,0),('income',1,3),('expense',1,3),('transfer',1,3),
    ('adjustment',1,50),('reversal',1,100);

CREATE TABLE activity (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    module TEXT NOT NULL,
    entity TEXT NOT NULL,
    operation TEXT NOT NULL,
    actor INTEGER NOT NULL REFERENCES users(id),
    entity_id INTEGER NOT NULL,
    notes TEXT NOT NULL,
    occurred_at TEXT NOT NULL
) STRICT;
