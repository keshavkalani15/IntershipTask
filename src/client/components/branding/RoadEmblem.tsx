interface RoadEmblemProps {
  size?: number;
  variant?: "on-dark" | "on-light";
}

export function RoadEmblem({ size = 34, variant = "on-dark" }: RoadEmblemProps) {
  const strokeColor = variant === "on-dark" ? "#F7F8FA" : "#102645";
  const badgeBg = variant === "on-dark" ? "#19355C" : "#E7EDF5";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="6" fill={badgeBg} />
      <path
        d="M11.5 28L15.2 8H20.8L24.5 28"
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18 11V14.5M18 17.5V21M18 24V27.5"
        stroke="#D97B24"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
