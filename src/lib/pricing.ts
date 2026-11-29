import type { Position, TournamentStage } from "../types/fantasy";

/**
 * Presupuesto base por fase segun reglas UEFA EURO Fantasy:
 * 100.0M en fase de grupos y 105.0M desde eliminatorias.
 */
export const BUDGET_BY_STAGE: Record<TournamentStage, number> = {
  grupos: 100.0,
  cuartos: 105.0,
  semis: 105.0,
  final: 105.0,
};

export type PricingTier = 1 | 2 | 3 | 4;

const BASE_PRICE_BY_POSITION_TIER: Record<Position, Record<PricingTier, number>> = {
  POR: { 1: 6.0, 2: 5.5, 3: 5.0, 4: 4.0 },
  DEF: { 1: 6.5, 2: 5.5, 3: 5.0, 4: 4.5 },
  MED: { 1: 9.0, 2: 7.5, 3: 6.5, 4: 5.0 },
  DEL: { 1: 11.5, 2: 9.5, 3: 7.5, 4: 6.0 },
};

const PRICE_OVERRIDES: Record<string, number> = {
  "lionel-messi": 12.0,
  "vinicius-jr": 11.5,
  "lautaro-martinez": 10.5,
  "luis-diaz": 10.0,
  "james-rodriguez": 9.0,
  "federico-valverde": 9.0,
  "darwin-nunez": 9.5,
  "julian-alvarez": 9.5,
  "rodrygo-goes": 9.5,
  "christian-pulisic": 8.5,
  "alexis-mac-allister": 8.5,
  "angel-di-maria": 8.5,
  "enzo-fernandez": 8.0,
  "raphinha": 9.0,
  "manuel-ugarte": 7.0,
};

/**
 * Modulo desacoplado de precios provisorios.
 * Permite conectar mas adelante el modelo de pricing de PitchQuant sin tocar reglas ni UI.
 */
export function getPlayerPrice(
  playerId: string,
  position: Position,
  tier: PricingTier,
): number {
  if (playerId in PRICE_OVERRIDES) {
    return PRICE_OVERRIDES[playerId];
  }
  return BASE_PRICE_BY_POSITION_TIER[position][tier];
}
