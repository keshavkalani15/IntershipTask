export function HighwayCorridorIllustration() {
  return (
    <svg
      viewBox="0 0 560 144"
      width="100%"
      height="144"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ display: "block", width: "100%", height: "auto" }}
    >
      {/* Subtle corridor elevation grid */}
      <line x1="0" y1="34" x2="560" y2="34" stroke="#1E3B63" strokeWidth="1" />
      <line x1="0" y1="74" x2="560" y2="74" stroke="#1E3B63" strokeWidth="1" />
      <line x1="0" y1="114" x2="560" y2="114" stroke="#1E3B63" strokeWidth="1" />

      {/* Highway alignment curves */}
      <path
        d="M8 118C118 118 164 58 276 58C376 58 432 26 552 26"
        stroke="#365B8C"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M8 118C118 118 164 58 276 58C376 58 432 26 552 26"
        stroke="#0B1C33"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M8 118C118 118 164 58 276 58C376 58 432 26 552 26"
        stroke="#D97B24"
        strokeWidth="1.75"
        strokeDasharray="8 7"
        strokeLinecap="round"
      />

      {/* Secondary interchange / arterial line */}
      <path
        d="M178 126C248 126 296 90 384 90C454 90 498 76 552 76"
        stroke="#274975"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Corridor milestone nodes */}
      <circle cx="116" cy="99" r="4" fill="#0B1C33" stroke="#C6D2E3" strokeWidth="2" />
      <circle cx="276" cy="58" r="5" fill="#D97B24" stroke="#F7F8FA" strokeWidth="2" />
      <circle cx="446" cy="33" r="4" fill="#0B1C33" stroke="#C6D2E3" strokeWidth="2" />
    </svg>
  );
}
