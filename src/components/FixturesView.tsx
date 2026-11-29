"use client";

import {
  ChevronDown,
  ChevronUp,
  FastForward,
  Pause,
  Play,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import { memo, useMemo, useState } from "react";
import {
  PLAYER_MAP,
  SCORING_RULES,
  STAGE_LABELS,
  TEAMS,
} from "../data/copa-america";
import { calculatePlayerMatchPoints } from "../lib/fantasy-logic";
import type {
  LeagueState,
  ManagerTeam,
  MatchFixture,
  SyncMeta,
} from "../types/fantasy";

interface FixturesViewProps {
  league: LeagueState;
  syncMeta: SyncMeta;
  activeManager: ManagerTeam;
  onLiveAction: (
    action:
      | "replay_start"
      | "replay_pause"
      | "replay_tick"
      | "replay_next_day"
      | "replay_reset"
      | "api_sync"
      | "finalize_matchday",
  ) => void;
  onOpenCommissioner: () => void;
}

export const FixturesView = memo(function FixturesView({
  league,
  syncMeta,
  activeManager,
  onLiveAction,
  onOpenCommissioner,
}: FixturesViewProps) {
  const [subView, setSubView] = useState<"partidos" | "reglas">("partidos");
  const [expandedFixtureId, setExpandedFixtureId] = useState<string | null>(null);
  const [showAllPerformersByFixture, setShowAllPerformersByFixture] = useState<
    Record<string, boolean>
  >({});

  const activeSquadSet = useMemo(
    () => new Set([...activeManager.starterIds, ...activeManager.benchIds]),
    [activeManager.starterIds, activeManager.benchIds],
  );

  const groupedByDay = useMemo(() => {
    const map = new Map<number, MatchFixture[]>();
    for (const fixture of league.fixtures) {
      const list = map.get(fixture.daySlot) ?? [];
      list.push(fixture);
      map.set(fixture.daySlot, list);
    }
    return Array.from(map.entries()).toSorted((a, b) => a[0] - b[0]);
  }, [league.fixtures]);

  const maxDaySlot = groupedByDay.reduce(
    (max, [slot]) => (slot > max ? slot : max),
    1,
  );
  const hasNextDaySlot = league.currentDaySlot < maxDaySlot;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* Cabecera limpia de la vista */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl font-bold text-[var(--text-primary)]">
              Jornada {league.currentMatchday} · {STAGE_LABELS[league.stage]}
            </h2>
            <p className="text-[13.5px] text-[var(--text-muted)]">
              Día {league.currentDaySlot} activo · {syncMeta.message}
            </p>
          </div>

          {/* Toggle Partidos / Reglas */}
          <div
            role="radiogroup"
            aria-label="Vista de partidos o reglas"
            className="inline-flex overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
          >
            <button
              type="button"
              role="radio"
              aria-checked={subView === "partidos"}
              onClick={() => setSubView("partidos")}
              className={`px-3.5 py-1.5 text-[13.5px] font-semibold transition-[background-color,color] duration-150 ease-snappy ${
                subView === "partidos"
                  ? "bg-[var(--brand-navy)] text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              Partidos
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={subView === "reglas"}
              onClick={() => setSubView("reglas")}
              className={`border-l border-[var(--border-subtle)] px-3.5 py-1.5 text-[13.5px] font-semibold transition-[background-color,color] duration-150 ease-snappy ${
                subView === "reglas"
                  ? "bg-[var(--brand-navy)] text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              Reglas de puntuación
            </button>
          </div>
        </div>

        {/* Controles compactos en vivo */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {league.liveMode === "replay" && !league.tournamentCompleted ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onLiveAction(
                      syncMeta.replayRunning ? "replay_pause" : "replay_start",
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-navy)] px-3.5 py-1.5 text-[13px] font-semibold text-white transition-[background-color] duration-150 ease-snappy hover:bg-[var(--brand-navy-hover)]"
                >
                  {syncMeta.replayRunning ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      Pausar replay
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      Replay en vivo
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onLiveAction("replay_tick")}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-navy)]"
                >
                  +15&apos;
                </button>
                {hasNextDaySlot ? (
                  <button
                    type="button"
                    onClick={() => onLiveAction("replay_next_day")}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-navy)]"
                  >
                    <FastForward className="h-3.5 w-3.5" />
                    Abrir Día {league.currentDaySlot + 1}
                  </button>
                ) : null}
              </>
            ) : league.liveMode === "api-football" &&
              !league.tournamentCompleted ? (
              <button
                type="button"
                onClick={() => onLiveAction("api_sync")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-navy)] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[var(--brand-navy-hover)]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sincronizar API-Football
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onOpenCommissioner}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-navy)]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Comisionado
          </button>
        </div>
      </section>

      {subView === "partidos" ? (
        <div className="space-y-4">
          {groupedByDay.map(([daySlot, dayFixtures]) => (
            <section
              key={daySlot}
              className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white shadow-sm"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5">
                <h3 className="text-[14px] font-bold text-[var(--text-primary)]">
                  Día {daySlot}
                </h3>
                <span className="text-[13px] text-[var(--text-muted)]">
                  {daySlot === league.currentDaySlot
                    ? "En curso / activo"
                    : daySlot > league.currentDaySlot
                      ? "Próximo día (habilita cambio de capitán y banco)"
                      : "Finalizado"}
                </span>
              </div>

              <div className="divide-y divide-[var(--border-subtle)]">
                {dayFixtures.map((fixture) => {
                  const home = TEAMS[fixture.homeTeam];
                  const away = TEAMS[fixture.awayTeam];
                  const isExpanded = expandedFixtureId === fixture.id;
                  const showAll = Boolean(showAllPerformersByFixture[fixture.id]);

                  const allPerformers = Object.values(fixture.playerStats)
                    .map((stat) => {
                      const player = PLAYER_MAP.get(stat.playerId);
                      if (!player) return null;
                      const pts = calculatePlayerMatchPoints(
                        stat,
                        player.position,
                        { allowOutsideBoxBonus: league.allowOutsideBoxBonus },
                      ).total;
                      return {
                        player,
                        stat,
                        pts,
                        inMySquad: activeSquadSet.has(player.id),
                      };
                    })
                    .filter((item): item is NonNullable<typeof item> =>
                      Boolean(item),
                    )
                    .toSorted((a, b) => b.pts - a.pts);

                  const displayedPerformers = showAll
                    ? allPerformers
                    : allPerformers.slice(0, 6);

                  const badgeColor =
                    fixture.status === "en_vivo"
                      ? "bg-[var(--status-positive)]"
                      : fixture.status === "suspendido"
                        ? "bg-[var(--status-warning)]"
                        : fixture.status === "pospuesto"
                          ? "bg-slate-600"
                          : "bg-[var(--brand-navy)]";

                  return (
                    <div key={fixture.id} className="px-4 py-3.5">
                      <div className="flex items-center justify-between gap-3">
                        {/* Local */}
                        <div className="flex flex-1 items-center justify-end gap-2.5 text-right">
                          <span className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                            {home?.name ?? fixture.homeTeam}
                          </span>
                          <span className="text-xl" aria-hidden="true">
                            {home?.flag}
                          </span>
                        </div>

                        {/* Marcador o hora */}
                        <div className="min-w-[96px] text-center tabular-nums">
                          {fixture.status === "proximo" ? (
                            <span className="inline-block rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[13px] font-semibold text-[var(--text-primary)]">
                              {fixture.kickoffLabel.split("·")[1]?.trim() ??
                                fixture.kickoffLabel}
                            </span>
                          ) : (
                            <span
                              className={`inline-block rounded-lg px-3 py-1 font-display text-xl font-bold text-white ${badgeColor}`}
                            >
                              {fixture.homeScore} - {fixture.awayScore}
                            </span>
                          )}
                          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
                            {fixture.status === "en_vivo"
                              ? `${fixture.minute}'`
                              : fixture.status === "suspendido"
                                ? `Suspendido (${fixture.minute}')`
                                : fixture.status === "pospuesto"
                                  ? "Pospuesto"
                                  : fixture.status === "finalizado"
                                    ? fixture.wentToExtraTime
                                      ? "Final (Prórroga)"
                                      : "Final"
                                    : fixture.stadium}
                            {fixture.isThirdPlace ? " · 3er Puesto" : ""}
                          </p>
                        </div>

                        {/* Visitante */}
                        <div className="flex flex-1 items-center gap-2.5 text-left">
                          <span className="text-xl" aria-hidden="true">
                            {away?.flag}
                          </span>
                          <span className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                            {away?.name ?? fixture.awayTeam}
                          </span>
                        </div>

                        {allPerformers.length > 0 || fixture.events.length > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedFixtureId(isExpanded ? null : fixture.id)
                            }
                            aria-label="Ver detalles del partido"
                            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </button>
                        ) : (
                          <div className="w-7" />
                        )}
                      </div>

                      {isExpanded ? (
                        <div className="mt-3 grid grid-cols-1 gap-4 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-2">
                          <div>
                            <p className="mb-1.5 text-[13px] font-bold text-[var(--text-muted)]">
                              Incidencias ({fixture.stadium})
                            </p>
                            {fixture.events.length > 0 ? (
                              <ul className="space-y-1 text-[13.5px]">
                                {fixture.events.map((ev) => {
                                  const p = PLAYER_MAP.get(ev.playerId);
                                  const label =
                                    ev.type === "goal"
                                      ? ev.outsideBox
                                        ? "Gol (fuera área)"
                                        : "Gol"
                                      : ev.type === "red"
                                        ? "Roja"
                                        : ev.type === "yellow"
                                          ? "Amarilla"
                                          : ev.type === "own_goal"
                                            ? "Autogol"
                                            : ev.type === "penalty_saved"
                                              ? "Penal atajado"
                                              : ev.type === "penalty_missed"
                                                ? "Penal errado"
                                                : ev.type;
                                  return (
                                    <li key={ev.id} className="tabular-nums">
                                      <span className="font-semibold text-[var(--text-muted)]">
                                        {ev.minute}&apos;
                                      </span>{" "}
                                      <span>{label}:</span>{" "}
                                      <strong className="text-[var(--text-primary)]">
                                        {p?.shortName ?? ev.playerId}
                                      </strong>
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : (
                              <p className="text-[13px] text-[var(--text-muted)]">
                                Sin goles ni tarjetas.
                              </p>
                            )}
                          </div>

                          <div>
                            <div className="mb-1.5 flex items-center justify-between">
                              <p className="text-[13px] font-bold text-[var(--text-muted)]">
                                Puntajes fantasy
                              </p>
                              {allPerformers.length > 6 ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setShowAllPerformersByFixture((prev) => ({
                                      ...prev,
                                      [fixture.id]: !showAll,
                                    }))
                                  }
                                  className="text-[12.5px] font-semibold text-[var(--brand-navy)] hover:underline"
                                >
                                  {showAll
                                    ? "Ver Top 6"
                                    : `Ver todos (${allPerformers.length})`}
                                </button>
                              ) : null}
                            </div>
                            <ul className="divide-y divide-[var(--border-subtle)] text-[13.5px]">
                              {displayedPerformers.map(
                                ({ player, stat, pts, inMySquad }) => (
                                  <li
                                    key={player.id}
                                    className={`flex items-center justify-between rounded px-1.5 py-1 ${
                                      inMySquad ? "bg-[#eef6f1]" : ""
                                    }`}
                                  >
                                    <span>
                                      {player.shortName} ({player.teamCode})
                                      {stat.isMotm ? " · MOTM" : ""}
                                      {inMySquad ? (
                                        <span className="ml-1.5 text-[11.5px] font-bold text-[var(--status-positive)]">
                                          Tu equipo
                                        </span>
                                      ) : null}
                                    </span>
                                    <span className="font-bold tabular-nums text-[var(--status-positive)]">
                                      {pts} pts
                                    </span>
                                  </li>
                                ),
                              )}
                            </ul>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-sm">
          <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            Sistema de puntuación (UEFA EURO Fantasy)
          </h3>
          <p className="mt-0.5 text-[13.5px] text-[var(--text-muted)]">
            Reglas aplicadas en cada jornada del torneo
          </p>

          <ul className="mt-4 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
            {SCORING_RULES.map((rule) => {
              const isOutsideRule = rule.action
                .toLowerCase()
                .includes("fuera del área");
              const disabledByLeague =
                isOutsideRule && !league.allowOutsideBoxBonus;
              const isNegative = rule.points.startsWith("-");
              const isMultiplier = rule.points.startsWith("x");
              const isInfo = rule.points === "Info";

              return (
                <li
                  key={rule.action}
                  className={`flex items-center justify-between gap-3 py-2.5 text-[14px] ${
                    disabledByLeague ? "opacity-50" : ""
                  }`}
                >
                  <div>
                    <p className="font-medium text-[var(--text-primary)]">
                      {rule.action}
                      {disabledByLeague ? " (Desactivado en esta liga)" : ""}
                    </p>
                    {rule.note ? (
                      <p className="text-[13px] text-[var(--text-muted)]">
                        {rule.note}
                      </p>
                    ) : null}
                  </div>
                  <span
                    className={`shrink-0 font-bold tabular-nums ${
                      disabledByLeague
                        ? "text-[var(--text-muted)]"
                        : isNegative
                          ? "text-[var(--status-danger)]"
                          : isMultiplier
                            ? "text-[var(--accent-gold)]"
                            : isInfo
                              ? "text-[var(--brand-navy)]"
                              : "text-[var(--status-positive)]"
                    }`}
                  >
                    {disabledByLeague ? "0 pts" : rule.points}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
});
