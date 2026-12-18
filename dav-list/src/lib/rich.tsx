import type { ReactNode } from "react";
import { safeColor } from "@/lib/perms";

const TOKEN = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\{(#[0-9a-fA-F]{6})\|([^{}]*)\}/g;

function render(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(TOKEN)) {
    const start = match.index ?? 0;
    if (start > last) out.push(text.slice(last, start));
    if (match[2]) {
      out.push(
        <a key={index++} href={match[2]} target="_blank" rel="noopener noreferrer" className="rich-link">
          {render(match[1])}
        </a>,
      );
    } else {
      out.push(
        <span key={index++} style={{ color: safeColor(match[3]) }}>
          {render(match[4])}
        </span>,
      );
    }
    last = start + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Rich({ text }: { text: string }) {
  return <>{render(text)}</>;
}
