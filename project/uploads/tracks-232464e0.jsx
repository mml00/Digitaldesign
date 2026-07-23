/* tracks.jsx — Tracklist (waveform + play) and Footer */
const { useState: useStateT, useEffect: useEffectT, useRef: useRefT } = React;

const TRACKS = [
  { t: "Track Title One",   d: "3:42", feat: null },
  { t: "Track Title Two",   d: "2:58", feat: "feat. GUEST" },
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

function Tracks() {
  const [active, setActive] = useStateT(-1);
  const [prog, setProg] = useStateT(0); // 0..1 within active track
  const raf = useRefT(null);

  useEffectT(() => {
    if (active < 0) return;
    const total = durToSec(TRACKS[active].d);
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
              <div className={"track" + (isActive ? " active" : "")} key={i} onClick={() => toggle(i)}>
                <div className="num">{String(i + 1).padStart(2, "0")}</div>
                <div className="title">{tr.t}{tr.feat && <span className="feat">{tr.feat}</span>}</div>
                <Waveform seed={i + 7} progress={isActive ? prog : 0} playing={isActive} />
                <div className="dur">{tr.d}</div>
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

function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <Reveal className="credits">
          <div className="col">
            <h5>Listen</h5>
            <div className="stream">
              <a href="#">Spotify</a>
              <a href="#">Apple Music</a>
              <a href="#">Bandcamp</a>
              <a href="#">YouTube</a>
            </div>
          </div>
          <div className="col">
            <h5>Release</h5>
            <p>Debut Album</p>
            <p>10 Tracks · 38 Min</p>
            <p>Sept 2026</p>
            <p>Cat. LP01</p>
          </div>
          <div className="col">
            <h5>Credits</h5>
            <p>Written by ARTIST</p>
            <p>Produced by PRODUCER</p>
            <p>Mixed by ENGINEER</p>
            <p>Art Dir. STUDIO</p>
          </div>
          <div className="col">
            <h5>Order</h5>
            <a href="#physical">Vinyl — Ltd. 500</a>
            <a href="#physical">CD — Digipak</a>
            <a href="#">Newsletter</a>
            <a href="#">Contact</a>
          </div>
        </Reveal>
        <div className="watermark" aria-hidden="true"><span className="w1">WHITE</span> <span className="w2">NOISE</span></div>
        <div className="legal">
          <span>© 2026 ARTIST NAME / LABEL</span>
          <span>ALL RIGHTS RESERVED</span>
          <span>DESIGNED IN MONOCHROME</span>
        </div>
      </div>
    </footer>
  );
}

Object.assign(window, { Tracks, Footer });
