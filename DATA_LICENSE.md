# Data license

The data files shipped with the app (`app/data/`) and the derived files in `data/` are licensed
under the [Creative Commons Attribution-ShareAlike 4.0 International License (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/).

They are derived from:

- **Wiktionary** (English meanings, conjugation check), CC BY-SA 4.0.
  © Wiktionary contributors. Extracted with [wiktextract](https://github.com/tatuylonen/wiktextract) / [kaikki.org](https://kaikki.org/).
- **hermitdave/FrequencyWords** (OpenSubtitles 2018 word list), CC BY-SA 4.0.
- **Leipzig Corpora Collection** (Spanish word lists), CC BY 4.0.
  D. Goldhahn, T. Eckart, U. Quasthoff: *Building Large Monolingual Dictionaries at the Leipzig Corpora Collection: From 100 to 200 Languages.* LREC 2012.
- **@jirimracek/conjugate-esp** (conjugations), MIT.

Fred Jehle's verb database (via the `verbos` package, CC BY-NC-SA 3.0) is used only at build time,
to check conjugations. None of its content is included in the shipped data. The verification
reports in `data/verification/` and `data/verification-report.md` quote Jehle's version of
individual table cells where it differs from the other sources (197 cells, mostly typos in
that database), with attribution, to document how each disagreement was resolved.
