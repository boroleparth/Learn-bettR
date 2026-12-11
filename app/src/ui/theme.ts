// One iOS system colour (dark appearance) per domain, so interleaved cards are easy to tell apart.
const DOMAIN_COLORS: Record<string, string> = {
  cs: "#0a84ff", // blue
  oop: "#bf5af2", // purple
  dsa: "#ff9f0a", // orange
  os: "#66d4cf", // mint
  dbms: "#ff375f", // pink
  net: "#64d2ff", // cyan
  web: "#ff453a", // red
  eng: "#30d158", // green
  sd: "#ffd60a", // yellow
  ai: "#5e5ce6", // indigo
  apti: "#8e8e93", // gray
  interview: "#ac8e68", // brown
  "eng.git": "#f05133", // Git's own orange-red (its own subject on the Map)
};

// iOS light-appearance colours, for the light theme (the dark ones are too pale on white).
const DOMAIN_COLORS_LIGHT: Record<string, string> = {
  cs: "#007aff",
  oop: "#af52de",
  dsa: "#e67e00",
  os: "#00a59b",
  dbms: "#e8264f",
  net: "#0099cc",
  web: "#e0392f",
  eng: "#28a745",
  sd: "#b38f00",
  ai: "#5856d6",
  apti: "#6e6e73",
  interview: "#8a6d4a",
  "eng.git": "#d9412a",
};

export type ThemeId = "a" | "b" | "c";
const THEMES: ThemeId[] = ["a", "b", "c"];

export function currentTheme(): ThemeId | null {
  const t = document.documentElement.dataset.theme;
  return THEMES.includes(t as ThemeId) ? (t as ThemeId) : null;
}

/** The chosen look is B Glow (owner, 2026-12-11). ?theme=a|c|off previews another look on this device; ?theme=b resets. */
export const DEFAULT_THEME: ThemeId = "b";

export function applyPreviewTheme(): void {
  const asked = new URLSearchParams(location.search).get("theme");
  if (asked === "b") localStorage.removeItem("lb-theme");
  else if (asked === "off" || THEMES.includes(asked as ThemeId)) localStorage.setItem("lb-theme", asked!);
  const stored = localStorage.getItem("lb-theme");
  if (stored === "off") return; // the old pure-black look
  const t = THEMES.includes(stored as ThemeId) ? (stored as ThemeId) : DEFAULT_THEME;
  document.documentElement.dataset.theme = t;
  const light = t === "c";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#f2f2f7" : t === "a" ? "#17171a" : "#0e1016");
  document.querySelector('meta[name="color-scheme"]')?.setAttribute("content", light ? "light" : "dark");
}

export const domainColor = (domain: string): string =>
  (currentTheme() === "c" ? DOMAIN_COLORS_LIGHT : DOMAIN_COLORS)[domain] ?? "#0a84ff";
