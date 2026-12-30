// Every icon in the game is a Google Material Symbol (rounded). To add one, import it here.
import back from "@material-symbols/svg-700/rounded/arrow_back.svg?raw";
import check from "@material-symbols/svg-700/rounded/check.svg?raw";
import chevron from "@material-symbols/svg-700/rounded/chevron_right.svg?raw";
import close from "@material-symbols/svg-700/rounded/close.svg?raw";
import copy from "@material-symbols/svg-700/rounded/content_copy.svg?raw";
import download from "@material-symbols/svg-700/rounded/download.svg?raw";
import fire from "@material-symbols/svg-700/rounded/local_fire_department-fill.svg?raw";
import help from "@material-symbols/svg-700/rounded/question_mark.svg?raw";
import hint from "@material-symbols/svg-700/rounded/lightbulb.svg?raw";
import letter from "@material-symbols/svg-700/rounded/match_case.svg?raw";
import pause from "@material-symbols/svg-700/rounded/pause-fill.svg?raw";
import place from "@material-symbols/svg-700/rounded/my_location.svg?raw";
import practice from "@material-symbols/svg-700/rounded/exercise.svg?raw";
import play from "@material-symbols/svg-700/rounded/play_arrow-fill.svg?raw";
import replay from "@material-symbols/svg-700/rounded/replay.svg?raw";
import reset from "@material-symbols/svg-700/rounded/restart_alt.svg?raw";
import share from "@material-symbols/svg-700/rounded/ios_share.svg?raw";
import shuffle from "@material-symbols/svg-700/rounded/shuffle.svg?raw";
import star from "@material-symbols/svg-700/rounded/star-fill.svg?raw";
import sweep from "@material-symbols/svg-700/rounded/cleaning_services-fill.svg?raw";
import text from "@material-symbols/svg-700/rounded/notes.svg?raw";
import theme from "@material-symbols/svg-700/rounded/palette-fill.svg?raw";
import word from "@material-symbols/svg-700/rounded/looks_two.svg?raw";

const ICONS = { back, check, chevron, close, copy, download, fire, help, hint, letter, pause, place, play, practice, replay, reset, share, shuffle, star, sweep, text, theme, word };

/** The outline alone, on a 960 square whose top is at -960. For drawing on a canvas. */
export const iconPath = (name) => ICONS[name].match(/ d="([^"]+)"/)[1];

export function icon(name, className = "", style = "") {
  return `<svg class="mi ${className}"${style ? ` style="${style}"` : ""} viewBox="0 -960 960 960" aria-hidden="true" focusable="false"><path d="${iconPath(name)}"/></svg>`;
}
