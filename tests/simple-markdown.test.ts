import { describe, expect, it } from "vitest";
import { parseInline, parseMarkdown } from "../lib/simple-markdown";

describe("parseInline", () => {
  it("separa ênfases, código e links http", () => {
    expect(parseInline("a **b** *c* `d` [e](https://exemplo.com)")).toEqual([
      { type: "text", text: "a " },
      { type: "strong", text: "b" },
      { type: "text", text: " " },
      { type: "em", text: "c" },
      { type: "text", text: " " },
      { type: "code", text: "d" },
      { type: "text", text: " " },
      { type: "link", text: "e", href: "https://exemplo.com" },
    ]);
  });

  it("não cria link com outros esquemas nem altera asteriscos soltos", () => {
    expect(parseInline("[x](javascript:alert(1))")).toEqual([{ type: "text", text: "[x](javascript:alert(1))" }]);
    expect(parseInline("2 * 3 * 4")).toEqual([{ type: "text", text: "2 * 3 * 4" }]);
  });
});

describe("parseMarkdown", () => {
  it("lê títulos, parágrafos, listas e separadores", () => {
    const blocks = parseMarkdown("# Título\nlinha 1\nlinha 2\n- a\n- b\n  continua\n\n1. um\n2. dois\n\n---\n> nota");
    expect(blocks.map((b) => b.type)).toEqual(["heading", "paragraph", "list", "list", "rule", "quote"]);
    expect(blocks[1]).toMatchObject({ content: [{ text: "linha 1 linha 2" }] });
    expect(blocks[2]).toMatchObject({ ordered: false, items: [[{ text: "a" }], [{ text: "b continua" }]] });
    expect(blocks[3]).toMatchObject({ ordered: true, items: [[{ text: "um" }], [{ text: "dois" }]] });
  });

  it("lê tabelas com alinhamento e completa células ausentes", () => {
    const [table] = parseMarkdown("| Mês | Renda |\n|---|---:|\n| Maio | R$ 1.000,00 |\n| Abril |\n\nfim");
    expect(table).toMatchObject({ type: "table", align: ["left", "right"] });
    if (table.type !== "table") throw new Error("esperava tabela");
    expect(table.rows).toEqual([
      [[{ type: "text", text: "Maio" }], [{ type: "text", text: "R$ 1.000,00" }]],
      [[{ type: "text", text: "Abril" }], []],
    ]);
  });

  it("termina com texto fora do padrão", () => {
    expect(parseMarkdown("texto | solto\n#semespaço\n|")).toHaveLength(1);
  });
});
