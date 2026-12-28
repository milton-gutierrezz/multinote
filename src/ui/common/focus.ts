import type { KeyboardEvent } from "react";

const STOPS = "button, [href], input, select, textarea, [tabindex]";

export const focusStops = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>(STOPS)].filter((element) => element.tabIndex >= 0 && !element.matches(":disabled") && element.checkVisibility());

// Tab da la vuelta dentro del contenedor. Sin esto, el foco de un diálogo nativo puede pasar a los controles de la ventana.
export function trapFocus(event: KeyboardEvent<HTMLElement>): void {
  if (event.key !== "Tab" || event.defaultPrevented) return;
  const stops = focusStops(event.currentTarget);
  const first = stops[0];
  const last = stops.at(-1);
  if (!first || !last) return;
  const inside = event.currentTarget.contains(document.activeElement);
  const edge = event.shiftKey ? first : last;
  if (inside && document.activeElement !== edge) return;
  event.preventDefault();
  (event.shiftKey ? last : first).focus();
}
