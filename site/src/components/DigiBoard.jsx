/* DigiBoard — cycling digital billboard (guitar → akai → synth).
   Shipped configuration: Slices transition (EQ strips + VHS static burst),
   recurring glitch-tick idle motion, 4s hold. Pauses on hover. */
import { useEffect, useRef, useState } from "react";
import { asset } from "./helpers.jsx";

export const BB_FRAMES = [
  { src: asset("posters/bbd_guitar.png"), alt: "White Noise digital billboard — electric guitar" },
  { src: asset("posters/bbd_akai.png"),   alt: "White Noise digital billboard — MPK pad controller" },
  { src: asset("posters/bbd_synth.png"),  alt: "White Noise digital billboard — analog synthesizer" },
];
const TX_MS = 1050;      // Slices transition length
const HOLD_MS = 4000;    // per-frame hold
const BB_N = 9;          // strip count
const BB_DELAYS = [0, .14, .05, .2, .09, .16, .02, .12, .07];
const BB_DIRS = ["l", "r", "l", "l", "r", "l", "r", "r", "l"];

export default function DigiBoard() {
  const [cur, setCur] = useState(0);
  const [glitch, setGlitch] = useState(false);
  const [tick, setTick] = useState(false);
  const [paused, setPaused] = useState(false);
  const prevSrc = useRef(null);
  const timers = useRef([]);
  const noiseRef = useRef(null);
  const reduced = useRef(typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);

  // cycle timer — reschedules after every frame change; paused on hover
  useEffect(() => {
    if (paused || reduced.current) return;
    const t = setTimeout(() => {
      setCur((c) => { prevSrc.current = BB_FRAMES[c].src; return (c + 1) % BB_FRAMES.length; });
      setGlitch(true);
      timers.current.push(setTimeout(() => setGlitch(false), TX_MS));
    }, HOLD_MS + TX_MS);
    return () => clearTimeout(t);
  }, [cur, paused]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // glitch ticks during the hold — recurring, punchy
  useEffect(() => {
    if (paused || glitch || reduced.current) return;
    let alive = true, t1;
    const loop = () => {
      t1 = setTimeout(() => {
        if (!alive) return;
        setTick(true);
        timers.current.push(setTimeout(() => { if (alive) setTick(false); }, 200));
        loop();
      }, 700 + Math.random() * 1300);
    };
    loop();
    return () => { alive = false; clearTimeout(t1); };
  }, [cur, paused, glitch]);

  // VHS static burst — random monochrome speckle with a hint of accent red
  useEffect(() => {
    if (!(glitch || tick) || !noiseRef.current) return;
    const c = noiseRef.current, x = c.getContext("2d");
    let run = true, raf;
    const draw = () => {
      if (!run) return;
      const id = x.createImageData(c.width, c.height), d = id.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = (Math.random() * 255) | 0;
        d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
        if (v > 246) { d[i] = 226; d[i + 1] = 61; d[i + 2] = 45; }
      }
      x.putImageData(id, 0, 0);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { run = false; cancelAnimationFrame(raf); };
  }, [glitch, tick]);

  const cls = "bb-digi" + (glitch ? " is-glitch" : "") + (tick ? " is-tick" : "") + (paused ? " is-paused" : "");
  return (
    <div className={cls} data-tx="slices"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}>
      {BB_FRAMES.map((f, k) => (
        <div key={k} className={"bb-cell" + (k === cur ? " is-active" : "")}>
          <img className="bb-art" src={f.src} alt={f.alt} draggable="false" />
          <img className="bb-glitch bb-g1" src={f.src} alt="" aria-hidden="true" draggable="false" />
          <img className="bb-glitch bb-g2" src={f.src} alt="" aria-hidden="true" draggable="false" />
        </div>
      ))}
      {glitch && prevSrc.current && (
        <div className="bb-slices" aria-hidden="true">
          {Array.from({ length: BB_N }, (_, i) => (
            <div key={i} className="bb-slice" data-dir={BB_DIRS[i]}
              style={{
                top: (i * 100 / BB_N) + "%",
                height: (100 / BB_N + 0.2) + "%",
                backgroundImage: 'url("' + prevSrc.current + '")',
                backgroundSize: "100% auto",
                backgroundPositionY: (i / (BB_N - 1) * 100) + "%",
                animationDelay: BB_DELAYS[i] + "s",
              }}></div>
          ))}
        </div>
      )}
      <canvas className="bb-noise" ref={noiseRef} width="320" height="100" aria-hidden="true"></canvas>
    </div>
  );
}
