//! Page selection. Pages are 1-based.

#[derive(Debug, PartialEq)]
pub enum RangeError { Empty, Invalid(String), OutOfBounds(String) }

/// Parses "1-10,15,5-,-20". Order and repeats are kept as typed.
pub fn parse(input: &str, total: u32) -> Result<Vec<u32>, RangeError> {
    if input.trim().is_empty() || total == 0 { return Err(RangeError::Empty); }
    let mut out = Vec::new();
    for part in input.split(',').map(str::trim) {
        let bad = || RangeError::Invalid(part.into());
        let num = |s: &str| s.trim().parse::<u32>().map_err(|_| bad());
        let (a, b) = match part.split_once('-') {
            Some((a, b)) if a.trim().is_empty() && b.trim().is_empty() => return Err(bad()),
            Some((a, b)) => (
                if a.trim().is_empty() { 1 } else { num(a)? },
                if b.trim().is_empty() { total } else { num(b)? },
            ),
            None => { let n = num(part)?; (n, n) }
        };
        if a == 0 || b == 0 || a > total || b > total { return Err(RangeError::OutOfBounds(part.into())); }
        if a > b { return Err(bad()); }
        out.extend(a..=b);
    }
    Ok(out)
}

/// Physical sheets for all copies.
pub fn sheets(sides: u64, copies: u64, duplex: bool) -> u64 {
    (if duplex { sides.div_ceil(2) } else { sides }) * copies
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn ranges() {
        assert_eq!(parse("1,3, 5-6", 10).unwrap(), [1, 3, 5, 6]);
        assert_eq!(parse("8-", 10).unwrap(), [8, 9, 10]);
        assert_eq!(parse("-3", 10).unwrap(), [1, 2, 3]);
        assert_eq!(parse("1-5000", 5000).unwrap().len(), 5000);
    }
    #[test] fn rejects() {
        for s in ["", "0", "11", "5-2", "a", "1,,2", "-", "1-2-3"] {
            assert!(parse(s, 10).is_err(), "{s}");
        }
    }
    #[test] fn sheet_counts() {
        assert_eq!(sheets(5, 3, true), 9);
        assert_eq!(sheets(5, 3, false), 15);
    }
}
