/* helpers.jsx — shared primitives for the White Noise page */
import { useEffect, useRef } from "react";

/* public-asset URL that respects the deploy base path (e.g. GitHub Pages
   serves the site under /<repo>/, so absolute "/posters/…" would 404) */
export const asset = (p) => import.meta.env.BASE_URL + p;

/* deterministic PRNG so waveforms are stable across renders */
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function waveHeights(seed, n) {
  const rnd = mulberry32(seed * 2654435761);
  const out = [];
  for (let i = 0; i < n; i++) {
    // envelope so it looks like a real clip, plus jitter
    const env = 0.35 + 0.65 * Math.abs(Math.sin((i / n) * Math.PI * 2.3 + seed));
    const h = Math.max(0.12, Math.min(1, env * (0.55 + rnd() * 0.6)));
    out.push(h);
  }
  return out;
}

/* scroll reveal hook */
export function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { el.setAttribute("data-visible", ""); io.unobserve(el); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

export function Reveal({ as = "div", delay = 0, className = "", children, ...rest }) {
  const ref = useReveal();
  const Tag = as;
  return (
    <Tag ref={ref} data-reveal className={className} style={{ transitionDelay: delay + "ms", ...(rest.style || {}) }} {...rest}>
      {children}
    </Tag>
  );
}

export function PlayIcon() { return (<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z" /></svg>); }
export function PauseIcon() { return (<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" /><rect x="14" y="4" width="5" height="16" /></svg>); }

/* Waveform — bars; `progress` 0..1 fills accent up to that point; `playing` pulses near-progress bars */
export function Waveform({ seed, progress = 0, playing = false, bars = 52 }) {
  const heights = useRef(waveHeights(seed, bars)).current;
  const filled = Math.round(progress * bars);
  return (
    <div className="wave" aria-hidden="true">
      {heights.map((h, i) => {
        const on = i < filled;
        const pulsing = playing && i >= filled - 3 && i <= filled + 3;
        return (
          <i key={i}
            className={(on ? "on " : "") + (pulsing ? "playing" : "")}
            style={{ height: (h * 100) + "%", animationDelay: (i * 0.03) + "s" }} />
        );
      })}
    </div>
  );
}
