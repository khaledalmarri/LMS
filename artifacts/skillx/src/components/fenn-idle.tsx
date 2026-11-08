import { useEffect, useRef, useState } from "react";
import { asset } from "./brand";
import { fennRenderer } from "@/lib/fenn-renderer";

/** The still remains visible unless playback actually starts (including autoplay denial). */
export function FennIdle({ eager = false }: { eager?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [reduce, setReduce] = useState(true);
  const [nearby, setNearby] = useState(eager);
  const [playing, setPlaying] = useState(false);
  const [nativeAlpha, setNativeAlpha] = useState(false);
  const visible = useRef(eager);
  const resumePlayback = () => {
    const player = video.current;
    if (!player || document.hidden || !visible.current ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    player.muted = true;
    player.defaultMuted = true;
    if (player.paused) player.play().catch(() => setPlaying(false));
  };

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReduce(preference.matches);
      if (preference.matches) {
        video.current?.pause();
        setPlaying(false);
      }
    };
    sync();
    const ua = navigator.userAgent;
    setNativeAlpha(/Chrome|Chromium|Firefox|Edg/.test(ua) && !/iPhone|iPad|iPod/.test(ua));
    preference.addEventListener("change", sync);
    const observer = new IntersectionObserver(([entry]) => {
      visible.current = entry.isIntersecting;
      if (entry.isIntersecting) {
        setNearby(true);
        resumePlayback();
      }
    }, { rootMargin: "250px" });
    if (root.current) observer.observe(root.current);
    // Safari may suspend autoplay after tab switching or a cached-page restore.
    // A genuine user interaction also retries playback if autoplay was denied.
    document.addEventListener("visibilitychange", resumePlayback);
    window.addEventListener("pageshow", resumePlayback);
    window.addEventListener("pointerdown", resumePlayback, { passive: true });
    window.addEventListener("keydown", resumePlayback);
    return () => {
      preference.removeEventListener("change", sync);
      observer.disconnect();
      document.removeEventListener("visibilitychange", resumePlayback);
      window.removeEventListener("pageshow", resumePlayback);
      window.removeEventListener("pointerdown", resumePlayback);
      window.removeEventListener("keydown", resumePlayback);
    };
  }, []);

  useEffect(() => {
    const player = video.current;
    const surface = canvas.current;
    if (reduce || nativeAlpha || !nearby || !player || !surface) return;
    let renderer: ReturnType<typeof fennRenderer>;
    try { renderer = fennRenderer(surface); } catch { return; }
    if (!renderer) return;
    let stopped = false;
    let frame = 0;
    let lastTime = -1;
    const draw = () => {
      if (stopped) return;
      const currentFrame = Math.floor(player.currentTime * 24);
      if (!document.hidden && visible.current && !player.paused && player.readyState >= 2 && currentFrame !== lastTime) {
        lastTime = currentFrame;
        renderer.draw(player);
        setPlaying(true);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => { stopped = true; cancelAnimationFrame(frame); renderer.dispose(); };
  }, [reduce, nearby, nativeAlpha]);

  return (
    <div ref={root} className="fenn-idle" role="img" aria-label="Fenn the fennec fox sitting, blinking and gently moving his head">
      <img src={asset("fenn/sitting-poster.webp?fur=2")} alt="" className="fenn-idle-still" width={765} height={1024}
        loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"}
        style={{ opacity: playing && !reduce ? 0 : 1 }} />
      <canvas ref={canvas} width={480} height={480} className="fenn-idle-render" aria-hidden="true"
        style={{ opacity: playing && !reduce && !nativeAlpha ? 1 : 0 }} />
      {!reduce && nearby && (
        <video key={nativeAlpha ? "alpha" : "packed"} ref={video} className={nativeAlpha ? "fenn-idle-native" : "fenn-idle-source"} autoPlay muted loop playsInline controls={false}
          style={nativeAlpha ? { opacity: playing ? 1 : 0 } : undefined}
          preload="auto"
          disablePictureInPicture aria-hidden="true" tabIndex={-1}
          onPlaying={() => { if (nativeAlpha) setPlaying(true); }}
          onPause={() => setPlaying(false)}
          onError={() => { setPlaying(false); if (nativeAlpha) setNativeAlpha(false); }}
          onCanPlay={resumePlayback}>
          {nativeAlpha ? <source src={asset("fenn/idle-transparent.webm?fur=2")} type="video/webm" /> : <>
            <source src={asset("fenn/idle-cutout.mp4?fur=2")} type="video/mp4" />
            <source src={asset("fenn/idle-cutout.webm?fur=2")} type="video/webm" />
          </>}
        </video>
      )}
    </div>
  );
}
