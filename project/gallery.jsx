/* gallery.jsx — fullscreen lightbox gallery for the Posters & Billboards campaign.
   Each campaign media is an <svg-slot> that persists its dropped artwork to
   localStorage under "svgslot:<id>". The Lightbox reads those keys so it shows
   whatever the user has dropped in (or a placeholder if a slot is still empty). */
const { useState: useStateG, useEffect: useEffectG, useCallback: useCbG } = React;

const CAMPAIGN_ITEMS = [
  { id: "poster-1",    kind: "Poster",    label: "A1 · KEYS",            desc: "A1 Poster · Keys",                     wide: false },
  { id: "poster-2",    kind: "Poster",    label: "A1 · GUITAR",          desc: "A1 Poster · Guitar",                   wide: false },
  { id: "poster-3",    kind: "Poster",    label: "A1 · SYNTH",           desc: "A1 Poster · Synth",                    wide: false },
  { id: "billboard-1", kind: "Billboard", label: "BILLBOARD · 48 SHEET", desc: "48 Sheet Billboard · Out Of Home",     wide: true  },
  { id: "billboard-2", kind: "Billboard", label: "DIGITAL · TRANSIT",    desc: "Digital Transit Board · Motion Ready", wide: true  },
];
window.CAMPAIGN_DESC = CAMPAIGN_ITEMS.reduce((m, it) => { m[it.id] = it.desc; return m; }, {});
window.CAMPAIGN_ITEMS = CAMPAIGN_ITEMS;

// HARDBAKED campaign artwork — these win over any dropped/slot state.
const DIGI_FRAMES = ["posters/bbd_guitar.png", "posters/bbd_akai.png", "posters/bbd_synth.png"];
window.DIGI_FRAMES = DIGI_FRAMES;

const BAKED = {
  "poster-1": "posters/Plakat_1.webp",
  "poster-2": "posters/Plakat_2.webp",
  "poster-3": "posters/Plakat_3.webp",
  "billboard-1": "posters/Billboard_1_full.webp",
  "billboard-2": DIGI_FRAMES[0],
};

function getArt(id) {
  if (BAKED[id]) return BAKED[id];
  if (window.svgSlotArt) return window.svgSlotArt(id);
  try { return localStorage.getItem("svgslot:" + id) || null; } catch (e) { return null; }
}

function openGallery(index) {
  window.dispatchEvent(new CustomEvent("open-gallery", { detail: { index } }));
}
window.openGallery = openGallery;

function Lightbox() {
  const [open, setOpen] = useStateG(false);
  const [idx, setIdx] = useStateG(0);
  // dir drives the slide-in direction: 1 = advancing (new enters from right),
  // -1 = going back (new enters from left). `anim` re-keys the stage so the
  // entrance animation replays on every change.
  const [dir, setDir] = useStateG(1);
  const [anim, setAnim] = useStateG(0);

  const n = CAMPAIGN_ITEMS.length;
  const close = useCbG(() => setOpen(false), []);
  const go = useCbG((step) => {
    setDir(step);
    setIdx((i) => (i + step + n) % n);
    setAnim((a) => a + 1);
  }, [n]);
  const prev = useCbG(() => go(-1), [go]);
  const next = useCbG(() => go(1), [go]);
  const jump = useCbG((i) => {
    setIdx((cur) => { setDir(i >= cur ? 1 : -1); return i; });
    setAnim((a) => a + 1);
  }, []);

  useEffectG(() => {
    const onOpen = (e) => {
      const i = e.detail && typeof e.detail.index === "number" ? e.detail.index : 0;
      setIdx(Math.max(0, Math.min(n - 1, i)));
      setOpen(true);
    };
    window.addEventListener("open-gallery", onOpen);
    return () => window.removeEventListener("open-gallery", onOpen);
  }, [n]);

  useEffectG(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, close, prev, next]);

  // Two-finger trackpad swipe (horizontal wheel) to change poster.
  // A trackpad two-finger gesture fires `wheel` events with deltaX; we
  // accumulate horizontal intent, fire once per gesture, then require the
  // momentum to settle before allowing the next, so one swipe = one step.
  useEffectG(() => {
    if (!open) return;
    let acc = 0, locked = false, settle = 0;
    const THRESH = 60;
    const onWheel = (e) => {
      // only act on predominantly-horizontal scrolling (two-finger sideways)
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      clearTimeout(settle);
      settle = setTimeout(() => { acc = 0; locked = false; }, 140);
      if (locked) return;
      acc += e.deltaX;
      if (acc > THRESH) { next(); locked = true; acc = 0; }
      else if (acc < -THRESH) { prev(); locked = true; acc = 0; }
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => { window.removeEventListener("wheel", onWheel); clearTimeout(settle); };
  }, [open, next, prev]);

  if (!open) return null;

  const item = CAMPAIGN_ITEMS[idx];
  const art = getArt(item.id);
  const stop = (e) => e.stopPropagation();

  const view = (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Campaign gallery" onClick={close}>
      <div className="lb-bar">
        <span className="lb-index">{String(idx + 1).padStart(2, "0")} <i>/</i> {String(n).padStart(2, "0")}</span>
        <span className="lb-meta">{item.desc}</span>
        <button className="lb-close" onClick={(e) => { stop(e); close(); }}>Close ✕</button>
      </div>

      <button className="lb-nav lb-prev" onClick={(e) => { stop(e); prev(); }} aria-label="Previous">‹</button>
      <button className="lb-nav lb-next" onClick={(e) => { stop(e); next(); }} aria-label="Next">›</button>

      <div className="lb-stage" onClick={stop}>
        <div className="lb-slide" key={anim} data-dir={dir}>
          {item.id === "billboard-2"
            ? <div className="lb-img" style={{ position: "relative", width: "100%", aspectRatio: "16 / 5", overflow: "hidden" }} title={item.desc}>
                <DigiBoard />
              </div>
            : art
            ? <img className="lb-img" src={art} alt={item.desc} title={item.desc} />
            : (
              <div className={"lb-empty" + (item.wide ? " is-wide" : "")}>
                <span className="lb-empty-t">No artwork yet</span>
                <span className="lb-empty-s">Drop a graphic into this slot to preview it full screen.</span>
              </div>
            )}
        </div>
      </div>

      <div className="lb-rail" onClick={stop}>
        {CAMPAIGN_ITEMS.map((it, i) => {
          const thumb = getArt(it.id);
          return (
            <button
              key={it.id}
              className={"lb-thumb" + (i === idx ? " is-active" : "") + (it.wide ? " is-wide" : "")}
              onClick={() => jump(i)}
              aria-label={it.label}
            >
              {thumb
                ? <img src={thumb} alt="" />
                : <span className="lb-thumb-empty">{it.wide ? "▭" : "▯"}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );

  return ReactDOM.createPortal(view, document.body);
}

Object.assign(window, { Lightbox, CAMPAIGN_ITEMS, openGallery, getSlotArt: getArt });
