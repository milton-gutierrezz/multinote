// Pliego: escritor mínimo de PDF, una imagen JPEG por página. Evita una dependencia de cientos de KB.
export interface PliegoPage {
  jpeg: Uint8Array; pixelWidth: number; pixelHeight: number; width: number; height: number;
  // Color del número de página, en #rrggbb. Sin él, la página cuenta pero no lo lleva.
  ink?: string;
}
// Marcador del lector de PDF: título y página, contada desde cero
export interface PliegoMark { title: string; page: number }

// A4 en puntos
export const A4 = { width: 595.28, height: 841.89 };

// Texto en UTF-16 con marca de orden, como piden los metadatos de PDF
const hexText = (value: string) =>
  `<FEFF${Array.from({ length: value.length }, (_, index) => value.charCodeAt(index).toString(16).padStart(4, "0")).join("")}>`;

// Número al pie, en el margen que dejan los cortes. Los anchos son los de Helvetica, que todo lector trae.
const FOLIO = { size: 8.5, bottom: 18 };
function folio(index: number, total: number, { ink, width }: PliegoPage): string {
  if (!ink || total < 2) return "";
  const text = `${index + 1} / ${total}`;
  const long = [...text].reduce((sum, char) => sum + (char === " " || char === "/" ? 0.278 : 0.556), 0) * FOLIO.size;
  const color = [1, 3, 5].map((start) => (Number.parseInt(ink.slice(start, start + 2), 16) / 255).toFixed(3)).join(" ");
  return ` BT /F ${FOLIO.size} Tf ${color} rg ${((width - long) / 2).toFixed(2)} ${FOLIO.bottom} Td (${text}) Tj ET`;
}

export function buildPliego(pages: readonly PliegoPage[], title: string, marks: readonly PliegoMark[] = []): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let size = 0;
  const write = (data: string | Uint8Array) => {
    const bytes = typeof data === "string" ? encoder.encode(data) : data;
    chunks.push(bytes);
    size += bytes.length;
  };
  const open = (id: number) => {
    offsets[id] = size;
    write(`${id} 0 obj\n`);
  };
  const stream = (id: number, dictionary: string, data: Uint8Array) => {
    open(id);
    write(`<<${dictionary}/Length ${data.length}>>\nstream\n`);
    write(data);
    write("\nendstream\nendobj\n");
  };

  // Objetos: 1 catálogo, 2 árbol de páginas, 3 metadatos, 4 tipografía, tres por página y, al final, los marcadores
  const pageId = (index: number) => 5 + index * 3;
  const outlineId = pageId(pages.length);
  const markId = (index: number) => outlineId + 1 + index;
  write("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n");
  open(1);
  write(`<</Type/Catalog/Pages 2 0 R${marks.length ? `/Outlines ${outlineId} 0 R/PageMode/UseOutlines` : ""}/ViewerPreferences<</DisplayDocTitle true>>>>\nendobj\n`);
  open(2);
  write(`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, index) => `${pageId(index)} 0 R`).join(" ")}]>>\nendobj\n`);
  open(3);
  write(`<</Title ${hexText(title)}/Producer ${hexText("Multinote")}>>\nendobj\n`);
  open(4);
  write("<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>\nendobj\n");
  pages.forEach((page, index) => {
    const id = pageId(index);
    open(id);
    write(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${page.width} ${page.height}]/Resources<</XObject<</I ${id + 1} 0 R>>/Font<</F 4 0 R>>>>/Contents ${id + 2} 0 R>>\nendobj\n`);
    stream(id + 1, `/Type/XObject/Subtype/Image/Width ${page.pixelWidth}/Height ${page.pixelHeight}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`, page.jpeg);
    stream(id + 2, "", encoder.encode(`q ${page.width} 0 0 ${page.height} 0 0 cm /I Do Q${folio(index, pages.length, page)}`));
  });

  if (marks.length) {
    open(outlineId);
    write(`<</Type/Outlines/First ${markId(0)} 0 R/Last ${markId(marks.length - 1)} 0 R/Count ${marks.length}>>\nendobj\n`);
    marks.forEach((mark, index) => {
      open(markId(index));
      const links = `${index > 0 ? `/Prev ${markId(index - 1)} 0 R` : ""}${index < marks.length - 1 ? `/Next ${markId(index + 1)} 0 R` : ""}`;
      write(`<</Title ${hexText(mark.title)}/Parent ${outlineId} 0 R${links}/Dest[${pageId(mark.page)} 0 R/Fit]>>\nendobj\n`);
    });
  }

  const count = marks.length ? markId(marks.length) : outlineId;
  const start = size;
  write(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id += 1) write(`${String(offsets[id] ?? 0).padStart(10, "0")} 00000 n \n`);
  write(`trailer\n<</Size ${count}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${start}\n%%EOF\n`);

  const output = new Uint8Array(size);
  let position = 0;
  for (const chunk of chunks) {
    output.set(chunk, position);
    position += chunk.length;
  }
  return output;
}

export interface Span { top: number; bottom: number }

// Cortes de página: cada uno cae entre bloques. Un bloque más alto que la página se parte sin remedio.
// El margen se deja al final de cada página cortada y al principio de la siguiente.
export function pageSpans(blocks: readonly Span[], total: number, pageHeight: number, margin: number): Span[] {
  const spans: Span[] = [];
  let top = 0;
  let room = pageHeight;
  while (total - top > room + 1) {
    let cut = top + room - margin;
    // Al subir el corte puede tropezar con otro bloque: se repite hasta que no toque ninguno
    for (let moved = true; moved;) {
      moved = false;
      for (const block of blocks) {
        if (block.top < cut - 0.5 && block.bottom > cut + 0.5 && block.top > top + pageHeight * 0.25) {
          cut = block.top;
          moved = true;
        }
      }
    }
    spans.push({ top, bottom: cut });
    top = cut;
    room = pageHeight - margin;
  }
  spans.push({ top, bottom: total });
  return spans;
}