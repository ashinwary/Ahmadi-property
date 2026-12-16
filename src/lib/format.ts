const cad = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  currencyDisplay: "narrowSymbol",
  maximumFractionDigits: 0,
});

export const formatPrice = (amount: number) => cad.format(amount);
export const formatNumber = (value: number) => value.toLocaleString("en-CA");

const torontoDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "short", day: "numeric" });
const torontoDateTime = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
/** Dates as people in Ontario read them, for example "Dec 9, 2026". */
export const formatDate = (iso: string) => torontoDate.format(new Date(iso));
export const formatDateTime = (iso: string) => torontoDateTime.format(new Date(iso));
