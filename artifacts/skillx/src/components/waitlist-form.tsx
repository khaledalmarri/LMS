import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRegisterWaitlist, type WaitlistInput } from "@workspace/api-client-react";
import { PiArrowRightBold, PiCheckBold, PiArrowClockwiseBold } from "react-icons/pi";
import { Fenn } from "@/components/brand";
import { visitor, recordLandingVisit } from "@/lib/visits";

const GOALS = ["AI Engineer", "Data Analyst", "Data Scientist", "Cybersecurity Analyst", "Project Manager", "Business Analyst", "Other"] as const;

const schema = z
  .object({
    fullName: z.string().trim().min(2, "Could you tell us your name? At least 2 letters.").max(120, "That name is a little long for us."),
    email: z.string().trim().min(1, "We need an email to reach you.").email("That email looks a bit off. Mind checking it?").max(254),
    careerGoal: z.enum(GOALS, { error: "Pick your X so Fenn knows where to go." }),
    otherGoal: z.string().trim().max(150, "Keep it under 150 characters, please."),
    consent: z.boolean().refine((v) => v, "Please tick this so we are allowed to contact you."),
    website: z.string(),
    phone: z.string().trim().max(30).refine(v => !v || /^\+?[\d\s().-]{7,30}$/.test(v), "Check your phone number, including the country code."),
    situation: z.enum(["", "Student", "Working full time", "Working part time", "Between jobs", "Other"]),
    studyHours: z.enum(["", "1-2", "3-5", "6-10", "10+"]),
    preferredFeature: z.enum(["", "Roadmap", "Course finder", "AI study workspace", "Progress tracking"]),
    pilot: z.enum(["", "Yes", "Maybe", "No"]),
    country: z.string().trim().max(100),
    note: z.string().trim().max(2000),
  })
  .superRefine((v, ctx) => {
    if (v.careerGoal === "Other" && v.otherGoal.length < 2)
      ctx.addIssue({ code: "custom", path: ["otherGoal"], message: "Tell us which career you have in mind." });
  });
type FormValues = z.infer<typeof schema>;
type Done = { kind: "registered" | "duplicate"; goal: string };

function Err({ msg, id }: { msg?: string; id: string }) {
  if (!msg) return null;
  return <p id={id} role="alert" className="mt-1.5 text-[15px] font-semibold text-terra-dark" data-testid={`error-${id}`}>{msg}</p>;
}

const CONFETTI = Array.from({ length: 26 }, (_, i) => {
  const a = (i / 26) * Math.PI * 2 + (i % 3) * 0.2;
  const d = 140 + ((i * 37) % 120);
  return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8 - 60, r: ((i * 53) % 340) - 170, s: 0.7 + ((i * 7) % 6) / 10, delay: (i % 5) * 40 };
});

function XConfetti() {
  return (
    <div className="pointer-events-none absolute left-1/2 top-[34%] z-20" aria-hidden="true">
      {CONFETTI.map((c, i) => (
        <span key={i} className="x-confetti" style={{ ["--x" as string]: `${c.x}px`, ["--y" as string]: `${c.y}px`, ["--r" as string]: `${c.r}deg`, ["--s" as string]: c.s, animationDelay: `${c.delay}ms` }} />
      ))}
    </div>
  );
}

export function WaitlistForm({ onFirstFocus }: { onFirstFocus?: () => void } = {}) {
  const [done, setDone] = useState<Done | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const register = useRegisterWaitlist();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: "", email: "", careerGoal: undefined as unknown as FormValues["careerGoal"], otherGoal: "", consent: false, website: "",
      phone: "", situation: "", studyHours: "", preferredFeature: "", pilot: "", country: "", note: "",
    },
  });
  const { formState: { errors }, watch } = form;
  const goal = watch("careerGoal");

  const onSubmit = async (v: FormValues) => {
    setServerError(null);
    try { await recordLandingVisit(); } catch {
      setServerError("Connection interrupted. Please try again."); return;
    }
    const data = {
      ...v,
      otherGoal: v.careerGoal === "Other" ? v.otherGoal : "",
      ...visitor(),
    } satisfies WaitlistInput;
    register.mutate(
      { data },
      {
        onSuccess: (res) => {
          setDone({ kind: res.status, goal: res.careerGoal || (v.careerGoal === "Other" ? v.otherGoal : v.careerGoal) });
          requestAnimationFrame(() => document.getElementById("join")?.scrollIntoView({ block: "start" }));
        },
        onError: (err) => {
          const e = err as unknown as { status?: number; data?: { error?: string; fields?: Record<string, string> } };
          const fields = e?.data?.fields;
          if (fields) {
            Object.entries(fields).forEach(([k, m]) => form.setError(k as keyof FormValues, { message: m }));
          }
          if (e?.status === 429) setServerError("Whoa, lots of tries in a short time. Take a breath and try again in a few minutes.");
          else setServerError(e?.data?.error || "Something went wrong, please try again");
        },
      },
    );
  };

  if (done) {
    const dup = done.kind === "duplicate";
    return (
      <div className="flip-stage">
      <div className="sx-card glow-card flip-in relative overflow-hidden px-6 py-10 text-center sm:px-12" role="status" aria-live="polite" data-testid={`status-${done.kind}`}>
        {!dup && <XConfetti />}
        <Fenn pose={dup ? "sitting" : "happy"} className="mx-auto w-40 sm:w-48" eager />
        {dup ? (
          <>
            <h3 className="mt-4 text-3xl font-black">Looks like you're already on the list.</h3>
            <p className="mx-auto mt-3 max-w-md">Good news: your spot is safe and Fenn remembers you. We'll be in touch soon.</p>
          </>
        ) : (
          <>
            <h3 className="mt-4 text-3xl font-black sm:text-4xl">You're on the list!</h3>
            <p className="mt-3 text-lg">
              Your X: <span className="rounded-full bg-peach px-3 py-1 font-display font-extrabold text-terra-dark" data-testid="text-registered-goal">{done.goal}</span>
            </p>
            <p className="mt-3">We'll be in touch soon.</p>
          </>
        )}
        <button type="button" className="sx-ghost mt-6" onClick={() => { setDone(null); form.reset(); register.reset(); }} data-testid="button-register-another">
          <PiArrowClockwiseBold /> Register someone else
        </button>
      </div>
      </div>
    );
  }

  const r = form.register;
  return (
    <form onSubmit={form.handleSubmit(onSubmit, (issues) => {
      const field = document.querySelector<HTMLElement>(`[name="${Object.keys(issues)[0]}"]`);
      field?.closest("details")?.setAttribute("open", "");
      field?.scrollIntoView({ block: "center", behavior: "auto" });
      field?.focus({ preventScroll: true });
    })} noValidate className="sx-card glow-card space-y-6 p-6 sm:p-10" data-testid="form-waitlist">
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="fullName" className="sx-label">Full name <span className="text-terra">*</span></label>
          <input id="fullName" required maxLength={120} autoComplete="name" className="sx-input" aria-invalid={!!errors.fullName} aria-describedby="err-name" {...r("fullName")} onFocus={onFirstFocus} data-testid="input-fullname" />
          <Err id="err-name" msg={errors.fullName?.message} />
        </div>
        <div>
          <label htmlFor="email" className="sx-label">Email <span className="text-terra">*</span></label>
          <input id="email" required maxLength={254} type="email" autoComplete="email" inputMode="email" className="sx-input" aria-invalid={!!errors.email} aria-describedby="err-email" {...r("email")} data-testid="input-email" />
          <Err id="err-email" msg={errors.email?.message} />
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="careerGoal" className="sx-label">Your X: career goal <span className="text-terra">*</span></label>
          <select id="careerGoal" required className="sx-input" defaultValue="" aria-invalid={!!errors.careerGoal} aria-describedby="err-goal" {...r("careerGoal")} data-testid="select-career-goal">
            <option value="" disabled>Choose your destination</option>
            {GOALS.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <Err id="err-goal" msg={errors.careerGoal?.message} />
        </div>
        {goal === "Other" && (
          <div className="pop">
            <label htmlFor="otherGoal" className="sx-label">Which career? <span className="text-terra">*</span></label>
            <input id="otherGoal" required maxLength={150} className="sx-input" placeholder="e.g. UX Researcher" aria-invalid={!!errors.otherGoal} aria-describedby="err-other" {...r("otherGoal")} data-testid="input-other-goal" />
            <Err id="err-other" msg={errors.otherGoal?.message} />
          </div>
        )}
      </div>

      <details className="rounded-2xl border border-sand/60 p-4">
        <summary className="min-h-11 cursor-pointer font-semibold text-ink">Add more details (optional)</summary>
        <div className="grid gap-5 pt-3 sm:grid-cols-2">
          <div><label htmlFor="phone" className="sx-label">Phone (optional)</label>
            <input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+971…" className="sx-input" {...r("phone")} aria-describedby="err-phone" />
            <Err id="err-phone" msg={errors.phone?.message} /></div>
          <div><label htmlFor="country" className="sx-label">Country</label><input id="country" className="sx-input" autoComplete="country-name" maxLength={100} {...r("country")} /></div>
          {([
            ["situation", "Current situation", ["Student", "Working full time", "Working part time", "Between jobs", "Other"]],
            ["studyHours", "Study hours per week", ["1-2", "3-5", "6-10", "10+"]],
            ["preferredFeature", "Most useful feature", ["Roadmap", "Course finder", "AI study workspace", "Progress tracking"]],
            ["pilot", "Join a free pilot?", ["Yes", "Maybe", "No"]],
          ] as const).map(([name, label, choices]) => (
            <fieldset key={name} className="sm:col-span-2"><legend className="sx-label">{label}</legend>
              <div className="flex flex-wrap gap-2">{choices.map(choice => (
                <label key={choice} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-sand/60 px-3 py-2">
                  <input type="radio" value={choice} {...r(name)} />{choice}
                </label>
              ))}</div>
            </fieldset>
          ))}
          <div className="sm:col-span-2"><label htmlFor="note" className="sx-label">Anything else?</label><textarea id="note" className="sx-input" maxLength={2000} rows={2} {...r("note")} /></div>
        </div>
      </details>

      <div aria-hidden="true" style={{ position: "absolute", clipPath: "inset(50%)", width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor="website">Website</label>
        <input id="website" tabIndex={-1} autoComplete="off" {...r("website")} />
      </div>

      <div>
        <label className="flex min-h-11 cursor-pointer items-start gap-3">
          <input type="checkbox" required className="peer sr-only" {...r("consent")} aria-describedby="err-consent" data-testid="checkbox-consent" />
          <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 border-[#E8C6A6] bg-cream text-transparent transition peer-checked:border-sage peer-checked:bg-sage peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-sand">
            <PiCheckBold className="h-4 w-4" />
          </span>
          <span className="font-semibold text-ink">I agree to be contacted about SkillX <span className="text-terra">*</span></span>
        </label>
        <Err id="err-consent" msg={errors.consent?.message} />
      </div>

      {serverError && (
        <div role="alert" className="rounded-2xl bg-peach px-4 py-3 font-semibold text-terra-dark" data-testid="error-server">{serverError}</div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="sx-btn text-lg" disabled={register.isPending} data-testid="button-submit-waitlist">
          {register.isPending ? "Joining..." : <>Claim my spot <PiArrowRightBold /></>}
        </button>
        <span className="text-sm">Fields with <span className="text-terra">*</span> are required. No spam, ever.</span>
      </div>
    </form>
  );
}
