// Small line icons, drawn on a 24px grid with currentColor, so they follow the text colour.
const base = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const FeedIcon = () => (
  <svg {...base} aria-hidden>
    <rect x="5" y="3" width="14" height="18" rx="2.5" />
    <path d="M9 8h6M9 12h6M9 16h3" />
  </svg>
);
export const MapIcon = () => (
  <svg {...base} aria-hidden>
    <circle cx="6" cy="6" r="2.2" />
    <circle cx="18" cy="8" r="2.2" />
    <circle cx="9" cy="18" r="2.2" />
    <path d="M8 7l8 1M7 8l1.6 8M17 10l-6.5 6.6" />
  </svg>
);
export const MoreIcon = () => (
  <svg {...base} aria-hidden>
    <path d="M4 7h16M4 12h16M4 17h10" />
  </svg>
);
export const StarIcon = ({ filled }: { filled?: boolean }) => (
  <svg {...base} fill={filled ? "currentColor" : "none"} aria-hidden>
    <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
  </svg>
);
export const FlagIcon = () => (
  <svg {...base} aria-hidden>
    <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
  </svg>
);
export const ExpandIcon = () => (
  <svg {...base} aria-hidden>
    <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
  </svg>
);
