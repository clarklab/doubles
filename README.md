# Doubles

A mobile-first prototype of a daily word game. Each puzzle gives you 10 letter tiles and three word blanks. Place tiles, choose a double letter and a double word, and chase the highest score.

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

Netlify deploys from `main`. The build command is `npm run build` and the publish directory is `dist`, as set in `netlify.toml`. Paper Board is the default screen style.

## Rules

- Each puzzle has three words of length 2, 3, 4, or 5. Lengths can repeat. Across the 10 puzzles the length mixes change.
- You always get exactly 10 tiles. Repeated letters are allowed. A tile can be used only once. Unused tiles are allowed when the three words do not need every letter.
- Every submitted word must be in the ENABLE dictionary (2–5 letter words).
- Letter points use traditional Scrabble values.
- The double letter doubles every tile of that letter, wherever those tiles are placed.
- The double word doubles that word's score after letter doubles.
- If a doubled letter sits in the double word, both apply.
- The total is the sum of the three word scores.

## Screen styles

The prototype includes four layouts in the same serious, bright range: **Paper Board** (default), **Tile Table**, **Daily Card**, and **Score Forward**.

## Assumptions

- Dictionary: public-domain ENABLE, filtered to 2–5 letters.
- No streaks or accounts.
- Today's puzzle cycles through the 10 handcrafted boards by local date.
