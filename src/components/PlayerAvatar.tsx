"use client";

import { useEffect, useState } from "react";
import { TEAMS } from "../data/copa-america";
import type { Player } from "../types/fantasy";
import { JerseyIcon } from "./JerseyIcon";

interface PlayerAvatarProps {
  player: Player;
  size?: "sm" | "pitch" | "bench" | "lg";
  useFullPhoto?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PlayerAvatarProps["size"]>, string> = {
  sm: "h-9 w-9",
  bench: "h-10 w-10 sm:h-11 sm:w-11",
  pitch: "h-10 w-10 sm:h-[52px] sm:w-[52px]",
  lg: "h-16 w-16",
};

const JERSEY_SIZE_CLASSES: Record<
  NonNullable<PlayerAvatarProps["size"]>,
  string
> = {
  sm: "h-8 w-8",
  bench: "h-9 w-9 sm:h-10 sm:w-10",
  pitch: "h-9 w-9 sm:h-12 sm:w-12",
  lg: "h-14 w-14",
};

export function PlayerAvatar({
  player,
  size = "pitch",
  useFullPhoto = false,
  className = "",
}: PlayerAvatarProps) {
  const team = TEAMS[player.teamCode];
  const src = useFullPhoto
    ? player.photoUrl ?? player.avatarUrl
    : player.avatarUrl;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <JerseyIcon
        primaryColor={team?.primaryColor ?? "#e2e8f0"}
        secondaryColor={team?.secondaryColor ?? "#0a1d42"}
        isGoalkeeper={player.position === "POR"}
        className={`${JERSEY_SIZE_CLASSES[size]} ${className}`}
      />
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-full bg-white shadow-[0_3px_8px_rgba(10,29,66,0.28)] ring-2 ${SIZE_CLASSES[size]} ${className}`}
      style={{
        ["--tw-ring-color" as string]: team?.primaryColor ?? "#0a1d42",
      }}
    >
      <img
        src={src}
        alt={player.name}
        loading={size === "sm" ? "lazy" : "eager"}
        decoding="async"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover object-top"
      />
    </div>
  );
}
