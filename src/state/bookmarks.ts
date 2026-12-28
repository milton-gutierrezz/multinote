// Página en la que se quedó cada cuaderno, para volver a ella desde el editor
const bookmarks = new Map<string, string>();

export const bookmarkOf = (groupId: string): string => bookmarks.get(groupId) ?? "";
export const setBookmark = (groupId: string, noteId: string): void => void bookmarks.set(groupId, noteId);
