"use client";

import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Crown,
  ListFilter,
  Plus,
  Repeat2,
  ShieldAlert,
  X,
} from "lucide-react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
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
  getActiveTeamCodes,
  getTeamFixtureMap,
  hasMatchdayStarted,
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
  onSelectViceCaptain?: (playerId: string) => void;
  onSwapPlayers?: (starterId: string, benchId: string) => void;
  onReorderBench?: (fromIndex: number, toIndex: number) => void;
  onRemovePlayer?: (playerId: string, position: Position) => void;
  onFilterPosition?: (position: Position | "ALL") => void;
}

// Orientacion: DEL arriba -> MED -> DEF -> POR abajo -> Banco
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
  eliminated: boolean,
): string {
  if (badgeMode === "precio") {
    return `${player.price.toFixed(1)}M`;
  }
  if (badgeMode === "puntos") {
    return `${displayPoints} pts`;
  }
  if (badgeMode === "fecha") {
    if (eliminated) return "Eliminado";
    if (!fixture) return "Por definir";
    if (fixture.status === "en_vivo") return `${fixture.minute}' en juego`;
    if (fixture.status === "suspendido") return "Suspendido";
    if (fixture.status === "pospuesto") return "Pospuesto";
    if (fixture.status === "finalizado") return "Finalizado";
    return fixture.kickoffLabel;
  }
  // rival
  if (eliminated) return "Eliminado";
  if (!fixture) return player.teamCode;
  const isHome = fixture.homeTeam === player.teamCode;
  const opp = isHome ? fixture.awayTeam : fixture.homeTeam;
  return `v ${opp} (${isHome ? "L" : "V"})`;
}

function getPlayerStatusIndicator(
  player: Player,
  eliminated: boolean,
): { title: string; colorClass: string } | null {
  if (eliminated) {
    return { title: "Selección eliminada", colorClass: "bg-slate-600" };
  }
  if (player.status === "lesionado") {
    return { title: "Lesionado", colorClass: "bg-[var(--status-danger)]" };
  }
  if (player.status === "suspendido") {
    return { title: "Suspendido", colorClass: "bg-[var(--status-danger)]" };
  }
  if (player.status === "duda") {
    return { title: "Duda", colorClass: "bg-[var(--status-warning)]" };
  }
  return null;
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
  onSelectViceCaptain,
  onSwapPlayers,
  onReorderBench,
  onRemovePlayer,
  onFilterPosition,
}: PitchViewProps) {
  const roundStarted = useMemo(() => hasMatchdayStarted(fixtures), [fixtures]);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [selectedForSubId, setSelectedForSubId] = useState<string | null>(null);
  const [subBlockReason, setSubBlockReason] = useState<string | null>(null);
  const [badgeMode, setBadgeMode] = useState<PitchBadgeMode>(() =>
    mode === "transferencias" || mode === "preview"
      ? "precio"
      : hasMatchdayStarted(fixtures)
        ? "puntos"
        : "rival",
  );
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const filterMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!subsMode) {
      setSelectedForSubId(null);
      setSubBlockReason(null);
    }
  }, [subsMode]);

  useEffect(() => {
    if (mode === "equipo" && roundStarted) {
      setBadgeMode((prev) => (prev === "rival" ? "puntos" : prev));
    }
  }, [mode, roundStarted]);

  useEffect(() => {
    if (!selectedPlayerId && !filterMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedPlayerId(null);
        setFilterMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedPlayerId, filterMenuOpen]);

  useEffect(() => {
    if (!filterMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        filterMenuRef.current &&
        !filterMenuRef.current.contains(e.target as Node)
      ) {
        setFilterMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [filterMenuOpen]);

  const teamFixtureMap = useMemo(() => getTeamFixtureMap(fixtures), [fixtures]);
  const activeTeamCodes = useMemo(
    () => getActiveTeamCodes(fixtures),
    [fixtures],
  );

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

  const explainNoTargets = (player: Player) => {
    const isStarter = manager.starterIds.includes(player.id);
    const pool = isStarter ? manager.benchIds : manager.starterIds;
    for (const candidateId of pool) {
      const starterId = isStarter ? player.id : candidateId;
      const benchId = isStarter ? candidateId : player.id;
      const check = evaluateSwapEligibility(manager, starterId, benchId, fixtures);
      if (!check.ok && check.reason) {
        return check.reason;
      }
    }
    return `${player.shortName} no tiene reemplazos legales disponibles.`;
  };

  const handlePlayerClick = (player: Player) => {
    if (mode === "preview") return;

    if (mode === "transferencias") {
      onRemovePlayer?.(player.id, player.position);
      return;
    }

    if (subsMode) {
      if (selectedForSubId === player.id) {
        setSelectedForSubId(null);
        setSubBlockReason(null);
        return;
      }
      const matchTarget = eligibleSubTargets.get(player.id);
      if (matchTarget) {
        onSwapPlayers?.(matchTarget.starterId, matchTarget.benchId);
        setSelectedForSubId(null);
        setSubBlockReason(null);
        return;
      }
      setSelectedForSubId(player.id);

      // Evaluar si tiene al menos 1 objetivo valido
      const isStarter = manager.starterIds.includes(player.id);
      const pool = isStarter ? manager.benchIds : manager.starterIds;
      const hasAnyValid = pool.some((candidateId) => {
        const starterId = isStarter ? player.id : candidateId;
        const benchId = isStarter ? candidateId : player.id;
        return evaluateSwapEligibility(manager, starterId, benchId, fixtures).ok;
      });
      setSubBlockReason(hasAnyValid ? null : explainNoTargets(player));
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
  }, [selectedPlayer, selectedIsStarter, manager, fixtures]);

  const activeFormationLimits = FORMATIONS[manager.formation];
  const firstBenchIsGk =
    benchPlayers[0] && benchPlayers[0].position === "POR";

  return (
    <section
      aria-label="Cancha táctica y banco de suplentes"
      className="overflow-hidden rounded-2xl border border-[#c7d9cc] shadow-sm"
    >
      {subsMode && subBlockReason ? (
        <div className="flex items-center gap-2 border-b border-[var(--status-warning)]/40 bg-[#fef7e6] px-4 py-2 text-[13px] font-medium text-[var(--status-warning)]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{subBlockReason}</span>
        </div>
      ) : null}

      {/* Campo de cesped verde */}
      <div className="relative px-1.5 pb-14 pt-5 sm:px-5 sm:pb-12 sm:pt-6">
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
            const isFiveRow = slots.length >= 5;

            return (
              <div
                key={position}
                className={`flex w-full items-start justify-center ${
                  isFiveRow
                    ? "flex-nowrap gap-1 sm:gap-3"
                    : "flex-wrap gap-1.5 sm:gap-4"
                }`}
              >
                {slots.map((player, index) => {
                  const cardWidthClass = isFiveRow
                    ? "w-[66px] sm:w-[98px]"
                    : "w-[78px] sm:w-[102px]";

                  if (!player) {
                    return (
                      <button
                        key={`empty-${position}-${index}`}
                        type="button"
                        onClick={() => onFilterPosition?.(position)}
                        title={`Fichar ${POSITION_LABELS[position]}`}
                        className={`group flex ${cardWidthClass} flex-col items-center transition-[transform] duration-150 ease-snappy hover:-translate-y-0.5`}
                      >
                        <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-dashed border-white/75 bg-white/15 text-white transition-[background-color] duration-150 ease-snappy group-hover:bg-white/25 sm:h-[52px] sm:w-[52px]">
                          <Plus className="h-5 w-5" />
                        </div>
                        <div className="mt-1.5 w-full overflow-hidden rounded-md shadow-sm">
                          <div className="bg-white/95 px-1 py-0.5 text-center text-[12px] font-bold leading-tight text-[var(--text-primary)] sm:text-[13px]">
                            Fichar
                          </div>
                          <div className="bg-[var(--brand-navy)] px-1 py-0.5 text-center text-[12px] font-semibold leading-tight text-white sm:text-[13px]">
                            {position}
                          </div>
                        </div>
                      </button>
                    );
                  }

                  const isCaptain = player.id === manager.captainId;
                  const isViceCaptain = player.id === manager.viceCaptainId;
                  const stat = liveStatsMap[player.id];
                  const fixture = teamFixtureMap.get(player.teamCode);
                  const eliminated =
                    activeTeamCodes.size > 0 &&
                    !activeTeamCodes.has(player.teamCode);
                  const statusDot = getPlayerStatusIndicator(
                    player,
                    eliminated,
                  );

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
                  const isIncoming =
                    incomingHighlightIds?.has(player.id) ?? false;

                  const bottomLabel = formatBadgeText(
                    player,
                    badgeMode,
                    fixture,
                    displayPoints,
                    eliminated,
                  );

                  return (
                    <button
                      key={player.id}
                      type="button"
                      onClick={() => handlePlayerClick(player)}
                      title={
                        mode === "transferencias"
                          ? `Quitar a ${player.name} del plantel`
                          : player.name
                      }
                      className={`group relative flex ${cardWidthClass} flex-col items-center transition-[transform,opacity] duration-150 ease-snappy ${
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
                            className="absolute -right-1 -top-1 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--brand-navy)] bg-[var(--accent-gold-strong)] text-[11px] font-extrabold text-[var(--brand-navy)] shadow"
                          >
                            C
                          </span>
                        ) : isViceCaptain ? (
                          <span
                            title="Vicecapitán (hereda x2 si el capitán no juega)"
                            className="absolute -right-1 -top-1 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-white bg-[var(--brand-navy)] text-[10px] font-extrabold text-white shadow"
                          >
                            VC
                          </span>
                        ) : null}

                        {statusDot ? (
                          <span
                            title={statusDot.title}
                            className={`absolute -bottom-0.5 -right-0.5 z-10 h-3 w-3 rounded-full border-2 border-white shadow ${statusDot.colorClass}`}
                          />
                        ) : null}

                        {mode === "transferencias" ? (
                          <span
                            aria-hidden="true"
                            className="absolute -left-1 -top-1 z-10 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--status-danger)] text-white opacity-85 shadow transition-opacity group-hover:opacity-100"
                          >
                            <X className="h-3 w-3" />
                          </span>
                        ) : isIncoming ? (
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
                        <div className="truncate bg-white px-1 py-0.5 text-center text-[12px] font-bold leading-tight text-[var(--text-primary)] sm:px-1.5 sm:text-[13px]">
                          {player.shortName}
                        </div>
                        <div
                          className={`truncate px-1 py-0.5 text-center text-[12px] font-semibold leading-tight tabular-nums sm:px-1.5 sm:text-[13px] ${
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

        {/* Boton flotante inferior izquierdo para filtrar la caja inferior */}
        <div ref={filterMenuRef} className="absolute bottom-3 left-3 z-20">
          {filterMenuOpen ? (
            <div
              role="menu"
              aria-label="Dato mostrado debajo del jugador"
              className="mb-1.5 w-40 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white py-1 shadow-xl"
            >
              {(["rival", "fecha", "puntos", "precio"] as const).map(
                (option) => {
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
                },
              )}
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
                  onClick={() =>
                    onFilterPosition?.(idx === 0 ? "POR" : "ALL")
                  }
                  className="flex flex-col items-center rounded-xl border border-dashed border-[#9db8a6] bg-white/60 py-2 text-[13px] font-semibold text-[var(--text-muted)] transition-[border-color,color] duration-150 ease-snappy hover:border-[var(--brand-navy)] hover:text-[var(--text-primary)]"
                >
                  <Plus className="h-4 w-4" />
                  <span className="mt-1">{slotLabel}</span>
                </button>
              );
            }

            const stat = liveStatsMap[player.id];
            const fixture = teamFixtureMap.get(player.teamCode);
            const eliminated =
              activeTeamCodes.size > 0 &&
              !activeTeamCodes.has(player.teamCode);
            const statusDot = getPlayerStatusIndicator(player, eliminated);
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
              eliminated,
            );

            const canReorderFieldBench =
              mode === "equipo" &&
              !subsMode &&
              !roundStarted &&
              Boolean(onReorderBench) &&
              !(firstBenchIsGk && idx === 0);

            const minReorderIdx = firstBenchIsGk ? 1 : 0;

            return (
              <div key={player.id} className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => handlePlayerClick(player)}
                  title={
                    mode === "transferencias"
                      ? `Quitar a ${player.name} del banco`
                      : player.name
                  }
                  className={`group relative flex w-full flex-col items-center transition-[transform,opacity] duration-150 ease-snappy ${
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
                    {mode === "transferencias" ? (
                      <span
                        aria-hidden="true"
                        className="absolute -left-1 -top-1 z-10 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--status-danger)] text-white opacity-85 shadow transition-opacity group-hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </span>
                    ) : isIncoming ? (
                      <span className="absolute -left-1.5 -top-1.5 z-10 rounded-full bg-[#0f8a52] px-1.5 py-0.5 text-[11px] font-bold leading-none text-white shadow">
                        Nuevo
                      </span>
                    ) : null}

                    {statusDot ? (
                      <span
                        title={statusDot.title}
                        className={`absolute -bottom-0.5 -right-0.5 z-10 h-3 w-3 rounded-full border-2 border-white shadow ${statusDot.colorClass}`}
                      />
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
                    <div className="truncate bg-white px-1 py-0.5 text-center text-[12px] font-bold leading-tight text-[var(--text-primary)] sm:text-[13px]">
                      {player.shortName}
                    </div>
                    <div className="truncate bg-[var(--brand-navy)] px-1 py-0.5 text-center text-[12px] font-semibold leading-tight tabular-nums text-white sm:text-[13px]">
                      {bottomLabel}
                    </div>
                  </div>
                </button>

                <div className="mt-1 flex items-center gap-1">
                  {canReorderFieldBench && idx > minReorderIdx ? (
                    <button
                      type="button"
                      onClick={() => onReorderBench?.(idx, idx - 1)}
                      aria-label={`Subir prioridad de ${player.shortName}`}
                      title="Subir prioridad de sustitución automática"
                      className="rounded p-0.5 text-[var(--text-muted)] hover:bg-white hover:text-[var(--brand-navy)]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                  <span className="text-[12.5px] font-semibold text-[var(--text-muted)]">
                    {slotLabel}
                  </span>
                  {canReorderFieldBench && idx < benchPlayers.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => onReorderBench?.(idx, idx + 1)}
                      aria-label={`Bajar prioridad de ${player.shortName}`}
                      title="Bajar prioridad de sustitución automática"
                      className="rounded p-0.5 text-[var(--text-muted)] hover:bg-white hover:text-[var(--brand-navy)]"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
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
                  {selectedPlayer.status !== "disponible" ? (
                    <p className="mt-0.5 text-[12.5px] font-semibold text-[var(--status-warning)]">
                      Estado: {selectedPlayer.status.toUpperCase()}
                    </p>
                  ) : null}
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

            {roundStarted && !manager.manualActionLockedAutosubs ? (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--status-warning)]/35 bg-[#fef7e6] px-3 py-2 text-[12.5px] text-[var(--status-warning)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Aviso: realizar un cambio de capitán o una sustitución manual durante la jornada desactiva las sustituciones automáticas.
                </span>
              </div>
            ) : null}

            <div className="mt-4 space-y-3">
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

              {selectedIsStarter &&
              !roundStarted &&
              onSelectViceCaptain &&
              selectedPlayer.id !== manager.captainId ? (
                <button
                  type="button"
                  disabled={selectedPlayer.id === manager.viceCaptainId}
                  onClick={() => {
                    onSelectViceCaptain(selectedPlayer.id);
                    setSelectedPlayerId(null);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 text-[13.5px] font-semibold text-[var(--brand-navy)] hover:border-[var(--brand-navy)] disabled:opacity-55"
                >
                  <ShieldAlert className="h-4 w-4" />
                  {selectedPlayer.id === manager.viceCaptainId
                    ? "Vicecapitán actual"
                    : "Designar como Vicecapitán (hereda x2)"}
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
