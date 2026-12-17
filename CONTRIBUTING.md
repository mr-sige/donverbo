# Contributing to DonVerbo

Thanks for helping! The most useful contributions are **reports of wrong forms or meanings**:
DonVerbo covers almost 7,000 verbs, and some rare ones will have mistakes.

## Reporting a wrong form or meaning

[Open an issue](https://github.com/mr-sige/donverbo/issues/new/choose) with the "Wrong form or meaning" template. Please include:

- the word you typed and the verb it showed;
- what is wrong and what it should be;
- a source if you have one, ideally the RAE (<https://dle.rae.es/>), which is the tie-breaker
  for every conjugation question.

`vos` forms are intentionally not included.

## Fixing data yourself

Conjugations come from conjugate-esp and are corrected in **`data/overrides.json`**: add an
entry with `verb`, `tense`, `slot`, `op` (`add`, `remove` or `set`), `forms`, `reason` and
`source`. Tense keys and slot numbers are documented in `app/js/lib/tenses.js`.
Missing English meanings for real verbs go in **`data/glosses-extra.json`**.

Then rebuild from step 2 (this needs the source downloads: `npm run data:download` first, about 150 MB):

```bash
npm install
npm run data:forms && npm run data:rank && npm run data:verify && npm run data:glosses && npm run data:ship
npm test
```

Commit the changed inputs **and** the regenerated outputs (`app/data/verbs.json`, `data/…`).
The pipeline is described step by step in [pipeline/README.md](pipeline/README.md).

## Working on the app

The app is plain HTML, CSS and JavaScript in `app/`, with no build step and no dependencies.

```bash
npm run serve   # http://localhost:8080
npm test        # node:test, no install needed
```

- Search logic lives in `app/js/search.js` and `app/js/lib/`; it runs in Node too, so please add
  a test in `tests/` for any change in what a word finds.
- Keep it dependency-free and offline-capable. If you add a file the app loads, add it to the
  `FILES` list in `app/sw.js`.

## Licenses

By contributing you agree that code is released under the MIT license ([LICENSE](LICENSE)) and
data under CC BY-SA 4.0 ([DATA_LICENSE.md](DATA_LICENSE.md)).
