// A tiny Markdown subset for card text: paragraphs, **bold**, *italic*, `code`, and
// "-" / "1." lists with nesting by indentation. Text is never parsed as HTML.
import { Fragment, type ReactNode } from "react";

export type Block =
  | { type: "p"; text: string }
  | { type: "list"; ordered: boolean; start: number; items: ListItem[] };
export interface ListItem {
  text: string;
  children: Block[];
}

const MARKER = /^(\s*)(-|\*|\d+\.)\s+(.*)$/;

export function parseBlocks(src: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  // open lists, outermost first
  let stack: { indent: number; list: Extract<Block, { type: "list" }> }[] = [];

  const flushPara = () => {
    if (para.length) blocks.push({ type: "p", text: para.join(" ") });
    para = [];
  };

  for (const raw of src.replace(/\r/g, "").split("\n")) {
    if (raw.trim() === "") {
      flushPara();
      continue;
    }
    const indent = raw.length - raw.trimStart().length;
    const m = MARKER.exec(raw);
    if (m) {
      flushPara();
      const ordered = m[2] !== "-" && m[2] !== "*";
      const item: ListItem = { text: m[3], children: [] };
      while (stack.length && stack[stack.length - 1].indent > indent) stack.pop();
      const top = stack[stack.length - 1];
      if (top && top.indent === indent && top.list.ordered === ordered) {
        top.list.items.push(item);
      } else {
        const list: Extract<Block, { type: "list" }> = {
          type: "list",
          ordered,
          start: ordered ? parseInt(m[2], 10) : 1,
          items: [item],
        };
        if (top && top.indent < indent) {
          top.list.items[top.list.items.length - 1].children.push(list);
        } else {
          if (top && top.indent === indent) stack.pop();
          if (stack.length === 0) blocks.push(list);
          else stack[stack.length - 1].list.items[stack[stack.length - 1].list.items.length - 1].children.push(list);
        }
        stack.push({ indent, list });
      }
      continue;
    }
    if (indent > 0 && stack.length) {
      // continuation of the deepest list item that this line is indented under
      let target = stack[stack.length - 1];
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].indent < indent) {
          target = stack[i];
          break;
        }
      }
      const items = target.list.items;
      const lastItem = items[items.length - 1];
      const nested = lastItem.children;
      if (nested.length && nested[nested.length - 1].type === "p") {
        (nested[nested.length - 1] as { text: string }).text += " " + raw.trim();
      } else if (nested.length) {
        nested.push({ type: "p", text: raw.trim() });
      } else {
        lastItem.text += " " + raw.trim();
      }
      continue;
    }
    stack = [];
    para.push(raw.trim());
  }
  flushPara();
  return blocks;
}

export function Inline({ text }: { text: string }): ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith("**") && p.endsWith("**") && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>;
        if (p.startsWith("`") && p.endsWith("`") && p.length > 2) return <code key={i}>{p.slice(1, -1)}</code>;
        if (p.startsWith("*") && p.endsWith("*") && p.length > 2) return <em key={i}>{p.slice(1, -1)}</em>;
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </>
  );
}

function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) =>
        b.type === "p" ? (
          <p key={i}>
            <Inline text={b.text} />
          </p>
        ) : b.ordered ? (
          <ol key={i} start={b.start}>
            <Items items={b.items} />
          </ol>
        ) : (
          <ul key={i}>
            <Items items={b.items} />
          </ul>
        ),
      )}
    </>
  );
}

function Items({ items }: { items: ListItem[] }) {
  return (
    <>
      {items.map((it, i) => (
        <li key={i}>
          <Inline text={it.text} />
          {it.children.length > 0 && <Blocks blocks={it.children} />}
        </li>
      ))}
    </>
  );
}

export function Markdown({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className ?? "md"}>
      <Blocks blocks={parseBlocks(text)} />
    </div>
  );
}
