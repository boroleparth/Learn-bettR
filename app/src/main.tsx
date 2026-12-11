import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { startSync } from "./sync/sync";
import "./styles/global.css";
import "./styles/themes.css";
import { applyPreviewTheme } from "./ui/theme";

applyPreviewTheme();

startSync();

// iPhone home-screen apps can report a viewport shorter than the screen (by the status bar's height),
// which leaves a black gap under the tab bar. When installed, size the app to the screen itself.
function fitStandalone() {
  const standalone = (navigator as { standalone?: boolean }).standalone || matchMedia("(display-mode: standalone)").matches;
  if (!standalone) return;
  const portrait = innerHeight >= innerWidth;
  const full = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  document.documentElement.style.setProperty("--app-h", `${Math.max(full, innerHeight)}px`);
}
fitStandalone();
addEventListener("resize", fitStandalone);
addEventListener("orientationchange", () => setTimeout(fitStandalone, 300));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
