/* Lightbox — fullscreen gallery for the Posters & Billboards campaign.
   All campaign artwork is hardbaked; billboard-2 renders the live DigiBoard. */
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import DigiBoard, { BB_FRAMES } from "./DigiBoard.jsx";
import { asset } from "./helpers.jsx";

export const CAMPAIGN_ITEMS = [
  { id: "poster-1",    desc: "A1 Poster · Keys",                     art: asset("posters/Plakat_1.webp"),        wide: false },
  { id: "poster-2",    desc: "A1 Poster · Guitar",                   art: asset("posters/Plakat_2.webp"),        wide: false },
  { id: "poster-3",    desc: "A1 Poster · Synth",                    art: asset("posters/Plakat_3.webp"),        wide: false },
  { id: "billboard-1", desc: "48 Sheet Billboard · Out Of Home",     art: asset("posters/Billboard_1_full.webp"), wide: true },
  { id: "billboard-2", desc: "Digital Transit Board · Motion Ready", art: BB_FRAMES[0].src,                wide: true },
];

export function openGallery(index) {
  window.dispatchEvent(new CustomEvent("open-gallery", { detail: { index } }));
}

export default function Lightbox() {
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  // dir drives the slide-in direction: 1 = advancing (new enters from right),
  // -1 = going back (new enters from left). `anim` re-keys the stage so the
  // entrance animation replays on every change.
  const [dir, setDir] = useState(1);
  const [anim, setAnim] = useState(0);

  const n = CAMPAIGN_ITEMS.length;
  const close = useCallback(() => setOpen(false), []);
  const go = useCallback((step) => {
    setDir(step);
    setIdx((i) => (i + step + n) % n);
    setAnim((a) => a + 1);
  }, [n]);
  const prev = useCallback(() => go(-1), [go]);
  const next = useCallback(() => go(1), [go]);
  const jump = useCallback((i) => {
    setIdx((cur) => { setDir(i >= cur ? 1 : -1); return i; });
    setAnim((a) => a + 1);
  }, []);

  useEffect(() => {
    const onOpen = (e) => {
      const i = e.detail && typeof e.detail.index === "number" ? e.detail.index : 0;
      setIdx(Math.max(0, Math.min(n - 1, i)));
      setOpen(true);
    };
    window.addEventListener("open-gallery", onOpen);
    return () => window.removeEventListener("open-gallery", onOpen);
  }, [n]);

  useEffect(() => {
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
  useEffect(() => {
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
            : <img className="lb-img" src={item.art} alt={item.desc} title={item.desc} />}
        </div>
      </div>

      <div className="lb-rail" onClick={stop}>
        {CAMPAIGN_ITEMS.map((it, i) => (
          <button
            key={it.id}
            className={"lb-thumb" + (i === idx ? " is-active" : "") + (it.wide ? " is-wide" : "")}
            onClick={() => jump(i)}
            aria-label={it.desc}
          >
            <img src={it.art} alt="" />
          </button>
        ))}
      </div>
    </div>
  );

  return createPortal(view, document.body);
}
