# <brand> · <course title>

Static, self-paced Hebrew course. No backend and no build step; progress is saved in the learner's browser.

- `content/course.js`: everything that makes the engine this course (names, parts, tags, about text).
- `content/case.js`: the companion case. `content/chNN.js`: one file per chapter (schema in `docs/AUTHORING.md`). `content/final.js`: final exam. `content/figures.js`: diagrams, their placement, chapter photos.
- `index.html`, `css/`, `js/`: the engine. Colours are the tokens at the top of `css/app.css`.
- `node tools/validate.js content/chNN.js` checks a chapter. `node tools/build.js` regenerates `content/manifest.js`, the cache version and `sw.js`: run it before every commit.
- Local preview: `python3 -m http.server 8765` and open http://localhost:8765.
