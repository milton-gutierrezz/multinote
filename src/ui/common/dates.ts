const time = new Intl.DateTimeFormat("es", { hour: "numeric", minute: "2-digit" });
const day = new Intl.DateTimeFormat("es", { day: "numeric", month: "short" });
const full = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric" });

// Hoy muestra la hora; este año, día y mes; antes, fecha completa
export function shortDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return time.format(date);
  return (date.getFullYear() === now.getFullYear() ? day : full).format(date);
}
