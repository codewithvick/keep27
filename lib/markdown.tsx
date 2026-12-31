"use client";

import React from "react";

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key++} className="font-medium text-neutral-900">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={key++} className="italic text-neutral-700">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key++}
          className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[12px] text-neutral-800"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function MarkdownLite({ content }: { content: string }) {
  if (!content.trim()) return null;

  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];
  let blockKey = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${blockKey++}`} className="my-2 space-y-1.5 pl-4">
        {listItems.map((item, idx) => (
          <li
            key={idx}
            className="relative text-[14px] leading-relaxed text-neutral-700 before:absolute before:-left-3.5 before:top-[0.62em] before:h-1 before:w-1 before:rounded-full before:bg-neutral-400"
          >
            {renderInline(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    if (line.startsWith("- ") || line.startsWith("* ")) {
      listItems.push(line.slice(2).trim());
      continue;
    }

    flushList();

    if (line.startsWith("> ")) {
      blocks.push(
        <blockquote
          key={`bq-${blockKey++}`}
          className="my-2.5 border-l-2 border-neutral-300 pl-3 text-[13.5px] italic leading-relaxed text-neutral-600"
        >
          {renderInline(line.slice(2).trim())}
        </blockquote>
      );
      continue;
    }

    if (line.startsWith("### ") || line.startsWith("## ") || line.startsWith("# ")) {
      const headingText = line.replace(/^#{1,3}\s+/, "");
      blocks.push(
        <h4
          key={`h-${blockKey++}`}
          className="mt-3 mb-1 text-[13px] font-semibold tracking-[-0.01em] text-neutral-900"
        >
          {renderInline(headingText)}
        </h4>
      );
      continue;
    }

    blocks.push(
      <p key={`p-${blockKey++}`} className="my-1.5 text-[14px] leading-relaxed text-neutral-700">
        {renderInline(line)}
      </p>
    );
  }

  flushList();

  return <div className="space-y-0.5">{blocks}</div>;
}
