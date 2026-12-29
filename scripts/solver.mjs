import fs from "node:fs";

export const VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1,
  J: 8, K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1,
  S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

export function loadDict(path) {
  const words = fs.readFileSync(path, "utf8").trim().split(/\n/);
  const byLen = { 2: new Set(), 3: new Set(), 4: new Set(), 5: new Set() };
  const prefixes = { 2: new Set(), 3: new Set(), 4: new Set(), 5: new Set() };
  for (const w of words) {
    const u = w.toUpperCase();
    if (!byLen[u.length]) continue;
    byLen[u.length].add(u);
    for (let i = 1; i <= u.length; i++) prefixes[u.length].add(u.slice(0, i));
  }
  return { byLen, prefixes };
}

export function scorePlacement(rows, tiles, dlLetter, dwRow) {
  let total = 0;
  const rowScores = rows.map((idxs, r) => {
    let s = 0;
    for (const i of idxs) {
      let v = VALUES[tiles[i]];
      if (tiles[i] === dlLetter) v *= 2;
      s += v;
    }
    if (r === dwRow) s *= 2;
    total += s;
    return s;
  });
  return { total, rowScores };
}

function permutePlace(tiles, remaining, length, dict, prefixes, onWord) {
  const taken = new Set();
  const rec = (pathLetters, pathIdx) => {
    if (pathLetters.length === length) {
      if (dict.has(pathLetters)) onWord(pathLetters, pathIdx.slice());
      return;
    }
    const seen = new Set();
    for (const i of remaining) {
      if (taken.has(i) || seen.has(tiles[i])) continue;
      seen.add(tiles[i]);
      const next = pathLetters + tiles[i];
      if (!prefixes.has(next)) continue;
      taken.add(i);
      pathIdx.push(i);
      rec(next, pathIdx);
      pathIdx.pop();
      taken.delete(i);
    }
  };
  rec("", []);
}

export function allFills(tiles, lengths, dict) {
  const fills = [];
  const rec = (row, remaining, rows) => {
    if (row === 3) {
      fills.push(rows.map((r) => r.slice()));
      return;
    }
    permutePlace(
      tiles,
      remaining,
      lengths[row],
      dict.byLen[lengths[row]],
      dict.prefixes[lengths[row]],
      (_word, idxs) => {
        const nextRem = remaining.filter((i) => !idxs.includes(i));
        rows.push(idxs);
        rec(row + 1, nextRem, rows);
        rows.pop();
      },
    );
  };
  rec(0, tiles.map((_, i) => i), []);
  return fills;
}

function wordsOf(rows, tiles) {
  return rows.map((idxs) => idxs.map((i) => tiles[i]).join(""));
}

export function findIdeal(tiles, lengths, dict) {
  const fills = allFills(tiles, lengths, dict);
  if (!fills.length) return { fillCount: 0, ideal: null };
  const letters = [...new Set(tiles)];
  let ideal = null;
  for (const rows of fills) {
    const words = wordsOf(rows, tiles);
    for (const dl of letters) {
      for (let dw = 0; dw < 3; dw++) {
        const { total, rowScores } = scorePlacement(rows, tiles, dl, dw);
        if (!ideal || total > ideal.score) {
          ideal = {
            words,
            tileIndexes: rows,
            doubleLetter: dl,
            doubleWord: dw,
            score: total,
            rowScores,
            unused: tiles
              .map((letter, i) => ({ letter, i }))
              .filter(({ i }) => !rows.flat().includes(i))
              .map(({ letter }) => letter),
          };
        }
      }
    }
  }
  return { fillCount: fills.length, ideal };
}
