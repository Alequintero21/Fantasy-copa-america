"use client";

import { ArrowLeft, ArrowRight, Check, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  PLAYER_MAP,
  PLAYERS,
  POSITION_LABELS,
  SQUAD_SIZE,
  TEAMS,
} from "../data/copa-america";
import {
  autoCompleteSquad15,
  calculateSquadMetrics,
  getActiveTeamCodes,
  getTeamFixtureMap,
} from "../lib/fantasy-logic";
import type {
  FormationKey,
  LeagueState,
  ManagerTeam,
  Player,
  Position,
} from "../types/fantasy";
import { JerseyIcon } from "./JerseyIcon";
import { PitchView } from "./PitchView";
import { PlayerAvatar } from "./PlayerAvatar";

interface OnboardingFlowProps {
  league: LeagueState;
  roundStarted: boolean;
  isFirstVisit: boolean;
  onCompleteNewManager: (payload: {
    managerName: string;
    teamName: string;
    accentColor: string;
    pin?: string;
    formation: FormationKey;
    starterIds: string[];
    benchIds: string[];
    captainId: string | null;
    viceCaptainId: string | null;
    openTransfersAfter: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSelectExistingManager: (
    managerId: string,
    pin?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onSkip: () => void;
}

type OnboardingStep = 1 | 2 | 3 | 4;
type EntryMode = "create" | "existing";

const STEP_LABELS: ReadonlyArray<{ step: OnboardingStep; label: string }> = [
  { step: 1, label: "Perfil" },
  { step: 2, label: "Reglas" },
  { step: 3, label: "Plantel" },
  { step: 4, label: "Capitanía" },
];

const ACCENT_SWATCHES: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: "#0a1d42", label: "Azul marino" },
  { hex: "#0f8a52", label: "Verde cancha" },
  { hex: "#d99f1b", label: "Dorado copa" },
  { hex: "#2563eb", label: "Azul celeste" },
  { hex: "#c83232", label: "Rojo pasión" },
  { hex: "#7c3aed", label: "Violeta real" },
];

const SUGGESTED_CLUB_NAMES = [
  "Garra Charrúa FC",
  "La Scaloneta 26",
  "Furia Tricolor",
  "Cafeteros United",
  "Verdeamarela XI",
  "Andes Atlético",
];

const PREFERRED_MARQUEE_IDS = [
  "lionel-messi",
  "vinicius-jr",
  "james-rodriguez",
  "federico-valverde",
  "luis-diaz",
  "emiliano-martinez",
];

const ONBOARDING_FORMATIONS: readonly FormationKey[] = [
  "4-3-3",
  "4-4-2",
  "3-5-2",
  "3-4-3",
  "4-5-1",
];

const SCORING_BY_POSITION: Record<
  Position,
  ReadonlyArray<{ action: string; points: string }>
> = {
  POR: [
    { action: "60+ minutos jugados", points: "+2 pts" },
    { action: "Portería a cero (60+ min)", points: "+4 pts" },
    { action: "Cada 3 atajadas", points: "+1 pt" },
    { action: "Penal atajado", points: "+5 pts" },
    { action: "Gol anotado", points: "+6 pts" },
    { action: "Asistencia", points: "+3 pts" },
    { action: "Cada 3 recuperaciones", points: "+1 pt" },
    { action: "Jugador del Partido (MOTM)", points: "+3 pts" },
  ],
  DEF: [
    { action: "60+ minutos jugados", points: "+2 pts" },
    { action: "Gol anotado", points: "+6 pts" },
    { action: "Gol desde fuera del área (extra)", points: "+1 pt" },
    { action: "Portería a cero (60+ min)", points: "+4 pts" },
    { action: "Asistencia", points: "+3 pts" },
    { action: "Cada 3 recuperaciones", points: "+1 pt" },
    { action: "Jugador del Partido (MOTM)", points: "+3 pts" },
  ],
  MED: [
    { action: "60+ minutos jugados", points: "+2 pts" },
    { action: "Gol anotado", points: "+5 pts" },
    { action: "Gol desde fuera del área (extra)", points: "+1 pt" },
    { action: "Asistencia", points: "+3 pts" },
    { action: "Cada 3 recuperaciones", points: "+1 pt" },
    { action: "Penal ganado", points: "+2 pts" },
    { action: "Jugador del Partido (MOTM)", points: "+3 pts" },
  ],
  DEL: [
    { action: "60+ minutos jugados", points: "+2 pts" },
    { action: "Gol anotado", points: "+4 pts" },
    { action: "Gol desde fuera del área (extra)", points: "+1 pt" },
    { action: "Asistencia", points: "+3 pts" },
    { action: "Penal ganado", points: "+2 pts" },
    { action: "Cada 3 recuperaciones", points: "+1 pt" },
    { action: "Jugador del Partido (MOTM)", points: "+3 pts" },
  ],
};

export function OnboardingFlow({
  league,
  roundStarted,
  isFirstVisit,
  onCompleteNewManager,
  onSelectExistingManager,
  onSkip,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<OnboardingStep>(1);
  const [entryMode, setEntryMode] = useState<EntryMode>("create");

  // Paso 1: Perfil
  const [managerName, setManagerName] = useState("");
  const [teamName, setTeamName] = useState("");
  const [suggestionIdx, setSuggestionIdx] = useState(0);
  const [accentColor, setAccentColor] = useState<string>(ACCENT_SWATCHES[0].hex);
  const [pin, setPin] = useState("");

  // Paso 1: DT existente
  const [selectedExistingId, setSelectedExistingId] = useState<string>(
    league.managers[0]?.id ?? "",
  );
  const [existingPin, setExistingPin] = useState("");
  const [existingError, setExistingError] = useState<string | null>(null);
  const [enteringExisting, setEnteringExisting] = useState(false);

  // Paso 2: Tabla de puntuacion
  const [rulesPos, setRulesPos] = useState<Position>("DEL");

  // Paso 3: Estrella y esquema
  const activeTeamCodes = useMemo(
    () => getActiveTeamCodes(league.fixtures),
    [league.fixtures],
  );
  const teamFixtureMap = useMemo(
    () => getTeamFixtureMap(league.fixtures),
    [league.fixtures],
  );

  const marqueeStars = useMemo(() => {
    const preferred = PREFERRED_MARQUEE_IDS.map((id) => PLAYER_MAP.get(id)).filter(
      (p): p is Player =>
        Boolean(
          p &&
            p.status !== "lesionado" &&
            p.status !== "suspendido" &&
            (activeTeamCodes.size === 0 || activeTeamCodes.has(p.teamCode)),
        ),
    );

    if (preferred.length >= 4) {
      return preferred.slice(0, 6);
    }

    const used = new Set(preferred.map((p) => p.id));
    const extras = PLAYERS.filter(
      (p) =>
        !used.has(p.id) &&
        p.status !== "lesionado" &&
        p.status !== "suspendido" &&
        (activeTeamCodes.size === 0 || activeTeamCodes.has(p.teamCode)),
    )
      .toSorted((a, b) => b.form - a.form || b.price - a.price)
      .slice(0, 6 - preferred.length);

    return [...preferred, ...extras];
  }, [activeTeamCodes]);

  const [selectedStarId, setSelectedStarId] = useState<string>(
    () => marqueeStars[0]?.id ?? "lionel-messi",
  );
  const [formation, setFormation] = useState<FormationKey>("4-3-3");

  useEffect(() => {
    if (
      marqueeStars.length > 0 &&
      !marqueeStars.some((p) => p.id === selectedStarId)
    ) {
      setSelectedStarId(marqueeStars[0].id);
    }
  }, [marqueeStars, selectedStarId]);

  const generatedSquad = useMemo(() => {
    const seed = selectedStarId ? [selectedStarId] : [];
    return autoCompleteSquad15(
      seed,
      formation,
      league.stage,
      null,
      activeTeamCodes,
    );
  }, [selectedStarId, formation, league.stage, activeTeamCodes]);

  // Paso 4: Capitania y debut
  const [captainId, setCaptainId] = useState<string | null>(null);
  const [viceCaptainId, setViceCaptainId] = useState<string | null>(null);
  const [openTransfersAfter, setOpenTransfersAfter] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const nextCap =
      selectedStarId && generatedSquad.starterIds.includes(selectedStarId)
        ? selectedStarId
        : generatedSquad.captainId ?? generatedSquad.starterIds[0] ?? null;
    const nextVice =
      generatedSquad.viceCaptainId &&
      generatedSquad.viceCaptainId !== nextCap &&
      generatedSquad.starterIds.includes(generatedSquad.viceCaptainId)
        ? generatedSquad.viceCaptainId
        : generatedSquad.starterIds.find((id) => id !== nextCap) ?? null;

    setCaptainId(nextCap);
    setViceCaptainId(nextVice);
  }, [generatedSquad, selectedStarId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onSkip();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onSkip]);

  const resolvedCaptainId =
    captainId && generatedSquad.starterIds.includes(captainId)
      ? captainId
      : generatedSquad.starterIds[0] ?? null;

  const resolvedViceCaptainId =
    viceCaptainId &&
    viceCaptainId !== resolvedCaptainId &&
    generatedSquad.starterIds.includes(viceCaptainId)
      ? viceCaptainId
      : generatedSquad.starterIds.find((id) => id !== resolvedCaptainId) ?? null;

  const squadMetrics = useMemo(
    () =>
      calculateSquadMetrics(
        generatedSquad.starterIds,
        generatedSquad.benchIds,
        resolvedCaptainId,
        {},
        league.stage,
        null,
        league.allowOutsideBoxBonus,
      ),
    [
      generatedSquad.starterIds,
      generatedSquad.benchIds,
      resolvedCaptainId,
      league.stage,
      league.allowOutsideBoxBonus,
    ],
  );

  const previewManager: ManagerTeam = useMemo(
    () => ({
      id: "onboarding-preview",
      managerName: managerName.trim() || "Nuevo DT",
      teamName: teamName.trim() || "Tu Club",
      accentColor,
      formation: generatedSquad.formation,
      starterIds: generatedSquad.starterIds,
      benchIds: generatedSquad.benchIds,
      captainId: resolvedCaptainId,
      viceCaptainId: resolvedViceCaptainId,
      freeTransfers: 99,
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
    }),
    [
      managerName,
      teamName,
      accentColor,
      generatedSquad.formation,
      generatedSquad.starterIds,
      generatedSquad.benchIds,
      resolvedCaptainId,
      resolvedViceCaptainId,
    ],
  );

  const selectedExistingManager = useMemo(
    () => league.managers.find((m) => m.id === selectedExistingId) ?? null,
    [league.managers, selectedExistingId],
  );

  const canAdvanceStep1 =
    managerName.trim().length > 0 && teamName.trim().length > 0;

  const handleSuggestName = () => {
    setTeamName(SUGGESTED_CLUB_NAMES[suggestionIdx]);
    setSuggestionIdx((prev) => (prev + 1) % SUGGESTED_CLUB_NAMES.length);
  };

  const handleEnterExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExistingId) return;
    setExistingError(null);
    setEnteringExisting(true);
    const res = await onSelectExistingManager(
      selectedExistingId,
      existingPin.trim() || undefined,
    );
    setEnteringExisting(false);
    if (!res.ok) {
      setExistingError(res.error ?? "No se pudo ingresar con este equipo.");
    }
  };

  const handlePickCaptain = (id: string) => {
    if (id === resolvedCaptainId) return;
    const prevCap = resolvedCaptainId;
    setCaptainId(id);
    if (id === resolvedViceCaptainId) {
      setViceCaptainId(
        prevCap && prevCap !== id
          ? prevCap
          : generatedSquad.starterIds.find((pid) => pid !== id) ?? null,
      );
    }
  };

  const handlePickViceCaptain = (id: string) => {
    if (id === resolvedCaptainId) return;
    setViceCaptainId(id);
  };

  const handleFinishOnboarding = async () => {
    if (!canAdvanceStep1) {
      setStep(1);
      return;
    }
    setSubmitError(null);
    setSubmitting(true);
    const res = await onCompleteNewManager({
      managerName: managerName.trim().slice(0, 24),
      teamName: teamName.trim().slice(0, 28),
      accentColor,
      pin: pin.trim() ? pin.trim().slice(0, 4) : undefined,
      formation: generatedSquad.formation,
      starterIds: generatedSquad.starterIds,
      benchIds: generatedSquad.benchIds,
      captainId: resolvedCaptainId,
      viceCaptainId: resolvedViceCaptainId,
      openTransfersAfter: !roundStarted && openTransfersAfter,
    });
    setSubmitting(false);
    if (!res.ok) {
      setSubmitError(
        res.error ?? "No se pudo crear tu equipo. Intenta nuevamente.",
      );
    }
  };

  const captainPlayer = resolvedCaptainId
    ? PLAYER_MAP.get(resolvedCaptainId) ?? null
    : null;
  const vicePlayer = resolvedViceCaptainId
    ? PLAYER_MAP.get(resolvedViceCaptainId) ?? null
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bienvenida y configuración inicial de Fantasy Copa América"
      className="fixed inset-0 z-50 overflow-y-auto bg-[var(--bg-canvas)] text-[var(--text-primary)]"
    >
      {/* Barra superior fija */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[var(--brand-navy)] text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="h-6 w-1 rounded-full bg-[var(--accent-gold-strong)]" />
            <span className="font-display text-[24px] font-extrabold leading-none tracking-tight text-white">
              Fantasy Copa América
            </span>
          </div>

          {entryMode === "create" ? (
            <nav
              aria-label="Progreso de registro"
              className="order-3 flex w-full items-center justify-between gap-1 border-t border-white/10 pt-2.5 sm:order-none sm:w-auto sm:gap-2 sm:border-t-0 sm:pt-0"
            >
              {STEP_LABELS.map((item) => {
                const isCurrent = step === item.step;
                const isDone = step > item.step;
                const canJump = isDone;
                return (
                  <button
                    key={item.step}
                    type="button"
                    disabled={!canJump}
                    onClick={() => {
                      if (canJump) setStep(item.step);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold transition-[background-color,color] duration-150 ease-snappy ${
                      isCurrent
                        ? "bg-[var(--accent-gold-strong)] text-[var(--brand-navy)]"
                        : isDone
                          ? "bg-white/15 text-white hover:bg-white/25"
                          : "cursor-default text-white/55"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full text-[11px] font-extrabold tabular-nums ${
                        isCurrent
                          ? "bg-[var(--brand-navy)] text-white"
                          : isDone
                            ? "bg-[#4ade80] text-[var(--brand-navy)]"
                            : "bg-white/15 text-white/75"
                      }`}
                    >
                      {isDone ? <Check className="h-3 w-3" /> : item.step}
                    </span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          ) : null}

          <button
            type="button"
            onClick={onSkip}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-[13.5px] font-semibold text-white transition-[background-color] duration-150 ease-snappy hover:bg-white/20"
          >
            <span>{isFirstVisit ? "Omitir" : "Cerrar"}</span>
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        {/* PASO 1: PERFIL DE DT */}
        {step === 1 ? (
          <div className="space-y-6">
            {/* Banner de apertura compacto con geometria de cancha */}
            <section className="relative overflow-hidden rounded-2xl bg-[var(--brand-navy)] px-6 py-7 text-white shadow-sm sm:px-8 sm:py-8">
              <svg
                aria-hidden="true"
                viewBox="0 0 600 220"
                className="pointer-events-none absolute right-0 top-0 h-full w-auto opacity-80"
                fill="none"
              >
                <circle
                  cx="480"
                  cy="110"
                  r="82"
                  stroke="white"
                  strokeOpacity="0.1"
                  strokeWidth="2"
                />
                <circle cx="480" cy="110" r="4" fill="white" fillOpacity="0.16" />
                <line
                  x1="480"
                  y1="0"
                  x2="480"
                  y2="220"
                  stroke="white"
                  strokeOpacity="0.1"
                  strokeWidth="2"
                />
                <rect
                  x="320"
                  y="32"
                  width="260"
                  height="156"
                  rx="8"
                  stroke="white"
                  strokeOpacity="0.08"
                  strokeWidth="2"
                />
              </svg>

              <div className="relative z-10 max-w-2xl">
                <h1 className="font-display text-4xl font-extrabold leading-[0.95] tracking-tight text-white sm:text-5xl">
                  Arma tu 11 ideal para la Copa América
                </h1>
                <p className="mt-2.5 max-w-[60ch] text-[15px] text-white/80">
                  Crea tu club con 100M, compite en tu liga local y mueve tu capitán en vivo.
                </p>

                <div
                  role="radiogroup"
                  aria-label="Modo de ingreso"
                  className="mt-5 inline-flex overflow-hidden rounded-xl border border-white/15 bg-white/10 p-1"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={entryMode === "create"}
                    onClick={() => {
                      setEntryMode("create");
                      setExistingError(null);
                    }}
                    className={`rounded-lg px-4 py-2 text-[13.5px] font-bold transition-[background-color,color] duration-150 ease-snappy ${
                      entryMode === "create"
                        ? "bg-[var(--accent-gold-strong)] text-[var(--brand-navy)]"
                        : "text-white/80 hover:text-white"
                    }`}
                  >
                    Crear mi equipo
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={entryMode === "existing"}
                    onClick={() => {
                      setEntryMode("existing");
                      setExistingError(null);
                    }}
                    className={`rounded-lg px-4 py-2 text-[13.5px] font-bold transition-[background-color,color] duration-150 ease-snappy ${
                      entryMode === "existing"
                        ? "bg-[var(--accent-gold-strong)] text-[var(--brand-navy)]"
                        : "text-white/80 hover:text-white"
                    }`}
                  >
                    Ya tengo equipo
                  </button>
                </div>
              </div>
            </section>

            {entryMode === "create" ? (
              <>
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.25fr_0.75fr]">
                  {/* Formulario de perfil */}
                  <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-sm sm:p-6">
                    <div>
                      <label
                        htmlFor="onboarding-manager-name"
                        className="block text-[14px] font-bold text-[var(--text-primary)]"
                      >
                        Nombre del DT
                      </label>
                      <input
                        id="onboarding-manager-name"
                        type="text"
                        value={managerName}
                        onChange={(e) => setManagerName(e.target.value)}
                        maxLength={24}
                        placeholder="Ej. Sofía"
                        autoFocus
                        className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-[15px] text-[var(--text-primary)] focus:border-[var(--brand-navy)] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="onboarding-team-name"
                          className="block text-[14px] font-bold text-[var(--text-primary)]"
                        >
                          Nombre de tu equipo
                        </label>
                        <button
                          type="button"
                          onClick={handleSuggestName}
                          className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--brand-navy)] hover:underline"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                          Sugerir
                        </button>
                      </div>
                      <input
                        id="onboarding-team-name"
                        type="text"
                        value={teamName}
                        onChange={(e) => setTeamName(e.target.value)}
                        maxLength={28}
                        placeholder="Ej. Garra Charrúa FC"
                        className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-[15px] text-[var(--text-primary)] focus:border-[var(--brand-navy)] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <span className="block text-[14px] font-bold text-[var(--text-primary)]">
                        Color del club
                      </span>
                      <div
                        role="radiogroup"
                        aria-label="Color del club"
                        className="mt-2 flex flex-wrap gap-2.5"
                      >
                        {ACCENT_SWATCHES.map((swatch) => {
                          const selected = accentColor === swatch.hex;
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              aria-label={swatch.label}
                              title={swatch.label}
                              onClick={() => setAccentColor(swatch.hex)}
                              className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-[transform] duration-150 ease-snappy ${
                                selected
                                  ? "scale-105 border-[var(--text-primary)] ring-2 ring-[var(--brand-navy)]/25"
                                  : "border-white shadow-sm hover:scale-105"
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            >
                              {selected ? (
                                <Check className="h-4 w-4 text-white" />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="onboarding-pin"
                        className="block text-[14px] font-bold text-[var(--text-primary)]"
                      >
                        PIN local opcional (4 dígitos)
                      </label>
                      <input
                        id="onboarding-pin"
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={pin}
                        onChange={(e) =>
                          setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                        }
                        placeholder="Opcional"
                        className="mt-1.5 w-40 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[15px] text-[var(--text-primary)] tabular-nums focus:border-[var(--brand-navy)] focus:bg-white focus:outline-none"
                      />
                      <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                        Úsalo si compartes esta PC o red Wi-Fi con otros DT.
                      </p>
                    </div>
                  </div>

                  {/* Tarjeta de vista previa del club */}
                  <aside className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white shadow-sm">
                    <div
                      className="h-2 w-full"
                      style={{ backgroundColor: accentColor }}
                    />
                    <div className="p-5">
                      <div className="flex items-center gap-3.5">
                        <JerseyIcon
                          primaryColor={accentColor}
                          secondaryColor="#f2be38"
                          className="h-14 w-14 shrink-0"
                        />
                        <div className="min-w-0">
                          <h2 className="truncate font-display text-2xl font-bold leading-tight text-[var(--text-primary)]">
                            {teamName.trim() || "Nombre de tu club"}
                          </h2>
                          <p className="truncate text-[14px] text-[var(--text-muted)]">
                            DT {managerName.trim() || "Tu nombre"}
                          </p>
                        </div>
                      </div>

                      <dl className="mt-5 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] text-[13.5px]">
                        <div className="flex items-center justify-between py-2.5">
                          <dt className="text-[var(--text-muted)]">Liga</dt>
                          <dd className="font-semibold text-[var(--text-primary)]">
                            {league.leagueName}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between py-2.5 tabular-nums">
                          <dt className="text-[var(--text-muted)]">Inicio</dt>
                          <dd className="font-semibold text-[var(--text-primary)]">
                            Jornada {league.currentMatchday}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between py-2.5 tabular-nums">
                          <dt className="text-[var(--text-muted)]">
                            Presupuesto
                          </dt>
                          <dd className="font-bold text-[var(--brand-navy)]">
                            100.0M
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </aside>
                </div>

                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    disabled={!canAdvanceStep1}
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand-navy)] px-5 py-3 text-[15px] font-bold text-white transition-[background-color,opacity] duration-150 ease-snappy hover:bg-[var(--brand-navy-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <span>Continuar a reglas</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            ) : (
              /* Modo Ya tengo equipo */
              <form
                onSubmit={handleEnterExisting}
                className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-sm sm:p-6"
              >
                <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                  Selecciona tu equipo en {league.leagueName}
                </h2>
                <p className="mt-1 text-[14px] text-[var(--text-muted)]">
                  Retoma tu plantel guardado en la liga local.
                </p>

                <ul className="mt-4 divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)]">
                  {league.managers.map((m) => {
                    const selected = selectedExistingId === m.id;
                    return (
                      <li key={m.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedExistingId(m.id);
                            setExistingPin("");
                            setExistingError(null);
                          }}
                          className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-[background-color] duration-150 ease-snappy ${
                            selected
                              ? "bg-[#eef3fa]"
                              : "bg-white hover:bg-[var(--bg-canvas)]"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className="h-3 w-3 shrink-0 rounded-full"
                              style={{ backgroundColor: m.accentColor }}
                            />
                            <div className="min-w-0">
                              <p className="truncate text-[14.5px] font-bold text-[var(--text-primary)]">
                                {m.teamName}
                              </p>
                              <p className="text-[13px] text-[var(--text-muted)]">
                                DT {m.managerName} · {m.formation}
                                {m.hasPin ? " · Protegido con PIN" : ""}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-3 tabular-nums">
                            <span className="text-[14px] font-bold text-[var(--brand-navy)]">
                              {m.totalBankedPoints} pts
                            </span>
                            <span
                              className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                                selected
                                  ? "border-[var(--brand-navy)] bg-[var(--brand-navy)] text-white"
                                  : "border-[var(--border-subtle)] bg-white"
                              }`}
                            >
                              {selected ? <Check className="h-3 w-3" /> : null}
                            </span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                {selectedExistingManager?.hasPin ? (
                  <div className="mt-4">
                    <label
                      htmlFor="existing-manager-pin"
                      className="block text-[13.5px] font-semibold text-[var(--text-primary)]"
                    >
                      PIN de {selectedExistingManager.managerName}
                    </label>
                    <input
                      id="existing-manager-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={existingPin}
                      onChange={(e) =>
                        setExistingPin(
                          e.target.value.replace(/\D/g, "").slice(0, 4),
                        )
                      }
                      placeholder="4 dígitos"
                      className="mt-1.5 w-40 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[15px] tabular-nums focus:border-[var(--brand-navy)] focus:bg-white focus:outline-none"
                    />
                  </div>
                ) : null}

                {existingError ? (
                  <p className="mt-3 text-[13.5px] font-medium text-[var(--status-danger)]">
                    {existingError}
                  </p>
                ) : null}

                <div className="mt-5 flex justify-end">
                  <button
                    type="submit"
                    disabled={!selectedExistingId || enteringExisting}
                    className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand-navy)] px-5 py-3 text-[15px] font-bold text-white transition-[background-color,opacity] duration-150 ease-snappy hover:bg-[var(--brand-navy-hover)] disabled:opacity-45"
                  >
                    <span>
                      {enteringExisting
                        ? "Verificando..."
                        : "Entrar con este equipo"}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : null}

        {/* PASO 2: COMO SE JUEGA */}
        {step === 2 ? (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-3xl font-bold text-[var(--text-primary)]">
                Cuatro reglas clave para ganar la fecha
              </h2>
              <p className="mt-1 text-[14.5px] text-[var(--text-muted)]">
                Formato táctico inspirado en el Fantasy de la Eurocopa.
              </p>
            </div>

            <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white shadow-sm md:grid-cols-2">
              <div className="border-b border-[var(--border-subtle)] p-5 md:border-r">
                <h3 className="text-[16px] font-bold text-[var(--brand-navy)]">
                  Plantel de 15 y 100M
                </h3>
                <p className="mt-1.5 text-[14px] text-[var(--text-muted)]">
                  2 POR, 5 DEF, 5 MED y 3 DEL. Hasta 3 jugadores por país en fase de grupos (sube en cuartos, semis y final).
                </p>
              </div>
              <div className="border-b border-[var(--border-subtle)] p-5">
                <h3 className="text-[16px] font-bold text-[var(--brand-navy)]">
                  Capitán flexible (×2)
                </h3>
                <p className="mt-1.5 text-[14px] text-[var(--text-muted)]">
                  Tu capitán duplica puntos. Si juega el Día 1 y suma poco, puedes pasarle el brazalete a un titular que juegue después (desactiva autosubs).
                </p>
              </div>
              <div className="border-b border-[var(--border-subtle)] p-5 md:border-b-0 md:border-r">
                <h3 className="text-[16px] font-bold text-[var(--brand-navy)]">
                  Sustituciones y banco
                </h3>
                <p className="mt-1.5 text-[14px] text-[var(--text-muted)]">
                  Si un titular no suma minutos, entra el primer suplente disponible en orden de prioridad manteniendo una formación válida.
                </p>
              </div>
              <div className="p-5">
                <h3 className="text-[16px] font-bold text-[var(--brand-navy)]">
                  Comodines del torneo
                </h3>
                <p className="mt-1.5 text-[14px] text-[var(--text-muted)]">
                  Wildcard otorga transferencias ilimitadas con tu presupuesto; Limitless libera presupuesto y cambios por una sola jornada.
                </p>
              </div>
            </div>

            {/* Tabla interactiva de puntuacion por posicion */}
            <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
                <div>
                  <h3 className="text-[16px] font-bold text-[var(--text-primary)]">
                    Puntuación por posición
                  </h3>
                  <p className="text-[13.5px] text-[var(--text-muted)]">
                    Consulta cómo puntúan tus jugadores según su rol en la cancha.
                  </p>
                </div>

                <div
                  role="radiogroup"
                  aria-label="Posición para ver puntuación"
                  className="inline-flex overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1"
                >
                  {(["POR", "DEF", "MED", "DEL"] as const).map((pos) => {
                    const active = rulesPos === pos;
                    return (
                      <button
                        key={pos}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setRulesPos(pos)}
                        className={`rounded-lg px-3.5 py-1.5 text-[13.5px] font-bold transition-[background-color,color] duration-150 ease-snappy ${
                          active
                            ? "bg-[var(--brand-navy)] text-white"
                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {pos}
                      </button>
                    );
                  })}
                </div>
              </div>

              <ul className="divide-y divide-[var(--border-subtle)]">
                {SCORING_BY_POSITION[rulesPos]
                  .filter(
                    (row) =>
                      league.allowOutsideBoxBonus ||
                      !row.action.includes("fuera del área"),
                  )
                  .map((row) => (
                    <li
                      key={row.action}
                      className="flex items-center justify-between gap-4 px-5 py-2.5 text-[14px]"
                    >
                      <span className="text-[var(--text-primary)]">
                        {row.action}
                      </span>
                      <span className="font-bold tabular-nums text-[var(--status-positive)]">
                        {row.points}
                      </span>
                    </li>
                  ))}
              </ul>
            </section>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-4 py-2.5 text-[14px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-navy)]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Volver</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand-navy)] px-5 py-3 text-[15px] font-bold text-white transition-[background-color] duration-150 ease-snappy hover:bg-[var(--brand-navy-hover)]"
              >
                <span>Armar mi plantel</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}

        {/* PASO 3: ARMA TU PLANTEL INICIAL */}
        {step === 3 ? (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-3xl font-bold text-[var(--text-primary)]">
                Elige tu estrella y esquema inicial
              </h2>
              <p className="mt-1 text-[14.5px] text-[var(--text-muted)]">
                Generamos una plantilla válida de 15 jugadores bajo 100M que puedes editar cuando quieras.
              </p>
            </div>

            {/* Selector de estrella + esquema */}
            <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-sm">
              <div>
                <p className="text-[14px] font-bold text-[var(--text-primary)]">
                  1. Jugador franquicia
                </p>
                <div
                  role="radiogroup"
                  aria-label="Elegir estrella para tu equipo"
                  className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3"
                >
                  {marqueeStars.map((star) => {
                    const selected = selectedStarId === star.id;
                    const starTeam = TEAMS[star.teamCode];
                    return (
                      <button
                        key={star.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setSelectedStarId(star.id)}
                        className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-[border-color,background-color] duration-150 ease-snappy ${
                          selected
                            ? "border-[var(--brand-navy)] bg-[#eef3fa]"
                            : "border-[var(--border-subtle)] bg-white hover:border-[var(--brand-navy)]/50"
                        }`}
                      >
                        <PlayerAvatar
                          player={star}
                          size="sm"
                          className="shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-bold text-[var(--text-primary)]">
                            {star.shortName}
                          </p>
                          <p className="text-[12.5px] text-[var(--text-muted)] tabular-nums">
                            {starTeam?.flag} {star.position} ·{" "}
                            {star.price.toFixed(1)}M
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
                <div>
                  <p className="text-[14px] font-bold text-[var(--text-primary)]">
                    2. Esquema táctico
                  </p>
                  <div
                    role="radiogroup"
                    aria-label="Esquema táctico inicial"
                    className="mt-2 inline-flex flex-wrap overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1"
                  >
                    {ONBOARDING_FORMATIONS.map((fmt) => {
                      const active = formation === fmt;
                      return (
                        <button
                          key={fmt}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setFormation(fmt)}
                          className={`rounded-lg px-3 py-1.5 text-[13.5px] font-bold tabular-nums transition-[background-color,color] duration-150 ease-snappy ${
                            active
                              ? "bg-[var(--brand-navy)] text-white"
                              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {fmt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Franja de metricas del plantel */}
                <div className="flex flex-wrap items-center gap-5 text-[13.5px] tabular-nums">
                  <div>
                    <span className="block text-[12.5px] text-[var(--text-muted)]">
                      Plantel
                    </span>
                    <span className="font-bold text-[var(--text-primary)]">
                      {squadMetrics.squadIdSet.size}/{SQUAD_SIZE}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[12.5px] text-[var(--text-muted)]">
                      Costo
                    </span>
                    <span className="font-bold text-[var(--text-primary)]">
                      {squadMetrics.totalCost.toFixed(1)}M
                    </span>
                  </div>
                  <div>
                    <span className="block text-[12.5px] text-[var(--text-muted)]">
                      Libre
                    </span>
                    <span className="font-bold text-[var(--status-positive)]">
                      {squadMetrics.remainingBudget.toFixed(1)}M
                    </span>
                  </div>
                  <div>
                    <span className="block text-[12.5px] text-[var(--text-muted)]">
                      Esquema
                    </span>
                    <span className="font-bold text-[var(--brand-navy)]">
                      {generatedSquad.formation}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Cancha en vivo */}
            <PitchView
              mode="preview"
              manager={previewManager}
              fixtures={league.fixtures}
              liveStatsMap={{}}
              allowOutsideBoxBonus={league.allowOutsideBoxBonus}
            />

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-4 py-2.5 text-[14px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-navy)]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Volver</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand-navy)] px-5 py-3 text-[15px] font-bold text-white transition-[background-color] duration-150 ease-snappy hover:bg-[var(--brand-navy-hover)]"
              >
                <span>Elegir capitanía</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}

        {/* PASO 4: CAPITANIA Y DEBUT */}
        {step === 4 ? (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-3xl font-bold text-[var(--text-primary)]">
                Define tu Capitán y Vicecapitán
              </h2>
              <p className="mt-1 text-[14.5px] text-[var(--text-muted)]">
                El capitán suma doble en la Jornada {league.currentMatchday}. Si no juega, el vicecapitán hereda el ×2.
              </p>
            </div>

            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              {/* Lista de los 11 titulares con toggles C / VC */}
              <ul className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white shadow-sm">
                {generatedSquad.starterIds.map((id) => {
                  const player = PLAYER_MAP.get(id);
                  if (!player) return null;
                  const team = TEAMS[player.teamCode];
                  const fixture = teamFixtureMap.get(player.teamCode);
                  const isCap = resolvedCaptainId === id;
                  const isVice = resolvedViceCaptainId === id;

                  let rivalLabel = team?.name ?? player.teamCode;
                  if (fixture) {
                    const isHome = fixture.homeTeam === player.teamCode;
                    const opp = isHome ? fixture.awayTeam : fixture.homeTeam;
                    rivalLabel = `v ${opp} (${isHome ? "L" : "V"}) · ${fixture.kickoffLabel}`;
                  }

                  return (
                    <li
                      key={id}
                      className={`flex items-center justify-between gap-3 px-4 py-2.5 transition-[background-color] duration-150 ease-snappy ${
                        isCap
                          ? "bg-[#fef7e6]/60"
                          : isVice
                            ? "bg-[#eef3fa]/60"
                            : "bg-white"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <PlayerAvatar
                          player={player}
                          size="sm"
                          className="shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-bold text-[var(--text-primary)]">
                            {player.name}
                          </p>
                          <p className="truncate text-[13px] text-[var(--text-muted)] tabular-nums">
                            {team?.flag} {player.position} · {rivalLabel}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handlePickCaptain(id)}
                          aria-pressed={isCap}
                          aria-label={`Designar a ${player.shortName} como capitán`}
                          title="Capitán (×2)"
                          className={`flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-extrabold transition-[background-color,color,transform] duration-150 ease-snappy ${
                            isCap
                              ? "bg-[var(--accent-gold-strong)] text-[var(--brand-navy)] ring-2 ring-[var(--brand-navy)]"
                              : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-[var(--brand-navy)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          C
                        </button>
                        <button
                          type="button"
                          disabled={isCap}
                          onClick={() => handlePickViceCaptain(id)}
                          aria-pressed={isVice}
                          aria-label={`Designar a ${player.shortName} como vicecapitán`}
                          title={
                            isCap
                              ? "Ya es Capitán"
                              : "Vicecapitán (hereda ×2)"
                          }
                          className={`flex h-8 w-8 items-center justify-center rounded-full text-[11.5px] font-extrabold transition-[background-color,color,opacity] duration-150 ease-snappy ${
                            isVice
                              ? "bg-[var(--brand-navy)] text-white"
                              : isCap
                                ? "cursor-not-allowed bg-[var(--bg-subtle)] text-[var(--text-muted)] opacity-40"
                                : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-[var(--brand-navy)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          VC
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Panel resumen de debut */}
              <aside className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-sm">
                <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                  Resumen de debut
                </h3>

                <div className="mt-4 space-y-3 border-b border-[var(--border-subtle)] pb-4">
                  {captainPlayer ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <PlayerAvatar player={captainPlayer} size="sm" />
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-semibold text-[var(--text-muted)]">
                            Capitán (×2)
                          </p>
                          <p className="truncate text-[14px] font-bold text-[var(--text-primary)]">
                            {captainPlayer.name}
                          </p>
                        </div>
                      </div>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent-gold-strong)] text-[12.5px] font-extrabold text-[var(--brand-navy)]">
                        C
                      </span>
                    </div>
                  ) : null}

                  {vicePlayer ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <PlayerAvatar player={vicePlayer} size="sm" />
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-semibold text-[var(--text-muted)]">
                            Vicecapitán (hereda ×2)
                          </p>
                          <p className="truncate text-[14px] font-bold text-[var(--text-primary)]">
                            {vicePlayer.name}
                          </p>
                        </div>
                      </div>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--brand-navy)] text-[11px] font-extrabold text-white">
                        VC
                      </span>
                    </div>
                  ) : null}
                </div>

                <dl className="mt-3 divide-y divide-[var(--border-subtle)] text-[13.5px] tabular-nums">
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[var(--text-muted)]">Club</dt>
                    <dd className="font-bold text-[var(--text-primary)]">
                      {teamName.trim()}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[var(--text-muted)]">DT</dt>
                    <dd className="font-semibold text-[var(--text-primary)]">
                      {managerName.trim()}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[var(--text-muted)]">Esquema</dt>
                    <dd className="font-bold text-[var(--brand-navy)]">
                      {generatedSquad.formation}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[var(--text-muted)]">Presupuesto</dt>
                    <dd className="font-bold text-[var(--status-positive)]">
                      {squadMetrics.remainingBudget.toFixed(1)}M libres
                    </dd>
                  </div>
                </dl>

                {!roundStarted ? (
                  <label className="mt-4 flex cursor-pointer items-start gap-2.5 border-t border-[var(--border-subtle)] pt-3 text-[13.5px] text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={openTransfersAfter}
                      onChange={(e) => setOpenTransfersAfter(e.target.checked)}
                      className="mt-0.5 accent-[var(--brand-navy)]"
                    />
                    <span>
                      Abrir Transferencias al entrar para ajustar jugadores
                    </span>
                  </label>
                ) : null}

                {submitError ? (
                  <p className="mt-3 text-[13.5px] font-medium text-[var(--status-danger)]">
                    {submitError}
                  </p>
                ) : null}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleFinishOnboarding()}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-navy)] px-5 py-3 text-[15px] font-bold text-white transition-[background-color,opacity] duration-150 ease-snappy hover:bg-[var(--brand-navy-hover)] disabled:opacity-50"
                >
                  <Check className="h-4 w-4 text-[var(--accent-gold-strong)]" />
                  <span>
                    {submitting
                      ? "Creando equipo..."
                      : "Crear equipo y salir a la cancha"}
                  </span>
                </button>
              </aside>
            </div>

            <div className="flex items-center justify-start">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-4 py-2.5 text-[14px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-navy)]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Volver</span>
              </button>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
