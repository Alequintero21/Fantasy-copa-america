import { PLAYERS, TEAMS } from "../../data/copa-america";
import { normalizeSearchText } from "../fantasy-logic";
import type {
  MatchEvent,
  MatchFixture,
  MatchStatus,
  Player,
  PlayerMatchStats,
} from "../../types/fantasy";

export interface ApiFootballFixtureItem {
  fixture: {
    id: number;
    timestamp?: number | null;
    status: {
      short: string;
      elapsed: number | null;
    };
    venue?: {
      name?: string | null;
    };
  };
  league?: {
    round?: string | null;
  };
  teams: {
    home: { id: number; name: string };
    away: { id: number; name: string };
  };
  goals: {
    home: number | null;
    away: number | null;
  };
}

export interface ApiFootballEventItem {
  time: { elapsed: number | null; extra?: number | null };
  team: { id: number; name: string };
  player: { id: number | null; name: string | null };
  assist?: { id: number | null; name: string | null };
  type: string;
  detail: string;
  comments?: string | null;
}

export interface ApiFootballPlayerEntry {
  team: { id: number; name: string };
  players: Array<{
    player: { id: number; name: string };
    statistics: Array<{
      games?: {
        minutes?: number | null;
        rating?: string | null;
      };
      goals?: {
        total?: number | null;
        conceded?: number | null;
        assists?: number | null;
        saves?: number | null;
      };
      tackles?: {
        total?: number | null;
        interceptions?: number | null;
      };
      cards?: {
        yellow?: number | null;
        red?: number | null;
      };
      penalty?: {
        won?: number | null;
        commited?: number | null;
        committed?: number | null;
        missed?: number | null;
        saved?: number | null;
      };
    }>;
  }>;
}

const API_TEAM_ID_TO_CODE = new Map<number, string>(
  Object.values(TEAMS).map((team) => [team.apiFootballTeamId, team.code]),
);

const API_PLAYER_ID_MAP = new Map<number, Player>();
const TEAM_PLAYER_NAME_INDEX = new Map<string, Player[]>();

for (const player of PLAYERS) {
  if (typeof player.apiFootballId === "number") {
    API_PLAYER_ID_MAP.set(player.apiFootballId, player);
  }
  const existing = TEAM_PLAYER_NAME_INDEX.get(player.teamCode) ?? [];
  existing.push(player);
  TEAM_PLAYER_NAME_INDEX.set(player.teamCode, existing);
}

export function resolveLocalPlayer(
  apiPlayerId: number | null | undefined,
  apiPlayerName: string | null | undefined,
  teamCode: string | undefined,
): Player | undefined {
  if (typeof apiPlayerId === "number") {
    const direct = API_PLAYER_ID_MAP.get(apiPlayerId);
    if (direct && (!teamCode || direct.teamCode === teamCode)) {
      return direct;
    }
  }

  if (!apiPlayerName || !teamCode) return undefined;
  const normalizedTarget = normalizeSearchText(apiPlayerName);
  if (!normalizedTarget) return undefined;

  const teamRoster = TEAM_PLAYER_NAME_INDEX.get(teamCode) ?? [];

  // 1. Coincidencia exacta por nombre completo o corto
  for (const candidate of teamRoster) {
    const normFull = normalizeSearchText(candidate.name);
    const normShort = normalizeSearchText(candidate.shortName);
    if (normFull === normalizedTarget || normShort === normalizedTarget) {
      return candidate;
    }
  }

  // 2. Coincidencia por inicial + apellido (ej. "E. Martinez" vs "Emiliano Martinez")
  const targetTokens = normalizedTarget.split(/\s+/);
  if (targetTokens.length >= 2 && targetTokens[0].length === 1) {
    const targetInitial = targetTokens[0];
    const targetSurname = targetTokens.slice(1).join(" ");
    const initialMatches = teamRoster.filter((candidate) => {
      const tokens = normalizeSearchText(candidate.name).split(/\s+/);
      if (tokens.length < 2) return false;
      const candSurname = tokens.slice(1).join(" ");
      const candLast = tokens[tokens.length - 1];
      return (
        tokens[0].startsWith(targetInitial) &&
        (candSurname === targetSurname || candLast === targetSurname)
      );
    });
    if (initialMatches.length === 1) {
      return initialMatches[0];
    }
  }

  // 3. Coincidencia por apellido SOLO si es unico en el plantel de esa seleccion
  const targetLast = targetTokens[targetTokens.length - 1];
  const targetFirst = targetTokens.length > 1 ? targetTokens[0] : null;
  const surnameMatches = teamRoster.filter((candidate) => {
    const tokens = normalizeSearchText(candidate.name).split(/\s+/);
    const candLast = tokens[tokens.length - 1];
    if (candLast !== targetLast) return false;
    if (targetFirst && targetFirst.length > 1 && !tokens[0].startsWith(targetFirst)) {
      return false;
    }
    return true;
  });

  if (surnameMatches.length === 1) {
    return surnameMatches[0];
  }

  return undefined;
}

export function mapApiStatus(shortStatus: string): MatchStatus {
  const s = shortStatus.toUpperCase();
  if (["FT", "AET", "PEN"].includes(s)) return "finalizado";
  if (["1H", "HT", "2H", "ET", "BT", "P", "LIVE"].includes(s)) return "en_vivo";
  if (["SUSP", "INT"].includes(s)) return "suspendido";
  if (["PST", "CANC", "ABD"].includes(s)) return "pospuesto";
  return "proximo";
}

function isShootoutEvent(
  ev: ApiFootballEventItem,
  shortStatus: string,
): boolean {
  const comments = ev.comments?.toLowerCase() ?? "";
  const detail = ev.detail?.toLowerCase() ?? "";
  if (comments.includes("shootout") || detail.includes("shootout")) {
    return true;
  }
  return shortStatus.toUpperCase() === "P" && (ev.time.elapsed ?? 0) >= 120;
}

export function mapApiFootballFixtureToMatchFixture(
  apiFixture: ApiFootballFixtureItem,
  apiEvents: ApiFootballEventItem[],
  apiPlayerGroups: ApiFootballPlayerEntry[],
  existingFixture: MatchFixture,
): MatchFixture {
  const shortStatus = apiFixture.fixture.status.short.toUpperCase();
  const status = mapApiStatus(shortStatus);
  const homeScore = apiFixture.goals.home ?? 0;
  const awayScore = apiFixture.goals.away ?? 0;
  const minute =
    apiFixture.fixture.status.elapsed ?? (status === "finalizado" ? 90 : 0);
  const wentToExtraTime = ["AET", "ET", "PEN", "P", "BT"].includes(shortStatus);

  const playerStats: Record<string, PlayerMatchStats> = {};
  const redCardMinutes = new Map<string, number>();
  const ownGoalsByPlayer = new Map<string, number>();
  const subInMinute = new Map<string, number>();
  const subOutMinute = new Map<string, number>();
  const regularTimeGoals: Array<{ minute: number; teamCode: string }> = [];
  const events: MatchEvent[] = [];

  // Analizar eventos primero (filtrando tanda de penales)
  apiEvents.forEach((ev, idx) => {
    if (isShootoutEvent(ev, shortStatus)) {
      return;
    }

    const evTeamCode =
      API_TEAM_ID_TO_CODE.get(ev.team.id) ?? existingFixture.homeTeam;
    const localPlayer = resolveLocalPlayer(
      ev.player.id,
      ev.player.name,
      evTeamCode,
    );
    const evMin = ev.time.elapsed ?? 0;
    const detailLower = ev.detail.toLowerCase();

    if (ev.type === "subst") {
      if (localPlayer && !subOutMinute.has(localPlayer.id)) {
        subOutMinute.set(localPlayer.id, evMin);
      }
      const incoming = resolveLocalPlayer(
        ev.assist?.id,
        ev.assist?.name,
        evTeamCode,
      );
      if (incoming && !subInMinute.has(incoming.id)) {
        subInMinute.set(incoming.id, evMin);
      }
      return;
    }

    if (ev.type === "Goal" && detailLower.includes("own goal")) {
      if (localPlayer) {
        ownGoalsByPlayer.set(
          localPlayer.id,
          (ownGoalsByPlayer.get(localPlayer.id) ?? 0) + 1,
        );
      }
      regularTimeGoals.push({ minute: evMin, teamCode: evTeamCode });
      events.push({
        id: `${existingFixture.id}-ev-${idx}`,
        minute: evMin,
        type: "own_goal",
        teamCode: evTeamCode,
        playerId: localPlayer?.id ?? ev.player.name ?? "unknown",
        detail: ev.player.name ?? undefined,
      });
      return;
    }

    if (ev.type === "Goal") {
      regularTimeGoals.push({ minute: evMin, teamCode: evTeamCode });
      events.push({
        id: `${existingFixture.id}-ev-${idx}`,
        minute: evMin,
        type: "goal",
        teamCode: evTeamCode,
        playerId: localPlayer?.id ?? ev.player.name ?? "unknown",
        detail: ev.assist?.name
          ? `Asist: ${ev.assist.name}`
          : ev.player.name ?? undefined,
      });
      return;
    }

    if (ev.type === "Card" && detailLower.includes("red")) {
      if (localPlayer && !redCardMinutes.has(localPlayer.id)) {
        redCardMinutes.set(localPlayer.id, evMin);
      }
      events.push({
        id: `${existingFixture.id}-ev-${idx}`,
        minute: evMin,
        type: "red",
        teamCode: evTeamCode,
        playerId: localPlayer?.id ?? ev.player.name ?? "unknown",
        detail: ev.player.name ?? undefined,
      });
      return;
    }

    if (ev.type === "Card" && detailLower.includes("yellow")) {
      events.push({
        id: `${existingFixture.id}-ev-${idx}`,
        minute: evMin,
        type: "yellow",
        teamCode: evTeamCode,
        playerId: localPlayer?.id ?? ev.player.name ?? "unknown",
        detail: ev.player.name ?? undefined,
      });
    }
  });

  // Calcular goles recibidos post-expulsion por jugador expulsado (solo en tiempo regular/prorroga)
  const goalsAfterRedByPlayer = new Map<string, number>();
  for (const [playerId, redMinute] of redCardMinutes.entries()) {
    const player = PLAYERS.find((p) => p.id === playerId);
    if (!player) continue;
    let extraConceded = 0;
    for (const goalEv of regularTimeGoals) {
      if (goalEv.minute > redMinute && goalEv.teamCode !== player.teamCode) {
        extraConceded += 1;
      }
    }
    goalsAfterRedByPlayer.set(playerId, extraConceded);
  }

  let bestRating = -1;
  let bestRatedPlayerId: string | null = null;

  for (const group of apiPlayerGroups) {
    const teamCode = API_TEAM_ID_TO_CODE.get(group.team.id);
    if (!teamCode) continue;

    const teamGoalsConceded =
      teamCode === existingFixture.homeTeam ? awayScore : homeScore;

    for (const entry of group.players) {
      const localPlayer = resolveLocalPlayer(
        entry.player.id,
        entry.player.name,
        teamCode,
      );
      if (!localPlayer) continue;

      const stat = entry.statistics[0];
      if (!stat) continue;

      const minutes = stat.games?.minutes ?? 0;
      const parsedRating = stat.games?.rating
        ? Number.parseFloat(stat.games.rating)
        : NaN;
      const rating = Number.isFinite(parsedRating) ? parsedRating : undefined;

      const prevOverride = existingFixture.playerStats[localPlayer.id];
      const yellowCards = stat.cards?.yellow ?? 0;
      const redCard = stat.cards?.red ?? 0;
      const afterRed = goalsAfterRedByPlayer.get(localPlayer.id) ?? 0;

      // Calcular goles recibidos en cancha considerando sustituciones cuando hay eventos de gol/cambio
      const enteredAt = subInMinute.get(localPlayer.id) ?? 0;
      const exitedAt =
        redCardMinutes.get(localPlayer.id) ??
        subOutMinute.get(localPlayer.id) ??
        (minute > 0 ? minute : 120);

      let concededOnPitch: number;
      if (regularTimeGoals.length > 0 && (subInMinute.has(localPlayer.id) || subOutMinute.has(localPlayer.id))) {
        concededOnPitch = regularTimeGoals.filter(
          (g) =>
            g.teamCode !== teamCode &&
            g.minute >= enteredAt &&
            g.minute <= exitedAt,
        ).length;
      } else {
        const rawConceded = stat.goals?.conceded ?? teamGoalsConceded;
        concededOnPitch = Math.max(0, rawConceded - afterRed);
      }

      const nextStat: PlayerMatchStats = {
        playerId: localPlayer.id,
        fixtureId: existingFixture.id,
        minutes,
        goals: stat.goals?.total ?? 0,
        goalsOutsideBox: prevOverride?.goalsOutsideBox ?? 0,
        assists: stat.goals?.assists ?? 0,
        cleanSheet: minutes >= 60 && concededOnPitch === 0 && afterRed === 0,
        saves: stat.goals?.saves ?? 0,
        penaltiesSaved: stat.penalty?.saved ?? 0,
        penaltiesWon: stat.penalty?.won ?? 0,
        penaltiesConceded:
          stat.penalty?.commited ?? stat.penalty?.committed ?? 0,
        penaltiesMissed: stat.penalty?.missed ?? 0,
        ballRecoveries:
          (stat.tackles?.total ?? 0) + (stat.tackles?.interceptions ?? 0),
        goalsConceded: concededOnPitch,
        goalsConcededAfterRed: afterRed,
        ownGoals: ownGoalsByPlayer.get(localPlayer.id) ?? 0,
        yellowCards,
        redCard,
        isMotm: existingFixture.motmLockedByOverride
          ? Boolean(prevOverride?.isMotm)
          : false,
        rating,
      };

      playerStats[localPlayer.id] = nextStat;

      if (rating !== undefined && rating > bestRating && minutes >= 30) {
        bestRating = rating;
        bestRatedPlayerId = localPlayer.id;
      }
    }
  }

  // Asignar MOTM por mayor rating al finalizar si no fue fijado por el comisionado
  if (
    status === "finalizado" &&
    !existingFixture.motmLockedByOverride &&
    bestRatedPlayerId
  ) {
    playerStats[bestRatedPlayerId] = {
      ...playerStats[bestRatedPlayerId],
      isMotm: true,
    };
  }

  return {
    ...existingFixture,
    apiFootballFixtureId: apiFixture.fixture.id,
    status,
    minute,
    homeScore,
    awayScore,
    wentToExtraTime,
    stadium: apiFixture.fixture.venue?.name || existingFixture.stadium,
    events,
    playerStats,
  };
}
