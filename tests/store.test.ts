import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NotesStore } from "../src/state/NotesStore";
import { MemoryRepository, makeGroup, makeNote } from "./fixtures";

const YEAR_AGO = "2025-12-01T10:00:00.000Z";

describe("almacén de notas", () => {
  let repository: MemoryRepository;
  let store: NotesStore;
  const load = async (...notes: ReturnType<typeof makeNote>[]) => {
    repository = new MemoryRepository(notes);
    store = new NotesStore(repository);
    await store.load();
  };
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("guarda tras una pausa y solo la última versión", async () => {
    await load(makeNote("a"));
    store.update("a", { title: "Uno" });
    store.update("a", { title: "Dos" });
    expect(repository.notes.get("a")?.title).toBe("Nota a");
    await vi.advanceTimersByTimeAsync(600);
    expect(repository.notes.get("a")?.title).toBe("Dos");
    expect(store.saves.get().a).toBe("saved");
  });

  it("flush recoge lo último escrito en el editor", async () => {
    await load(makeNote("a"));
    store.draft("a", () => "<p>Recién escrito</p>");
    await store.flush();
    expect(repository.notes.get("a")?.content).toBe("<p>Recién escrito</p>");
  });

  it("solo cambiar el contenido reordena la nota", async () => {
    await load(makeNote("a"));
    const { updatedAt } = makeNote("a");
    store.update("a", { pinned: true });
    expect(store.find("a")?.updatedAt).toBe(updatedAt);
    store.update("a", { tags: ["x"] });
    expect(store.find("a")?.updatedAt).not.toBe(updatedAt);
  });

  it("avisa si falla el guardado y permite reintentar", async () => {
    await load(makeNote("a"));
    repository.failing = true;
    store.update("a", { title: "Nuevo" });
    await store.flush();
    expect(store.saves.get().a).toBe("error");
    expect(store.error.get()).not.toBe("");
    repository.failing = false;
    store.retry("a");
    await vi.runAllTimersAsync();
    expect(repository.notes.get("a")?.title).toBe("Nuevo");
  });

  it("si la base no abre queda en fallo y se recupera al reintentar", async () => {
    repository = new MemoryRepository([makeNote("a")]);
    repository.failing = true;
    store = new NotesStore(repository);
    await store.load();
    expect(store.phase.get()).toBe("failed");
    repository.failing = false;
    await store.load();
    expect(store.phase.get()).toBe("ready");
    expect(store.notes.get()).toHaveLength(1);
  });

  it("vacía de la papelera solo lo caducado", async () => {
    await load(makeNote("vieja", { deletedAt: YEAR_AGO }), makeNote("reciente", { deletedAt: new Date().toISOString() }));
    await vi.runAllTimersAsync();
    expect(store.notes.get().map(({ id }) => id)).toEqual(["reciente"]);
    expect([...repository.notes.keys()]).toEqual(["reciente"]);
  });

  it("al importar gana la versión más reciente", async () => {
    await load(makeNote("a", { title: "Mía", updatedAt: "2026-12-10T10:00:00.000Z" }), makeNote("b", { title: "Vieja" }));
    const count = await store.importAll({ notes: [makeNote("a", { title: "Antigua" }), makeNote("b", { title: "Nueva", updatedAt: "2026-12-10T10:00:00.000Z" })], styles: [] });
    expect(count).toBe(1);
    expect(store.find("a")?.title).toBe("Mía");
    expect(store.find("b")?.title).toBe("Nueva");
  });

  describe("solo lectura", () => {
    it("rechaza cualquier cambio de contenido o estilo", async () => {
      await load(makeNote("a", { locked: true }));
      const before = store.find("a");
      for (const change of [{ title: "x" }, { content: "x" }, { tags: ["x"] }, { layers: [] }, { templateId: "x" }]) expect(store.update("a", change)).toBe(false);
      expect(store.find("a")).toBe(before);
    });

    it("permite fijar, archivar, tirar, restaurar y quitar el candado", async () => {
      await load(makeNote("a", { locked: true }));
      expect(store.update("a", { pinned: true })).toBe(true);
      store.trash("a");
      expect(store.find("a")?.deletedAt).not.toBeNull();
      store.restore("a");
      expect(store.find("a")?.deletedAt).toBeNull();
      expect(store.update("a", { locked: false })).toBe(true);
      expect(store.update("a", { title: "Ya se puede" })).toBe(true);
    });

    it("no pierde lo que se escribió justo antes de bloquear", async () => {
      await load(makeNote("a"));
      store.draft("a", () => "<p>Último renglón</p>");
      store.update("a", { locked: true });
      await store.flush();
      expect(repository.notes.get("a")?.content).toBe("<p>Último renglón</p>");
    });

    it("un grupo bloqueado ni recibe ni suelta notas, pero cambia de vista", async () => {
      await load(makeNote("g", { locked: true, group: makeGroup(["a"]) }), makeNote("h", { group: makeGroup([]) }), makeNote("a"), makeNote("b"));
      expect(store.addToGroup("g", ["b"])).toBe(0);
      expect(store.addToGroup("h", ["a", "b"])).toBe(1);
      expect(store.find("g")?.group?.members.map(({ id }) => id)).toEqual(["a"]);
      expect(store.makeGroup("a")).toBe(false);
      store.setGroupMode("g", "stack");
      expect(store.find("g")?.group?.mode).toBe("stack");
    });

    it("la papelera también protege el contenido", async () => {
      await load(makeNote("a", { deletedAt: new Date().toISOString() }));
      expect(store.update("a", { title: "x" })).toBe(false);
    });
  });

  it("una nota pertenece como mucho a un grupo, también si el anterior está en la papelera", async () => {
    await load(makeNote("g", { deletedAt: new Date().toISOString(), group: makeGroup(["a"]) }), makeNote("h", { group: makeGroup([]) }), makeNote("a"));
    expect(store.addToGroup("h", ["a", "h", "no-existe"])).toBe(1);
    expect(store.find("g")?.group?.members).toEqual([]);
    expect(store.find("h")?.group?.members.map(({ id }) => id)).toEqual(["a"]);
  });
});
