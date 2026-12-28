import { Observable } from "./observable";

// Mensajes para lectores de pantalla que no hace falta mostrar
export const announcement = new Observable("");
let timer = 0;

export function announce(message: string): void {
  window.clearTimeout(timer);
  // Vaciar antes permite repetir el mismo mensaje; la espera agrupa cambios seguidos
  announcement.set("");
  timer = window.setTimeout(() => announcement.set(message), 350);
}
