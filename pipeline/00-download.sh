#!/usr/bin/env bash
# Step 0: download raw frequency sources into data/raw/ (gitignored).
# Re-runnable: skips files that already exist.
set -euo pipefail
RAW="$(cd "$(dirname "$0")/.." && pwd)/data/raw"
mkdir -p "$RAW/leipzig" "$RAW/opensubtitles"

# Leipzig Corpora Collection (CC BY 4.0). Only the -words.txt file is kept.
for corpus in spa_news_2024_1M spa_web_2016_1M; do
  out="$RAW/leipzig/$corpus-words.txt"
  if [[ ! -s "$out" ]]; then
    echo "Downloading $corpus ..."
    curl -fsSL "https://downloads.wortschatz-leipzig.de/corpora/$corpus.tar.gz" \
      | tar -xzf - -O "$corpus/$corpus-words.txt" > "$out"
  fi
done

# hermitdave/FrequencyWords, OpenSubtitles 2018 (CC BY-SA 4.0)
out="$RAW/opensubtitles/es_full.txt"
if [[ ! -s "$out" ]]; then
  echo "Downloading OpenSubtitles es_full ..."
  curl -fsSL "https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/es/es_full.txt" -o "$out"
fi


# Wiktionary (English edition), Spanish entries, extracted by wiktextract / kaikki.org (CC BY-SA 4.0)
mkdir -p "$RAW/kaikki"
out="$RAW/kaikki/kaikki.org-dictionary-Spanish.jsonl.gz"
if [[ ! -s "$out" ]]; then
  echo "Downloading kaikki.org Spanish extract (~100 MB) ..."
  curl -fsSL "https://kaikki.org/dictionary/Spanish/kaikki.org-dictionary-Spanish.jsonl.gz" -o "$out"
fi
ls -la "$RAW"/*/
