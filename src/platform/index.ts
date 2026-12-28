import { isTauri } from "@tauri-apps/api/core";
import type { Platform } from "./Platform";
import { tauriPlatform } from "./tauri";
import { webPlatform } from "./web";

export const platform: Platform = isTauri() ? tauriPlatform : webPlatform;
