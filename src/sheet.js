// The panel that slides up from the bottom, like a phone's own. One dialog, with whatever content is needed.
import { morph, parse } from "./morph.js";
import { prefersReducedMotion } from "./motion.js";
import { icon } from "./icons.js";

const EASE = "cubic-bezier(.2,.9,.25,1)";
const sheet = document.getElementById("sheet");
let closing = null;

export const isSheetOpen = () => sheet.open;

const markup = ({ title, body }) => `<div class="sheet-body">
  <header class="sheet-top"><span class="sheet-grip"></span><h2 id="sheet-title" tabindex="-1">${title}</h2><button class="icon" data-close-sheet type="button" aria-label="Close">${icon("close")}</button></header>
  ${body}
</div>`;

export function openSheet(content) {
  closing?.cancel();
  sheet.classList.remove("is-closing");
  sheet.replaceChildren(parse(markup(content)));
  if (!sheet.open) sheet.showModal();
  sheet.querySelector("h2").focus();
  if (prefersReducedMotion()) return;
  sheet.animate({ transform: ["translateY(100%)", "none"] }, { duration: 420, easing: EASE });
}

/** Change what an open sheet shows, without sliding it in again. */
export function updateSheet(content) {
  if (isSheetOpen()) morph(sheet.firstElementChild, parse(markup(content)));
}

/** The dialog closes at once, so the game can be tapped while the panel is still sliding away. */
export function closeSheet() {
  if (!sheet.open) return;
  const from = getComputedStyle(sheet).transform;
  sheet.style.transform = "";
  sheet.close();
  if (prefersReducedMotion()) return;
  sheet.classList.add("is-closing");
  closing = sheet.animate(
    { transform: [from, "translateY(105%)"], boxShadow: ["0 0 0 200vmax rgb(17 17 17 / .5)", "0 0 0 200vmax rgb(17 17 17 / 0)"] },
    { duration: 230, easing: "ease-in" },
  );
  closing.onfinish = closing.oncancel = () => sheet.classList.remove("is-closing");
}

sheet.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeSheet();
});
sheet.addEventListener("click", (event) => {
  if (event.target === sheet || event.target.closest("[data-close-sheet]")) closeSheet();
});

// Drag the top down to put it away.
let grab = null;
sheet.addEventListener("pointerdown", (event) => {
  if (!event.target.closest(".sheet-top") || event.target.closest("button")) return;
  grab = { id: event.pointerId, y: event.clientY, at: performance.now(), dy: 0 };
  sheet.setPointerCapture(event.pointerId);
});
sheet.addEventListener("pointermove", (event) => {
  if (event.pointerId !== grab?.id) return;
  grab.dy = Math.max(0, event.clientY - grab.y);
  sheet.style.transform = `translateY(${grab.dy}px)`;
});
const release = (event) => {
  if (event.pointerId !== grab?.id) return;
  const { dy, at } = grab;
  grab = null;
  const flicked = dy > 24 && dy / (performance.now() - at) > 0.5;
  if (dy > 110 || flicked) {
    closeSheet();
    return;
  }
  sheet.style.transform = "";
  if (dy) sheet.animate({ transform: [`translateY(${dy}px)`, "none"] }, { duration: 260, easing: EASE });
};
sheet.addEventListener("pointerup", release);
sheet.addEventListener("pointercancel", release);
