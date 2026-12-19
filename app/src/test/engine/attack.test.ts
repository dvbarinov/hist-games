import { describe, expect, it } from 'vitest';
import { Rng, createInitialGameState, resolveAttack } from '../../engine';
import type { GameState, Unit } from '../../engine/types';

function makeUnit(overrides: Partial<Unit> & Pick<Unit, 'id' | 'player' | 'type'>): Unit {
  const defaults: Record<string, number> = { Pike: 12, Shot: 12, CommandedShot: 6, Dragoons: 6, Gallopers: 6, ForlornHope: 6 };
  const count = overrides.models?.length ?? (defaults[overrides.type] ?? 6);
  return {
    upgrades: [],
    wavering: false,
    closeOrder: false,
    firstSalvoUsed: false,
    activatedThisPhase: false,
    rallyTestedThisPhase: false,
    wildChargeTestedThisPhase: false,
    cumulativeCasualties: 0,
    models: Array.from({ length: count }, (_, i) => ({ id: `${overrides.id}-m${i}`, x: 10, y: 10, baseRadius: 1 })),
    ...overrides,
  } as Unit;
}

function state(units: Unit[]): GameState {
  return { ...createInitialGameState(1), units };
}

describe('attack', () => {
  it('resolves melee and applies casualties to both sides', () => {
    const attacker = makeUnit({ id: 'a', player: 0, type: 'Gallopers' });
    const defender = makeUnit({ id: 'd', player: 1, type: 'Pike' });
    let found: ReturnType<typeof resolveAttack> | null = null;
    for (let seed = 1; seed < 100; seed++) {
      const r = resolveAttack(state([attacker, defender]), 'a', 'd', new Rng(seed));
      if (r.result.attackHits > 0 || r.result.defenceHits > 0) { found = r; break; }
    }
    expect(found).not.toBeNull();
    expect(found!.result.attackHits + found!.result.defenceHits).toBeGreaterThan(0);
  });

  it('attacker wins only when inflicting more casualties; ties go to defender', () => {
    const attacker = makeUnit({ id: 'a', player: 0, type: 'ForlornHope' });
    const defender = makeUnit({ id: 'd', player: 1, type: 'ForlornHope' });
    let sawTieOrDefenderWin = false;
    let sawAttackerWin = false;
    for (let seed = 1; seed < 200; seed++) {
      const r = resolveAttack(state([attacker, defender]), 'a', 'd', new Rng(seed));
      if (r.result.defenderCasualties <= r.result.attackerCasualties) {
        expect(r.result.attackerWon).toBe(false);
        sawTieOrDefenderWin = true;
      } else {
        expect(r.result.attackerWon).toBe(true);
        sawAttackerWin = true;
      }
      if (sawTieOrDefenderWin && sawAttackerWin) break;
    }
    expect(sawTieOrDefenderWin).toBe(true);
  });

  it('rough terrain makes combat use stamina 2 (both sides)', () => {
    const attacker = makeUnit({ id: 'a', player: 0, type: 'Gallopers' }); // stamina 3
    const defender = makeUnit({ id: 'd', player: 1, type: 'Gallopers' });
    // With same dice, rough terrain (stamina 2) should produce >= casualties than open (stamina 3) when hits land
    for (let seed = 1; seed < 200; seed++) {
      const open = resolveAttack(state([attacker, defender]), 'a', 'd', new Rng(seed), { terrain: 'open' });
      const rough = resolveAttack(state([attacker, defender]), 'a', 'd', new Rng(seed), { terrain: 'rough' });
      if (open.result.attackHits >= 2 || open.result.defenceHits >= 2) {
        expect(rough.result.attackerCasualties + rough.result.defenderCasualties)
          .toBeGreaterThanOrEqual(open.result.attackerCasualties + open.result.defenderCasualties);
        return;
      }
    }
    throw new Error('no suitable seed found');
  });
});
