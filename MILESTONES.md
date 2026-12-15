# Milestones

Status: ⬜ not started · 🟡 in progress · 🟢 done, waiting for review · ✅ accepted

Each milestone ends with a review by the project owner before the next one starts.

## M0: Setup and decisions ✅ (2026-12-15)

- [x] Spec clarified
- [x] Repo scaffolding: README, license files, milestone tracker

**Decisions**

- Verb set: as many verbs as is reasonable, not capped at 3,000. Ranking still decides ordering
  and how much checking each verb gets. Package size is not a constraint for now.
- Future subjunctive is included (*hablare, hubiere*).
- Tenses are ordered by how common they are, most common first.
- Pronominal verbs: lookup goes to the base verb's table (plain forms), with pronominal meanings
  grouped separately. Pronominal-only verbs (*arrepentirse*) get their own entry, with pronouns
  shown in the table.
- Irregular marking has two levels: true irregulars, and spelling-only changes (*busqué, coja*)
  drawn more lightly.
- No voseo. Compound tenses: the 6 from the spec (no pretérito anterior).
- Node for the pipeline and the tests (`node:test`).
- Wiktionary source: the kaikki.org English Wiktionary Spanish extract, used for both meanings
  and Source B.
- Spelling follows RAE 2010 (*rio, guio*). Older accented spellings still match in search.
- RAE is checked by hand, only for disagreements that remain. No bulk scraping.

## M1: Ranked verb list (pipeline steps 1–3) ⬜

- [ ] Step 1: candidate verb list (conjugate-esp, cross-checked with Wiktionary)
- [ ] Step 2: generate all forms
- [ ] Step 3: frequency ranking (Leipzig + OpenSubtitles, normalized to per-million and averaged)
- [ ] Shared clitic-stripping module (used for frequency counting and later by the app)
- [ ] Stoplist of forms that are mostly not verbs
- [ ] Tense popularity measured from the corpora
- [ ] `data/ranking.csv` (rank, infinitive, score)
- [ ] **Review:** top and bottom of the list, and the stoplist

## M2: Verification (step 4) ⬜

- [ ] Wiktionary conjugation tables parsed (Source B)
- [ ] Jehle/verbos parsed (Source C)
- [ ] Every verb × tense × person compared
- [ ] Disagreements grouped into patterns and resolved, recorded in `data/overrides.json`
- [ ] Top ~50 irregular verbs checked by hand
- [ ] `data/verification-report.md`
- [ ] **Review:** the report

## M3: Shipped data (steps 5–6) ⬜

- [ ] English meanings (max ~5 senses; pronominal senses grouped separately; verbs with no meaning flagged)
- [ ] Compact data format (`glosses: { en: [...] }`, ready for more languages)
- [ ] `app/data/*.json` with size statistics (raw and gzipped)
- [ ] **Review:** data file and size statistics

## M4: The app ⬜

- [ ] Search: instant, ignores accents and case, `n`→`ñ`, clitic stripping, ambiguous forms, suggestions
- [ ] Result view: form description, meanings, table grouped by mood, highlight, irregular marking
- [ ] URL hash state and back button
- [ ] Service worker and manifest (offline, iPhone home screen)
- [ ] Responsive layout (iPhone SE and desktop)
- [ ] Design: dark, pink and turquoise, neo-brutalist
- [ ] Attribution page
- [ ] Tests: vinieras, dijeron, supiéramos, quepa, oyendo, yendo, dímelo, dáselo, levantaos,
      vámonos, poniéndoselo, hubiese, cupiera, condujo, fue, ve, sé, como
- [ ] Deployment
- [ ] **Review:** the app

- Tense order: keep the mood groups, and order tenses within each group by measured frequency.
- License: MIT for code, CC BY-SA 4.0 for data.
- Hosting: GitHub Pages (via GitHub Actions), later Vercel too. Shipped data is committed; raw downloads are not.

## Open items

_None._
