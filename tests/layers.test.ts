import { describe, expect, it } from "vitest";
import { LAYER_WIDTH, MAX_LAYERS, STICKER_SIZE, TEXT_LAYER_ID, addStroke, artBox, artRatio, eraseStrokes, fitSticker, moveLayer, normalizeLayers, removeLayer, type NoteLayer, type StickerLayer } from "../src/core/layers";

const text: NoteLayer = { id: TEXT_LAYER_ID, kind: "text" };
const sticker = (id: string, changes: Partial<StickerLayer> = {}): StickerLayer => ({ id, kind: "sticker", shape: "estrella", x: 100, y: 100, size: 104, angle: 0, ...changes });
const stroke = { ink: "base", width: 3, marker: false, points: [0, 0, 50, 50] };
const order = (layers: readonly NoteLayer[]) => layers.map(({ id }) => id).join(" ");
const base: NoteLayer[] = [sticker("a"), text, sticker("b"), sticker("c")];

describe("orden de las capas", () => {
  it.each([
    ["a", "up", "text a b c"], ["a", "front", "text b c a"], ["a", "above", "text a b c"], ["a", "down", "a text b c"],
    ["c", "down", "a text c b"], ["c", "back", "c a text b"], ["c", "below", "a c text b"], ["c", "up", "a text b c"],
    ["b", "above", "a text b c"], ["text", "back", "text a b c"], ["no-existe", "front", "a text b c"],
  ] as const)("%s: %s", (id, move, expected) => {
    expect(order(moveLayer(base, id, move))).toBe(expected);
  });

  it("nunca modifica la lista original ni pierde capas al encadenar movimientos", () => {
    const copy = structuredClone(base);
    let layers = base;
    for (const move of ["up", "back", "above", "front", "down", "below"] as const) for (const { id } of base) layers = moveLayer(layers, id, move);
    expect(base).toEqual(copy);
    expect([...layers.map(({ id }) => id)].sort()).toEqual(["a", "b", "c", "text"]);
  });

  it("la capa de texto no se puede quitar", () => {
    expect(order(removeLayer(base, "text"))).toBe("a text b c");
    expect(order(removeLayer(base, "b"))).toBe("a text c");
  });
});

describe("trazos", () => {
  it("van a la capa elegida, a la más alta o estrenan una", () => {
    const one = addStroke([text], stroke, "");
    expect(one).toHaveLength(2);
    expect(addStroke(one, stroke, "")).toHaveLength(2);
    expect(order(addStroke(one, stroke, "nueva"))).toContain("nueva");
  });

  it("borrar todos los trazos quita la capa", () => {
    const layers = addStroke(addStroke([text], stroke, "t"), stroke, "t");
    expect(order(eraseStrokes(layers, new Set(["t:0"])))).toBe("text t");
    expect(order(eraseStrokes(layers, new Set(["t:0", "t:1"])))).toBe("text");
  });

  it("no crea más capas de las que se podrán leer", () => {
    const full: NoteLayer[] = [text, ...Array.from({ length: MAX_LAYERS - 2 }, (_, index) => sticker(`s${index}`))];
    const layers = addStroke(full, stroke, "tinta");
    expect(addStroke(layers, stroke, "otra")).toHaveLength(MAX_LAYERS);
    expect(normalizeLayers(layers)).toEqual(layers);
  });
});

describe("medidas y lectura", () => {
  it("sin dibujos no hay zona que ocupar", () => {
    expect(artBox([text])).toBeNull();
    expect(artRatio([text])).toBe(0);
  });

  it("mantiene las pegatinas dentro del lienzo", () => {
    expect(fitSticker(sticker("a", { x: 9999, y: -5, size: 1, angle: -90 }))).toMatchObject({ x: LAYER_WIDTH, y: 0, size: STICKER_SIZE.min, angle: 270 });
  });

  it.each([undefined, null, "x", {}, [null, 4, { id: "a", kind: "sticker", shape: "inventada", x: 1, y: 1 }]])("con %j queda solo el texto", (value) => {
    expect(normalizeLayers(value)).toEqual([text]);
  });

  it("descarta identificadores repetidos y conserva el orden", () => {
    expect(order(normalizeLayers([sticker("a"), text, sticker("a"), text, sticker("b")]))).toBe("a text b");
  });
});
