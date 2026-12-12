# Interpretation Committee decisions (ועדת הפירושים)

Rebuilds the IEC entries of `content/interpretations/interpretations.json` from the archive of the
committee's decisions on the IEC site (https://iec-hamaagal.co.il/decisions_menu_interpretation_committee).
Entries from other sources (e.g. the Electricity Administration on gov.il) are kept as they are.

```bash
WORK=$(mktemp -d)
node packages/content/scripts/interpretations/scrape.cjs "$WORK"          # needs Playwright + Chromium
mkdir -p "$WORK/pdfs" && python3 -c "import json,sys;d=json.load(open(sys.argv[1]));print('\n'.join(i['pdf'] for v in d.values() for i in v['items'] if i['pdf']))" "$WORK/iec-items.json" \
  | while read -r u; do f="$WORK/pdfs/$(basename "${u%%\?*}")"; [ -s "$f" ] || curl -sS -o "$f" "$u"; done
python3 packages/content/scripts/interpretations/build.py "$WORK" content/interpretations/interpretations.json   # needs pdftotext (poppler) and pdfminer.six
pnpm --filter @electricademy/content test
```

- `scrape.cjs` opens each category page and clicks every decision to record the PDF it opens.
- `pdftext.py` extracts Hebrew text in reading order: the PDFs store it in display order, so lines are rebuilt from word and character positions and converted back.
- `build.py` takes the number and publication from the listed title, strips page headers, footers and margin notes, joins lines into paragraphs and splits the inquiry from the committee's answer where the document marks them. Scanned PDFs without a text layer get `scanned: true` and only a link.

The text is extracted automatically; the site says so on every page and links to the PDF.
