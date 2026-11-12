import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import {
  PiClockDuotone, PiCompassDuotone, PiFoldersDuotone, PiSealCheckDuotone, PiBookOpenDuotone,
  PiTargetDuotone, PiPathDuotone, PiCertificateDuotone, PiUploadSimpleDuotone, PiFlagDuotone,
  PiBrainDuotone, PiMagnifyingGlassDuotone, PiChatCircleDotsDuotone, PiLockKeyDuotone, PiTrashDuotone,
  PiFileTextDuotone, PiShieldCheckDuotone, PiCaretDownBold, PiArrowRightBold, PiCheckBold, PiEnvelopeSimpleDuotone,
} from "react-icons/pi";
import * as Accordion from "@radix-ui/react-accordion";
import { Logo, Fenn, Reveal, TiltCard } from "@/components/brand";
import { FennIdle } from "@/components/fenn-idle";
import { DuneLayers, SkyStack, Stars, Sun } from "@/components/scenery";
import { Trail } from "@/components/trail";
import { RoadmapDemo } from "@/components/roadmap-demo";
import { DeferredWaitlist } from "@/components/deferred-waitlist";
import { SamplePlan } from "@/components/sample-plan";
import { useJourney } from "@/lib/journey";

const PROBLEMS = [
  { icon: PiClockDuotone, title: "No time", body: "Work, classes, family or a busy day. Studying should fit the time you actually have." },
  { icon: PiCompassDuotone, title: "No clear direction", body: "You know what you want to learn, but not which ideas to focus on first." },
  { icon: PiFoldersDuotone, title: "Scattered resources", body: "Courses and materials spread across a dozen tabs and sites." },
  { icon: PiSealCheckDuotone, title: "Hard to trust courses", body: "Is it a recognised qualification or a weak one? It is hard to tell." },
  { icon: PiBookOpenDuotone, title: "Passive learning", body: "Watching videos and reading PDFs does not always turn into real understanding." },
];
const STEPS = [
  { icon: PiTargetDuotone, title: "Choose your X", body: "A subject, an exam or a new career." },
  { icon: PiPathDuotone, title: "Get your roadmap", body: "A plan built around the hours in your week." },
  { icon: PiCertificateDuotone, title: "Find trusted courses", body: "Courses with clearly labelled credentials." },
  { icon: PiUploadSimpleDuotone, title: "Study with AI", body: "Summaries, sourced answers and quizzes." },
  { icon: PiFlagDuotone, title: "Track your progress", body: "See what you've learned and what's next." },
];
const FEATURES = [
  { icon: PiBrainDuotone, title: "Ask Fenn", body: "Summarize PDFs or slides and ask follow-up questions on your device.", tint: "#F8DFC9" },
  { icon: PiPathDuotone, title: "Personal roadmap", body: "A plan built around your schedule.", tint: "#F6DDA8" },
  { icon: PiMagnifyingGlassDuotone, title: "Course finder", body: "Compare courses and credentials.", tint: "#EFD9B8" },
  { icon: PiChatCircleDotsDuotone, title: "AI study workspace", body: "Make your evening study time count.", tint: "#F8DFC9" },
];
const PRIVACY = [
  { icon: PiLockKeyDuotone, text: "Files attached to Ask Fenn stay on your device." },
  { icon: PiTrashDuotone, text: "Close or refresh the page to clear your local conversation." },
  { icon: PiFileTextDuotone, text: "Attach a PDF or PowerPoint and ask questions about your lesson." },
  { icon: PiShieldCheckDuotone, text: "We never call a course \"certified\" unless it is." },
];
const FAQ = [
  ["What is SkillX?", "An early-stage student startup for anyone learning any subject with limited time. Ask Fenn is open now; the full platform is coming to pilot users first."],
  ["Is it free?", "A free basic version is planned. Pilot users will try it free; we'll explain any paid extras first."],
  ["Which course providers?", "We plan to include recognised providers and label credentials clearly. No partnerships have been announced."],
  ["Is my data private?", "We use your waitlist details to contact you about SkillX early access. We do not sell your data."],
  ["When can I use it?", "Pilot users will get access first. Join the waitlist to hear when there's something to try."],
];
const CHECKLIST = [
  ["Complete Excel fundamentals", true],
  ["Study SQL introduction", true],
  ["Upload lecture PDF and generate summary", false],
  ["Take a 10-question quiz", false],
] as const;

function SectionHead({ eyebrow, title, sub, center = true, night = false }: { eyebrow: string; title: string; sub?: string; center?: boolean; night?: boolean }) {
  return (
    <Reveal className={`${center ? "mx-auto text-center" : ""} max-w-2xl`}>
      <p className={`font-display text-sm font-extrabold uppercase tracking-[0.14em] ${night ? "text-amber" : "text-terra"}`}>{eyebrow}</p>
      <h2 className={`mt-2 text-[2rem] font-black leading-tight sm:text-5xl ${night ? "!text-cream" : ""}`}>{title}</h2>
      {sub && <p className={`mt-4 text-lg ${night ? "text-cream/85" : ""}`}>{sub}</p>}
    </Reveal>
  );
}

function TopBar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const outside = (e: PointerEvent) => { if (!headerRef.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); toggleRef.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, []);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header ref={headerRef} data-topbar data-scrolled={scrolled || open} className="topbar fixed inset-x-0 top-0 z-50">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-8" aria-label="Main">
        <a href="#top" aria-label="SkillX home" data-testid="link-logo" className="topbar-logo"><Logo size={34} /></a>
        <div className="hidden items-center gap-1 md:flex">
          {[["How it works", "#how"], ["Features", "#features"], ["Join", "#join"]].map(([l, h]) => (
            <a key={h} href={h} className="sx-ghost nav-link !py-2 !text-[16px]" data-testid={`link-nav-${l.toLowerCase().replace(/ /g, "-")}`}>{l}</a>
          ))}
          <Link href="/login" className="sx-ghost nav-link !py-2 !text-[16px]">Sign in</Link>
        </div>
        <div className="flex items-center gap-1">
          <a href="#join" onClick={() => setOpen(false)} className="sx-btn !px-3 !py-2.5 text-[15px] sm:!px-5" data-testid="button-nav-join">Join the waitlist</a>
          <button ref={toggleRef} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)} className="grid h-11 w-11 place-items-center rounded-xl text-ink md:hidden">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d={open ? "M6 6l12 12M18 6L6 18" : "M4 6h16M4 12h16M4 18h16"} /></svg>
          </button>
        </div>
      </nav>
      {open && <nav id="mobile-menu" aria-label="Mobile" className="grid border-t border-sand/50 bg-cream px-5 pb-4 md:hidden">
        <Link href="/?ask=fenn" onClick={() => setOpen(false)} className="sx-ghost min-h-11">Ask Fenn</Link>
        <Link href="/login" onClick={() => setOpen(false)} className="sx-ghost min-h-11">Sign in</Link>
        {[["How it works", "#how"], ["Features", "#features"], ["Join the waitlist", "#join"]].map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)} className="sx-ghost min-h-11">{label}</a>)}
      </nav>}
    </header>
  );
}

function Hero({ onSample, sampleOpen }: { onSample: () => void; sampleOpen: boolean }) {
  return (
    <section data-hero data-tod="dawn" className="tod-dawn relative h-[100dvh] min-h-[620px] overflow-hidden">
      <div data-hero-scene className="absolute inset-0">
        <div className="sky-hero-gold absolute inset-0 opacity-0" data-hero-gold aria-hidden="true" />
        <div className="hero-tilt absolute inset-[-3%]" data-hero-tilt>
          <div className="hero-haze" aria-hidden="true" />
          <div data-sun className="absolute bottom-[30%] left-[52%] w-[clamp(220px,34vw,520px)] md:left-[58%]"><Sun className="!static !w-full" /></div>
          <DuneLayers />
          <div className="absolute bottom-[9%] right-[6%] z-10 w-[clamp(170px,26vw,400px)] md:right-[10%]">
            <span className="fenn-shadow fenn-shadow-hero" data-fenn-shadow aria-hidden="true" />
            <div data-fenn-jump className="relative">
              <div data-bubble className="sx-bubble tail-bl hidden md:block absolute -left-6 -top-16 z-10 max-w-[220px] text-[16px] sm:-left-24 sm:-top-14 sm:text-[17px]">Hi! What are you learning today?</div>
              <FennIdle eager />
            </div>
          </div>
        </div>
        <div className="relative z-20 mx-auto max-w-6xl px-5 pt-28 sm:px-8 md:pt-36" data-hero-copy>
          <p className="inline-flex items-center gap-2 rounded-full bg-cream/80 px-4 py-1.5 font-display text-sm font-bold text-ink shadow-sm backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-amber" /> Study tool open to everyone, no account
          </p>
          <p className="mt-5 font-display text-sm font-extrabold">Pick your <span className="inline-block text-terra" data-x-glyph>X</span>. Any subject. We'll map the way.</p>
          <h1 className="hero-promise mt-3 font-black">Short on time? Learn any subject in the hours you actually have.</h1>
          <p className="mt-5 max-w-md text-lg text-ink/80 sm:text-xl">
            Students, parents, career changers, the curious: attach a PDF or PowerPoint, get a clear summary, and ask questions about the lesson.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href="/?ask=fenn" className="sx-btn text-lg" data-testid="button-hero-study">Ask Fenn <PiArrowRightBold aria-hidden="true" /></Link>
            <button type="button" onClick={onSample} aria-expanded={sampleOpen} aria-controls="sample-plan" className="sx-ghost text-lg" data-testid="button-sample-plan">Try a sample plan</button>
            <a href="#join" className="sx-ghost text-lg" data-testid="button-hero-join">Join the waitlist</a>
          </div>
          <div className="sx-bubble tail-bl ml-auto mt-6 max-w-[190px] text-base md:hidden">Hi! What are you learning today?</div>
        </div>
      </div>
      {/* portal: the X flies toward the viewer */}
      <div className="hero-h pointer-events-none absolute left-1/2 top-1/2 z-30" aria-hidden="true">
        <div data-portal className="portal-x opacity-0"><span /><span /></div>
      </div>
      <div data-portal-wash className="pointer-events-none absolute inset-0 z-30 bg-terra opacity-0" aria-hidden="true" />
    </section>
  );
}

export default function Home() {
  const [sampleOpen, setSampleOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const thinkRef = useRef<HTMLDivElement>(null);
  useJourney(root);
  const hop = () => {
    const n = thinkRef.current;
    if (!n) return;
    n.classList.remove("hop");
    void n.offsetWidth;
    n.classList.add("hop");
  };

  return (
    <div id="top" ref={root} className="relative overflow-x-clip">
      <SkyStack />
      <TopBar />
      <Hero sampleOpen={sampleOpen} onSample={() => {
        setSampleOpen(true);
        document.getElementById("sample-plan-title")?.focus();
        document.getElementById("sample-plan-title")?.scrollIntoView({ block: "start" });
      }} />
      {sampleOpen && <SamplePlan />}

      {/* MORNING: demo + problems */}
      <section data-tod="morning" data-sky-to="morning" className="tod-morning relative pb-20 pt-16 sm:pb-28">
        <div className="mx-auto max-w-4xl px-5 sm:px-8">
          <Reveal><RoadmapDemo /></Reveal>
        </div>
      </section>

      <Trail steps={STEPS} />

      {/* MEET FENN */}
      <section data-tod="noon" className="tod-noon relative py-20 sm:py-28">
        <div className="mx-auto grid max-w-5xl items-center gap-10 px-5 sm:px-8 md:grid-cols-[.8fr_1.2fr]">
          <div data-parallax="30" className="relative mx-auto w-[min(70vw,320px)]"><span className="fenn-shadow fenn-shadow-seated" aria-hidden="true" /><FennIdle /></div>
          <SectionHead center={false} eyebrow="Meet Fenn" title="Your friendly guide." sub="Fenn helps you find your next learning step, whatever you are studying." />
        </div>
      </section>

      {/* AFTERNOON: features */}
      <section id="features" data-tod="afternoon" data-sky-to="afternoon" className="tod-afternoon relative py-20 sm:py-28">
        <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
          <SectionHead eyebrow="Features" title="Four tools to keep you moving." />
          <div className="mt-12 grid gap-6 md:grid-cols-2" style={{ perspective: 1200 }}>
            {FEATURES.map((f, i) => (
              <div key={f.title} data-float>
                <TiltCard className="flex h-full gap-5 p-6 sm:p-8" testId={`card-feature-${i}`}>
                  <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[22px]" style={{ background: f.tint }}><f.icon className="h-9 w-9 text-terra" /></span>
                  <div>
                    <h3 className="text-2xl font-extrabold">{f.title}</h3>
                    <p className="mt-2">{f.body}</p>
                  </div>
                </TiltCard>
              </div>
            ))}
          </div>
          <div className="mt-6 text-center"><a href="#join" className="sx-btn">Join the waitlist <PiArrowRightBold /></a></div>
        </div>
      </section>

      {/* DASHBOARD */}
      <section data-tod="afternoon" className="tod-afternoon relative py-20 sm:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 sm:px-8 md:grid-cols-[.9fr_1.1fr]">
          <div>
            <SectionHead center={false} eyebrow="A peek at your dashboard" title="Always know your next best step." sub="One calm screen: where you are, where you are going, and what to do this week. Nothing to chase." />
            <div className="mt-8 hidden w-[min(100%,380px)] md:block" data-parallax="24"><Fenn pose="lying" /></div>
          </div>
          <div style={{ perspective: 1200 }}>
            <div data-dash className="sx-card dash-screen relative p-6 sm:p-8" data-testid="card-dashboard-preview">
              <span className="absolute -top-3 right-6 rounded-full bg-amber px-3 py-1 font-display text-sm font-extrabold text-ink" data-testid="badge-dashboard-illustrative">Illustrative</span>
              <div className="flex flex-wrap gap-3">
                <div className="flex-1 rounded-2xl bg-cream p-4">
                  <p className="text-sm">Your X</p>
                  <p className="font-display text-xl font-black text-ink">Data Analyst</p>
                </div>
                <div className="flex-1 rounded-2xl bg-cream p-4">
                  <p className="text-sm">Study time</p>
                  <p className="font-display text-xl font-black text-ink">5 hours / week</p>
                </div>
              </div>
              <div className="mt-6">
                <div className="flex justify-between font-display font-bold text-ink"><span>Roadmap progress</span><span className="text-terra">35%</span></div>
                <div className="mt-2 h-4 overflow-hidden rounded-full bg-dune" role="progressbar" aria-valuenow={35} aria-valuemin={0} aria-valuemax={100} aria-label="Roadmap progress">
                  <div className="h-full w-[35%]"><div data-progress className="h-full w-full rounded-full bg-gradient-to-r from-amber to-terra" /></div>
                </div>
              </div>
              <h3 className="mt-7 text-lg font-extrabold">This week's plan</h3>
              <ul className="mt-3 space-y-2.5">
                {CHECKLIST.map(([t, ok]) => (
                  <li key={t} className="flex items-center gap-3 rounded-xl px-2 py-1.5">
                    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 ${ok ? "border-terra bg-terra text-cream" : "border-[#DDB98F] bg-cream"}`} {...(ok ? { "data-tick": true } : {})}>{ok && <PiCheckBold className="h-4 w-4" />}</span>
                    <span className={ok ? "text-body line-through decoration-terra/60" : "font-semibold text-ink"} {...(ok ? { "data-tick-text": true } : {})}>{t}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="mx-auto mt-6 w-[min(80%,300px)] md:hidden"><Fenn pose="lying" /></div>
          </div>
        </div>
      </section>

      {/* PRIVACY */}
      <section data-tod="afternoon" className="tod-afternoon relative py-20 sm:py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 sm:px-8 md:grid-cols-[1.3fr_.7fr]">
          <div>
            <SectionHead center={false} eyebrow="Your stuff stays yours" title="Your notes. Your files. Your call." />
            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {PRIVACY.map((p, i) => (
                <Reveal key={p.text} delay={i * 70}>
                  <div className="flex h-full items-center gap-4 rounded-2xl bg-cream/80 p-5 shadow-[0_10px_30px_-18px_rgba(120,60,30,.5)] backdrop-blur-sm">
                    <p.icon className="h-9 w-9 shrink-0 text-terra" />
                    <p className="m-0 font-semibold text-ink">{p.text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
          <div data-parallax="36" className="mx-auto w-[min(72vw,340px)]"><Fenn pose="rolling" /></div>
        </div>
      </section>

      {/* NIGHT: faq */}
      <section data-join-section data-tod="dusk" data-sky-to="dusk" className="tod-dusk relative overflow-hidden py-20 sm:py-28">
        <div data-dusk-sun className="pointer-events-none absolute left-[-3%] top-[8%] w-[clamp(150px,20vw,280px)]" aria-hidden="true"><Sun className="sun-dusk !static !w-full" /></div>
        <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
          <div id="join" data-join-heading><SectionHead eyebrow="Join the waitlist" title="Claim your spot" sub="Be first to hear about the pilot." /></div>
          <div className="mt-6 grid items-end gap-6 lg:grid-cols-[1fr_250px]">
            <Reveal><DeferredWaitlist onFirstFocus={hop} /></Reveal>
            <div ref={thinkRef} className="join-fenn mx-auto w-28 lg:mb-10 lg:w-full" onAnimationEnd={(e) => e.currentTarget.classList.remove("hop")}>
              <Fenn pose="thinking" className="w-full" />
            </div>
          </div>
          <p className="mt-4 max-w-2xl text-base">We collect your details to contact you about SkillX early access. To ask us to remove them, <a className="font-bold underline underline-offset-4" href="mailto:contact@skillx.ai">email contact@skillx.ai</a>.</p>
        </div>
      </section>

      <section data-faq data-tod="night" data-sky-to="night" className="tod-night night relative overflow-hidden py-20 sm:py-24">
        <Stars className="rm-only" />
        <div className="relative mx-auto max-w-3xl px-5 sm:px-8">
          <SectionHead night eyebrow="Questions" title="Honest answers" />
          <div className="faq-peek-stage">
          <div className="faq-peek" aria-hidden="true"><Fenn pose="peeking" shadow={false} /></div>
          <Accordion.Root type="single" collapsible className="faq relative space-y-3">
            {FAQ.map(([q, a], i) => (
              <Accordion.Item key={q} value={q} className={`sx-card relative overflow-hidden ${i === 0 ? "faq-first-card" : ""}`}>
                <Accordion.Header>
                  <Accordion.Trigger className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left font-display text-lg font-extrabold text-ink hover:text-terra focus-visible:outline focus-visible:outline-3 focus-visible:outline-amber" data-testid={`button-faq-${i}`}>
                    {q}
                    <PiCaretDownBold className="faq-caret h-5 w-5 shrink-0 text-terra transition-transform" />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                  <p className="px-6 pb-6">{a}</p>
                </Accordion.Content>
              </Accordion.Item>
            ))}
          </Accordion.Root>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer data-tod="night" className="tod-night night relative overflow-hidden pt-24">
        <Stars className="rm-only" />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-6 px-5 pb-6 text-center sm:px-8 md:flex-row md:items-end md:justify-between md:text-left">
          <div className="md:pb-16">
            <Logo light size={36} className="mx-auto md:mx-0" />
            <p className="mt-3 font-display font-bold text-cream">A student startup project</p>
            <a href="mailto:contact@skillx.ai" className="mt-1 inline-flex min-h-11 items-center gap-2 text-amber hover:text-cream" data-testid="link-contact-email">
              <PiEnvelopeSimpleDuotone className="h-5 w-5" /> contact@skillx.ai
            </a>
          </div>
          <div className="relative w-full max-w-[460px]">
            <p className="mb-2 text-sm italic text-cream/80">Fenn is resting. See you on the map.</p>
            <svg viewBox="0 0 460 120" className="fenn-resting-dune absolute bottom-0 left-[-10%] h-[42%] w-[120%]" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 120 L0 70 C 90 30 200 18 300 34 S 430 64 460 70 L460 120Z" fill="#45303A" />
              <path d="M40 50 C 120 26 220 20 300 34" stroke="#6A4A4E" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".7" />
            </svg>
            <div data-sleep className="relative mx-auto w-[66%] pb-[8%]"><Fenn pose="sleeping" /></div>
          </div>
        </div>
        <div className="relative border-t border-dashed border-cream/20 py-5 text-center text-sm text-cream/80">&copy; {new Date().getFullYear()} SkillX. Early stage. Made with care.</div>
      </footer>
    </div>
  );
}
