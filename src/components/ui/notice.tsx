import type { ReactNode } from "react";
import { AlertMark } from "./fields";

export function Notice({ kind, title, children }: { kind: "success" | "error" | "info"; title: string; children?: ReactNode }) {
  const tone = { success: "border-success text-success", error: "border-error text-error", info: "border-navy text-navy" }[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`border bg-white p-5 ${tone}`}>
      <p className="flex items-start gap-2 font-medium">
        {kind === "error" && <AlertMark />}
        {kind === "success" && (
          <svg viewBox="0 0 20 20" className="mt-1 size-4 shrink-0" aria-hidden="true">
            <path d="m3 10.5 4.5 4.5L17 5" fill="none" stroke="currentColor" strokeWidth="2.2" />
          </svg>
        )}
        {title}
      </p>
      {children && <div className="mt-1 text-charcoal">{children}</div>}
    </div>
  );
}
