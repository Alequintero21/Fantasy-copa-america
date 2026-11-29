"use client";

import { AlertTriangle, Download, Plus, Trash2, Upload, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { LeagueState } from "../types/fantasy";

interface LeagueModalProps {
  league: LeagueState;
  onClose: () => void;
  onLeagueAction: (
    payload: Record<string, unknown>,
  ) => Promise<{ ok: boolean; error?: string }>;
}

export function LeagueModal({
  league,
  onClose,
  onLeagueAction,
}: LeagueModalProps) {
  const [leagueName, setLeagueName] = useState(league.leagueName);
  const [managerName, setManagerName] = useState("");
  const [teamName, setTeamName] = useState("");
  const [pin, setPin] = useState("");
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removePin, setRemovePin] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    setLeagueName(league.leagueName);
  }, [league.leagueName]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleRenameLeague = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = leagueName.trim();
    if (!clean) return;
    setModalError(null);
    const res = await onLeagueAction({
      action: "rename_league",
      leagueName: clean,
    });
    if (!res.ok && res.error) setModalError(res.error);
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanManager = managerName.trim();
    const cleanTeam = teamName.trim();
    if (!cleanManager || !cleanTeam) return;

    setModalError(null);
    const res = await onLeagueAction({
      action: "add_manager",
      managerName: cleanManager,
      teamName: cleanTeam,
      pin: pin.trim() ? pin.trim().slice(0, 4) : undefined,
    });
    if (res.ok) {
      setManagerName("");
      setTeamName("");
      setPin("");
    } else if (res.error) {
      setModalError(res.error);
    }
  };

  const handleConfirmRemove = async (id: string) => {
    setModalError(null);
    const res = await onLeagueAction({
      action: "remove_manager",
      managerId: id,
      pin: removePin.trim() || undefined,
    });
    if (res.ok) {
      setConfirmRemoveId(null);
      setRemovePin("");
    } else if (res.error) {
      setModalError(res.error);
    }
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
        parsed.managers.length === 0 ||
        !Array.isArray(parsed.fixtures) ||
        parsed.fixtures.length === 0
      ) {
        setModalError(
          "El archivo JSON no tiene un formato válido o está vacío.",
        );
        return;
      }
      setModalError(null);
      const res = await onLeagueAction({
        action: "import_league",
        league: parsed,
      });
      if (!res.ok && res.error) {
        setModalError(res.error);
      }
    } catch {
      setModalError("No se pudo leer el archivo JSON seleccionado.");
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
            {league.managers.map((m) => {
              const isConfirming = confirmRemoveId === m.id;
              return (
                <li key={m.id} className="py-2.5 text-[14px]">
                  <div className="flex items-center justify-between gap-2">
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
                          {m.hasPin ? " · PIN activo" : ""}
                        </p>
                      </div>
                    </div>
                    {league.managers.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmRemoveId(isConfirming ? null : m.id);
                          setRemovePin("");
                          setModalError(null);
                        }}
                        aria-label={`Eliminar a ${m.managerName}`}
                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>

                  {isConfirming ? (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--status-danger)]/35 bg-[#fdf2f2] px-3 py-2 text-[13px]">
                      <div className="flex items-center gap-1.5 text-[var(--status-danger)]">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>¿Eliminar a {m.managerName}?</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {m.hasPin ? (
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={4}
                            value={removePin}
                            onChange={(e) =>
                              setRemovePin(e.target.value.replace(/\D/g, ""))
                            }
                            placeholder="PIN"
                            className="w-20 rounded-lg border border-[var(--border-subtle)] bg-white px-2 py-1 text-[13px]"
                          />
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(null)}
                          className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[12.5px] font-semibold text-[var(--text-muted)]"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleConfirmRemove(m.id)}
                          className="rounded-lg bg-[var(--status-danger)] px-2.5 py-1 text-[12.5px] font-bold text-white"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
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

        {/* Exportar / Importar y Reglas */}
        <div className="mt-5 space-y-3 border-t border-[var(--border-subtle)] pt-4">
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

          <div className="flex flex-wrap gap-4 text-[13px] text-[var(--text-muted)]">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={league.allowOutsideBoxBonus}
                onChange={(e) =>
                  void onLeagueAction({
                    action: "update_settings",
                    allowOutsideBoxBonus: e.target.checked,
                  })
                }
                className="accent-[var(--brand-navy)]"
              />
              Bonus +1 gol fuera del área
            </label>

            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={league.includeThirdPlace ?? true}
                onChange={(e) =>
                  void onLeagueAction({
                    action: "update_settings",
                    includeThirdPlace: e.target.checked,
                  })
                }
                className="accent-[var(--brand-navy)]"
              />
              Incluir 3er puesto en Jornada 6
            </label>
          </div>
        </div>

        {modalError ? (
          <p className="mt-2 text-[13px] text-[var(--status-danger)]">
            {modalError}
          </p>
        ) : null}
      </div>
    </div>
  );
}
