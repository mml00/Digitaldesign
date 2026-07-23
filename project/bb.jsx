/* bb.jsx — DigiBoard: cycling digital billboard (guitar → akai → synth).
   Transitions: Slices (EQ strips + VHS static burst), Cut, Fade, Slide.
   Idle: rare glitch tick. Config via window.__bbCfg + "bb-cfg" events. */
const { useState: useStateB, useEffect: useEffectB, useRef: useRefB } = React;

const BB_FRAMES = [
  { src: "posters/bbd_guitar.png", alt: "White Noise digital billboard — electric guitar" },
  { src: "posters/bbd_akai.png",   alt: "White Noise digital billboard — MPK pad controller" },
  { src: "posters/bbd_synth.png",  alt: "White Noise digital billboard — analog synthesizer" },
];
const BB_TX_MS = { Slices: 1050, Cut: 0, Fade: 700, Slide: 700 };
const BB_N = 9; // strip count
const BB_DELAYS = [0, .14, .05, .2, .09, .16, .02, .12, .07];
const BB_DIRS = ["l", "r", "l", "l", "r", "l", "r", "r", "l"];

function DigiBoard() {
  const [cfg, setCfg] = useStateB(() => window.__bbCfg || { tx: "Slices", fx: "Tick", hold: 4 });
  const [cur, setCur] = useStateB(0);
  const [prev, setPrev] = useStateB(-1);
  const [glitch, setGlitch] = useStateB(false);
  const [tick, setTick] = useStateB(false);
  const [paused, setPaused] = useStateB(false);
  const prevSrc = useRefB(null);
  const timers = useRefB([]);
  const noiseRef = useRefB(null);
  const reduced = useRefB(typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);

  const tx = BB_TX_MS[cfg.tx] != null ? cfg.tx : "Slices";
  const fx = cfg.fx === "Static" ? "Static" : "Tick";
  const holdMs = (Number(cfg.hold) || 4) * 1000;

  useEffectB(() => {
    const f = (e) => setCfg({ ...e.detail });
    window.addEventListener("bb-cfg", f);
    return () => window.removeEventListener("bb-cfg", f);
  }, []);

  // cycle timer — reschedules after every frame change; paused on hover
  useEffectB(() => {
    if (paused || reduced.current) return;
    const t = setTimeout(() => {
      if (tx === "Slices") {
        setCur((c) => { prevSrc.current = BB_FRAMES[c].src; return (c + 1) % BB_FRAMES.length; });
        setGlitch(true);
        timers.current.push(setTimeout(() => setGlitch(false), BB_TX_MS.Slices));
      } else if (tx === "Cut") {
        setCur((c) => (c + 1) % BB_FRAMES.length);
      } else {
        setCur((c) => { setPrev(c); return (c + 1) % BB_FRAMES.length; });
        timers.current.push(setTimeout(() => setPrev(-1), BB_TX_MS[tx] + 80));
      }
    }, holdMs + BB_TX_MS[tx]);
    return () => clearTimeout(t);
  }, [cur, paused, holdMs, tx]);
  useEffectB(() => () => timers.current.forEach(clearTimeout), []);

  // glitch ticks during the hold — recurring, punchy
  useEffectB(() => {
    if (paused || glitch || reduced.current || fx !== "Tick") return;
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
  }, [cur, paused, glitch, fx, holdMs]);

  // VHS static burst — random monochrome speckle with a hint of accent red
  useEffectB(() => {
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
    <div className={cls} data-tx={tx.toLowerCase()}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}>
      {BB_FRAMES.map((f, k) => (
        <div key={k} className={"bb-cell" + (k === cur ? " is-active" : k === prev ? " is-prev" : "")}>
          <img className="bb-art" src={f.src} alt={f.alt} draggable="false" />
          <img className="bb-glitch bb-g1" src={f.src} alt="" aria-hidden="true" draggable="false" />
          <img className="bb-glitch bb-g2" src={f.src} alt="" aria-hidden="true" draggable="false" />
        </div>
      ))}
      {glitch && tx === "Slices" && prevSrc.current && (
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

Object.assign(window, { DigiBoard, BB_FRAMES });
