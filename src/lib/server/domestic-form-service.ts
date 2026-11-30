import { PLAYER_MAP } from "../../data/copa-america";
import { DOMESTIC_CLUBS } from "../../data/domestic-clubs";
import type {
  DomesticFormData,
  DomesticMatchRating,
  Player,
} from "../../types/fantasy";
import {
  buildSofascoreSearchUrl,
  computeAvgMatchRating,
  getBaselineDomesticForm,
  getDomesticFormLabel,
  ratingToDomesticStars,
} from "../domestic-form";
import { normalizeSearchText } from "../fantasy-logic";

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 3500;
const API_FOOTBALL_BASE = "https://v3.football.api-sports.io";

interface CacheEntry {
  data: DomesticFormData;
  expiresAt: number;
}

const globalForDomestic = globalThis as unknown as {
  __pitchquantDomesticFormCache?: Map<string, CacheEntry>;
};

const domesticFormCache: Map<string, CacheEntry> =
  globalForDomestic.__pitchquantDomesticFormCache ??
  (globalForDomestic.__pitchquantDomesticFormCache = new Map());

interface SofascoreSearchResponse {
  results?: Array<{
    type?: string;
    entity?: {
      id?: number;
      name?: string;
      team?: { name?: string };
    };
  }>;
}

interface SofascorePlayerResponse {
  player?: {
    id?: number;
    name?: string;
    team?: {
      name?: string;
      national?: boolean;
      primaryUniqueTournament?: { name?: string };
    };
  };
}

interface SofascoreEventsResponse {
  events?: Array<{
    id?: number;
    homeTeam?: { name?: string; shortName?: string; national?: boolean };
    awayTeam?: { name?: string; shortName?: string; national?: boolean };
    homeScore?: { current?: number };
    awayScore?: { current?: number };
    tournament?: {
      name?: string;
      uniqueTournament?: { name?: string };
    };
    playerStatistics?: {
      rating?: number;
    };
  }>;
}

interface ApiFootballPlayerResponse {
  response?: Array<{
    statistics?: Array<{
      team?: { name?: string };
      league?: { name?: string; type?: string };
      games?: { rating?: string | null; appearences?: number | null };
    }>;
  }>;
}

async function fetchJsonSafe<T>(
  url: string,
  headers: Record<string, string>,
): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function resolveSofascoreId(player: Player): Promise<number | null> {
  const seedId = DOMESTIC_CLUBS[player.id]?.sofascoreId;
  if (seedId) return seedId;

  const searchUrl = `https://api.sofascore.com/api/v1/search/players?q=${encodeURIComponent(player.name)}&page=0`;
  const searchData = await fetchJsonSafe<SofascoreSearchResponse>(searchUrl, {
    Accept: "application/json",
  });
  const results = searchData?.results;
  if (!Array.isArray(results) || results.length === 0) return null;

  const targetNorm = normalizeSearchText(player.name);
  const exact = results.find(
    (r) =>
      r.entity?.id &&
      r.entity.name &&
      normalizeSearchText(r.entity.name) === targetNorm,
  );
  if (exact?.entity?.id) return exact.entity.id;

  const firstPlayer = results.find((r) => r.type === "player" && r.entity?.id);
  return firstPlayer?.entity?.id ?? null;
}

async function fetchFromSofascore(
  player: Player,
  baseline: DomesticFormData,
): Promise<DomesticFormData | null> {
  if (process.env.DOMESTIC_FORM_LIVE === "false") {
    return null;
  }

  const sofascoreId = await resolveSofascoreId(player);
  if (!sofascoreId) return null;

  const [playerInfo, eventsData] = await Promise.all([
    fetchJsonSafe<SofascorePlayerResponse>(
      `https://api.sofascore.com/api/v1/player/${sofascoreId}`,
      { Accept: "application/json" },
    ),
    fetchJsonSafe<SofascoreEventsResponse>(
      `https://api.sofascore.com/api/v1/player/${sofascoreId}/events/last/0`,
      { Accept: "application/json" },
    ),
  ]);

  if (!playerInfo && !eventsData) return null;

  const rawEvents = eventsData?.events ?? [];
  const clubEvents = rawEvents.filter(
    (ev) => !ev.homeTeam?.national && !ev.awayTeam?.national,
  );
  const pool = clubEvents.length > 0 ? clubEvents : rawEvents;

  const extractedMatches: DomesticMatchRating[] = [];
  const clubNameFromProfile =
    playerInfo?.player?.team && !playerInfo.player.team.national
      ? playerInfo.player.team.name
      : undefined;
  const resolvedClub = clubNameFromProfile ?? baseline.clubName;

  for (const ev of pool) {
    const rating = ev.playerStatistics?.rating;
    if (typeof rating !== "number" || !Number.isFinite(rating) || rating <= 0) {
      continue;
    }

    const homeName = ev.homeTeam?.shortName ?? ev.homeTeam?.name ?? "LOC";
    const awayName = ev.awayTeam?.shortName ?? ev.awayTeam?.name ?? "VIS";
    const isHome =
      normalizeSearchText(ev.homeTeam?.name ?? "") ===
      normalizeSearchText(resolvedClub);
    const opponent = (isHome ? awayName : homeName).slice(0, 4).toUpperCase();

    const hScore = ev.homeScore?.current;
    const aScore = ev.awayScore?.current;
    let result: "G" | "E" | "P" | undefined;
    if (typeof hScore === "number" && typeof aScore === "number") {
      if (hScore === aScore) result = "E";
      else if (isHome) result = hScore > aScore ? "G" : "P";
      else result = aScore > hScore ? "G" : "P";
    }

    extractedMatches.push({
      opponent,
      rating: Math.round(rating * 10) / 10,
      result,
    });
    if (extractedMatches.length >= 5) break;
  }

  if (extractedMatches.length === 0) {
    return null;
  }

  const leagueFromProfile =
    playerInfo?.player?.team?.primaryUniqueTournament?.name ??
    pool[0]?.tournament?.uniqueTournament?.name ??
    pool[0]?.tournament?.name ??
    baseline.leagueName;

  const recentAvgRating = computeAvgMatchRating(
    extractedMatches,
    baseline.seasonRating,
  );
  const stars = ratingToDomesticStars(recentAvgRating);

  return {
    playerId: player.id,
    clubName: resolvedClub,
    leagueName: leagueFromProfile,
    seasonRating: recentAvgRating,
    recentAvgRating,
    stars,
    label: getDomesticFormLabel(stars),
    lastMatches: extractedMatches,
    source: "sofascore",
    sourceUrl: buildSofascoreSearchUrl(player.name, sofascoreId),
    updatedAt: new Date().toISOString(),
  };
}

async function fetchFromApiFootball(
  player: Player,
  baseline: DomesticFormData,
): Promise<DomesticFormData | null> {
  const apiKey = process.env.API_FOOTBALL_KEY;
  if (!apiKey || !player.apiFootballId) return null;

  const data = await fetchJsonSafe<ApiFootballPlayerResponse>(
    `${API_FOOTBALL_BASE}/players?id=${player.apiFootballId}&season=2024`,
    { "x-apisports-key": apiKey },
  );

  const statsList = data?.response?.[0]?.statistics;
  if (!Array.isArray(statsList) || statsList.length === 0) return null;

  const domesticEntry =
    statsList.find((s) => {
      const ratingNum = Number.parseFloat(s.games?.rating ?? "");
      return (
        Number.isFinite(ratingNum) &&
        ratingNum > 0 &&
        s.league?.type?.toLowerCase() === "league"
      );
    }) ??
    statsList.find((s) => {
      const ratingNum = Number.parseFloat(s.games?.rating ?? "");
      return Number.isFinite(ratingNum) && ratingNum > 0;
    });

  if (!domesticEntry) return null;

  const parsedRating = Number.parseFloat(domesticEntry.games?.rating ?? "");
  if (!Number.isFinite(parsedRating) || parsedRating <= 0) return null;

  const seasonRating = Math.round(parsedRating * 100) / 100;
  const stars = ratingToDomesticStars(seasonRating);

  return {
    ...baseline,
    clubName: domesticEntry.team?.name ?? baseline.clubName,
    leagueName: domesticEntry.league?.name ?? baseline.leagueName,
    seasonRating,
    recentAvgRating: seasonRating,
    stars,
    label: getDomesticFormLabel(stars),
    source: "api-football",
    updatedAt: new Date().toISOString(),
  };
}

export async function fetchDomesticFormForPlayer(
  playerId: string,
  options?: { forceRefresh?: boolean },
): Promise<DomesticFormData | null> {
  const player = PLAYER_MAP.get(playerId);
  if (!player) return null;

  const now = Date.now();
  const cached = domesticFormCache.get(playerId);
  if (cached && cached.expiresAt > now && !options?.forceRefresh) {
    return cached.data;
  }

  const baseline = getBaselineDomesticForm(playerId);

  const fromSofascore = await fetchFromSofascore(player, baseline);
  const resolved =
    fromSofascore ??
    (await fetchFromApiFootball(player, baseline)) ??
    baseline;

  domesticFormCache.set(playerId, {
    data: resolved,
    expiresAt: now + CACHE_TTL_MS,
  });

  return resolved;
}
