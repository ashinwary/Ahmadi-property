const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, index) => from + index * step);

/** Shown until a photograph is approved. An invented house, drawn so it cannot pass for a real one. */
export function HeroDrawing() {
  const glazing = range(150, 400, 50).map((x) => `M${x} 190V270`).join("") + range(540, 740, 50).map((x) => `M${x} 306V400`).join("");
  const boards = range(414, 548, 9).map((x) => `M${x} 170V280`).join("");
  const stone = range(302, 388, 12).map((y) => `M200 ${y}H440`).join("");
  const water = [432, 448, 466, 486, 508]
    .map((y, index) => `M${-40 + index * 26} ${y}q60-9 120 0t120 0 120 0 120 0 120 0 120 0 120 0 120 0`).join("");
  return (
    <svg viewBox="0 0 900 530" className="block h-auto w-full" aria-hidden="true">
      <g fill="none" stroke="#b9c0c8" strokeWidth="1.4" strokeLinejoin="round">
        <path d="M100 158H580V170H100ZM120 170V280M560 170V280M108 280H572V290H108Z" />
        <path d="M560 278H790V290H572M200 290V400M760 290V400M440 290V400" />
        <path d="M478 158V112H512V158M472 112H518" />
        <path d={`M150 190H400V270H150ZM540 306H740V400${glazing}`} />
        <path d="M468 400V312H510V400M458 400H520V408H450V416H528" />
        <path d={boards + stone} strokeWidth="0.7" />
        <path d="M0 400H450M528 400H900" />
        <path d="M836 400V150M836 190l-34 46M836 190l34 46M836 236l-44 56M836 236l44 56M836 290l-50 62M836 290l50 62" />
        <path d="M52 400V262M52 320l-26-30M52 304l28-34M52 262c-40 0-58-34-40-62 4-38 62-46 78-12 34 10 24 74-38 74Z" />
        <path d={water} stroke="#6f7f90" strokeWidth="1" />
      </g>
    </svg>
  );
}
