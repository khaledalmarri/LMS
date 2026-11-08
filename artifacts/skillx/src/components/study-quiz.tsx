import { useState } from "react";
import type { StudyQuestion } from "@workspace/api-client-react";
import { PiCheckBold, PiXBold, PiArrowCounterClockwiseBold } from "react-icons/pi";

export function StudyQuiz({ questions, onComplete, onPage }: {
  questions: StudyQuestion[];
  onComplete: (score: number) => void;
  onPage: (page: number) => void;
}) {
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [submitted, setSubmitted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const answered = answers.filter((a) => a !== null).length;
  const score = answers.reduce<number>((n, a, i) => n + (a === questions[i].correctIndex ? 1 : 0), 0);

  const submit = () => {
    if (answered < questions.length) return;
    setSubmitted(true);
    onComplete(score);
    requestAnimationFrame(() => document.getElementById("quiz-score")?.focus());
  };
  const retry = () => {
    setAnswers(questions.map(() => null));
    setSubmitted(false);
    setAttempt((a) => a + 1);
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-5" data-testid="form-quiz">
      {submitted && (
        <div id="quiz-score" tabIndex={-1} role="status" className="rounded-2xl bg-peach p-5" data-testid="text-quiz-score">
          <p className="font-display text-2xl font-black text-ink">You scored {score} out of {questions.length}</p>
          <p className="mt-1">{score === questions.length ? "Every one right. Nice work." : "Check the explanations below, then try again whenever you like."}</p>
        </div>
      )}
      {questions.map((q, qi) => {
        const chosen = answers[qi];
        const right = chosen === q.correctIndex;
        return (
          <fieldset key={`${attempt}-${qi}`} className="sx-card p-5 sm:p-6" data-testid={`card-question-${qi}`}>
            <legend className="sr-only">Question {qi + 1}</legend>
            <p className="font-display text-sm font-extrabold uppercase tracking-[0.12em] text-terra">Question {qi + 1} of {questions.length}</p>
            <p className="mt-1 font-display text-lg font-extrabold text-ink" aria-hidden="true">{q.question}</p>
            <div className="mt-4 grid gap-2" role="radiogroup" aria-label={q.question}>
              {q.options.map((opt, oi) => {
                const isCorrect = submitted && oi === q.correctIndex;
                const isWrongPick = submitted && chosen === oi && !right;
                return (
                  <label key={oi} className={`quiz-opt ${chosen === oi ? "is-on" : ""} ${isCorrect ? "is-correct" : ""} ${isWrongPick ? "is-wrong" : ""}`}>
                    <input
                      type="radio" name={`q-${attempt}-${qi}`} value={oi} checked={chosen === oi} disabled={submitted}
                      onChange={() => setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))}
                      data-testid={`radio-q${qi}-opt${oi}`}
                    />
                    <span className="flex-1">{opt}</span>
                    {isCorrect && <span className="inline-flex items-center gap-1 font-display text-sm font-extrabold text-[#4F6B41]"><PiCheckBold aria-hidden="true" /> Correct answer</span>}
                    {isWrongPick && <span className="inline-flex items-center gap-1 font-display text-sm font-extrabold text-terra-dark"><PiXBold aria-hidden="true" /> Your answer</span>}
                  </label>
                );
              })}
            </div>
            {submitted && (
              <div className="mt-4 rounded-xl bg-cream p-4" data-testid={`text-explanation-${qi}`}>
                <p className="font-display font-extrabold text-ink">{right ? "Correct." : `Not quite. The answer is: ${q.options[q.correctIndex]}`}</p>
                <p className="mt-1">{q.explanation}</p>
                <button type="button" onClick={() => onPage(q.page)} className="sx-ghost mt-1 !px-0 !py-1 underline underline-offset-4" data-testid={`button-question-page-${qi}`}>See page {q.page}</button>
              </div>
            )}
          </fieldset>
        );
      })}
      <div className="flex flex-wrap items-center gap-3">
        {!submitted ? (
          <>
            <button type="submit" className="sx-btn" disabled={answered < questions.length} aria-describedby="quiz-progress" data-testid="button-submit-quiz">Submit answers</button>
            <p id="quiz-progress" className="m-0 text-base" aria-live="polite">{answered} of {questions.length} answered{answered < questions.length ? ". Answer all to see results." : ""}</p>
          </>
        ) : (
          <button type="button" className="sx-btn" onClick={retry} data-testid="button-retry-quiz"><PiArrowCounterClockwiseBold aria-hidden="true" /> Try again</button>
        )}
      </div>
    </form>
  );
}
