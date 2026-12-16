import { FloorPlan } from "@/components/home/floor-plan";
import { propertyTypes, type PropertyDetails } from "@/features/properties/types";
import { DemoElevation } from "./demo-elevation";
import { DemoPhoto, demoPhotoFor, stockAlt, stockCredit } from "./demo-photo";
import type { Slide } from "./gallery";

/** A lot seen from above: the street, the boundary, and the building if there is one. */
function SitePlan({ building }: { building: boolean }) {
  return (
    <svg viewBox="0 0 400 300" className="block size-full bg-grey text-navy" aria-hidden="true">
      <g fill="none" stroke="currentColor">
        <path d="M20 262H380M20 280H380" strokeWidth="1.5" />
        <path d="M30 271H60M90 271H120M150 271H180M210 271H240M270 271H300M330 271H360" strokeWidth="0.75" />
        <path d="M110 240V40H290V240Z" strokeWidth="1.5" strokeDasharray="6 4" />
        {building && <path d="M140 196V110H260V196ZM140 150H200V110M185 196V240H215V196" strokeWidth="1.5" />}
        {!building && <path d="M200 140c-16 0-19-22 0-32 19 10 16 32 0 32ZM200 140v18" strokeWidth="1.2" />}
        <path d="M340 70V40M340 40l-6 12M340 40l6 12" strokeWidth="1.2" />
        <text x="340" y="88" textAnchor="middle" fontSize="14" fill="currentColor" stroke="none">N</text>
      </g>
    </svg>
  );
}

const Plan = () => <div className="grid size-full place-items-center bg-grey p-[6%]"><FloorPlan /></div>;

/** A stock photograph and drawings for an invented home. A real listing has its own photographs. */
export function demoSlides(home: PropertyDetails): Slide[] {
  const kind = propertyTypes[home.type].toLowerCase();
  const stock = demoPhotoFor(home.slug);
  const slides: Slide[] = stock ? [{ alt: stockAlt(stock), caption: stockCredit(stock), node: <DemoPhoto photo={stock} size="full" eager /> }] : [];
  slides.push({ alt: `Line drawing of the front of an invented ${kind}`, caption: "Front, drawn", node: <DemoElevation kind={home.drawing} /> });
  if (home.type !== "condo") slides.push({ alt: `Line drawing of an invented lot seen from above${home.type === "vacant_land" ? "" : ", with the building outlined"}`, caption: "Lot, drawn", node: <SitePlan building={home.type !== "vacant_land"} /> });
  if (home.bedrooms) slides.push({ alt: "Line drawing of an invented floor plan", caption: "Floor plan, drawn", node: <Plan /> });
  return slides;
}
