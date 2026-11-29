"use client";

import { Eye, UserPlus, Users, X } from "lucide-react";
import { memo, useEffect, useMemo, useState } from "react";
import { PLAYER_MAP, TEAMS } from "../data/copa-america";
import {
  calculatePlayerMatchPoints,
  calculateSquadMetrics,
} from "../lib/fantasy-logic";
import type { LeagueState, ManagerTeam, PlayerMatchStats } from "../types/fantasy";
import { PlayerAvatar } from "./PlayerAvatar";

interface LeaderboardViewProps {
  league: LeagueState;
  activeManagerId: string;
  liveStatsMap: Record<string, PlayerMatchStats>;
  onOpenLeagueModal: () => void;
}

interface RankedManager {
  rank: number;
  isTied: boolean;
  manager: ManagerTeam;
  livePoints: number;
  netRoundPoints: number;
  totalPoints: number;
  totalHits: number;
  captainName: string;
}

export const LeaderboardView = memo(function LeaderboardView({
  league,
  activeManagerId,
  liveStatsMap,
  onOpenLeagueModal,
}: LeaderboardViewProps) {
  const [inspectedManagerId, setInspectedManagerId] = useState<string | null>(
    null,
  );
  const [modalTab, setModalTab] = useState<"xi" | "history">("xi");

  useEffect(() => {
    if (!inspectedManagerId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInspectedManagerId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inspectedManagerId]);

  const standings = useMemo<RankedManager[]>(() => {
    const raw = league.managers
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
        const totalHits =
          manager.history.reduce((sum, h) => sum + h.hitPoints, 0) +
          manager.transferHitsPoints;
        const captainName = manager.captainId
          ? PLAYER_MAP.get(manager.captainId)?.shortName ?? "Sin elegir"
          : "Sin elegir";

        return {
          manager,
          livePoints,
          netRoundPoints,
          totalPoints,
          totalHits,
          captainName,
        };
      })
      .toSorted(
        (a, b) =>
          b.totalPoints - a.totalPoints ||
          b.netRoundPoints - a.netRoundPoints ||
          a.totalHits - b.totalHits,
      );

    return raw.map((entry, idx) => {
      let rank = idx + 1;
      let isTied = false;
      if (idx > 0) {
        const prev = raw[idx - 1];
        if (
          prev.totalPoints === entry.totalPoints &&
          prev.netRoundPoints === entry.netRoundPoints &&
          prev.totalHits === entry.totalHits
        ) {
          // Buscar el primer empatado
          let firstIdx = idx - 1;
          while (
            firstIdx > 0 &&
            raw[firstIdx - 1].totalPoints === entry.totalPoints &&
            raw[firstIdx - 1].netRoundPoints === entry.netRoundPoints &&
            raw[firstIdx - 1].totalHits === entry.totalHits
          ) {
            firstIdx -= 1;
          }
          rank = firstIdx + 1;
          isTied = true;
        }
      }
      if (!isTied && idx + 1 < raw.length) {
        const next = raw[idx + 1];
        if (
          next.totalPoints === entry.totalPoints &&
          next.netRoundPoints === entry.netRoundPoints &&
          next.totalHits === entry.totalHits
        ) {
          isTied = true;
        }
      }
      return { ...entry, rank, isTied };
    });
  }, [league.managers, league.stage, league.allowOutsideBoxBonus, liveStatsMap]);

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
              ? ` · Posición de ${activeEntry.manager.managerName}: #${activeEntry.rank} (${activeEntry.totalPoints} pts)`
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
            {standings.map((entry) => {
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
                    {entry.rank}
                    {entry.isTied ? "=" : ""}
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
                      onClick={() => {
                        setInspectedManagerId(entry.manager.id);
                        setModalTab("xi");
                      }}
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

      {/* Modal para inspeccionar equipo e historial de un amigo */}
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

            <div className="mt-3 flex gap-2 border-b border-[var(--border-subtle)] pb-3">
              <button
                type="button"
                onClick={() => setModalTab("xi")}
                className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold ${
                  modalTab === "xi"
                    ? "bg-[var(--brand-navy)] text-white"
                    : "bg-[var(--bg-canvas)] text-[var(--text-muted)]"
                }`}
              >
                Plantel actual
              </button>
              <button
                type="button"
                onClick={() => setModalTab("history")}
                className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold ${
                  modalTab === "history"
                    ? "bg-[var(--brand-navy)] text-white"
                    : "bg-[var(--bg-canvas)] text-[var(--text-muted)]"
                }`}
              >
                Historial ({inspectedManager.history.length})
              </button>
            </div>

            {modalTab === "xi" ? (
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
                      const isVice = inspectedManager.viceCaptainId === id;
                      const rawData = calculatePlayerMatchPoints(
                        liveStatsMap[id],
                        p.position,
                        { allowOutsideBoxBonus: league.allowOutsideBoxBonus },
                      );
                      const pts = isCap ? rawData.total * 2 : rawData.total;
                      const summaryText = rawData.breakdown
                        .map(
                          (b) =>
                            `${b.label} (${b.points > 0 ? `+${b.points}` : b.points})`,
                        )
                        .join(" · ");

                      return (
                        <li key={id} className="py-2 text-[14px]">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <PlayerAvatar player={p} size="sm" />
                              <div>
                                <p className="font-semibold text-[var(--text-primary)]">
                                  {p.name}
                                </p>
                                <p className="text-[12.5px] text-[var(--text-muted)]">
                                  {team?.flag} {p.position} · {p.teamCode}
                                  {isCap ? " · Capitán x2" : ""}
                                  {isVice ? " · Vicecapitán" : ""}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 font-bold tabular-nums text-[var(--brand-navy)]">
                              {pts} pts
                            </span>
                          </div>
                          {summaryText ? (
                            <p className="mt-1 pl-11 text-[12px] text-[var(--text-muted)]">
                              {summaryText}
                            </p>
                          ) : null}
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
                      const team = TEAMS[p.teamCode];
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
                            {team?.flag} {p.name} ({p.position} · {p.teamCode})
                          </span>
                          <span className="tabular-nums">{pts} pts</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="mt-4">
                {inspectedManager.history.length === 0 ? (
                  <p className="py-6 text-center text-[13.5px] text-[var(--text-muted)]">
                    Todavía no hay jornadas cerradas en el historial.
                  </p>
                ) : (
                  <table className="w-full border-collapse text-left text-[13.5px]">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-[12.5px] text-[var(--text-muted)]">
                        <th className="py-2">Jornada</th>
                        <th className="py-2 text-right">Brutos</th>
                        <th className="py-2 text-right">Hits</th>
                        <th className="py-2 text-right">Netos</th>
                        <th className="py-2 text-right">Comodín</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                      {inspectedManager.history.map((h) => (
                        <tr key={h.matchday}>
                          <td className="py-2 font-semibold">J{h.matchday}</td>
                          <td className="py-2 text-right">{h.points}</td>
                          <td className="py-2 text-right text-[var(--status-danger)]">
                            {h.hitPoints > 0 ? `-${h.hitPoints}` : "0"}
                          </td>
                          <td className="py-2 text-right font-bold text-[var(--brand-navy)]">
                            {h.netPoints} pts
                          </td>
                          <td className="py-2 text-right text-[var(--text-muted)]">
                            {h.chipUsed ?? "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
});
