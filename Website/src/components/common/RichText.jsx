import { cn } from "@/utils/format";

// Renders admin-written plain text: "## Heading", "- bullet" and paragraphs.
// Output is React text nodes only, never raw HTML.
export function parseBlocks(text = "") {
  const blocks = [];
  let open = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = line.match(/^#{1,6}\s+(.+)/);
    const bullet = line.match(/^[-*•]\s+(.+)/);
    if (!line) open = null;
    else if (heading) {
      blocks.push({ type: "h", text: heading[1] });
      open = null;
    } else if (bullet) {
      if (open?.type !== "ul") blocks.push((open = { type: "ul", items: [] }));
      open.items.push(bullet[1]);
    } else if (open?.type === "p") open.text += `\n${line}`;
    else blocks.push((open = { type: "p", text: line }));
  }
  return blocks;
}

export default function RichText({ text, className }) {
  return (
    <div className={cn("prose-policy", className)}>
      {parseBlocks(text).map((b, i) =>
        b.type === "h" ? <h2 key={i} className={i ? "mt-8" : ""}>{b.text}</h2>
        : b.type === "ul" ? <ul key={i} className="mt-3">{b.items.map((item, j) => <li key={j}>{item}</li>)}</ul>
        : <p key={i} className={cn("whitespace-pre-line", i && "mt-3")}>{b.text}</p>,
      )}
    </div>
  );
}
