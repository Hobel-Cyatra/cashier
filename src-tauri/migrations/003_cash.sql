CREATE TABLE money_contract (
    version INTEGER PRIMARY KEY,
    currency TEXT NOT NULL,
    scale INTEGER NOT NULL
) STRICT;
INSERT INTO money_contract VALUES (1, 'IDR', 6);

CREATE TABLE cash_accounts (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    kind TEXT NOT NULL CHECK(kind IN ('cash','bank','wallet')),
    balance INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1)),
    created_at TEXT NOT NULL,
    created_by INTEGER NOT NULL REFERENCES users(id),
    modified_at TEXT,
    modified_by INTEGER REFERENCES users(id)
) STRICT;

CREATE TABLE cash_settings (
    id INTEGER PRIMARY KEY CHECK(id=1),
    sale INTEGER REFERENCES cash_accounts(id),
    voucher INTEGER REFERENCES cash_accounts(id),
    withdrawal_receiver INTEGER REFERENCES cash_accounts(id),
    withdrawal_source INTEGER REFERENCES cash_accounts(id),
    withdrawal_fee_account INTEGER REFERENCES cash_accounts(id),
    transfer_receiver INTEGER REFERENCES cash_accounts(id),
    transfer_source INTEGER REFERENCES cash_accounts(id),
    transfer_fee_account INTEGER REFERENCES cash_accounts(id),
    topup_receiver INTEGER REFERENCES cash_accounts(id),
    topup_source INTEGER REFERENCES cash_accounts(id),
    topup_fee_account INTEGER REFERENCES cash_accounts(id),
    platform_fee INTEGER NOT NULL DEFAULT 0 CHECK(platform_fee>=0),
    platform_source INTEGER REFERENCES cash_accounts(id),
    modified_at TEXT,
    modified_by INTEGER REFERENCES users(id)
) STRICT;
INSERT INTO cash_settings(id) VALUES (1);

CREATE TABLE cash_tariffs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL CHECK(kind IN ('withdrawal','transfer','topup')),
    lower_bound INTEGER NOT NULL CHECK(lower_bound>=0),
    upper_bound INTEGER NOT NULL CHECK(upper_bound>lower_bound AND upper_bound<=10000000000000),
    fee INTEGER NOT NULL CHECK(fee>=0),
    created_at TEXT NOT NULL,
    created_by INTEGER NOT NULL REFERENCES users(id),
    modified_at TEXT,
    modified_by INTEGER REFERENCES users(id)
) STRICT;

CREATE TABLE cash_sessions (
    id INTEGER PRIMARY KEY,
    drawer INTEGER NOT NULL REFERENCES cash_accounts(id),
    actual INTEGER NOT NULL CHECK(actual>=0),
    closing INTEGER CHECK(closing>=0),
    created_at TEXT NOT NULL,
    created_by INTEGER NOT NULL REFERENCES users(id),
    closed_at TEXT,
    closed_by INTEGER REFERENCES users(id),
    CHECK((closed_at IS NULL)=(closing IS NULL) AND (closed_at IS NULL)=(closed_by IS NULL))
) STRICT;
CREATE UNIQUE INDEX single_running_session ON cash_sessions((1)) WHERE closed_at IS NULL;

CREATE TABLE cash_session_accounts (
    session INTEGER NOT NULL REFERENCES cash_sessions(id),
    account INTEGER NOT NULL REFERENCES cash_accounts(id),
    opening INTEGER NOT NULL,
    adjustment INTEGER NOT NULL DEFAULT 0,
    incoming INTEGER NOT NULL DEFAULT 0 CHECK(incoming>=0),
    outgoing INTEGER NOT NULL DEFAULT 0 CHECK(outgoing>=0),
    PRIMARY KEY(session,account)
) STRICT;

CREATE TABLE cash_entries (
    id INTEGER PRIMARY KEY,
    kind TEXT NOT NULL CHECK(kind IN ('opening','income','expense','transfer','adjustment','reversal','session')),
    description TEXT NOT NULL,
    session INTEGER REFERENCES cash_sessions(id),
    reversal INTEGER UNIQUE REFERENCES cash_entries(id),
    created_at TEXT NOT NULL,
    created_by INTEGER NOT NULL REFERENCES users(id),
    posted_at TEXT,
    posted_by INTEGER REFERENCES users(id),
    UNIQUE(session,kind),
    CHECK((kind='reversal')=(reversal IS NOT NULL)),
    CHECK((posted_at IS NULL)=(posted_by IS NULL))
) STRICT;
CREATE TABLE cash_lines (
    entry INTEGER NOT NULL REFERENCES cash_entries(id),
    account INTEGER NOT NULL REFERENCES cash_accounts(id),
    amount INTEGER NOT NULL,
    PRIMARY KEY(entry,account)
) STRICT;

CREATE TABLE cash_payments (
    id INTEGER PRIMARY KEY,
    session INTEGER NOT NULL REFERENCES cash_sessions(id),
    kind TEXT NOT NULL CHECK(kind IN ('sale','voucher','withdrawal','transfer','topup','custom')),
    amount INTEGER NOT NULL CHECK(amount>0),
    fee INTEGER NOT NULL CHECK(fee>=0),
    platform_fee INTEGER NOT NULL CHECK(platform_fee>=0),
    total INTEGER NOT NULL CHECK(total>=amount),
    notes TEXT NOT NULL,
    created_at TEXT NOT NULL,
    created_by INTEGER NOT NULL REFERENCES users(id)
) STRICT;
CREATE INDEX cash_payments_by_session ON cash_payments(session);

CREATE TABLE cash_components (
    payment INTEGER NOT NULL REFERENCES cash_payments(id),
    component TEXT NOT NULL CHECK(component IN ('principal','fee','platform','sale','voucher','custom')),
    direction TEXT NOT NULL CHECK(direction IN ('in','out')),
    account INTEGER NOT NULL REFERENCES cash_accounts(id),
    amount INTEGER NOT NULL CHECK(amount>=0),
    PRIMARY KEY(payment,component,direction)
) STRICT;
