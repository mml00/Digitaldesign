/* process.jsx — "The spaces in between"
   Chapter interludes (seams) between the main sections, rebuilt as an artistic
   transition that fuses THREE ideas in the album's own language:
     1. white-noise signal-lock — the line tunes in from monochrome static and
        snaps crisp as the seam reaches the viewport centre, dissolving again on
        the way out (fully scroll-scrubbed + reversible);
     2. kinetic typography — set in Syne, the words materialise word-by-word out
        of the noise, each resolving as the "signal" strengthens;
     3. the unspooling record groove — a fine concentric groove blooms around the
        lock point while a thin connector thread enters the top and exits the
        bottom of every seam, so they read as one continuous record.
   The surface stays the page's warm paper (var(--bg)); each chapter is a quiet
   ~40vh breath, varied to fit its own beat. Copy revised per the brief. */
const { useRef: useRefP, useEffect: useEffectP } = React;

/* Four chapters. `reveal` sets the word-resolve order, `rings` the groove
   density, `accent` the index of the one word that carries the accent colour
   (-1 = none; the playhead/lock carries it instead). */
const INTERLUDES = [
  { id: "idea",    variant: "idea",    label: "Begin",    line: "No plan. Just start.",       reveal: "lr",     accent: 3  },
  { id: "room",    variant: "room",    label: "Try",      line: "Try it. Keep what works.",   reveal: "center", accent: 4  },
  { id: "between", variant: "between", label: "Rebuild",  line: "Discard. Rebuild. Repeat.",  reveal: "lr",     accent: 1  },
  { id: "ten",     variant: "ten",     label: "Deadline", line: "The deadline decides.",      reveal: "rl",     accent: 1  },
];

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/* word-resolve order position (0 = first to clear, 1 = last) */
function orderPos(i, n, dir) {
  if (n <= 1) return 0;
  if (dir === "rl") return 1 - i / (n - 1);
  if (dir === "center") {
    const mid = (n - 1) / 2;
    return Math.abs(i - mid) / mid; // centre clears first, edges last
  }
  return i / (n - 1); // "lr"
}

/* useScrub — one rAF-throttled, passive scroll loop per seam. Writes two CSS
   custom properties on the section (--clarity 0..1 peaks at centre; --prog
   0..1 top→bottom drives the playhead) and animates each word imperatively so
   the type tunes in from static. Honours reduced-motion by locking to clear. */
function useScrub(data) {
  const ref = useRefP(null);
  useEffectP(() => {
    const el = ref.current; if (!el) return;
    const words = Array.prototype.slice.call(el.querySelectorAll(".seam-word"));
    const N = words.length;
    const dir = data.reveal;

    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      el.style.setProperty("--clarity", "1");
      words.forEach((w) => { w.style.opacity = "1"; w.style.filter = "none"; w.style.transform = "none"; w.style.letterSpacing = "0"; });
      return;
    }

    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const center = r.top + r.height / 2;
      const dist = Math.abs(center - vh / 2) / (vh / 2 + r.height / 2);
      const clarity = clamp01(1 - dist * 1.25);
      el.style.setProperty("--clarity", clarity.toFixed(3));

      for (let i = 0; i < N; i++) {
        const o = orderPos(i, N, dir);
        const lc = clamp01((clarity - (0.16 + o * 0.4)) / 0.34);
        const inv = 1 - lc;
        const w = words[i];
        w.style.opacity = lc.toFixed(3);
        w.style.filter = "blur(" + (inv * 13).toFixed(2) + "px)";
        w.style.transform =
          "translateY(" + (inv * 0.32).toFixed(3) + "em) scale(" + (0.93 + 0.07 * lc).toFixed(3) + ")";
        w.style.letterSpacing = (inv * 0.1).toFixed(3) + "em";
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return ref;
}

/* concentric record groove removed — the connective element is now the site-wide
   meandering waveform (wave.js). The seams keep only the kinetic signal-lock type
   tuning in from static. */

function Interlude({ data }) {
  const scrub = useScrub(data);
  const reveal = useReveal();
  // merge the scrub ref (sets --clarity + animates words) with the shared reveal
  // ref (sets data-visible for the section's entrance fade)
  const setRefs = (node) => { scrub.current = node; reveal.current = node; };
  const words = data.line.split(" ");
  return (
    <section
      className="seam"
      ref={setRefs}
      data-reveal
      data-interlude={data.id}
      data-variant={data.variant}
      aria-label={data.label}
    >
      <div className="seam-field" aria-hidden="true">
        <div className="seam-static"></div>
      </div>
      <div className="wrap seam-inner">
        <p className="seam-line" aria-label={data.line}>
          {words.map((w, i) => (
            <span key={i} className={"seam-word" + (data.accent === i ? " is-accent" : "")}>{w}</span>
          ))}
        </p>
      </div>
    </section>
  );
}

Object.assign(window, { Interlude, INTERLUDES, useScrub });
