import Image from "next/image";
import { agentPortrait } from "@/config/photos";
import { imageOf } from "@/config/photo-files";
import { identity } from "@/config/identity";

/** The agent's photograph, or a labelled box until one is supplied (src/config/photos.ts). */
export function AgentPortrait({ className = "", background = "bg-ivory" }: { className?: string; background?: string }) {
  if (agentPortrait) {
    return (
      <div className={`relative aspect-4/5 overflow-hidden ${className}`}>
        <Image src={imageOf(agentPortrait)} alt={agentPortrait.alt || identity.agentName} fill sizes="(min-width: 768px) 33vw, 100vw"
          className="object-cover" style={{ objectPosition: agentPortrait.focus }} />
      </div>
    );
  }
  return (
    <div className={`flex aspect-4/5 items-center justify-center border border-outline ${background} p-8 text-center text-slate ${className}`}>
      [Agent portrait]
    </div>
  );
}
