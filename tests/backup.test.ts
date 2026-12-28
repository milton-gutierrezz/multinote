import { describe, expect, it } from "vitest";
import { parseBackup, safeFileName, serializeBackup } from "../src/core/backup";
import { normalizeNote } from "../src/core/normalize";
import { DEFAULT_NOTE_STYLE } from "../src/core/note";
import { makeGroup, makeNote } from "./fixtures";

const wrap = (notes: unknown[], styles: unknown[] = []) => JSON.stringify({ format: "notas-local", version: 2, notes, styles });

describe("respaldo JSON", () => {
  it("devuelve lo mismo que se guardó", () => {
    const notes = [
      makeNote("a", { tags: ["física"], pinned: true, locked: true }),
      makeNote("g", { group: makeGroup(["a", "b"], { links: [{ from: "a", to: "b" }], texts: [{ id: "t", x: 5, y: 5, text: "Idea" }] }) }),
      makeNote("b", { archivedAt: "2026-12-02T10:00:00.000Z" }),
    ];
    const styles = [{ id: "s", name: "Mi papel", style: { ...DEFAULT_NOTE_STYLE } }];
    expect(parseBackup(serializeBackup({ notes, styles }))).toEqual({ notes, styles, skipped: 0 });
  });

  it("conserva el identificador de formato, del que dependen los respaldos antiguos", () => {
    expect(JSON.parse(serializeBackup({ notes: [], styles: [] }))).toMatchObject({ format: "notas-local", version: 2 });
  });

  it.each(["", "   ", "{", "null", "[]", "42", "{}", '{"format":"otra-app","notes":[]}'])("rechaza %j", (source) => {
    expect(() => parseBackup(source)).toThrow("no es un respaldo");
  });

  it("distingue un respaldo vacío de uno dañado", () => {
    expect(() => parseBackup(wrap([]))).toThrow("vacío");
    expect(() => parseBackup(wrap([null, 3, { title: "sin id" }]))).toThrow("dañado");
  });

  it("recupera las notas legibles y cuenta las que no", () => {
    const parsed = parseBackup(wrap([makeNote("a"), null, { id: 7 }]));
    expect(parsed.notes.map(({ id }) => id)).toEqual(["a"]);
    expect(parsed.skipped).toBe(2);
  });

  it("lee la copia de una sola nota de la versión 0.1", () => {
    expect(parseBackup(JSON.stringify({ id: "vieja", title: "Hola", content: "<p>Texto</p>" })).notes[0]).toMatchObject({ id: "vieja", locked: false, group: null });
  });
});

describe("normalizar una nota", () => {
  it("completa los campos que no existían", () => {
    expect(normalizeNote({ id: "x" })).toMatchObject({ title: "", tags: [], pinned: false, locked: false, group: null, layers: [{ id: "text", kind: "text" }], archivedAt: null, deletedAt: null });
  });

  it("corrige valores de otro tipo sin perder la nota", () => {
    const note = normalizeNote({ id: "x", title: 5, content: null, tags: "no", style: { backgroundColor: "red", font: "comic" }, layers: "?", group: [], createdAt: "ayer", updatedAt: 9 });
    expect(note).toMatchObject({ title: "", tags: [], group: null });
    expect(note?.style.backgroundColor).toMatch(/^#[\da-f]{6}$/);
    expect(Number.isNaN(Date.parse(note?.createdAt ?? ""))).toBe(false);
  });

  it.each([null, undefined, "texto", [], {}, { id: "" }, { id: 4 }])("descarta %j", (value) => {
    expect(normalizeNote(value)).toBeNull();
  });
});

describe("nombre de archivo", () => {
  it.each([["a/b:c*?", "a b c"], ["CON", "nota"], ["  ", "nota"], ["Tema 1...", "Tema 1"], ["x".repeat(200), "x".repeat(80)]])("%j", (value, expected) => {
    expect(safeFileName(value)).toBe(expected);
  });
});
