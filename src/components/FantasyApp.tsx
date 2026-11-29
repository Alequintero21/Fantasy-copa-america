"use client";

import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Edit3,
  Radio,
  Repeat2,
} from "lucide-react";
import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  PLAYER_MAP,
  STAGE_LABELS,
  TEAMS,
} from "../data/copa-america";
import {
  activateManagerChip,
  buildLivePlayerStatsMap,
  calculateSquadMetrics,
  hasMatchdayStarted,
  swapStarterWithBench,
  switchCaptain,
} from "../lib/fantasy-logic";
import type {
  ChipType,
  LeagueState,
  LiveMode,
  ManagerTeam,
  SyncMeta,
} from "../types/fantasy";
import { FixturesView } from "./FixturesView";
import { LeaderboardView } from "./LeaderboardView";
import { PitchView } from "./PitchView";
import { TransfersView } from "./TransfersView";

const CommissionerModal = dynamic(
  () => import("./CommissionerModal").then((m) => m.CommissionerModal),
  { ssr: false },
);

const LeagueModal = dynamic(
  () => import("./LeagueModal").then((m) => m.LeagueModal),
  { ssr: false },
);

type ActiveTab = "equipo" | "partidos" | "liga";

const PREFS_STORAGE_KEY = "fantasy-copa-america:v2";

interface FantasyAppProps {
  initialLeague: LeagueState;
  initialMeta: SyncMeta;
}

export function FantasyApp({ initialLeague, initialMeta }: FantasyAppProps) {
  const [league, setLeague] = useState<LeagueState>(initialLeague);
  const [syncMeta, setSyncMeta] = useState<SyncMeta>(initialMeta);
  const [activeTab, setActiveTab] = useState<ActiveTab>("equipo");
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isSubsMode, setIsSubsMode] = useState(false);
  const [activeManagerId, setActiveManagerId] = useState<string>(
    initialLeague.managers[0]?.id ?? "dt-1",
  );
  const [isEditingName, setIsEditingName] = useState(false);
  const [showCommissioner, setShowCommissioner] = useState(false);
  const [showLeagueModal, setShowLeagueModal] = useState(false);
  const [pinPromptTargetId, setPinPromptTargetId] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "info" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { activeManagerId?: string };
      if (
        parsed.activeManagerId &&
        initialLeague.managers.some((m) => m.id === parsed.activeManagerId)
      ) {
        setActiveManagerId(parsed.activeManagerId);
      }
    } catch {
      // Ignorar errores de almacenamiento privado
    }
  }, [initialLeague.managers]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({ activeManagerId }),
      );
    } catch {
      // Ignorar errores de cuota
    }
  }, [activeManagerId]);

  useEffect(() => {
    let source: EventSource | null = null;
    try {
      source = new EventSource("/api/live/stream");
      source.addEventListener("update", (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as {
            league: LeagueState;
            meta: SyncMeta;
          };
          if (data.league) setLeague(data.league);
          if (data.meta) setSyncMeta(data.meta);
        } catch {
          // Ignorar payload invalido
        }
      });
    } catch {
      // Fallback sin SSE
    }

    return () => {
      if (source) source.close();
    };
  }, []);

  const persistLeague = useCallback(async (nextLeague: LeagueState) => {
    setLeague(nextLeague);
    try {
      const res = await fetch("/api/league", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ league: nextLeague }),
      });
      if (res.ok) {
        const payload = (await res.json()) as {
          league: LeagueState;
          meta: SyncMeta;
        };
        setLeague(payload.league);
        setSyncMeta(payload.meta);
      }
    } catch {
      setFeedback({
        type: "error",
        text: "No se pudo sincronizar con el servidor local.",
      });
    }
  }, []);

  const activeManager = useMemo(
    () =>
      league.managers.find((m) => m.id === activeManagerId) ??
      league.managers[0],
    [league.managers, activeManagerId],
  );

  const liveStatsMap = useMemo(
    () => buildLivePlayerStatsMap(league.fixtures),
    [league.fixtures],
  );

  const roundStarted = useMemo(
    () => hasMatchdayStarted(league.fixtures),
    [league.fixtures],
  );

  const activeMetrics = useMemo(
    () =>
      calculateSquadMetrics(
        activeManager.starterIds,
        activeManager.benchIds,
        activeManager.captainId,
        liveStatsMap,
        league.stage,
        activeManager.chips.activeChip,
        league.allowOutsideBoxBonus,
      ),
    [
      activeManager.starterIds,
      activeManager.benchIds,
      activeManager.captainId,
      activeManager.chips.activeChip,
      liveStatsMap,
      league.stage,
      league.allowOutsideBoxBonus,
    ],
  );

  const captainPlayer = activeManager.captainId
    ? PLAYER_MAP.get(activeManager.captainId) ?? null
    : null;

  const updateActiveManager = useCallback(
    (updater: (current: ManagerTeam) => ManagerTeam) => {
      setLeague((prev) => {
        const nextLeague: LeagueState = {
          ...prev,
          managers: prev.managers.map((m) =>
            m.id === activeManager.id ? updater(m) : m,
          ),
        };
        void persistLeague(nextLeague);
        return nextLeague;
      });
    },
    [activeManager.id, persistLeague],
  );

  const handleSelectManager = (targetId: string) => {
    const target = league.managers.find((m) => m.id === targetId);
    if (!target) return;
    if (target.pin && target.id !== activeManager.id) {
      setPinPromptTargetId(target.id);
      setPinInput("");
      setPinError(false);
      return;
    }
    setActiveManagerId(target.id);
    setIsTransferOpen(false);
    setIsSubsMode(false);
  };

  const handleVerifyPin = (e: React.FormEvent) => {
    e.preventDefault();
    const target = league.managers.find((m) => m.id === pinPromptTargetId);
    if (!target) {
      setPinPromptTargetId(null);
      return;
    }
    if (target.pin === pinInput.trim()) {
      setActiveManagerId(target.id);
      setPinPromptTargetId(null);
      setPinInput("");
      setPinError(false);
      setIsTransferOpen(false);
      setIsSubsMode(false);
    } else {
      setPinError(true);
    }
  };

  const handleSelectCaptain = useCallback(
    (playerId: string) => {
      const res = switchCaptain(activeManager, playerId, league.fixtures);
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: res.reason ?? "No se pudo cambiar el capitán.",
        });
        return;
      }
      void persistLeague({
        ...league,
        managers: league.managers.map((m) =>
          m.id === activeManager.id ? res.manager : m,
        ),
      });
      const p = PLAYER_MAP.get(playerId);
      if (p) {
        setFeedback({
          type: "info",
          text: `${p.name} designado como capitán (x2).`,
        });
      }
    },
    [activeManager, league, persistLeague],
  );

  const handleSwapPlayers = useCallback(
    (starterId: string, benchId: string) => {
      const res = swapStarterWithBench(
        activeManager,
        starterId,
        benchId,
        league.fixtures,
      );
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: res.reason ?? "No se pudo realizar la sustitución.",
        });
        return;
      }
      void persistLeague({
        ...league,
        managers: league.managers.map((m) =>
          m.id === activeManager.id ? res.manager : m,
        ),
      });
      const incoming = PLAYER_MAP.get(benchId);
      setFeedback({
        type: "info",
        text: `Cambio aplicado: ingresó ${incoming?.shortName ?? "suplente"}. Formación ajustada a ${res.manager.formation}.`,
      });
    },
    [activeManager, league, persistLeague],
  );

  const handleActivateChip = (chip: ChipType) => {
    const res = activateManagerChip(activeManager, chip, league);
    if (!res.ok) {
      setFeedback({
        type: "error",
        text: res.reason ?? "No se pudo activar el comodín.",
      });
      return;
    }
    void persistLeague({
      ...league,
      managers: league.managers.map((m) =>
        m.id === activeManager.id ? res.manager : m,
      ),
    });
    setFeedback({
      type: "info",
      text:
        chip === "wildcard"
          ? "Wildcard activado: cambios ilimitados gratis para esta jornada."
          : "Limitless activado: presupuesto y cambios ilimitados por esta jornada.",
    });
  };

  const handleConfirmTransfers = useCallback(
    (nextManager: ManagerTeam) => {
      void persistLeague({
        ...league,
        managers: league.managers.map((m) =>
          m.id === activeManager.id ? nextManager : m,
        ),
      });
      setIsTransferOpen(false);
      setFeedback({
        type: "info",
        text: `Transferencias confirmadas. Formación actual: ${nextManager.formation}.`,
      });
    },
    [activeManager.id, league, persistLeague],
  );

  const handleLiveAction = useCallback(
    async (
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
    ) => {
      try {
        const res = await fetch("/api/live/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, mode }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            league: LeagueState;
            meta: SyncMeta;
          };
          setLeague(data.league);
          setSyncMeta(data.meta);
          setFeedback({ type: "info", text: data.meta.message });
        }
      } catch {
        setFeedback({
          type: "error",
          text: "No se pudo ejecutar la acción en vivo.",
        });
      }
    },
    [],
  );

  const handleOverride = useCallback(
    async (payload: {
      fixtureId: string;
      action: "set_motm" | "toggle_outside_box" | "manual_match_update";
      playerId?: string;
      homeScore?: number;
      awayScore?: number;
      minute?: number;
      status?: "proximo" | "en_vivo" | "finalizado";
    }) => {
      try {
        const res = await fetch("/api/live/override", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            league: LeagueState;
            meta: SyncMeta;
          };
          setLeague(data.league);
          setSyncMeta(data.meta);
        }
      } catch {
        setFeedback({
          type: "error",
          text: "Error al guardar edición del Comisionado.",
        });
      }
    },
    [],
  );

  const liveMatchCount = league.fixtures.filter(
    (f) => f.status === "en_vivo",
  ).length;
  const netRoundPoints =
    activeMetrics.liveMatchdayPoints - activeManager.transferHitsPoints;
  const totalOverallPoints =
    activeManager.totalBankedPoints + netRoundPoints;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Barra superior unica con 3 pestanas principales */}
      <header className="sticky top-0 z-30 bg-[var(--brand-navy)] text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 py-3">
            <span className="h-6 w-1 rounded-full bg-[var(--accent-gold-strong)]" />
            <h1 className="font-display text-[26px] font-extrabold leading-none tracking-tight text-white">
              Fantasy Copa América
            </h1>
          </div>

          <nav
            aria-label="Navegación principal"
            className="order-3 flex w-full items-center gap-6 border-t border-white/10 sm:order-none sm:w-auto sm:border-t-0"
          >
            {(
              [
                { id: "equipo", label: "Mi Equipo" },
                { id: "partidos", label: "Partidos" },
                { id: "liga", label: "Liga" },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id !== "equipo") {
                      setIsTransferOpen(false);
                      setIsSubsMode(false);
                    }
                  }}
                  className={`border-b-[3px] py-3.5 text-[14px] font-semibold transition-[color,border-color] duration-150 ease-snappy ${
                    active
                      ? "border-[var(--accent-gold-strong)] text-white"
                      : "border-transparent text-white/75 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 py-2.5">
            <label className="flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-[13px] text-white/80">
              <span>DT</span>
              <select
                value={activeManager.id}
                onChange={(e) => handleSelectManager(e.target.value)}
                aria-label="Cambiar de director técnico"
                className="bg-transparent font-semibold text-white focus:outline-none"
              >
                {league.managers.map((m) => (
                  <option
                    key={m.id}
                    value={m.id}
                    className="bg-[var(--brand-navy)] text-white"
                  >
                    {m.managerName}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => setShowCommissioner(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-[13px] font-semibold text-white transition-[background-color] duration-150 ease-snappy hover:bg-white/20"
            >
              <Radio
                className={`h-3.5 w-3.5 ${
                  liveMatchCount > 0 || syncMeta.replayRunning
                    ? "text-[#4ade80]"
                    : "text-[var(--accent-gold-strong)]"
                }`}
              />
              <span>
                {liveMatchCount > 0 ? `${liveMatchCount} en vivo` : "En vivo"}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {feedback ? (
          <div
            role="status"
            className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-[14px] ${
              feedback.type === "error"
                ? "border-[var(--status-danger)]/35 bg-[#fdf2f2] text-[var(--status-danger)]"
                : "border-[var(--status-positive)]/35 bg-[#eef6f1] text-[var(--text-primary)]"
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === "error" ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-[var(--status-danger)]" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--status-positive)]" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Cerrar
            </button>
          </div>
        ) : null}

        {/* Vista 1: MI EQUIPO o TRANSFERENCIAS */}
        {activeTab === "equipo" ? (
          isTransferOpen ? (
            <TransfersView
              manager={activeManager}
              league={league}
              liveStatsMap={liveStatsMap}
              roundStarted={roundStarted}
              onActivateChip={handleActivateChip}
              onConfirmTransfers={handleConfirmTransfers}
              onCancel={() => setIsTransferOpen(false)}
            />
          ) : (
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
              {/* Columna principal: cabecera de equipo + cancha + banco + botones Cambios / Transferencias */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
                  <div>
                    {isEditingName ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          setIsEditingName(false);
                        }}
                      >
                        <input
                          type="text"
                          value={activeManager.teamName}
                          onChange={(e) =>
                            updateActiveManager((m) => ({
                              ...m,
                              teamName: e.target.value.slice(0, 28),
                            }))
                          }
                          onBlur={() => setIsEditingName(false)}
                          maxLength={28}
                          autoFocus
                          aria-label="Nombre de tu equipo"
                          className="rounded-lg border border-[var(--brand-navy)] bg-white px-2.5 py-1 font-display text-2xl font-bold text-[var(--text-primary)] focus:outline-none"
                        />
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsEditingName(true)}
                        className="group flex items-center gap-2 text-left"
                        title="Editar nombre del equipo"
                      >
                        <h2 className="font-display text-3xl font-bold leading-none text-[var(--text-primary)]">
                          {activeManager.teamName}
                        </h2>
                        <Edit3 className="h-4 w-4 text-[var(--text-muted)] opacity-70 transition-[opacity,color] duration-150 ease-snappy group-hover:text-[var(--brand-navy)] group-hover:opacity-100" />
                      </button>
                    )}
                    <p className="mt-1 text-[13.5px] text-[var(--text-muted)]">
                      Jornada {league.currentMatchday} ·{" "}
                      {STAGE_LABELS[league.stage]} · {activeManager.formation}
                    </p>
                  </div>

                  {/* Resumen numerico plano (sin selector de formacion) */}
                  <div className="flex flex-wrap items-center gap-5 text-[13.5px] tabular-nums">
                    <div>
                      <span className="block text-[13px] text-[var(--text-muted)]">
                        Jornada {league.currentMatchday}
                      </span>
                      <span className="text-[18px] font-bold text-[var(--status-positive)]">
                        {activeMetrics.liveMatchdayPoints} pts
                      </span>
                    </div>
                    <div>
                      <span className="block text-[13px] text-[var(--text-muted)]">
                        Total
                      </span>
                      <span className="text-[18px] font-bold text-[var(--text-primary)]">
                        {totalOverallPoints} pts
                      </span>
                    </div>
                    <div>
                      <span className="block text-[13px] text-[var(--text-muted)]">
                        Capitán
                      </span>
                      <span className="text-[15px] font-bold text-[var(--text-primary)]">
                        {captainPlayer ? captainPlayer.shortName : "Sin elegir"}
                      </span>
                    </div>
                  </div>
                </div>

                {isSubsMode ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--brand-navy)]/30 bg-[#eef3fa] px-4 py-2.5 text-[13.5px] text-[var(--text-primary)]">
                    <span>
                      Toca un jugador en la cancha y luego su reemplazo en el banco. La formación se ajusta sola.
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsSubsMode(false)}
                      className="shrink-0 font-bold text-[var(--brand-navy)] hover:underline"
                    >
                      Listo
                    </button>
                  </div>
                ) : null}

                <PitchView
                  mode="equipo"
                  subsMode={isSubsMode}
                  manager={activeManager}
                  fixtures={league.fixtures}
                  liveStatsMap={liveStatsMap}
                  allowOutsideBoxBonus={league.allowOutsideBoxBonus}
                  onSelectCaptain={handleSelectCaptain}
                  onSwapPlayers={handleSwapPlayers}
                />

                {/* Dos botones debajo del banco iguales a la referencia: Cambios y Transferencias */}
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setIsSubsMode((prev) => !prev)}
                    className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-[14.5px] font-bold transition-[background-color,color,border-color] duration-150 ease-snappy ${
                      isSubsMode
                        ? "bg-[var(--accent-gold-strong)] text-[var(--brand-navy)] shadow-sm"
                        : "bg-[var(--brand-navy)] text-white hover:bg-[var(--brand-navy-hover)]"
                    }`}
                  >
                    <Repeat2 className="h-4 w-4" />
                    <span>{isSubsMode ? "Terminar cambios" : "Cambios"}</span>
                  </button>

                  <button
                    type="button"
                    disabled={roundStarted}
                    title={
                      roundStarted
                        ? "Las transferencias están cerradas mientras la jornada está en juego"
                        : "Abrir pantalla de transferencias"
                    }
                    onClick={() => {
                      setIsSubsMode(false);
                      setIsTransferOpen(true);
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-white px-4 py-3 text-[14.5px] font-bold text-[var(--brand-navy)] shadow-sm transition-[border-color,background-color,opacity] duration-150 ease-snappy hover:border-[var(--brand-navy)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ArrowLeftRight className="h-4 w-4" />
                    <span>Transferencias</span>
                  </button>
                </div>
              </div>

              {/* Panel derecho de Partidos (como en la captura de referencia) */}
              <aside className="rounded-2xl border border-[var(--border-subtle)] bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                  <div>
                    <h3 className="font-display text-2xl font-bold leading-none text-[var(--text-primary)]">
                      Partidos
                    </h3>
                    <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                      Jornada {league.currentMatchday} · Día{" "}
                      {league.currentDaySlot}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("partidos")}
                    className="text-[13px] font-semibold text-[var(--brand-navy)] hover:underline"
                  >
                    Ver todos
                  </button>
                </div>

                <ul className="divide-y divide-[var(--border-subtle)]">
                  {league.fixtures.map((fixture) => {
                    const home = TEAMS[fixture.homeTeam];
                    const away = TEAMS[fixture.awayTeam];

                    return (
                      <li
                        key={fixture.id}
                        className="flex items-center justify-between gap-2 py-2.5 text-[13.5px]"
                      >
                        <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5 text-right">
                          <span className="truncate font-semibold text-[var(--text-primary)]">
                            {home?.name ?? fixture.homeTeam}
                          </span>
                          <span aria-hidden="true">{home?.flag}</span>
                        </div>

                        <span
                          className={`min-w-[54px] rounded-md px-1.5 py-0.5 text-center text-[13px] font-bold tabular-nums ${
                            fixture.status === "en_vivo"
                              ? "bg-[var(--status-positive)] text-white"
                              : fixture.status === "finalizado"
                                ? "bg-[var(--brand-navy)] text-white"
                                : "bg-[var(--bg-canvas)] text-[var(--text-muted)]"
                          }`}
                        >
                          {fixture.status === "proximo"
                            ? fixture.kickoffLabel.split("·")[1]?.trim() ?? "Próx."
                            : `${fixture.homeScore}-${fixture.awayScore}`}
                        </span>

                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          <span aria-hidden="true">{away?.flag}</span>
                          <span className="truncate font-semibold text-[var(--text-primary)]">
                            {away?.name ?? fixture.awayTeam}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </aside>
            </div>
          )
        ) : null}

        {/* Vista 2: PARTIDOS Y REGLAS */}
        {activeTab === "partidos" ? (
          <FixturesView
            league={league}
            syncMeta={syncMeta}
            onLiveAction={handleLiveAction}
            onOpenCommissioner={() => setShowCommissioner(true)}
          />
        ) : null}

        {/* Vista 3: LIGA DE AMIGOS */}
        {activeTab === "liga" ? (
          <LeaderboardView
            league={league}
            activeManagerId={activeManager.id}
            liveStatsMap={liveStatsMap}
            onOpenLeagueModal={() => setShowLeagueModal(true)}
          />
        ) : null}
      </main>

      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-[13.5px] text-[var(--text-muted)] sm:px-6">
          <span>Fantasy Copa América · Reglas estilo Eurocopa</span>
          <span className="font-bold tracking-tight text-[var(--brand-navy)]">
            by pitchquant
          </span>
        </div>
      </footer>

      {pinPromptTargetId ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ingresar PIN del DT"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          onClick={() => setPinPromptTargetId(null)}
        >
          <form
            onSubmit={handleVerifyPin}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl border border-[var(--border-subtle)] bg-white p-5 text-[var(--text-primary)] shadow-2xl"
          >
            <h3 className="font-display text-2xl font-bold">Ingresar PIN</h3>
            <p className="mt-1 text-[13.5px] text-[var(--text-muted)]">
              Este equipo tiene PIN de acceso local.
            </p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="PIN de 4 dígitos"
              className="mt-3 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[15px]"
            />
            {pinError ? (
              <p className="mt-1.5 text-[13px] text-[var(--status-danger)]">
                PIN incorrecto.
              </p>
            ) : null}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPinPromptTargetId(null)}
                className="rounded-xl px-3 py-1.5 text-[13.5px] text-[var(--text-muted)]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[var(--brand-navy)] px-4 py-1.5 text-[13.5px] font-semibold text-white"
              >
                Entrar
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {showCommissioner ? (
        <CommissionerModal
          league={league}
          syncMeta={syncMeta}
          onClose={() => setShowCommissioner(false)}
          onLiveAction={handleLiveAction}
          onOverride={handleOverride}
        />
      ) : null}

      {showLeagueModal ? (
        <LeagueModal
          league={league}
          activeManagerId={activeManager.id}
          onClose={() => setShowLeagueModal(false)}
          onSaveLeague={(nextLeague, nextActiveId) => {
            void persistLeague(nextLeague);
            if (nextActiveId) {
              setActiveManagerId(nextActiveId);
            }
          }}
        />
      ) : null}
    </div>
  );
}
