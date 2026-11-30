"use client";

import { useId } from "react";

interface DomesticFormStarsProps {
  stars: number;
  size?: "sm" | "md";
  showValue?: boolean;
  className?: string;
}

const STAR_PATH =
  "M12 2.4l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.3l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.4z";

export function DomesticFormStars({
  stars,
  size = "md",
  showValue = false,
  className = "",
}: DomesticFormStarsProps) {
  const uid = useId().replace(/:/g, "");
  const clamped = Math.max(0, Math.min(5, Math.round(stars * 2) / 2));
  const iconSize = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";

  return (
    <span
      role="img"
      aria-label={`Forma doméstica: ${clamped.toFixed(1)} de 5 estrellas`}
      title={`${clamped.toFixed(1)} / 5 estrellas`}
      className={`inline-flex items-center gap-0.5 ${className}`}
    >
      {Array.from({ length: 5 }, (_, idx) => {
        const isFull = clamped >= idx + 1;
        const isHalf = !isFull && clamped >= idx + 0.5;
        const gradId = `star-half-${uid}-${idx}`;

        return (
          <svg
            key={idx}
            viewBox="0 0 24 24"
            aria-hidden="true"
            className={iconSize}
          >
            {isHalf ? (
              <defs>
                <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="50%" stopColor="#f2be38" />
                  <stop offset="50%" stopColor="#e6ebf2" />
                </linearGradient>
              </defs>
            ) : null}
            <path
              d={STAR_PATH}
              fill={
                isFull ? "#f2be38" : isHalf ? `url(#${gradId})` : "#e6ebf2"
              }
              stroke={isFull || isHalf ? "#d99f1b" : "#cbd5e1"}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
        );
      })}
      {showValue ? (
        <span className="ml-1 text-[12.5px] font-bold tabular-nums text-[var(--text-primary)]">
          {clamped.toFixed(1)}
        </span>
      ) : null}
    </span>
  );
}
