// The Doubles face: a yellow and a pink circle overlap and share one grin.

/** Moods: "smile", "happy", "sad" and "wow". CSS moves between them. */
export function face(mood = "smile") {
  return `<svg class="face is-${mood}" viewBox="0 0 156 100" aria-hidden="true" focusable="false">
    <g class="face-body">
      <circle class="face-one" cx="50" cy="50" r="48"/>
      <circle class="face-two" cx="106" cy="50" r="48"/>
      <path class="face-both" d="M78 11A48 48 0 0 1 78 89A48 48 0 0 1 78 11Z"/>
      <g class="face-eyes"><ellipse cx="62" cy="38" rx="5" ry="6.5"/><ellipse cx="94" cy="38" rx="5" ry="6.5"/></g>
      <path class="face-mouth" d="M44 56H112A34 27 0 0 1 44 56Z"/>
    </g>
  </svg>`;
}

export function wordmark() {
  return `<span class="wordmark" aria-hidden="true">${face("happy")}<span class="wordmark-text">Doubles</span></span>`;
}

/** Tapping the logo makes the face cheer. */
export function wakeWordmark(root) {
  const mark = root.querySelector(".wordmark .face");
  mark?.parentElement.addEventListener("pointerdown", () => {
    mark.classList.remove("is-cheering");
    void mark.getBoundingClientRect();
    mark.classList.add("is-cheering");
  });
}
