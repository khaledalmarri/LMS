import { test } from "node:test";
import assert from "node:assert/strict";
import { validateLesson, validateGuide, generateStudy, StudyError, checkStudyLimit } from "./lib/study";

const lesson = { consent: true, pages: [{ page: 1, text: "Photosynthesis uses sunlight, water and carbon dioxide to produce glucose and oxygen. ".repeat(5) }] };
const guide = {
  explanation: "Plants make glucose using sunlight [p. 1].",
  keyPoints: [1, 2, 3].map(i => ({ text: `Lesson fact ${i}`, page: 1 })),
  questions: Array.from({ length: 5 }, (_, i) => ({ question: `Question ${i + 1}?`, options: ["A", "B", "C", "D"], correctIndex: i % 4, explanation: "Evidence on page 1.", page: 1 })),
};
test("lesson bounds, consent and page order", () => {
  assert.equal(validateLesson(lesson).length, 1);
  for (const bad of [
    { ...lesson, consent: false }, { ...lesson, pages: [] },
    { ...lesson, pages: [{ page: 2, text: lesson.pages[0].text }] },
    { ...lesson, pages: [{ page: 1, text: "" }] },
    { ...lesson, pages: [{ page: 1, text: "a".repeat(16001) }] },
    { ...lesson, pages: Array.from({ length: 21 }, (_, i) => ({ page: i + 1, text: lesson.pages[0].text })) },
    { ...lesson, pages: Array.from({ length: 5 }, (_, i) => ({ page: i + 1, text: "a".repeat(15000) })) },
  ]) assert.throws(() => validateLesson(bad), StudyError);
});
test("requires exactly five questions, four options and valid citations", () => {
  assert.deepEqual(validateGuide(guide, 1), guide);
  assert.throws(() => validateGuide({ ...guide, questions: guide.questions.slice(1) }, 1), StudyError);
  assert.throws(() => validateGuide({ ...guide, questions: guide.questions.map(q => ({ ...q, options: ["A", "B", "C"] })) }, 1), StudyError);
  assert.throws(() => validateGuide({ ...guide, keyPoints: [{ text: "Wrong page", page: 2 }, ...guide.keyPoints] }, 1), StudyError);
  assert.throws(() => validateGuide({ ...guide, questions: guide.questions.map(q => ({ ...q, correctIndex: 4 })) }, 1), StudyError);
  assert.throws(() => validateGuide({ ...guide, questions: guide.questions.map(q => ({ ...q, options: ["A", "A", "B", "C"] })) }, 1), StudyError);
});
test("AI pipeline uses shared limiter, private text, structured output and minimal activity", async () => {
  const keys = ["OPENAI_API_KEY", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "STUDY_RATE_LIMIT_SECRET"] as const;
  const before = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  const originalFetch = globalThis.fetch;
  Object.assign(process.env, { OPENAI_API_KEY: "test-only", SUPABASE_URL: "https://test.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "test-only", STUDY_RATE_LIMIT_SECRET: "test-only-not-a-real-secret-123456789" });
  try {
    const calls: { url: string; body: any }[] = [];
    globalThis.fetch = async (input, init) => {
      const url = String(input);
      const body = JSON.parse(String(init?.body));
      calls.push({ url, body });
      if (url.includes("consume_study_limit")) return Response.json(true);
      if (url.includes("openai.com")) return Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(guide) } }] });
      return new Response(null, { status: 201 });
    };
    assert.deepEqual(await generateStudy(lesson, "192.0.2.1"), guide);
    assert.equal(calls.length, 3);
    assert.match(calls[0].body.p_key, /^[a-f0-9]{64}$/);
    assert.equal(calls[1].body.store, false);
    assert.equal(calls[1].body.response_format.json_schema.strict, true);
    assert.equal(calls[2].body.event, "study_started");
    assert.deepEqual(Object.keys(calls[2].body).sort(), ["event", "id", "score"]);
    assert(!JSON.stringify(calls.filter(c => c.url.includes("supabase"))).includes("Photosynthesis"));
    globalThis.fetch = async () => Response.json(false);
    await assert.rejects(() => generateStudy(lesson, "192.0.2.1"), (error: any) => error.status === 429);
    globalThis.fetch = async () => { throw new Error("offline"); };
    await assert.rejects(() => checkStudyLimit("192.0.2.1", "ai"), (error: any) => error.status === 503);
    delete process.env.OPENAI_API_KEY;
    await assert.rejects(() => generateStudy(lesson, "192.0.2.1"), (error: any) => error.status === 503);
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of keys) { if (before[key] === undefined) delete process.env[key]; else process.env[key] = before[key]; }
  }
});
