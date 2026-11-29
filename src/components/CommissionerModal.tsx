"use client";

import {
  CheckCircle2,
  FastForward,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  X,
} from "lucide-react";
import { useState } from "react";
import { PLAYER_MAP, TEAMS } from "../data/copa-america";
import type { LeagueState, LiveMode, SyncMeta } from "../types/fantasy";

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
    homeScore?: number;
    awayScore?: number;
    minute?: number;
    status?: "proximo" | "en_vivo" | "finalizado";
  }) => void;
}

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

  const fixturePlayers = selectedFixture
    ? Object.values(selectedFixture.playerStats)
        .map((s) => ({
          stat: s,
          player: PLAYER_MAP.get(s.playerId),
        }))
        .filter((x): x is { stat: typeof x.stat; player: NonNullable<typeof x.player> } =>
          Boolean(x.player),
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
            Control de la Jornada {league.currentMatchday} (Día {league.currentDaySlot})
          </p>
          <div className="flex flex-wrap gap-2">
            {league.liveMode === "replay" ? (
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
                <button
                  type="button"
                  onClick={() => onLiveAction("replay_next_day")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[13.5px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-navy)]"
                >
                  <FastForward className="h-4 w-4" />
                  Cerrar Día {league.currentDaySlot} y abrir siguiente
                </button>
                <button
                  type="button"
                  onClick={() => onLiveAction("replay_reset")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-3 py-2 text-[13.5px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reiniciar jornada
                </button>
              </>
            ) : null}

            {league.liveMode === "api-football" ? (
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
              onClick={() => onLiveAction("finalize_matchday")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--status-positive)]/50 bg-[#eef6f1] px-3.5 py-2 text-[13.5px] font-semibold text-[var(--status-positive)] hover:bg-[#dfeee5]"
            >
              <CheckCircle2 className="h-4 w-4" />
              Finalizar Jornada {league.currentMatchday} y pasar a la siguiente
            </button>
          </div>
        </div>

        {/* Edicion / Overrides por partido */}
        {selectedFixture ? (
          <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                Ajustes de partido (MOTM y goles fuera del área)
              </p>
              <select
                value={selectedFixture.id}
                onChange={(e) => {
                  const next = league.fixtures.find((f) => f.id === e.target.value);
                  setSelectedFixtureId(e.target.value);
                  if (next) {
                    setManualHome(next.homeScore);
                    setManualAway(next.awayScore);
                  }
                }}
                aria-label="Seleccionar partido para editar"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13.5px] text-[var(--text-primary)]"
              >
                {league.fixtures.map((f) => (
                  <option key={f.id} value={f.id}>
                    {TEAMS[f.homeTeam]?.name} vs {TEAMS[f.awayTeam]?.name} (Día {f.daySlot})
                  </option>
                ))}
              </select>
            </div>

            {league.liveMode === "manual" ? (
              <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <label className="text-[13px] font-medium text-[var(--text-muted)]">
                  {selectedFixture.homeTeam}:{" "}
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={manualHome}
                    onChange={(e) => setManualHome(Number(e.target.value))}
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
                    onChange={(e) => setManualAway(Number(e.target.value))}
                    className="ml-1 w-14 rounded-lg border border-[var(--border-subtle)] bg-white px-2 py-1 text-[var(--text-primary)]"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    onOverride({
                      fixtureId: selectedFixture.id,
                      action: "manual_match_update",
                      homeScore: manualHome,
                      awayScore: manualAway,
                      minute: 90,
                      status: "finalizado",
                    })
                  }
                  className="rounded-lg bg-[var(--brand-navy)] px-3 py-1.5 text-[13px] font-semibold text-white"
                >
                  Guardar marcador final
                </button>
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
                      {player.shortName} ({player.teamCode}) · {stat.goals}G {stat.assists}A
                    </span>
                    <div className="flex items-center gap-2">
                      {stat.goals > 0 ? (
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
                          Fuera del área (+1)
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
                Inicia el Replay o sincroniza el partido para editar MOTM y bonificaciones.
              </p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
