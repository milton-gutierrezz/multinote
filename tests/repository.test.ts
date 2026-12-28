import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import { IndexedDbRepository } from "../src/storage/IndexedDbRepository";
import { makeGroup, makeNote } from "./fixtures";

const openRaw = () => new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open("notas-local", 2);
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

async function putRaw(...records: unknown[]): Promise<void> {
  const database = await openRaw();
  await new Promise<void>((resolve) => {
    const transaction = database.transaction("notes", "readwrite");
    records.forEach((record) => transaction.objectStore("notes").put(record));
    transaction.oncomplete = () => resolve();
  });
  database.close();
}

describe("repositorio IndexedDB", () => {
  let repository: IndexedDbRepository;
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    repository = new IndexedDbRepository();
  });

  it("empieza vacío", async () => {
    expect(await repository.listNotes()).toEqual([]);
    expect(await repository.listStyles()).toEqual([]);
  });

  it("guarda, lee de nuevo y borra", async () => {
    const note = makeNote("a", { group: makeGroup(["b"]) });
    await repository.saveNotes([note, makeNote("b")]);
    expect(await new IndexedDbRepository().listNotes()).toEqual([note, makeNote("b")]);
    await repository.deleteNote("b");
    expect((await repository.listNotes()).map(({ id }) => id)).toEqual(["a"]);
  });

  it("omite un registro dañado sin borrarlo ni perder los demás", async () => {
    await repository.saveNotes([makeNote("sana")]);
    await putRaw({ id: 12, roto: true }, { id: "incompleta", content: 5, layers: { mal: 1 }, group: { members: "?" } });
    expect((await repository.listNotes()).map(({ id }) => id).sort()).toEqual(["incompleta", "sana"]);
    const database = await openRaw();
    const total = await new Promise((resolve) => {
      const request = database.transaction("notes").objectStore("notes").count();
      request.onsuccess = () => resolve(request.result);
    });
    expect(total).toBe(3);
  });
});
