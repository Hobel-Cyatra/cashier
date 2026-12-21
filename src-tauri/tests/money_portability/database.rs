use hobel_cyatra::database::cash::Money;
use rusqlite::{Connection, params};
use std::{
    env, fs,
    io::Write,
    path::PathBuf,
    process::{Command, Stdio},
};

#[test]
#[ignore = "Set PG_BIN to the directory containing initdb and postgres"]
fn sqlite_integer_to_postgresql_bigint_preserves_idr() {
    let bin = PathBuf::from(env::var_os("PG_BIN").expect("Set PG_BIN"));
    let dir = tempfile::tempdir().unwrap();
    let db = Connection::open_in_memory().unwrap();
    db.execute(
        "CREATE TABLE amounts (id INTEGER PRIMARY KEY, amount INTEGER NOT NULL) STRICT",
        [],
    )
    .unwrap();
    let samples = [
        "0.1",
        "0.2",
        "0",
        "0.000001",
        "-0.000001",
        "2600000.89765",
        "9256009.22",
        "10000",
        "10000.000001",
        "0.01002",
        "9223372036854.775807",
        "-9223372036854.775808",
    ];
    assert!(Money::parse("1.0000001").is_none());
    for (id, text) in samples.iter().enumerate() {
        db.execute(
            "INSERT INTO amounts VALUES(?,?)",
            params![id as i64, Money::parse(text).unwrap().0],
        )
        .unwrap();
    }
    let mut rows = db
        .prepare("SELECT id,amount FROM amounts ORDER BY id")
        .unwrap();
    let csv = rows
        .query_map([], |row| {
            Ok(format!(
                "{},{}\n",
                row.get::<_, i64>(0)?,
                row.get::<_, i64>(1)?
            ))
        })
        .unwrap()
        .collect::<Result<String, _>>()
        .unwrap();
    fs::write(dir.path().join("values.csv"), &csv).unwrap();
    let init = Command::new(bin.join("initdb"))
        .current_dir(dir.path())
        .args([
            "-D",
            "data",
            "--no-sync",
            "--locale=C",
            "--encoding=UTF8",
            "--auth=reject",
        ])
        .output()
        .unwrap();
    assert!(
        init.status.success(),
        "{}",
        String::from_utf8_lossy(&init.stderr)
    );
    // --single reads SQL from stdin and never uses a server, port or client credentials.
    let mut pg = Command::new(bin.join("postgres"))
        .current_dir(dir.path())
        .args(["--single", "-D", "data", "postgres"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let sql=b"CREATE TABLE amounts (id INTEGER PRIMARY KEY, amount BIGINT NOT NULL);\nCOPY amounts FROM '../values.csv' WITH (FORMAT csv);\nCOPY (SELECT id,amount FROM amounts ORDER BY id) TO STDOUT WITH (FORMAT csv);\nCOPY (SELECT 'total',SUM(amount) FROM amounts WHERE id<2) TO STDOUT WITH (FORMAT csv);\n";
    pg.stdin.take().unwrap().write_all(sql).unwrap();
    let result = pg.wait_with_output().unwrap();
    // COPY and the Windows console both translate line endings in single-user mode.
    let output = String::from_utf8_lossy(&result.stdout).replace('\r', "");
    assert!(
        result.status.success() && output.contains("total,300000"),
        "{}\n{}",
        output,
        String::from_utf8_lossy(&result.stderr)
    );
    let exported = output
        .lines()
        .map(|line| line.rsplit("> ").next().unwrap())
        .filter(|line| line.starts_with(|c: char| c.is_ascii_digit()))
        .collect::<Vec<_>>();
    assert_eq!(exported.join("\n"), csv.trim_end());
    for (row, text) in exported.into_iter().zip(samples) {
        let (_, amount) = row.split_once(',').unwrap();
        assert_eq!(Money(amount.parse().unwrap()).decimal(), text);
    }
}
