import { beforeEach, describe, expect, it, vi } from "vitest";

// El módulo lee localStorage al cargarse: cada prueba lo importa de nuevo
async function fresh(saved?: string) {
  vi.resetModules();
  localStorage.clear();
  if (saved !== undefined) localStorage.setItem("multinote-tabs", saved);
  return import("../src/state/tabs");
}
const ids = (tabs: readonly { id: string }[]) => tabs.map(({ id }) => id);

describe("pestañas", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("abre sin repetir y recuerda al volver", async () => {
    const { openTab, tabs } = await fresh();
    openTab("a"); openTab("b", "g"); openTab("a");
    expect(ids(tabs.get())).toEqual(["a", "b"]);
    expect(JSON.parse(localStorage.getItem("multinote-tabs") ?? "")).toEqual([{ id: "a", from: "", pinned: false }, { id: "b", from: "g", pinned: false }]);
  });

  it("al cerrar propone la siguiente y, si no hay, la anterior", async () => {
    const { dropTab, openTab } = await fresh();
    ["a", "b", "c"].forEach((id) => openTab(id));
    expect(dropTab("b")?.id).toBe("c");
    expect(dropTab("c")?.id).toBe("a");
    expect(dropTab("a")).toBeUndefined();
    expect(dropTab("a")).toBeUndefined();
  });

  it("las fijadas van delante y pasar de página no las reemplaza", async () => {
    const { openTab, tabs, togglePinnedTab } = await fresh();
    openTab("a"); openTab("b"); togglePinnedTab("b");
    expect(ids(tabs.get())).toEqual(["b", "a"]);
    openTab("c", "g", "b");
    expect(ids(tabs.get())).toEqual(["b", "a", "c"]);
    openTab("d", "g", "c");
    expect(ids(tabs.get())).toEqual(["b", "a", "d"]);
  });

  it("con demasiadas abiertas cierra la más antigua sin fijar", async () => {
    const { openTab, tabs, togglePinnedTab } = await fresh();
    openTab("fija"); togglePinnedTab("fija");
    for (let index = 0; index < 30; index += 1) openTab(`n${index}`);
    expect(tabs.get()).toHaveLength(24);
    expect(ids(tabs.get())[0]).toBe("fija");
    expect(ids(tabs.get()).at(-1)).toBe("n29");
  });

  it("olvida las notas que ya no existen", async () => {
    const { keepTabs, openTab, tabs, visits } = await fresh();
    openTab("a"); openTab("b");
    keepTabs((id) => id === "b");
    expect(ids(tabs.get())).toEqual(["b"]);
    expect(ids(visits.get())).toEqual(["b"]);
  });

  it.each(["", "{", "null", "7", '{"id":"a"}', '[null,3,{"id":4}]'])("arranca limpia con %j en el almacén", async (saved) => {
    expect((await fresh(saved)).tabs.get()).toEqual([]);
  });

  it("descarta pestañas repetidas", async () => {
    expect(ids((await fresh('[{"id":"a"},{"id":"a"},{"id":"b","pinned":true}]')).tabs.get())).toEqual(["a", "b"]);
  });

  it("sigue funcionando si el almacén rechaza la escritura", async () => {
    const { openTab, tabs } = await fresh();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("lleno", "QuotaExceededError"); });
    openTab("a");
    expect(ids(tabs.get())).toEqual(["a"]);
  });
});
