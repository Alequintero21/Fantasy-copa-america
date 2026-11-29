"use client";

import { Crown, ListFilter, Plus, Repeat2, X } from "lucide-react";
import { memo, useMemo, useState } from "react";
import {
  FORMATIONS,
  PLAYER_MAP,
  POSITION_LABELS,
  TEAMS,
} from "../data/copa-america";
import {
  calculatePlayerMatchPoints,
  evaluateCaptainSwitch,
  evaluateSwapEligibility,
  getTeamFixtureMap,
} from "../lib/fantasy-logic";
import type {
  ManagerTeam,
  MatchFixture,
  Player,
  PlayerMatchStats,
  Position,
} from "../types/fantasy";
import { PlayerAvatar } from "./PlayerAvatar";

export type PitchBadgeMode = "rival" | "fecha" | "puntos" | "precio";

const BADGE_MODE_LABELS: Record<PitchBadgeMode, string> = {
  rival: "Rival",
  fecha: "Fecha",
  puntos: "Puntos",
  precio: "Precio",
};

interface PitchViewProps {
  mode?: "equipo" | "transferencias" | "preview";
  subsMode?: boolean;
  manager: ManagerTeam;
  fixtures: MatchFixture[];
  liveStatsMap: Record<string, PlayerMatchStats>;
  allowOutsideBoxBonus: boolean;
  incomingHighlightIds?: ReadonlySet<string>;
  onSelectCaptain?: (playerId: string) => void;
  onSwapPlayers?: (starterId: string, benchId: string) => void;
  onRemovePlayer?: (playerId: string, position: Position) => void;
  onFilterPosition?: (position: Position | "ALL") => void;
}

// Orientacion igual a la captura de referencia: DEL arriba -> MED -> DEF -> POR abajo -> Banco
const ROW_ORDER: readonly Position[] = ["DEL", "MED", "DEF", "POR"];

const PITCH_LINES = (
  <div className="pitch-turf pointer-events-none absolute inset-0 rounded-t-2xl border-b border-white/30">
    <div className="absolute inset-2.5 rounded-t-xl border border-white/40" />
    {/* Area superior (ataque) */}
    <div className="mx-auto mt-2.5 h-14 w-44 rounded-b-lg border-x border-b border-white/40 sm:w-56" />
    {/* Linea de medio campo */}
    <div className="absolute inset-x-2.5 top-1/2 border-t border-white/40" />
    {/* Circulo central */}
    <div className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/40 sm:h-28 sm:w-28" />
    <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/55" />
    {/* Area inferior (portero) */}
    <div className="absolute bottom-0 left-1/2 h-14 w-44 -translate-x-1/2 rounded-t-lg border-x border-t border-white/40 sm:w-56" />
  </div>
);

function formatBadgeText(
  player: Player,
  badgeMode: PitchBadgeMode,
  fixture: MatchFixture | undefined,
  displayPoints: number,
): string {
  if (badgeMode === "precio") {
    return `${player.price.toFixed(1)}M`;
  }
  if (badgeMode === "puntos") {
    return `${displayPoints} pts`;
  }
  if (badgeMode === "fecha") {
    if (!fixture) return "Por definir";
    if (fixture.status === "en_vivo") return `${fixture.minute}' en juego`;
    if (fixture.status === "finalizado") return "Finalizado";
    return fixture.kickoffLabel;
  }
  // rival
  if (!fixture) return player.teamCode;
  const isHome = fixture.homeTeam === player.teamCode;
  const opp = isHome ? fixture.awayTeam : fixture.homeTeam;
  return `v ${opp} (${isHome ? "L" : "V"})`;
}

export const PitchView = memo(function PitchView({
  mode = "equipo",
  subsMode = false,
  manager,
  fixtures,
  liveStatsMap,
  allowOutsideBoxBonus,
  incomingHighlightIds,
  onSelectCaptain,
  onSwapPlayers,
  onRemovePlayer,
  onFilterPosition,
}: PitchViewProps) {
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [selectedForSubId, setSelectedForSubId] = useState<string | null>(null);
  const [badgeMode, setBadgeMode] = useState<PitchBadgeMode>(
    mode === "transferencias" || mode === "preview" ? "precio" : "rival",
  );
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);

  const teamFixtureMap = useMemo(() => getTeamFixtureMap(fixtures), [fixtures]);

  const startersByPos = useMemo(() => {
    const grouped: Record<Position, Player[]> = {
      POR: [],
      DEF: [],
      MED: [],
      DEL: [],
    };
    for (const id of manager.starterIds) {
      const p = PLAYER_MAP.get(id);
      if (p) grouped[p.position].push(p);
    }
    return grouped;
  }, [manager.starterIds]);

  const benchPlayers = useMemo(
    () =>
      manager.benchIds
        .map((id) => PLAYER_MAP.get(id))
        .filter((p): p is Player => Boolean(p)),
    [manager.benchIds],
  );

  // Calcular objetivos legales cuando estamos en modo Cambios (subsMode)
  const eligibleSubTargets = useMemo(() => {
    const validMap = new Map<string, { starterId: string; benchId: string }>();
    if (!subsMode || !selectedForSubId) return validMap;

    const selectedIsStarter = manager.starterIds.includes(selectedForSubId);
    const pool = selectedIsStarter ? manager.benchIds : manager.starterIds;

    for (const candidateId of pool) {
      const starterId = selectedIsStarter ? selectedForSubId : candidateId;
      const benchId = selectedIsStarter ? candidateId : selectedForSubId;
      const check = evaluateSwapEligibility(manager, starterId, benchId, fixtures);
      if (check.ok) {
        validMap.set(candidateId, { starterId, benchId });
      }
    }
    return validMap;
  }, [subsMode, selectedForSubId, manager, fixtures]);

  const handlePlayerClick = (player: Player) => {
    if (mode === "preview") return;

    if (mode === "transferencias") {
      onRemovePlayer?.(player.id, player.position);
      return;
    }

    if (subsMode) {
      if (selectedForSubId === player.id) {
        setSelectedForSubId(null);
        return;
      }
      const matchTarget = eligibleSubTargets.get(player.id);
      if (matchTarget) {
        onSwapPlayers?.(matchTarget.starterId, matchTarget.benchId);
        setSelectedForSubId(null);
        return;
      }
      setSelectedForSubId(player.id);
      return;
    }

    setSelectedPlayerId(player.id);
  };

  const selectedPlayer = selectedPlayerId
    ? PLAYER_MAP.get(selectedPlayerId) ?? null
    : null;
  const selectedIsStarter = selectedPlayerId
    ? manager.starterIds.includes(selectedPlayerId)
    : false;

  const selectedStats = selectedPlayerId
    ? liveStatsMap[selectedPlayerId]
    : undefined;
  const selectedPointsData = selectedPlayer
    ? calculatePlayerMatchPoints(selectedStats, selectedPlayer.position, {
        allowOutsideBoxBonus,
      })
    : { total: 0, breakdown: [] };

  const selectedCaptainCheck =
    selectedPlayer && selectedIsStarter
      ? evaluateCaptainSwitch(manager, selectedPlayer.id, fixtures)
      : {
          ok: false,
          isMidMatchday: false,
          reason: "Solo un titular puede ser capitán",
        };

  const modalSwapTargets = useMemo(() => {
    if (!selectedPlayer) return [];
    const poolIds = selectedIsStarter ? manager.benchIds : manager.starterIds;
    return poolIds
      .map((candidateId) => {
        const candidate = PLAYER_MAP.get(candidateId);
        if (!candidate) return null;
        const starterId = selectedIsStarter ? selectedPlayer.id : candidateId;
        const benchId = selectedIsStarter ? candidateId : selectedPlayer.id;
        const check = evaluateSwapEligibility(manager, starterId, benchId, fixtures);
        return {
          candidate,
          starterId,
          benchId,
          ...check,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [selectedPlayer, selectedIsStarter, manager, fixtures]);

  // Si hay huecos en transferencias usamos limites de posicion maximos/formacion actual
  const activeFormationLimits = FORMATIONS[manager.formation];

  return (
    <section
      aria-label="Cancha táctica y banco de suplentes"
      className="overflow-hidden rounded-2xl border border-[#c7d9cc] shadow-sm"
    >
      {/* Campo de cesped verde */}
      <div className="relative px-2 pb-14 pt-5 sm:px-5 sm:pb-12 sm:pt-6">
        {PITCH_LINES}

        <div className="relative z-10 flex min-h-[430px] flex-col justify-between gap-5 sm:min-h-[480px]">
          {ROW_ORDER.map((position) => {
            const playersInPos = startersByPos[position];
            const targetCount = Math.max(
              playersInPos.length,
              activeFormationLimits[position],
            );
            const slots = Array.from(
              { length: targetCount },
              (_, idx) => playersInPos[idx] ?? null,
            );

            return (
              <div
                key={position}
                className="flex w-full flex-wrap items-start justify-center gap-1.5 sm:gap-4"
              >
                {slots.map((player, index) => {
                  if (!player) {
                    return (
                      <button
                        key={`empty-${position}-${index}`}
                        type="button"
                        onClick={() => onFilterPosition?.(position)}
                        title={`Fichar ${POSITION_LABELS[position]}`}
                        className="group flex w-[80px] flex-col items-center transition-[transform] duration-150 ease-snappy hover:-translate-y-0.5 sm:w-[100px]"
                      >
                        <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-dashed border-white/75 bg-white/15 text-white transition-[background-color] duration-150 ease-snappy group-hover:bg-white/25 sm:h-[52px] sm:w-[52px]">
                          <Plus className="h-5 w-5" />
                        </div>
                        <div className="mt-1.5 w-full overflow-hidden rounded-md shadow-sm">
                          <div className="bg-white/95 px-1.5 py-0.5 text-center text-[13px] font-bold leading-tight text-[var(--text-primary)]">
                            Fichar
                          </div>
                          <div className="bg-[var(--brand-navy)] px-1.5 py-0.5 text-center text-[13px] font-semibold leading-tight text-white">
                            {position}
                          </div>
                        </div>
                      </button>
                    );
                  }

                  const isCaptain = player.id === manager.captainId;
                  const stat = liveStatsMap[player.id];
                  const fixture = teamFixtureMap.get(player.teamCode);
                  const rawPoints = calculatePlayerMatchPoints(
                    stat,
                    player.position,
                    { allowOutsideBoxBonus },
                  ).total;
                  const displayPoints = isCaptain ? rawPoints * 2 : rawPoints;

                  const isSelectedForSub =
                    subsMode && selectedForSubId === player.id;
                  const isEligibleForSub =
                    subsMode && eligibleSubTargets.has(player.id);
                  const isIncoming = incomingHighlightIds?.has(player.id) ?? false;

                  const bottomLabel = formatBadgeText(
                    player,
                    badgeMode,
                    fixture,
                    displayPoints,
                  );

                  return (
                    <button
                      key={player.id}
                      type="button"
                      onClick={() => handlePlayerClick(player)}
                      className={`group relative flex w-[80px] flex-col items-center transition-[transform,opacity] duration-150 ease-snappy sm:w-[102px] ${
                        mode === "preview"
                          ? "cursor-default"
                          : "hover:-translate-y-0.5"
                      } ${
                        subsMode &&
                        selectedForSubId &&
                        !isSelectedForSub &&
                        !isEligibleForSub
                          ? "opacity-55"
                          : ""
                      }`}
                    >
                      <div className="relative flex flex-col items-center">
                        {isCaptain ? (
                          <span
                            title="Capitán (puntos x2)"
                            className="absolute -right-1 -top-1 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--brand-navy)] bg-[var(--accent-gold-strong)] text-[12px] font-extrabold text-[var(--brand-navy)] shadow"
                          >
                            C
                          </span>
                        ) : null}

                        {isIncoming ? (
                          <span className="absolute -left-1.5 -top-1.5 z-10 rounded-full bg-[#0f8a52] px-1.5 py-0.5 text-[11px] font-bold leading-none text-white shadow">
                            Nuevo
                          </span>
                        ) : null}

                        <div
                          className={`rounded-full transition-[box-shadow] duration-150 ease-snappy ${
                            isSelectedForSub
                              ? "ring-4 ring-[var(--accent-gold-strong)]"
                              : isEligibleForSub
                                ? "ring-4 ring-white"
                                : ""
                          }`}
                        >
                          <PlayerAvatar player={player} size="pitch" />
                        </div>
                      </div>

                      <div className="mt-1.5 w-full overflow-hidden rounded-md shadow-[0_2px_6px_rgba(10,29,66,0.3)]">
                        <div className="truncate bg-white px-1.5 py-0.5 text-center text-[13px] font-bold leading-tight text-[var(--text-primary)]">
                          {player.shortName}
                        </div>
                        <div
                          className={`truncate px-1.5 py-0.5 text-center text-[13px] font-semibold leading-tight tabular-nums ${
                            isCaptain && badgeMode === "puntos"
                              ? "bg-[var(--accent-gold-strong)] text-[var(--brand-navy)]"
                              : "bg-[var(--brand-navy)] text-white"
                          }`}
                        >
                          {bottomLabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Boton flotante inferior izquierdo para filtrar la caja inferior (como "Opponent" en UCL Fantasy) */}
        <div className="absolute bottom-3 left-3 z-20">
          {filterMenuOpen ? (
            <div
              role="menu"
              aria-label="Dato mostrado debajo del jugador"
              className="mb-1.5 w-40 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white py-1 shadow-xl"
            >
              {(["rival", "fecha", "puntos", "precio"] as const).map((option) => {
                const active = badgeMode === option;
                return (
                  <button
                    key={option}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    onClick={() => {
                      setBadgeMode(option);
                      setFilterMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-[13.5px] font-semibold transition-[background-color,color] duration-150 ease-snappy ${
                      active
                        ? "bg-[var(--brand-navy)] text-white"
                        : "text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                    }`}
                  >
                    <span>{BADGE_MODE_LABELS[option]}</span>
                    {active ? <span className="text-xs">✓</span> : null}
                  </button>
                );
              })}
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => setFilterMenuOpen((open) => !open)}
            className="inline-flex items-center gap-2 rounded-full bg-[#063e24]/90 px-3.5 py-1.5 text-[13px] font-semibold text-white shadow-md backdrop-blur-sm transition-[background-color] duration-150 ease-snappy hover:bg-[#052e1b]"
          >
            <ListFilter className="h-3.5 w-3.5" />
            <span>{BADGE_MODE_LABELS[badgeMode]}</span>
          </button>
        </div>
      </div>

      {/* Bandeja de suplentes integrada al pie del campo */}
      <div className="border-t border-[#c7d9cc] bg-[#e7efe9] px-3 py-3 sm:px-5">
        <div className="grid grid-cols-4 gap-2 sm:gap-4">
          {Array.from({ length: 4 }, (_, idx) => {
            const player = benchPlayers[idx] ?? null;
            const slotLabel =
              idx === 0
                ? "POR"
                : player
                  ? `${idx}. ${player.position}`
                  : `${idx}. Sup`;

            if (!player) {
              return (
                <button
                  key={`bench-empty-${idx}`}
                  type="button"
                  onClick={() => onFilterPosition?.(idx === 0 ? "POR" : "ALL")}
                  className="flex flex-col items-center rounded-xl border border-dashed border-[#9db8a6] bg-white/60 py-2 text-[13px] font-semibold text-[var(--text-muted)] transition-[border-color,color] duration-150 ease-snappy hover:border-[var(--brand-navy)] hover:text-[var(--text-primary)]"
                >
                  <Plus className="h-4 w-4" />
                  <span className="mt-1">{slotLabel}</span>
                </button>
              );
            }

            const stat = liveStatsMap[player.id];
            const fixture = teamFixtureMap.get(player.teamCode);
            const pts = calculatePlayerMatchPoints(stat, player.position, {
              allowOutsideBoxBonus,
            }).total;

            const isSelectedForSub = subsMode && selectedForSubId === player.id;
            const isEligibleForSub =
              subsMode && eligibleSubTargets.has(player.id);
            const isIncoming = incomingHighlightIds?.has(player.id) ?? false;

            const bottomLabel = formatBadgeText(
              player,
              badgeMode,
              fixture,
              pts,
            );

            return (
              <button
                key={player.id}
                type="button"
                onClick={() => handlePlayerClick(player)}
                className={`group relative flex flex-col items-center transition-[transform,opacity] duration-150 ease-snappy ${
                  mode === "preview" ? "cursor-default" : "hover:-translate-y-0.5"
                } ${
                  subsMode &&
                  selectedForSubId &&
                  !isSelectedForSub &&
                  !isEligibleForSub
                    ? "opacity-55"
                    : ""
                }`}
              >
                <div className="relative">
                  {isIncoming ? (
                    <span className="absolute -left-1.5 -top-1.5 z-10 rounded-full bg-[#0f8a52] px-1.5 py-0.5 text-[11px] font-bold leading-none text-white shadow">
                      Nuevo
                    </span>
                  ) : null}
                  <div
                    className={`rounded-full transition-[box-shadow] duration-150 ease-snappy ${
                      isSelectedForSub
                        ? "ring-4 ring-[var(--accent-gold-strong)]"
                        : isEligibleForSub
                          ? "ring-4 ring-[var(--brand-navy)]"
                          : ""
                    }`}
                  >
                    <PlayerAvatar player={player} size="bench" />
                  </div>
                </div>

                <div className="mt-1 w-full overflow-hidden rounded-md shadow-sm">
                  <div className="truncate bg-white px-1 py-0.5 text-center text-[13px] font-bold leading-tight text-[var(--text-primary)]">
                    {player.shortName}
                  </div>
                  <div className="truncate bg-[var(--brand-navy)] px-1 py-0.5 text-center text-[13px] font-semibold leading-tight tabular-nums text-white">
                    {bottomLabel}
                  </div>
                </div>
                <span className="mt-1 text-[13px] font-semibold text-[var(--text-muted)]">
                  {slotLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Modal detalle jugador (solo en Mi Equipo fuera de modo Cambios) */}
      {selectedPlayer ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Opciones de ${selectedPlayer.name}`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setSelectedPlayerId(null)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl border border-[var(--border-subtle)] bg-white p-5 text-[var(--text-primary)] shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-3">
                <PlayerAvatar player={selectedPlayer} size="lg" useFullPhoto />
                <div>
                  <h3 className="font-display text-2xl font-bold leading-tight text-[var(--text-primary)]">
                    {selectedPlayer.name}
                  </h3>
                  <p className="text-[13.5px] text-[var(--text-muted)] tabular-nums">
                    {TEAMS[selectedPlayer.teamCode]?.flag}{" "}
                    {TEAMS[selectedPlayer.teamCode]?.name} ·{" "}
                    {POSITION_LABELS[selectedPlayer.position]} ·{" "}
                    {selectedPlayer.price.toFixed(1)}M
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlayerId(null)}
                aria-label="Cerrar panel de jugador"
                className="rounded-lg p-1.5 text-[var(--text-muted)] transition-[background-color,color] duration-150 ease-snappy hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between text-[15px] font-semibold">
                <span>Puntos de jornada</span>
                <span className="tabular-nums text-[var(--brand-navy)]">
                  {selectedPlayer.id === manager.captainId
                    ? `${selectedPointsData.total * 2} pts (${selectedPointsData.total} x2)`
                    : `${selectedPointsData.total} pts`}
                </span>
              </div>

              {selectedPointsData.breakdown.length > 0 ? (
                <ul className="mt-2 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                  {selectedPointsData.breakdown.map((item) => (
                    <li
                      key={item.label}
                      className="flex items-center justify-between py-1.5 text-[13.5px]"
                    >
                      <span className="text-[var(--text-muted)]">{item.label}</span>
                      <span
                        className={`font-semibold tabular-nums ${
                          item.points >= 0
                            ? "text-[var(--status-positive)]"
                            : "text-[var(--status-danger)]"
                        }`}
                      >
                        {item.points > 0 ? `+${item.points}` : item.points}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-[13.5px] text-[var(--text-muted)]">
                  Sin minutos registrados todavía en esta jornada.
                </p>
              )}
            </div>

            <div className="mt-5 space-y-3">
              {selectedIsStarter && onSelectCaptain ? (
                <button
                  type="button"
                  disabled={!selectedCaptainCheck.ok}
                  onClick={() => {
                    onSelectCaptain(selectedPlayer.id);
                    setSelectedPlayerId(null);
                  }}
                  title={selectedCaptainCheck.reason}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-navy)] px-4 py-2.5 text-[14px] font-bold text-white transition-[background-color,opacity] duration-150 ease-snappy hover:bg-[var(--brand-navy-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Crown className="h-4 w-4 text-[var(--accent-gold-strong)]" />
                  {selectedPlayer.id === manager.captainId
                    ? "Capitán actual (x2)"
                    : selectedCaptainCheck.ok
                      ? "Designar como Capitán (x2)"
                      : selectedCaptainCheck.reason}
                </button>
              ) : null}

              {onSwapPlayers ? (
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--text-primary)]">
                    <Repeat2 className="h-4 w-4 text-[var(--brand-navy)]" />
                    {selectedIsStarter
                      ? "Sustituir por un suplente"
                      : "Ingresar por un titular"}
                  </p>
                  <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                    {modalSwapTargets.map((target) => (
                      <button
                        key={target.candidate.id}
                        type="button"
                        disabled={!target.ok}
                        onClick={() => {
                          onSwapPlayers(target.starterId, target.benchId);
                          setSelectedPlayerId(null);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-left text-[13.5px] transition-[border-color,background-color] duration-150 ease-snappy hover:border-[var(--brand-navy)] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <span className="font-semibold text-[var(--text-primary)]">
                          {target.candidate.shortName} ({target.candidate.position})
                        </span>
                        <span className="text-[13px] text-[var(--text-muted)]">
                          {target.ok ? target.nextFormation : target.reason}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
});
