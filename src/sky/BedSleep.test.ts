import { describe, expect, it } from "vitest";
import { ELEVATION_PX } from "../config/constants.js";
import { createPlayer } from "../entities/Player.js";
import { createProp } from "../entities/PropFactories.js";
import { bedBaseZ, bedChoice, canReachBed, isBedProp } from "./BedSleep.js";

describe("bed sleep reach and selection", () => {
  it("recognizes every indoor and outdoor bed prop and ignores other furniture", () => {
    expect(isBedProp("prop-interior-furniture:single-bed")).toBe(true);
    expect(isBedProp("prop-interior-furniture:bunk-bed")).toBe(true);
    expect(isBedProp("prop-park-sleepingBag")).toBe(true);
    expect(isBedProp("prop-civic-stretcher")).toBe(true);
    expect(isBedProp("prop-interior-furniture:dresser")).toBe(false);
    expect(isBedProp("prop-interior-furniture:settee")).toBe(false);
    expect(isBedProp("prop-park-flowers")).toBe(false);
  });

  it("allows sleeping beside or standing on a single bed or bunk bed", () => {
    const single = { ...createProp("prop-interior-furniture:single-bed", 64, 90), id: 10 };
    const bunk = { ...createProp("prop-interior-furniture:bunk-bed", 160, 90), id: 11 };

    const besideSingle = createPlayer(80, 82);
    expect(canReachBed(besideSingle, single)).toBe(true);

    const onSingle = { ...createPlayer(64, 78), wz: 8 };
    expect(canReachBed(onSingle, single)).toBe(true);

    const besideBunk = createPlayer(188, 84);
    expect(canReachBed(besideBunk, bunk)).toBe(true);

    const onTopBunk = { ...createPlayer(160, 78), wz: 24 };
    expect(canReachBed(onTopBunk, bunk)).toBe(true);

    const tooFar = createPlayer(110, 90);
    expect(canReachBed(tooFar, single)).toBe(false);

    const mounted = { ...besideSingle, parentId: 99 };
    expect(canReachBed(mounted, single)).toBe(false);
  });

  it("works for outdoor sleeping bags and stretchers including elevated terrain", () => {
    const bag = { ...createProp("prop-park-sleepingBag", 64, 64), id: 20 };
    const stretcher = { ...createProp("prop-civic-stretcher", 160, 64), id: 21 };
    const hill = { getHeightAt: () => 2 };
    const baseZ = bedBaseZ(bag, hill, false);
    expect(baseZ).toBe(2 * ELEVATION_PX);

    const camper = { ...createPlayer(64, 52), wz: baseZ };
    expect(canReachBed(camper, bag, baseZ)).toBe(true);
    expect(canReachBed({ ...createPlayer(64, 52), wz: 0 }, bag, baseZ)).toBe(false);

    const patient = { ...createPlayer(160, 70), wz: baseZ };
    expect(canReachBed(patient, stretcher, baseZ)).toBe(true);
  });

  it("returns the nearest reachable bed only when the world has a sky clock", () => {
    const farBed = { ...createProp("prop-interior-furniture:single-bed", 40, 90), id: 1 };
    const nearBed = { ...createProp("prop-interior-furniture:bunk-bed", 90, 90), id: 2 };
    const player = createPlayer(84, 96);

    expect(
      bedChoice({ playerEntity: player, props: [farBed, nearBed], interior: {}, hasSky: false }),
    ).toBeUndefined();

    expect(
      bedChoice({ playerEntity: player, props: [farBed, nearBed], interior: {}, hasSky: true }),
    ).toEqual({
      request: { type: "sleep-bed", propId: 2 },
      label: "Sleep until morning",
    });
  });
});
