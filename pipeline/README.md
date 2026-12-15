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

`data/interim/` is gitignored because it is fully reproducible. Hand-edited inputs
(`overrides.json`, `stoplist.txt`, `keeplist.txt`) and reviewed outputs (`ranking.csv`,
`tense-frequency*.csv`) are committed.

## Step 1: candidates

All 14,456 verbs that conjugate-esp knows (RAE-based, 97 conjugation models). Pronominal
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

### Known limitations

- Truly ambiguous forms with no context cannot be resolved: *creo* is split between creer and
  crear, *siento* between sentir and sentar. Both verbs end up a little off.
- Imperative share in `tense-frequency.csv` is inflated: *habla* is both present and imperative,
  and same-verb ambiguity is split evenly.
- A verb that is genuinely used in one form (*respecta* in "en lo que respecta") is lowered by
  the concentration cap.
