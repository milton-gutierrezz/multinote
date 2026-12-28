// Preferencias de esta ventana, en localStorage. Si no está disponible o no queda espacio, la app sigue con los valores en memoria.
export function readPreference(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writePreference(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (reason) {
    console.error(reason);
  }
}
