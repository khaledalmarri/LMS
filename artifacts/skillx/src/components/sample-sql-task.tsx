import { useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const sales = [
  { product: "Coffee", amount: 25 },
  { product: "Tea", amount: 50 },
  { product: "Juice", amount: 75 },
];
// Deliberately support only one numeric comparison, never eval user input.
function runCondition(condition: string) {
  const match = condition.trim().match(/^amount\s*(>=|<=|<>|!=|>|<|=)\s*(-?\d+(?:\.\d+)?)\s*;?$/i);
  if (!match) return null;
  const [, operator, raw] = match;
  const value = Number(raw);
  const rows = sales.filter(({ amount }) => {
    switch (operator) {
      case ">": return amount > value;
      case ">=": return amount >= value;
      case "<": return amount < value;
      case "<=": return amount <= value;
      case "=": return amount === value;
      default: return amount !== value;
    }
  });
  return { rows, correct: operator === ">" && value === 50 };
}

/** A fixed, browser-only exercise. No SQL execution service or saved progress. */
export function SampleSqlTask({ onComplete, onBack }: { onComplete: () => void; onBack: () => void }) {
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState("");
  const [completed, setCompleted] = useState(false);
  const [feedback, setFeedback] = useState<"wrong" | "correct" | "invalid" | null>(null);
  const [rows, setRows] = useState<typeof sales>([]);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    ScrollTrigger.refresh();
    if (open && heading.current) {
      heading.current.focus({ preventScroll: true });
      const top = window.scrollY + heading.current.getBoundingClientRect().top - 96;
      window.dispatchEvent(new CustomEvent("skillx:scroll-immediate", { detail: top }));
      window.scrollTo({ top, behavior: "instant" });
    }
  }, [open]);
  useEffect(() => { ScrollTrigger.refresh(); }, [feedback]);

  return (
    <div className="mt-5 rounded-xl border border-sage/40 bg-sage/10 p-4" data-testid="sample-sql-task">
      {!open ? (
        <>
          <h4 className="font-extrabold">{completed ? "First SQL task complete" : "A quick introduction to WHERE"}</h4>
          <p className="mt-2"><code>WHERE</code> keeps only the rows that match a condition.</p>
          <p className="mt-2">Example: a stationery table has a Pen at AED 5 and a Notebook at AED 15.</p>
          <code className="mt-2 block break-words text-sm">SELECT * FROM stationery WHERE amount &gt; 10;</code>
          <p className="mt-2">This returns only Notebook · AED 15, because 15 is greater than 10.</p>
          <p className="mt-2 text-sm">Your turn: filter a sales table. This first task is included in your study time.</p>
          <button type="button" className="sx-btn mt-4" onClick={() => setOpen(true)}>{completed ? "Review my SQL task" : "Start my first SQL task"}</button>
        </>
      ) : (
        <>
          <h4 ref={heading} tabIndex={-1} className="scroll-mt-24 text-xl font-extrabold">Your first SQL task</h4>
          <table className="my-4 w-full text-left">
            <caption className="mb-2 text-left font-bold">sales</caption>
            <thead><tr className="border-b border-ink/20"><th scope="col" className="py-2">product</th><th scope="col" className="py-2">amount (AED)</th></tr></thead>
            <tbody>{sales.map((sale) => (
              <tr key={sale.product} className="border-b border-ink/10"><td className="py-2">{sale.product}</td><td className="py-2">AED {sale.amount}</td></tr>
            ))}</tbody>
          </table>
          <form onSubmit={(event) => {
            event.preventDefault();
            const result = runCondition(answer);
            if (!result) { setRows([]); setFeedback("invalid"); return; }
            setRows(result.rows);
            setFeedback(result.correct ? "correct" : "wrong");
            if (result.correct) { setCompleted(true); onComplete(); }
          }}>
            <p className="mb-3 font-extrabold">Which query shows only sales above AED 50?</p>
            <label htmlFor="sql-condition" className="mb-2 block font-mono text-sm">SELECT * FROM sales WHERE</label>
            <input id="sql-condition" aria-label="SQL condition after WHERE" aria-describedby="sql-condition-help" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={100} className="sx-input w-full min-w-0 font-mono" placeholder="amount …" value={answer} onChange={(event) => { setAnswer(event.target.value); setFeedback(null); }} required />
            <p id="sql-condition-help" className="mt-2 text-sm">Enter a condition using amount, a comparison (&lt;, &gt;, &gt;=, &lt;=, =, !=), and a number.</p>
            <button type="submit" disabled={!answer.trim()} className="sx-btn mt-4 disabled:cursor-not-allowed disabled:opacity-50">Run query</button>
          </form>
          <div role="status" aria-live="polite" aria-atomic="true" className="mt-4">
            {feedback === "invalid" && <p className="font-semibold text-terra-dark">Use one condition: amount, a comparison, and a number. Enter only the part after WHERE, not a full query.</p>}
            {(feedback === "correct" || feedback === "wrong") && (
              <div className="rounded-xl border border-sage/40 bg-cream p-4" data-testid="sample-sql-results">
                <p className="text-sm font-bold">Query result</p>
                {rows.map((sale) => <p key={sale.product} className="mt-2 text-lg font-extrabold">{sale.product} · AED {sale.amount}</p>)}
                {!rows.length && <p className="mt-2">No matching rows.</p>}
                {feedback === "wrong" ? <p className="mt-3 font-semibold text-terra-dark">{rows.some((row) => row.amount === 50) ? "Tea was included. " : ""}Hint: “above 50” means strictly greater than 50, so it excludes exactly 50. Use that boundary, then run your query again.</p> : (
                  <div data-testid="sample-sql-success">
                    <p className="mt-3 font-extrabold">First SQL task complete</p>
                    <p className="mt-2 font-semibold">First task complete. You used SQL to filter a sales table.</p>
                  </div>
                )}
              </div>
            )}
          </div>
          <button type="button" className="sx-ghost mt-4" onClick={() => { setOpen(false); onBack(); }}>Back to my plan</button>
        </>
      )}
    </div>
  );
}
