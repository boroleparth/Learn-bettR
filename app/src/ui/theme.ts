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
};

export const domainColor = (domain: string): string => DOMAIN_COLORS[domain] ?? "#0a84ff";
