# DonVerbo

**A reverse conjugator for Spanish verbs.** Type any verb form you meet while reading,
such as `vinieras`, `dijo`, `dímelo` or `levantándose`, and you get:

1. the infinitive(s) it comes from
2. what the form is, e.g. *venir: imperfect subjunctive (-ra), tú*
3. short English meanings
4. the full conjugation table, with the matching cell highlighted

Verbs only. No ads, no accounts, no backend. It works offline once loaded, and it can
be added to a phone's home screen. The Vercel site counts anonymous page views with
Vercel Web Analytics (no cookies); the words you look up are never sent.

**Live: [donverbo.bzzz.hu](https://donverbo.bzzz.hu)** · [![Test](https://github.com/mr-sige/donverbo/actions/workflows/test.yml/badge.svg)](https://github.com/mr-sige/donverbo/actions/workflows/test.yml)

![DonVerbo showing levantándose: levantarse, gerund, with meanings and the conjugation table](docs/screenshot.webp)

## Features

- Instant search that ignores accents and case (`hablo` also finds `habló`; `n` matches `ñ`).
  Exact-accent matches rank first.
- Strips attached pronouns from infinitives, gerunds and imperatives: `dímelo → di + me + lo`,
  `levantaos → levantad + os`, `vámonos → vamos + nos`.
- Ambiguous forms list every match, most frequent verb first (`fue` → *ser*, *ir*).
- "Did you mean…" suggestions for typos.
- Full tables: indicative, subjunctive (including future subjunctive), imperative
  (affirmative and negative), non-finite forms and compound tenses. Irregular forms
  are marked.
- Six color themes, chosen with the button at the top right and saved on the device; the colors are at the top of
  `app/css/style.css`.
- Practice (`practice.html`): recognize a form (tap its verb, tense and person) or produce one
  (type it). Choose the tenses and verbs (all, regular only or irregular only); forms you miss come back. Progress stays on the device.
- A tense guide (`tenses.html`): what each tense is for, with examples, a regular and an irregular
  verb. Every tense in a table links to its explanation.
- Every lookup is a URL (`#vinieras`), so it can be bookmarked and the back button works.

## Repository layout

```
pipeline/   build-time scripts (Node). They are never shipped.
data/       hand-edited inputs (overrides, stoplist, keeplist) and reviewed outputs
            (CSVs, reports) are committed; data/raw/ and data/interim/ are not
app/        the static site (plain HTML, CSS and JS) that gets deployed
tests/      tests for reverse lookup and clitic stripping (node:test)
```

## Rebuilding the data from scratch

Requires Node ≥ 20.

```bash
npm install
npm run data      # runs every pipeline step in order
npm test
```

Each step can also be run on its own, and each writes files you can inspect into `data/`.
The steps are documented in [pipeline/README.md](pipeline/README.md).

| Step | Output |
|---|---|
| 0. Download sources | `data/raw/` |
| 1. Candidate verb list | `data/interim/candidates.json` |
| 2. Generate forms | `data/interim/forms.json` |
| 3. Frequency ranking | `data/ranking.csv`, `data/tense-frequency.csv` |
| 4. Verification against independent sources | `data/verification-report.md`, `data/overrides.json` |
| 5. English meanings | `data/interim/glosses.json`, `data/glosses-sample.md` |
| 6. Build shipped data | `app/data/verbs.json`, `data/ship-stats.json` |

## Running the app locally

```bash
npm run serve      # http://localhost:8080
```

The app is fully static: deploy the `app/` folder to any static host. It is hosted on Vercel at
[donverbo.bzzz.hu](https://donverbo.bzzz.hu) (framework preset "Other", root directory `app`, no build command), and on
GitHub Pages at [mr-sige.github.io/donverbo](https://mr-sige.github.io/donverbo/) (`.github/workflows/pages.yml`,
deployed from `main` after the tests pass). GitHub Actions runs the tests on every push to `main` and `dev`
(`.github/workflows/test.yml`).

New work goes to the `dev` branch, which Vercel serves at [dev.donverbo.bzzz.hu](https://dev.donverbo.bzzz.hu) for
testing. `dev` is merged into `main` once it is approved.

App code: `app/js/app.js` (page wiring), `app/js/search.js` (search, testable in Node),
`app/js/render.js` (results and tables), `app/js/practice.js` (practice screens),
`app/js/quiz.js` (practice questions and checking, testable in Node),
`app/js/guide.js` (tense guide page; its texts are in `app/js/lib/guide.js`), `app/js/lib/` (shared with the build pipeline),
`app/sw.js` (offline cache). Icons are drawn by `node scripts/icons.mjs`.

## Contributing

Found a wrong form or meaning? [Open an issue](https://github.com/mr-sige/donverbo/issues/new/choose).
To fix data or work on the app, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Data sources and licenses

| Source | Used for | License |
|---|---|---|
| [@jirimracek/conjugate-esp](https://www.npmjs.com/package/@jirimracek/conjugate-esp) | verb list, conjugations | MIT |
| [Wiktionary](https://en.wiktionary.org/) via [kaikki.org / wiktextract](https://kaikki.org/) | English meanings, conjugation check | CC BY-SA 4.0 |
| [Leipzig Corpora Collection](https://wortschatz.uni-leipzig.de/en/download/Spanish) | frequency ranking | CC BY 4.0 |
| [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) (OpenSubtitles) | frequency ranking | CC BY-SA 4.0 |
| Fred Jehle's verb database via [verbos](https://github.com/miko3k/verbos) | conjugation check (build time only, not shipped) | CC BY-NC-SA 3.0 |

The RAE ([dle.rae.es](https://dle.rae.es/)) was consulted by hand to settle disagreements
between sources. No RAE content is redistributed.

## License

- **Code** (pipeline and app): MIT. See [LICENSE](LICENSE).
- **Shipped data** (`app/data/`): CC BY-SA 4.0, because it includes Wiktionary meanings
  and frequency ranks derived from CC BY-SA data. See [DATA_LICENSE.md](DATA_LICENSE.md).
