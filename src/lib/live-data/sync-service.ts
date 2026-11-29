import { finalizeMatchday } from "../fantasy-logic";
import { getLeagueState, saveLeagueState } from "../server/league-repo";
import type { LeagueState, LiveMode, SyncMeta } from "../../types/fantasy";
import { ApiFootballProvider } from "./api-football";
import {
  advanceReplayDaySlot,
  resetReplayCurrentMatchday,
  tickReplayLeague,
} from "./mock-replay";

export type LiveSubscriber = (encodedEvent: string) => void;

interface SyncCoordinatorState {
  subscribers: Set<LiveSubscriber>;
  replayTimer: ReturnType<typeof setInterval> | null;
  apiPollTimer: ReturnType<typeof setInterval> | null;
  meta: SyncMeta;
}

const globalForSync = globalThis as unknown as {
  __pitchquantSyncCoordinator?: SyncCoordinatorState;
};

const apiProvider = new ApiFootballProvider();

const coordinator: SyncCoordinatorState =
  globalForSync.__pitchquantSyncCoordinator ??
  (globalForSync.__pitchquantSyncCoordinator = {
    subscribers: new Set<LiveSubscriber>(),
    replayTimer: null,
    apiPollTimer: null,
    meta: {
      mode: "replay",
      lastSyncedAt: null,
      replayRunning: false,
      apiKeyConfigured: Boolean(process.env.API_FOOTBALL_KEY?.trim()),
      apiQuotaRemaining: null,
      message: "Listo para iniciar Replay en vivo o conectar API-Football v3.",
    },
  });

export function getSyncMeta(leagueMode?: LiveMode): SyncMeta {
  return {
    ...coordinator.meta,
    mode: leagueMode ?? coordinator.meta.mode,
    apiKeyConfigured: Boolean(process.env.API_FOOTBALL_KEY?.trim()),
    replayRunning: coordinator.replayTimer !== null,
  };
}

export function subscribeToLiveUpdates(subscriber: LiveSubscriber): () => void {
  coordinator.subscribers.add(subscriber);
  ensureApiPollingIfNeeded();
  return () => {
    coordinator.subscribers.delete(subscriber);
    if (coordinator.subscribers.size === 0 && coordinator.apiPollTimer) {
      clearInterval(coordinator.apiPollTimer);
      coordinator.apiPollTimer = null;
    }
  };
}

export function broadcastLeagueSnapshot(
  league: LeagueState,
  metaOverride?: Partial<SyncMeta>,
): void {
  if (metaOverride) {
    coordinator.meta = { ...coordinator.meta, ...metaOverride };
  }
  const payload = JSON.stringify({
    league,
    meta: getSyncMeta(league.liveMode),
  });
  const sseFrame = `event: update\ndata: ${payload}\n\n`;
  for (const subscriber of coordinator.subscribers) {
    try {
      subscriber(sseFrame);
    } catch {
      coordinator.subscribers.delete(subscriber);
    }
  }
}

export function stopReplayTimer(): void {
  if (coordinator.replayTimer) {
    clearInterval(coordinator.replayTimer);
    coordinator.replayTimer = null;
  }
}

function ensureApiPollingIfNeeded(): void {
  if (coordinator.subscribers.size === 0) return;
  if (coordinator.apiPollTimer) return;

  coordinator.apiPollTimer = setInterval(async () => {
    try {
      const league = await getLeagueState();
      if (league.liveMode !== "api-football") return;
      const hasLiveFixtures = league.fixtures.some((f) => f.status === "en_vivo");
      if (!hasLiveFixtures) return;
      await runApiFootballSync();
    } catch {
      // Silenciar fallo transitorio en polling de fondo
    }
  }, 60_000);
}

export async function runApiFootballSync(): Promise<{
  league: LeagueState;
  meta: SyncMeta;
}> {
  const current = await getLeagueState();
  const result = await apiProvider.syncMatchday(current);
  const nextLeague: LeagueState = {
    ...current,
    fixtures: result.fixtures,
    updatedAt: new Date().toISOString(),
  };
  await saveLeagueState(nextLeague);
  coordinator.meta = {
    ...result.meta,
    replayRunning: coordinator.replayTimer !== null,
  };
  broadcastLeagueSnapshot(nextLeague);
  return { league: nextLeague, meta: getSyncMeta(nextLeague.liveMode) };
}

export async function startReplayLoop(): Promise<{
  league: LeagueState;
  meta: SyncMeta;
}> {
  stopReplayTimer();
  const ticked = tickReplayLeague(await getLeagueState());
  const saved = await saveLeagueState({ ...ticked, liveMode: "replay" });

  coordinator.replayTimer = setInterval(async () => {
    try {
      const latest = await getLeagueState();
      if (latest.liveMode !== "replay") {
        stopReplayTimer();
        return;
      }

      const slotFixtures = latest.fixtures.filter(
        (f) => f.daySlot === latest.currentDaySlot,
      );
      const allSlotDone = slotFixtures.every((f) => f.status === "finalizado");
      if (allSlotDone) {
        stopReplayTimer();
        broadcastLeagueSnapshot(latest, {
          replayRunning: false,
          lastSyncedAt: new Date().toISOString(),
          message: `Día ${latest.currentDaySlot} finalizado. Puedes cambiar capitán/suplentes antes de abrir el siguiente día.`,
        });
        return;
      }

      const next = tickReplayLeague(latest);
      const persisted = await saveLeagueState(next);
      broadcastLeagueSnapshot(persisted, {
        mode: "replay",
        replayRunning: true,
        lastSyncedAt: new Date().toISOString(),
        message: `Replay en vivo · Día ${persisted.currentDaySlot} en juego`,
      });
    } catch {
      stopReplayTimer();
    }
  }, 3500);

  broadcastLeagueSnapshot(saved, {
    mode: "replay",
    replayRunning: true,
    lastSyncedAt: new Date().toISOString(),
    message: `Replay iniciado · Día ${saved.currentDaySlot}`,
  });

  return { league: saved, meta: getSyncMeta("replay") };
}

export async function handleLiveAction(
  action:
    | "replay_start"
    | "replay_pause"
    | "replay_tick"
    | "replay_next_day"
    | "replay_reset"
    | "api_sync"
    | "set_mode"
    | "finalize_matchday",
  mode?: LiveMode,
): Promise<{ league: LeagueState; meta: SyncMeta }> {
  const current = await getLeagueState();

  if (action === "set_mode" && mode) {
    if (mode !== "replay") {
      stopReplayTimer();
    }
    const updated = await saveLeagueState({ ...current, liveMode: mode });
    const msg =
      mode === "api-football"
        ? "Modo API-Football v3 seleccionado."
        : mode === "manual"
          ? "Modo Comisionado manual activo."
          : "Modo Replay en vivo activo.";
    broadcastLeagueSnapshot(updated, { mode, message: msg });
    return { league: updated, meta: getSyncMeta(mode) };
  }

  if (action === "replay_start") {
    return startReplayLoop();
  }

  if (action === "replay_pause") {
    stopReplayTimer();
    broadcastLeagueSnapshot(current, {
      replayRunning: false,
      message: "Replay pausado.",
    });
    return { league: current, meta: getSyncMeta(current.liveMode) };
  }

  if (action === "replay_tick") {
    const next = tickReplayLeague({ ...current, liveMode: "replay" });
    const saved = await saveLeagueState(next);
    broadcastLeagueSnapshot(saved, {
      mode: "replay",
      lastSyncedAt: new Date().toISOString(),
      message: `Avance +15' en Día ${saved.currentDaySlot}.`,
    });
    return { league: saved, meta: getSyncMeta("replay") };
  }

  if (action === "replay_next_day") {
    stopReplayTimer();
    const next = advanceReplayDaySlot({ ...current, liveMode: "replay" });
    const saved = await saveLeagueState(next);
    broadcastLeagueSnapshot(saved, {
      mode: "replay",
      replayRunning: false,
      lastSyncedAt: new Date().toISOString(),
      message: `Día ${saved.currentDaySlot} listo. Ventana abierta para cambios de capitán y sustituciones.`,
    });
    return { league: saved, meta: getSyncMeta("replay") };
  }

  if (action === "replay_reset") {
    stopReplayTimer();
    const next = resetReplayCurrentMatchday(current);
    const saved = await saveLeagueState(next);
    broadcastLeagueSnapshot(saved, {
      replayRunning: false,
      lastSyncedAt: new Date().toISOString(),
      message: `Jornada ${saved.currentMatchday} reiniciada.`,
    });
    return { league: saved, meta: getSyncMeta(saved.liveMode) };
  }

  if (action === "finalize_matchday") {
    stopReplayTimer();
    const next = finalizeMatchday(current);
    const saved = await saveLeagueState(next);
    broadcastLeagueSnapshot(saved, {
      replayRunning: false,
      lastSyncedAt: new Date().toISOString(),
      message: `Jornada cerrada. Bienvenidos a la Jornada ${saved.currentMatchday}.`,
    });
    return { league: saved, meta: getSyncMeta(saved.liveMode) };
  }

  return runApiFootballSync();
}
