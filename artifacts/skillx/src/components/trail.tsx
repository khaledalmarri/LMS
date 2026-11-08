import type { IconType } from "react-icons";
import { Fenn } from "@/components/brand";

export type Step = { icon: IconType; title: string; body: string };

export function Trail({ steps }: { steps: Step[] }) {
  return (
    <section id="how" data-tod="noon" data-sky-to="noon" className="tod-noon relative py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex items-center justify-between gap-6">
          <div className="max-w-2xl">
            <p className="font-display text-sm font-extrabold uppercase tracking-[0.14em] text-terra">How it works</p>
            <h2 className="mt-2 text-[2rem] font-black leading-tight sm:text-4xl">Five stops from here to your X.</h2>
            <p className="mt-3 text-lg">A path into AI or data that fits around your working week.</p>
          </div>
          <Fenn pose="curious" className="hidden w-24 shrink-0 sm:block" />
        </div>
        <ol className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step.title} className={`sx-card p-5 ${i === steps.length - 1 ? "sm:col-span-2 lg:col-span-1" : ""}`} data-testid={`step-${i}`}>
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-terra font-display text-sm font-black text-cream">{i + 1}</span>
                <h3 className="text-lg font-extrabold leading-snug">{step.title}</h3>
                <step.icon className="ml-auto h-5 w-5 shrink-0 text-terra" aria-hidden="true" />
              </div>
              <p className="mt-3 text-[16px] leading-relaxed">{step.body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-6 text-center"><a href="#join" className="sx-btn">Join the waitlist</a></div>
      </div>
    </section>
  );
}
