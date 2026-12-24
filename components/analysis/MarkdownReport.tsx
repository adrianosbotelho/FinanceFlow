import { InlineNode, parseMarkdown } from "../../lib/simple-markdown";

const ALIGN = { left: "text-left", right: "text-right", center: "text-center" } as const;

function Inline({ nodes }: { nodes: InlineNode[] }) {
  return (
    <>
      {nodes.map((node, i) => {
        if (node.type === "strong") return <strong key={i} className="font-semibold text-slate-50">{node.text}</strong>;
        if (node.type === "em") return <em key={i}>{node.text}</em>;
        if (node.type === "code") return <code key={i} className="rounded bg-slate-800 px-1 text-xs">{node.text}</code>;
        if (node.type === "link") {
          return (
            <a key={i} href={node.href} target="_blank" rel="noreferrer" className="text-accent underline">
              {node.text}
            </a>
          );
        }
        return <span key={i}>{node.text}</span>;
      })}
    </>
  );
}

export function MarkdownReport({ markdown }: { markdown: string }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-300">
      {parseMarkdown(markdown).map((block, i) => {
        if (block.type === "heading") {
          return block.level <= 1 ? (
            <h3 key={i} className="text-lg font-bold text-slate-50"><Inline nodes={block.content} /></h3>
          ) : (
            <h4 key={i} className="pt-3 text-base font-semibold text-slate-100"><Inline nodes={block.content} /></h4>
          );
        }
        if (block.type === "rule") return <hr key={i} className="border-slate-800" />;
        if (block.type === "quote") {
          return (
            <blockquote key={i} className="border-l-2 border-accent/60 pl-3 text-slate-400">
              <Inline nodes={block.content} />
            </blockquote>
          );
        }
        if (block.type === "list") {
          const items = block.items.map((item, j) => <li key={j}><Inline nodes={item} /></li>);
          return block.ordered ? (
            <ol key={i} className="list-decimal space-y-1 pl-5">{items}</ol>
          ) : (
            <ul key={i} className="list-disc space-y-1 pl-5">{items}</ul>
          );
        }
        if (block.type === "table") {
          return (
            <div key={i} className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700 text-xs text-slate-400">
                    {block.header.map((cell, c) => (
                      <th key={c} className={`px-2 py-2 font-semibold ${ALIGN[block.align[c]]}`}><Inline nodes={cell} /></th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, r) => (
                    <tr key={r} className="border-b border-slate-800/70">
                      {row.map((cell, c) => (
                        <td key={c} className={`px-2 py-2 ${ALIGN[block.align[c]]}`}><Inline nodes={cell} /></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return <p key={i}><Inline nodes={block.content} /></p>;
      })}
    </div>
  );
}
