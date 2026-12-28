import { platform } from "../platform";
import { IndexedDbRepository } from "../storage/IndexedDbRepository";
import { NotesStore } from "./NotesStore";
import { keepTabs } from "./tabs";

// Punto de composición: aquí se elige qué repositorio usa la app
export const store = new NotesStore(new IndexedDbRepository());

async function backup(): Promise<void> {
  if (store.notes.get().length === 0) return;
  await platform.writeBackup(store.exportAll());
}

export async function startSession(): Promise<void> {
  // Pide al motor web que no borre la base si falta espacio
  void navigator.storage?.persist?.().catch(() => false);

  const flush = () => void store.flush();
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
  platform.beforeClose(async () => {
    await store.flush();
    await backup();
  });

  // Una nota eliminada pierde su pestaña y su sitio en el historial
  const tidy = () => {
    if (store.phase.get() !== "ready") return;
    const known = new Set(store.notes.get().map((note) => note.id));
    keepTabs((id) => known.has(id));
  };
  store.phase.subscribe(tidy);
  store.notes.subscribe(tidy);

  await store.load();
  await backup().catch((reason: unknown) => console.error("No se pudo escribir el respaldo automático.", reason));
}
