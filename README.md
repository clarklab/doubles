# Doubles

A mobile-first daily word game. Each puzzle has two words to spell, 3 to 6 letters each. Tap letters into place, double one letter and one word, and chase the best score.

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

Check the puzzles, work out every best answer and rewrite `src/puzzles.js`:

```bash
npm run verify
```

## Deploy

Netlify deploys from `main`. The build command is `npm run build` and the publish directory is `dist`, as set in `netlify.toml`.

## Rules

- Each puzzle has two words. Each word is 3 to 6 letters long.
- You get exactly enough tiles for both words, plus one spare. A tile can be used once.
- Both words must be in the word list.
- Letters are worth their traditional Scrabble values.
- The double letter doubles every tile of that letter. The double word then doubles that word's score. Both can apply to the same tile.
- Your score is the sum of the two words. The best score earns 3 stars, 85% or more earns 2, anything else earns 1.

## Play

The line at the top of the board always says what to do next.

1. Tap letters to spell two words. Each letter goes into the outlined blank, and tapping a placed letter takes it back. Dragging works, and so does typing on a keyboard. Each word says straight away whether it counts.
2. Pick one letter to double. The "Double a letter" tab is always one tap from the rack, and opens by itself once both words are good.
3. Tap ×2 beside one word to double it, then tap "See my score".

Both doubles can be marked, moved or removed at any time, even before the words are done. Tapping a marked double again removes it.

Hint makes one correct move toward the closest best answer. After scoring, you can go back to the same board to improve it, or reveal the best answer.

The home screen and the ? button both show the same animated guide. It is drawn with the game's own board markup (`src/view.js`), can be paused, and stays still when the device asks for reduced motion.

The browser's Back button steps from the score to the board to the home screen, and refreshing keeps your place.

## Brand and motion

- The logo is a yellow and a pink circle that overlap and share one grin, beside the name in Outfit Bold. `src/brand.js` draws both. On the board the same face smiles, cheers for a good word and frowns at one that isn't in the list.
- Yellow is the brand colour. Blue always means the double letter and pink the double word.
- `src/motion.js` holds the board animation. `updateBoard` compares the board before and after a change and animates the difference, for both the game and the guide. `src/morph.js` updates the page in place so transitions aren't cut off.
- Animation never blocks a tap, and is switched off when the device asks for reduced motion.

## Puzzles and word list

- Puzzles are written in `scripts/puzzles-src.mjs`. `npm run verify` rejects any puzzle that breaks the length or tile rules, or that has fewer than 30 possible solutions.
- `public/words.txt` holds ordinary 3 to 6 letter words. The 6-letter words are SCOWL size 50 words that also appear in a Scrabble-style list, with slurs left out. A few everyday modern words such as EMAIL and INBOX were added. Obscure Scrabble-only words stay out.
- Today's puzzle cycles through the 10 boards by local date.
- Boards in progress and the best stars for each puzzle are saved in the browser (`src/storage.js`). There are no accounts or streaks. Rewriting a puzzle's tiles discards what was saved for it.
