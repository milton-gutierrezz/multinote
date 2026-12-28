import { describe, expect, it } from "vitest";
import { A4, buildPliego, pageSpans, type PliegoPage } from "../src/core/pliego";

const page = (ink?: string): PliegoPage => ({ jpeg: new Uint8Array([255, 216, 255, 217]), pixelWidth: 10, pixelHeight: 14, ...A4, ...(ink ? { ink } : {}) });
const read = (pdf: Uint8Array) => new TextDecoder("latin1").decode(pdf);

describe("escritor de PDF", () => {
  const pdf = read(buildPliego([page("#ffffff"), page(), page("#000000")], "Título (con ñ)", [{ title: "Portada", page: 0 }, { title: "Última", page: 2 }]));

  it("la tabla de referencias apunta al principio de cada objeto", () => {
    const table = /xref\n0 (\d+)\n([\s\S]+?)trailer/.exec(pdf);
    const rows = table?.[2]?.trimEnd().split("\n").slice(1) ?? [];
    expect(rows).toHaveLength(Number(table?.[1]) - 1);
    rows.forEach((row, index) => expect(pdf.slice(Number.parseInt(row, 10)).startsWith(`${index + 1} 0 obj`)).toBe(true));
    expect(pdf.slice(Number(/startxref\n(\d+)/.exec(pdf)?.[1])).startsWith("xref")).toBe(true);
  });

  it("numera las páginas que lo piden, contando todas", () => {
    expect(pdf).toContain("(1 / 3) Tj");
    expect(pdf).not.toContain("(2 / 3) Tj");
    expect(pdf).toContain("(3 / 3) Tj");
  });

  it("los marcadores llevan a su página", () => {
    expect(pdf).toContain("/Outlines 14 0 R");
    expect(pdf).toMatch(/\/Dest\[5 0 R\/Fit\]/);
    expect(pdf).toMatch(/\/Dest\[11 0 R\/Fit\]/);
  });

  it("una sola página no lleva número ni marcadores", () => {
    const single = read(buildPliego([page("#ffffff")], "Una"));
    expect(single).not.toContain("Tj");
    expect(single).not.toContain("Outlines");
  });
});

describe("cortes de página", () => {
  it("no parte un bloque que cabe en la siguiente", () => {
    const spans = pageSpans([{ top: 0, bottom: 800 }, { top: 850, bottom: 1100 }], 1500, 1000, 60);
    expect(spans).toEqual([{ top: 0, bottom: 850 }, { top: 850, bottom: 1500 }]);
  });

  it("avanza siempre, aunque un bloque sea más alto que la página", () => {
    const spans = pageSpans([{ top: 0, bottom: 9000 }], 9000, 1000, 60);
    expect(spans.at(-1)?.bottom).toBe(9000);
    spans.forEach(({ top, bottom }, index) => {
      expect(bottom).toBeGreaterThan(top);
      if (index > 0) expect(top).toBe(spans[index - 1]?.bottom);
    });
  });
});
