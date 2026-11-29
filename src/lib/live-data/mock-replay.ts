import { PLAYERS } from "../../data/copa-america";
import type {
  LeagueState,
  MatchEvent,
  MatchFixture,
  Player,
  PlayerMatchStats,
} from "../../types/fantasy";

interface ScriptedEvent {
  minute: number;
  type:
    | "goal"
    | "outside_goal"
    | "own_goal"
    | "yellow"
    | "red"
    | "penalty_saved"
    | "penalty_missed";
  teamCode: string;
  scorerId: string;
  assistId?: string;
}

const SCRIPTED_EVENTS_BY_PAIR: Record<string, ScriptedEvent[]> = {
  // Jornada 1
  "ARG-CAN": [
    { minute: 49, type: "goal", teamCode: "ARG", scorerId: "julian-alvarez", assistId: "alexis-mac-allister" },
    { minute: 88, type: "goal", teamCode: "ARG", scorerId: "lautaro-martinez", assistId: "lionel-messi" },
    { minute: 61, type: "yellow", teamCode: "ARG", scorerId: "rodrigo-de-paul" },
  ],
  "PER-CHI": [
    { minute: 43, type: "yellow", teamCode: "CHI", scorerId: "gabriel-suazo" },
    { minute: 72, type: "yellow", teamCode: "PER", scorerId: "carlos-zambrano" },
  ],
  "ECU-VEN": [
    { minute: 22, type: "red", teamCode: "ECU", scorerId: "enner-valencia" },
    { minute: 40, type: "goal", teamCode: "ECU", scorerId: "kendry-paez" },
    { minute: 64, type: "goal", teamCode: "VEN", scorerId: "salomon-rondon", assistId: "yangel-herrera" },
    { minute: 74, type: "goal", teamCode: "VEN", scorerId: "eduard-bello" },
  ],
  "MEX-JAM": [
    { minute: 69, type: "outside_goal", teamCode: "MEX", scorerId: "gerardo-arteaga", assistId: "luis-romo" },
    { minute: 54, type: "yellow", teamCode: "JAM", scorerId: "ethan-pinnock" },
  ],
  "USA-BOL": [
    { minute: 3, type: "outside_goal", teamCode: "USA", scorerId: "christian-pulisic" },
    { minute: 44, type: "goal", teamCode: "USA", scorerId: "folarin-balogun", assistId: "christian-pulisic" },
  ],
  "URU-PAN": [
    { minute: 16, type: "outside_goal", teamCode: "URU", scorerId: "mathias-olivera" },
    { minute: 85, type: "goal", teamCode: "URU", scorerId: "darwin-nunez", assistId: "ronald-araujo" },
    { minute: 90, type: "goal", teamCode: "URU", scorerId: "federico-valverde", assistId: "nicolas-de-la-cruz" },
    { minute: 90, type: "goal", teamCode: "PAN", scorerId: "michael-murillo", assistId: "adalberto-carrasquilla" },
  ],
  "COL-PAR": [
    { minute: 32, type: "goal", teamCode: "COL", scorerId: "daniel-munoz", assistId: "james-rodriguez" },
    { minute: 42, type: "goal", teamCode: "COL", scorerId: "richard-rios", assistId: "james-rodriguez" },
    { minute: 69, type: "goal", teamCode: "PAR", scorerId: "julio-enciso" },
  ],
  "BRA-CRC": [
    { minute: 67, type: "yellow", teamCode: "BRA", scorerId: "eder-militao" },
    { minute: 78, type: "yellow", teamCode: "CRC", scorerId: "francisco-calvo" },
  ],

  // Jornada 2
  "PER-CAN": [
    { minute: 59, type: "red", teamCode: "PER", scorerId: "carlos-zambrano" },
    { minute: 74, type: "goal", teamCode: "CAN", scorerId: "jonathan-david", assistId: "alphonso-davies" },
  ],
  "CHI-ARG": [
    { minute: 88, type: "goal", teamCode: "ARG", scorerId: "lautaro-martinez", assistId: "lionel-messi" },
    { minute: 62, type: "yellow", teamCode: "CHI", scorerId: "gabriel-suazo" },
  ],
  "ECU-JAM": [
    { minute: 13, type: "own_goal", teamCode: "ECU", scorerId: "piero-hincapie" },
    { minute: 45, type: "outside_goal", teamCode: "ECU", scorerId: "kendry-paez" },
    { minute: 54, type: "goal", teamCode: "JAM", scorerId: "michail-antonio" },
    { minute: 90, type: "goal", teamCode: "ECU", scorerId: "moises-caicedo" },
  ],
  "VEN-MEX": [
    { minute: 57, type: "goal", teamCode: "VEN", scorerId: "salomon-rondon", assistId: "jon-aramburu" },
    { minute: 87, type: "penalty_saved", teamCode: "VEN", scorerId: "rafael-romo" },
    { minute: 87, type: "penalty_missed", teamCode: "MEX", scorerId: "santiago-gimenez" },
  ],
  "PAN-USA": [
    { minute: 18, type: "red", teamCode: "USA", scorerId: "weston-mckennie" },
    { minute: 22, type: "outside_goal", teamCode: "USA", scorerId: "folarin-balogun" },
    { minute: 83, type: "goal", teamCode: "PAN", scorerId: "jose-fajardo", assistId: "adalberto-carrasquilla" },
  ],
  "URU-BOL": [
    { minute: 8, type: "goal", teamCode: "URU", scorerId: "facundo-pellistri", assistId: "ronald-araujo" },
    { minute: 21, type: "goal", teamCode: "URU", scorerId: "darwin-nunez", assistId: "federico-valverde" },
    { minute: 81, type: "outside_goal", teamCode: "URU", scorerId: "federico-valverde" },
  ],
  "COL-CRC": [
    { minute: 31, type: "goal", teamCode: "COL", scorerId: "luis-diaz" },
    { minute: 59, type: "goal", teamCode: "COL", scorerId: "davinson-sanchez", assistId: "jhon-arias" },
    { minute: 62, type: "goal", teamCode: "COL", scorerId: "jhon-cordoba", assistId: "james-rodriguez" },
  ],
  "PAR-BRA": [
    { minute: 35, type: "goal", teamCode: "BRA", scorerId: "vinicius-jr", assistId: "lucas-paqueta" },
    { minute: 45, type: "goal", teamCode: "BRA", scorerId: "vinicius-jr" },
    { minute: 48, type: "outside_goal", teamCode: "PAR", scorerId: "omar-alderete" },
  ],

  // Jornada 3
  "ARG-PER": [
    { minute: 47, type: "goal", teamCode: "ARG", scorerId: "lautaro-martinez", assistId: "angel-di-maria" },
    { minute: 86, type: "goal", teamCode: "ARG", scorerId: "lautaro-martinez", assistId: "enzo-fernandez" },
  ],
  "CAN-CHI": [
    { minute: 27, type: "yellow", teamCode: "CHI", scorerId: "rodrigo-echeverria" },
    { minute: 70, type: "yellow", teamCode: "CAN", scorerId: "alistair-johnston" },
  ],
  "MEX-ECU": [
    { minute: 50, type: "yellow", teamCode: "ECU", scorerId: "moises-caicedo" },
    { minute: 75, type: "yellow", teamCode: "MEX", scorerId: "johan-vasquez" },
  ],
  "JAM-VEN": [
    { minute: 49, type: "goal", teamCode: "VEN", scorerId: "eduard-bello", assistId: "jon-aramburu" },
    { minute: 56, type: "goal", teamCode: "VEN", scorerId: "salomon-rondon", assistId: "yangel-herrera" },
  ],
  "USA-URU": [
    { minute: 66, type: "goal", teamCode: "URU", scorerId: "mathias-olivera", assistId: "ronald-araujo" },
    { minute: 45, type: "yellow", teamCode: "USA", scorerId: "chris-richards" },
  ],
  "BOL-PAN": [
    { minute: 22, type: "goal", teamCode: "PAN", scorerId: "jose-fajardo" },
    { minute: 69, type: "goal", teamCode: "BOL", scorerId: "ramiro-vaca" },
    { minute: 79, type: "goal", teamCode: "PAN", scorerId: "michael-murillo", assistId: "edgar-barcenas" },
  ],
  "BRA-COL": [
    { minute: 12, type: "outside_goal", teamCode: "BRA", scorerId: "raphinha" },
    { minute: 45, type: "goal", teamCode: "COL", scorerId: "daniel-munoz", assistId: "jhon-cordoba" },
  ],
  "CRC-PAR": [
    { minute: 7, type: "goal", teamCode: "CRC", scorerId: "manfred-ugalde", assistId: "joel-campbell" },
    { minute: 55, type: "goal", teamCode: "PAR", scorerId: "julio-enciso" },
  ],

  // Cuartos (J4)
  "ARG-ECU": [
    { minute: 35, type: "goal", teamCode: "ARG", scorerId: "lisandro-martinez", assistId: "alexis-mac-allister" },
    { minute: 62, type: "penalty_missed", teamCode: "ECU", scorerId: "enner-valencia" },
    { minute: 90, type: "goal", teamCode: "ECU", scorerId: "kendry-paez" },
  ],
  "VEN-CAN": [
    { minute: 13, type: "goal", teamCode: "CAN", scorerId: "jonathan-david" },
    { minute: 64, type: "outside_goal", teamCode: "VEN", scorerId: "salomon-rondon" },
  ],
  "COL-PAN": [
    { minute: 8, type: "goal", teamCode: "COL", scorerId: "jhon-cordoba", assistId: "james-rodriguez" },
    { minute: 15, type: "goal", teamCode: "COL", scorerId: "james-rodriguez" },
    { minute: 41, type: "goal", teamCode: "COL", scorerId: "luis-diaz", assistId: "james-rodriguez" },
    { minute: 70, type: "goal", teamCode: "COL", scorerId: "richard-rios", assistId: "daniel-munoz" },
  ],
  "URU-BRA": [
    { minute: 74, type: "red", teamCode: "URU", scorerId: "nahitan-nandez" },
    { minute: 52, type: "yellow", teamCode: "BRA", scorerId: "joao-gomes" },
  ],

  // Semifinales (J5)
  "5:ARG-CAN": [
    { minute: 22, type: "goal", teamCode: "ARG", scorerId: "julian-alvarez", assistId: "rodrigo-de-paul" },
    { minute: 51, type: "goal", teamCode: "ARG", scorerId: "lionel-messi", assistId: "enzo-fernandez" },
  ],
  "URU-COL": [
    { minute: 39, type: "goal", teamCode: "COL", scorerId: "jefferson-lerma", assistId: "james-rodriguez" },
    { minute: 45, type: "red", teamCode: "COL", scorerId: "daniel-munoz" },
  ],

  // Final y 3er Puesto (J6)
  "CAN-URU": [
    { minute: 8, type: "goal", teamCode: "URU", scorerId: "federico-valverde" },
    { minute: 22, type: "goal", teamCode: "CAN", scorerId: "ismael-kone" },
    { minute: 80, type: "goal", teamCode: "CAN", scorerId: "jonathan-david" },
    { minute: 90, type: "goal", teamCode: "URU", scorerId: "luis-suarez", assistId: "jose-maria-gimenez" },
  ],
  "ARG-COL": [
    { minute: 66, type: "yellow", teamCode: "ARG", scorerId: "alexis-mac-allister" },
    { minute: 90, type: "goal", teamCode: "ARG", scorerId: "lautaro-martinez", assistId: "giovani-lo-celso" },
  ],
};

const PLAYERS_BY_TEAM = new Map<string, Player[]>();
for (const player of PLAYERS) {
  const list = PLAYERS_BY_TEAM.get(player.teamCode) ?? [];
  list.push(player);
  PLAYERS_BY_TEAM.set(player.teamCode, list);
}

function createBaseStats(
  player: Player,
  fixtureId: string,
  minute: number,
): PlayerMatchStats {
  const inactive = player.status === "lesionado" || player.status === "suspendido";
  const effectiveMinute = inactive ? 0 : minute;
  const recFactor = player.position === "MED" || player.position === "DEF" ? 5 : 2;
  const ballRecoveries = Math.floor((effectiveMinute / 90) * recFactor);
  const saves = player.position === "POR" ? Math.floor((effectiveMinute / 90) * 4) : 0;

  return {
    playerId: player.id,
    fixtureId,
    minutes: effectiveMinute,
    goals: 0,
    goalsOutsideBox: 0,
    assists: 0,
    cleanSheet: false,
    saves,
    penaltiesSaved: 0,
    penaltiesWon: 0,
    penaltiesConceded: 0,
    penaltiesMissed: 0,
    ballRecoveries,
    goalsConceded: 0,
    goalsConcededAfterRed: 0,
    ownGoals: 0,
    yellowCards: 0,
    redCard: 0,
    isMotm: false,
    rating: effectiveMinute > 0 ? 6.5 : undefined,
  };
}

function buildSnapshotAtMinute(
  fixture: MatchFixture,
  targetMinute: number,
): MatchFixture {
  const pairKey = `${fixture.homeTeam}-${fixture.awayTeam}`;
  const script =
    SCRIPTED_EVENTS_BY_PAIR[`${fixture.matchday}:${pairKey}`] ??
    SCRIPTED_EVENTS_BY_PAIR[pairKey] ??
    [];
  const homePlayers = PLAYERS_BY_TEAM.get(fixture.homeTeam) ?? [];
  const awayPlayers = PLAYERS_BY_TEAM.get(fixture.awayTeam) ?? [];

  const stats: Record<string, PlayerMatchStats> = {};
  for (const p of [...homePlayers, ...awayPlayers]) {
    stats[p.id] = createBaseStats(p, fixture.id, targetMinute);
  }

  let homeScore = 0;
  let awayScore = 0;
  const events: MatchEvent[] = [];
  const redAtMinute = new Map<string, number>();

  for (let i = 0; i < script.length; i += 1) {
    const ev = script[i];
    if (ev.minute > targetMinute) continue;

    if (ev.type === "red" && stats[ev.scorerId]) {
      stats[ev.scorerId].redCard = 1;
      stats[ev.scorerId].minutes = Math.min(stats[ev.scorerId].minutes, ev.minute);
      redAtMinute.set(ev.scorerId, ev.minute);
      events.push({
        id: `${fixture.id}-rep-${i}`,
        minute: ev.minute,
        type: "red",
        teamCode: ev.teamCode,
        playerId: ev.scorerId,
      });
      continue;
    }

    if (ev.type === "yellow" && stats[ev.scorerId]) {
      stats[ev.scorerId].yellowCards += 1;
      events.push({
        id: `${fixture.id}-rep-${i}`,
        minute: ev.minute,
        type: "yellow",
        teamCode: ev.teamCode,
        playerId: ev.scorerId,
      });
      continue;
    }

    if (ev.type === "penalty_saved" && stats[ev.scorerId]) {
      stats[ev.scorerId].penaltiesSaved += 1;
      stats[ev.scorerId].rating = (stats[ev.scorerId].rating ?? 6.5) + 1.0;
      events.push({
        id: `${fixture.id}-rep-${i}`,
        minute: ev.minute,
        type: "penalty_saved",
        teamCode: ev.teamCode,
        playerId: ev.scorerId,
      });
      continue;
    }

    if (ev.type === "penalty_missed" && stats[ev.scorerId]) {
      stats[ev.scorerId].penaltiesMissed += 1;
      events.push({
        id: `${fixture.id}-rep-${i}`,
        minute: ev.minute,
        type: "penalty_missed",
        teamCode: ev.teamCode,
        playerId: ev.scorerId,
      });
      continue;
    }

    if (ev.type === "own_goal") {
      const scoringTeam =
        ev.teamCode === fixture.homeTeam ? fixture.awayTeam : fixture.homeTeam;
      if (scoringTeam === fixture.homeTeam) homeScore += 1;
      else awayScore += 1;

      if (stats[ev.scorerId]) {
        stats[ev.scorerId].ownGoals += 1;
      }

      const concedingPlayers = PLAYERS_BY_TEAM.get(ev.teamCode) ?? [];
      for (const p of concedingPlayers) {
        const s = stats[p.id];
        if (!s || s.minutes === 0) continue;
        const redMin = redAtMinute.get(p.id);
        if (redMin !== undefined && ev.minute > redMin) {
          s.goalsConcededAfterRed += 1;
        } else {
          s.goalsConceded += 1;
        }
      }

      events.push({
        id: `${fixture.id}-rep-${i}`,
        minute: ev.minute,
        type: "own_goal",
        teamCode: ev.teamCode,
        playerId: ev.scorerId,
      });
      continue;
    }

    if (ev.type === "goal" || ev.type === "outside_goal") {
      if (ev.teamCode === fixture.homeTeam) homeScore += 1;
      else awayScore += 1;

      if (stats[ev.scorerId]) {
        stats[ev.scorerId].goals += 1;
        stats[ev.scorerId].rating = (stats[ev.scorerId].rating ?? 6.5) + 1.1;
        if (ev.type === "outside_goal") {
          stats[ev.scorerId].goalsOutsideBox += 1;
        }
      }
      if (ev.assistId && stats[ev.assistId]) {
        stats[ev.assistId].assists += 1;
        stats[ev.assistId].rating = (stats[ev.assistId].rating ?? 6.5) + 0.6;
      }

      // Actualizar goles recibidos de la defensa/arquero rival
      const concedingTeam =
        ev.teamCode === fixture.homeTeam ? fixture.awayTeam : fixture.homeTeam;
      const concedingPlayers = PLAYERS_BY_TEAM.get(concedingTeam) ?? [];
      for (const p of concedingPlayers) {
        const s = stats[p.id];
        if (!s || s.minutes === 0) continue;
        const redMin = redAtMinute.get(p.id);
        if (redMin !== undefined && ev.minute > redMin) {
          s.goalsConcededAfterRed += 1;
        } else {
          s.goalsConceded += 1;
        }
      }

      events.push({
        id: `${fixture.id}-rep-${i}`,
        minute: ev.minute,
        type: "goal",
        teamCode: ev.teamCode,
        playerId: ev.scorerId,
        outsideBox: ev.type === "outside_goal",
      });
    }
  }

  const status: MatchFixture["status"] =
    targetMinute >= 90 ? "finalizado" : targetMinute > 0 ? "en_vivo" : "proximo";

  // Marcar porteria a cero y MOTM al finalizar
  let bestPlayerId: string | null = null;
  let bestScore = -1;

  for (const p of [...homePlayers, ...awayPlayers]) {
    const s = stats[p.id];
    const teamConceded = p.teamCode === fixture.homeTeam ? awayScore : homeScore;
    if (s.minutes >= 60 && teamConceded === 0 && s.goalsConcededAfterRed === 0) {
      s.cleanSheet = true;
      s.rating = (s.rating ?? 6.5) + 0.7;
    }
    if (s.minutes > 0) {
      const ratingVal = s.rating ?? 6.5;
      if (ratingVal > bestScore) {
        bestScore = ratingVal;
        bestPlayerId = p.id;
      }
    }
  }

  if (status === "finalizado" && bestPlayerId && !fixture.motmLockedByOverride) {
    stats[bestPlayerId].isMotm = true;
  }

  // Conservar MOTM y goles fuera de area editados manualmente
  for (const [pid, prev] of Object.entries(fixture.playerStats)) {
    if (!stats[pid]) continue;
    if (fixture.motmLockedByOverride && prev.isMotm) {
      stats[pid].isMotm = true;
    }
    if (prev.goals === stats[pid].goals && prev.goals > 0) {
      stats[pid].goalsOutsideBox = Math.min(
        stats[pid].goals,
        prev.goalsOutsideBox,
      );
    }
  }

  return {
    ...fixture,
    status,
    minute: targetMinute,
    homeScore,
    awayScore,
    events,
    playerStats: stats,
  };
}

export function tickReplayLeague(league: LeagueState): LeagueState {
  const nextFixtures = league.fixtures.map((fixture) => {
    if (fixture.daySlot !== league.currentDaySlot) {
      return fixture;
    }
    if (fixture.status === "finalizado") {
      return fixture;
    }
    const nextMinute = Math.min(90, fixture.minute + 15);
    return buildSnapshotAtMinute(fixture, nextMinute);
  });

  return {
    ...league,
    fixtures: nextFixtures,
    updatedAt: new Date().toISOString(),
  };
}

export function advanceReplayDaySlot(league: LeagueState): LeagueState {
  const maxSlot = league.fixtures.reduce(
    (max, f) => (f.daySlot > max ? f.daySlot : max),
    1,
  );

  // Cerrar partidos pendientes del slot actual a 90' antes de abrir el siguiente dia
  const finalizedCurrentSlot = league.fixtures.map((fixture) => {
    if (fixture.daySlot === league.currentDaySlot && fixture.status !== "finalizado") {
      return buildSnapshotAtMinute(fixture, 90);
    }
    return fixture;
  });

  const nextSlot = Math.min(maxSlot, league.currentDaySlot + 1);
  return {
    ...league,
    currentDaySlot: nextSlot,
    fixtures: finalizedCurrentSlot,
    updatedAt: new Date().toISOString(),
  };
}

export function resetReplayCurrentMatchday(league: LeagueState): LeagueState {
  const resetFixtures = league.fixtures.map((fixture) => ({
    ...fixture,
    status: "proximo" as const,
    minute: 0,
    homeScore: 0,
    awayScore: 0,
    wentToExtraTime: false,
    motmLockedByOverride: false,
    events: [],
    playerStats: {},
  }));

  const resetManagers = league.managers.map((m) => ({
    ...m,
    manualActionLockedAutosubs: false,
    captainSwitchesThisRound: 0,
  }));

  return {
    ...league,
    currentDaySlot: 1,
    fixtures: resetFixtures,
    managers: resetManagers,
    updatedAt: new Date().toISOString(),
  };
}
