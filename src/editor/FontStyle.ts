import { Extension } from "@tiptap/core";

// Tipografía y tamaño como atributos de la marca textStyle
export const FontStyle = Extension.create({
  name: "fontStyle",
  addGlobalAttributes() {
    return [{
      types: ["textStyle"],
      attributes: {
        fontFamily: {
          default: null,
          parseHTML: (element) => element.style.fontFamily.replace(/["']/g, "") || null,
          renderHTML: ({ fontFamily }) => (fontFamily ? { style: `font-family: ${String(fontFamily)}` } : {}),
        },
        fontSize: {
          default: null,
          parseHTML: (element) => element.style.fontSize || null,
          renderHTML: ({ fontSize }) => (fontSize ? { style: `font-size: ${String(fontSize)}` } : {}),
        },
      },
    }];
  },
});
