import { strict as assert } from "node:assert";
import { test } from "node:test";
import { dueCards, nextReview, type SavedStudy } from "./study-progress";

test("known cards return after growing intervals; learning cards return tomorrow", () => {
  const now = new Date("2026-11-30T12:00:00.000Z");
  const first = nextReview(undefined, "known", now);
  assert.equal(first.interval, 2);
  assert.equal(first.due, "2026-12-02T12:00:00.000Z");
  assert.equal(nextReview(first, "known", now).interval, 4);
  assert.equal(nextReview({ ...first, interval: 20 }, "known", now).interval, 30);
  assert.equal(nextReview(first, "learning", now).interval, 1);
  assert.equal(nextReview(undefined, "learning", now).due, "2026-12-01T12:00:00.000Z");
});

test("new and expired cards are due, future cards are hidden", () => {
  const study = { deck: { name: "Notes", unit: "page", complete: true, cards: [1, 2, 3].map((id) => ({ id, front: "Q", back: "A", from: 1, to: 1 })) }, reviews: { 2: { interval: 2, due: "2026-12-02T12:00:00.000Z", last: "known" }, 3: { interval: 1, due: "2026-11-29T12:00:00.000Z", last: "learning" } } } as SavedStudy;
  assert.deepEqual(dueCards(study, Date.parse("2026-11-30T12:00:00.000Z")).map((card) => card.id), [1, 3]);
});
