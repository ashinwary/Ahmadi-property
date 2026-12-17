"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

export type Slide = { alt: string; caption: string; node: ReactNode };

/** Pictures of one home. Keyboard, swipe, a counter, and a larger view that returns focus when closed. */
export function Gallery({ slides, badge, title }: { slides: Slide[]; badge?: ReactNode; title: string }) {
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const start = useRef<number | null>(null);
  const many = slides.length > 1;
  const go = (step: number) => setIndex((current) => (current + step + slides.length) % slides.length);
  const slide = slides[index]!;
  const counter = `${index + 1} of ${slides.length}`;

  const keys = (event: KeyboardEvent) => {
    if (!many) return;
    if (event.key === "ArrowRight") { event.preventDefault(); go(1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); go(-1); }
  };
  const swipe = {
    onPointerDown: (event: PointerEvent) => { if (event.pointerType !== "mouse") start.current = event.clientX; },
    onPointerUp: (event: PointerEvent) => {
      if (start.current === null) return;
      const moved = event.clientX - start.current;
      start.current = null;
      if (many && Math.abs(moved) > 40) go(moved < 0 ? 1 : -1);
    },
  };

  const picture = (large: boolean) => (
    <div role="img" aria-label={slide.alt} {...swipe} className={`relative touch-pan-y overflow-hidden ${large ? "aspect-4/3 max-h-[78svh] w-full" : "aspect-4/3"}`}>
      {slide.node}
      {badge}
    </div>
  );
  const arrows = (onNavy: boolean) => many ? (
    <div className="flex gap-3">
      {([[-1, "Previous picture", "M10 3 5 8l5 5"], [1, "Next picture", "m6 3 5 5-5 5"]] as const).map(([step, label, d]) => (
        <button key={label} type="button" aria-label={label} onClick={() => go(step)}
          className={`grid size-11 place-items-center rounded-control border ${onNavy ? "border-ivory text-ivory hover:bg-ivory hover:text-navy" : "border-navy text-navy hover:bg-navy hover:text-ivory"}`}>
          <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
        </button>
      ))}
    </div>
  ) : null;

  return (
    <section aria-label={`Pictures of ${title}`} onKeyDown={keys}>
      {picture(false)}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p aria-live="polite"><span className="font-medium tabular-nums text-navy">{counter}</span><span className="text-slate">: {slide.caption}</span></p>
        <div className="flex flex-wrap gap-3">
          {arrows(false)}
          <button ref={opener} type="button" onClick={() => dialog.current?.showModal()}
            className="min-h-11 rounded-control border border-navy px-4 font-medium text-navy hover:bg-navy hover:text-ivory">View larger</button>
        </div>
      </div>
      {many && (
        <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-3" aria-label="All pictures">
          {slides.map(({ alt, node }, number) => (
            <li key={number}>
              <button type="button" aria-label={`Show picture ${number + 1}: ${alt}`} aria-current={number === index ? "true" : undefined} onClick={() => setIndex(number)}
                className="relative block aspect-4/3 w-full overflow-hidden [&_.stock-tag]:hidden border-2 border-transparent opacity-70 hover:opacity-100 aria-[current=true]:border-navy aria-[current=true]:opacity-100">
                {node}
              </button>
            </li>
          ))}
        </ul>
      )}
      {/* Inside the section, so its arrow keys are handled once, by the section. */}
      <dialog ref={dialog} aria-label={`Pictures of ${title}, larger`} onClose={() => opener.current?.focus()}
        className="m-0 h-full max-h-none w-full max-w-none bg-navy p-0 text-ivory backdrop:bg-navy">
        <div className="mx-auto flex min-h-full max-w-[min(100%,72rem)] flex-col justify-center gap-4 p-4 sm:p-8">
          <div className="flex items-center justify-between gap-4">
            <p className="tabular-nums" aria-live="polite">{counter}<span className="text-mist">: {slide.caption}</span></p>
            <button type="button" autoFocus onClick={() => dialog.current?.close()}
              className="min-h-11 rounded-control border border-ivory px-4 font-medium hover:bg-ivory hover:text-navy">Close</button>
          </div>
          {picture(true)}
          <div className="flex justify-center">{arrows(true)}</div>
        </div>
      </dialog>
    </section>
  );
}
