# Doubles

A mobile-first daily word game. The home screen shows a three-step animated explainer. Each puzzle gives you 10 letter tiles and three word blanks. Drag tiles into place, choose a double letter and a double word, and chase the highest score.

## Run

```bash
npm install
npm run dev
```

Open the local URL Vite prints. To check the production build:

```bash
npm run build
npm run preview
```

Recompute and verify the ideal solutions:

```bash
npm run verify
```

## Deploy

Netlify deploys from `main`. The build command is `npm run build` and the publish directory is `dist`, as set in `netlify.toml`.

## Rules

- Each puzzle has three words of length 2, 3, 4, or 5. Lengths can repeat. Across the 10 puzzles the length mixes change.
- You always get exactly 10 tiles. Repeated letters are allowed. A tile can be used only once. Unused tiles are allowed when the three words do not need every letter.
- Every submitted word must be in the play dictionary (2–5 letter words).
- Letter points use traditional Scrabble values.
- The double letter doubles every tile of that letter, wherever those tiles are placed.
- The double word doubles that word's score after letter doubles.
- If a doubled letter sits in the double word, both apply.
- The total is the sum of the three word scores.

## Play

1. Drag tiles into the three words. Drag a placed tile back to the rack or onto another blank. Tap still works as a fallback.
2. A fresh puzzle starts with no double letter and no double word. Choose both with the two buttons above the blanks. Until then the score uses no doubles, and the buttons say nothing is chosen yet. The double word shows one pink 2× next to that word's score. Matching tiles turn blue, and the double-word row is washed pink.
3. Submit and compare your score with the ideal. Submit refuses until every blank is filled and both doubles are chosen.

## Assumptions

- Dictionary: ordinary 2–5 letter words from the earlier ENABLE list that also appear in SCOWL size 50, kept in `public/words.txt`. The previous common-word cut is kept, and ordinary missing words such as SMACK are restored. HO is left out. Obscure Scrabble-only entries stay out.
- Ideal scores are recomputed by `npm run verify` from `scripts/puzzles-src.mjs`.
- No streaks or accounts.
- Today's puzzle cycles through the 10 handcrafted boards by local date.
