import {
  buildingElevation,
  localFootprint,
  sectionInterval,
} from "../buildings/BuildingSection.js";
import { TILE_SIZE } from "../config/constants.js";
import { querySurfacePatch } from "../physics/SurfacePatch.js";
import type { PropCollider } from "./Prop.js";

export interface AABB {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Any collider-shaped object (works for both ColliderComponent and PropCollider). */
type ColliderLike = { offsetX: number; offsetY: number; width: number; height: number };

/** Compute world-space AABB from a position + collider. */
export function getEntityAABB(pos: { wx: number; wy: number }, collider: ColliderLike): AABB {
  return {
    left: pos.wx + collider.offsetX - collider.width / 2,
    top: pos.wy + collider.offsetY - collider.height,
    right: pos.wx + collider.offsetX + collider.width / 2,
    bottom: pos.wy + collider.offsetY,
  };
}

/** Check if two AABBs overlap (strict inequality — touching edges don't count). */
export function aabbsOverlap(a: AABB, b: AABB): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/** Does a box overlap a stationary box anywhere during a straight move? */
export function sweptAabbsOverlap(from: AABB, obstacle: AABB, dx: number, dy: number): boolean {
  const [enterX, exitX] = overlapTimes(from.left, from.right, obstacle.left, obstacle.right, dx);
  const [enterY, exitY] = overlapTimes(from.top, from.bottom, obstacle.top, obstacle.bottom, dy);
  return Math.max(0, enterX, enterY) < Math.min(1, exitX, exitY);
}

function overlapTimes(
  min: number,
  max: number,
  low: number,
  high: number,
  delta: number,
): [number, number] {
  if (!delta) return min < high && max > low ? [-Infinity, Infinity] : [Infinity, -Infinity];
  const a = (low - max) / delta;
  const b = (high - min) / delta;
  return [Math.min(a, b), Math.max(a, b)];
}

/**
 * Check if a prop collider's Z range overlaps an entity's Z range.
 * When entityWz/entityHeight are undefined, always returns true (no Z filtering).
 */
function propColliderOverlapsZ(
  c: PropCollider,
  entityWz: number | undefined,
  entityHeight: number | undefined,
): boolean {
  if (entityWz === undefined || entityHeight === undefined) return true;
  const wallBase = c.zBase ?? 0;
  const wallHeight = c.zHeight;
  if (wallHeight === undefined) {
    // Infinite height — only skip if entity is entirely below zBase
    return entityWz + entityHeight > wallBase;
  }
  const wallTop = wallBase + wallHeight;
  // Ranges overlap when neither is entirely above/below the other
  return entityWz < wallTop && entityWz + entityHeight > wallBase;
}

function propColliderBlocks(
  c: PropCollider,
  propPos: { wx: number; wy: number },
  aabb: AABB,
  entityWz?: number,
  entityHeight?: number,
  getHeight?: (tx: number, ty: number) => number,
): boolean {
  if (c.passable) return false;
  if (c.buildingSection) {
    const interval = sectionInterval(c.buildingSection, localFootprint(aabb, propPos));
    if (!interval) return false;
    if (entityWz === undefined || entityHeight === undefined) return true;
    const z = entityWz - buildingElevation(propPos, getHeight);
    return z < interval.top && z + entityHeight > interval.bottom;
  }
  if (c.surface) {
    const hit = querySurfacePatch(c.surface, getEntityAABB(propPos, c), aabb);
    if (!hit) return false;
    if (entityWz === undefined || entityHeight === undefined) return true;
    return entityWz < hit.topMax - 0.001 && entityWz + entityHeight > hit.bottomMin + 0.001;
  }
  return (
    propColliderOverlapsZ(c, entityWz, entityHeight) &&
    aabbsOverlap(aabb, getEntityAABB(propPos, c))
  );
}

/**
 * Check if an AABB overlaps a prop's wall segments (enterable props) or single collider.
 * When entityWz and entityHeight are provided, performs Z-axis filtering — walls whose
 * Z range doesn't overlap the entity's Z range are skipped (e.g., walking under a bridge).
 */
export function aabbOverlapsPropWalls(
  aabb: AABB,
  propPos: { wx: number; wy: number },
  prop: { collider: PropCollider | null; walls: PropCollider[] | null },
  entityWz?: number,
  entityHeight?: number,
  getHeight?: (tx: number, ty: number) => number,
): boolean {
  if (prop.walls) {
    for (const wall of prop.walls) {
      if (propColliderBlocks(wall, propPos, aabb, entityWz, entityHeight, getHeight)) return true;
    }
    return false;
  }
  if (prop.collider) {
    return propColliderBlocks(prop.collider, propPos, aabb, entityWz, entityHeight, getHeight);
  }
  return false;
}

/** Check if an AABB overlaps any tile matching the block mask. */
export function aabbOverlapsSolid(
  aabb: AABB,
  getCollision: (tx: number, ty: number) => number,
  blockMask: number,
): boolean {
  const minTx = Math.floor(aabb.left / TILE_SIZE);
  const maxTx = Math.floor((aabb.right - 0.001) / TILE_SIZE);
  const minTy = Math.floor(aabb.top / TILE_SIZE);
  const maxTy = Math.floor((aabb.bottom - 0.001) / TILE_SIZE);

  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      if (getCollision(tx, ty) & blockMask) return true;
    }
  }
  return false;
}
