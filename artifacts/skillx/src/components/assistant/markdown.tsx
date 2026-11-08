import type { ReactNode } from "react";

/**
 * Renders the small slice of Markdown the model writes (paragraphs, headings,
 * bullet and numbered lists, **bold**, *italic*, `code`) as React elements.
 * No HTML from the model is ever injected into the page.
 */
type Block = { type: "p"; text: string } | { type: "h"; text: string } | { type: "ul" | "ol"; items: string[] };

export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let canContinue = false;
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line) { canContinue = false; continue; }
    const last = canContinue ? blocks[blocks.length - 1] : undefined;
    const heading = /^#{1,6}\s+(.+)$/.exec(line);
    const bullet = /^[-*•‣]\s+(.+)$/.exec(line);
    const numbered = /^\d{1,3}[.)]\s+(.+)$/.exec(line);
    if (heading) {
      blocks.push({ type: "h", text: heading[1] });
      canContinue = false;
    } else if (bullet || numbered) {
      const type = bullet ? "ul" : "ol";
      const item = (bullet ?? numbered)![1];
      if (last && last.type === type) last.items.push(item);
      else blocks.push({ type, items: [item] });
      canContinue = true;
    } else {
      if (last && last.type === "p") last.text += ` ${line}`;
      else blocks.push({ type: "p", text: line });
      canContinue = true;
    }
  }
  return blocks;
}

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const pattern = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\s][^*\n]*\*)/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const token = match[0];
    if (match.index > last) out.push(text.slice(last, match.index));
    if (token.startsWith("**")) out.push(<strong key={match.index} className="font-extrabold text-ink">{token.slice(2, -2)}</strong>);
    else if (token.startsWith("`")) out.push(<code key={match.index} className="rounded bg-dune/70 px-1 text-[0.92em]">{token.slice(1, -1)}</code>);
    else out.push(<em key={match.index}>{token.slice(1, -1)}</em>);
    last = match.index + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text }: { text: string }) {
  return (
    <>
      {parseBlocks(text).map((block, i) => {
        if (block.type === "h") return <p key={i} className="font-display font-extrabold text-ink">{inline(block.text)}</p>;
        if (block.type === "p") return <p key={i}>{inline(block.text)}</p>;
        const List = block.type;
        return (
          <List key={i} className={`${List === "ul" ? "list-disc" : "list-decimal"} space-y-1 ps-5 marker:text-terra`}>
            {block.items.map((item, j) => <li key={j}>{inline(item)}</li>)}
          </List>
        );
      })}
    </>
  );
}
