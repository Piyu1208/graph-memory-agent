"use client";

import { KeyboardEvent, SubmitEvent, useEffect, useRef, useState } from "react";

type Line = { role: "user" | "assistant" | "system"; content: string };

export default function Home() {
  const [lines, setLines] = useState<Line[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const turnRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView();
  }, [lines]);

  async function send(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");

    if (text === "/clear") {
      setLines([]);
      turnRef.current = 0;
      return;
    }

    const history: Line[] = [...lines, { role: "user", content: text }];
    setLines([...history, { role: "assistant", content: "" }]);
    setBusy(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let reply = "";

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          turn: turnRef.current + 1,
          // "system" lines are UI notices, so they are not sent to the model.
          messages: history.filter((l) => l.role !== "system" && l.content).slice(-30),
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) throw new Error(await res.text());

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        reply += decoder.decode(value, { stream: true });
        setLines([...history, { role: "assistant", content: reply }]);
      }
      turnRef.current += 1;
    } catch (err) {
      const notice = controller.signal.aborted
        ? "^C"
        : `error: ${err instanceof Error ? err.message : "unknown"}`;
      setLines([
        ...history,
        ...(reply ? [{ role: "assistant", content: reply } as Line] : []),
        { role: "system", content: notice },
      ]);
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  function onKeyDown(e: KeyboardEvent) {
    // Ctrl+C stops a reply, unless text is selected (then it copies as usual).
    if (e.ctrlKey && e.key === "c" && !window.getSelection()?.toString()) {
      abortRef.current?.abort();
    }
  }

  return (
    <main
      className="term"
      onKeyDown={onKeyDown}
      onClick={() => {
        if (!window.getSelection()?.toString()) inputRef.current?.focus();
      }}
    >
      <style>{`
        body { margin: 0; background: #0c0c0c; }
        .term {
          box-sizing: border-box; height: 100dvh; overflow-y: auto; padding: 16px;
          background: #0c0c0c; color: #d4d4d4;
          font: 14px/1.6 ui-monospace, Menlo, Consolas, monospace;
        }
        .line { white-space: pre-wrap; overflow-wrap: anywhere; margin-bottom: 8px; }
        .user { color: #4ade80; }
        .system { color: #f87171; }
        .dim { color: #777; }
        .prompt { display: flex; gap: 8px; color: #4ade80; }
        .prompt input {
          flex: 1; min-width: 0; border: 0; outline: 0; padding: 0;
          background: transparent; color: inherit; font: inherit;
        }
      `}</style>

      <div className="line dim">Type a message and press Enter. /clear resets, Ctrl+C stops.</div>

      <div aria-live="polite">
        {lines.map((line, i) => (
          <div key={i} className={`line ${line.role}`}>
            {line.role === "user" && "$ "}
            {line.content || (busy ? "▋" : "")}
          </div>
        ))}
      </div>

      <form className="prompt" onSubmit={send}>
        <span>$</span>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label="Message"
          autoFocus
          autoComplete="off"
          spellCheck={false}
          maxLength={8000}
        />
      </form>
      <div ref={bottomRef} />
    </main>
  );
}