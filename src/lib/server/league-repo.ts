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
}

const globalForRepo = globalThis as unknown as {
  __pitchquantLeagueRepo?: GlobalRepoState;
};

const repoState: GlobalRepoState =
  globalForRepo.__pitchquantLeagueRepo ??
  (globalForRepo.__pitchquantLeagueRepo = {
    cachedLeague: null,
    writeLock: Promise.resolve(),
  });

function isValidLeagueState(data: unknown): data is LeagueState {
  if (!data || typeof data !== "object") return false;
  const obj = data as Partial<LeagueState>;
  return (
    obj.version === 2 &&
    typeof obj.leagueName === "string" &&
    Array.isArray(obj.managers) &&
    Array.isArray(obj.fixtures)
  );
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

  repoState.writeLock = repoState.writeLock.then(async () => {
    await mkdir(DATA_DIR, { recursive: true });
    const tmpPath = `${LEAGUE_FILE_PATH}.${Date.now()}.tmp`;
    await writeFile(tmpPath, JSON.stringify(normalized, null, 2), "utf8");
    await rename(tmpPath, LEAGUE_FILE_PATH);
  });

  await repoState.writeLock;
  return normalized;
}
