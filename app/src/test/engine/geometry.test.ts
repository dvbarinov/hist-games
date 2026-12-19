import { describe, expect, it } from 'vitest';
import {
  applyModelMove,
  createInitialGameState,
  edgeDistance,
  isCohesive,
  validateUnitPlacement,
} from '../../engine';
import type { GameState, Unit } from '../../engine/types';

function makeUnit(overrides: Partial<Unit> & Pick<Unit, 'id' | 'player' | 'models'>): Unit {
  return {
    type: 'Pike',
    upgrades: [],
    wavering: false,
    closeOrder: false,
    firstSalvoUsed: false,
    activatedThisPhase: false,
    rallyTestedThisPhase: false,
    wildChargeTestedThisPhase: false,
    cumulativeCasualties: 0,
    ...overrides,
  } as Unit;
}

function stateWithUnits(units: Unit[]): GameState {
  return { ...createInitialGameState(1), units };
}

describe('geometry / movement', () => {
  it('считает дистанцию edge-to-edge с учётом баз', () => {
    const a = { id: 'a', x: 0, y: 0, baseRadius: 1 };
    const b = { id: 'b', x: 5, y: 0, baseRadius: 1 };
    expect(edgeDistance(a, b)).toBeCloseTo(3, 5);
  });

  it('проверяет сцепление в 3" от центральной модели', () => {
    const center = { id: 'c', x: 10, y: 10, baseRadius: 1 };
    const near = { id: 'n', x: 14, y: 10, baseRadius: 1 }; // edge distance 2
    const far = { id: 'f', x: 15, y: 10, baseRadius: 1 }; // edge distance 3
    const tooFar = { id: 'x', x: 15.2, y: 10, baseRadius: 1 };

    expect(isCohesive([center, near, far], center.id)).toBe(true);
    expect(isCohesive([center, near, tooFar], center.id)).toBe(false);
  });

  it('для пушки центром сцепления считается сама пушка', () => {
    const gun = makeUnit({
      id: 'gun',
      player: 0,
      type: 'RegimentalGun',
      models: [
        { id: 'g', x: 10, y: 10, baseRadius: 1.57, kind: 'gun' },
        { id: 'c1', x: 14, y: 10, baseRadius: 1.57, kind: 'crew' }, // 0.86" от пушки
        { id: 'c2', x: 10, y: 14, baseRadius: 1.57, kind: 'crew' },
      ],
    });
    expect(validateUnitPlacement(stateWithUnits([gun]), 'gun').ok).toBe(true);

    const broken = makeUnit({
      ...gun,
      models: [
        { id: 'g', x: 10, y: 10, baseRadius: 1.57, kind: 'gun' },
        { id: 'c1', x: 20, y: 10, baseRadius: 1.57, kind: 'crew' },
      ],
    });
    const result = validateUnitPlacement(stateWithUnits([broken]), 'gun');
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('сцепление'))).toBe(true);
  });

  it('запрещает подходить к врагу ближе 3"', () => {
    const enemy = makeUnit({
      id: 'e',
      player: 1,
      models: [{ id: 'e1', x: 20, y: 10, baseRadius: 1 }],
    });
    const friend = makeUnit({
      id: 'f',
      player: 0,
      models: [{ id: 'f1', x: 15.9, y: 10, baseRadius: 1 }], // edge gap 1.9"
    });
    const result = validateUnitPlacement(stateWithUnits([enemy, friend]), 'f');
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('врагу'))).toBe(true);
  });

  it('запрещает подходить к союзному юниту ближе 1"', () => {
    const a = makeUnit({
      id: 'a',
      player: 0,
      models: [{ id: 'a1', x: 10, y: 10, baseRadius: 1 }],
    });
    const b = makeUnit({
      id: 'b',
      player: 0,
      models: [{ id: 'b1', x: 12.5, y: 10, baseRadius: 1 }], // edge gap 0.5"
    });
    const result = validateUnitPlacement(stateWithUnits([a, b]), 'b');
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('союзнику'))).toBe(true);
  });

  it('разрешает валидное перемещение модели', () => {
    const unit = makeUnit({
      id: 'u',
      player: 0,
      models: [
        { id: 'm1', x: 10, y: 10, baseRadius: 1 },
        { id: 'm2', x: 12, y: 10, baseRadius: 1 },
      ],
    });
    const moved = applyModelMove(stateWithUnits([unit]), 'u', 'm1', { x: 11, y: 10 });
    expect(moved.units[0].models.find((m) => m.id === 'm1')?.x).toBe(11);
    expect(validateUnitPlacement(moved, 'u').ok).toBe(true);
  });
});
