/* tracks.jsx — Tracklist (waveform + play) and Footer */
const { useState: useStateT, useEffect: useEffectT, useRef: useRefT } = React;

const TRACKS = [
  { t: "Track One",         d: "3:42", feat: null, src: "uploads/Wiseman_Chop.mp3" },
  { t: "Track Two",         d: "2:58", feat: null, src: "uploads/Need_it_Mix.mp3" },
  { t: "Track Title Three", d: "4:11", feat: null },
  { t: "Track Title Four",  d: "3:20", feat: null },
  { t: "Track Title Five",  d: "3:55", feat: "feat. GUEST" },
  { t: "Track Title Six",   d: "2:47", feat: null },
  { t: "Track Title Seven", d: "4:30", feat: null },
  { t: "Track Title Eight", d: "3:08", feat: null },
  { t: "Track Title Nine",  d: "3:33", feat: "feat. GUEST" },
  { t: "Track Title Ten",   d: "5:02", feat: null },
];

function durToSec(d) { const [m, s] = d.split(":").map(Number); return m * 60 + s; }
function secToDur(s) { s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }

function Tracks() {
  const [active, setActive] = useStateT(-1);
  const [prog, setProg] = useStateT(0); // 0..1 within active track
  const [durs, setDurs] = useStateT({}); // real durations (seconds) by index
  const [vols, setVols] = useStateT(() => TRACKS.map(() => 1));
  const raf = useRefT(null);
  const audioRef = useRefT(null);
  const urlsRef = useRefT({});

  useEffectT(() => {
    const a = new Audio();
    audioRef.current = a;
    // preload real durations so the list is correct before first play
    TRACKS.forEach((tr, i) => {
      if (!tr.src) return;
      fetch(tr.src).then((r) => r.blob()).then((b) => {
        urlsRef.current[i] = URL.createObjectURL(b);
        const probe = new Audio();
        probe.preload = "metadata";
        probe.src = urlsRef.current[i];
        probe.addEventListener("loadedmetadata", () => setDurs((d) => ({ ...d, [i]: probe.duration })));
      }).catch(() => {});
    });
    return () => { a.pause(); Object.values(urlsRef.current).forEach((u) => URL.revokeObjectURL(u)); };
  }, []);

  useEffectT(() => {
    if (active < 0) return;
    const tr = TRACKS[active];
    const a = audioRef.current;
    if (tr.src && a) {
      let dead = false;
      const start = (url) => {
        if (dead) return;
        a.src = url;
        a.currentTime = 0;
        a.volume = volsRef.current[active];
        a.play().catch(() => {});
      };
      // file host lacks byte-range support — play via blob URL
      if (urlsRef.current[active]) start(urlsRef.current[active]);
      else fetch(tr.src).then((r) => r.blob()).then((b) => { urlsRef.current[active] = URL.createObjectURL(b); start(urlsRef.current[active]); }).catch(() => {});
      const onTime = () => { if (a.duration) setProg(a.currentTime / a.duration); };
      const onMeta = () => setDurs((d) => ({ ...d, [active]: a.duration }));
      const onEnd = () => { setProg(0); setActive(-1); };
      a.addEventListener("timeupdate", onTime);
      a.addEventListener("loadedmetadata", onMeta);
      a.addEventListener("ended", onEnd);
      return () => { dead = true; a.pause(); a.removeEventListener("timeupdate", onTime); a.removeEventListener("loadedmetadata", onMeta); a.removeEventListener("ended", onEnd); };
    }
    // simulated playback for placeholder tracks
    const total = durToSec(tr.d);
    let start = performance.now();
    const tick = (now) => {
      const p = ((now - start) / 1000) / total;
      if (p >= 1) { setProg(0); setActive(-1); return; }
      setProg(p);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [active]);

  const volsRef = useRefT(TRACKS.map(() => 1));
  const setVol = (i, val) => {
    volsRef.current[i] = val;
    setVols((v) => v.map((x, j) => (j === i ? val : x)));
    const a = audioRef.current;
    if (a && i === active) a.volume = val;
  };

  const toggle = (i) => { if (i === active) { setActive(-1); setProg(0); } else { setActive(i); setProg(0); } };

  return (
    <section className="section" id="tracklist">
      <div className="wrap">
        <Reveal>
          <Kicker n="04">The Album</Kicker>
          <h2 className="section-head">Ten Tracks</h2>
        </Reveal>
        <Reveal className="tracklist">
          {TRACKS.map((tr, i) => {
            const isActive = i === active;
            return (
              <div className={"track" + (isActive ? " active" : "")} key={i}>
                <div className="num">{String(i + 1).padStart(2, "0")}</div>
                <div className="title">{tr.t}{tr.feat && <span className="feat">{tr.feat}</span>}</div>
                <Waveform seed={i + 7} progress={isActive ? prog : 0} playing={isActive} />
                <div className="dur">{(() => {
                  const total = durs[i] || durToSec(tr.d);
                  return secToDur(isActive ? Math.max(0, total * (1 - prog)) : total);
                })()}</div>
                <div className="volcell" title="Volume">
                  <svg className="vol-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"></path></svg>
                  <input type="range" className="vol" min="0" max="1" step="0.01" value={vols[i]}
                  onChange={(e) => setVol(i, Number(e.target.value))} aria-label="Track volume" />
                </div>
                <div className="playcell">
                  <button className="track-play" aria-label={isActive ? "Pause" : "Play"} onClick={(e) => { e.stopPropagation(); toggle(i); }}>
                    <span className="ico-play"><PlayIcon /></span>
                    <span className="ico-pause"><PauseIcon /></span>
                  </button>
                </div>
              </div>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}

const FOOTER_ICONS = {
  Spotify: "M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z",
  "Apple Music": "M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.03 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.56-1.702",
  YouTube: "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z",
  Instagram: "M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zm0 10.162a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z",
  TikTok: "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z",
};
function FIcon({ name }) {
  return (
    <a href="#" aria-label={name} title={name}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d={FOOTER_ICONS[name]}></path></svg>
    </a>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <Reveal className="credits">
          <div className="col">
            <h5>Listen</h5>
            <div className="stream">
              <FIcon name="Spotify" />
              <FIcon name="Apple Music" />
              <FIcon name="YouTube" />
            </div>
          </div>
          <div className="col">
            <h5>Socials</h5>
            <div className="stream">
              <FIcon name="Instagram" />
              <FIcon name="TikTok" />
              <FIcon name="YouTube" />
            </div>
          </div>
        </Reveal>
        <div className="legal">
          <span>© 2026 MALCOM VOLK</span>
          <span>ALL RIGHTS RESERVED</span>
        </div>
      </div>
    </footer>
  );
}

Object.assign(window, { Tracks, Footer });
