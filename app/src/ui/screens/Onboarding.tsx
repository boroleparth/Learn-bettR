import { useState } from "react";
import { setSetting } from "../../db/settings";

export const isStandalone = (): boolean =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const isIOS = (): boolean =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function InstallHelp() {
  if (isIOS()) {
    return (
      <ol className="install">
        <li>
          Open this page in <strong>Safari</strong>.
        </li>
        <li>
          Tap the <strong>Share</strong> button (the square with an arrow).
        </li>
        <li>
          Choose <strong>Add to Home Screen</strong>, then open Learn-bettR from your Home Screen.
        </li>
      </ol>
    );
  }
  return (
    <p className="muted small">
      In Chrome, open the ⋮ menu and choose <strong>Install app</strong> (or <strong>Add to Home screen</strong>).
    </p>
  );
}

export function Onboarding() {
  const [step, setStep] = useState(0);
  const [perDay, setPerDay] = useState(15);
  const finish = async () => {
    await setSetting("newPerDay", perDay);
    await setSetting("onboarded", true);
  };
  const showInstall = !isStandalone();
  return (
    <div className="overlay onboarding">
      {step === 0 && (
        <div className="onb">
          <div className="onb-spines" aria-hidden>
            {["#0a84ff", "#ff9f0a", "#ff375f", "#5e5ce6", "#30d158"].map((c) => (
              <span key={c} style={{ background: c }} />
            ))}
          </div>
          <h1>Learn-bettR</h1>
          <p>Swap mindless scrolling for a feed that teaches computer science for your next job.</p>
          <ul className="onb-points">
            <li>
              <strong>Swipe up</strong> for the next card, <strong>down</strong> to go back.
            </li>
            <li>
              New concepts come as short <strong>lessons</strong>; questions come back later as <strong>reviews</strong>, just
              before you'd forget them.
            </li>
            <li>
              Tap the <strong>title</strong> on any card to see its whole lesson.
            </li>
          </ul>
          <button className="cta" onClick={() => setStep(showInstall ? 1 : 2)}>
            Next
          </button>
        </div>
      )}
      {step === 1 && (
        <div className="onb">
          <h1>Install it</h1>
          <p>Installed, it opens full-screen, works offline and keeps your progress safer.</p>
          <InstallHelp />
          <button className="cta" onClick={() => setStep(2)}>
            Next
          </button>
        </div>
      )}
      {step === 2 && (
        <div className="onb">
          <h1>How many new concepts a day?</h1>
          <p>Each lesson takes 2 to 3 minutes. Reviews come on top and always come first.</p>
          <div className="chips big">
            {[5, 10, 15, 20, 30].map((n) => (
              <button key={n} className={perDay === n ? "chip primary" : "chip"} onClick={() => setPerDay(n)}>
                {n}
              </button>
            ))}
          </div>
          <p className="muted small">You can change this any time under More.</p>
          <button className="cta" onClick={() => void finish()}>
            Start learning
          </button>
        </div>
      )}
    </div>
  );
}
