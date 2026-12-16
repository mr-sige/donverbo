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

## M1: Ranked verb list (pipeline steps 1–3) ✅ (2026-12-16)

- [x] Step 1: candidate verb list from conjugate-esp: 10,567 verbs after folding pronominal
      variants into their base (the Wiktionary cross-check for missing verbs moves to M2)
- [x] Step 2: generate all forms (686k forms, both variants kept where two are valid)
- [x] Step 3: frequency ranking (Leipzig news + web, OpenSubtitles; per-million, written/spoken averaged)
- [x] Shared clitic-stripping module (`app/js/lib/`), used for frequency counting and by the app
- [x] Homograph handling: `stoplist.txt`, `keeplist.txt`, Wiktionary part-of-speech data,
      capitalization and misspelling filters, concentration cap
- [x] Ambiguous forms split by EM (in proportion to each verb's evidence) instead of evenly
- [x] Tense popularity: `data/tense-frequency.csv`, `data/tense-frequency-compound.csv`
- [x] `data/ranking.csv`
- [x] Tests for accent placement and attaching pronouns (`tests/spanish.test.js`)
- [x] **Review:** accepted (2026-12-16). Verbs with no corpus evidence ship too (when they have a meaning).

**Tense order** (from the corpora, used within each mood group):
- Indicative: presente, indefinido, imperfecto, futuro, condicional
- Subjunctive: presente, imperfecto -ra, imperfecto -se, futuro
- Non-finite: infinitivo, participio, gerundio
- Compound (estimated from haber's tenses): perfecto, pluscuamperfecto, perfecto de subj.,
  pluscuamperfecto de subj. (-ra, -se), condicional perfecto, futuro perfecto

## M2: Verification (step 4) ✅ (2026-12-16)

- [x] Wiktionary conjugation tables parsed (Source B): 6,860 of our verbs
- [x] Jehle/verbos parsed (Source C): 581 of our verbs
- [x] Every verb × tense × person compared: 444,602 cells, 99.70% agree
- [x] 1,401 disagreements in 9 rules, 0 unresolved
- [x] 60 key irregular verbs checked by hand (`data/verification/irregular-check.md`)
- [x] Clitic stripping checked against 189,764 Wiktionary combined forms
- [x] 94 verbs missing from conjugate-esp added from Wiktionary (the step-1 cross-check)
- [x] `data/verification-report.md`
- [x] RAE checked by hand for reinar, aferrar, placer, elegir, bendecir, maldecir (2026-12-16); 17 rare verbs (R8) remain "pending"
- [x] **Review:** accepted (2026-12-16)

## M3: Shipped data (steps 5–6) ✅ (2026-12-16)

- [x] English meanings from Wiktionary: max 5 senses, pronominal senses grouped separately
  (986 verbs), region/register labels; sample in `data/glosses-sample.md`
- [x] Verbs with no meaning flagged (`data/glosses-missing.csv`) and not shipped: 3,723, nearly all
  false verbs from noun/adjective homographs (malvado → malvar); 12 real ones got hand-written meanings
- [x] Irregular marking, two levels, computed from the forms (`app/js/lib/irregular.js`):
  764 irregular, 1,497 spelling changes only, 4,677 regular
- [x] Compact data format (`app/js/lib/data.js`; `glosses: { en: [...] }`, ready for more languages)
- [x] `app/data/verbs.json`: 6,938 verbs (6,123 with corpus evidence), 450,821 forms;
  5.7 MB raw, 1.3 MB gzip, 0.8 MB brotli; parse + index ≈ 0.65 s in Node (`data/ship-stats.json`)
- [x] **Review:** accepted (2026-12-16)

## M4: The app 🟢 (2026-12-16)

- [x] Search: instant, ignores accents and case, `n`→`ñ`, clitic stripping, ambiguous forms, suggestions;
      also pronouns in front (*me levanto*), compound tenses (*he comido*), negative imperative (*no te vayas*)
- [x] Result view: form description (English and Spanish), meanings (pronominal group first when the
      form is pronominal), table grouped by mood, highlight, two-level irregular marking, click any form
- [x] Pronominal table toggle (levantar / levantarse); pronominal-only verbs shown with pronouns
- [x] URL hash state (`#vinieras`, `#fue/ir`) and back button
- [x] Service worker and manifest (offline, iPhone home screen)
- [x] Responsive layout: no horizontal overflow at 320 px (iPhone SE 1st gen) or 375 px
- [x] Design: dark, pink and turquoise, neo-brutalist
- [x] Attribution page (`about.html`)
- [x] Tests: vinieras, dijeron, supiéramos, quepa, oyendo, yendo, dímelo, dáselo, levantaos,
      vámonos, poniéndoselo, hubiese, cupiera, condujo, fue, ve, sé, como (`tests/lookup.test.js`)
- [x] Deployment workflow (tests on every push; Pages deploy once the repo is public)
- [ ] Pages switched on (repo owner: make the repo public, Settings → Pages → Source: GitHub Actions)
- [ ] **Review:** the app

- Tense order: keep the mood groups, and order tenses within each group by measured frequency.
- License: MIT for code, CC BY-SA 4.0 for data.
- Hosting: GitHub Pages (via GitHub Actions), later Vercel too. Shipped data is committed; raw downloads are not.

## Open items

- Enable GitHub Pages (needs the repo public, or a paid plan): owner action.
- Vercel: deploy the `app/` folder as a static site (no build step).
