// The dice, big and small. The 3D ones live in dice3d.js, which loads in the background.
import { prefersReducedMotion } from "./motion.js";

// Cells of a 3 by 3 grid that hold a pip.
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };

export const pips = (value) => PIPS[value].map((cell) => `<i style="grid-area:${Math.ceil(cell / 3)}/${((cell - 1) % 3) + 1}"></i>`).join("");

/** A small flat die, for the home screen and scorecard. "?" until it has been rolled. */
export function flatDie(value, color) {
  return `<span class="flat-die is-${color}">${value ? pips(value) : "<b>?</b>"}</span>`;
}

/** The space the 3D dice settle in. */
export function diceMarkup(values) {
  return `<div class="dice" role="img" aria-label="Dice: ${values.join(" and ")}"></div>`;
}

let loading = null;
const load = () => (loading ??= import("./dice3d.js"));

/** Fetch and warm up the 3D dice while the player is on the home screen. */
export function preloadDice() {
  const start = () => load().then((dice) => dice.prepare()).catch(() => {});
  if (window.requestIdleCallback) requestIdleCallback(start, { timeout: 2500 });
  else setTimeout(start, 700);
}

/** Roll the dice in `root`. Resolves, once both have settled, to a function that makes them jump. */
export async function rollDice(root, values) {
  const still = prefersReducedMotion();
  try {
    const slow = new Promise((_, reject) => setTimeout(() => reject(new Error("3D dice took too long to load")), 5000));
    const dice = await Promise.race([load(), slow]);
    if (!root.isConnected) return () => {};
    const rest = await dice.roll(root, values, { still });
    return () => still || dice.cheer(rest);
  } catch (error) {
    // No WebGL, or no connection: show flat dice instead.
    console.warn(error);
    loading = null;
    root.querySelector(".dice").innerHTML = flatDie(values[0], "one") + flatDie(values[1], "two");
    return () => {};
  }
}

/** A tapped "?" die spins, flashes a random number and goes back to keeping its secret. */
export function teaseDie(die) {
  if (die.dataset.busy || prefersReducedMotion()) return;
  die.dataset.busy = "true";
  const secret = die.innerHTML;
  die.innerHTML = pips(3 + Math.floor(Math.random() * 4));
  const spin = die.animate({ transform: ["none", "translateY(-16px) rotate(200deg) scale(1.25)", "rotate(360deg)"] }, { duration: 520, easing: "ease-out" });
  spin.onfinish = () => {
    die.innerHTML = secret;
    delete die.dataset.busy;
  };
}
