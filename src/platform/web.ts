import type { ExportKind, Platform } from "./Platform";

const TYPES: Record<ExportKind, string> = { json: "application/json", md: "text/markdown", png: "image/png", pdf: "application/pdf" };

export const webPlatform: Platform = {
  async exportFile(name, kind, contents) {
    const url = URL.createObjectURL(new Blob([contents], { type: TYPES[kind] }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${name}.${kind}`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  },
  async writeBackup() {},
  syncTheme() {},
  beforeClose() {},
};
