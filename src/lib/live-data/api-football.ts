import { TEAMS } from "../../data/copa-america";
import type { LeagueState, MatchFixture, SyncMeta } from "../../types/fantasy";
import {
  mapApiFootballFixtureToMatchFixture,
  type ApiFootballEventItem,
  type ApiFootballFixtureItem,
  type ApiFootballPlayerEntry,
} from "./mapper";
import type { MatchDataProvider, SyncResult } from "./provider";

const API_BASE = "https://v3.football.api-sports.io";
const COPA_AMERICA_LEAGUE_ID = 9;
const POST_MATCH_WINDOW_MS = 30 * 60 * 1000;

interface ApiCacheState {
  lastFetchedAt: number;
  quotaRemaining: number | null;
  finalizedAtByFixture: Map<string, number>;
}

const globalForApi = globalThis as unknown as {
  __pitchquantApiFootballCache?: ApiCacheState;
};

const apiCache: ApiCacheState =
  globalForApi.__pitchquantApiFootballCache ??
  (globalForApi.__pitchquantApiFootballCache = {
    lastFetchedAt: 0,
    quotaRemaining: null,
    finalizedAtByFixture: new Map<string, number>(),
  });

async function fetchApiFootball<T>(
  path: string,
  apiKey: string,
): Promise<{ data: T | null; remaining: number | null; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: {
        "x-apisports-key": apiKey,
      },
      cache: "no-store",
    });

    const remainingHeader = res.headers.get("x-ratelimit-requests-remaining");
    const remaining = remainingHeader
      ? Number.parseInt(remainingHeader, 10)
      : null;
    if (remaining !== null && Number.isFinite(remaining)) {
      apiCache.quotaRemaining = remaining;
    }

    if (!res.ok) {
      return {
        data: null,
        remaining: apiCache.quotaRemaining,
        error: `API-Football respondió HTTP ${res.status}`,
      };
    }

    const json = (await res.json()) as {
      response?: T;
      errors?: Record<string, string> | string[];
    };
    const hasErrors = Array.isArray(json.errors)
      ? json.errors.length > 0
      : Boolean(json.errors && Object.keys(json.errors).length > 0);

    if (hasErrors) {
      return {
        data: null,
        remaining: apiCache.quotaRemaining,
        error: "Límite o error reportado por API-Football",
      };
    }

    return {
      data: json.response ?? null,
      remaining: apiCache.quotaRemaining,
    };
  } catch (err) {
    return {
      data: null,
      remaining: apiCache.quotaRemaining,
      error:
        err instanceof Error ? err.message : "Error de red con API-Football",
    };
  }
}

function matchesStageRound(
  round: string | null | undefined,
  localFixture: MatchFixture,
): boolean {
  if (!round) return true;
  const r = round.toLowerCase();
  if (localFixture.stage === "grupos") return r.includes("group");
  if (localFixture.stage === "cuartos") return r.includes("quarter");
  if (localFixture.stage === "semis") return r.includes("semi");
  if (localFixture.isThirdPlace) {
    return r.includes("3rd") || r.includes("third");
  }
  return r.includes("final") && !r.includes("quarter") && !r.includes("semi");
}

function selectMatchingRemoteFixture(
  localFixture: MatchFixture,
  remoteList: ApiFootballFixtureItem[],
): ApiFootballFixtureItem | undefined {
  if (localFixture.apiFootballFixtureId) {
    const byId = remoteList.find(
      (item) => item.fixture.id === localFixture.apiFootballFixtureId,
    );
    if (byId) return byId;
  }

  const pairCandidates = remoteList.filter((item) => {
    const home = Object.values(TEAMS).find(
      (t) => t.apiFootballTeamId === item.teams.home.id,
    )?.code;
    const away = Object.values(TEAMS).find(
      (t) => t.apiFootballTeamId === item.teams.away.id,
    )?.code;
    return (
      home === localFixture.homeTeam && away === localFixture.awayTeam
    );
  });

  if (pairCandidates.length === 0) return undefined;
  return (
    pairCandidates.find((item) =>
      matchesStageRound(item.league?.round, localFixture),
    ) ?? pairCandidates[0]
  );
}

export class ApiFootballProvider implements MatchDataProvider {
  getMode() {
    return "api-football" as const;
  }

  async syncMatchday(
    league: LeagueState,
    options?: { forceRefresh?: boolean },
  ): Promise<SyncResult> {
    const apiKey = process.env.API_FOOTBALL_KEY?.trim() ?? "";
    const season = process.env.API_FOOTBALL_SEASON?.trim() || "2024";
    const forceRefresh = options?.forceRefresh ?? false;

    if (!apiKey) {
      const meta: SyncMeta = {
        mode: "api-football",
        lastSyncedAt: null,
        replayRunning: false,
        apiKeyConfigured: false,
        apiQuotaRemaining: null,
        message:
          "Falta API_FOOTBALL_KEY en .env.local. Puedes probar hoy con Replay en vivo o Comisionado manual.",
      };
      return { fixtures: league.fixtures, meta };
    }

    const now = Date.now();
    if (!forceRefresh && now - apiCache.lastFetchedAt < 45_000) {
      return {
        fixtures: league.fixtures,
        meta: {
          mode: "api-football",
          lastSyncedAt: new Date(apiCache.lastFetchedAt).toISOString(),
          replayRunning: false,
          apiKeyConfigured: true,
          apiQuotaRemaining: apiCache.quotaRemaining,
          message:
            "Caché activa (<45s) para cuidar tu cuota diaria de API-Football.",
        },
      };
    }

    const fixturesResp = await fetchApiFootball<ApiFootballFixtureItem[]>(
      `/fixtures?league=${COPA_AMERICA_LEAGUE_ID}&season=${encodeURIComponent(season)}`,
      apiKey,
    );

    if (!fixturesResp.data) {
      return {
        fixtures: league.fixtures,
        meta: {
          mode: "api-football",
          lastSyncedAt: new Date().toISOString(),
          replayRunning: false,
          apiKeyConfigured: true,
          apiQuotaRemaining: fixturesResp.remaining,
          message:
            fixturesResp.error ??
            "No se pudieron obtener partidos de API-Football.",
        },
      };
    }

    apiCache.lastFetchedAt = now;
    const remoteItems = fixturesResp.data;

    const updatedFixtures: MatchFixture[] = [];
    for (const localFixture of league.fixtures) {
      const remote = selectMatchingRemoteFixture(localFixture, remoteItems);
      const finalizedAt = apiCache.finalizedAtByFixture.get(localFixture.id);
      const isFrozen =
        !forceRefresh &&
        finalizedAt !== undefined &&
        now - finalizedAt > POST_MATCH_WINDOW_MS;

      if (!remote || isFrozen) {
        updatedFixtures.push(localFixture);
        continue;
      }

      const [eventsResp, playersResp] = await Promise.all([
        fetchApiFootball<ApiFootballEventItem[]>(
          `/fixtures/events?fixture=${remote.fixture.id}`,
          apiKey,
        ),
        fetchApiFootball<ApiFootballPlayerEntry[]>(
          `/fixtures/players?fixture=${remote.fixture.id}`,
          apiKey,
        ),
      ]);

      const mapped = mapApiFootballFixtureToMatchFixture(
        remote,
        eventsResp.data ?? [],
        playersResp.data ?? [],
        localFixture,
      );

      if (mapped.status === "finalizado") {
        if (!apiCache.finalizedAtByFixture.has(localFixture.id)) {
          apiCache.finalizedAtByFixture.set(localFixture.id, now);
        }
      } else {
        apiCache.finalizedAtByFixture.delete(localFixture.id);
      }

      updatedFixtures.push(mapped);
    }

    return {
      fixtures: updatedFixtures,
      meta: {
        mode: "api-football",
        lastSyncedAt: new Date(now).toISOString(),
        replayRunning: false,
        apiKeyConfigured: true,
        apiQuotaRemaining: apiCache.quotaRemaining,
        message: "Sincronizado con API-Football v3 (Copa América League 9).",
      },
    };
  }
}
