# Doubles

A mobile-first daily word game. Every day has three quick rounds. Two dice roll to set the word lengths, you spell the two words, double one of them, double a letter in the other, and chase the best score. Roll the same number twice and the whole round counts double.

Play at https://doubles.superfun.games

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

Check every puzzle, or write a new set and then check it:

```bash
npm run verify
npm run make-puzzles
```

## Deploy

Netlify deploys `main` to https://doubles.superfun.games. The build command is `npm run build` and the publish directory is `dist`, as set in `netlify.toml`.

## The daily game

- Everyone gets the same three rounds on the same date: one small, one medium and one large. Each player meets them in their own random order, picked once a day and kept.
- One round a day has a theme, shown when the dice land. The best two words match it. Another is a clean sweep: no spare letter, so every tile has to be used. The third is plain.
- The dice always land on the round's two word lengths. The tumble is random, the result is not.
- Matching dice make a doubles round, worth double points. There are exactly two each week (Monday to Sunday), on different days, the same for everyone.
- Each round is scored once and then locked, so scores compare fairly. Three hints can be bought in any order: the best double word, the best double letter, and where the double letter goes. Each takes 10% off the round and can't be undone.
- Finishing all three rounds keeps the streak going. The day changes at midnight where the player is.
- The scorecard lists the rounds in the same order for everyone and switches between "My words" and "Best words".

## Practice

Practice has 14 hand-written puzzles in `src/practice.js`. Each name is a clue to the best answer. They can be replayed, keep the most stars earned, and never change the streak.

## Rules

- Each word is 3 to 6 letters long and must be in the word list.
- You get exactly enough tiles for both words, plus one spare, or no spare in a clean sweep. A tile can be used once.
- Letters are worth their traditional Scrabble values.
- One word is doubled, and one letter is doubled in the *other* word, on every tile of that letter there. The two doubles are never in the same word, so they compete: is a big letter worth more in the doubled word, or doubled itself? Both can be changed at any time before you lock the round in.
- The best score earns 3 stars, 85% or more earns 2, anything else earns 1.

Letters can be tapped, dragged or typed. Players see the guide before their first roll, and once more when the rules change (`GUIDE` in `src/storage.js`): four cards, each with one sentence and a small looping demo. It is drawn with the game's own board markup (`src/view.js`) and stays still when the device asks for reduced motion.

Home is one step in the browser's history and the game is the next, so Back always goes home. Refreshing keeps your place.

## Brand and motion

- The logo is a yellow and a pink circle that overlap and share one grin, beside the name in Outfit Bold. `src/brand.js` draws both. On the board the same face smiles, cheers for a good word and frowns at one that isn't in the list.
- Yellow is the brand colour. Blue always means the double letter and pink the double word.
- Icons are Google Material Symbols, listed in `src/icons.js`.
- `src/sheet.js` is the pop-up used for the double letter, hints and sharing. `src/sharecard.js` draws the picture people share.
- `src/motion.js` holds the board animation. `updateBoard` compares the board before and after a change and animates the difference, for both the game and the guide. `src/morph.js` updates the page in place so transitions aren't cut off.
- `src/dice3d.js` rolls the dice with real physics (cannon-es) and draws them with three.js. It loads in the background from the home screen. Without WebGL the game shows flat dice.
- Small surprises: the face watches the pointer, dice jump when poked, finished words and stars throw sparks, and today is stamped on the week.
- Animation never blocks a tap, and is switched off when the device asks for reduced motion.

## Puzzles and word list

- `src/puzzles.js` holds 8 weeks of days, then repeats. `src/daily.js` maps dates to days, starting on Monday, December 28, 2026.
- `scripts/make-puzzles.mjs` writes the set. Running it with changed settings changes the puzzles for every date. Every best answer uses only words from `scripts/everyday-words.txt`, and no answer word returns within 9 days.
- Themes and their words are in `scripts/themes.txt`. A themed puzzle is kept only when two of its theme's words are the only best answer.
- At least one round a day is a real choice, where doubling the word with more points is the wrong move.
- `npm run verify` checks the word lengths, that there are enough solutions (10, or 7 with a theme and 6 in a clean sweep), that best answers are everyday words or match the theme, that every day has one theme and one clean sweep, and that every week has two doubles rounds.
- `public/words.txt` is what the game accepts: ordinary 3 to 6 letter words, with slurs and crude words left out. Obscure Scrabble-only words stay out.
- Rounds, results and the streak are saved in the browser (`src/storage.js`). There are no accounts.
