// Two words per puzzle, each 3 to 6 letters, plus one spare tile.
// `tiles` is the order the letters first appear in the rack.
export const PUZZLE_SPECS = [
  { id: 1, lengths: [3, 3], tiles: "LNAWBRO", tip: "BOW packs two big letters into three tiles. Double the W, then double BOW." },
  { id: 2, lengths: [3, 4], tiles: "SEHRAFDI", tip: "Put F and H in the same word. FISH does it, and RED mops up the D." },
  { id: 3, lengths: [4, 4], tiles: "TSKEMAFRE", tip: "K is the biggest letter, and FAKE teams it with F. Double the K, then double FAKE." },
  { id: 4, lengths: [3, 5], tiles: "HUTGSLNFI", tip: "FIGHT holds F, G and H together, so doubling that one word lifts all three." },
  { id: 5, lengths: [4, 5], tiles: "PLNZAODEIR", tip: "Z is worth 10. Put it in the longer word, double the Z, then double PRIZE." },
  { id: 6, lengths: [3, 6], tiles: "NCDEAMOIRY", tip: "COMEDY uses every big letter at once. Double the Y, then double COMEDY." },
  { id: 7, lengths: [4, 4], tiles: "OLKSNAGIO", tip: "KING pairs K with G. Double the K, then double KING." },
  { id: 8, lengths: [5, 5], tiles: "RCTXEHMASIR", tip: "X and H both fit in SIXTH. Double the X, then double SIXTH." },
  { id: 9, lengths: [6, 3], tiles: "GSNOYJARET", tip: "ENJOYS fits J and Y in one word. Double the J, then double ENJOYS." },
  { id: 10, lengths: [4, 6], tiles: "TKLAMNERPTA", tip: "MARKET holds both K and M. Double the K, then double MARKET." },
];
