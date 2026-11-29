import {
  FORMATIONS,
  FORMATION_KEYS,
  FREE_TRANSFERS_BY_MATCHDAY,
  MAX_PER_TEAM_BY_STAGE,
  PLAYER_MAP,
  PLAYERS,
  SQUAD_POSITION_LIMITS,
  SQUAD_SIZE,
} from "../data/copa-america";
import { BUDGET_BY_STAGE } from "./pricing";
import type {
  ChipType,
  FormationKey,
  LeagueState,
  ManagerTeam,
  MatchFixture,
  Player,
  PlayerMatchStats,
  Position,
  TournamentStage,
} from "../types/fantasy";

export interface AddValidationResult {
  ok: boolean;
  reason?: string;
}

export interface PointBreakdownItem {
  label: string;
  points: number;
}

export interface SquadMetrics {
  totalCost: number;
  budgetLimit: number;
  remainingBudget: number;
  liveMatchdayPoints: number;
  countByPosition: Record<Position, number>;
  countByTeam: Record<string, number>;
  squadIdSet: Set<string>;
}

const roundMoney = (value: number): number => Math.round(value * 10) / 10;

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim();
}

export function getActiveTeamCodes(fixtures: MatchFixture[]): Set<string> {
  const codes = new Set<string>();
  for (const f of fixtures) {
    codes.add(f.homeTeam);
    codes.add(f.awayTeam);
  }
  return codes;
}

export function isPlayerEliminated(
  player: Player,
  fixtures: MatchFixture[],
): boolean {
  if (fixtures.length === 0) return false;
  return !getActiveTeamCodes(fixtures).has(player.teamCode);
}

export function getStageForMatchday(matchday: number): TournamentStage {
  if (matchday <= 3) return "grupos";
  if (matchday === 4) return "cuartos";
  if (matchday === 5) return "semis";
  return "final";
}

export function buildLivePlayerStatsMap(
  fixtures: MatchFixture[],
): Record<string, PlayerMatchStats> {
  const map: Record<string, PlayerMatchStats> = {};
  for (const fixture of fixtures) {
    for (const [playerId, stats] of Object.entries(fixture.playerStats)) {
      map[playerId] = stats;
    }
  }
  return map;
}

export function getTeamFixtureMap(
  fixtures: MatchFixture[],
): Map<string, MatchFixture> {
  const map = new Map<string, MatchFixture>();
  for (const fixture of fixtures) {
    map.set(fixture.homeTeam, fixture);
    map.set(fixture.awayTeam, fixture);
  }
  return map;
}

export function hasMatchdayStarted(fixtures: MatchFixture[]): boolean {
  return fixtures.some(
    (f) =>
      f.status === "en_vivo" ||
      f.status === "finalizado" ||
      f.status === "suspendido",
  );
}

export function calculatePlayerMatchPoints(
  stats: PlayerMatchStats | undefined,
  position: Position,
  options?: { allowOutsideBoxBonus?: boolean },
): { total: number; breakdown: PointBreakdownItem[] } {
  if (!stats) {
    return { total: 0, breakdown: [] };
  }

  const breakdown: PointBreakdownItem[] = [];
  const allowOutsideBox = options?.allowOutsideBoxBonus ?? true;

  // Minutos jugados
  if (stats.minutes >= 60) {
    breakdown.push({ label: "60+ minutos jugados", points: 2 });
  } else if (stats.minutes > 0) {
    breakdown.push({ label: "1-59 minutos jugados", points: 1 });
  }

  // Goles segun posicion
  if (stats.goals > 0) {
    const perGoal = position === "POR" || position === "DEF" ? 6 : position === "MED" ? 5 : 4;
    breakdown.push({
      label: `${stats.goals} gol${stats.goals > 1 ? "es" : ""} (${position})`,
      points: stats.goals * perGoal,
    });
  }

  // Extra gol fuera del area
  if (allowOutsideBox && stats.goalsOutsideBox > 0) {
    breakdown.push({
      label: `Gol desde fuera del área (x${stats.goalsOutsideBox})`,
      points: stats.goalsOutsideBox,
    });
  }

  // Asistencias
  if (stats.assists > 0) {
    breakdown.push({
      label: `${stats.assists} asistencia${stats.assists > 1 ? "s" : ""}`,
      points: stats.assists * 3,
    });
  }

  // Porteria a cero (POR/DEF con 60+ min y 0 goles recibidos, incluyendo post-roja)
  const totalConceded = stats.goalsConceded + stats.goalsConcededAfterRed;
  if (
    (position === "POR" || position === "DEF") &&
    stats.minutes >= 60 &&
    stats.cleanSheet &&
    totalConceded === 0
  ) {
    breakdown.push({ label: "Portería a cero", points: 4 });
  }

  // Atajadas (+1 cada 3; aplica tambien si un jugador de campo termina en el arco)
  if (stats.saves >= 3) {
    const savePts = Math.floor(stats.saves / 3);
    breakdown.push({ label: `${stats.saves} atajadas`, points: savePts });
  }

  // Penales
  if (stats.penaltiesSaved > 0) {
    breakdown.push({
      label: `Penal atajado (x${stats.penaltiesSaved})`,
      points: stats.penaltiesSaved * 5,
    });
  }
  if (stats.penaltiesWon > 0) {
    breakdown.push({
      label: `Penal ganado (x${stats.penaltiesWon})`,
      points: stats.penaltiesWon * 2,
    });
  }
  if (stats.penaltiesConceded > 0) {
    breakdown.push({
      label: `Penal cometido (x${stats.penaltiesConceded})`,
      points: -stats.penaltiesConceded,
    });
  }
  if (stats.penaltiesMissed > 0) {
    breakdown.push({
      label: `Penal errado (x${stats.penaltiesMissed})`,
      points: stats.penaltiesMissed * -2,
    });
  }

  // Recuperaciones de balon (+1 cada 3, todas las posiciones)
  if (stats.ballRecoveries >= 3) {
    const recPts = Math.floor(stats.ballRecoveries / 3);
    breakdown.push({
      label: `${stats.ballRecoveries} recuperaciones`,
      points: recPts,
    });
  }

  // Goles recibidos (POR/DEF: -1 cada 2, incluye recibidos tras tarjeta roja)
  if ((position === "POR" || position === "DEF") && totalConceded >= 2) {
    const concededPts = -Math.floor(totalConceded / 2);
    breakdown.push({
      label: `${totalConceded} goles recibidos`,
      points: concededPts,
    });
  }

  // Gol en contra
  if (stats.ownGoals > 0) {
    breakdown.push({
      label: `Gol en contra (x${stats.ownGoals})`,
      points: stats.ownGoals * -2,
    });
  }

  // Tarjetas (doble amarilla -> roja equivale a -3 totales, sin acumular amarillas)
  if (stats.redCard > 0) {
    const label =
      stats.yellowCards >= 2 ? "Tarjeta roja (doble amarilla)" : "Tarjeta roja";
    breakdown.push({ label, points: -3 * stats.redCard });
  } else if (stats.yellowCards > 0) {
    breakdown.push({
      label: `Tarjeta amarilla (x${stats.yellowCards})`,
      points: -stats.yellowCards,
    });
  }

  // Jugador del partido
  if (stats.isMotm) {
    breakdown.push({ label: "Jugador del Partido (MOTM)", points: 3 });
  }

  const total = breakdown.reduce((acc, item) => acc + item.points, 0);
  return { total, breakdown };
}

export function calculateSquadMetrics(
  starterIds: string[],
  benchIds: string[],
  captainId: string | null,
  liveStatsMap: Record<string, PlayerMatchStats>,
  stage: TournamentStage,
  activeChip: ChipType | null,
  allowOutsideBoxBonus = true,
): SquadMetrics {
  const countByPosition: Record<Position, number> = {
    POR: 0,
    DEF: 0,
    MED: 0,
    DEL: 0,
  };
  const countByTeam: Record<string, number> = {};
  const squadIdSet = new Set<string>();

  let totalCost = 0;
  let liveMatchdayPoints = 0;

  for (const id of starterIds) {
    const player = PLAYER_MAP.get(id);
    if (!player) continue;
    squadIdSet.add(id);
    totalCost += player.price;
    countByPosition[player.position] += 1;
    countByTeam[player.teamCode] = (countByTeam[player.teamCode] ?? 0) + 1;

    const pts = calculatePlayerMatchPoints(liveStatsMap[id], player.position, {
      allowOutsideBoxBonus,
    }).total;
    const multiplier = id === captainId ? 2 : 1;
    liveMatchdayPoints += pts * multiplier;
  }

  for (const id of benchIds) {
    const player = PLAYER_MAP.get(id);
    if (!player) continue;
    squadIdSet.add(id);
    totalCost += player.price;
    countByPosition[player.position] += 1;
    countByTeam[player.teamCode] = (countByTeam[player.teamCode] ?? 0) + 1;
  }

  const roundedCost = roundMoney(totalCost);
  const budgetLimit =
    activeChip === "limitless" ? 999 : BUDGET_BY_STAGE[stage];

  return {
    totalCost: roundedCost,
    budgetLimit,
    remainingBudget: roundMoney(budgetLimit - roundedCost),
    liveMatchdayPoints,
    countByPosition,
    countByTeam,
    squadIdSet,
  };
}

export function canAddPlayerToSquad(
  metrics: SquadMetrics,
  player: Player,
  stage: TournamentStage,
  activeChip: ChipType | null,
): AddValidationResult {
  if (metrics.squadIdSet.has(player.id)) {
    return { ok: false, reason: "Ya está en tu plantel" };
  }

  if (metrics.squadIdSet.size >= SQUAD_SIZE) {
    return { ok: false, reason: `Plantel completo (${SQUAD_SIZE}/${SQUAD_SIZE})` };
  }

  const posLimit = SQUAD_POSITION_LIMITS[player.position];
  if (metrics.countByPosition[player.position] >= posLimit) {
    return {
      ok: false,
      reason: `Cupo lleno de ${player.position} (${posLimit}/${posLimit})`,
    };
  }

  const maxPerTeam = MAX_PER_TEAM_BY_STAGE[stage];
  const currentTeamCount = metrics.countByTeam[player.teamCode] ?? 0;
  if (currentTeamCount >= maxPerTeam) {
    return {
      ok: false,
      reason: `Máximo ${maxPerTeam} jugadores de ${player.teamCode} en esta fase`,
    };
  }

  if (activeChip !== "limitless" && player.price > metrics.remainingBudget + 1e-6) {
    return {
      ok: false,
      reason: `Faltan ${(player.price - metrics.remainingBudget).toFixed(1)}M de presupuesto`,
    };
  }

  return { ok: true };
}

export function inferValidFormation(starterIds: string[]): FormationKey | null {
  if (starterIds.length !== 11) return null;
  const counts: Record<Position, number> = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
  for (const id of starterIds) {
    const p = PLAYER_MAP.get(id);
    if (!p) return null;
    counts[p.position] += 1;
  }
  for (const key of FORMATION_KEYS) {
    const f = FORMATIONS[key];
    if (
      f.POR === counts.POR &&
      f.DEF === counts.DEF &&
      f.MED === counts.MED &&
      f.DEL === counts.DEL
    ) {
      return key;
    }
  }
  return null;
}

export function arrangeSquadIntoFormation(
  allIds: string[],
  formation: FormationKey,
): { starterIds: string[]; benchIds: string[] } {
  const limits = FORMATIONS[formation];
  const players = allIds
    .map((id) => PLAYER_MAP.get(id))
    .filter((p): p is Player => Boolean(p));

  const starterIds: string[] = [];
  const benchIds: string[] = [];
  const picked: Record<Position, number> = { POR: 0, DEF: 0, MED: 0, DEL: 0 };

  // Ordenar por forma descendente para priorizar titulares habituales
  const prioritized = players.toSorted(
    (a, b) => b.form - a.form || b.price - a.price,
  );

  for (const p of prioritized) {
    if (picked[p.position] < limits[p.position]) {
      picked[p.position] += 1;
      starterIds.push(p.id);
    } else {
      benchIds.push(p.id);
    }
  }

  // Asegurar que el portero suplente quede primero en el banco
  const orderedBench = benchIds.toSorted((aId, bId) => {
    const aPos = PLAYER_MAP.get(aId)?.position;
    const bPos = PLAYER_MAP.get(bId)?.position;
    if (aPos === "POR" && bPos !== "POR") return -1;
    if (aPos !== "POR" && bPos === "POR") return 1;
    return 0;
  });

  return { starterIds, benchIds: orderedBench };
}

export function evaluateSwapEligibility(
  manager: ManagerTeam,
  starterId: string,
  benchId: string,
  fixtures: MatchFixture[],
): { ok: boolean; nextFormation?: FormationKey; isMidMatchday: boolean; reason?: string } {
  const starterIdx = manager.starterIds.indexOf(starterId);
  const benchIdx = manager.benchIds.indexOf(benchId);
  if (starterIdx === -1 || benchIdx === -1) {
    return { ok: false, isMidMatchday: false, reason: "Jugador no encontrado en la línea" };
  }

  const nextStarters = [...manager.starterIds];
  nextStarters[starterIdx] = benchId;
  const nextFormation = inferValidFormation(nextStarters);
  if (!nextFormation) {
    return {
      ok: false,
      isMidMatchday: false,
      reason: "Ese cambio rompe la formación mínima (1 POR, 3 DEF, 2 MED, 1 DEL)",
    };
  }

  const roundStarted = hasMatchdayStarted(fixtures);
  if (!roundStarted) {
    return { ok: true, nextFormation, isMidMatchday: false };
  }

  // Regla EURO Fantasy intra-jornada
  const starterPlayer = PLAYER_MAP.get(starterId);
  const benchPlayer = PLAYER_MAP.get(benchId);
  if (!starterPlayer || !benchPlayer) {
    return { ok: false, isMidMatchday: true, reason: "Jugador inválido" };
  }

  const teamFixtureMap = getTeamFixtureMap(fixtures);
  const starterFixture = teamFixtureMap.get(starterPlayer.teamCode);
  const benchFixture = teamFixtureMap.get(benchPlayer.teamCode);

  if (!benchFixture) {
    return {
      ok: false,
      isMidMatchday: true,
      reason: `${benchPlayer.shortName} pertenece a una selección eliminada`,
    };
  }

  if (benchFixture.status !== "proximo") {
    return {
      ok: false,
      isMidMatchday: true,
      reason: `${benchPlayer.shortName} ya comenzó o finalizó su partido`,
    };
  }

  if (
    starterFixture &&
    (starterFixture.status === "en_vivo" || starterFixture.status === "suspendido")
  ) {
    return {
      ok: false,
      isMidMatchday: true,
      reason: `Espera a que termine el partido de ${starterPlayer.shortName}`,
    };
  }

  const starterStats = starterFixture?.playerStats[starterId];
  if (starterStats && starterStats.redCard > 0) {
    return {
      ok: false,
      isMidMatchday: true,
      reason: `No puedes sacar a ${starterPlayer.shortName} porque recibió tarjeta roja`,
    };
  }

  return { ok: true, nextFormation, isMidMatchday: true };
}

export function swapStarterWithBench(
  manager: ManagerTeam,
  starterId: string,
  benchId: string,
  fixtures: MatchFixture[],
): { ok: boolean; manager: ManagerTeam; reason?: string } {
  const check = evaluateSwapEligibility(manager, starterId, benchId, fixtures);
  if (!check.ok || !check.nextFormation) {
    return { ok: false, manager, reason: check.reason };
  }

  const starterIdx = manager.starterIds.indexOf(starterId);
  const benchIdx = manager.benchIds.indexOf(benchId);
  const nextStarters = [...manager.starterIds];
  const nextBench = [...manager.benchIds];
  nextStarters[starterIdx] = benchId;
  nextBench[benchIdx] = starterId;

  const captainMoved = manager.captainId === starterId;
  const nextCaptainId = captainMoved ? benchId : manager.captainId;
  let nextViceCaptainId =
    manager.viceCaptainId === starterId ? null : manager.viceCaptainId ?? null;
  if (nextViceCaptainId && nextViceCaptainId === nextCaptainId) {
    nextViceCaptainId = null;
  }

  return {
    ok: true,
    manager: {
      ...manager,
      formation: check.nextFormation,
      starterIds: nextStarters,
      benchIds: nextBench,
      captainId: nextCaptainId,
      viceCaptainId: nextViceCaptainId,
      captainSwitchesThisRound:
        check.isMidMatchday && captainMoved
          ? manager.captainSwitchesThisRound + 1
          : manager.captainSwitchesThisRound,
      manualActionLockedAutosubs: check.isMidMatchday
        ? true
        : manager.manualActionLockedAutosubs,
    },
  };
}

export function evaluateCaptainSwitch(
  manager: ManagerTeam,
  newCaptainId: string,
  fixtures: MatchFixture[],
): { ok: boolean; isMidMatchday: boolean; reason?: string } {
  if (!manager.starterIds.includes(newCaptainId)) {
    return {
      ok: false,
      isMidMatchday: false,
      reason: "Solo un titular del XI puede ser capitán",
    };
  }

  if (manager.captainId === newCaptainId) {
    return { ok: true, isMidMatchday: false };
  }

  const roundStarted = hasMatchdayStarted(fixtures);
  if (!roundStarted) {
    return { ok: true, isMidMatchday: false };
  }

  const newCaptain = PLAYER_MAP.get(newCaptainId);
  if (!newCaptain) {
    return { ok: false, isMidMatchday: true, reason: "Jugador inválido" };
  }

  const teamFixtureMap = getTeamFixtureMap(fixtures);
  const newCapFixture = teamFixtureMap.get(newCaptain.teamCode);
  if (!newCapFixture) {
    return {
      ok: false,
      isMidMatchday: true,
      reason: `${newCaptain.shortName} pertenece a una selección eliminada`,
    };
  }
  if (newCapFixture.status !== "proximo") {
    return {
      ok: false,
      isMidMatchday: true,
      reason: `${newCaptain.shortName} ya jugó o está jugando en esta jornada`,
    };
  }

  if (manager.captainId) {
    const oldCaptain = PLAYER_MAP.get(manager.captainId);
    const oldCapFixture = oldCaptain
      ? teamFixtureMap.get(oldCaptain.teamCode)
      : undefined;
    if (
      oldCapFixture &&
      (oldCapFixture.status === "en_vivo" || oldCapFixture.status === "suspendido")
    ) {
      return {
        ok: false,
        isMidMatchday: true,
        reason: "Espera a que termine el partido de tu capitán actual",
      };
    }
    const oldCapStats = oldCapFixture?.playerStats[manager.captainId];
    if (oldCapStats && oldCapStats.redCard > 0) {
      return {
        ok: false,
        isMidMatchday: true,
        reason: `No puedes quitar la capitanía a ${oldCaptain?.shortName ?? "tu capitán"} porque recibió tarjeta roja`,
      };
    }
  }

  return { ok: true, isMidMatchday: true };
}

export function switchCaptain(
  manager: ManagerTeam,
  newCaptainId: string,
  fixtures: MatchFixture[],
): { ok: boolean; manager: ManagerTeam; reason?: string } {
  const check = evaluateCaptainSwitch(manager, newCaptainId, fixtures);
  if (!check.ok) {
    return { ok: false, manager, reason: check.reason };
  }

  let nextViceCaptainId = manager.viceCaptainId ?? null;
  if (nextViceCaptainId === newCaptainId) {
    nextViceCaptainId =
      !check.isMidMatchday &&
      manager.captainId &&
      manager.starterIds.includes(manager.captainId)
        ? manager.captainId
        : null;
  }

  return {
    ok: true,
    manager: {
      ...manager,
      captainId: newCaptainId,
      viceCaptainId: nextViceCaptainId,
      captainSwitchesThisRound: check.isMidMatchday
        ? manager.captainSwitchesThisRound + 1
        : manager.captainSwitchesThisRound,
      manualActionLockedAutosubs: check.isMidMatchday
        ? true
        : manager.manualActionLockedAutosubs,
    },
  };
}

export function setViceCaptain(
  manager: ManagerTeam,
  playerId: string,
  fixtures: MatchFixture[],
): { ok: boolean; manager: ManagerTeam; reason?: string } {
  if (hasMatchdayStarted(fixtures)) {
    return {
      ok: false,
      manager,
      reason: "El vicecapitán solo puede elegirse antes de que inicie la jornada.",
    };
  }
  if (!manager.starterIds.includes(playerId)) {
    return {
      ok: false,
      manager,
      reason: "Solo un titular del XI puede ser vicecapitán.",
    };
  }
  if (manager.captainId === playerId) {
    return {
      ok: false,
      manager,
      reason: "El vicecapitán debe ser distinto del capitán.",
    };
  }

  return {
    ok: true,
    manager: {
      ...manager,
      viceCaptainId: playerId,
    },
  };
}

export function reorderBench(
  manager: ManagerTeam,
  fromIndex: number,
  toIndex: number,
  fixtures: MatchFixture[],
): { ok: boolean; manager: ManagerTeam; reason?: string } {
  if (hasMatchdayStarted(fixtures)) {
    return {
      ok: false,
      manager,
      reason: "El orden del banco solo puede ajustarse antes de iniciar la jornada.",
    };
  }

  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= manager.benchIds.length ||
    toIndex >= manager.benchIds.length ||
    fromIndex === toIndex
  ) {
    return { ok: false, manager, reason: "Índice de suplente inválido." };
  }

  const firstIsGk = PLAYER_MAP.get(manager.benchIds[0])?.position === "POR";
  if (firstIsGk && (fromIndex === 0 || toIndex === 0)) {
    return {
      ok: false,
      manager,
      reason: "El portero suplente permanece primero en el banco.",
    };
  }

  const nextBench = [...manager.benchIds];
  const [moved] = nextBench.splice(fromIndex, 1);
  nextBench.splice(toIndex, 0, moved);

  return {
    ok: true,
    manager: {
      ...manager,
      benchIds: nextBench,
    },
  };
}

function didPlayerParticipate(stats: PlayerMatchStats | undefined): boolean {
  if (!stats) return false;
  return stats.minutes > 0 || stats.yellowCards > 0 || stats.redCard > 0;
}

export function applyAutoSubstitutions(
  manager: ManagerTeam,
  fixtures: MatchFixture[],
): ManagerTeam {
  if (manager.manualActionLockedAutosubs) {
    return manager;
  }

  const liveStats = buildLivePlayerStatsMap(fixtures);
  let nextStarters = [...manager.starterIds];
  let nextBench = [...manager.benchIds];
  let nextFormation = manager.formation;

  for (let i = 0; i < nextStarters.length; i += 1) {
    const starterId = nextStarters[i];
    const starterStats = liveStats[starterId];
    if (didPlayerParticipate(starterStats)) continue;

    const starterPlayer = PLAYER_MAP.get(starterId);
    if (!starterPlayer) continue;

    for (let j = 0; j < nextBench.length; j += 1) {
      const benchId = nextBench[j];
      const benchPlayer = PLAYER_MAP.get(benchId);
      const benchMinutes = liveStats[benchId]?.minutes ?? 0;
      if (!benchPlayer || benchMinutes <= 0) continue;
      if (starterPlayer.position === "POR" && benchPlayer.position !== "POR") {
        continue;
      }
      if (starterPlayer.position !== "POR" && benchPlayer.position === "POR") {
        continue;
      }

      const candidateStarters = [...nextStarters];
      candidateStarters[i] = benchId;
      const inferred = inferValidFormation(candidateStarters);
      if (!inferred) continue;

      nextStarters = candidateStarters;
      nextBench = [...nextBench];
      nextBench[j] = starterId;
      nextFormation = inferred;
      break;
    }
  }

  // Herencia de Vicecapitan si el capitan no sumo minutos ni tarjetas
  let nextCaptainId = manager.captainId;
  if (nextCaptainId) {
    const capStats = liveStats[nextCaptainId];
    if (!didPlayerParticipate(capStats)) {
      const viceId = manager.viceCaptainId ?? null;
      const viceMinutes = viceId ? liveStats[viceId]?.minutes ?? 0 : 0;
      if (viceId && nextStarters.includes(viceId) && viceMinutes > 0) {
        nextCaptainId = viceId;
      }
    }
  }

  return {
    ...manager,
    formation: nextFormation,
    starterIds: nextStarters,
    benchIds: nextBench,
    captainId: nextCaptainId,
  };
}

function estimateMinRemainingCost15(
  usedIds: Set<string>,
  countByPosition: Record<Position, number>,
  countByTeam: Record<string, number>,
  stage: TournamentStage,
  activeTeamCodes?: ReadonlySet<string>,
): number | null {
  const maxPerTeam = MAX_PER_TEAM_BY_STAGE[stage];
  const localUsed = new Set(usedIds);
  const localTeam = { ...countByTeam };
  let minCost = 0;

  const positions: Position[] = ["POR", "DEF", "MED", "DEL"];
  for (const pos of positions) {
    const needed = SQUAD_POSITION_LIMITS[pos] - countByPosition[pos];
    if (needed <= 0) continue;

    const candidates = PLAYERS.filter(
      (p) =>
        p.position === pos &&
        p.status !== "lesionado" &&
        p.status !== "suspendido" &&
        !localUsed.has(p.id) &&
        (!activeTeamCodes || activeTeamCodes.size === 0 || activeTeamCodes.has(p.teamCode)),
    ).toSorted((a, b) => a.price - b.price);

    let picked = 0;
    for (const candidate of candidates) {
      if ((localTeam[candidate.teamCode] ?? 0) >= maxPerTeam) continue;
      minCost += candidate.price;
      localUsed.add(candidate.id);
      localTeam[candidate.teamCode] = (localTeam[candidate.teamCode] ?? 0) + 1;
      picked += 1;
      if (picked === needed) break;
    }
    if (picked < needed) return null;
  }

  return roundMoney(minCost);
}

export function autoCompleteSquad15(
  currentIds: string[],
  formation: FormationKey,
  stage: TournamentStage,
  activeChip: ChipType | null,
  activeTeamCodes?: ReadonlySet<string>,
): {
  starterIds: string[];
  benchIds: string[];
  formation: FormationKey;
  captainId: string | null;
  viceCaptainId: string | null;
  incompleteReason?: string;
} {
  const uniqueIds = Array.from(new Set(currentIds)).filter((id) =>
    PLAYER_MAP.has(id),
  );
  const hasActiveFilter = Boolean(activeTeamCodes && activeTeamCodes.size > 0);
  const pool = PLAYERS.filter(
    (p) => p.status !== "lesionado" && p.status !== "suspendido",
  ).toSorted((a, b) => {
    if (hasActiveFilter) {
      const aActive = activeTeamCodes!.has(a.teamCode) ? 1 : 0;
      const bActive = activeTeamCodes!.has(b.teamCode) ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
    }
    return b.form - a.form || b.baselinePoints - a.baselinePoints || a.price - b.price;
  });

  const nextIds = [...uniqueIds];
  const positions: Position[] = ["POR", "DEF", "MED", "DEL"];

  for (const pos of positions) {
    while (
      nextIds.filter((id) => PLAYER_MAP.get(id)?.position === pos).length <
      SQUAD_POSITION_LIMITS[pos]
    ) {
      const metrics = calculateSquadMetrics(
        nextIds,
        [],
        null,
        {},
        stage,
        activeChip,
      );

      const findCandidate = (restrictToActive: boolean) =>
        pool.find((player) => {
          if (player.position !== pos) return false;
          if (restrictToActive && hasActiveFilter && !activeTeamCodes!.has(player.teamCode)) {
            return false;
          }
          const valid = canAddPlayerToSquad(metrics, player, stage, activeChip);
          if (!valid.ok) return false;
          if (activeChip === "limitless") return true;

          const nextUsed = new Set(metrics.squadIdSet);
          nextUsed.add(player.id);
          const nextPos = {
            ...metrics.countByPosition,
            [player.position]: metrics.countByPosition[player.position] + 1,
          };
          const nextTeam = {
            ...metrics.countByTeam,
            [player.teamCode]: (metrics.countByTeam[player.teamCode] ?? 0) + 1,
          };
          const minRest = estimateMinRemainingCost15(
            nextUsed,
            nextPos,
            nextTeam,
            stage,
            restrictToActive ? activeTeamCodes : undefined,
          );
          if (minRest === null) return false;
          return roundMoney(metrics.remainingBudget - player.price) + 1e-6 >= minRest;
        });

      const candidate =
        (hasActiveFilter ? findCandidate(true) : undefined) ??
        findCandidate(false);

      if (!candidate) break;
      nextIds.push(candidate.id);
    }
  }

  const arranged = arrangeSquadIntoFormation(nextIds, formation);
  const sortedStarters = arranged.starterIds
    .map((id) => PLAYER_MAP.get(id))
    .filter((p): p is Player => Boolean(p))
    .toSorted((a, b) => b.baselinePoints - a.baselinePoints);

  const incompleteReason =
    nextIds.length < SQUAD_SIZE
      ? `No se pudo completar el plantel (${nextIds.length}/${SQUAD_SIZE}) con el presupuesto o cupos disponibles.`
      : undefined;

  return {
    starterIds: arranged.starterIds,
    benchIds: arranged.benchIds,
    formation,
    captainId: sortedStarters[0]?.id ?? null,
    viceCaptainId: sortedStarters[1]?.id ?? null,
    incompleteReason,
  };
}

export function addPlayerToManagerSquad(
  manager: ManagerTeam,
  player: Player,
  league: LeagueState,
): { ok: boolean; manager: ManagerTeam; reason?: string } {
  if (hasMatchdayStarted(league.fixtures)) {
    return {
      ok: false,
      manager,
      reason: "Mercado cerrado durante la jornada en juego. Usa sustituciones o espera el cierre.",
    };
  }

  const metrics = calculateSquadMetrics(
    manager.starterIds,
    manager.benchIds,
    manager.captainId,
    {},
    league.stage,
    manager.chips.activeChip,
    league.allowOutsideBoxBonus,
  );

  const validation = canAddPlayerToSquad(
    metrics,
    player,
    league.stage,
    manager.chips.activeChip,
  );
  if (!validation.ok) {
    return { ok: false, manager, reason: validation.reason };
  }

  const limits = FORMATIONS[manager.formation];
  const startersInPos = manager.starterIds.filter(
    (id) => PLAYER_MAP.get(id)?.position === player.position,
  ).length;

  let nextStarters = [...manager.starterIds];
  let nextBench = [...manager.benchIds];

  if (startersInPos < limits[player.position] && nextStarters.length < 11) {
    nextStarters.push(player.id);
  } else {
    nextBench.push(player.id);
  }

  const nextTransfersMade = manager.transfersMadeThisRound + 1;
  const isUnlimited =
    league.currentMatchday === 1 ||
    league.currentMatchday === 4 ||
    manager.chips.activeChip !== null;
  const extraTransfers = isUnlimited
    ? 0
    : Math.max(0, nextTransfersMade - manager.freeTransfers);

  return {
    ok: true,
    manager: {
      ...manager,
      starterIds: nextStarters,
      benchIds: nextBench,
      captainId: manager.captainId ?? nextStarters[0] ?? null,
      transfersMadeThisRound: nextTransfersMade,
      transferHitsPoints: extraTransfers * 4,
    },
  };
}

export function removePlayerFromManagerSquad(
  manager: ManagerTeam,
  playerId: string,
  league: LeagueState,
): { ok: boolean; manager: ManagerTeam; reason?: string } {
  if (hasMatchdayStarted(league.fixtures)) {
    return {
      ok: false,
      manager,
      reason: "No puedes vender jugadores con la jornada en curso.",
    };
  }

  const nextStarters = manager.starterIds.filter((id) => id !== playerId);
  const nextBench = manager.benchIds.filter((id) => id !== playerId);
  const nextCaptain =
    manager.captainId === playerId ? nextStarters[0] ?? null : manager.captainId;

  return {
    ok: true,
    manager: {
      ...manager,
      starterIds: nextStarters,
      benchIds: nextBench,
      captainId: nextCaptain,
    },
  };
}

export function activateManagerChip(
  manager: ManagerTeam,
  chip: ChipType,
  league: LeagueState,
): { ok: boolean; manager: ManagerTeam; reason?: string } {
  if (league.tournamentCompleted) {
    return {
      ok: false,
      manager,
      reason: "El torneo ya finalizó.",
    };
  }

  if (hasMatchdayStarted(league.fixtures)) {
    return {
      ok: false,
      manager,
      reason: "Los comodines deben activarse antes de que empiece la jornada.",
    };
  }

  if (manager.chips.activeChip === chip) {
    return { ok: false, manager, reason: "Ese comodín ya está activo en esta jornada." };
  }

  if (manager.chips.activeChip !== null) {
    return {
      ok: false,
      manager,
      reason: "Solo puedes activar un comodín por jornada.",
    };
  }

  if (
    chip === "wildcard" &&
    FREE_TRANSFERS_BY_MATCHDAY[league.currentMatchday] === "unlimited"
  ) {
    return {
      ok: false,
      manager,
      reason:
        "Ya tienes transferencias ilimitadas gratis en esta jornada; guarda tu Wildcard para otra fecha.",
    };
  }

  if (chip === "wildcard" && manager.chips.wildcardUsedMatchday !== null) {
    return { ok: false, manager, reason: "Ya utilizaste tu Wildcard en este torneo." };
  }

  if (chip === "limitless" && manager.chips.limitlessUsedMatchday !== null) {
    return { ok: false, manager, reason: "Ya utilizaste tu Limitless en este torneo." };
  }

  const nextChips = {
    ...manager.chips,
    activeChip: chip,
    wildcardUsedMatchday:
      chip === "wildcard" ? league.currentMatchday : manager.chips.wildcardUsedMatchday,
    limitlessUsedMatchday:
      chip === "limitless" ? league.currentMatchday : manager.chips.limitlessUsedMatchday,
    limitlessSnapshot:
      chip === "limitless"
        ? {
            starterIds: [...manager.starterIds],
            benchIds: [...manager.benchIds],
            captainId: manager.captainId,
            formation: manager.formation,
          }
        : manager.chips.limitlessSnapshot,
  };

  return {
    ok: true,
    manager: {
      ...manager,
      chips: nextChips,
      transferHitsPoints: 0,
    },
  };
}

export function buildNextMatchdayFixtures(
  nextMatchday: number,
  includeThirdPlace = true,
): MatchFixture[] {
  const stage = getStageForMatchday(nextMatchday);
  if (nextMatchday === 2) {
    return [
      { id: "j2-per-can", matchday: 2, daySlot: 1, stage, homeTeam: "PER", awayTeam: "CAN", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 1 · 19:00", stadium: "Children's Mercy Park", status: "proximo", events: [], playerStats: {} },
      { id: "j2-chi-arg", matchday: 2, daySlot: 1, stage, homeTeam: "CHI", awayTeam: "ARG", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 1 · 22:00", stadium: "MetLife Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j2-ecu-jam", matchday: 2, daySlot: 1, stage, homeTeam: "ECU", awayTeam: "JAM", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 1 · 19:00", stadium: "Allegiant Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j2-ven-mex", matchday: 2, daySlot: 1, stage, homeTeam: "VEN", awayTeam: "MEX", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 1 · 22:00", stadium: "SoFi Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j2-pan-usa", matchday: 2, daySlot: 2, stage, homeTeam: "PAN", awayTeam: "USA", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 2 · 19:00", stadium: "Mercedes-Benz Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j2-uru-bol", matchday: 2, daySlot: 2, stage, homeTeam: "URU", awayTeam: "BOL", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 2 · 22:00", stadium: "MetLife Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j2-col-crc", matchday: 2, daySlot: 2, stage, homeTeam: "COL", awayTeam: "CRC", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 2 · 19:00", stadium: "State Farm Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j2-par-bra", matchday: 2, daySlot: 2, stage, homeTeam: "PAR", awayTeam: "BRA", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 2 · 22:00", stadium: "Allegiant Stadium", status: "proximo", events: [], playerStats: {} },
    ];
  }

  if (nextMatchday === 3) {
    return [
      { id: "j3-arg-per", matchday: 3, daySlot: 1, stage, homeTeam: "ARG", awayTeam: "PER", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 1 · 21:00", stadium: "Hard Rock Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j3-can-chi", matchday: 3, daySlot: 1, stage, homeTeam: "CAN", awayTeam: "CHI", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 1 · 21:00", stadium: "Inter&Co Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j3-mex-ecu", matchday: 3, daySlot: 1, stage, homeTeam: "MEX", awayTeam: "ECU", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 1 · 21:00", stadium: "State Farm Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j3-jam-ven", matchday: 3, daySlot: 1, stage, homeTeam: "JAM", awayTeam: "VEN", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 1 · 21:00", stadium: "Q2 Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j3-usa-uru", matchday: 3, daySlot: 2, stage, homeTeam: "USA", awayTeam: "URU", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 2 · 22:00", stadium: "Arrowhead Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j3-bol-pan", matchday: 3, daySlot: 2, stage, homeTeam: "BOL", awayTeam: "PAN", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 2 · 22:00", stadium: "Inter&Co Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j3-bra-col", matchday: 3, daySlot: 2, stage, homeTeam: "BRA", awayTeam: "COL", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 2 · 22:00", stadium: "Levi's Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j3-crc-par", matchday: 3, daySlot: 2, stage, homeTeam: "CRC", awayTeam: "PAR", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: "Día 2 · 22:00", stadium: "Q2 Stadium", status: "proximo", events: [], playerStats: {} },
    ];
  }

  // Eliminatorias (J4 Cuartos, J5 Semis, J6 Final)
  const label = nextMatchday === 4 ? "Cuartos" : nextMatchday === 5 ? "Semis" : "Final";
  if (nextMatchday === 4) {
    return [
      { id: "j4-qf1", matchday: 4, daySlot: 1, stage, homeTeam: "ARG", awayTeam: "ECU", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: `${label} · Día 1`, stadium: "NRG Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j4-qf2", matchday: 4, daySlot: 1, stage, homeTeam: "VEN", awayTeam: "CAN", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: `${label} · Día 1`, stadium: "AT&T Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j4-qf3", matchday: 4, daySlot: 2, stage, homeTeam: "COL", awayTeam: "PAN", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: `${label} · Día 2`, stadium: "State Farm Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j4-qf4", matchday: 4, daySlot: 2, stage, homeTeam: "URU", awayTeam: "BRA", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: `${label} · Día 2`, stadium: "Allegiant Stadium", status: "proximo", events: [], playerStats: {} },
    ];
  }

  if (nextMatchday === 5) {
    return [
      { id: "j5-sf1", matchday: 5, daySlot: 1, stage, homeTeam: "ARG", awayTeam: "CAN", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: `${label} · Día 1`, stadium: "MetLife Stadium", status: "proximo", events: [], playerStats: {} },
      { id: "j5-sf2", matchday: 5, daySlot: 2, stage, homeTeam: "URU", awayTeam: "COL", homeScore: 0, awayScore: 0, minute: 0, kickoffLabel: `${label} · Día 2`, stadium: "Bank of America Stadium", status: "proximo", events: [], playerStats: {} },
    ];
  }

  const finalFixtures: MatchFixture[] = [];
  if (includeThirdPlace) {
    finalFixtures.push({
      id: "j6-third",
      matchday: 6,
      daySlot: 1,
      stage: "final",
      homeTeam: "CAN",
      awayTeam: "URU",
      homeScore: 0,
      awayScore: 0,
      minute: 0,
      kickoffLabel: "3er Puesto · 21:00",
      stadium: "Bank of America Stadium",
      status: "proximo",
      isThirdPlace: true,
      events: [],
      playerStats: {},
    });
  }
  finalFixtures.push({
    id: "j6-final",
    matchday: 6,
    daySlot: 1,
    stage: "final",
    homeTeam: "ARG",
    awayTeam: "COL",
    homeScore: 0,
    awayScore: 0,
    minute: 0,
    kickoffLabel: "Gran Final",
    stadium: "Hard Rock Stadium",
    status: "proximo",
    events: [],
    playerStats: {},
  });
  return finalFixtures;
}

export function finalizeMatchday(league: LeagueState): LeagueState {
  if (league.tournamentCompleted) {
    return league;
  }

  const liveStats = buildLivePlayerStatsMap(league.fixtures);
  const isFinalMatchday = league.currentMatchday >= 6;
  const nextMatchday = isFinalMatchday ? 6 : league.currentMatchday + 1;
  const nextStage = getStageForMatchday(nextMatchday);
  const prevRule = FREE_TRANSFERS_BY_MATCHDAY[league.currentMatchday];

  const updatedManagers: ManagerTeam[] = league.managers.map((rawManager) => {
    const afterSubs = applyAutoSubstitutions(rawManager, league.fixtures);
    const metrics = calculateSquadMetrics(
      afterSubs.starterIds,
      afterSubs.benchIds,
      afterSubs.captainId,
      liveStats,
      league.stage,
      afterSubs.chips.activeChip,
      league.allowOutsideBoxBonus,
    );

    const roundPoints = metrics.liveMatchdayPoints;
    const hitPoints = afterSubs.transferHitsPoints;
    const netPoints = roundPoints - hitPoints;

    // Si uso Limitless, revertir al plantel previo
    const restored =
      afterSubs.chips.activeChip === "limitless" && afterSubs.chips.limitlessSnapshot
        ? {
            starterIds: afterSubs.chips.limitlessSnapshot.starterIds,
            benchIds: afterSubs.chips.limitlessSnapshot.benchIds,
            captainId: afterSubs.chips.limitlessSnapshot.captainId,
            formation: afterSubs.chips.limitlessSnapshot.formation,
          }
        : {
            starterIds: afterSubs.starterIds,
            benchIds: afterSubs.benchIds,
            captainId: afterSubs.captainId,
            formation: afterSubs.formation,
          };

    // Calcular transferencias gratis para la siguiente jornada (regla EURO)
    const rule = FREE_TRANSFERS_BY_MATCHDAY[nextMatchday] ?? 2;
    let nextFreeTransfers: number;
    if (isFinalMatchday) {
      nextFreeTransfers = 0;
    } else if (rule === "unlimited") {
      nextFreeTransfers = 99;
    } else if (
      prevRule !== "unlimited" &&
      nextStage === "grupos" &&
      afterSubs.chips.activeChip === null
    ) {
      const unused = Math.max(0, afterSubs.freeTransfers - afterSubs.transfersMadeThisRound);
      nextFreeTransfers = rule + Math.min(1, unused);
    } else {
      nextFreeTransfers = rule;
    }

    return {
      ...afterSubs,
      ...restored,
      freeTransfers: nextFreeTransfers,
      transfersMadeThisRound: 0,
      transferHitsPoints: 0,
      manualActionLockedAutosubs: false,
      captainSwitchesThisRound: 0,
      chips: {
        ...afterSubs.chips,
        activeChip: null,
        limitlessSnapshot: null,
      },
      history: [
        ...afterSubs.history,
        {
          matchday: league.currentMatchday,
          points: roundPoints,
          hitPoints,
          netPoints,
          chipUsed: afterSubs.chips.activeChip,
        },
      ],
      totalBankedPoints: afterSubs.totalBankedPoints + netPoints,
    };
  });

  if (isFinalMatchday) {
    return {
      ...league,
      tournamentCompleted: true,
      managers: updatedManagers,
      updatedAt: new Date().toISOString(),
    };
  }

  return {
    ...league,
    currentMatchday: nextMatchday,
    currentDaySlot: 1,
    stage: nextStage,
    managers: updatedManagers,
    fixtures: buildNextMatchdayFixtures(
      nextMatchday,
      league.includeThirdPlace ?? true,
    ),
    updatedAt: new Date().toISOString(),
  };
}

export interface TransferDraftEvaluation {
  outgoingIds: string[];
  incomingIds: string[];
  transferCount: number;
  isComplete15: boolean;
  validFormation: FormationKey | null;
  freeRemainingBefore: number | "unlimited";
  extraTransfers: number;
  hitPoints: number;
  projectedTotalHits: number;
  metrics: SquadMetrics;
  canConfirm: boolean;
  errorReason?: string;
}

export function evaluateTransferDraft(
  original: ManagerTeam,
  draftStarterIds: string[],
  draftBenchIds: string[],
  league: LeagueState,
): TransferDraftEvaluation {
  const originalAll = [...original.starterIds, ...original.benchIds];
  const originalSet = new Set(originalAll);
  const draftAll = [...draftStarterIds, ...draftBenchIds];
  const draftSet = new Set(draftAll);

  const outgoingIds = originalAll.filter((id) => !draftSet.has(id));
  const incomingIds = draftAll.filter((id) => !originalSet.has(id));
  const transferCount = incomingIds.length;

  const metrics = calculateSquadMetrics(
    draftStarterIds,
    draftBenchIds,
    original.captainId,
    {},
    league.stage,
    original.chips.activeChip,
    league.allowOutsideBoxBonus,
  );

  const isComplete15 =
    draftStarterIds.length === 11 &&
    draftBenchIds.length === 4 &&
    draftSet.size === SQUAD_SIZE;
  const validFormation = inferValidFormation(draftStarterIds);

  const isUnlimited =
    league.currentMatchday === 1 ||
    league.currentMatchday === 4 ||
    original.chips.activeChip !== null;
  const freeRemainingBefore: number | "unlimited" = isUnlimited
    ? "unlimited"
    : Math.max(0, original.freeTransfers - original.transfersMadeThisRound);

  const totalRoundTransfers = original.transfersMadeThisRound + transferCount;
  const extraTotal = isUnlimited
    ? 0
    : Math.max(0, totalRoundTransfers - original.freeTransfers);
  const extraPrev = isUnlimited
    ? 0
    : Math.max(0, original.transfersMadeThisRound - original.freeTransfers);

  const extraTransfers = Math.max(0, extraTotal - extraPrev);
  const hitPoints = extraTransfers * 4;
  const projectedTotalHits = extraTotal * 4;

  let errorReason: string | undefined;
  if (league.tournamentCompleted) {
    errorReason = "El torneo ya finalizó.";
  } else if (hasMatchdayStarted(league.fixtures)) {
    errorReason = "Mercado cerrado durante la jornada en curso.";
  } else if (!isComplete15) {
    errorReason = `Completa los ${SQUAD_SIZE} jugadores del plantel (${draftSet.size}/${SQUAD_SIZE}).`;
  } else if (!validFormation) {
    errorReason = "Los 11 titulares deben formar un esquema válido (1 POR, min. 3 DEF, 2 MED, 1 DEL).";
  } else if (
    metrics.countByPosition.POR !== SQUAD_POSITION_LIMITS.POR ||
    metrics.countByPosition.DEF !== SQUAD_POSITION_LIMITS.DEF ||
    metrics.countByPosition.MED !== SQUAD_POSITION_LIMITS.MED ||
    metrics.countByPosition.DEL !== SQUAD_POSITION_LIMITS.DEL
  ) {
    errorReason = "El plantel debe mantener 2 POR, 5 DEF, 5 MED y 3 DEL.";
  } else if (
    original.chips.activeChip !== "limitless" &&
    metrics.remainingBudget < -1e-6
  ) {
    errorReason = `Excedes el presupuesto por ${Math.abs(metrics.remainingBudget).toFixed(1)}M.`;
  } else {
    const maxPerTeam = MAX_PER_TEAM_BY_STAGE[league.stage];
    const overCap = Object.entries(metrics.countByTeam).find(
      ([, count]) => count > maxPerTeam,
    );
    if (overCap) {
      errorReason = `Máximo ${maxPerTeam} jugadores de ${overCap[0]} en esta fase.`;
    }
  }

  return {
    outgoingIds,
    incomingIds,
    transferCount,
    isComplete15,
    validFormation,
    freeRemainingBefore,
    extraTransfers,
    hitPoints,
    projectedTotalHits,
    metrics,
    canConfirm: !errorReason,
    errorReason,
  };
}

export function rebalanceDraftFormation(
  starterIds: string[],
  benchIds: string[],
): { starterIds: string[]; benchIds: string[]; formation: FormationKey } | null {
  const allIds = [...starterIds, ...benchIds];
  if (allIds.length !== SQUAD_SIZE) return null;

  const currentStarterSet = new Set(starterIds);
  const players = allIds
    .map((id) => PLAYER_MAP.get(id))
    .filter((p): p is Player => Boolean(p));
  if (players.length !== SQUAD_SIZE) return null;

  let bestArrangement: {
    starterIds: string[];
    benchIds: string[];
    formation: FormationKey;
    keptStarters: number;
  } | null = null;

  for (const formation of FORMATION_KEYS) {
    const limits = FORMATIONS[formation];
    const prioritized = players.toSorted((a, b) => {
      const aKept = currentStarterSet.has(a.id) ? 1 : 0;
      const bKept = currentStarterSet.has(b.id) ? 1 : 0;
      if (aKept !== bKept) return bKept - aKept;
      return b.form - a.form || b.price - a.price;
    });

    const nextStarters: string[] = [];
    const nextBench: string[] = [];
    const picked: Record<Position, number> = { POR: 0, DEF: 0, MED: 0, DEL: 0 };

    for (const p of prioritized) {
      if (picked[p.position] < limits[p.position]) {
        picked[p.position] += 1;
        nextStarters.push(p.id);
      } else {
        nextBench.push(p.id);
      }
    }

    if (nextStarters.length !== 11 || !inferValidFormation(nextStarters)) {
      continue;
    }

    const orderedBench = nextBench.toSorted((aId, bId) => {
      const aPos = PLAYER_MAP.get(aId)?.position;
      const bPos = PLAYER_MAP.get(bId)?.position;
      if (aPos === "POR" && bPos !== "POR") return -1;
      if (aPos !== "POR" && bPos === "POR") return 1;
      return 0;
    });

    const keptStarters = nextStarters.filter((id) =>
      currentStarterSet.has(id),
    ).length;

    if (!bestArrangement || keptStarters > bestArrangement.keptStarters) {
      bestArrangement = {
        starterIds: nextStarters,
        benchIds: orderedBench,
        formation,
        keptStarters,
      };
    }
  }

  if (!bestArrangement) return null;
  return {
    starterIds: bestArrangement.starterIds,
    benchIds: bestArrangement.benchIds,
    formation: bestArrangement.formation,
  };
}

export function commitTransferDraft(
  original: ManagerTeam,
  draftStarterIds: string[],
  draftBenchIds: string[],
  draftCaptainId: string | null,
  league: LeagueState,
  draftViceCaptainId?: string | null,
): { ok: boolean; manager: ManagerTeam; reason?: string } {
  const evalRes = evaluateTransferDraft(
    original,
    draftStarterIds,
    draftBenchIds,
    league,
  );
  if (!evalRes.canConfirm || !evalRes.validFormation) {
    return {
      ok: false,
      manager: original,
      reason: evalRes.errorReason ?? "No se pudieron confirmar las transferencias.",
    };
  }

  const nextCaptainId =
    draftCaptainId && draftStarterIds.includes(draftCaptainId)
      ? draftCaptainId
      : draftStarterIds[0] ?? null;

  const candidateVice =
    draftViceCaptainId !== undefined
      ? draftViceCaptainId
      : original.viceCaptainId ?? null;
  const nextViceCaptainId =
    candidateVice &&
    candidateVice !== nextCaptainId &&
    draftStarterIds.includes(candidateVice)
      ? candidateVice
      : draftStarterIds.find((id) => id !== nextCaptainId) ?? null;

  return {
    ok: true,
    manager: {
      ...original,
      formation: evalRes.validFormation,
      starterIds: [...draftStarterIds],
      benchIds: [...draftBenchIds],
      captainId: nextCaptainId,
      viceCaptainId: nextViceCaptainId,
      transfersMadeThisRound: original.transfersMadeThisRound + evalRes.transferCount,
      transferHitsPoints: evalRes.projectedTotalHits,
    },
  };
}
