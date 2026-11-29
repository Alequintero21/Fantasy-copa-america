import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createDefaultLeagueState } from "../../data/copa-america";
import type { LeagueState } from "../../types/fantasy";

const DATA_DIR = process.env.VERCEL
  ? path.join(tmpdir(), "fantasy-copa-america")
  : path.join(process.cwd(), "data");
const LEAGUE_FILE_PATH = path.join(DATA_DIR, "league-state.json");

interface GlobalRepoState {
  cachedLeague: LeagueState | null;
  writeLock: Promise<void>;
  mutationLock: Promise<unknown>;
}

const globalForRepo = globalThis as unknown as {
  __pitchquantLeagueRepo?: GlobalRepoState;
};

const repoState: GlobalRepoState =
  globalForRepo.__pitchquantLeagueRepo ??
  (globalForRepo.__pitchquantLeagueRepo = {
    cachedLeague: null,
    writeLock: Promise.resolve(),
    mutationLock: Promise.resolve(),
  });

export function isValidLeagueState(data: unknown): data is LeagueState {
  if (!data || typeof data !== "object") return false;
  const obj = data as Partial<LeagueState>;
  if (
    obj.version !== 2 ||
    typeof obj.leagueName !== "string" ||
    !Array.isArray(obj.managers) ||
    obj.managers.length === 0 ||
    !Array.isArray(obj.fixtures) ||
    obj.fixtures.length === 0
  ) {
    return false;
  }
  return obj.managers.every(
    (m) =>
      Boolean(m) &&
      typeof m.id === "string" &&
      typeof m.managerName === "string" &&
      typeof m.teamName === "string" &&
      Array.isArray(m.starterIds) &&
      Array.isArray(m.benchIds),
  );
}

export function sanitizeLeagueForClient(league: LeagueState): LeagueState {
  return {
    ...league,
    managers: league.managers.map((m) => {
      const { pin, ...rest } = m;
      return {
        ...rest,
        hasPin: Boolean(pin || m.hasPin),
      };
    }),
  };
}

export async function getLeagueState(): Promise<LeagueState> {
  if (repoState.cachedLeague) {
    return repoState.cachedLeague;
  }

  try {
    const raw = await readFile(LEAGUE_FILE_PATH, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (isValidLeagueState(parsed)) {
      repoState.cachedLeague = parsed;
      return parsed;
    }
  } catch {
    // Si no existe o esta corrupto, inicializar estado por defecto
  }

  const initial = createDefaultLeagueState();
  await saveLeagueState(initial);
  return initial;
}

export async function saveLeagueState(next: LeagueState): Promise<LeagueState> {
  const normalized: LeagueState = {
    ...next,
    version: 2,
    updatedAt: new Date().toISOString(),
  };

  repoState.cachedLeague = normalized;

  const nextWrite = repoState.writeLock
    .catch(() => undefined)
    .then(async () => {
      await mkdir(DATA_DIR, { recursive: true });
      const tmpPath = `${LEAGUE_FILE_PATH}.${Date.now()}.tmp`;
      await writeFile(tmpPath, JSON.stringify(normalized, null, 2), "utf8");
      await rename(tmpPath, LEAGUE_FILE_PATH);
    });

  repoState.writeLock = nextWrite.catch(() => undefined);
  await nextWrite;
  return normalized;
}

export async function mutateLeagueState<T = undefined>(
  mutator: (
    current: LeagueState,
  ) =>
    | { league: LeagueState; save?: boolean; result?: T }
    | Promise<{ league: LeagueState; save?: boolean; result?: T }>,
): Promise<{ league: LeagueState; result?: T }> {
  const run = repoState.mutationLock
    .catch(() => undefined)
    .then(async () => {
      const current = await getLeagueState();
      const outcome = await mutator(current);
      if (outcome.save === false) {
        return { league: outcome.league, result: outcome.result };
      }
      const saved = await saveLeagueState(outcome.league);
      return { league: saved, result: outcome.result };
    });

  repoState.mutationLock = run.catch(() => undefined);
  return run;
}
