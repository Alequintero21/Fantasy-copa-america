"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  LayoutGrid,
  RotateCcw,
  Sparkles,
  Wand2,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  FREE_TRANSFERS_BY_MATCHDAY,
  PLAYER_MAP,
  PLAYERS,
  SQUAD_SIZE,
  TEAMS,
} from "../data/copa-america";
import {
  autoCompleteSquad15,
  canAddPlayerToSquad,
  evaluateTransferDraft,
  getActiveTeamCodes,
  inferValidFormation,
  rebalanceDraftFormation,
} from "../lib/fantasy-logic";
import type {
  ChipType,
  LeagueState,
  ManagerTeam,
  Player,
  PlayerMatchStats,
  Position,
} from "../types/fantasy";
import { PitchView } from "./PitchView";
import { PlayerAvatar } from "./PlayerAvatar";
import { PlayerMarket } from "./PlayerMarket";

interface TransfersViewProps {
  manager: ManagerTeam;
  league: LeagueState;
  liveStatsMap: Record<string, PlayerMatchStats>;
  roundStarted: boolean;
  onActivateChip: (chip: ChipType) => Promise<boolean>;
  onConfirmTransfers: (payload: {
    starterIds: string[];
    benchIds: string[];
    captainId: string | null;
    viceCaptainId: string | null;
  }) => Promise<boolean>;
  onCancel: () => void;
}

export function TransfersView({
  manager,
  league,
  liveStatsMap,
  roundStarted,
  onActivateChip,
  onConfirmTransfers,
  onCancel,
}: TransfersViewProps) {
  const [step, setStep] = useState<"edit" | "preview">("edit");
  const [draftStarterIds, setDraftStarterIds] = useState<string[]>(
    manager.starterIds,
  );
  const [draftBenchIds, setDraftBenchIds] = useState<string[]>(
    manager.benchIds,
  );
  const [draftCaptainId, setDraftCaptainId] = useState<string | null>(
    manager.captainId,
  );
  const [draftViceCaptainId, setDraftViceCaptainId] = useState<string | null>(
    manager.viceCaptainId ?? null,
  );
  const [positionFilter, setPositionFilter] = useState<Position | "ALL">("ALL");
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [confirmChip, setConfirmChip] = useState<ChipType | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!confirmChip) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirmChip(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmChip]);

  const activeTeamCodes = useMemo(
    () => getActiveTeamCodes(league.fixtures),
    [league.fixtures],
  );

  const evaluation = useMemo(
    () =>
      evaluateTransferDraft(manager, draftStarterIds, draftBenchIds, league),
    [manager, draftStarterIds, draftBenchIds, league],
  );

  const resolvedCaptainId =
    draftCaptainId && draftStarterIds.includes(draftCaptainId)
      ? draftCaptainId
      : draftStarterIds[0] ?? null;

  const resolvedViceCaptainId =
    draftViceCaptainId &&
    draftViceCaptainId !== resolvedCaptainId &&
    draftStarterIds.includes(draftViceCaptainId)
      ? draftViceCaptainId
      : draftStarterIds.find((id) => id !== resolvedCaptainId) ?? null;

  const draftManager: ManagerTeam = useMemo(
    () => ({
      ...manager,
      formation: evaluation.validFormation ?? manager.formation,
      starterIds: draftStarterIds,
      benchIds: draftBenchIds,
      captainId: resolvedCaptainId,
      viceCaptainId: resolvedViceCaptainId,
    }),
    [
      manager,
      evaluation.validFormation,
      draftStarterIds,
      draftBenchIds,
      resolvedCaptainId,
      resolvedViceCaptainId,
    ],
  );

  const incomingSet = useMemo(
    () => new Set(evaluation.incomingIds),
    [evaluation.incomingIds],
  );

  const applyDraftArrays = (nextStarters: string[], nextBench: string[]) => {
    if (
      nextStarters.length + nextBench.length === SQUAD_SIZE &&
      !inferValidFormation(nextStarters)
    ) {
      const rebalanced = rebalanceDraftFormation(nextStarters, nextBench);
      if (rebalanced) {
        setDraftStarterIds(rebalanced.starterIds);
        setDraftBenchIds(rebalanced.benchIds);
        return;
      }
    }
    setDraftStarterIds(nextStarters);
    setDraftBenchIds(nextBench);
  };

  const handleRemoveFromDraft = (playerId: string, pos: Position) => {
    setDraftStarterIds((prev) => prev.filter((id) => id !== playerId));
    setDraftBenchIds((prev) => prev.filter((id) => id !== playerId));
    setPositionFilter(pos);
    setDraftNotice(null);
  };

  const handleAddToDraft = (player: Player) => {
    const check = canAddPlayerToSquad(
      evaluation.metrics,
      player,
      league.stage,
      manager.chips.activeChip,
    );
    if (!check.ok) {
      setDraftNotice(check.reason ?? "No se pudo agregar al borrador.");
      return;
    }

    setDraftNotice(null);

    let nextStarters = [...draftStarterIds];
    let nextBench = [...draftBenchIds];

    if (nextStarters.length < 11) {
      const starterGks = nextStarters.filter(
        (id) => PLAYER_MAP.get(id)?.position === "POR",
      ).length;
      if (player.position === "POR" && starterGks >= 1 && nextBench.length < 4) {
        nextBench = [player.id, ...nextBench];
      } else {
        nextStarters = [...nextStarters, player.id];
        if (!draftCaptainId) setDraftCaptainId(player.id);
      }
    } else if (player.position === "POR") {
      nextBench = [player.id, ...nextBench];
    } else {
      nextBench = [...nextBench, player.id];
    }

    applyDraftArrays(nextStarters, nextBench);
  };

  const handleRebalanceXI = () => {
    const rebalanced = rebalanceDraftFormation(draftStarterIds, draftBenchIds);
    if (rebalanced) {
      setDraftStarterIds(rebalanced.starterIds);
      setDraftBenchIds(rebalanced.benchIds);
      setDraftNotice(
        `Alineación ajustada a ${rebalanced.formation}.`,
      );
    }
  };

  const handleResetDraft = () => {
    setDraftStarterIds(manager.starterIds);
    setDraftBenchIds(manager.benchIds);
    setDraftCaptainId(manager.captainId);
    setDraftViceCaptainId(manager.viceCaptainId ?? null);
    setDraftNotice(null);
    setStep("edit");
  };

  const handleAutoCompleteDraft = () => {
    const currentAll = [...draftStarterIds, ...draftBenchIds];
    const completed = autoCompleteSquad15(
      currentAll,
      evaluation.validFormation ?? manager.formation,
      league.stage,
      manager.chips.activeChip,
      activeTeamCodes,
    );
    setDraftStarterIds(completed.starterIds);
    setDraftBenchIds(completed.benchIds);
    setDraftCaptainId(completed.captainId);
    setDraftViceCaptainId(completed.viceCaptainId);
    setDraftNotice(completed.incompleteReason ?? null);
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    const ok = await onConfirmTransfers({
      starterIds: draftStarterIds,
      benchIds: draftBenchIds,
      captainId: resolvedCaptainId,
      viceCaptainId: resolvedViceCaptainId,
    });
    setSubmitting(false);
    if (!ok) {
      setStep("edit");
    }
  };

  const freeDisplay =
    evaluation.freeRemainingBefore === "unlimited"
      ? "Ilimitados"
      : `${evaluation.freeRemainingBefore}`;

  const isUnlimitedRound =
    FREE_TRANSFERS_BY_MATCHDAY[league.currentMatchday] === "unlimited";
  const hasActiveChip = manager.chips.activeChip !== null;

  if (step === "preview") {
    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div>
            <button
              type="button"
              onClick={() => setStep("edit")}
              className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--brand-navy)] hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              Volver a editar borrador
            </button>
            <h2 className="mt-1 font-display text-3xl font-bold text-[var(--text-primary)]">
              Vista previa del equipo final
            </h2>
            <p className="text-[13.5px] text-[var(--text-muted)]">
              Revisa cómo queda tu plantel completo antes de confirmar las{" "}
              {evaluation.transferCount} transferencias
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setStep("edit")}
              className="rounded-xl border border-[var(--border-subtle)] bg-white px-4 py-2 text-[14px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-navy)]"
            >
              Seguir editando
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirm()}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand-navy)] px-5 py-2 text-[14px] font-bold text-white transition-[background-color] duration-150 ease-snappy hover:bg-[var(--brand-navy-hover)] disabled:opacity-50"
            >
              <Check className="h-4 w-4 text-[var(--accent-gold-strong)]" />
              {submitting ? "Confirmando..." : "Confirmar transferencias"}
            </button>
          </div>
        </div>

        {/* Resumen de altas y bajas + eleccion de capitan/vice */}
        <section className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-sm md:grid-cols-2">
          <div>
            <h3 className="text-[14px] font-bold text-[var(--status-danger)]">
              Salen ({evaluation.outgoingIds.length})
            </h3>
            <ul className="mt-2 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
              {evaluation.outgoingIds.map((id) => {
                const p = PLAYER_MAP.get(id);
                if (!p) return null;
                return (
                  <li
                    key={id}
                    className="flex items-center justify-between py-2 text-[14px]"
                  >
                    <div className="flex items-center gap-2.5">
                      <PlayerAvatar player={p} size="sm" />
                      <div>
                        <p className="font-semibold text-[var(--text-primary)]">
                          {p.name}
                        </p>
                        <p className="text-[13px] text-[var(--text-muted)]">
                          {TEAMS[p.teamCode]?.flag} {p.position}
                        </p>
                      </div>
                    </div>
                    <span className="font-bold tabular-nums text-[var(--text-muted)]">
                      {p.price.toFixed(1)}M
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <h3 className="text-[14px] font-bold text-[var(--status-positive)]">
              Entran ({evaluation.incomingIds.length})
            </h3>
            <ul className="mt-2 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
              {evaluation.incomingIds.map((id) => {
                const p = PLAYER_MAP.get(id);
                if (!p) return null;
                return (
                  <li
                    key={id}
                    className="flex items-center justify-between py-2 text-[14px]"
                  >
                    <div className="flex items-center gap-2.5">
                      <PlayerAvatar player={p} size="sm" />
                      <div>
                        <p className="font-semibold text-[var(--text-primary)]">
                          {p.name}
                        </p>
                        <p className="text-[13px] text-[var(--text-muted)]">
                          {TEAMS[p.teamCode]?.flag} {p.position}
                        </p>
                      </div>
                    </div>
                    <span className="font-bold tabular-nums text-[var(--brand-navy)]">
                      {p.price.toFixed(1)}M
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-2 md:col-span-2">
            <label className="text-[13.5px]">
              <span className="mb-1 block font-semibold text-[var(--text-primary)]">
                Capitán (x2)
              </span>
              <select
                value={resolvedCaptainId ?? ""}
                onChange={(e) => {
                  const nextCap = e.target.value;
                  setDraftCaptainId(nextCap);
                  if (nextCap === resolvedViceCaptainId) {
                    setDraftViceCaptainId(
                      draftStarterIds.find((id) => id !== nextCap) ?? null,
                    );
                  }
                }}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[13.5px] font-medium"
              >
                {draftStarterIds.map((id) => {
                  const p = PLAYER_MAP.get(id);
                  if (!p) return null;
                  return (
                    <option key={id} value={id}>
                      {p.name} ({p.teamCode} · {p.position})
                    </option>
                  );
                })}
              </select>
            </label>

            <label className="text-[13.5px]">
              <span className="mb-1 block font-semibold text-[var(--text-primary)]">
                Vicecapitán (hereda x2 si el capitán no juega)
              </span>
              <select
                value={resolvedViceCaptainId ?? ""}
                onChange={(e) => setDraftViceCaptainId(e.target.value || null)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[13.5px] font-medium"
              >
                {draftStarterIds
                  .filter((id) => id !== resolvedCaptainId)
                  .map((id) => {
                    const p = PLAYER_MAP.get(id);
                    if (!p) return null;
                    return (
                      <option key={id} value={id}>
                        {p.name} ({p.teamCode} · {p.position})
                      </option>
                    );
                  })}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-3 text-[14px] md:col-span-2">
            <span>
              Presupuesto restante:{" "}
              <strong className="tabular-nums text-[var(--brand-navy)]">
                {manager.chips.activeChip === "limitless"
                  ? "Ilimitado"
                  : `${evaluation.metrics.remainingBudget.toFixed(1)}M`}
              </strong>
            </span>
            <span>
              Formación resultante:{" "}
              <strong className="text-[var(--text-primary)]">
                {evaluation.validFormation}
              </strong>
            </span>
            <span>
              Costo de operación:{" "}
              <strong
                className={
                  evaluation.hitPoints > 0
                    ? "text-[var(--status-danger)]"
                    : "text-[var(--status-positive)]"
                }
              >
                {evaluation.hitPoints > 0
                  ? `-${evaluation.hitPoints} pts`
                  : "Gratis"}
              </strong>
            </span>
          </div>
        </section>

        {/* Cancha completa en modo preview */}
        <PitchView
          mode="preview"
          manager={draftManager}
          fixtures={league.fixtures}
          liveStatsMap={liveStatsMap}
          allowOutsideBoxBonus={league.allowOutsideBoxBonus}
          incomingHighlightIds={incomingSet}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--brand-navy)] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver a Mi Equipo
          </button>
          <h2 className="mt-1 font-display text-3xl font-bold text-[var(--text-primary)]">
            Transferencias · Jornada {league.currentMatchday}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetDraft}
            disabled={
              evaluation.transferCount === 0 &&
              draftStarterIds.length === 11 &&
              draftBenchIds.length === 4
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-[13.5px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-navy)] disabled:opacity-45"
          >
            <RotateCcw className="h-4 w-4" />
            Descartar cambios
          </button>
          <button
            type="button"
            disabled={!evaluation.canConfirm || evaluation.transferCount === 0}
            onClick={() => setStep("preview")}
            title={
              evaluation.transferCount === 0
                ? "Selecciona al menos un cambio en tu plantel"
                : evaluation.errorReason
            }
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand-navy)] px-4 py-2 text-[14px] font-bold text-white transition-[background-color,opacity] duration-150 ease-snappy hover:bg-[var(--brand-navy-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span>
              Ver cómo queda mi equipo
              {evaluation.transferCount > 0
                ? ` (${evaluation.transferCount})`
                : ""}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Barra de estado del borrador */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-white px-5 py-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-6 tabular-nums">
          <div>
            <p className="text-[13px] text-[var(--text-muted)]">
              Presupuesto libre
            </p>
            <p
              className={`text-[18px] font-bold ${
                evaluation.metrics.remainingBudget < 0 &&
                manager.chips.activeChip !== "limitless"
                  ? "text-[var(--status-danger)]"
                  : "text-[var(--brand-navy)]"
              }`}
            >
              {manager.chips.activeChip === "limitless"
                ? "Ilimitado"
                : `${evaluation.metrics.remainingBudget.toFixed(1)}M`}
            </p>
          </div>
          <div>
            <p className="text-[13px] text-[var(--text-muted)]">Plantel</p>
            <p className="text-[18px] font-bold text-[var(--text-primary)]">
              {evaluation.metrics.squadIdSet.size}/{SQUAD_SIZE}
            </p>
          </div>
          <div>
            <p className="text-[13px] text-[var(--text-muted)]">
              Cambios gratis
            </p>
            <p className="text-[18px] font-bold text-[var(--text-primary)]">
              {freeDisplay}
            </p>
          </div>
          <div>
            <p className="text-[13px] text-[var(--text-muted)]">
              Costo en puntos
            </p>
            <p
              className={`text-[18px] font-bold ${
                evaluation.hitPoints > 0
                  ? "text-[var(--status-danger)]"
                  : "text-[var(--status-positive)]"
              }`}
            >
              {evaluation.hitPoints > 0
                ? `-${evaluation.hitPoints} pts`
                : "Gratis"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={
              roundStarted ||
              isUnlimitedRound ||
              hasActiveChip ||
              manager.chips.wildcardUsedMatchday !== null
            }
            title={
              isUnlimitedRound
                ? "Ya tienes transferencias ilimitadas gratis en esta jornada"
                : hasActiveChip
                  ? "Ya hay un comodín activo en esta jornada"
                  : "Activar Wildcard (cambios ilimitados en esta jornada)"
            }
            onClick={() => setConfirmChip("wildcard")}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[13px] font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${
              manager.chips.activeChip === "wildcard"
                ? "border-[var(--brand-navy)] bg-[var(--brand-navy)] text-white"
                : "border-[var(--border-subtle)] bg-white text-[var(--text-primary)] hover:border-[var(--brand-navy)]"
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            Wildcard
          </button>
          <button
            type="button"
            disabled={
              roundStarted ||
              hasActiveChip ||
              manager.chips.limitlessUsedMatchday !== null
            }
            title={
              hasActiveChip
                ? "Ya hay un comodín activo en esta jornada"
                : "Activar Limitless (presupuesto ilimitado por 1 jornada)"
            }
            onClick={() => setConfirmChip("limitless")}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[13px] font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${
              manager.chips.activeChip === "limitless"
                ? "border-[var(--brand-navy)] bg-[var(--brand-navy)] text-white"
                : "border-[var(--border-subtle)] bg-white text-[var(--text-primary)] hover:border-[var(--brand-navy)]"
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            Limitless
          </button>
          {evaluation.isComplete15 && !roundStarted ? (
            <button
              type="button"
              onClick={handleRebalanceXI}
              title="Reorganizar titulares y suplentes en una formación válida"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-navy)]"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Auto-ordenar XI
            </button>
          ) : null}
          {evaluation.metrics.squadIdSet.size < SQUAD_SIZE && !roundStarted ? (
            <button
              type="button"
              onClick={handleAutoCompleteDraft}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-navy)] px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-[var(--brand-navy-hover)]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Autocompletar 15
            </button>
          ) : null}
        </div>
      </section>

      {draftNotice || (evaluation.transferCount > 0 && evaluation.errorReason) ? (
        <p className="rounded-xl border border-[var(--status-warning)]/40 bg-[#fef7e6] px-4 py-2.5 text-[13.5px] font-medium text-[var(--status-warning)]">
          {draftNotice ?? evaluation.errorReason}
        </p>
      ) : (
        <p className="text-[13.5px] text-[var(--text-muted)]">
          Toca cualquier jugador en tu cancha o banco (marcado con ×) para liberarlo y elegir su reemplazo en la lista.
        </p>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.05fr_1fr]">
        <PitchView
          mode="transferencias"
          manager={draftManager}
          fixtures={league.fixtures}
          liveStatsMap={liveStatsMap}
          allowOutsideBoxBonus={league.allowOutsideBoxBonus}
          incomingHighlightIds={incomingSet}
          onRemovePlayer={handleRemoveFromDraft}
          onFilterPosition={setPositionFilter}
        />

        <PlayerMarket
          players={PLAYERS}
          fixtures={league.fixtures}
          metrics={evaluation.metrics}
          stage={league.stage}
          activeChip={manager.chips.activeChip}
          roundStarted={roundStarted}
          positionFilter={positionFilter}
          onPositionFilterChange={setPositionFilter}
          onAddPlayer={handleAddToDraft}
        />
      </div>

      {/* Modal confirmacion activacion de comodin */}
      {confirmChip ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar activación de comodín"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          onClick={() => setConfirmChip(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-white p-5 text-[var(--text-primary)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-warning)]" />
              <div>
                <h3 className="font-display text-2xl font-bold">
                  {confirmChip === "wildcard"
                    ? "¿Activar Wildcard?"
                    : "¿Activar Limitless?"}
                </h3>
                <p className="mt-1.5 text-[13.5px] text-[var(--text-muted)]">
                  {confirmChip === "wildcard"
                    ? "Tendrás transferencias ilimitadas gratis durante esta jornada respetando tu presupuesto actual. Solo puede usarse una vez en todo el torneo."
                    : "Tendrás presupuesto y transferencias ilimitadas únicamente para esta jornada. Al finalizar la fecha, tu equipo volverá automáticamente al plantel que tenías antes de activarlo."}
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmChip(null)}
                className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-[13.5px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  const targetChip = confirmChip;
                  setConfirmChip(null);
                  await onActivateChip(targetChip);
                }}
                className="rounded-xl bg-[var(--brand-navy)] px-4 py-2 text-[13.5px] font-bold text-white hover:bg-[var(--brand-navy-hover)]"
              >
                Confirmar {confirmChip === "wildcard" ? "Wildcard" : "Limitless"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
