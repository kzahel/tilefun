/** Worlds without a sky clock keep their ordinary behavior in labs and previews. */
export function dayBirdsRoost(hour: number | undefined): boolean {
  return hour !== undefined && (hour >= 19 || hour < 5.5);
}

export function owlIsActiveAtNight(hour: number | undefined): boolean {
  return hour !== undefined && (hour >= 20 || hour < 4.5);
}
