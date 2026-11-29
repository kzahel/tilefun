/** Ease into the follow gap over a few ticks without trailing far behind the leader. */
export function followSpeed(remaining: number, speed: number, dt: number): number {
  if (remaining <= 0.25) return 0;
  return Math.min(speed, remaining / Math.max(0.075, dt));
}
