import { nextPlayerView, type PlayerView } from "../config/playerView.js";

/** The console's variables, as far as seat 0's view needs them. */
interface CVars {
  get(name: string): { get(): unknown; set(value: boolean): void } | undefined;
}

/**
 * Seat 0's view lives in two console variables: `r_firstperson` and
 * `r_thirdperson`, at most one of them on. Both off is the top-down view.
 */
export function cvarPlayerView(cvars: CVars): PlayerView {
  if (cvars.get("r_thirdperson")?.get() === true) return "third";
  return cvars.get("r_firstperson")?.get() === true ? "first" : "top";
}

/** Choose seat 0's view. The new view's variable goes on before the old one
 * goes off, so the seat keeps its look between first and third person. */
export function setCVarPlayerView(cvars: CVars, view: PlayerView): void {
  if (view === "first") cvars.get("r_firstperson")?.set(true);
  if (view === "third") cvars.get("r_thirdperson")?.set(true);
  cvars.get("r_firstperson")?.set(view === "first");
  cvars.get("r_thirdperson")?.set(view === "third");
}

/** The view key: top-down, first person, third person and round again. */
export function stepCVarPlayerView(cvars: CVars): void {
  setCVarPlayerView(cvars, nextPlayerView(cvarPlayerView(cvars)));
}
