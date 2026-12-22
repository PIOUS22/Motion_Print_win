//! Saddle-stitch imposition: 2 pages per side.
//! In a signature of n slots (n divisible by 4), sheet i (0 = outermost) holds
//! front = (n-2i, 2i+1) and back = (2i+2, n-2i-1) for left-to-right binding.
//! Right-to-left binding swaps left and right.

/// `None` is a blank page.
pub type Side = [Option<u32>; 2]; // [left, right]

#[derive(Debug, Clone, PartialEq)]
pub struct Sheet { pub signature: usize, pub front: Side, pub back: Side }

#[derive(Clone, Copy, PartialEq)]
pub enum Binding { LeftToRight, RightToLeft }

/// `sheets_per_signature == 0` puts the whole book in one signature.
pub fn impose(pages: &[u32], sheets_per_signature: usize, binding: Binding) -> Vec<Sheet> {
    let size = match sheets_per_signature {
        0 => pages.len().max(1),
        s => s.saturating_mul(4),
    };
    let mut out = Vec::new();
    for (signature, chunk) in pages.chunks(size).enumerate() {
        let n = chunk.len().div_ceil(4) * 4;
        let at = |slot: usize| chunk.get(slot - 1).copied();
        let side = |l, r| if binding == Binding::LeftToRight { [at(l), at(r)] } else { [at(r), at(l)] };
        for i in 0..n / 4 {
            out.push(Sheet { signature, front: side(n - 2 * i, 2 * i + 1), back: side(2 * i + 2, n - 2 * i - 1) });
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::{Binding::*, *};
    fn book(n: u32) -> Vec<u32> { (1..=n).collect() }
    #[test] fn eight_pages() {
        let s = impose(&book(8), 0, LeftToRight);
        assert_eq!((s[0].front, s[0].back), ([Some(8), Some(1)], [Some(2), Some(7)]));
        assert_eq!((s[1].front, s[1].back), ([Some(6), Some(3)], [Some(4), Some(5)]));
    }
    #[test] fn blanks_and_rtl() {
        let s = impose(&book(5), 0, RightToLeft);
        assert_eq!(s.len(), 2);
        assert_eq!(s[0].front, [Some(1), None]);
    }
    #[test] fn every_page_once() {
        for n in [1, 10, 100, 1000, 5000] {
            for sig in [0, 1, 4, 8] {
                let mut got: Vec<u32> = impose(&book(n), sig, LeftToRight).iter()
                    .flat_map(|s| s.front.into_iter().chain(s.back)).flatten().collect();
                got.sort();
                assert_eq!(got, book(n), "n={n} sig={sig}");
            }
        }
    }
    #[test] fn empty() { assert!(impose(&[], 0, LeftToRight).is_empty()); }
}
