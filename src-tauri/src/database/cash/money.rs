#[derive(Clone, Copy, Debug, Default, Eq, PartialEq, Ord, PartialOrd)]
pub struct Money(pub i64);

impl Money {
    const SCALE: i64 = 1_000_000;
    pub const MAX_PRINCIPAL: Self = Self(10_000_000 * Self::SCALE);

    pub fn parse(text: &str) -> Option<Self> {
        let digits = text.strip_prefix('-').unwrap_or(text);
        let (whole, fraction) = match digits.split_once('.') {
            None => (digits, "0"),
            Some((w, f)) if (1..=6).contains(&f.len()) => (w, f),
            _ => return None,
        };
        if whole.is_empty()
            || !whole
                .bytes()
                .chain(fraction.bytes())
                .all(|b| b.is_ascii_digit())
        {
            return None;
        }
        let units = i128::from(whole.parse::<i64>().ok()?) * i128::from(Self::SCALE)
            + fraction.parse::<i128>().ok()? * 10i128.pow(6 - fraction.len() as u32);
        let signed = if text.starts_with('-') { -units } else { units };
        i64::try_from(signed).ok().map(Self)
    }

    pub fn decimal(self) -> String {
        let n = self.0.unsigned_abs();
        let scale = Self::SCALE as u64;
        let sign = if self.0 < 0 { "-" } else { "" };
        let value = format!("{sign}{}.{:06}", n / scale, n % scale);
        value.trim_end_matches('0').trim_end_matches('.').to_owned()
    }

    pub fn checked_add(self, other: Self) -> Option<Self> {
        self.0.checked_add(other.0).map(Self)
    }
}

#[cfg(test)]
mod tests {
    use super::Money;

    #[test]
    fn exact_scale_and_limits() {
        for (text, units) in [
            ("0", 0),
            ("0.000001", 1),
            ("-0.000001", -1),
            ("2600000.89765", 2600000897650),
            ("9256009.22", 9256009220000),
            ("10000", 10000000000),
            ("10000.000001", 10000000001),
            ("0.01002", 10020),
            ("9223372036854.775807", i64::MAX),
            ("-9223372036854.775808", i64::MIN),
        ] {
            assert_eq!(Money::parse(text), Some(Money(units)));
            assert_eq!(Money(units).decimal(), text);
        }
        for text in [
            "",
            "-",
            "1.",
            ".1",
            "0.0000001",
            "1,23",
            "1.2.3",
            "1e6",
            " 1",
            "+1",
            "--1",
            "9223372036854.775808",
            "-9223372036854.775809",
            "99999999999999999999999999999999999999999",
        ] {
            assert_eq!(Money::parse(text), None, "{text}");
        }
        let tenth = Money::parse("0.100000").unwrap();
        assert_eq!(
            tenth.checked_add(Money::parse("0.2").unwrap()),
            Money::parse("0.3")
        );
        assert_eq!(Money(i64::MAX).checked_add(Money(1)), None);
        assert_eq!(Money(i64::MIN).checked_add(Money(-1)), None);
    }
}
