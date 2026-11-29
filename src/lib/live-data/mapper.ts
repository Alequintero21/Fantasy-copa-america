import { PLAYERS, TEAMS } from "../../data/copa-america";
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
    status: {
      short: string;
      elapsed: number | null;
    };
    venue?: {
      name?: string | null;
    };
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

function normalizeName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim();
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
  const normalizedTarget = normalizeName(apiPlayerName);
  const teamRoster = TEAM_PLAYER_NAME_INDEX.get(teamCode) ?? [];

  for (const candidate of teamRoster) {
    const normFull = normalizeName(candidate.name);
    const normShort = normalizeName(candidate.shortName);
    if (
      normFull === normalizedTarget ||
      normShort === normalizedTarget ||
      normFull.includes(normalizedTarget) ||
      normalizedTarget.includes(normFull.split(" ").pop() ?? "")
    ) {
      return candidate;
    }
  }
  return undefined;
}

export function mapApiStatus(shortStatus: string): MatchStatus {
  const s = shortStatus.toUpperCase();
  if (["FT", "AET", "PEN"].includes(s)) return "finalizado";
  if (["1H", "HT", "2H", "ET", "BT", "P", "LIVE"].includes(s)) return "en_vivo";
  return "proximo";
}

export function mapApiFootballFixtureToMatchFixture(
  apiFixture: ApiFootballFixtureItem,
  apiEvents: ApiFootballEventItem[],
  apiPlayerGroups: ApiFootballPlayerEntry[],
  existingFixture: MatchFixture,
): MatchFixture {
  const status = mapApiStatus(apiFixture.fixture.status.short);
  const homeScore = apiFixture.goals.home ?? 0;
  const awayScore = apiFixture.goals.away ?? 0;
  const minute = apiFixture.fixture.status.elapsed ?? (status === "finalizado" ? 90 : 0);

  const playerStats: Record<string, PlayerMatchStats> = {};
  const redCardMinutes = new Map<string, number>();
  const ownGoalsByPlayer = new Map<string, number>();
  const events: MatchEvent[] = [];

  // Analizar eventos primero para detectar autogoles y minuto de tarjeta roja
  apiEvents.forEach((ev, idx) => {
    const evTeamCode =
      API_TEAM_ID_TO_CODE.get(ev.team.id) ?? existingFixture.homeTeam;
    const localPlayer = resolveLocalPlayer(
      ev.player.id,
      ev.player.name,
      evTeamCode,
    );
    const evMin = ev.time.elapsed ?? 0;
    const detailLower = ev.detail.toLowerCase();

    if (ev.type === "Goal" && detailLower.includes("own goal")) {
      if (localPlayer) {
        ownGoalsByPlayer.set(
          localPlayer.id,
          (ownGoalsByPlayer.get(localPlayer.id) ?? 0) + 1,
        );
      }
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
      events.push({
        id: `${existingFixture.id}-ev-${idx}`,
        minute: evMin,
        type: "goal",
        teamCode: evTeamCode,
        playerId: localPlayer?.id ?? ev.player.name ?? "unknown",
        detail: ev.assist?.name ? `Asist: ${ev.assist.name}` : ev.player.name ?? undefined,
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

  // Calcular goles recibidos post-expulsion por jugador expulsado
  const goalsAfterRedByPlayer = new Map<string, number>();
  for (const [playerId, redMinute] of redCardMinutes.entries()) {
    const player = PLAYERS.find((p) => p.id === playerId);
    if (!player) continue;
    let extraConceded = 0;
    for (const ev of apiEvents) {
      const evMin = ev.time.elapsed ?? 0;
      const evTeamCode = API_TEAM_ID_TO_CODE.get(ev.team.id);
      if (
        ev.type === "Goal" &&
        evMin > redMinute &&
        evTeamCode &&
        evTeamCode !== player.teamCode
      ) {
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
      const parsedRating = stat.games?.rating ? Number.parseFloat(stat.games.rating) : NaN;
      const rating = Number.isFinite(parsedRating) ? parsedRating : undefined;

      const prevOverride = existingFixture.playerStats[localPlayer.id];
      const yellowCards = stat.cards?.yellow ?? 0;
      const redCard = stat.cards?.red ?? 0;
      const conceded = stat.goals?.conceded ?? teamGoalsConceded;
      const afterRed = goalsAfterRedByPlayer.get(localPlayer.id) ?? 0;

      const nextStat: PlayerMatchStats = {
        playerId: localPlayer.id,
        fixtureId: existingFixture.id,
        minutes,
        goals: stat.goals?.total ?? 0,
        goalsOutsideBox: prevOverride?.goalsOutsideBox ?? 0,
        assists: stat.goals?.assists ?? 0,
        cleanSheet: minutes >= 60 && teamGoalsConceded === 0,
        saves: stat.goals?.saves ?? 0,
        penaltiesSaved: stat.penalty?.saved ?? 0,
        penaltiesWon: stat.penalty?.won ?? 0,
        penaltiesConceded: stat.penalty?.commited ?? stat.penalty?.committed ?? 0,
        penaltiesMissed: stat.penalty?.missed ?? 0,
        ballRecoveries:
          (stat.tackles?.total ?? 0) + (stat.tackles?.interceptions ?? 0),
        goalsConceded: Math.max(0, conceded - afterRed),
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
  if (status === "finalizado" && !existingFixture.motmLockedByOverride && bestRatedPlayerId) {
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
    stadium: apiFixture.fixture.venue?.name || existingFixture.stadium,
    events,
    playerStats,
  };
}
