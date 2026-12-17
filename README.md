# francesmcnally.com

Portfolio site for Frances McNally, ENL Specialist and ELA Teacher.

- `index.html` is the published page (built; don't edit by hand).
- `source/Index.html` is the editable page. Image tokens like `{{IMG:file.jpg|alt}}` pull from `source/img/`; link tokens like `{{LINK:resume}}` come from `source/Code.gs`.
- Rebuild after any change: `python3 source/build.py source index.html --files` (writes images to `img/`)
- Published with GitHub Pages from the `main` branch.
