import { PLAYER_MAP } from "../data/copa-america";
import { DOMESTIC_CLUBS } from "../data/domestic-clubs";
import type {
  DomesticFormData,
  DomesticFormLabel,
  DomesticMatchRating,
} from "../types/fantasy";

const BASELINE_UPDATED_AT = "2026-11-29T00:00:00.000Z";

export function ratingToDomesticStars(
  rating: number | null | undefined,
): number {
  if (rating == null || !Number.isFinite(rating) || rating <= 0) {
    return 0;
  }
  const raw = Math.max(0, Math.min(5, ((rating - 5.6) / 2.4) * 5));
  return Math.round(raw * 2) / 2;
}

export function getDomesticFormLabel(stars: number): DomesticFormLabel {
  if (stars >= 4.5) return "Élite";
  if (stars >= 3.5) return "En racha";
  if (stars >= 2.5) return "Sólida";
  if (stars >= 1.5) return "Regular";
  if (stars > 0) return "Baja";
  return "Sin datos";
}

export function buildSofascoreSearchUrl(
  playerName: string,
  sofascoreId?: number,
): string {
  if (sofascoreId && Number.isFinite(sofascoreId)) {
    const slug = playerName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return `https://www.sofascore.com/player/${slug || "player"}/${sofascoreId}`;
  }
  return `https://www.sofascore.com/search?q=${encodeURIComponent(playerName)}`;
}

export function computeAvgMatchRating(
  matches: ReadonlyArray<DomesticMatchRating>,
  fallbackRating: number,
): number {
  const valid = matches
    .map((m) => m.rating)
    .filter((r) => Number.isFinite(r) && r > 0);
  if (valid.length === 0) {
    return Math.round(fallbackRating * 100) / 100;
  }
  const sum = valid.reduce((acc, r) => acc + r, 0);
  return Math.round((sum / valid.length) * 100) / 100;
}

export function getBaselineDomesticForm(playerId: string): DomesticFormData {
  const seed = DOMESTIC_CLUBS[playerId];
  const player = PLAYER_MAP.get(playerId);

  if (!seed) {
    const fallbackRating = player
      ? Math.max(6.2, Math.min(8.2, player.form * 0.85))
      : 0;
    const rounded = Math.round(fallbackRating * 100) / 100;
    const stars = ratingToDomesticStars(rounded);
    return {
      playerId,
      clubName: "Club doméstico",
      leagueName: "Liga local",
      seasonRating: rounded,
      recentAvgRating: rounded,
      stars,
      label: getDomesticFormLabel(stars),
      lastMatches: [],
      source: "referencia",
      sourceUrl: player ? buildSofascoreSearchUrl(player.name) : undefined,
      updatedAt: BASELINE_UPDATED_AT,
    };
  }

  const lastMatches = seed.lastMatches.map((m) => ({ ...m }));
  const recentAvgRating = computeAvgMatchRating(lastMatches, seed.seasonRating);
  const stars = ratingToDomesticStars(recentAvgRating);

  return {
    playerId,
    clubName: seed.clubName,
    leagueName: seed.leagueName,
    seasonRating: seed.seasonRating,
    recentAvgRating,
    stars,
    label: getDomesticFormLabel(stars),
    lastMatches,
    source: "referencia",
    sourceUrl: buildSofascoreSearchUrl(
      player?.name ?? playerId,
      seed.sofascoreId,
    ),
    updatedAt: BASELINE_UPDATED_AT,
  };
}
