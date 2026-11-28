"use client";

import React from "react";

function renderInlineFormatting(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[11px] text-slate-900"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      return (
        <em key={idx} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

export function FormattedMarkdown({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);

  return (
    <div className="space-y-1.5 text-xs leading-relaxed text-slate-800">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={`sp-${idx}`} className="h-1" />;
        }

        if (/^-{3,}$/.test(line)) {
          return <hr key={`hr-${idx}`} className="my-2 border-slate-200" />;
        }

        if (line.startsWith("### ") || line.startsWith("## ")) {
          const headingText = line.replace(/^#{2,3}\s+/, "");
          return (
            <h3
              key={`h-${idx}`}
              className="pt-1 text-xs font-semibold text-slate-900"
            >
              {renderInlineFormatting(headingText)}
            </h3>
          );
        }

        if (/^[-*•]\s+/.test(line)) {
          const bulletText = line.replace(/^[-*•]\s+/, "");
          return (
            <div key={`ul-${idx}`} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-400 shrink-0" />
              <span>{renderInlineFormatting(bulletText)}</span>
            </div>
          );
        }

        const numberedMatch = line.match(/^(\d+)\.\s+(.+)$/);
        const itemNum = numberedMatch?.[1];
        const itemText = numberedMatch?.[2];
        if (itemNum && itemText) {
          return (
            <div key={`ol-${idx}`} className="flex items-start gap-2 pl-1">
              <span className="font-mono text-[11px] font-semibold text-slate-500 shrink-0">
                {itemNum}.
              </span>
              <span>{renderInlineFormatting(itemText)}</span>
            </div>
          );
        }

        return <p key={`p-${idx}`}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
}
