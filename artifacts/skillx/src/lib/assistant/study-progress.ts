import type { Deck } from "./flashcards";

export type CardReview = { interval: number; due: string; last: "known" | "learning" };
export function nextReview(previous: CardReview | undefined, result: CardReview["last"], now = new Date()): CardReview {
  const interval = result === "learning" ? 1 : previous?.last === "known" ? Math.min(previous.interval * 2, 30) : 2;
  const due = new Date(now);
  due.setDate(due.getDate() + interval);
  return { interval, due: due.toISOString(), last: result };
}
export type SavedStudy = {
  key: string;
  userId: string;
  workspaceId: string;
  documentId: string;
  fileName: string;
  summary?: string;
  deck?: Deck;
  reviews: Record<number, CardReview>;
  practiceCount?: number;
  updatedAt: string;
};

const DB = "skillx-study-v1";
const STORE = "documents";
export const STUDY_CHANGED = "skillx-study-changed";
const key = (userId: string, documentId: string) => `${userId}:${documentId}`;

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "key" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore, done: (value: T) => void) => void): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    let value: T;
    tx.oncomplete = () => { db.close(); resolve(value); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    action(tx.objectStore(STORE), (result) => { value = result; });
  });
}

export const studyProgress = {
  get: (userId: string, documentId: string) => transaction<SavedStudy | undefined>("readonly", (store, done) => {
    const request = store.get(key(userId, documentId));
    request.onsuccess = () => done(request.result as SavedStudy | undefined);
  }),
  list: (userId: string) => transaction<SavedStudy[]>("readonly", (store, done) => {
    const request = store.getAll();
    request.onsuccess = () => done((request.result as SavedStudy[]).filter((item) => item.userId === userId));
  }),
  save: async (meta: Pick<SavedStudy, "userId" | "workspaceId" | "documentId" | "fileName">, patch: Partial<Pick<SavedStudy, "summary" | "deck" | "reviews" | "practiceCount">>) => {
    const next = await transaction<SavedStudy>("readwrite", (store, done) => {
      const request = store.get(key(meta.userId, meta.documentId));
      request.onsuccess = () => {
        const current = request.result as SavedStudy | undefined;
        const value: SavedStudy = { key: key(meta.userId, meta.documentId), ...meta, reviews: {}, ...current, ...patch, updatedAt: new Date().toISOString() };
        store.put(value);
        done(value);
      };
    });
    window.dispatchEvent(new CustomEvent(STUDY_CHANGED, { detail: meta.documentId }));
    return next;
  },
  remove: async (userId: string, documentId: string) => {
    await transaction<void>("readwrite", (store) => { store.delete(key(userId, documentId)); });
    window.dispatchEvent(new CustomEvent(STUDY_CHANGED, { detail: documentId }));
  },
  mark: async (userId: string, documentId: string, cardId: number, result: "known" | "learning") => {
    await transaction<void>("readwrite", (store) => {
      const request = store.get(key(userId, documentId));
      request.onsuccess = () => {
        const current = request.result as SavedStudy | undefined;
        if (!current) return;
        store.put({ ...current, reviews: { ...current.reviews, [cardId]: nextReview(current.reviews[cardId], result) }, updatedAt: new Date().toISOString() });
      };
    });
    window.dispatchEvent(new CustomEvent(STUDY_CHANGED, { detail: documentId }));
  },
};

export function dueCards(study: SavedStudy, now = Date.now()) {
  return study.deck?.cards.filter((card) => !study.reviews[card.id] || Date.parse(study.reviews[card.id].due) <= now) ?? [];
}
