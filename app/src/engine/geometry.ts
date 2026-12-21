import { missionA } from './missionA';
import type { GameState, Model, TerrainShape, Unit } from './types';

export type Point = { x: number; y: number };

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function edgeDistance(a: Model, b: Model): number {
  return distance(a, b) - a.baseRadius - b.baseRadius;
}

export function isOnTable(model: Model, width = missionA.table.width, height = missionA.table.height): boolean {
  return (
    model.x >= model.baseRadius &&
    model.y >= model.baseRadius &&
    model.x <= width - model.baseRadius &&
    model.y <= height - model.baseRadius
  );
}

export function clampToTable(model: Model, width = missionA.table.width, height = missionA.table.height): Model {
  return {
    ...model,
    x: Math.min(Math.max(model.x, model.baseRadius), width - model.baseRadius),
    y: Math.min(Math.max(model.y, model.baseRadius), height - model.baseRadius),
  };
}

export function cohesionCenter(unit: Unit): Model {
  return unit.models.find((model) => model.kind === 'gun') ?? unit.models[0];
}

export function isCohesive(models: Model[], centerId?: string): boolean {
  if (models.length <= 1) return true;
  const center = (centerId ? models.find((model) => model.id === centerId) : undefined) ?? models[0];
  if (!center) return true;
  return models.every((model) => model.id === center.id || edgeDistance(model, center) <= 3);
}

export type MoveValidation = {
  ok: boolean;
  errors: string[];
};

/** `contactUnitId` разрешает контакт (0") только с этим вражеским юнитом — через Attack/follow-up. */
export type PlacementOptions = { contactUnitId?: string | null };

export function validateUnitPlacement(
  state: GameState,
  unitId: string,
  options: PlacementOptions = {},
): MoveValidation {
  const unit = state.units.find((candidate) => candidate.id === unitId);
  if (!unit) return { ok: false, errors: ['Юнит не найден'] };

  const errors: string[] = [];
  for (const model of unit.models) {
    if (!isOnTable(model)) errors.push(`Модель ${model.id} вне стола`);
    if (state.terrain.some(
      (piece) =>
        piece.categories.includes('impassable') &&
        pointInTerrainShape(model, piece.shape, model.baseRadius),
    )) {
      errors.push(`Модель ${model.id} в непроходимой местности`);
    }
  }

  const center = cohesionCenter(unit);
  if (!isCohesive(unit.models, center.id)) {
    errors.push('Нарушено сцепление: все модели должны быть в 3" от центральной');
  }

  for (const model of unit.models) {
    for (const otherUnit of state.units) {
      if (otherUnit.id === unit.id) continue;
      for (const other of otherUnit.models) {
        const gap = edgeDistance(model, other);
        if (gap < 0) {
          errors.push('Модели перекрываются');
        } else if (otherUnit.player === unit.player) {
          if (gap < 1) errors.push('Слишком близко к союзнику (минимум 1")');
        } else if (options.contactUnitId !== otherUnit.id && gap < 3) {
          errors.push('Слишком близко к врагу (минимум 3", контакт только атакой)');
        }
      }
    }
  }

  return { ok: errors.length === 0, errors: [...new Set(errors)] };
}

export function applyModelMove(
  state: GameState,
  unitId: string,
  modelId: string,
  point: Point,
): GameState {
  return {
    ...state,
    units: state.units.map((unit) => {
      if (unit.id !== unitId) return unit;
      return {
        ...unit,
        models: unit.models.map((model) =>
          model.id === modelId ? { ...model, x: point.x, y: point.y } : model,
        ),
      };
    }),
  };
}

export function replaceUnitModels(state: GameState, unitId: string, models: Model[]): GameState {
  return {
    ...state,
    units: state.units.map((unit) => (unit.id === unitId ? { ...unit, models } : unit)),
  };
}

export function centroidOfModels(models: Model[]): Point {
  const n = Math.max(1, models.length);
  return {
    x: models.reduce((sum, m) => sum + m.x, 0) / n,
    y: models.reduce((sum, m) => sum + m.y, 0) / n,
  };
}

export function centroid(unit: Unit): Point {
  return centroidOfModels(unit.models);
}

function translateUnit(unit: Unit, dx: number, dy: number): Model[] {
  return unit.models.map((m) => clampToTable({ ...m, x: m.x + dx, y: m.y + dy }));
}

const MOVE_ANGLES = [0, 15, -15, 30, -30, 45, -45, 60, -60];
const DETOUR_STEP = 0.5;
const DETOUR_DIRS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
] as const;

type DetourNode = { x: number; y: number; g: number; f: number };

function detourKey(p: Point): string {
  return `${Math.round(p.x / DETOUR_STEP)}:${Math.round(p.y / DETOUR_STEP)}`;
}

function detourPlacement(
  state: GameState,
  movingUnitId: string,
  start: Point,
  center: Point,
  options: PlacementOptions,
): GameState | null {
  const moving = state.units.find((u) => u.id === movingUnitId);
  if (!moving) return null;
  const dx = center.x - start.x;
  const dy = center.y - start.y;
  const models = moving.models.map((m) => clampToTable({ ...m, x: m.x + dx, y: m.y + dy }));
  const candidate = replaceUnitModels(state, movingUnitId, models);
  return validateUnitPlacement(candidate, movingUnitId, options).ok ? candidate : null;
}

/**
 * Простой A* по сетке 0.5": ведёт центроид юнита в обход непроходимой местности,
 * укладываясь в доступное расстояние. Используется как fallback, когда прямой
 * сдвиг с разворотами заблокирован.
 */
export function findDetourTranslation(
  state: GameState,
  movingUnitId: string,
  dx: number,
  dy: number,
  options: PlacementOptions,
): GameState {
  const moving = state.units.find((u) => u.id === movingUnitId);
  if (!moving || moving.models.length === 0) return state;
  const start = centroid(moving);
  const goal = {
    x: Math.min(Math.max(start.x + dx, 1), missionA.table.width - 1),
    y: Math.min(Math.max(start.y + dy, 1), missionA.table.height - 1),
  };
  const budget = Math.hypot(dx, dy) + 1e-6;
  const open: DetourNode[] = [{ ...start, g: 0, f: distance(start, goal) }];
  const bestG = new Map<string, number>([[detourKey(start), 0]]);
  const visited = new Set<string>();
  let best = start;

  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift()!;
    const key = detourKey(current);
    if (visited.has(key)) continue;
    visited.add(key);

    if (distance(current, goal) < distance(best, goal)) best = current;
    if (distance(current, goal) <= DETOUR_STEP) break;

    for (const [ux, uy] of DETOUR_DIRS) {
      const next = {
        x: current.x + ux * DETOUR_STEP,
        y: current.y + uy * DETOUR_STEP,
      };
      if (next.x < 1 || next.y < 1 || next.x > missionA.table.width - 1 || next.y > missionA.table.height - 1) continue;
      const g = current.g + Math.hypot(ux, uy) * DETOUR_STEP;
      if (g > budget) continue;
      const nextKey = detourKey(next);
      if (g >= (bestG.get(nextKey) ?? Infinity)) continue;
      if (pathBlockedByImpassable(state, current, next)) continue;
      if (!detourPlacement(state, movingUnitId, start, next, options)) continue;
      bestG.set(nextKey, g);
      open.push({ ...next, g, f: g + distance(next, goal) });
    }
  }

  if (distance(best, goal) >= distance(start, goal) - 0.25) return state;
  return detourPlacement(state, movingUnitId, start, best, options) ?? state;
}

/** Пробует смещение и небольшие развороты, пока не найдёт валидную позицию. */
function findValidTranslation(
  state: GameState,
  movingUnitId: string,
  dx: number,
  dy: number,
  options: PlacementOptions,
): GameState {
  const moving = state.units.find((u) => u.id === movingUnitId);
  if (!moving || moving.models.length === 0) return state;
  const start = centroid(moving);
  for (const angle of MOVE_ANGLES) {
    const rad = (angle * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rx = dx * cos - dy * sin;
    const ry = dx * sin + dy * cos;
    const candidate = replaceUnitModels(state, movingUnitId, translateUnit(moving, rx, ry));
    if (pathBlockedByImpassable(state, start, centroidOfModels(candidate.units.find((u) => u.id === movingUnitId)!.models))) {
      continue;
    }
    if (validateUnitPlacement(candidate, movingUnitId, options).ok) return candidate;
  }
  return findDetourTranslation(state, movingUnitId, dx, dy, options);
}

export function moveUnitAwayFrom(
  state: GameState,
  movingUnitId: string,
  fromUnitId: string,
  inches: number,
  options: PlacementOptions = {},
): GameState {
  const moving = state.units.find((u) => u.id === movingUnitId);
  const from = state.units.find((u) => u.id === fromUnitId);
  if (!moving || !from || moving.models.length === 0 || from.models.length === 0) return state;
  const mc = centroid(moving);
  const fc = centroid(from);
  let dx = mc.x - fc.x;
  let dy = mc.y - fc.y;
  const len = Math.hypot(dx, dy) || 1;
  dx = (dx / len) * inches;
  dy = (dy / len) * inches;
  return findValidTranslation(state, movingUnitId, dx, dy, options);
}

export function moveUnitToward(
  state: GameState,
  movingUnitId: string,
  toUnitId: string,
  inches: number,
  options: PlacementOptions = {},
): GameState {
  const moving = state.units.find((u) => u.id === movingUnitId);
  const to = state.units.find((u) => u.id === toUnitId);
  if (!moving || !to || moving.models.length === 0 || to.models.length === 0) return state;
  const mc = centroid(moving);
  const tc = centroid(to);
  let dx = tc.x - mc.x;
  let dy = tc.y - mc.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return state;
  // stop at base contact (edge gap 0) rather than overlapping
  const travel = Math.max(0, Math.min(inches, len - 2));
  if (travel === 0) return state;
  dx = (dx / len) * travel;
  dy = (dy / len) * travel;
  return findValidTranslation(state, movingUnitId, dx, dy, options);
}


export function segmentIntersectsCircle(a: Point, b: Point, c: Point, r: number): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return distance(a, c) <= r;
  const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / len2));
  const px = a.x + t * dx;
  const py = a.y + t * dy;
  return Math.hypot(px - c.x, py - c.y) <= r;
}

export function segmentIntersectsRect(a: Point, b: Point, rect: { x: number; y: number; width: number; height: number }): boolean {
  // Liang-Barsky
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const checks: Array<[number, number]> = [[-dx, a.x - rect.x], [dx, rect.x + rect.width - a.x], [-dy, a.y - rect.y], [dy, rect.y + rect.height - a.y]];
  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
      else { if (t < t0) return false; if (t < t1) t1 = t; }
    }
  }
  return t0 <= t1;
}

export function pointInPolygon(point: Point, points: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i];
    const b = points[j];
    const intersects =
      (a.y > point.y) !== (b.y > point.y) &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x;
    if (intersects) inside = !inside;
  }
  return inside;
}

function orientation(a: Point, b: Point, c: Point): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

export function segmentIntersectsPolygon(a: Point, b: Point, points: Point[]): boolean {
  if (points.length < 3) return false;
  if (pointInPolygon(a, points) || pointInPolygon(b, points)) return true;
  for (let i = 0; i < points.length; i += 1) {
    const c = points[i];
    const d = points[(i + 1) % points.length];
    if (segmentsIntersect(a, b, c, d)) return true;
  }
  return false;
}

export function pointInTerrainShape(point: Point, shape: TerrainShape, padding = 0): boolean {
  if (shape.kind === 'circle') {
    return distance(point, { x: shape.x, y: shape.y }) <= shape.radius + padding;
  }
  if (shape.kind === 'rect') {
    return (
      point.x >= shape.x - padding &&
      point.x <= shape.x + shape.width + padding &&
      point.y >= shape.y - padding &&
      point.y <= shape.y + shape.height + padding
    );
  }
  return pointInPolygon(point, shape.points);
}

export function pathBlockedByImpassable(state: GameState, a: Point, b: Point): boolean {
  for (const piece of state.terrain) {
    if (!piece.categories.includes('impassable')) continue;
    const shape = piece.shape;
    if (shape.kind === 'circle' && segmentIntersectsCircle(a, b, { x: shape.x, y: shape.y }, shape.radius)) return true;
    if (shape.kind === 'rect' && segmentIntersectsRect(a, b, shape)) return true;
    if (shape.kind === 'poly' && segmentIntersectsPolygon(a, b, shape.points)) return true;
  }
  return false;
}

export function terrainBlocksLOS(state: GameState, a: Point, b: Point): boolean {
  for (const piece of state.terrain) {
    if (!piece.categories.includes('obscuring') && !piece.categories.includes('impassable')) continue;
    const shape = piece.shape;
    if (shape.kind === 'circle') {
      if (segmentIntersectsCircle(a, b, { x: shape.x, y: shape.y }, shape.radius)) return true;
    } else if (shape.kind === 'rect') {
      if (segmentIntersectsRect(a, b, shape)) return true;
    } else if (shape.kind === 'poly') {
      if (segmentIntersectsPolygon(a, b, shape.points)) return true;
    }
  }
  return false;
}

export function hasLineOfSight(state: GameState, shooter: Unit, target: Unit): boolean {
  // any shooter model to any target model with no blocking terrain
  for (const sm of shooter.models) {
    for (const tm of target.models) {
      if (!terrainBlocksLOS(state, sm, tm)) return true;
    }
  }
  return shooter.models.length === 0 || target.models.length === 0 ? false : false;
}
