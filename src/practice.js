// The practice puzzles, written by hand and roughly easiest first. Each name is a clue to the best answer, `words`.
// `tiles` is those words plus one spare letter. `npm run verify` checks them.
const PUZZLES = [
  { name: "On the farm", words: ["COW", "DUCK"], tiles: "KSCWDOUC" },
  { name: "Family", words: ["MOM", "BABY"], tiles: "YSOMBMBA" },
  { name: "Pets", words: ["FISH", "BIRD"], tiles: "FHIBTDSIR" },
  { name: "On the road", words: ["VAN", "JEEP"], tiles: "PESAJVEN" },
  { name: "Birthday", words: ["CAKE", "GIFT"], tiles: "TGEAKFCIA" },
  { name: "At the beach", words: ["SWIM", "FISH"], tiles: "HMSSIFWIS" },
  { name: "School", words: ["CHALK", "DESK"], tiles: "LHASDACEKK" },
  { name: "Royal family", words: ["KING", "QUEEN"], tiles: "GSEKNQUIEN" },
  { name: "Sports day", words: ["JUMP", "CATCH"], tiles: "JAUCCSPTHM" },
  { name: "At the movies", words: ["FILM", "MOVIE"], tiles: "MAFOEIVMLI" },
  { name: "Snack time", words: ["FIZZY", "POP"], tiles: "PZITYPZFO" },
  { name: "Garden", words: ["BUG", "FLOWER"], tiles: "EONRFULGWB" },
  { name: "Tool box", words: ["GLUE", "HAMMER"], tiles: "MIGEHLAMUER" },
  { name: "In the jungle", words: ["MONKEY", "FROG"], tiles: "MFRYIGOKNEO" },
];

export const PRACTICE = PUZZLES.map(({ name, words, tiles }) => {
  const lengths = words.map((word) => word.length);
  return { name, words, tiles, lengths, code: tiles + lengths[0], times: lengths[0] === lengths[1] ? 2 : 1 };
});
