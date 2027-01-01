const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const formatPrice = (value) => `₹${inr.format(Math.round(value))}`;

const exact = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
// Bills keep paise so the amount matches what is charged.
export const formatAmount = (value) => `₹${exact.format(value || 0)}`;

// Parsed manually so server and client always render the same string.
export function formatDate(iso) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

const dateTime = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

// For full API timestamps, shown in store time.
export const formatDay = (iso) => day.format(new Date(iso));
export const formatDateTime = (iso) => dateTime.format(new Date(iso));

export const titleCase = (s = "") => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");

export const pluralize = (n, word, plural = `${word}s`) => `${n} ${n === 1 ? word : plural}`;

export const cn = (...classes) => classes.filter(Boolean).join(" ");
