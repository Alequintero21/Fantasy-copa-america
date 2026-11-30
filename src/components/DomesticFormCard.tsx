"use client";

import { ExternalLink, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { getBaselineDomesticForm } from "../lib/domestic-form";
import type { DomesticFormData, Player } from "../types/fantasy";
import { DomesticFormStars } from "./DomesticFormStars";

interface DomesticFormCardProps {
  player: Player;
}

function getRatingColorClass(rating: number): string {
  if (rating >= 7.5) return "text-[var(--status-positive)]";
  if (rating >= 6.8) return "text-[var(--brand-navy)]";
  return "text-[var(--status-warning)]";
}

function getSourceLabel(source: DomesticFormData["source"]): string {
  if (source === "sofascore") return "Sofascore en vivo";
  if (source === "api-football") return "API-Football";
  return "Referencia Sofascore";
}

export function DomesticFormCard({ player }: DomesticFormCardProps) {
  const [data, setData] = useState<DomesticFormData>(() =>
    getBaselineDomesticForm(player.id),
  );
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setData(getBaselineDomesticForm(player.id));
    const controller = new AbortController();

    fetch(`/api/players/${encodeURIComponent(player.id)}/domestic-form`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { domesticForm?: DomesticFormData };
      })
      .then((json) => {
        if (json?.domesticForm) {
          setData(json.domesticForm);
        }
      })
      .catch(() => {
        // Mantener referencia local sin interrumpir
      });

    return () => controller.abort();
  }, [player.id]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch(
        `/api/players/${encodeURIComponent(player.id)}/domestic-form?refresh=1`,
      );
      if (res.ok) {
        const json = (await res.json()) as { domesticForm?: DomesticFormData };
        if (json.domesticForm) {
          setData(json.domesticForm);
        }
      }
    } catch {
      // Conservar datos vigentes
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <section
      aria-label="Forma doméstica del jugador"
      className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
    >
      {/* Cabecera resumen: club + estrellas 0-5 + promedio Sofascore */}
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="text-[13.5px] font-bold text-[var(--text-primary)]">
            Forma doméstica
          </p>
          <p className="mt-0.5 truncate text-[12.5px] text-[var(--text-muted)]">
            {data.clubName} · {data.leagueName}
          </p>
        </div>

        <div className="shrink-0 text-right">
          <DomesticFormStars stars={data.stars} size="md" />
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)] tabular-nums">
            <span className={`font-bold ${getRatingColorClass(data.recentAvgRating)}`}>
              {data.recentAvgRating.toFixed(2)}
            </span>{" "}
            / 10 · {data.label}
          </p>
        </div>
      </div>

      {/* Historial reciente de club + fuente */}
      <div className="border-t border-[var(--border-subtle)] bg-white">
        {data.lastMatches.length > 0 ? (
          <div className="grid grid-cols-5 divide-x divide-[var(--border-subtle)] text-center tabular-nums">
            {data.lastMatches.slice(0, 5).map((match, idx) => (
              <div key={`${match.opponent}-${idx}`} className="px-1.5 py-2">
                <p className="truncate text-[11.5px] font-medium text-[var(--text-muted)]">
                  {match.opponent}
                </p>
                <p
                  className={`mt-0.5 text-[13px] font-bold ${getRatingColorClass(match.rating)}`}
                >
                  {match.rating.toFixed(1)}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="px-4 py-2.5 text-[13px] text-[var(--text-muted)]">
            Sin partidos recientes registrados en su club.
          </p>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-4 py-2 text-[12px] text-[var(--text-muted)]">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate">{getSourceLabel(data.source)}</span>
            {data.sourceUrl ? (
              <a
                href={data.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--brand-navy)] hover:underline"
              >
                <span>Sofascore</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null}
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleManualRefresh()}
            className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--brand-navy)] transition-[opacity] duration-150 ease-snappy hover:underline disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>{refreshing ? "Actualizando..." : "Actualizar"}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
