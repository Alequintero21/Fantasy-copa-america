"use client";

import { Eye, UserPlus, Users, X } from "lucide-react";
import { memo, useMemo, useState } from "react";
import { PLAYER_MAP, TEAMS } from "../data/copa-america";
import { calculatePlayerMatchPoints, calculateSquadMetrics } from "../lib/fantasy-logic";
import type { LeagueState, ManagerTeam, PlayerMatchStats } from "../types/fantasy";
import { PlayerAvatar } from "./PlayerAvatar";

interface LeaderboardViewProps {
  league: LeagueState;
  activeManagerId: string;
  liveStatsMap: Record<string, PlayerMatchStats>;
  onOpenLeagueModal: () => void;
}

interface RankedManager {
  manager: ManagerTeam;
  livePoints: number;
  netRoundPoints: number;
  totalPoints: number;
  captainName: string;
}

export const LeaderboardView = memo(function LeaderboardView({
  league,
  activeManagerId,
  liveStatsMap,
  onOpenLeagueModal,
}: LeaderboardViewProps) {
  const [inspectedManagerId, setInspectedManagerId] = useState<string | null>(null);

  const standings = useMemo<RankedManager[]>(() => {
    return league.managers
      .map((manager) => {
        const metrics = calculateSquadMetrics(
          manager.starterIds,
          manager.benchIds,
          manager.captainId,
          liveStatsMap,
          league.stage,
          manager.chips.activeChip,
          league.allowOutsideBoxBonus,
        );
        const livePoints = metrics.liveMatchdayPoints;
        const netRoundPoints = livePoints - manager.transferHitsPoints;
        const totalPoints = manager.totalBankedPoints + netRoundPoints;
        const captainName = manager.captainId
          ? PLAYER_MAP.get(manager.captainId)?.shortName ?? "Sin elegir"
          : "Sin elegir";

        return {
          manager,
          livePoints,
          netRoundPoints,
          totalPoints,
          captainName,
        };
      })
      .toSorted((a, b) => b.totalPoints - a.totalPoints || b.livePoints - a.livePoints);
  }, [league.managers, league.stage, league.allowOutsideBoxBonus, liveStatsMap]);

  const activeRank =
    standings.findIndex((entry) => entry.manager.id === activeManagerId) + 1;
  const activeEntry = standings.find(
    (entry) => entry.manager.id === activeManagerId,
  );

  const inspectedManager = inspectedManagerId
    ? league.managers.find((m) => m.id === inspectedManagerId) ?? null
    : null;

  return (
    <section className="mx-auto max-w-4xl rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h2 className="font-display text-3xl font-bold text-[var(--text-primary)]">
            {league.leagueName}
          </h2>
          <p className="text-[13.5px] text-[var(--text-muted)]">
            Jornada {league.currentMatchday}
            {activeEntry
              ? ` · Posición de ${activeEntry.manager.managerName}: #${activeRank} (${activeEntry.totalPoints} pts)`
              : ""}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenLeagueModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-navy)] px-4 py-2 text-[13.5px] font-semibold text-white transition-[background-color] duration-150 ease-snappy hover:bg-[var(--brand-navy-hover)]"
        >
          <UserPlus className="h-4 w-4" />
          Gestionar amigos
        </button>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full border-collapse text-left text-[14px]">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[13px] font-semibold text-[var(--text-muted)]">
              <th className="py-3 pl-2 pr-3">Pos</th>
              <th className="px-3 py-3">Equipo y DT</th>
              <th className="px-3 py-3">Capitán</th>
              <th className="px-3 py-3 text-right">Jornada</th>
              <th className="px-3 py-3 text-right">Comodín</th>
              <th className="px-3 py-3 text-right">Total</th>
              <th className="py-3 pl-3 pr-2 text-right">Plantel</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {standings.map((entry, idx) => {
              const rank = idx + 1;
              const isActive = entry.manager.id === activeManagerId;
              const chipLabel =
                entry.manager.chips.activeChip === "wildcard"
                  ? "Wildcard"
                  : entry.manager.chips.activeChip === "limitless"
                    ? "Limitless"
                    : "Ninguno";

              return (
                <tr
                  key={entry.manager.id}
                  className={
                    isActive
                      ? "bg-[#eef6f1]"
                      : "transition-[background-color] duration-150 ease-snappy hover:bg-[var(--bg-canvas)]"
                  }
                >
                  <td className="py-3 pl-2 pr-3 font-bold tabular-nums text-[var(--brand-navy)]">
                    {rank}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: entry.manager.accentColor }}
                      />
                      <span className="font-semibold text-[var(--text-primary)]">
                        {entry.manager.teamName}
                      </span>
                      {isActive ? (
                        <span className="text-[13px] font-semibold text-[var(--status-positive)]">
                          (Activo)
                        </span>
                      ) : null}
                    </div>
                    <p className="pl-4 text-[13px] text-[var(--text-muted)]">
                      {entry.manager.managerName} · {entry.manager.formation}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-[var(--text-primary)]">
                    {entry.captainName}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-[var(--text-primary)]">
                    {entry.netRoundPoints} pts
                    {entry.manager.transferHitsPoints > 0 ? (
                      <span className="block text-[13px] text-[var(--status-danger)]">
                        (-{entry.manager.transferHitsPoints} hit)
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-3 text-right text-[13px] text-[var(--text-muted)]">
                    {chipLabel}
                  </td>
                  <td className="px-3 py-3 text-right text-[15px] font-bold tabular-nums text-[var(--text-primary)]">
                    {entry.totalPoints} pts
                  </td>
                  <td className="py-3 pl-3 pr-2 text-right">
                    <button
                      type="button"
                      onClick={() => setInspectedManagerId(entry.manager.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[13px] font-semibold text-[var(--text-primary)] transition-[border-color] duration-150 ease-snappy hover:border-[var(--brand-navy)]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Ver XI
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Modal para inspeccionar equipo de un amigo */}
      {inspectedManager ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Plantilla de ${inspectedManager.teamName}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          onClick={() => setInspectedManagerId(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-[var(--brand-navy)]" />
                <div>
                  <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                    {inspectedManager.teamName}
                  </h3>
                  <p className="text-[13.5px] text-[var(--text-muted)]">
                    DT: {inspectedManager.managerName} · Formación{" "}
                    {inspectedManager.formation}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedManagerId(null)}
                aria-label="Cerrar vista de equipo"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <h4 className="mb-2 text-[14px] font-bold text-[var(--text-primary)]">
                  Titulares ({inspectedManager.starterIds.length}/11)
                </h4>
                <ul className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                  {inspectedManager.starterIds.map((id) => {
                    const p = PLAYER_MAP.get(id);
                    if (!p) return null;
                    const team = TEAMS[p.teamCode];
                    const isCap = inspectedManager.captainId === id;
                    const raw = calculatePlayerMatchPoints(
                      liveStatsMap[id],
                      p.position,
                      { allowOutsideBoxBonus: league.allowOutsideBoxBonus },
                    ).total;
                    const pts = isCap ? raw * 2 : raw;

                    return (
                      <li
                        key={id}
                        className="flex items-center justify-between py-2 text-[14px]"
                      >
                        <div className="flex items-center gap-2.5">
                          <PlayerAvatar player={p} size="sm" />
                          <span className="font-semibold text-[var(--text-primary)]">
                            {p.name}
                          </span>
                          <span className="text-[13px] text-[var(--text-muted)]">
                            {p.position} · {p.teamCode}
                            {isCap ? " · Capitán x2" : ""}
                          </span>
                        </div>
                        <span className="font-bold tabular-nums text-[var(--brand-navy)]">
                          {pts} pts
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div>
                <h4 className="mb-2 text-[14px] font-bold text-[var(--text-primary)]">
                  Suplentes ({inspectedManager.benchIds.length}/4)
                </h4>
                <ul className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                  {inspectedManager.benchIds.map((id) => {
                    const p = PLAYER_MAP.get(id);
                    if (!p) return null;
                    const pts = calculatePlayerMatchPoints(
                      liveStatsMap[id],
                      p.position,
                      { allowOutsideBoxBonus: league.allowOutsideBoxBonus },
                    ).total;
                    return (
                      <li
                        key={id}
                        className="flex items-center justify-between py-1.5 text-[13.5px] text-[var(--text-muted)]"
                      >
                        <span>
                          {p.name} ({p.position} · {p.teamCode})
                        </span>
                        <span className="tabular-nums">{pts} pts</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
});
