interface BrandLogoProps {
  size?: number;
}

export function BrandLogo({ size = 32 }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="trio-edge-1" x1="20" y1="7" x2="9" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#60A5FA" />
          <stop offset="1" stopColor="#A855F7" />
        </linearGradient>
        <linearGradient id="trio-edge-2" x1="20" y1="7" x2="31" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6366F1" />
          <stop offset="1" stopColor="#FB7185" />
        </linearGradient>
        <linearGradient id="trio-edge-3" x1="9" y1="30" x2="31" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A855F7" />
          <stop offset="1" stopColor="#F43F5E" />
        </linearGradient>
      </defs>

      {/* Outer subtle containment ring */}
      <circle
        cx="20"
        cy="20"
        r="18.25"
        stroke="rgba(148, 163, 184, 0.22)"
        strokeWidth="1.2"
        fill="rgba(15, 22, 43, 0.9)"
      />

      {/* Interconnected Triad Edges */}
      <path d="M20 9.5L10.5 28" stroke="url(#trio-edge-1)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M20 9.5L29.5 28" stroke="url(#trio-edge-2)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M10.5 28H29.5" stroke="url(#trio-edge-3)" strokeWidth="1.8" strokeLinecap="round" />

      {/* Center Convergence Node */}
      <circle cx="20" cy="21.5" r="2.2" fill="#E2E8F0" />

      {/* Agent 1: Mastermind (Blue/Indigo) */}
      <circle cx="20" cy="9.5" r="4.2" fill="#0B1124" stroke="#6366F1" strokeWidth="2" />
      <circle cx="20" cy="9.5" r="1.6" fill="#93C5FD" />

      {/* Agent 2: Workhorse (Purple) */}
      <circle cx="10.5" cy="28" r="4.2" fill="#0B1124" stroke="#A855F7" strokeWidth="2" />
      <circle cx="10.5" cy="28" r="1.6" fill="#D8B4FE" />

      {/* Agent 3: Devil's Advocate (Rose) */}
      <circle cx="29.5" cy="28" r="4.2" fill="#0B1124" stroke="#F43F5E" strokeWidth="2" />
      <circle cx="29.5" cy="28" r="1.6" fill="#FDA4AF" />
    </svg>
  );
}
