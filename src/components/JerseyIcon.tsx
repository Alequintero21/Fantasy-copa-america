interface JerseyIconProps {
  primaryColor: string;
  secondaryColor: string;
  isGoalkeeper?: boolean;
  className?: string;
}

export function JerseyIcon({
  primaryColor,
  secondaryColor,
  isGoalkeeper = false,
  className = "h-11 w-11",
}: JerseyIconProps) {
  const bodyFill = isGoalkeeper ? "#1e293b" : primaryColor;
  const trimFill = isGoalkeeper ? "#f2be38" : secondaryColor;

  return (
    <svg
      viewBox="0 0 48 44"
      fill="none"
      aria-hidden="true"
      className={`drop-shadow-[0_3px_4px_rgba(6,35,20,0.42)] ${className}`}
    >
      {/* Silueta principal con borde oscuro nitido para destacar sobre pasto verde */}
      <path
        d="M14 5L4 12L8.5 20.5L13.5 17.5V39H34.5V17.5L39.5 20.5L44 12L34 5H29C27.9 8.1 26.2 9.8 24 9.8C21.8 9.8 20.1 8.1 19 5H14Z"
        fill={bodyFill}
        stroke="#0a1d42"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Mangas en contraste sutil */}
      <path
        d="M13.5 17.5L8.5 20.5L4 12L14 5V17.5H13.5ZM34.5 17.5L39.5 20.5L44 12L34 5V17.5H34.5Z"
        fill={trimFill}
        fillOpacity="0.22"
      />
      {/* Franja vertical deportiva en torso */}
      <rect
        x="21"
        y="9.8"
        width="6"
        height="28.2"
        fill={trimFill}
        fillOpacity="0.45"
      />
      {/* Cuello */}
      <path
        d="M19 5C20.2 8.2 21.8 9.8 24 9.8C26.2 9.8 27.8 8.2 29 5"
        stroke={trimFill}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Punos de manga */}
      <path
        d="M5.2 14.3L9.4 18.8M42.8 14.3L38.6 18.8"
        stroke={trimFill}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
