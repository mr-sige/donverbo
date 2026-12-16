# Data pipeline

Build-time scripts that produce the app's data. They are never shipped. Each step is a small,
re-runnable Node script (run from the repo root) that reads the previous step's output and
writes files you can inspect.

```bash
npm install          # conjugate-esp, verbos (build-time only)
npm run data         # all steps in order
```

| Step | Script | Reads | Writes |
|---|---|---|---|
| 0 | `00-download.sh` | the internet | `data/raw/` (gitignored, ~250 MB) |
| 1 | `01-candidates.mjs` | conjugate-esp | `data/interim/candidates.json` |
| 2 | `02-forms.mjs` | candidates, `data/overrides.json` | `data/interim/forms.json` |
| 3a | `03a-nonverbs.mjs` | kaikki.org Wiktionary extract | `data/interim/nonverbs.json` |
| 3b | `03b-rank.mjs` | forms, frequency lists, nonverbs, `data/stoplist.txt`, `data/keeplist.txt` | `data/ranking.csv`, `data/tense-frequency*.csv`, `data/interim/ranking.json`, `data/interim/homographs-review.csv` |
| 4a | `04a-wiktionary-forms.mjs` | kaikki.org extract | `data/interim/wiktionary-forms.json` |
| 4b | `04b-verify.mjs` | raw forms, Wiktionary, verbos, `data/verification-resolutions.json` | `data/verification/*.csv`, `stats.json` |
| 4c | `04c-overrides.mjs` (`data:resolve`) | resolutions, disagreements | `data/overrides.json` (`fromVerification`) |
| 4d | `04d-irregular-check.mjs` | final forms, Wiktionary, verbos | `data/verification/irregular-check.md` |
| 4e | `04e-missing-verbs.mjs` (`data:resolve`) | Wiktionary, word frequencies | `data/added-verbs.json` |
| 4f | `04f-report.mjs` | all of the above | `data/verification-report.md` |
| 5 | `05-glosses.mjs` | kaikki.org extract, `data/glosses-extra.json` | `data/interim/glosses.json`, `data/glosses-missing.csv` |
| 6 | `06-ship.mjs` | forms, ranking, glosses | `app/data/verbs.json`, `data/ship-stats.json` |

`npm run data` runs steps 0–4 (except 4c/4e). Steps 4c and 4e write committed, reviewed inputs
(`overrides.json`, `added-verbs.json`). Run `npm run data:resolve` after changing
`verification-resolutions.json`, then `npm run data` again.

`data/interim/` is gitignored because it is fully reproducible. Hand-edited inputs
(`overrides.json`, `stoplist.txt`, `keeplist.txt`) and reviewed outputs (`ranking.csv`,
`tense-frequency*.csv`) are committed.

## Step 1: candidates

All 14,456 verbs that conjugate-esp knows (RAE-based, 97 conjugation models), plus the verbs
step 4e adds from Wiktionary (`data/added-verbs.json`). Pronominal
verbs are folded into their base verb (`quedarse` → `quedar`, `irse` → `ir`). The 548 verbs that
exist only pronominally (`arrepentirse`) keep their `-se` lemma. That leaves **10,567 verbs**.

## Step 2: forms

Every candidate is conjugated (castellano; the usted/ustedes imperative comes from conjugate-esp's
"formal" mode). Pronominal-only verbs are conjugated without pronouns: their bare base
(`arrepentir`) is registered under the same model at runtime. Verbs with two valid forms
(`imprimido/impreso`, `yergo/irgo`) keep both. Feminine and plural participles are generated
(`hablada, hablados, habladas`). `data/overrides.json` is then applied, e.g. adding `hay`.

Tenses and slots are defined in `app/js/lib/tenses.js`.

## Step 3: frequency ranking

1. **Sources**, each normalized to counts per million word tokens:
   - Leipzig `spa_news_2024_1M` and `spa_web_2016_1M` (written), averaged together
   - OpenSubtitles 2018 `es_full` from hermitdave/FrequencyWords (spoken)
   - score = (written + spoken) / 2
2. **Mapping word → verbs** goes through the generated forms and the app's own clitic
   stripping (`dímelo` → decir). Only exact-accent matches count.
3. **Homographs** (`casa` = noun / casar, `una` = article / unir) are dropped when:
   - the word is in `data/stoplist.txt`, or
   - Wiktionary lists it as a noun, adjective, adverb, name, etc. and it is not in
     `data/keeplist.txt`. Exceptions: participles listed only as adjectives (*cansado*), and
     words listed only as interjections (*oye*), still count. Or
   - it is mostly capitalized in the case-sensitive Leipzig lists (names: *Pablo*, *Lima*), or
   - it is an unaccented spelling of a much more frequent accented non-verb (*numero* for *número*).

   Every dropped word, with its reason, is in `data/interim/homographs-review.csv`.
4. **Ambiguous forms** (`fue` = ser/ir, `creo` = creer/crear) are split between their verbs in
   proportion to each verb's evidence (5 rounds of EM, starting from unambiguous forms), not evenly.
   So a rare verb that shares a common form (`dime` is also the imperative of *dimir*) does not
   inherit half of it.
5. **Concentration cap:** one form may contribute at most 4× the rest of the verb's forms combined.
   Real verbs spread over many forms; artifacts (English words, names) sit on one.

`ranking.csv` columns: rank, infinitive, score (per million), written and spoken parts, the top
form's share, whether the cap applied, and the top 4 contributing forms.

## Step 4: verification

Three independent sources are compared cell by cell. **A** is conjugate-esp, compared *before*
overrides. **B** is the English Wiktionary conjugation tables (kaikki.org). **C** is Fred Jehle's
database (verbos package, ~650 frequent verbs; build-time only, its license is non-commercial).

- Disagreements are grouped into patterns (`data/verification/patterns.csv`). Each pattern is
  resolved by a rule in `data/verification-resolutions.json` (keep / add / remove, with rationale and
  RAE status). Rules that change data become explicit entries in `overrides.json`.
- The ~60 key irregular verbs are rendered with agreement marks for a hand check.
- The app's clitic stripping is run against every combined form Wiktionary lists (dímelo...).
- Wiktionary verbs that conjugate-esp lacks (monitorear, hackear, viralizar...) are added when
  they occur in the corpora; each gets the conjugate-esp model that best reproduces its
  Wiktionary table (≥ 95%), so they are verified too.

The result is `data/verification-report.md`.

## Step 5: meanings

English glosses come from Wiktionary (kaikki.org extract), at most 5 per group, in Wiktionary's
order (most common sense first). Obsolete, archaic and rare senses are used only when nothing else
is left. Region and register tags become short labels: "(Spain, colloquial) to kid".

- **Pronominal senses** are tagged "reflexive"/"pronominal" on the base verb's page (the -se pages
  only point back to it). They go to a separate group, unless the pronoun is optional ("sometimes")
  or the sense is also transitive. quedar: "to stay" → quedarse.
- Pronominal-only verbs (arrepentirse) take all senses of their page.
- "Alternative form of X" verbs (trasmitir) take X's meanings and keep `alt: X`.
- Long glosses are shortened: long explanatory parentheses are dropped, then the gloss is cut at a
  clause boundary (70 characters).
- `data/glosses-extra.json` holds hand-written meanings for a few real verbs Wiktionary lacks.

Verbs with no meaning are listed in `data/glosses-missing.csv` and **not shipped**. Nearly all of
them are false verbs that only exist because of noun/adjective homographs (malvado → malvar,
era → erar, site → sitar), so leaving them out also removes noise from lookups.

## Step 6: shipped data

`app/data/verbs.json`, format documented in `app/js/lib/data.js`: one verb per line, ordered by
frequency, with the 13 stored tenses packed in one string. The reverse index is built in the browser.

**Irregularity** (`app/js/lib/irregular.js`, also used by the app) compares each form with the form a
regular verb would have. If they sound the same (c/qu/z, g/gu/j, gü, intervocalic y, accent shifts,
tañó for tañió) the form is a spelling change (level 1, saqué, venzo, actúo, leyó); otherwise it is
irregular (level 2, quepo, tuve, duermo). The verb's level is its highest form.

### Known limitations

- Truly ambiguous forms with no context cannot be resolved: *creo* is split between creer and
  crear, *siento* between sentir and sentar. Both verbs end up a little off.
- Imperative share in `tense-frequency.csv` is inflated: *habla* is both present and imperative,
  and same-verb ambiguity is split evenly.
- A verb that is genuinely used in one form (*respecta* in "en lo que respecta") is lowered by
  the concentration cap.
