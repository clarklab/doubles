// The picture people share. Drawn on a canvas so it is the same on every device. No words, so no spoilers.
import { iconPath } from "./icons.js";

const W = 1080;
const H = 1350;
const INK = "#111";
const YELLOW = "#ffcb3d";
const PINK = "#f0628c";
const PIPS = { 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };

const display = (size) => `700 ${size}px Outfit, sans-serif`;
const plain = (size, weight = 700) => `${weight} ${size}px "Libre Franklin", sans-serif`;

/**
 * `card` is { date, score, best, rounds: [{ lengths, times, stars, score }], streak, hints, site }.
 * Resolves to a PNG blob.
 */
export async function drawShareCard(card) {
  await Promise.allSettled([document.fonts.load(display(100)), document.fonts.load(plain(40)), document.fonts.load(plain(40, 800))]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const text = (value, x, y, font, { color = INK, align = "center", spacing = 0 } = {}) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.letterSpacing = `${spacing}px`;
    ctx.fillText(value, x, y);
    return ctx.measureText(value).width;
  };
  const box = (x, y, w, h, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };
  const circle = (x, y, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const symbol = (name, x, y, size, color) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 960, size / 960);
    ctx.translate(0, 960);
    ctx.fillStyle = color;
    ctx.fill(new Path2D(iconPath(name)));
    ctx.restore();
  };
  const die = (x, y, size, n, color) => {
    box(x, y, size, size, size * 0.26, color);
    PIPS[n]?.forEach(([px, py]) => circle(x + size / 2 + px * size * 0.25, y + size / 2 + py * size * 0.25, size * 0.09, INK));
  };

  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);

  // The logo face, huge and running off the top. Same drawing as src/brand.js, on its 156 by 100 grid.
  ctx.save();
  const scale = 7.6;
  ctx.translate(W / 2 - 78 * scale, -205);
  ctx.scale(scale, scale);
  circle(50, 50, 48, YELLOW);
  circle(106, 50, 48, PINK);
  ctx.fillStyle = "#f58a3c";
  ctx.fill(new Path2D("M78 11A48 48 0 0 1 78 89A48 48 0 0 1 78 11Z"));
  ctx.fillStyle = INK;
  for (const x of [62, 94]) {
    ctx.beginPath();
    ctx.ellipse(x, 40, 4.6, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const mouth = new Path2D("M44 56H112A34 27 0 0 1 44 56Z");
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.fill(mouth);
  ctx.stroke(mouth);
  ctx.restore();

  text("Doubles", 64, 660, display(92), { align: "left", spacing: -4 });
  text(card.date, W - 64, 656, plain(38), { align: "right", color: "#595959", spacing: -0.5 });

  // The score
  ctx.font = display(250);
  ctx.letterSpacing = "-12px";
  const scoreWidth = ctx.measureText(card.score).width;
  text(card.score, 56, 890, display(250), { align: "left", spacing: -12 });
  text("points", 56 + scoreWidth + 26, 806, display(64), { align: "left", spacing: -2 });
  text(`out of ${card.best}`, 56 + scoreWidth + 26, 884, plain(44), { align: "left", color: "#595959", spacing: -1 });

  // Three rounds
  card.rounds.forEach((round, i) => {
    const w = 304;
    const x = 64 + i * (w + 20);
    const y = 945;
    const doubles = round.times === 2;
    box(x, y, w, 250, 36, doubles ? "#ffe1ea" : "#f5f5f5");
    if (doubles) {
      box(x + w / 2 - 92, y - 22, 184, 46, 23, "#d62c61");
      text("Doubles ×2", x + w / 2, y + 11, plain(28, 800), { color: "#fff", spacing: -0.5 });
    }
    die(x + w / 2 - 77, y + 38, 70, round.lengths[0], YELLOW);
    die(x + w / 2 + 7, y + 38, 70, round.lengths[1], PINK);
    text(round.score, x + w / 2, y + 180, display(68), { spacing: -2 });
    for (let n = 0; n < 3; n++) symbol("star", x + w / 2 - 66 + n * 44, y + 194, 44, n < round.stars ? "#eab22c" : "#d9d9d9");
  });

  // The streak and where to play
  symbol("fire", 58, 1244, 60, "#f5762c");
  const streak = `${card.streak} day streak`;
  const used = text(streak, 124, 1288, plain(36, 800), { align: "left", spacing: -0.8 });
  text(card.hints ? `${card.hints} hint${card.hints === 1 ? "" : "s"}` : "No hints", 124 + used + 24, 1288, plain(32), { align: "left", color: "#595959", spacing: -0.5 });
  text(card.site, W - 64, 1288, plain(36, 800), { align: "right", spacing: -0.8 });

  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not draw the share card"))), "image/png"));
}
