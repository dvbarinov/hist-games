import { describe, expect, it } from 'vitest';
import { createInitialGameState, findDetourTranslation, hasLineOfSight, moveUnitAwayFrom, moveUnitToward, terrainBlocksLOS, validateUnitPlacement } from '../../engine';
import type { GameState, TerrainPiece, Unit } from '../../engine/types';

function makeUnit(id: string, player: 0 | 1, x: number, y: number): Unit {
  return {
    id,
    player,
    type: 'Pike',
    upgrades: [],
    wavering: false,
    closeOrder: false,
    firstSalvoUsed: false,
    activatedThisPhase: false,
    rallyTestedThisPhase: false,
    wildChargeTestedThisPhase: false,
    cumulativeCasualties: 0,
    models: [{ id: `${id}-m1`, x, y, baseRadius: 1 }],
  } as Unit;
}

function state(units: Unit[], terrain: TerrainPiece[] = []): GameState {
  return { ...createInitialGameState(1), units, terrain };
}

describe('movement helpers / LOS', () => {
  it('moves unit away from enemy by given inches', () => {
    const base = state([makeUnit('a', 0, 10, 10), makeUnit('b', 1, 13, 10)]);
    const moved = moveUnitAwayFrom(base, 'a', 'b', 3);
    const ua = moved.units.find((u) => u.id === 'a')!;
    expect(ua.models[0].x).toBeCloseTo(7);
    expect(ua.models[0].y).toBeCloseTo(10);
  });

  it('moves unit toward enemy but does not overlap', () => {
    const base = state([makeUnit('a', 0, 10, 10), makeUnit('b', 1, 20, 10)]);
    const moved = moveUnitToward(base, 'a', 'b', 3);
    const ua = moved.units.find((u) => u.id === 'a')!;
    expect(ua.models[0].x).toBeCloseTo(13);
    expect(ua.models[0].y).toBeCloseTo(10);
  });

  it('obscuring terrain blocks LOS, open terrain does not', () => {
    const a = makeUnit('a', 0, 5, 10);
    const b = makeUnit('b', 1, 25, 10);
    const open = state([a, b], []);
    expect(hasLineOfSight(open, a, b)).toBe(true);

    const wall: TerrainPiece = {
      id: 't1',
      shape: { kind: 'rect', x: 14, y: 8, width: 2, height: 4 },
      categories: ['obscuring'],
    };
    const blocked = state([a, b], [wall]);
    expect(terrainBlocksLOS(blocked, { x: 5, y: 10 }, { x: 25, y: 10 })).toBe(true);
    expect(hasLineOfSight(blocked, a, b)).toBe(false);
  });

  it('allows enemy contact only for the designated contact unit', () => {
    const contact = makeUnit('a', 0, 10, 10);
    const enemy = makeUnit('b', 1, 12, 10); // edge gap 0
    const s = state([contact, enemy]);
    expect(validateUnitPlacement(s, 'a').ok).toBe(false);
    expect(validateUnitPlacement(s, 'a', { contactUnitId: 'b' }).ok).toBe(true);
  });

  it('follow-up moves into legal contact with target', () => {
    const a = makeUnit('a', 0, 10, 10);
    const b = makeUnit('b', 1, 13, 10);
    const s = state([a, b]);
    const moved = moveUnitToward(s, 'a', 'b', 3, { contactUnitId: 'b' });
    expect(moved.units[0].models[0].x).toBeCloseTo(11);
    expect(validateUnitPlacement(moved, 'a', { contactUnitId: 'b' }).ok).toBe(true);
  });

  it('impassable terrain blocks movement and placement', () => {
    const wall: TerrainPiece = {
      id: 'wall',
      shape: { kind: 'rect', x: 14, y: 0, width: 2, height: 36 },
      categories: ['impassable'],
    };
    const a = makeUnit('a', 0, 10, 10);
    const b = makeUnit('b', 1, 20, 10);
    const blocked = state([a, b], [wall]);
    const moved = moveUnitToward(blocked, 'a', 'b', 8, { contactUnitId: 'b' });
    expect(moved.units[0].models[0].x).toBeLessThan(14);

    const inside = state([makeUnit('c', 0, 15, 10)], [wall]);
    expect(validateUnitPlacement(inside, 'c').ok).toBe(false);
  });

  it('A* detour goes around a partial impassable obstacle', () => {
    const wall: TerrainPiece = {
      id: 'wall',
      shape: { kind: 'rect', x: 14, y: 9, width: 2, height: 2 },
      categories: ['impassable'],
    };
    const a = makeUnit('a', 0, 10, 10);
    const b = makeUnit('b', 1, 30, 10);
    const s = state([a, b], [wall]);

    const moved = findDetourTranslation(s, 'a', 14, 0, {});

    expect(moved.units[0].models[0].x).toBeGreaterThan(17);
    expect(validateUnitPlacement(moved, 'a').ok).toBe(true);
  });

  it('obscuring polygon blocks line of sight', () => {
    const a = makeUnit('a', 0, 5, 10);
    const b = makeUnit('b', 1, 25, 10);
    const wood: TerrainPiece = {
      id: 'wood',
      shape: {
        kind: 'poly',
        points: [
          { x: 14, y: 8 },
          { x: 16, y: 8 },
          { x: 16, y: 12 },
          { x: 14, y: 12 },
        ],
      },
      categories: ['obscuring'],
    };
    expect(hasLineOfSight(state([a, b], [wood]), a, b)).toBe(false);
  });
});
