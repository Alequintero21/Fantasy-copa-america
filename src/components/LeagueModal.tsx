"use client";

import { Download, Plus, Trash2, Upload, X } from "lucide-react";
import { useState } from "react";
import { autoCompleteSquad15 } from "../lib/fantasy-logic";
import type { LeagueState, ManagerTeam } from "../types/fantasy";

interface LeagueModalProps {
  league: LeagueState;
  activeManagerId: string;
  onClose: () => void;
  onSaveLeague: (nextLeague: LeagueState, nextActiveManagerId?: string) => void;
}

const ACCENT_PALETTE = [
  "#0a1d42",
  "#0f8a52",
  "#d99f1b",
  "#2563eb",
  "#c83232",
  "#7c3aed",
];

export function LeagueModal({
  league,
  activeManagerId,
  onClose,
  onSaveLeague,
}: LeagueModalProps) {
  const [leagueName, setLeagueName] = useState(league.leagueName);
  const [managerName, setManagerName] = useState("");
  const [teamName, setTeamName] = useState("");
  const [pin, setPin] = useState("");
  const [importError, setImportError] = useState<string | null>(null);

  const handleRenameLeague = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = leagueName.trim();
    if (!clean) return;
    onSaveLeague({ ...league, leagueName: clean });
  };

  const handleAddFriend = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanManager = managerName.trim();
    const cleanTeam = teamName.trim();
    if (!cleanManager || !cleanTeam) return;

    const completed = autoCompleteSquad15([], "4-3-3", league.stage, null);
    const id = `dt-${Date.now()}`;
    const newManager: ManagerTeam = {
      id,
      managerName: cleanManager.slice(0, 24),
      teamName: cleanTeam.slice(0, 28),
      pin: pin.trim() ? pin.trim().slice(0, 4) : undefined,
      accentColor: ACCENT_PALETTE[league.managers.length % ACCENT_PALETTE.length],
      formation: completed.formation,
      starterIds: completed.starterIds,
      benchIds: completed.benchIds,
      captainId: completed.captainId,
      freeTransfers: league.currentMatchday === 1 ? 99 : 2,
      transfersMadeThisRound: 0,
      transferHitsPoints: 0,
      manualActionLockedAutosubs: false,
      captainSwitchesThisRound: 0,
      chips: {
        wildcardUsedMatchday: null,
        limitlessUsedMatchday: null,
        activeChip: null,
        limitlessSnapshot: null,
      },
      history: [],
      totalBankedPoints: 0,
    };

    onSaveLeague(
      { ...league, managers: [...league.managers, newManager] },
      id,
    );
    setManagerName("");
    setTeamName("");
    setPin("");
  };

  const handleRemoveFriend = (id: string) => {
    if (league.managers.length <= 1) return;
    const remaining = league.managers.filter((m) => m.id !== id);
    const nextActive =
      id === activeManagerId ? remaining[0]?.id : activeManagerId;
    onSaveLeague({ ...league, managers: remaining }, nextActive);
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(league, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fantasy-copa-america-j${league.currentMatchday}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as LeagueState;
      if (
        parsed.version !== 2 ||
        !Array.isArray(parsed.managers) ||
        !Array.isArray(parsed.fixtures)
      ) {
        setImportError("El archivo JSON no tiene un formato válido de liga.");
        return;
      }
      setImportError(null);
      onSaveLeague(parsed, parsed.managers[0]?.id);
    } catch {
      setImportError("No se pudo leer el archivo JSON seleccionado.");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gestionar liga local con amigos"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-white p-5 text-[var(--text-primary)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
              Liga local con amigos
            </h2>
            <p className="text-[13.5px] text-[var(--text-muted)]">
              Agrega directores técnicos para jugar en la misma PC o por Wi-Fi local
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar gestión de liga"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nombre de la liga */}
        <form onSubmit={handleRenameLeague} className="mt-4 flex gap-2">
          <input
            type="text"
            value={leagueName}
            onChange={(e) => setLeagueName(e.target.value)}
            maxLength={40}
            aria-label="Nombre de la liga"
            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] text-[var(--text-primary)] focus:border-[var(--brand-navy)] focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-[13.5px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-navy)]"
          >
            Renombrar
          </button>
        </form>

        {/* Lista de amigos */}
        <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
          <h3 className="mb-2 text-[14px] font-semibold text-[var(--text-primary)]">
            Participantes ({league.managers.length})
          </h3>
          <ul className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
            {league.managers.map((m) => (
              <li
                key={m.id}
                className="flex items-center justify-between gap-2 py-2.5 text-[14px]"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: m.accentColor }}
                  />
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {m.teamName}
                    </p>
                    <p className="text-[13px] text-[var(--text-muted)]">
                      DT: {m.managerName}
                      {m.pin ? " · PIN activo" : ""}
                    </p>
                  </div>
                </div>
                {league.managers.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => handleRemoveFriend(m.id)}
                    aria-label={`Eliminar a ${m.managerName}`}
                    className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>

        {/* Agregar amigo */}
        <form
          onSubmit={handleAddFriend}
          className="mt-4 space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
        >
          <p className="text-[13.5px] font-semibold text-[var(--text-primary)]">
            Sumar nuevo amigo
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={managerName}
              onChange={(e) => setManagerName(e.target.value)}
              placeholder="Nombre DT"
              maxLength={24}
              required
              className="rounded-xl border border-[var(--border-subtle)] bg-white px-3 py-2 text-[13.5px] text-[var(--text-primary)]"
            />
            <input
              type="text"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Nombre equipo"
              maxLength={28}
              required
              className="rounded-xl border border-[var(--border-subtle)] bg-white px-3 py-2 text-[13.5px] text-[var(--text-primary)]"
            />
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              placeholder="PIN 4 dígitos (opc.)"
              maxLength={4}
              className="rounded-xl border border-[var(--border-subtle)] bg-white px-3 py-2 text-[13.5px] text-[var(--text-primary)]"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-navy)] px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-[var(--brand-navy-hover)]"
          >
            <Plus className="h-4 w-4" />
            Crear equipo de amigo
          </button>
        </form>

        {/* Exportar / Importar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-3 py-2 text-[13px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-navy)]"
            >
              <Download className="h-4 w-4" />
              Exportar liga (.json)
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-3 py-2 text-[13px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-navy)]">
              <Upload className="h-4 w-4" />
              Importar liga (.json)
              <input
                type="file"
                accept="application/json"
                onChange={handleImport}
                className="hidden"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-[13px] text-[var(--text-muted)]">
            <input
              type="checkbox"
              checked={league.allowOutsideBoxBonus}
              onChange={(e) =>
                onSaveLeague({
                  ...league,
                  allowOutsideBoxBonus: e.target.checked,
                })
              }
              className="accent-[var(--brand-navy)]"
            />
            Bonus +1 gol fuera del área
          </label>
        </div>

        {importError ? (
          <p className="mt-2 text-[13px] text-[var(--status-danger)]">
            {importError}
          </p>
        ) : null}
      </div>
    </div>
  );
}
