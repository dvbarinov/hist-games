import { missionA } from './missionA';
import type { GameState, Model, Unit } from './types';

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

export function validateUnitPlacement(state: GameState, unitId: string): MoveValidation {
  const unit = state.units.find((candidate) => candidate.id === unitId);
  if (!unit) return { ok: false, errors: ['Юнит не найден'] };

  const errors: string[] = [];
  for (const model of unit.models) {
    if (!isOnTable(model)) errors.push(`Модель ${model.id} вне стола`);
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
        if (otherUnit.player === unit.player) {
          if (gap < 1) errors.push('Слишком близко к союзнику (минимум 1")');
        } else if (gap < 3) {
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
