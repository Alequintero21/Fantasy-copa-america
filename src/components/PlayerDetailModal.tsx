"use client";

import { AlertTriangle, Repeat2, X } from "lucide-react";
import { useEffect, useMemo } from "react";
import { PLAYER_MAP, POSITION_LABELS, TEAMS } from "../data/copa-america";
import {
  calculatePlayerMatchPoints,
  evaluateCaptainSwitch,
  evaluateSwapEligibility,
  getActiveTeamCodes,
  getTeamFixtureMap,
} from "../lib/fantasy-logic";
import type {
  ManagerTeam,
  MatchFixture,
  Player,
  PlayerMatchStats,
  Position,
} from "../types/fantasy";
import { DomesticFormCard } from "./DomesticFormCard";
import { PlayerAvatar } from "./PlayerAvatar";

interface PlayerDetailModalProps {
  player: Player;
  manager: ManagerTeam;
  fixtures: MatchFixture[];
  liveStatsMap: Record<string, PlayerMatchStats>;
  allowOutsideBoxBonus: boolean;
  roundStarted: boolean;
  onClose: () => void;
  onSelectCaptain?: (playerId: string) => void;
  onSelectViceCaptain?: (playerId: string) => void;
  onSwapPlayers?: (starterId: string, benchId: string) => void;
}

const POSITION_SCORING_HINTS: Record<
  Position,
  ReadonlyArray<{ label: string; pts: string }>
> = {
  POR: [
    { label: "Portería a 0", pts: "+4" },
    { label: "3 atajadas", pts: "+1" },
    { label: "Penal atajado", pts: "+5" },
  ],
  DEF: [
    { label: "Gol", pts: "+6" },
    { label: "Portería a 0", pts: "+4" },
    { label: "Asistencia", pts: "+3" },
  ],
  MED: [
    { label: "Gol", pts: "+5" },
    { label: "Asistencia", pts: "+3" },
    { label: "3 recup.", pts: "+1" },
  ],
  DEL: [
    { label: "Gol", pts: "+4" },
    { label: "Asistencia", pts: "+3" },
    { label: "60+ min", pts: "+2" },
  ],
};

function formatStatusLabel(
  status: Player["status"],
  eliminated: boolean,
): string | null {
  if (eliminated) return "Selección eliminada";
  if (status === "lesionado") return "Lesionado";
  if (status === "suspendido") return "Suspendido";
  if (status === "duda") return "En duda";
  return null;
}

function formatShortSwapReason(reason?: string): string {
  if (!reason) return "No disponible";
  const lower = reason.toLowerCase();
  if (lower.includes("formación") || lower.includes("esquema")) {
    return "Formación inválida";
  }
  if (lower.includes("espera a que termine")) {
    return "Partido en curso";
  }
  if (
    lower.includes("ya comenzó") ||
    lower.includes("finalizó su partido") ||
    lower.includes("ya jugó")
  ) {
    return "Ya jugó";
  }
  if (lower.includes("tarjeta roja")) {
    return "Expulsado";
  }
  if (lower.includes("eliminada")) {
    return "Eliminado";
  }
  return reason;
}

export function PlayerDetailModal({
  player,
  manager,
  fixtures,
  liveStatsMap,
  allowOutsideBoxBonus,
  roundStarted,
  onClose,
  onSelectCaptain,
  onSelectViceCaptain,
  onSwapPlayers,
}: PlayerDetailModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const team = TEAMS[player.teamCode];
  const isStarter = manager.starterIds.includes(player.id);
  const isCaptain = manager.captainId === player.id;
  const isViceCaptain = manager.viceCaptainId === player.id;

  const teamFixtureMap = useMemo(() => getTeamFixtureMap(fixtures), [fixtures]);
  const activeTeamCodes = useMemo(
    () => getActiveTeamCodes(fixtures),
    [fixtures],
  );
  const eliminated =
    activeTeamCodes.size > 0 && !activeTeamCodes.has(player.teamCode);
  const fixture = teamFixtureMap.get(player.teamCode);
  const matchday = fixtures[0]?.matchday ?? 1;

  const stats = liveStatsMap[player.id];
  const pointsData = useMemo(
    () =>
      calculatePlayerMatchPoints(stats, player.position, {
        allowOutsideBoxBonus,
      }),
    [stats, player.position, allowOutsideBoxBonus],
  );

  const displayedTotal = isCaptain ? pointsData.total * 2 : pointsData.total;
  const statusLabel = formatStatusLabel(player.status, eliminated);

  const captainCheck = useMemo(() => {
    if (!isStarter) {
      return {
        ok: false,
        isMidMatchday: false,
        reason: "Solo un titular puede ser capitán",
      };
    }
    return evaluateCaptainSwitch(manager, player.id, fixtures);
  }, [isStarter, manager, player.id, fixtures]);

  const canSetVice = Boolean(
    onSelectViceCaptain && !roundStarted && !isCaptain && !isViceCaptain,
  );

  const swapTargets = useMemo(() => {
    const poolIds = isStarter ? manager.benchIds : manager.starterIds;
    const mapped = poolIds
      .map((candidateId) => {
        const candidate = PLAYER_MAP.get(candidateId);
        if (!candidate) return null;
        const starterId = isStarter ? player.id : candidateId;
        const benchId = isStarter ? candidateId : player.id;
        const check = evaluateSwapEligibility(
          manager,
          starterId,
          benchId,
          fixtures,
        );
        return {
          candidate,
          starterId,
          benchId,
          ...check,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    return mapped.toSorted((a, b) => Number(b.ok) - Number(a.ok));
  }, [isStarter, manager, player.id, fixtures]);

  const fixtureContextLine = useMemo(() => {
    if (eliminated || !fixture) {
      return "Sin partido en esta jornada";
    }
    const isHome = fixture.homeTeam === player.teamCode;
    const oppCode = isHome ? fixture.awayTeam : fixture.homeTeam;
    const oppTeam = TEAMS[oppCode];

    if (fixture.status === "proximo") {
      return `vs ${oppTeam?.flag ?? ""} ${oppTeam?.name ?? oppCode} (${isHome ? "Local" : "Visita"}) · ${fixture.kickoffLabel}`;
    }
    if (fixture.status === "en_vivo") {
      return `${fixture.homeTeam} ${fixture.homeScore}-${fixture.awayScore} ${fixture.awayTeam} · ${fixture.minute}'`;
    }
    if (fixture.status === "finalizado") {
      return `${fixture.homeTeam} ${fixture.homeScore}-${fixture.awayScore} ${fixture.awayTeam} · Finalizado`;
    }
    if (fixture.status === "suspendido") {
      return `${fixture.homeTeam} ${fixture.homeScore}-${fixture.awayScore} ${fixture.awayTeam} · Suspendido`;
    }
    return `${fixture.homeTeam} vs ${fixture.awayTeam} · Pospuesto`;
  }, [eliminated, fixture, player.teamCode]);

  const captaincyStatusHint = isCaptain
    ? "Capitán actual"
    : isViceCaptain
      ? "Vicecapitán actual"
      : "Elige brazalete";

  const viceSublabel = isCaptain
    ? "Ya es Capitán"
    : roundStarted && !isViceCaptain
      ? "Solo pre-jornada"
      : "Hereda ×2";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Opciones de ${player.name}`}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-2xl border border-[var(--border-subtle)] bg-white text-[var(--text-primary)] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="h-1 w-full shrink-0"
          style={{ backgroundColor: team?.primaryColor ?? "#0a1d42" }}
        />

        {/* Cabecera fija */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="relative shrink-0">
              <PlayerAvatar player={player} size="lg" useFullPhoto />
              {isCaptain ? (
                <span
                  title="Capitán (×2)"
                  className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[var(--accent-gold-strong)] text-[12px] font-extrabold text-[var(--brand-navy)] shadow"
                >
                  C
                </span>
              ) : isViceCaptain ? (
                <span
                  title="Vicecapitán (hereda ×2)"
                  className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[var(--brand-navy)] text-[10.5px] font-extrabold text-white shadow"
                >
                  VC
                </span>
              ) : null}
            </div>

            <div className="min-w-0">
              <h3 className="truncate font-display text-[26px] font-bold leading-none text-[var(--text-primary)]">
                {player.name}
              </h3>
              <p className="mt-1 text-[13.5px] text-[var(--text-muted)] tabular-nums">
                {team?.flag} {team?.name ?? player.teamCode} ·{" "}
                {POSITION_LABELS[player.position]} · {player.price.toFixed(1)}M
              </p>
              {statusLabel ? (
                <p
                  className={`mt-0.5 text-[12.5px] font-semibold ${
                    eliminated
                      ? "text-[var(--text-muted)]"
                      : player.status === "duda"
                        ? "text-[var(--status-warning)]"
                        : "text-[var(--status-danger)]"
                  }`}
                >
                  {statusLabel}
                </p>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de jugador"
            className="shrink-0 rounded-lg p-1.5 text-[var(--text-muted)] transition-[background-color,color] duration-150 ease-snappy hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cuerpo desplazable */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* A. Detalle de puntos de jornada */}
          <section
            aria-label="Detalle de puntos de jornada"
            className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-[14px] font-bold text-[var(--text-primary)]">
                  Jornada {matchday}
                </p>
                <p className="mt-0.5 truncate text-[13px] text-[var(--text-muted)] tabular-nums">
                  {fixtureContextLine}
                </p>
                {stats && stats.minutes > 0 ? (
                  <p className="mt-0.5 text-[12.5px] font-medium text-[var(--text-muted)] tabular-nums">
                    {stats.minutes}&apos; jugados
                    {typeof stats.rating === "number"
                      ? ` · Nota ${stats.rating.toFixed(1)}`
                      : ""}
                    {stats.isMotm ? " · MVP" : ""}
                  </p>
                ) : null}
              </div>

              <div className="shrink-0 text-right tabular-nums">
                <div className="flex items-baseline justify-end gap-1">
                  <span className="font-display text-[32px] font-extrabold leading-none text-[var(--brand-navy)]">
                    {displayedTotal}
                  </span>
                  <span className="text-[13px] font-bold text-[var(--text-muted)]">
                    pts
                  </span>
                </div>
                {isCaptain ? (
                  <p className="mt-0.5 text-[12px] font-bold text-[var(--status-warning)]">
                    {pointsData.total} × 2
                  </p>
                ) : null}
              </div>
            </div>

            <div className="border-t border-[var(--border-subtle)] bg-white">
              {pointsData.breakdown.length > 0 ? (
                <>
                  <ul className="divide-y divide-[var(--border-subtle)]">
                    {pointsData.breakdown.map((item) => (
                      <li
                        key={item.label}
                        className="flex items-center justify-between gap-3 px-4 py-2 text-[13.5px]"
                      >
                        <span className="text-[var(--text-primary)]">
                          {item.label}
                        </span>
                        <span
                          className={`font-bold tabular-nums ${
                            item.points >= 0
                              ? "text-[var(--status-positive)]"
                              : "text-[var(--status-danger)]"
                          }`}
                        >
                          {item.points > 0 ? `+${item.points}` : item.points}
                        </span>
                      </li>
                    ))}

                    {isCaptain ? (
                      <li className="flex items-center justify-between gap-3 bg-[#fef7e6]/80 px-4 py-2 text-[13.5px]">
                        <span className="font-semibold text-[var(--brand-navy)]">
                          Bono Capitán (×2)
                        </span>
                        <span className="font-bold tabular-nums text-[var(--status-warning)]">
                          {pointsData.total >= 0
                            ? `+${pointsData.total}`
                            : pointsData.total}
                        </span>
                      </li>
                    ) : null}
                  </ul>

                  {stats ? (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-4 py-2 text-[12.5px] text-[var(--text-muted)] tabular-nums">
                      <span>Minutos: {stats.minutes}&apos;</span>
                      <span>Recuperaciones: {stats.ballRecoveries}</span>
                      {player.position === "POR" || stats.saves > 0 ? (
                        <span>Atajadas: {stats.saves}</span>
                      ) : null}
                    </div>
                  ) : null}
                </>
              ) : (
                <>
                  <p className="px-4 py-3 text-[13.5px] text-[var(--text-muted)]">
                    {fixture?.status === "proximo"
                      ? "Partido aún no iniciado. Aquí verás el desglose punto por punto."
                      : "Sin minutos ni acciones puntuables en esta jornada."}
                  </p>
                  <div className="grid grid-cols-3 divide-x divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 py-2 text-center tabular-nums">
                    {POSITION_SCORING_HINTS[player.position].map((hint) => (
                      <div key={hint.label} className="px-2">
                        <p className="text-[12px] text-[var(--text-muted)]">
                          {hint.label}
                        </p>
                        <p className="text-[13px] font-bold text-[var(--brand-navy)]">
                          {hint.pts}
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>

          {/* Forma domestica (Sofascore 0-5 estrellas) */}
          <DomesticFormCard player={player} />

          {/* B. Control segmentado de Capitania */}
          {isStarter && onSelectCaptain ? (
            <section aria-label="Control de capitanía">
              <div className="flex items-center justify-between gap-2 text-[13.5px]">
                <span className="font-bold text-[var(--text-primary)]">
                  Capitanía
                </span>
                <span className="text-[12.5px] font-medium text-[var(--text-muted)]">
                  {captaincyStatusHint}
                </span>
              </div>

              <div
                role="radiogroup"
                aria-label="Rol de capitanía"
                className="mt-2 grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={isCaptain}
                  disabled={isCaptain || !captainCheck.ok}
                  title={captainCheck.reason}
                  onClick={() => {
                    onSelectCaptain(player.id);
                    onClose();
                  }}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-[background-color,color,opacity] duration-150 ease-snappy ${
                    isCaptain
                      ? "bg-[var(--brand-navy)] text-white shadow-sm"
                      : captainCheck.ok
                        ? "bg-white text-[var(--text-primary)] hover:bg-[#eef3fa]"
                        : "cursor-not-allowed bg-white/60 text-[var(--text-muted)] opacity-55"
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold ${
                      isCaptain
                        ? "bg-[var(--accent-gold-strong)] text-[var(--brand-navy)]"
                        : captainCheck.ok
                          ? "bg-[#fef7e6] text-[var(--status-warning)] ring-1 ring-[var(--accent-gold)]/50"
                          : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                    }`}
                  >
                    C
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-bold leading-tight">
                      Capitán
                    </span>
                    <span
                      className={`block truncate text-[12px] leading-tight ${
                        isCaptain ? "text-white/80" : "text-[var(--text-muted)]"
                      }`}
                    >
                      Puntos ×2
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={isViceCaptain}
                  disabled={!canSetVice}
                  onClick={() => {
                    onSelectViceCaptain?.(player.id);
                    onClose();
                  }}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-[background-color,color,opacity] duration-150 ease-snappy ${
                    isViceCaptain
                      ? "bg-[var(--brand-navy)] text-white shadow-sm"
                      : canSetVice
                        ? "bg-white text-[var(--text-primary)] hover:bg-[#eef3fa]"
                        : "cursor-not-allowed bg-white/60 text-[var(--text-muted)] opacity-55"
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                      isViceCaptain
                        ? "bg-white text-[var(--brand-navy)]"
                        : canSetVice
                          ? "bg-[#eef3fa] text-[var(--brand-navy)] ring-1 ring-[var(--brand-navy)]/25"
                          : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                    }`}
                  >
                    VC
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-bold leading-tight">
                      Vicecapitán
                    </span>
                    <span
                      className={`block truncate text-[12px] leading-tight ${
                        isViceCaptain
                          ? "text-white/80"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      {viceSublabel}
                    </span>
                  </span>
                </button>
              </div>

              {!isCaptain && !captainCheck.ok && captainCheck.reason ? (
                <p className="mt-1.5 text-[12.5px] text-[var(--text-muted)]">
                  {captainCheck.reason}
                </p>
              ) : null}

              {roundStarted && !manager.manualActionLockedAutosubs ? (
                <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-[var(--status-warning)]/35 bg-[#fef7e6] px-3 py-2 text-[12.5px] text-[var(--status-warning)]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Cambiar de capitán o hacer una sustitución manual durante la jornada desactiva las sustituciones automáticas.
                  </span>
                </div>
              ) : null}
            </section>
          ) : null}

          {/* C. Lista de sustituciones sin recorte */}
          {onSwapPlayers ? (
            <section aria-label="Opciones de sustitución">
              <p className="mb-2 flex items-center gap-1.5 text-[13.5px] font-bold text-[var(--text-primary)]">
                <Repeat2 className="h-4 w-4 text-[var(--brand-navy)]" />
                <span>
                  {isStarter
                    ? "Sustituir por un suplente"
                    : "Ingresar por un titular"}
                </span>
              </p>

              <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white">
                {swapTargets.map((target) => {
                  const candidateTeam = TEAMS[target.candidate.teamCode];
                  return (
                    <button
                      key={target.candidate.id}
                      type="button"
                      disabled={!target.ok}
                      title={target.reason}
                      onClick={() => {
                        onSwapPlayers(target.starterId, target.benchId);
                        onClose();
                      }}
                      className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-[13.5px] transition-[background-color,opacity] duration-150 ease-snappy ${
                        target.ok
                          ? "bg-white hover:bg-[#eef3fa]"
                          : "cursor-not-allowed bg-[var(--bg-canvas)]/65 opacity-55"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="w-8 shrink-0 text-[12px] font-bold text-[var(--brand-navy)]">
                          {target.candidate.position}
                        </span>
                        <span aria-hidden="true" className="shrink-0">
                          {candidateTeam?.flag}
                        </span>
                        <span className="truncate font-semibold text-[var(--text-primary)]">
                          {target.candidate.shortName}
                        </span>
                      </span>

                      <span
                        className={`max-w-[46%] shrink-0 truncate text-[12.5px] font-semibold tabular-nums ${
                          target.ok
                            ? "text-[var(--brand-navy)]"
                            : "text-[var(--text-muted)]"
                        }`}
                      >
                        {target.ok
                          ? `→ ${target.nextFormation}`
                          : formatShortSwapReason(target.reason)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
