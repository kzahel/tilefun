/** How a seat sees play: the pixel top-down view, through its player's eyes, or
 * from a camera behind its player. */
export type PlayerView = "top" | "first" | "third";

/** The order the view key and the guests' menu entry step through. */
export const PLAYER_VIEWS: readonly PlayerView[] = ["top", "first", "third"];

export const PLAYER_VIEW_LABELS: Record<PlayerView, string> = {
  top: "Top-down",
  first: "First person",
  third: "Third person",
};

export function playerView(value: unknown, fallback: PlayerView = "top"): PlayerView {
  return value === "top" || value === "first" || value === "third" ? value : fallback;
}

export function nextPlayerView(view: PlayerView): PlayerView {
  return PLAYER_VIEWS[(PLAYER_VIEWS.indexOf(view) + 1) % PLAYER_VIEWS.length] ?? "top";
}
