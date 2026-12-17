"use client";

/** The event a page sends to open Ahmadi AI with a question already typed in. Nothing is sent until the visitor presses Send. */
export const askEvent = "ahmadi-ai:ask";
export type AskDetail = { question: string; opener: HTMLElement };

export function AskButton({ question }: { question: string }) {
  return (
    <button type="button" className="w-full py-5 text-left font-serif text-h3 text-navy hover:text-bronze"
      onClick={(event) => window.dispatchEvent(new CustomEvent<AskDetail>(askEvent, { detail: { question, opener: event.currentTarget } }))}>
      {question}
    </button>
  );
}
