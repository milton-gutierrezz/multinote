import { describe, expect, it } from "vitest";
import { NO_FILTER, collectTags, countFilters, queryNotes } from "../src/core/query";
import { makeGroup, makeNote } from "./fixtures";

const ids = (notes: readonly { id: string }[]) => notes.map(({ id }) => id);
const at = (day: number) => ({ updatedAt: `2026-12-${String(day).padStart(2, "0")}T10:00:00.000Z` });

const notes = [
  makeNote("física", { title: "Óptica", content: "<p>La luz y el PRISMA</p>", tags: ["física", "repaso"], ...at(3) }),
  makeNote("tareas", { title: "Pendientes", content: '<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Leer</p></li></ul>', tags: ["casa"], ...at(5) }),
  makeNote("hecha", { title: "Hechas", content: '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>Leer</p></li></ul>', ...at(4) }),
  makeNote("fija", { title: "Fijada", pinned: true, ...at(1) }),
  makeNote("grupo", { title: "Curso", group: makeGroup(["física"]), ...at(2) }),
  makeNote("archivada", { title: "Archivada", archivedAt: at(1).updatedAt }),
  makeNote("tirada", { title: "Tirada", tags: ["oculta"], deletedAt: at(1).updatedAt }),
];

describe("búsqueda y filtros", () => {
  it("ordena por fecha con las fijadas delante", () => {
    expect(ids(queryNotes(notes, {}))).toEqual(["fija", "tareas", "hecha", "física", "grupo"]);
  });

  it("separa tablero, archivo y papelera", () => {
    expect(ids(queryNotes(notes, { section: "archive" }))).toEqual(["archivada"]);
    expect(ids(queryNotes(notes, { section: "trash" }))).toEqual(["tirada"]);
  });

  it("ignora tildes y mayúsculas y exige todas las palabras", () => {
    expect(ids(queryNotes(notes, { search: "optica prisma" }))).toEqual(["física"]);
    expect(ids(queryNotes(notes, { search: "FISICA" }))).toEqual(["física"]);
    expect(queryNotes(notes, { search: "optica inexistente" })).toEqual([]);
  });

  it("una nota editada se encuentra por su texto nuevo", () => {
    const edited = { ...notes[0]!, title: "Acústica" };
    expect(ids(queryNotes([edited], { search: "acustica" }))).toEqual(["física"]);
    expect(queryNotes([edited], { search: "optica" })).toEqual([]);
  });

  it("combina filtros: las etiquetas suman, el resto restringe", () => {
    expect(ids(queryNotes(notes, { filter: { ...NO_FILTER, tags: ["casa", "repaso"] } }))).toEqual(["tareas", "física"]);
    expect(ids(queryNotes(notes, { filter: { ...NO_FILTER, openTasks: true } }))).toEqual(["tareas"]);
    expect(ids(queryNotes(notes, { filter: { ...NO_FILTER, groups: true } }))).toEqual(["grupo"]);
    expect(queryNotes(notes, { filter: { ...NO_FILTER, openTasks: true, tags: ["repaso"] } })).toEqual([]);
    expect(countFilters({ ...NO_FILTER, pinned: true, tags: ["a", "b"] })).toBe(3);
  });

  it("no ofrece etiquetas que solo están en la papelera", () => {
    expect(collectTags(notes)).toEqual(["casa", "física", "repaso"]);
  });
});
