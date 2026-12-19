import missionAJson from '../data/missions/missionA.json';
import { deploymentGroup } from './company';
import type { Player, Unit } from './types';

export type MissionAConfig = {
  id: 'A';
  name: string;
  table: { width: number; height: number; unit: string };
  zones: {
    attacker: 'north' | 'south';
    defender: 'north' | 'south';
    north: { kind: string; depth: number };
    south: { kind: string; depth: number };
    central: { kind: string; x: number; y: number; width: number; height: number };
    edge: { kind: string; depth: number };
    corner: { kind: string; length: number };
  };
  deploymentOrder: string[];
  ending: {
    checkAtTurnStart: boolean;
    unitThreshold: number;
    dieSides: number;
    finalIfRollGreaterThanUnits: boolean;
  };
  victory: {
    winnerHonour: number;
    drawHonour: number;
    score: string;
  };
};

export const missionA = missionAJson as MissionAConfig;

export function deploymentZone(player: Player): 'north' | 'south' {
  return player === 0 ? missionA.zones.attacker : missionA.zones.defender;
}

export function isInDeploymentZone(
  point: { x: number; y: number },
  player: Player,
): boolean {
  const { width, height } = missionA.table;
  const depth = missionA.zones[deploymentZone(player)].depth;
  const insideX = point.x >= 0 && point.x <= width;
  const insideY = point.y >= 0 && point.y <= height;
  if (!insideX || !insideY) return false;
  return deploymentZone(player) === 'north' ? point.y <= depth : point.y >= height - depth;
}

function deploymentRank(unit: Unit): number {
  const group = deploymentGroup({ type: unit.type, upgrades: unit.upgrades });
  if (group === 'foot') return 0;
  if (group === 'horse') return 1;
  return 2;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Авторасстановка по книге: Foot → Horse → Dragoons/Commanded Shot. */
export function autoDeployUnits(units: Unit[], player: Player): Unit[] {
  const { width, height } = missionA.table;
  const zone = deploymentZone(player);
  const depth = missionA.zones[zone].depth;
  const ordered = [...units].sort(
    (a, b) => deploymentRank(a) - deploymentRank(b) || a.id.localeCompare(b.id),
  );

  const deployed = ordered.map((unit) => {
    const rank = deploymentRank(unit);
    const sameRank = ordered.filter((candidate) => deploymentRank(candidate) === rank);
    const column = sameRank.findIndex((candidate) => candidate.id === unit.id);
    const columns = Math.min(5, Math.max(1, sameRank.length));
    const centerX = ((column % columns) + 1) * (width / (columns + 1));
    const rowY = zone === 'north' ? 3 + rank * 4 : height - 3 - rank * 4;
    const modelCount = unit.models.length;
    const modelCols = Math.max(1, Math.ceil(Math.sqrt(modelCount)));
    const modelRows = Math.max(1, Math.ceil(modelCount / modelCols));
    const spacing = unit.models[0].baseRadius * 2 + 0.35;
    const minY = zone === 'north' ? 0.3 : height - depth + 0.3;
    const maxY = zone === 'north' ? depth - 0.3 : height - 0.3;

    const models = unit.models.map((model, modelIndex) => {
      const col = modelIndex % modelCols;
      const row = Math.floor(modelIndex / modelCols);
      const rawX = centerX + (col - (modelCols - 1) / 2) * spacing;
      const rawY = rowY + (row - (modelRows - 1) / 2) * spacing;
      return {
        ...model,
        x: clamp(rawX, model.baseRadius + 0.3, width - model.baseRadius - 0.3),
        y: clamp(rawY, minY + model.baseRadius, maxY - model.baseRadius),
      };
    });

    return { ...unit, models };
  });

  // Позиции считаются в порядке развёртывания, но возвращаются в порядке списка,
  // чтобы индексы совпадали с индексами CompanyEntry в store.
  const byId = new Map(deployed.map((unit) => [unit.id, unit]));
  return units.map((unit) => byId.get(unit.id) ?? unit);
}

export function missionEndThreshold(): number {
  return missionA.ending.unitThreshold;
}
