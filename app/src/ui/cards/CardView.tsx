import { useEffect, useRef } from "react";
import type { Card, CompareCard, FlashCard, McqCard, StepsCard, TrueFalseCard } from "../../content/types";
import { Inline, Markdown } from "../markdown";

export interface CardUi {
  /** Steps: how many steps are shown (1..n) */
  step?: number;
  /** Flashcard / recall compare: answer revealed */
  revealed?: boolean;
  /** Flashcard: "Explain more" open */
  deeper?: boolean;
  /** MCQ option index or True/False value picked */
  choice?: number | boolean;
  result?: "right" | "wrong";
}

export interface CardViewProps {
  card: Card;
  ui: CardUi;
  setUi: (patch: Partial<CardUi>) => void;
  /** Called once when a recall card is answered. Omitted in practice mode. */
  onGrade?: (correct: boolean) => void;
  onRelearn?: (learnCardId: string) => void;
}

export function CardView(props: CardViewProps) {
  const { card } = props;
  switch (card.type) {
    case "explainer":
      return (
        <div className="card-body">
          <h2 className="card-title">
            <Inline text={card.title} />
          </h2>
          <Markdown text={card.body} />
        </div>
      );
    case "steps":
      return <Steps {...props} card={card} />;
    case "compare":
      return <Compare {...props} card={card} />;
    case "flashcard":
      return <Flash {...props} card={card} />;
    case "mcq":
      return <Mcq {...props} card={card} />;
    case "truefalse":
      return <TrueFalse {...props} card={card} />;
  }
}

function answer(props: CardViewProps, correct: boolean, choice?: number | boolean) {
  if (props.ui.result) return;
  props.setUi({ result: correct ? "right" : "wrong", choice });
  props.onGrade?.(correct);
}

function Steps({ card, ui, setUi }: CardViewProps & { card: StepsCard }) {
  const n = card.steps.length;
  const shown = Math.min(ui.step ?? 1, n);
  const current = card.steps[shown - 1];
  const done = shown >= n;
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (shown > 1) endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [shown]);
  return (
    <div className="card-body steps" onClick={() => !done && setUi({ step: shown + 1 })}>
      <h2 className="card-title">
        <Inline text={card.title} />
      </h2>
      {card.intro && <p className="steps-intro">{card.intro.trim()}</p>}
      <ol className="steps-list">
        {card.steps.slice(0, shown).map((s, i) => (
          <li key={i} className={i === shown - 1 ? "step current" : "step"}>
            <span className="step-num">{i + 1}</span>
            <span>
              <Inline text={s.text} />
            </span>
          </li>
        ))}
      </ol>
      {current?.state && (
        <div className="state-chip" key={shown}>
          <span className="state-label">state</span>
          <span>{current.state}</span>
        </div>
      )}
      {done && card.takeaway && <Markdown className="takeaway md" text={card.takeaway} />}
      <div ref={endRef} className="steps-controls" onClick={(e) => e.stopPropagation()}>
        <button className="chip" disabled={shown <= 1} onClick={() => setUi({ step: shown - 1 })}>
          ‹ Back
        </button>
        <span className="muted">
          Step {shown} of {n}
        </span>
        <button className="chip primary" disabled={done} onClick={() => setUi({ step: shown + 1 })}>
          {done ? "Done" : "Next step ›"}
        </button>
      </div>
    </div>
  );
}

function CompareTable({ card }: { card: CompareCard }) {
  return (
    <div className="table-wrap">
      <table className="compare">
        <thead>
          <tr>
            <th />
            {card.columns.map((c, i) => (
              <th key={i}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {card.rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (j === 0 ? <th key={j}>{cell}</th> : <td key={j}>{cell}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Compare(props: CardViewProps & { card: CompareCard }) {
  const { card, ui, setUi } = props;
  const recall = card.phase === "recall";
  const open = !recall || ui.revealed;
  return (
    <div className="card-body">
      <h2 className="card-title">
        <Inline text={card.front} />
      </h2>
      {open ? (
        <>
          <CompareTable card={card} />
          {card.takeaway && <Markdown className="takeaway md" text={card.takeaway} />}
          {recall && <SelfGrade {...props} />}
        </>
      ) : (
        <button className="reveal" onClick={() => setUi({ revealed: true })}>
          Think it through, then tap to reveal
        </button>
      )}
    </div>
  );
}

function Flash(props: CardViewProps & { card: FlashCard }) {
  const { card, ui, setUi } = props;
  return (
    <div className="card-body">
      <div className="eyebrow">Flashcard</div>
      <h2 className="card-title question">
        <Inline text={card.front} />
      </h2>
      {ui.revealed ? (
        <>
          <Markdown className="answer md" text={card.back} />
          {card.deeper &&
            (ui.deeper ? (
              <Markdown className="deeper md" text={card.deeper} />
            ) : (
              <button className="link" onClick={() => setUi({ deeper: true })}>
                Explain more
              </button>
            ))}
          <SelfGrade {...props} />
        </>
      ) : (
        <button className="reveal" onClick={() => setUi({ revealed: true })}>
          Tap to show the answer
        </button>
      )}
    </div>
  );
}

function SelfGrade(props: CardViewProps) {
  const { ui } = props;
  if (ui.result) return <Result {...props} />;
  return (
    <div className="grade-row">
      <button className="grade wrong" onClick={() => answer(props, false)}>
        Didn't know
      </button>
      <button className="grade right" onClick={() => answer(props, true)}>
        Knew it
      </button>
    </div>
  );
}

function Mcq(props: CardViewProps & { card: McqCard }) {
  const { card, ui } = props;
  const answered = ui.result !== undefined;
  return (
    <div className="card-body">
      <div className="eyebrow">Choose one</div>
      <h2 className="card-title question">
        <Inline text={card.question} />
      </h2>
      <div className="options">
        {card.options.map((opt, i) => {
          let cls = "option";
          if (answered && i === card.answer) cls += " right";
          else if (answered && i === ui.choice) cls += " wrong";
          return (
            <button key={i} className={cls} disabled={answered} onClick={() => answer(props, i === card.answer, i)}>
              <span className="option-key">{"ABCDEF"[i]}</span>
              <span>
                <Inline text={opt} />
              </span>
            </button>
          );
        })}
      </div>
      {answered && <Explain {...props} text={card.explain} />}
    </div>
  );
}

function TrueFalse(props: CardViewProps & { card: TrueFalseCard }) {
  const { card, ui } = props;
  const answered = ui.result !== undefined;
  const cls = (v: boolean) =>
    "option tf" + (answered && v === card.answer ? " right" : answered && v === ui.choice ? " wrong" : "");
  return (
    <div className="card-body">
      <div className="eyebrow">True or false?</div>
      <h2 className="card-title question">
        <Inline text={card.statement} />
      </h2>
      <div className="tf-row">
        <button className={cls(true)} disabled={answered} onClick={() => answer(props, card.answer === true, true)}>
          True
        </button>
        <button className={cls(false)} disabled={answered} onClick={() => answer(props, card.answer === false, false)}>
          False
        </button>
      </div>
      {answered && <Explain {...props} text={card.explain} />}
    </div>
  );
}

function Explain(props: CardViewProps & { text?: string }) {
  return (
    <>
      {props.text && <Markdown className="explain md" text={props.text} />}
      <Result {...props} />
    </>
  );
}

function Result({ card, ui, onRelearn }: CardViewProps) {
  if (!ui.result) return null;
  const right = ui.result === "right";
  return (
    <div className={`result ${ui.result}`}>
      <span>{right ? "Right. You'll see it again later." : "Not quite. You'll see it again soon."}</span>
      {!right && card.teach && onRelearn && (
        <button className="chip primary" onClick={() => onRelearn(card.teach!)}>
          Re-learn this
        </button>
      )}
    </div>
  );
}
