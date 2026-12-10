# Andrea Zuccaro Geometra – note di lavoro

- 2026-12-10: Global auto-expanding text fields (utils/campiEspandibili.ts, activated in App.tsx). Overflowing inputs show a fixed textarea overlay (data-testid=campo-espanso) synced to the real input; textareas auto-grow on focus. Exclude fields with the `data-no-espandi` attribute. Esc/Enter close the overlay without refocusing (refocusing reopened it and reset the CommittenteSelect filter).
