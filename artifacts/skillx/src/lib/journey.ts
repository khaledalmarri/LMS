import { useEffect, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

/**
 * Drives the sunrise-to-night journey: Lenis smooth scroll, the fixed sky stack,
 * the pinned hero + X portal, the pinned horizontal trail and section reveals.
 * Only transform + opacity are ever animated.
 */
export function useJourney(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    // A bare homepage always begins with its headline, not a restored portal.
    // Keep explicit section links intact (including deferred #join navigation).
    if (!window.location.hash) {
      window.history.scrollRestoration = "manual";
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let lenis: Lenis | null = null;
    const tick = (t: number) => lenis?.raf(t * 1000);
    if (!reduce && window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches) {
      lenis = new Lenis({ duration: 1.3, smoothWheel: true, anchors: { offset: -72 } });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
    }

    const header = document.querySelector<HTMLElement>("[data-topbar]");
    const immediateScroll = (event: Event) => {
      lenis?.scrollTo((event as CustomEvent<number>).detail, { immediate: true, force: true });
    };
    const formLoaded = () => ScrollTrigger.refresh();
    const layoutRefreshed = () => window.dispatchEvent(new Event("skillx:layout-refreshed"));
    ScrollTrigger.addEventListener("refresh", layoutRefreshed);
    window.addEventListener("skillx:scroll-immediate", immediateScroll);
    window.addEventListener("skillx:join-loaded", formLoaded);
    const q = <T extends Element = HTMLElement>(s: string) => el.querySelector<T>(s);
    const qa = <T extends Element = HTMLElement>(s: string) => gsap.utils.toArray<T>(s, el);

    const timeOfDay = () => {
      qa<HTMLElement>("[data-tod]").forEach((sec) => {
        ScrollTrigger.create({
          trigger: sec, start: "top 64px", end: "bottom 64px",
          onToggle: (s) => { if (s.isActive && header) header.dataset.tod = sec.dataset.tod; },
        });
      });
    };

    const mm = gsap.matchMedia(el);
    mm.add(
      { desktop: "(min-width: 1024px)", mobile: "(max-width: 1023.98px)", reduce: "(prefers-reduced-motion: reduce)", fine: "(pointer: fine)" },
      (c) => {
        const { desktop, reduce: rm, fine } = c.conditions as Record<string, boolean>;
        if (rm) { timeOfDay(); return; }
        const k = desktop ? 1 : 0.5;
        const cleanups: (() => void)[] = [];

        /* ---------- HERO: sunrise + jump + portal ---------- */
        const hero = q("[data-hero]");
        const glyph = q("[data-x-glyph]");
        const portal = q("[data-portal]");
        if (hero && glyph && portal) {
          // Readable copy must not retain a faded state after breakpoint changes.
          gsap.set("[data-hero-copy]", { opacity: 1 });
          gsap.set(portal, { opacity: 0, scale: 1 });
          gsap.set("[data-portal-wash]", { opacity: 0 });
          const off = () => {
            const g = glyph.getBoundingClientRect();
            const h = hero.getBoundingClientRect();
            return { x: g.left + g.width / 2 - (h.left + h.width / 2), y: g.top + g.height / 2 - (h.top + h.height / 2) };
          };
          const tl = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: { trigger: hero, start: "top top", end: desktop ? "+=170%" : "bottom top", pin: !!desktop, scrub: desktop ? 1.2 : true, invalidateOnRefresh: true },
          });
          tl.to("[data-sun]", { yPercent: -70 * k - 20, scale: 1.12, duration: 0.7 }, 0)
            .to("[data-hero-gold]", { opacity: 1, duration: 0.6 }, 0)
            .to("[data-dune]", { y: (i: number) => i * 26 * k, scale: (i: number) => 1 + i * 0.035 * k, transformOrigin: "50% 100%", duration: 0.7 }, 0)
            .to("[data-fenn-jump]", { y: -70 * k, scale: 1 + 0.2 * k, duration: 0.55, ease: "sine.inOut" }, 0.05)
            .to("[data-fenn-shadow]", { scale: 0.7, opacity: 0.55, duration: 0.55 }, 0.05)
            .to("[data-bubble]", { opacity: 0, y: -20, duration: 0.2 }, 0.15)
            .fromTo("[data-hero-copy]", { y: 0 }, { y: -90 * k, duration: 0.35 }, 0.25)
            .set(glyph, { opacity: 0 }, 0.58)
            .fromTo(portal, { opacity: 0, scale: 1, x: () => off().x, y: () => off().y }, { opacity: 1, duration: 0.02 }, 0.57)
            .to(portal, { scale: desktop ? 95 : 70, x: 0, y: 0, ease: "power2.in", duration: 0.3 }, 0.6)
            .to("[data-portal-wash]", { opacity: 1, duration: 0.06 }, 0.84)
            .to([portal, "[data-portal-wash]"], { opacity: 0, duration: 0.08 }, 0.92);

          if (desktop && fine) {
            const scene = q("[data-hero-tilt]");
            if (scene) {
              const rx = gsap.quickTo(scene, "rotationX", { duration: 1.4, ease: "power3" });
              const ry = gsap.quickTo(scene, "rotationY", { duration: 1.4, ease: "power3" });
              const onMove = (e: PointerEvent) => {
                ry((e.clientX / window.innerWidth - 0.5) * 12);
                rx(-(e.clientY / window.innerHeight - 0.5) * 8);
              };
              window.addEventListener("pointermove", onMove, { passive: true });
              cleanups.push(() => window.removeEventListener("pointermove", onMove));
            }
          }
        }

        /* ---------- HOW: horizontal journey (desktop) / vertical (mobile) ---------- */
        const trail = q("[data-trail]");
        const track = q("[data-track]");
        if (desktop && trail && track) {
          const dist = () => track.scrollWidth - window.innerWidth;
          const st = { trigger: trail, start: "top top", end: () => `+=${dist()}`, scrub: 1, invalidateOnRefresh: true };
          const fenn = q("[data-trail-fenn]");
          const bob = fenn ? gsap.quickSetter(fenn, "y", "px") : null;
          const move = gsap.to(track, {
            x: () => -dist(), ease: "none",
            scrollTrigger: { ...st, pin: true, onUpdate: (s) => bob?.(Math.sin(s.progress * Math.PI * 9) * 12 - Math.abs(Math.sin(s.progress * Math.PI * 18)) * 10) },
          });
          gsap.to("[data-trail-far]", { x: () => -dist() * 0.3, ease: "none", scrollTrigger: st });
          gsap.to("[data-trail-near]", { x: () => -dist() * 1.3, ease: "none", scrollTrigger: st });
          gsap.fromTo("[data-trail-mask]",
            { scaleX: () => (window.innerWidth * 0.52) / track.scrollWidth },
            { scaleX: () => (dist() + window.innerWidth * 0.52) / track.scrollWidth, ease: "none", transformOrigin: "0% 50%", scrollTrigger: st });
          qa<HTMLElement>("[data-step]").forEach((s) => {
            gsap.from(s, {
              rotationY: -85, opacity: 0, y: 30, transformOrigin: "0% 100%", duration: 1.1, ease: "back.out(1.3)",
              scrollTrigger: { trigger: s, containerAnimation: move, start: "left 60%", toggleActions: "play none none reverse" },
            });
          });
          gsap.from("[data-trail] .golden-x", {
            scale: 0.3, opacity: 0, rotation: -25, duration: 1.2, ease: "back.out(1.6)",
            scrollTrigger: { trigger: "[data-trail] .golden-x", containerAnimation: move, start: "left 72%", toggleActions: "play none none reverse" },
          });
        } else if (q("[data-vline]")) {
          gsap.fromTo("[data-vline]", { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: { trigger: "[data-vline]", start: "top 70%", end: "bottom 60%", scrub: true } });
          qa<HTMLElement>("[data-vstep]").forEach((s) => {
            gsap.from(s, { opacity: 0, rotationX: -40, y: 30, transformOrigin: "50% 0%", duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: s, start: "top 85%" } });
          });
        }

        /* ---------- SKY: each time of day fades in ---------- */
        qa<HTMLElement>("[data-sky-to]").forEach((sec) => {
          const layer = el.querySelector(`[data-sky="${sec.dataset.skyTo}"]`);
          if (!layer) return;
          gsap.fromTo(layer, { opacity: 0 }, { opacity: 1, ease: "none", scrollTrigger: { trigger: sec, start: "top 90%", end: "top 20%", scrub: true } });
        });
        qa<HTMLElement>("[data-star-group]").forEach((g, i) => {
          gsap.fromTo(g, { opacity: 0 }, { opacity: 1, ease: "none", scrollTrigger: { trigger: "[data-faq]", start: `top ${80 - i * 15}%`, end: `top ${45 - i * 15}%`, scrub: true } });
        });

        /* ---------- Generic float-ins ---------- */
        qa<HTMLElement>("[data-float]").forEach((f, i) => {
          gsap.from(f, {
            opacity: 0, scale: 0.86, rotationX: 16, rotationZ: i % 2 ? 2 : -2, y: 70 * k, transformPerspective: 900,
            duration: 1.3, ease: "power3.out", delay: (i % 2) * 0.12,
            scrollTrigger: { trigger: f, start: "top 88%" },
          });
        });
        qa<HTMLElement>("[data-parallax]").forEach((p) => {
          const amt = Number(p.dataset.parallax || 40) * k;
          gsap.fromTo(p, { y: amt }, { y: -amt, ease: "none", scrollTrigger: { trigger: p, start: "top bottom", end: "bottom top", scrub: true } });
        });

        /* ---------- Dashboard ---------- */
        const dash = q("[data-dash]");
        if (dash) {
          gsap.fromTo(dash,
            { rotationX: 42 * k + 8, rotationZ: -5, y: 80, scale: 0.9, transformPerspective: 1200, transformOrigin: "50% 100%" },
            { rotationX: 0, rotationZ: -1, y: 0, scale: 1, ease: "none", scrollTrigger: { trigger: dash, start: "top 95%", end: "center 55%", scrub: 1 } });
          const tl = gsap.timeline({ scrollTrigger: { trigger: dash, start: "center 70%" } });
          tl.fromTo("[data-progress]", { scaleX: 0 }, { scaleX: 1, duration: 1.4, ease: "power2.out", transformOrigin: "0% 50%" })
            .from("[data-tick]", { scale: 0, rotation: -30, opacity: 0, duration: 0.45, stagger: 0.45, ease: "back.out(2.2)" }, 0.4)
            .from("[data-tick-text]", { y: 3, duration: 0.4, stagger: 0.45 }, 0.45);
        }

        /* ---------- Sunset + night details ---------- */
        gsap.fromTo("[data-dusk-sun]", { y: -120 * k }, { y: 60 * k, ease: "none", scrollTrigger: { trigger: "[data-join-section]", start: "top bottom", end: "bottom top", scrub: true } });
        gsap.from("[data-sleep]", { opacity: 0, y: 30, duration: 1.6, ease: "power2.out", scrollTrigger: { trigger: "[data-sleep]", start: "top 95%" } });

        timeOfDay();
        return () => cleanups.forEach((f) => f());
      },
    );

    const refresh = () => ScrollTrigger.refresh();
    let raf = 0;
    const soft = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(refresh); };
    document.fonts?.ready.then(soft);
    window.addEventListener("load", soft);
    const imgs = Array.from(el.querySelectorAll("img"));
    imgs.forEach((i) => { if (!i.complete) i.addEventListener("load", soft, { once: true }); });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("skillx:scroll-immediate", immediateScroll);
      window.removeEventListener("skillx:join-loaded", formLoaded);
      ScrollTrigger.removeEventListener("refresh", layoutRefreshed);
      window.removeEventListener("load", soft);
      imgs.forEach((i) => i.removeEventListener("load", soft));
      mm.revert();
      if (lenis) {
        gsap.ticker.remove(tick);
        lenis.destroy();
      }
      if (header) delete header.dataset.tod;
    };
  }, [root]);
}
