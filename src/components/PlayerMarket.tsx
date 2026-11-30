"use client";

import { ArrowUpDown, Check, Plus, Search } from "lucide-react";
import { memo, useDeferredValue, useMemo, useState } from "react";
import {
  MAX_PER_TEAM_BY_STAGE,
  POSITION_LABELS,
  SORTED_TEAMS,
  SQUAD_SIZE,
  TEAMS,
} from "../data/copa-america";
import {
  canAddPlayerToSquad,
  getActiveTeamCodes,
  normalizeSearchText,
  type SquadMetrics,
} from "../lib/fantasy-logic";
import { getBaselineDomesticForm } from "../lib/domestic-form";
import type {
  ChipType,
  MatchFixture,
  Player,
  Position,
  TournamentStage,
} from "../types/fantasy";
import { DomesticFormStars } from "./DomesticFormStars";
import { PlayerAvatar } from "./PlayerAvatar";

type SortOption = "form" | "baseline" | "price-desc" | "price-asc";

interface PlayerMarketProps {
  players: Player[];
  fixtures: MatchFixture[];
  metrics: SquadMetrics;
  stage: TournamentStage;
  activeChip: ChipType | null;
  roundStarted: boolean;
  positionFilter: Position | "ALL";
  onPositionFilterChange: (pos: Position | "ALL") => void;
  onAddPlayer: (player: Player) => void;
}

const POSITION_TABS: ReadonlyArray<{ key: Position | "ALL"; label: string }> = [
  { key: "ALL", label: "Todos" },
  { key: "POR", label: "POR" },
  { key: "DEF", label: "DEF" },
  { key: "MED", label: "MED" },
  { key: "DEL", label: "DEL" },
];

const STATUS_DOT: Record<
  Player["status"],
  { label: string; dot: string; text: string }
> = {
  disponible: {
    label: "Disponible",
    dot: "bg-[var(--status-positive)]",
    text: "text-[var(--status-positive)]",
  },
  duda: {
    label: "Duda",
    dot: "bg-[var(--status-warning)]",
    text: "text-[var(--status-warning)]",
  },
  lesionado: {
    label: "Lesionado",
    dot: "bg-[var(--status-danger)]",
    text: "text-[var(--status-danger)]",
  },
  suspendido: {
    label: "Suspendido",
    dot: "bg-[var(--status-danger)]",
    text: "text-[var(--status-danger)]",
  },
};

interface PlayerRowProps {
  player: Player;
  inSquad: boolean;
  eliminated: boolean;
  canAdd: boolean;
  reason?: string;
  roundStarted: boolean;
  onAddPlayer: (player: Player) => void;
}

const PlayerMarketRow = memo(function PlayerMarketRow({
  player,
  inSquad,
  eliminated,
  canAdd,
  reason,
  roundStarted,
  onAddPlayer,
}: PlayerRowProps) {
  const team = TEAMS[player.teamCode];
  const statusInfo = STATUS_DOT[player.status];
  const domestic = getBaselineDomesticForm(player.id);

  return (
    <tr
      className={`market-row border-b border-[var(--border-subtle)] transition-[background-color] duration-150 ease-snappy ${
        inSquad
          ? "bg-[#eef6f1]"
          : eliminated
            ? "bg-[var(--bg-canvas)]/60 opacity-75"
            : "hover:bg-[var(--bg-canvas)]"
      }`}
    >
      <td className="py-2.5 pl-3 pr-2">
        <div className="flex items-center gap-2.5">
          <PlayerAvatar player={player} size="sm" className="shrink-0" />
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-[var(--text-primary)]">
              {player.name}
            </p>
            <p className="flex flex-wrap items-center gap-1.5 text-[13px] text-[var(--text-muted)]">
              <span aria-hidden="true">{team?.flag}</span>
              <span className="font-semibold text-[var(--brand-navy)]">
                {player.position}
              </span>
              <span>{team?.name ?? player.teamCode}</span>
              <span className="text-[12px] text-[var(--text-muted)]">
                · {domestic.clubName}
              </span>
              {player.status !== "disponible" ? (
                <span className={`inline-flex items-center gap-1 ${statusInfo.text}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
                  {statusInfo.label}
                </span>
              ) : null}
              {eliminated ? (
                <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                  Eliminado
                </span>
              ) : null}
            </p>
          </div>
        </div>
      </td>
      <td
        className="px-2 py-2.5 text-right"
        title={`${domestic.clubName} (${domestic.leagueName}) · ${domestic.recentAvgRating.toFixed(2)}/10 · ${domestic.label}`}
      >
        <div className="inline-flex flex-col items-end">
          <DomesticFormStars stars={domestic.stars} size="sm" />
          <span className="mt-0.5 text-[12px] font-semibold tabular-nums text-[var(--text-muted)]">
            {domestic.recentAvgRating.toFixed(1)}
          </span>
        </div>
      </td>
      <td className="px-2 py-2.5 text-right text-[14px] font-bold tabular-nums text-[var(--text-primary)]">
        {player.price.toFixed(1)}M
      </td>
      <td className="py-2.5 pl-2 pr-3 text-right">
        {inSquad ? (
          <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--status-positive)]">
            <Check className="h-4 w-4" />
            En plantel
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onAddPlayer(player)}
            disabled={roundStarted || !canAdd}
            title={
              roundStarted
                ? "Mercado cerrado durante la jornada"
                : reason ?? `Fichar a ${player.name}`
            }
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand-navy)] px-2.5 py-1.5 text-[13px] font-semibold text-white transition-[background-color,opacity] duration-150 ease-snappy hover:bg-[var(--brand-navy-hover)] disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:text-[var(--text-muted)]"
          >
            <Plus className="h-3.5 w-3.5" />
            Fichar
          </button>
        )}
      </td>
    </tr>
  );
});

export const PlayerMarket = memo(function PlayerMarket({
  players,
  fixtures,
  metrics,
  stage,
  activeChip,
  roundStarted,
  positionFilter,
  onPositionFilterChange,
  onAddPlayer,
}: PlayerMarketProps) {
  const activeTeamCodes = useMemo(
    () => getActiveTeamCodes(fixtures),
    [fixtures],
  );
  const hasEliminatedTeams =
    activeTeamCodes.size > 0 && activeTeamCodes.size < Object.keys(TEAMS).length;

  const [search, setSearch] = useState("");
  const [teamFilter, setTeamFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<SortOption>("form");
  const [onlyAffordable, setOnlyAffordable] = useState(false);
  const [onlyInTournament, setOnlyInTournament] = useState(hasEliminatedTeams);

  const deferredSearch = useDeferredValue(search);

  const filteredPlayers = useMemo(() => {
    const query = normalizeSearchText(deferredSearch);

    return players
      .filter((player) => {
        if (positionFilter !== "ALL" && player.position !== positionFilter) {
          return false;
        }
        if (teamFilter !== "ALL" && player.teamCode !== teamFilter) {
          return false;
        }
        if (
          onlyInTournament &&
          activeTeamCodes.size > 0 &&
          !activeTeamCodes.has(player.teamCode)
        ) {
          return false;
        }
        if (
          onlyAffordable &&
          activeChip !== "limitless" &&
          !metrics.squadIdSet.has(player.id) &&
          player.price > metrics.remainingBudget + 1e-6
        ) {
          return false;
        }
        if (query) {
          const teamName = normalizeSearchText(
            TEAMS[player.teamCode]?.name ?? "",
          );
          return (
            normalizeSearchText(player.name).includes(query) ||
            normalizeSearchText(player.shortName).includes(query) ||
            teamName.includes(query) ||
            player.teamCode.toLowerCase().includes(query)
          );
        }
        return true;
      })
      .toSorted((a, b) => {
        if (sortBy === "price-desc") return b.price - a.price || b.form - a.form;
        if (sortBy === "price-asc") return a.price - b.price || b.form - a.form;
        if (sortBy === "baseline") {
          return b.baselinePoints - a.baselinePoints || b.form - a.form;
        }
        const aDom = getBaselineDomesticForm(a.id).recentAvgRating;
        const bDom = getBaselineDomesticForm(b.id).recentAvgRating;
        return bDom - aDom || b.form - a.form || b.baselinePoints - a.baselinePoints;
      });
  }, [
    players,
    positionFilter,
    teamFilter,
    onlyInTournament,
    onlyAffordable,
    activeChip,
    activeTeamCodes,
    metrics.squadIdSet,
    metrics.remainingBudget,
    deferredSearch,
    sortBy,
  ]);

  return (
    <section className="flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3.5">
        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            Selección de jugadores
          </h2>
          <p className="text-[13px] text-[var(--text-muted)] tabular-nums">
            {filteredPlayers.length} de {players.length} disponibles · Máx.{" "}
            {MAX_PER_TEAM_BY_STAGE[stage]} por selección ·{" "}
            {metrics.squadIdSet.size}/{SQUAD_SIZE}
          </p>
        </div>

        <label className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[13px] text-[var(--text-primary)]">
          <ArrowUpDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Ordenar jugadores"
            className="bg-transparent text-[13px] font-semibold text-[var(--text-primary)] focus:outline-none"
          >
            <option value="form">Mejor forma</option>
            <option value="baseline">Proyección base</option>
            <option value="price-desc">Mayor precio</option>
            <option value="price-asc">Menor precio</option>
          </select>
        </label>
      </div>

      {/* Busqueda, pais y toggles rapidos */}
      <div className="space-y-2 border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_205px]">
          <div className="relative self-center">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar jugador o selección (sin tildes)..."
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2 pl-9 pr-3 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-navy)] focus:outline-none"
            />
          </div>

          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            aria-label="Filtrar por selección"
            className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] font-medium text-[var(--text-primary)] focus:border-[var(--brand-navy)] focus:outline-none"
          >
            <option value="ALL">Todas las selecciones</option>
            {SORTED_TEAMS.map((team) => (
              <option key={team.code} value={team.code}>
                {team.flag} {team.name}
                {activeTeamCodes.size > 0 && !activeTeamCodes.has(team.code)
                  ? " (Elim.)"
                  : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[13px] text-[var(--text-muted)]">
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={onlyAffordable}
              onChange={(e) => setOnlyAffordable(e.target.checked)}
              className="accent-[var(--brand-navy)]"
            />
            Solo dentro de mi presupuesto
          </label>
          {hasEliminatedTeams ? (
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={onlyInTournament}
                onChange={(e) => setOnlyInTournament(e.target.checked)}
                className="accent-[var(--brand-navy)]"
              />
              Solo selecciones en competencia
            </label>
          ) : null}
        </div>
      </div>

      {/* Pestanas de posicion estilo underline */}
      <div
        role="radiogroup"
        aria-label="Filtrar por posición"
        className="grid grid-cols-5 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50"
      >
        {POSITION_TABS.map((tab) => {
          const active = positionFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onPositionFilterChange(tab.key)}
              title={
                tab.key === "ALL"
                  ? "Todas las posiciones"
                  : POSITION_LABELS[tab.key]
              }
              className={`border-b-2 py-2.5 text-[13.5px] font-bold transition-[border-color,color,background-color] duration-150 ease-snappy ${
                active
                  ? "border-[var(--brand-navy)] bg-white text-[var(--brand-navy)]"
                  : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {roundStarted ? (
        <p className="border-b border-[var(--border-subtle)] bg-[#fef7e6] px-4 py-2 text-[13px] font-medium text-[var(--status-warning)]">
          Mercado cerrado mientras la jornada está en curso.
        </p>
      ) : null}

      {/* Tabla limpia de jugadores */}
      <div className="max-h-[540px] overflow-y-auto">
        {filteredPlayers.length === 0 ? (
          <div className="py-12 text-center text-[14px] text-[var(--text-muted)]">
            No encontramos futbolistas con esos filtros.
          </div>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[13px] font-semibold text-[var(--text-muted)]">
              <tr>
                <th className="py-2 pl-3 pr-2">Jugador</th>
                <th
                  className="px-2 py-2 text-right"
                  title="Forma doméstica (0 a 5 estrellas · escala Sofascore)"
                >
                  Forma doméstica
                </th>
                <th className="px-2 py-2 text-right">Precio</th>
                <th className="py-2 pl-2 pr-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {filteredPlayers.map((player) => {
                const inSquad = metrics.squadIdSet.has(player.id);
                const eliminated =
                  activeTeamCodes.size > 0 &&
                  !activeTeamCodes.has(player.teamCode);
                const validation = inSquad
                  ? { ok: false }
                  : canAddPlayerToSquad(metrics, player, stage, activeChip);

                return (
                  <PlayerMarketRow
                    key={player.id}
                    player={player}
                    inSquad={inSquad}
                    eliminated={eliminated}
                    canAdd={validation.ok}
                    reason={validation.reason}
                    roundStarted={roundStarted}
                    onAddPlayer={onAddPlayer}
                  />
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
});
