// One accent per domain, so interleaved cards are easy to tell apart.
const DOMAIN_COLORS: Record<string, string> = {
  cs: "#5eb0ff",
  oop: "#c58cff",
  dsa: "#ffb547",
  os: "#4fd1a5",
  dbms: "#ff7aa8",
  net: "#3fd0e0",
  web: "#ff8f5e",
  eng: "#9bd35a",
  sd: "#f5d547",
  ai: "#8f86ff",
  apti: "#a0a0b8",
  interview: "#ff6b6b",
};

export const domainColor = (domain: string): string => DOMAIN_COLORS[domain] ?? "#8f86ff";
