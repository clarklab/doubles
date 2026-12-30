// All board motion. The game and the guide both change the board through `updateBoard`,
// which compares before with after and animates whatever changed. Nothing here blocks input.

export function prefersReducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const COLORS = ["#ffcb3d", "#d62c61", "#5fb4e6", "#111"];

/** A damped spring, written out as a CSS easing. */
function spring(damping, frequency) {
  const points = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    return i === 40 ? 1 : +(1 - Math.exp(-damping * t) * Math.cos(frequency * t)).toFixed(3);
  });
  const easing = `linear(${points.join(",")})`;
  return CSS.supports("transition-timing-function", easing) ? easing : "cubic-bezier(.2,1.5,.4,1)";
}
const SPRING = spring(6.5, 13);
const SOFT_SPRING = spring(7, 8);

/* ---------- Small moves ---------- */

function pop(el, amount = 1.25, delay = 0) {
  el?.animate({ scale: [amount, 1] }, { duration: 520, delay, easing: SPRING });
}

function hop(el, delay, height = 12) {
  el.animate(
    { translate: ["0 0", `0 -${height}px`, "0 0", "0 -3px", "0 0"], easing: ["ease-out", "ease-in", "ease-out", "ease-in"], offset: [0, 0.35, 0.65, 0.82, 1] },
    { duration: 460, delay },
  );
}

/** Carry a tile along an arc from `from` to where it now sits, then squash as it lands. */
function fly(el, from, to, delay = 0, straight = false) {
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  const distance = Math.hypot(dx, dy);
  const startScale = from.width > to.width * 0.4 ? from.width / to.width : 1;
  const lift = straight ? 0 : Math.min(46, 10 + distance * 0.14);
  const tilt = Math.max(-14, Math.min(14, -dx / 9));
  const duration = Math.min(400, 220 + distance * 0.45);
  const frames = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16;
    const eased = 1 - (1 - t) ** 3;
    const arc = Math.sin(Math.PI * eased);
    return {
      transform: `translate(${dx * (1 - eased)}px, ${dy * (1 - eased) - lift * arc}px) scale(${startScale + (1 - startScale) * eased + 0.14 * arc}) rotate(${tilt * arc}deg)`,
      zIndex: 20,
      pointerEvents: "none", // taps go to whatever it is flying over
    };
  });
  el.animate(frames, { duration, delay, fill: "backwards" });
  el.animate({ scale: ["1.1 .86", "1 1"] }, { duration: 420, delay: delay + duration * 0.8, easing: SPRING });
  return delay + duration;
}

const counters = new WeakMap();
function countTo(el, from, to) {
  cancelAnimationFrame(counters.get(el));
  const start = performance.now();
  const duration = Math.min(700, 260 + Math.abs(to - from) * 12);
  const tick = (now) => {
    const t = Math.min(1, Math.max(0, (now - start) / duration));
    el.textContent = Math.round(from + (to - from) * (1 - (1 - t) ** 3));
    if (t < 1) counters.set(el, requestAnimationFrame(tick));
  };
  tick(start);
}

/* ---------- Effects drawn above the page ---------- */

function sprite(near, className, x, y, text = "") {
  const el = document.createElement("span");
  el.className = `fx ${className}`;
  el.setAttribute("aria-hidden", "true");
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  // An open dialog sits above everything else, so its effects have to live inside it.
  (near.closest("dialog") ?? document.body).append(el);
  return el;
}

function play(el, frames, options) {
  const animation = el.animate(frames, { fill: "both", ...options });
  animation.onfinish = animation.oncancel = () => el.remove();
}

const centre = (rect) => [rect.left + rect.width / 2, rect.top + rect.height / 2];

export function burst(target, color, count = 12) {
  if (!target?.isConnected || prefersReducedMotion()) return;
  const rect = target.getBoundingClientRect();
  const [x, y] = centre(rect);
  const ring = sprite(target, "fx-ring", x, y);
  ring.style.color = color;
  play(ring, { transform: ["translate(-50%,-50%) scale(.4)", "translate(-50%,-50%) scale(1.9)"], opacity: [0.9, 0] }, { duration: 480, easing: "ease-out" });
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const reach = rect.width * (0.7 + Math.random() * 0.6);
    const bit = sprite(target, "fx-bit", x, y);
    bit.style.background = i % 3 ? color : "#ffcb3d";
    play(
      bit,
      { transform: ["translate(-50%,-50%) scale(1)", `translate(calc(-50% + ${Math.cos(angle) * reach}px), calc(-50% + ${Math.sin(angle) * reach}px)) scale(0) rotate(180deg)`] },
      { duration: 480 + Math.random() * 200, easing: "cubic-bezier(.1,.8,.3,1)" },
    );
  }
}

/** Send the points a double just earned up to the score. */
function sendGain(source, totalEl, gain) {
  const [x, y] = centre(source.getBoundingClientRect());
  const [tx, ty] = centre(totalEl.getBoundingClientRect());
  const label = sprite(source, "fx-gain", x, y, `+${gain}`);
  play(
    label,
    [
      { transform: "translate(-50%,-50%) scale(.4)", opacity: 0 },
      { transform: "translate(-50%,-130%) scale(1.15)", opacity: 1, offset: 0.25 },
      { transform: "translate(-50%,-130%) scale(1)", opacity: 1, offset: 0.45, easing: "cubic-bezier(.6,0,.8,.4)" },
      { transform: `translate(calc(-50% + ${tx - x}px), calc(-50% + ${ty - y}px)) scale(.5)`, opacity: 0.2 },
    ],
    { duration: 720 },
  );
}

export function confetti(target, count) {
  if (prefersReducedMotion()) return;
  const [x, y] = centre(target.getBoundingClientRect());
  for (let i = 0; i < count; i++) {
    const bit = sprite(target, "fx-confetti", x, y);
    bit.style.background = COLORS[i % 4];
    const vx = (Math.random() - 0.5) * 620;
    const vy = -260 - Math.random() * 420;
    const spin = (Math.random() - 0.5) * 1100;
    const frames = Array.from({ length: 13 }, (_, k) => {
      const t = (k / 12) * 1.9;
      return {
        transform: `translate(${vx * t * (1 - t * 0.18)}px, ${vy * t + 520 * t * t}px) rotate(${spin * t}deg) rotateX(${spin * t * 1.4}deg)`,
        opacity: k > 10 ? 0 : 1,
      };
    });
    play(bit, frames, { duration: 1900, delay: Math.random() * 160 });
  }
}

/** Big words that hit the page. */
export function slam(el) {
  if (prefersReducedMotion()) return;
  el.animate({ transform: ["scale(4) rotate(-14deg)", "scale(.86) rotate(3deg)", "scale(1.06) rotate(-4deg)", "rotate(-3deg)"], opacity: [0, 1, 1, 1], offset: [0, 0.4, 0.65, 1] }, { duration: 620, easing: "ease-out" });
}

const GOLD = "#eab22c";

/** Each star the player earned throws sparks as it lands. Matches the timing of the `star` keyframes. */
export function landStars(root, onLand) {
  root.querySelectorAll(".stars .on").forEach((star, i) => {
    setTimeout(() => {
      if (!star.isConnected) return;
      burst(star, GOLD, 8 + i * 4);
      onLand();
    }, 100 + (i + 1) * 170 + 330);
  });
}

export function leapFlame(flame) {
  if (!flame || prefersReducedMotion()) return;
  flame.animate(
    { transform: ["none", "scale(1.3, .7)", "translateY(-16px) scale(1.25, 1.7)", "scale(1.2, .85)", "none"], transformOrigin: Array(5).fill("50% 100%") },
    { duration: 640, easing: "ease-in-out" },
  );
  setTimeout(() => burst(flame, "#f5762c", 12), 200);
}

/** Stamp today's circle on the week. */
export function stampDay(root) {
  if (prefersReducedMotion()) return;
  const day = root.querySelector(".week .is-today i");
  if (!day) return;
  day.animate({ transform: ["scale(3.4) rotate(-40deg)", "scale(.8) rotate(6deg)", "none"], opacity: [0, 1, 1], offset: [0, 0.6, 1] }, { duration: 520, delay: 620, easing: "ease-in", fill: "backwards" });
  setTimeout(() => {
    burst(day, GOLD, 14);
    leapFlame(root.querySelector(".flame"));
  }, 960);
}

/* ---------- The board ---------- */

function snapshot(root) {
  const tiles = new Map();
  for (const el of root.querySelectorAll("[data-tile]")) {
    tiles.set(el.dataset.tile, { el, rect: el.getBoundingClientRect(), double: el.classList.contains("is-double") });
  }
  return {
    tiles,
    cards: [...root.querySelectorAll("[data-card]")].map((el) => ({ el, status: el.dataset.status, double: el.classList.contains("is-double") })),
    counts: [...root.querySelectorAll("[data-count]")].map((el) => ({ el, shown: Number(el.textContent), value: Number(el.dataset.value) })),
  };
}

/**
 * Run `change`, which updates the board inside `root`, and animate the difference.
 * `drop` is { id, rect } for a tile the player just let go of.
 */
export function updateBoard(root, change, { drop } = {}) {
  const before = snapshot(root);
  change();
  if (prefersReducedMotion()) return;
  const after = snapshot(root);

  let order = 0;
  let landed = 0;
  let source = null;
  for (const [id, tile] of after.tiles) {
    const old = before.tiles.get(id);
    const from = drop?.id === Number(id) ? drop.rect : old?.rect;
    if (from && Math.hypot(from.left - tile.rect.left, from.top - tile.rect.top) > 1.5) {
      landed = Math.max(landed, fly(tile.el, from, tile.rect, order * 16, Boolean(drop)));
      order += 1;
    } else if (old && !old.double && tile.double) {
      tile.el.animate({ rotate: ["y 100deg", "y 0deg"] }, { duration: 640, delay: source ? 70 : 0, easing: SPRING, fill: "backwards" });
      burst(tile.el, "#5fb4e6", 8);
      source ??= tile.el;
    }
  }

  after.cards.forEach((card, i) => {
    const old = before.cards[i];
    const tiles = card.el.querySelectorAll(".slot .tile");
    if (card.status !== old?.status && card.status === "good") {
      tiles.forEach((el, n) => hop(el, landed * 0.85 + n * 45));
      pop(card.el.querySelector(".card-status"), 1.18, landed * 0.85);
      const die = card.el.querySelector(".flat-die");
      die.animate({ rotate: ["0deg", "360deg"], scale: [1, 1.5, 1] }, { duration: 620, delay: landed * 0.85, easing: "cubic-bezier(.3,.7,.3,1)" });
      setTimeout(() => burst(die, "#17713d", 10), landed * 0.85 + 160);
    } else if (card.status !== old?.status && card.status === "bad") {
      card.el.animate({ translate: ["0 0", "-9px 0", "8px 0", "-6px 0", "4px 0", "0 0"] }, { duration: 400, delay: landed * 0.85 });
    }
    if (card.double && !old?.double) {
      const button = card.el.querySelector("[data-dw]");
      pop(button, 1.5);
      burst(button, "#d62c61", 14);
      tiles.forEach((el, n) => hop(el, (tiles.length - n) * 40, 9));
      source = button;
    }
  });

  const totalEl = root.querySelector("[data-total]");
  after.counts.forEach(({ el, value }, i) => {
    const from = before.counts[i]?.shown ?? value;
    if (from === value) return;
    countTo(el, from, value);
    if (el !== totalEl) return;
    if (value > from) {
      if (source) sendGain(source, totalEl, value - (before.counts[i].value ?? from));
      pop(totalEl, source ? 1.35 : 1.16, source ? 600 : 0);
    }
  });

}

/* ---------- Arriving on a screen ---------- */

export function enterScreen(shell, view) {
  if (prefersReducedMotion()) return;
  const blocks = view === "play" ? shell.querySelectorAll(".bar, .coach, .card, .panel, .tools, .play > .primary") : shell.children;
  [...blocks].forEach((el, i) => {
    el.animate({ transform: ["translateY(26px)", "none"], opacity: [0, 1] }, { duration: 520, delay: i * 42, easing: SOFT_SPRING, fill: "backwards" });
  });
  if (view === "play") {
    // Deal the rack.
    shell.querySelectorAll(".rack .tile, .slots .tile").forEach((el, i) => {
      el.animate(
        { transform: [`translate(${(i % 2 ? 1 : -1) * 30}px, -120px) rotate(${i % 2 ? 24 : -24}deg)`, "none"], opacity: [0, 1] },
        { duration: 620, delay: 160 + i * 38, easing: SOFT_SPRING, fill: "backwards" },
      );
    });
  }
  shell.querySelectorAll("[data-count-in]").forEach((el) => countTo(el, 0, Number(el.dataset.value)));
}

/** The guide's blanks, tiles or final score appearing. */
export function enterGuide(view) {
  const appear = (el, delay) => el.animate({ transform: ["scale(0)", "scale(1)"], opacity: [0, 1] }, { duration: 480, delay, easing: SPRING, fill: "backwards" });
  view.querySelectorAll(".card").forEach((card, row) => {
    card.animate({ opacity: [0, 1] }, { duration: 200 });
    card.querySelectorAll(".slot").forEach((slot, i) => appear(slot, 60 + row * 220 + i * 70));
  });
  view.querySelectorAll(".rack .tile").forEach((tile, i) => appear(tile, 480 + i * 35));
  view.querySelectorAll("[data-count-in]").forEach((el) => {
    countTo(el, 0, Number(el.dataset.value));
    pop(el, 1.5);
  });
}
