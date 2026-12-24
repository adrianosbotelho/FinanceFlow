// Leitor de Markdown enxuto para os relatórios: títulos, parágrafos, listas, tabelas, citações e ênfases.
// Devolve uma estrutura (nunca HTML), então o texto é sempre exibido com escape pelo React.

export type InlineNode =
  | { type: "text" | "strong" | "em" | "code"; text: string }
  | { type: "link"; text: string; href: string };

export type BlockNode =
  | { type: "heading"; level: number; content: InlineNode[] }
  | { type: "paragraph" | "quote"; content: InlineNode[] }
  | { type: "list"; ordered: boolean; items: InlineNode[][] }
  | { type: "table"; align: Array<"left" | "right" | "center">; header: InlineNode[][]; rows: InlineNode[][][] }
  | { type: "rule" };

const INLINE = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*([^*\s](?:[^*]*[^*\s])?)\*/g;

export function parseInline(source: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let last = 0;
  for (const match of source.matchAll(INLINE)) {
    const index = match.index ?? 0;
    if (index > last) nodes.push({ type: "text", text: source.slice(last, index) });
    if (match[1] !== undefined) nodes.push({ type: "strong", text: match[1] });
    else if (match[2] !== undefined) nodes.push({ type: "code", text: match[2] });
    else if (match[3] !== undefined) nodes.push({ type: "link", text: match[3], href: match[4] });
    else nodes.push({ type: "em", text: match[5] });
    last = index + match[0].length;
  }
  if (last < source.length) nodes.push({ type: "text", text: source.slice(last) });
  return nodes;
}

function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/(?<!\\)\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, "|"));
}

const HEADING = /^(#{1,6})\s+(.*)$/;
const LIST_ITEM = /^\s*(?:[-*+]|(\d+)[.)])\s+(.*)$/;
const RULE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const TABLE_DIVIDER = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

function startsTable(lines: string[], i: number): boolean {
  return lines[i].includes("|") && i + 1 < lines.length && lines[i + 1].includes("|") && TABLE_DIVIDER.test(lines[i + 1]);
}

export function parseMarkdown(source: string): BlockNode[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: BlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ type: "heading", level: heading[1].length, content: parseInline(heading[2].trim()) });
      i += 1;
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ type: "rule" });
      i += 1;
      continue;
    }

    if (startsTable(lines, i)) {
      const header = splitRow(line);
      const align = splitRow(lines[i + 1]).map((cell) =>
        cell.endsWith(":") ? (cell.startsWith(":") ? ("center" as const) : ("right" as const)) : ("left" as const),
      );
      const rows: InlineNode[][][] = [];
      i += 2;
      while (i < lines.length && lines[i].includes("|")) {
        const cells = splitRow(lines[i]);
        rows.push(header.map((_, column) => parseInline(cells[column] ?? "")));
        i += 1;
      }
      blocks.push({ type: "table", align: header.map((_, c) => align[c] ?? "left"), header: header.map(parseInline), rows });
      continue;
    }

    const item = LIST_ITEM.exec(line);
    if (item) {
      const ordered = item[1] !== undefined;
      const items: string[] = [];
      while (i < lines.length && lines[i].trim()) {
        const next = LIST_ITEM.exec(lines[i]);
        if (next && (next[1] !== undefined) === ordered) items.push(next[2]);
        else if (!next && /^\s+/.test(lines[i])) items[items.length - 1] += ` ${lines[i].trim()}`;
        else break;
        i += 1;
      }
      blocks.push({ type: "list", ordered, items: items.map(parseInline) });
      continue;
    }

    const quote = line.startsWith(">");
    const parts: string[] = [];
    while (i < lines.length && lines[i].trim() && lines[i].startsWith(">") === quote) {
      if (parts.length > 0 && (HEADING.test(lines[i]) || LIST_ITEM.test(lines[i]) || RULE.test(lines[i]) || startsTable(lines, i))) break;
      parts.push(quote ? lines[i].replace(/^>\s?/, "") : lines[i].trim());
      i += 1;
    }
    blocks.push({ type: quote ? "quote" : "paragraph", content: parseInline(parts.join(" ")) });
  }
  return blocks;
}
