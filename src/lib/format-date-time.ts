/** Shared presentation formatters. Date keys and persisted ISO timestamps stay unchanged. */
type DateValue = string | number | Date;
const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const dateTimeFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});
function validDate(value: DateValue) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}
export function formatDate(value: DateValue) {
  const date = validDate(value);
  return date ? dateFormat.format(date) : "Not available";
}
export function formatDateTime(value: DateValue) {
  const date = validDate(value);
  return date ? dateTimeFormat.format(date) : "Not available";
}
export function formatSeconds(milliseconds: number) {
  return (
    Math.max(0, Number.isFinite(milliseconds) ? milliseconds : 0) / 1000
  ).toFixed(1);
}
export function formatDuration(milliseconds: number) {
  const total = Math.round(
    Math.max(0, Number.isFinite(milliseconds) ? milliseconds : 0) / 1000,
  );
  const seconds = String(total % 60).padStart(2, "0");
  const minutes = Math.floor(total / 60);
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${seconds}`
    : `${minutes}:${seconds}`;
}
export function formatCountdown(milliseconds: number) {
  return Math.ceil(
    Math.max(0, Number.isFinite(milliseconds) ? milliseconds : 0) / 1000,
  );
}
