export type ListingStatus = "active" | "pending" | "sold" | "leased" | "unavailable";

const words: Record<ListingStatus, string> = {
  active: "For sale", pending: "Sale pending", sold: "Sold", leased: "Leased", unavailable: "Not available",
};

/** The word carries the meaning. The shape is a second cue, so colour is never needed. */
export function StatusMark({ status }: { status: ListingStatus }) {
  return (
    <span className="inline-flex items-center gap-2 text-small font-medium text-navy">
      <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
        {status === "active" && <circle cx="6" cy="6" r="5" fill="currentColor" />}
        {status === "pending" && <><circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M6 1.5a4.5 4.5 0 0 1 0 9Z" fill="currentColor" /></>}
        {(status === "sold" || status === "leased") && <rect x="1" y="1" width="10" height="10" fill="currentColor" />}
        {status === "unavailable" && <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />}
      </svg>
      {words[status]}
    </span>
  );
}
