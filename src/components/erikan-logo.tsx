import { useId } from "react";
import { motion, useReducedMotion } from "motion/react";

/**
 * EriKan — from Yoruba "Ẹ̀rí kan" ("One proof / Single witness").
 * Emblem combines:
 *  - A geometric cryptographic seal (octagonal/rounded shield inspired by Yoruba harmony)
 *  - The Eye of Witness (Ẹ̀rí) formed by dual precision arcs
 *  - A single 4-point Stellar star at the center (Kan = One + Stellar nod)
 *  - A single ledger-proof bar at the base ("Paid once")
 */
export function EriKanMark({
  size = 36,
  className,
}: {
  size?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const gradBg = `erikan-bg-${uid}`;
  const gradStroke = `erikan-stroke-${uid}`;
  const gradStar = `erikan-star-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradBg} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#084C56" />
          <stop offset="55%" stopColor="#0B6E78" />
          <stop offset="100%" stopColor="#0F9D9A" />
        </linearGradient>
        <linearGradient id={gradStroke} x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#99F6E4" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id={gradStar} x1="24" y1="14" x2="24" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#A7F3D0" />
        </linearGradient>
      </defs>

      {/* Outer cryptographic seal */}
      <rect x="2" y="2" width="44" height="44" rx="13" fill={`url(#${gradBg})`} />
      <rect
        x="3"
        y="3"
        width="42"
        height="42"
        rx="12"
        stroke={`url(#${gradStroke})`}
        strokeWidth="1.25"
      />

      {/* Subtle Yoruba geometric corner accents */}
      <path
        d="M11 10.5L14 10.5M34 10.5L37 10.5"
        stroke="#99F6E4"
        strokeOpacity="0.45"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Eye of Witness (Ẹ̀rí) */}
      <path
        d="M9.5 22.5C13.6 15.8 18.6 13 24 13C29.4 13 34.4 15.8 38.5 22.5C34.4 29.2 29.4 32 24 32C18.6 32 13.6 29.2 9.5 22.5Z"
        stroke="#E6FFFA"
        strokeWidth="2.1"
        strokeLinejoin="round"
        fill="#042B31"
        fillOpacity="0.32"
      />

      {/* Single 4-point Stellar witness star (Kan = One) */}
      <path
        d="M24 15.6L25.85 20.65L30.9 22.5L25.85 24.35L24 29.4L22.15 24.35L17.1 22.5L22.15 20.65L24 15.6Z"
        fill={`url(#${gradStar})`}
      />

      {/* Single ledger proof stroke at base ("Paid once") */}
      <path
        d="M15.5 36.5H32.5"
        stroke="#99F6E4"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="24" cy="36.5" r="2.1" fill="#FFFFFF" />
    </svg>
  );
}

export function EriKanLogo({
  showMeaning = false,
  markSize = 36,
}: {
  showMeaning?: boolean;
  markSize?: number;
}) {
  const reduce = useReducedMotion();

  return (
    <span className="inline-flex items-center gap-2.5">
      <motion.span
        whileHover={reduce ? undefined : { scale: 1.06, rotate: -2 }}
        transition={{ type: "spring", stiffness: 420, damping: 22 }}
        className="inline-flex shrink-0 drop-shadow-sm"
      >
        <EriKanMark size={markSize} />
      </motion.span>
      <span className="flex flex-col leading-none">
        <span className="font-serif text-2xl font-semibold tracking-tight text-foreground">
          Eri<span className="text-primary">Kan</span>
        </span>
        {showMeaning && (
          <span className="mt-1 text-[11px] font-medium tracking-wide text-muted-foreground">
            Ẹ̀rí kan · One proof
          </span>
        )}
      </span>
    </span>
  );
}
