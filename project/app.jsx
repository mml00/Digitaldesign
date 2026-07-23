/* app.jsx — assembles the page + Tweaks (visual directions) */
const { useEffect: useEffectA } = React;

const ACCENTS = {
  Red:   "oklch(0.62 0.21 25)",
  Acid:  "oklch(0.85 0.20 130)",
  Amber: "oklch(0.78 0.16 70)",
  Blue:  "oklch(0.66 0.18 250)",
};
const WEIGHTS = { Bold: 720, Heavy: 850, Max: 900 };

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "direction": "Grain",
  "accent": "oklch(0.62 0.21 25)",
  "grain": 0.07,
  "bgNoise": 0.55,
  "weight": "Heavy",
  "tx": "Resolve",
  "motion": 0.7,
  "bbTx": "Slices",
  "bbFx": "Tick",
  "bbHold": 4
}/*EDITMODE-END*/;

const PRESETS = {
  Grain: { accent: ACCENTS.Red,   grain: 0.08, bgNoise: 0.65, weight: "Heavy" },
  Clean: { accent: ACCENTS.Blue,  grain: 0.04, bgNoise: 0.30, weight: "Max" },
  Punch: { accent: ACCENTS.Amber, grain: 0.07, bgNoise: 0.50, weight: "Heavy" },
};

function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);

  // grain texture (encoded SVG turbulence)
  useEffectA(() => {
    const svg = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E";
    document.documentElement.style.setProperty("--grain-url", "url(\"" + svg + "\")");
  }, []);

  // sync tweaks -> CSS vars / theme (light mode only)
  useEffectA(() => {
    const r = document.documentElement;
    r.style.setProperty("--accent", t.accent);
    r.style.setProperty("--grain", String(t.grain));
    r.style.setProperty("--bg-noise", String(t.bgNoise));
    r.style.setProperty("--disp-wght", String(WEIGHTS[t.weight] || 850));
    r.setAttribute("data-theme", "bleach");
    document.body.setAttribute("data-theme", "bleach");
  }, [t.accent, t.grain, t.bgNoise, t.weight]);

  // sync billboard cycle config -> DigiBoard
  useEffectA(() => {
    window.__bbCfg = { tx: t.bbTx, fx: t.bbFx, hold: t.bbHold };
    window.dispatchEvent(new CustomEvent("bb-cfg", { detail: window.__bbCfg }));
  }, [t.bbTx, t.bbFx, t.bbHold]);

  // sync transition character + motion intensity
  useEffectA(() => {
    const r = document.documentElement;
    r.setAttribute("data-tx", String(t.tx || "Resolve").toLowerCase());
    r.style.setProperty("--motion", String(t.motion));
  }, [t.tx, t.motion]);

  const applyDirection = (dir) => {
    const p = PRESETS[dir];
    setTweak({ direction: dir, ...p });
  };

  return (
    <React.Fragment>
      <Nav />
      <Hero />
      <Interlude data={INTERLUDES[0]} />
      <Trailer />
      <Interlude data={INTERLUDES[1]} />
      <Formats />
      <Interlude data={INTERLUDES[2]} />
      <Posters />
      <Interlude data={INTERLUDES[3]} />
      <Tracks />
      <Footer />

      <Lightbox />

      <TweaksPanel>
        <TweakSection label="Direction" />
        <TweakRadio label="Preset" value={t.direction}
          options={["Grain", "Clean", "Punch"]}
          onChange={applyDirection} />

        <TweakSection label="Surface" />
        <TweakColor label="Accent" value={t.accent}
          options={[ACCENTS.Red, ACCENTS.Acid, ACCENTS.Amber, ACCENTS.Blue]}
          onChange={(v) => setTweak("accent", v)} />

        <TweakSection label="Texture" />
        <TweakSlider label="Background noise" value={t.bgNoise} min={0} max={1} step={0.05}
          onChange={(v) => setTweak("bgNoise", v)} />
        <TweakSlider label="Film grain" value={t.grain} min={0} max={0.2} step={0.01}
          onChange={(v) => setTweak("grain", v)} />

        <TweakSection label="Type" />
        <TweakRadio label="Display weight" value={t.weight}
          options={["Bold", "Heavy", "Max"]}
          onChange={(v) => setTweak("weight", v)} />

        <TweakSection label="Billboard" />
        <TweakRadio label="Transition" value={t.bbTx}
          options={["Slices", "Cut", "Fade", "Slide"]}
          onChange={(v) => setTweak("bbTx", v)} />
        <TweakRadio label="Idle motion" value={t.bbFx}
          options={["Static", "Tick"]}
          onChange={(v) => setTweak("bbFx", v)} />
        <TweakSlider label="Hold time (s)" value={t.bbHold} min={1} max={12} step={0.5}
          onChange={(v) => setTweak("bbHold", v)} />

        <TweakSection label="Motion" />
        <TweakRadio label="Reveal style" value={t.tx}
          options={["Resolve", "Rise", "Sweep"]}
          onChange={(v) => setTweak("tx", v)} />
        <TweakSlider label="Intensity" value={t.motion} min={0} max={1} step={0.05}
          onChange={(v) => setTweak("motion", v)} />
      </TweaksPanel>
    </React.Fragment>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
