"use client";

import {
  AlertTriangle,
  CheckCircle2,
  FastForward,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PLAYER_MAP, PLAYERS, TEAMS } from "../data/copa-america";
import type {
  LeagueState,
  LiveMode,
  MatchStatus,
  PlayerMatchStats,
  SyncMeta,
} from "../types/fantasy";

interface CommissionerModalProps {
  league: LeagueState;
  syncMeta: SyncMeta;
  onClose: () => void;
  onLiveAction: (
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
  ) => void;
  onOverride: (payload: {
    fixtureId: string;
    action: "set_motm" | "toggle_outside_box" | "manual_match_update";
    playerId?: string;
    goalsOutsideBox?: number;
    homeScore?: number;
    awayScore?: number;
    minute?: number;
    status?: MatchStatus;
    wentToExtraTime?: boolean;
    playerStatPatch?: Partial<PlayerMatchStats>;
  }) => void;
}

const DEFAULT_STAT_DRAFT = {
  minutes: 90,
  goals: 0,
  goalsOutsideBox: 0,
  assists: 0,
  saves: 0,
  penaltiesSaved: 0,
  penaltiesWon: 0,
  penaltiesConceded: 0,
  penaltiesMissed: 0,
  ballRecoveries: 0,
  goalsConceded: 0,
  ownGoals: 0,
  yellowCards: 0,
  redCard: 0,
  cleanSheet: false,
};

export function CommissionerModal({
  league,
  syncMeta,
  onClose,
  onLiveAction,
  onOverride,
}: CommissionerModalProps) {
  const [selectedFixtureId, setSelectedFixtureId] = useState(
    league.fixtures[0]?.id ?? "",
  );
  const selectedFixture =
    league.fixtures.find((f) => f.id === selectedFixtureId) ??
    league.fixtures[0];

  const [manualHome, setManualHome] = useState(selectedFixture?.homeScore ?? 0);
  const [manualAway, setManualAway] = useState(selectedFixture?.awayScore ?? 0);
  const [manualMinute, setManualMinute] = useState(selectedFixture?.minute ?? 90);
  const [manualStatus, setManualStatus] = useState<MatchStatus>(
    selectedFixture?.status ?? "finalizado",
  );
  const [manualExtraTime, setManualExtraTime] = useState(
    Boolean(selectedFixture?.wentToExtraTime),
  );

  const matchRoster = useMemo(() => {
    if (!selectedFixture) return [];
    return PLAYERS.filter(
      (p) =>
        p.teamCode === selectedFixture.homeTeam ||
        p.teamCode === selectedFixture.awayTeam,
    );
  }, [selectedFixture]);

  const [editPlayerId, setEditPlayerId] = useState<string>(
    matchRoster[0]?.id ?? "",
  );
  const [statDraft, setStatDraft] = useState(DEFAULT_STAT_DRAFT);
  const [confirmAction, setConfirmAction] = useState<"reset" | "finalize" | null>(
    null,
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (confirmAction) {
          setConfirmAction(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmAction, onClose]);

  useEffect(() => {
    if (!selectedFixture) return;
    if (selectedFixture.id !== selectedFixtureId) {
      setSelectedFixtureId(selectedFixture.id);
    }
    setManualHome(selectedFixture.homeScore);
    setManualAway(selectedFixture.awayScore);
    setManualMinute(selectedFixture.minute);
    setManualStatus(selectedFixture.status);
    setManualExtraTime(Boolean(selectedFixture.wentToExtraTime));
  }, [selectedFixture, selectedFixtureId]);

  useEffect(() => {
    if (!matchRoster.some((p) => p.id === editPlayerId)) {
      setEditPlayerId(matchRoster[0]?.id ?? "");
    }
  }, [matchRoster, editPlayerId]);

  useEffect(() => {
    if (!selectedFixture || !editPlayerId) return;
    const existing = selectedFixture.playerStats[editPlayerId];
    if (existing) {
      setStatDraft({
        minutes: existing.minutes,
        goals: existing.goals,
        goalsOutsideBox: existing.goalsOutsideBox,
        assists: existing.assists,
        saves: existing.saves,
        penaltiesSaved: existing.penaltiesSaved,
        penaltiesWon: existing.penaltiesWon,
        penaltiesConceded: existing.penaltiesConceded,
        penaltiesMissed: existing.penaltiesMissed,
        ballRecoveries: existing.ballRecoveries,
        goalsConceded: existing.goalsConceded,
        ownGoals: existing.ownGoals,
        yellowCards: existing.yellowCards,
        redCard: existing.redCard,
        cleanSheet: existing.cleanSheet,
      });
    } else {
      setStatDraft(DEFAULT_STAT_DRAFT);
    }
  }, [selectedFixture, editPlayerId]);

  const maxDaySlot = league.fixtures.reduce(
    (max, f) => (f.daySlot > max ? f.daySlot : max),
    1,
  );
  const hasNextDaySlot = league.currentDaySlot < maxDaySlot;

  const fixturePlayers = selectedFixture
    ? Object.values(selectedFixture.playerStats)
        .map((s) => ({
          stat: s,
          player: PLAYER_MAP.get(s.playerId),
        }))
        .filter(
          (
            x,
          ): x is {
            stat: typeof x.stat;
            player: NonNullable<typeof x.player>;
          } => Boolean(x.player),
        )
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panel de comisionado y conexión en vivo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-white p-5 text-[var(--text-primary)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
              Conexión en vivo y Comisionado
            </h2>
            <p className="text-[13.5px] text-[var(--text-muted)]">
              Fuente de datos de partidos, control de días de jornada y overrides
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de comisionado"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Selector de modo */}
        <div className="mt-4">
          <p className="mb-2 text-[14px] font-semibold text-[var(--text-primary)]">
            Fuente de partidos en vivo
          </p>
          <div
            role="radiogroup"
            aria-label="Fuente de partidos"
            className="grid grid-cols-3 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
          >
            {(
              [
                { key: "replay", label: "Replay en vivo" },
                { key: "api-football", label: "API-Football v3" },
                { key: "manual", label: "Manual" },
              ] as const
            ).map((opt, idx) => {
              const active = league.liveMode === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onLiveAction("set_mode", opt.key)}
                  className={`py-2 text-[13.5px] font-semibold transition-[background-color,color] duration-150 ease-snappy ${
                    idx > 0 ? "border-l border-[var(--border-subtle)]" : ""
                  } ${
                    active
                      ? "bg-[var(--brand-navy)] text-white"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[13px] text-[var(--text-muted)]">
            {syncMeta.message}
            {syncMeta.apiQuotaRemaining !== null
              ? ` · Cuota restante hoy: ${syncMeta.apiQuotaRemaining}`
              : ""}
          </p>
        </div>

        {/* Controles segun modo */}
        <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
          <p className="mb-2.5 text-[14px] font-semibold text-[var(--text-primary)]">
            Control de la Jornada {league.currentMatchday} (Día{" "}
            {league.currentDaySlot})
          </p>
          <div className="flex flex-wrap gap-2">
            {league.liveMode === "replay" && !league.tournamentCompleted ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onLiveAction(
                      syncMeta.replayRunning ? "replay_pause" : "replay_start",
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-navy)] px-3.5 py-2 text-[13.5px] font-semibold text-white hover:bg-[var(--brand-navy-hover)]"
                >
                  {syncMeta.replayRunning ? (
                    <>
                      <Pause className="h-4 w-4" />
                      Pausar reloj
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      Iniciar reloj en vivo
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onLiveAction("replay_tick")}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[13.5px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-navy)]"
                >
                  Avanzar +15&apos;
                </button>
                {hasNextDaySlot ? (
                  <button
                    type="button"
                    onClick={() => onLiveAction("replay_next_day")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[13.5px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-navy)]"
                  >
                    <FastForward className="h-4 w-4" />
                    Cerrar Día {league.currentDaySlot} y abrir Día{" "}
                    {league.currentDaySlot + 1}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setConfirmAction("reset")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-3 py-2 text-[13.5px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reiniciar jornada
                </button>
              </>
            ) : null}

            {league.liveMode === "api-football" &&
            !league.tournamentCompleted ? (
              <button
                type="button"
                onClick={() => onLiveAction("api_sync")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-navy)] px-3.5 py-2 text-[13.5px] font-semibold text-white hover:bg-[var(--brand-navy-hover)]"
              >
                <RefreshCw className="h-4 w-4" />
                Sincronizar API-Football ahora
              </button>
            ) : null}

            <button
              type="button"
              disabled={Boolean(league.tournamentCompleted)}
              onClick={() => setConfirmAction("finalize")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--status-positive)]/50 bg-[#eef6f1] px-3.5 py-2 text-[13.5px] font-semibold text-[var(--status-positive)] hover:bg-[#dfeee5] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CheckCircle2 className="h-4 w-4" />
              {league.tournamentCompleted
                ? "Torneo finalizado"
                : league.currentMatchday >= 6
                  ? "Finalizar Jornada 6 y cerrar torneo"
                  : `Finalizar Jornada ${league.currentMatchday} y pasar a la ${league.currentMatchday + 1}`}
            </button>
          </div>

          {confirmAction ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--status-warning)]/45 bg-[#fef7e6] px-3.5 py-2.5 text-[13px]">
              <div className="flex items-center gap-2 font-medium text-[var(--status-warning)]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  {confirmAction === "reset"
                    ? `¿Seguro que deseas reiniciar la Jornada ${league.currentMatchday} a 0'? Se borrarán las estadísticas en curso.`
                    : `¿Confirmas cerrar la Jornada ${league.currentMatchday}? Se aplicarán autosubs y se sumarán los puntos al historial.`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1 font-semibold text-[var(--text-muted)]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const action =
                      confirmAction === "reset"
                        ? "replay_reset"
                        : "finalize_matchday";
                    setConfirmAction(null);
                    onLiveAction(action);
                  }}
                  className="rounded-lg bg-[var(--brand-navy)] px-3 py-1 font-bold text-white"
                >
                  Confirmar
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {/* Edicion / Overrides por partido */}
        {selectedFixture ? (
          <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                Ajustes de partido (MOTM, fuera de área y editor manual)
              </p>
              <select
                value={selectedFixture.id}
                onChange={(e) => setSelectedFixtureId(e.target.value)}
                aria-label="Seleccionar partido para editar"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13.5px] text-[var(--text-primary)]"
              >
                {league.fixtures.map((f) => (
                  <option key={f.id} value={f.id}>
                    {TEAMS[f.homeTeam]?.name} vs {TEAMS[f.awayTeam]?.name} (Día{" "}
                    {f.daySlot})
                  </option>
                ))}
              </select>
            </div>

            {league.liveMode === "manual" ? (
              <div className="mt-3 space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="text-[13px] font-medium text-[var(--text-muted)]">
                    {selectedFixture.homeTeam}:{" "}
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={manualHome}
                      onChange={(e) =>
                        setManualHome(Math.max(0, Number(e.target.value)))
                      }
                      className="ml-1 w-14 rounded-lg border border-[var(--border-subtle)] bg-white px-2 py-1 text-[var(--text-primary)]"
                    />
                  </label>
                  <label className="text-[13px] font-medium text-[var(--text-muted)]">
                    {selectedFixture.awayTeam}:{" "}
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={manualAway}
                      onChange={(e) =>
                        setManualAway(Math.max(0, Number(e.target.value)))
                      }
                      className="ml-1 w-14 rounded-lg border border-[var(--border-subtle)] bg-white px-2 py-1 text-[var(--text-primary)]"
                    />
                  </label>
                  <label className="text-[13px] font-medium text-[var(--text-muted)]">
                    Min:{" "}
                    <input
                      type="number"
                      min={0}
                      max={130}
                      value={manualMinute}
                      onChange={(e) =>
                        setManualMinute(Math.max(0, Number(e.target.value)))
                      }
                      className="ml-1 w-16 rounded-lg border border-[var(--border-subtle)] bg-white px-2 py-1 text-[var(--text-primary)]"
                    />
                  </label>
                  <select
                    value={manualStatus}
                    onChange={(e) =>
                      setManualStatus(e.target.value as MatchStatus)
                    }
                    aria-label="Estado del partido"
                    className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[13px] font-medium text-[var(--text-primary)]"
                  >
                    <option value="proximo">Próximo</option>
                    <option value="en_vivo">En vivo</option>
                    <option value="suspendido">Suspendido</option>
                    <option value="pospuesto">Pospuesto</option>
                    <option value="finalizado">Finalizado</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-muted)]">
                    <input
                      type="checkbox"
                      checked={manualExtraTime}
                      onChange={(e) => setManualExtraTime(e.target.checked)}
                      className="accent-[var(--brand-navy)]"
                    />
                    Prórroga
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      onOverride({
                        fixtureId: selectedFixture.id,
                        action: "manual_match_update",
                        homeScore: manualHome,
                        awayScore: manualAway,
                        minute: manualMinute,
                        status: manualStatus,
                        wentToExtraTime: manualExtraTime,
                      })
                    }
                    className="rounded-lg bg-[var(--brand-navy)] px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-[var(--brand-navy-hover)]"
                  >
                    Guardar partido
                  </button>
                </div>

                {/* Editor manual de estadisticas por jugador */}
                <div className="border-t border-[var(--border-subtle)] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                      Cargar estadísticas de jugador
                    </p>
                    <select
                      value={editPlayerId}
                      onChange={(e) => setEditPlayerId(e.target.value)}
                      aria-label="Seleccionar futbolista"
                      className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[13px]"
                    >
                      {matchRoster.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.teamCode} · {p.name} ({p.position})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-2 text-[12.5px] sm:grid-cols-4">
                    {(
                      [
                        { key: "minutes", label: "Minutos", max: 130 },
                        { key: "goals", label: "Goles", max: 10 },
                        { key: "goalsOutsideBox", label: "Fuera área", max: 10 },
                        { key: "assists", label: "Asistencias", max: 10 },
                        { key: "saves", label: "Atajadas", max: 20 },
                        { key: "penaltiesSaved", label: "Pen. ataj.", max: 5 },
                        { key: "penaltiesWon", label: "Pen. gan.", max: 5 },
                        { key: "penaltiesConceded", label: "Pen. com.", max: 5 },
                        { key: "penaltiesMissed", label: "Pen. err.", max: 5 },
                        { key: "ballRecoveries", label: "Recup.", max: 30 },
                        { key: "goalsConceded", label: "Goles rec.", max: 15 },
                        { key: "ownGoals", label: "Autogoles", max: 5 },
                        { key: "yellowCards", label: "Amarillas", max: 2 },
                        { key: "redCard", label: "Roja", max: 1 },
                      ] as const
                    ).map((field) => (
                      <label
                        key={field.key}
                        className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-white px-2 py-1"
                      >
                        <span className="text-[var(--text-muted)]">
                          {field.label}
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={field.max}
                          value={statDraft[field.key]}
                          onChange={(e) =>
                            setStatDraft((prev) => ({
                              ...prev,
                              [field.key]: Math.max(0, Number(e.target.value)),
                            }))
                          }
                          className="w-12 text-right font-semibold tabular-nums text-[var(--text-primary)] focus:outline-none"
                        />
                      </label>
                    ))}
                    <label className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-white px-2 py-1 text-[var(--text-muted)]">
                      <input
                        type="checkbox"
                        checked={statDraft.cleanSheet}
                        onChange={(e) =>
                          setStatDraft((prev) => ({
                            ...prev,
                            cleanSheet: e.target.checked,
                          }))
                        }
                        className="accent-[var(--brand-navy)]"
                      />
                      Portería 0
                    </label>
                  </div>

                  <div className="mt-2.5 flex justify-end">
                    <button
                      type="button"
                      disabled={!editPlayerId}
                      onClick={() =>
                        onOverride({
                          fixtureId: selectedFixture.id,
                          action: "manual_match_update",
                          playerId: editPlayerId,
                          playerStatPatch: statDraft,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-navy)] px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-[var(--brand-navy-hover)]"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Guardar jugador
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {fixturePlayers.length > 0 ? (
              <div className="mt-3 max-h-52 divide-y divide-[var(--border-subtle)] overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3">
                {fixturePlayers.map(({ player, stat }) => (
                  <div
                    key={player.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-[13px]"
                  >
                    <span className="font-medium text-[var(--text-primary)]">
                      {player.shortName} ({player.teamCode}) · {stat.goals}G{" "}
                      {stat.assists}A
                    </span>
                    <div className="flex items-center gap-2">
                      {league.allowOutsideBoxBonus && stat.goals > 0 ? (
                        <button
                          type="button"
                          onClick={() =>
                            onOverride({
                              fixtureId: selectedFixture.id,
                              action: "toggle_outside_box",
                              playerId: player.id,
                            })
                          }
                          className={`rounded-lg border px-2 py-1 text-[13px] font-semibold ${
                            stat.goalsOutsideBox > 0
                              ? "border-[var(--status-positive)] bg-[#eef6f1] text-[var(--status-positive)]"
                              : "border-[var(--border-subtle)] bg-white text-[var(--text-muted)]"
                          }`}
                        >
                          Fuera área ({stat.goalsOutsideBox}/{stat.goals})
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() =>
                          onOverride({
                            fixtureId: selectedFixture.id,
                            action: "set_motm",
                            playerId: player.id,
                          })
                        }
                        className={`rounded-lg border px-2 py-1 text-[13px] font-semibold ${
                          stat.isMotm
                            ? "border-[var(--brand-navy)] bg-[var(--brand-navy)] text-white"
                            : "border-[var(--border-subtle)] bg-white text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {stat.isMotm ? "MOTM (+3)" : "Elegir MOTM"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-[13px] text-[var(--text-muted)]">
                Inicia el Replay, sincroniza el partido o carga estadísticas en modo Manual para editar MOTM y bonificaciones.
              </p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
