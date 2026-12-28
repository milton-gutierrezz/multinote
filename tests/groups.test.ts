import { describe, expect, it } from "vitest";
import {
  BOARD_CARD, FRAME_MIN, addFrame, addMembers, boardBounds, changeFrame, emptyGroup, groupedIds, indexNotes, isBlank, linkPath, moveFrame, normalizeGroup,
  pagesOf, placeMember, putText, removeMembers, removePiece, restorePiece, swapMembers, toggleLink, travel, type NoteGroup,
} from "../src/core/groups";
import { makeGroup, makeNote } from "./fixtures";

const ids = (group: NoteGroup) => group.members.map(({ id }) => id);
const anyone = () => true;

describe("miembros", () => {
  it("coloca muchas notas sin que se pisen", () => {
    const { members } = addMembers(emptyGroup("board"), Array.from({ length: 300 }, (_, index) => `n${index}`));
    expect(members).toHaveLength(300);
    expect(new Set(members.map(({ x, y }) => `${x},${y}`)).size).toBe(300);
  });

  it("no repite una nota ni la mueve al volver a añadirla", () => {
    const group = placeMember(addMembers(emptyGroup(), ["a", "a"]), "a", 500, 500);
    expect(addMembers(group, ["a"]).members).toEqual([{ id: "a", x: 500, y: 500 }]);
  });

  it("al sacar una nota se van sus conexiones", () => {
    const group = removeMembers(makeGroup(["a", "b", "c"], { links: [{ from: "a", to: "b" }, { from: "b", to: "c" }] }), new Set(["a"]));
    expect(ids(group)).toEqual(["b", "c"]);
    expect(group.links).toEqual([{ from: "b", to: "c" }]);
  });

  it("intercambia páginas y deja igual el grupo si falta una", () => {
    const group = makeGroup(["a", "b", "c"]);
    expect(ids(swapMembers(group, "a", "c"))).toEqual(["c", "b", "a"]);
    expect(swapMembers(group, "a", "zz")).toBe(group);
  });

  it("omite notas borradas, tiradas o que son grupos", () => {
    const group = makeGroup(["a", "tirada", "borrada", "otro"]);
    const lookup = indexNotes([makeNote("a"), makeNote("tirada", { deletedAt: "2026-12-01T10:00:00.000Z" }), makeNote("otro", { group: emptyGroup() })]);
    expect(pagesOf(group, lookup).map(({ note }) => note.id)).toEqual(["a"]);
  });

  it("devuelve la misma lista mientras nada suyo cambie", () => {
    const group = makeGroup(["a"]);
    const note = makeNote("a");
    const first = pagesOf(group, indexNotes([note]));
    expect(pagesOf(group, indexNotes([note, makeNote("ajena")]))).toBe(first);
    expect(pagesOf(group, indexNotes([{ ...note, title: "Otro" }]))).not.toBe(first);
  });

  it("un grupo archivado libera sus notas en el tablero", () => {
    const group = makeGroup(["a"]);
    expect(groupedIds([makeNote("g", { group })]).has("a")).toBe(true);
    expect(groupedIds([makeNote("g", { group, archivedAt: "2026-12-01T10:00:00.000Z" })]).has("a")).toBe(false);
  });
});

describe("límites del Mapa", () => {
  it("un grupo vacío tiene un tamaño dibujable", () => {
    expect(isBlank(emptyGroup(), [])).toBe(true);
    expect(boardBounds([], emptyGroup())).toEqual({ x: 0, y: 0, ...BOARD_CARD });
  });

  it("abarca notas, marcos y textos, también en negativo", () => {
    const box = boardBounds([{ x: -100, y: 0 }], { frames: [{ id: "f", x: 0, y: -50, width: 800, height: 400, title: "" }], texts: [{ id: "t", x: 0, y: 600, text: "Hola" }] });
    expect(box).toMatchObject({ x: -100, y: -50, width: 900 });
    expect(box.y + box.height).toBeGreaterThan(600);
  });

  it("dos notas en el mismo punto no producen una ruta inválida", () => {
    expect(linkPath({ x: 0, y: 0 }, { x: 0, y: 0 })).not.toMatch(/NaN|Infinity/);
  });
});

describe("marcos, textos y conexiones", () => {
  it("mover un marco arrastra solo lo que contiene", () => {
    const group = { ...makeGroup(["dentro", "fuera"]), members: [{ id: "dentro", x: 20, y: 60 }, { id: "fuera", x: 2000, y: 0 }], frames: [{ id: "f", x: 0, y: 0, width: 560, height: 364, title: "" }] };
    expect(moveFrame(group, "f", 100, 50).members).toEqual([{ id: "dentro", x: 120, y: 110 }, { id: "fuera", x: 2000, y: 0 }]);
  });

  it("un marco no baja del tamaño mínimo", () => {
    const group = addFrame(emptyGroup("board"), "f", { x: 0, y: 0 });
    expect(changeFrame(group, "f", { width: -50, height: 1 }).frames[0]).toMatchObject(FRAME_MIN);
  });

  it("vaciar un texto lo quita", () => {
    const group = putText(emptyGroup("board"), { id: "t", x: 0, y: 0, text: " Hola " });
    expect(group.texts[0]?.text).toBe("Hola");
    expect(putText(group, { id: "t", x: 0, y: 0, text: "  " }).texts).toEqual([]);
  });

  it("unir dos veces, en cualquier sentido, quita la conexión", () => {
    const group = toggleLink(makeGroup(["a", "b"]), "a", "b");
    expect(group.links).toHaveLength(1);
    expect(toggleLink(group, "b", "a").links).toEqual([]);
    expect(toggleLink(group, "a", "a")).toBe(group);
  });

  it("devolver una pieza que ya está no la duplica", () => {
    const group = addFrame(emptyGroup("board"), "f", { x: 0, y: 0 });
    const piece = group.frames[0]!;
    expect(restorePiece(group, piece)).toBe(group);
    expect(restorePiece(removePiece(group, "f"), piece).frames).toEqual([piece]);
  });
});

describe("deshacer y rehacer", () => {
  it("recorre una cadena de pasos en los dos sentidos", () => {
    const states = [makeGroup(["a", "b"])];
    const push = (change: (group: NoteGroup) => NoteGroup) => states.push(change(states.at(-1)!));
    push((group) => placeMember(group, "a", 40, 80));
    push((group) => toggleLink(group, "a", "b"));
    push((group) => addFrame(group, "f", { x: 0, y: 0 }));
    push((group) => putText(group, { id: "t", x: 0, y: 0, text: "Nota" }));
    push((group) => removeMembers(group, new Set(["a"])));
    let current = states.at(-1)!;
    for (let step = states.length - 1; step > 0; step -= 1) {
      current = travel(current, { from: states[step]!, to: states[step - 1]! }, anyone);
      expect(current).toEqual(states[step - 1]);
    }
    for (let step = 1; step < states.length; step += 1) {
      current = travel(current, { from: states[step - 1]!, to: states[step]! }, anyone);
      expect(current).toEqual(states[step]);
    }
  });

  it("conserva el modo y las notas añadidas después", () => {
    const from = makeGroup(["a"]);
    const to = placeMember(from, "a", 90, 90);
    const now = { ...addMembers(to, ["nueva"]), mode: "stack" as const };
    const back = travel(now, { from: to, to: from }, anyone);
    expect(back.mode).toBe("stack");
    expect(ids(back)).toEqual(["a", "nueva"]);
    expect(back.members[0]).toEqual({ id: "a", x: 0, y: 0 });
  });

  it("no recupera una nota que ya está en otro grupo, ni sus conexiones", () => {
    const from = toggleLink(makeGroup(["a", "b"]), "a", "b");
    const to = removeMembers(from, new Set(["a"]));
    const back = travel(to, { from: to, to: from }, (id) => id !== "a");
    expect(ids(back)).toEqual(["b"]);
    expect(back.links).toEqual([]);
  });
});

describe("normalizar un grupo", () => {
  it("descarta referencias y medidas imposibles", () => {
    const group = normalizeGroup({
      mode: "otro",
      members: [{ id: "a", x: "3", y: Infinity }, { id: "b", x: 9e9, y: 1.4 }, null, { id: "" }],
      links: [{ from: "a", to: "b" }, { from: "b", to: "a" }, { from: "a", to: "zz" }, { from: "a", to: "a" }, 7],
      frames: [{ id: "f", width: 1, height: "x" }, { id: "f" }, { id: "a" }],
      texts: [{ id: "t", text: "   " }, { id: "u", text: "Vale" }],
    });
    expect(group).toEqual({
      mode: "stack",
      members: [{ id: "a", x: 0, y: 0 }, { id: "b", x: 20000, y: 1 }],
      links: [{ from: "a", to: "b" }],
      frames: [{ id: "f", x: 0, y: 0, ...FRAME_MIN, title: "" }],
      texts: [{ id: "u", x: 0, y: 0, text: "Vale" }],
    });
  });

  it("lee grupos de la 0.6, sin marcos ni textos", () => {
    expect(normalizeGroup({ mode: "board", members: [{ id: "a", x: 1, y: 2 }] })).toMatchObject({ mode: "board", frames: [], texts: [] });
  });

  it("no se atasca con miles de conexiones", () => {
    const members = Array.from({ length: 200 }, (_, index) => ({ id: `n${index}`, x: 0, y: 0 }));
    const links = members.flatMap((from) => members.map((to) => ({ from: from.id, to: to.id })));
    const start = performance.now();
    expect(normalizeGroup({ members, links })?.links).toHaveLength((200 * 199) / 2);
    expect(performance.now() - start).toBeLessThan(1500);
  });
});
