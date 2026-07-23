/* sections.jsx — Hero, Trailer, Formats, Posters/Billboards */
const { useState: useStateS, useEffect: useEffectS, useRef: useRefS, useCallback: useCallbackS } = React;

function Nav() {
  return (
    <nav className="nav">
      <div className="brand">WHITE NOISE</div>
      <div className="links">
        <a href="#trailer">Trailer</a>
        <a href="#physical">Physical</a>
        <a href="#campaign">Campaign</a>
        <a href="#tracklist">Tracklist</a>
      </div>
      <div className="cat">ARTIST · LP01</div>
    </nav>);

}

function Hero() {
  const vidRef = useRefS(null);
  useEffectS(() => {
    const v = vidRef.current;
    if (!v) return;
    let url;
    // the file host doesn't serve byte-range requests, which <video src> needs;
    // fetch the clip and play it from a blob URL instead.
    fetch("uploads/video_preview_h264-2.mp4")
      .then((r) => r.blob())
      .then((b) => {
        url = URL.createObjectURL(b);
        v.src = url;
        v.muted = true;
        v.loop = true;
        v.autoplay = true;
        v.load();
        const tryPlay = () => v.play().catch(() => {});
        tryPlay();
        // some browsers/iframes block muted autoplay until a first gesture
        const kick = () => { tryPlay(); window.removeEventListener("pointerdown", kick); window.removeEventListener("scroll", kick); window.removeEventListener("keydown", kick); };
        window.addEventListener("pointerdown", kick, { passive: true });
        window.addEventListener("scroll", kick, { passive: true });
        window.addEventListener("keydown", kick);
      })
      .catch(() => {});
    return () => { if (url) URL.revokeObjectURL(url); };
  }, []);
  return (
    <header className="hero" id="top">
      <div className="bg">
        <video ref={vidRef} className="hero-video" autoPlay loop muted playsInline></video>
      </div>
      <div className="scrim"></div>
      <div className="content">
        <h1>
          <span className="noisefill" data-text="WHITE">WHITE</span>
          <span className="l2 out">NOISE</span>
        </h1>
        <div className="sub">
          <span className="tag solid">COMING SOON</span>
          <a className="tag" href="#physical" onClick={() => window.selectFormat && window.selectFormat(0)}>12&quot; VINYL</a>
          <a className="tag" href="#physical" onClick={() => window.selectFormat && window.selectFormat(1)}>CD</a>
          <a className="tag" href="#tracklist">DIGITAL</a>
          <span>Recorded between signal &amp; static.</span>
        </div>
      </div>
    </header>);

}

function Trailer() {
  const ref = useReveal();
  const vidRef = useRefS(null);
  const [playing, setPlaying] = useStateS(true);
  const [soundOn, setSoundOn] = useStateS(true); // user's intent
  const [inView, setInView] = useStateS(false);
  const soundOnRef = useRefS(true);
  const [prog, setProg] = useStateS(0);
  useEffectS(() => {
    const v = vidRef.current;
    if (!v) return;
    let url;
    // the file host doesn't serve byte-range requests, which <video src> needs;
    // fetch the clip and play it from a blob URL instead.
    fetch("uploads/trailetWN20mb.mp4")
      .then((r) => r.blob())
      .then((b) => {
        url = URL.createObjectURL(b);
        v.src = url;
        v.load();
        const tryPlay = () => v.play().catch(() => {});
        tryPlay();
        const kick = () => { tryPlay(); window.removeEventListener("pointerdown", kick); window.removeEventListener("scroll", kick); window.removeEventListener("keydown", kick); };
        window.addEventListener("pointerdown", kick, { passive: true });
        window.addEventListener("scroll", kick, { passive: true });
        window.addEventListener("keydown", kick);
      })
      .catch(() => {});
    const onTime = () => { if (v.duration) setProg((v.currentTime / v.duration) * 100); };
    v.addEventListener("timeupdate", onTime);
    // hard-mute whenever the frame is mostly out of view; restore user's choice when back
    const io = new IntersectionObserver((entries) => {
      const visible = entries[0].isIntersecting;
      setInView(visible);
      v.muted = visible ? !soundOnRef.current : true;
    }, { threshold: 0.35 });
    io.observe(v);
    return () => { v.removeEventListener("timeupdate", onTime); io.disconnect(); if (url) URL.revokeObjectURL(url); };
  }, []);
  const toggle = useCallbackS(() => {
    const v = vidRef.current;
    if (!v) return;
    if (v.paused) { v.play().catch(() => {}); setPlaying(true); }
    else { v.pause(); setPlaying(false); }
  }, []);
  return (
    <section className="section trailer-section" id="trailer">
      <div className="wrap">
        <div ref={ref} data-reveal>
          <Kicker n="01">Album Trailer</Kicker>
        </div>
      </div>
      <div className={"trailer-frame" + (playing ? " playing" : "")} data-reveal ref={useReveal()}
      onClick={toggle} title={playing ? "Click to pause" : "Click to play"}>
        <video ref={vidRef} muted loop playsInline preload="auto"></video>
        <button className="corner br sound" onClick={(e) => {
          e.stopPropagation();
          setSoundOn((s) => {
            const next = !s; soundOnRef.current = next;
            const v = vidRef.current;
            if (v) v.muted = !(next && inView);
            return next;
          });
        }} title={soundOn ? "Mute" : "Unmute"}>
          {soundOn ?
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor" stroke="none"></path><path d="M15.5 8.5a5 5 0 0 1 0 7"></path><path d="M18.5 6a9 9 0 0 1 0 12"></path></svg> :
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor" stroke="none"></path><line x1="16" y1="9" x2="22" y2="15"></line><line x1="22" y1="9" x2="16" y2="15"></line></svg>}
        </button>
        <div className="scrub" style={{ width: prog + "%" }}></div>
      </div>
    </section>);

}

function Formats() {
  // Single-format switcher: one of vinyl / CD is shown at a time, filling the
  // center of the section. Switch by clicking the object or two-finger swiping.
  const [i, setI] = useStateS(0);
  const [dir, setDir] = useStateS(1);   // 1 = next enters from right, -1 = left
  const [anim, setAnim] = useStateS(0); // re-keys the slide so it re-animates
  const stageRef = useRefS(null);

  const toggle = useCallbackS(() => {
    setI((cur) => {
      const ni = cur === 0 ? 1 : 0;
      setDir(ni > cur ? 1 : -1);
      setAnim((a) => a + 1);
      return ni;
    });
  }, []);
  const goTo = useCallbackS((ni) => {
    setI((cur) => {
      if (ni === cur) return cur;
      setDir(ni > cur ? 1 : -1);
      setAnim((a) => a + 1);
      return ni;
    });
  }, []);

  // two-finger trackpad swipe (horizontal wheel) to switch — only while the
  // stage is on screen, and only for horizontal-dominant gestures so it never
  // hijacks normal vertical scrolling.
  useEffectS(() => {
    let acc = 0, locked = false, settle = 0;
    const TH = 60;
    const onWheel = (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      const st = stageRef.current; if (!st) return;
      const r = st.getBoundingClientRect();
      if (r.bottom < 40 || r.top > (window.innerHeight || 0) - 40) return;
      e.preventDefault();
      clearTimeout(settle);
      settle = setTimeout(() => { acc = 0; locked = false; }, 140);
      if (locked) return;
      acc += e.deltaX;
      if (acc > TH || acc < -TH) { toggle(); locked = true; acc = 0; }
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => { window.removeEventListener("wheel", onWheel); clearTimeout(settle); };
  }, [toggle]);

  // let the Hero's "12\" VINYL" / "CD" buttons jump to the matching disc here
  useEffectS(() => {
    window.selectFormat = (fi) => goTo(fi);
    return () => { if (window.selectFormat) delete window.selectFormat; };
  }, [goTo]);

  return (
    <section className="section" id="physical">
      <div className="wrap">
        <Reveal>
          <Kicker n="02">Physical Editions</Kicker>
        </Reveal>

        <div className="formats-switch" ref={stageRef}>
          <div className="fmt-viewport" onClick={toggle} title="Click or two-finger swipe to switch">
            <div className="fmt-slide" key={anim} data-dir={dir}>
              {i === 0 ? (
                <div className="vinyl-stage">
                  <div className="record">
                    <div className="label"><img className="baked-cover" src="posters/VinylLabel.webp" alt="White Noise — vinyl center label" /></div>
                    <div className="spindle"></div>
                  </div>
                  <div className="vinyl-sleeve"><img className="baked-cover" src="posters/VinylCover1.webp" alt="White Noise — 12&quot; vinyl sleeve" /></div>
                </div>
              ) : (
                <div className="cd-stage">
                  <div className="cd-disc">
                    <img className="baked-cover" src="posters/CD_DiscFace.webp" alt="White Noise — CD disc face" />
                    <div className="hole"></div>
                  </div>
                  <div className="cd-case"><img className="baked-cover" src="posters/coverCD.webp" alt="White Noise — CD cover" /></div>
                </div>
              )}
            </div>
          </div>

          <div className="fmt-toggle" role="tablist" aria-label="Choose format">
            <button type="button" className={"fmt-tab" + (i === 0 ? " is-active" : "")}
              onClick={(e) => { e.stopPropagation(); goTo(0); }} aria-selected={i === 0}>Vinyl</button>
            <span className="fmt-sep" aria-hidden="true"></span>
            <button type="button" className={"fmt-tab" + (i === 1 ? " is-active" : "")}
              onClick={(e) => { e.stopPropagation(); goTo(1); }} aria-selected={i === 1}>CD</button>
          </div>
        </div>
      </div>
    </section>);

}

function Posters() {
  // indices align with window.CAMPAIGN_ITEMS in gallery.jsx
  // poster-1..3 are HARDBAKED to the uploaded campaign artwork (see BAKED in
  // gallery.jsx); they render as fixed <img> rather than droppable slots.
  // Center the title+posters block in the area between the running head's
  // bottom edge and the screen's bottom edge. scroll-snap centers within the
  // snapport (viewport inset by scroll-padding-top), so the exact offset is
  // scroll-padding-top − navHeight. navHeight uses clamp()/varies by viewport,
  // so measure it live and re-measure on resize rather than hard-coding.
  useEffectS(() => {
    const stop = document.querySelector(".posters-stop");
    const nav = document.querySelector(".nav");
    if (!stop || !nav) return;
    const apply = () => {
      const sp = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const navH = nav.getBoundingClientRect().height;
      // Center the block between the running-head bottom and the screen bottom.
      // scroll-snap centers the element's snap box within the snapport (viewport
      // inset by scroll-padding-top). Theory gives an offset of
      // (scroll-padding-top − navHeight), but the browser's proximity snap lands
      // ~10px low, so +10 is applied to make the top and bottom gaps equal
      // (verified by measuring the settled gaps: −39 / −40).
      stop.style.scrollMarginBottom = Math.max(0, sp - navH + 10) + "px";
    };
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, []);

  const posters = [
  { id: "poster-1", tag: "A1 · KEYS",   desc: "A1 Poster · Keys",   src: "posters/Plakat_1.webp" },
  { id: "poster-2", tag: "A1 · GUITAR", desc: "A1 Poster · Guitar", src: "posters/Plakat_2.webp" },
  { id: "poster-3", tag: "A1 · SYNTH",  desc: "A1 Poster · Synth",  src: "posters/Plakat_3.webp" }];

  // Open the gallery when a media is clicked — but ignore clicks on the slot's
  // own Replace/Remove controls, and only when the slot actually has artwork
  // (an empty slot's click should still open its file picker to add art).
  const open = (id, index) => (e) => {
    const path = e.composedPath ? e.composedPath() : [];
    if (path.some((el) => el && el.getAttribute && el.getAttribute("data-act"))) return;
    if (!(window.getSlotArt && window.getSlotArt(id))) return;
    window.openGallery(index);
  };

  return (
    <section className="section" id="campaign">
      <div className="wrap">
        <div className="posters-stop">
        <Reveal>
          <Kicker n="03">Out-Of-Home Campaign</Kicker>
          <h2 className="section-head">Posters &amp;<br />Billboards</h2>
          <p className="campaign-hint">Click any artwork to open the full-screen gallery.</p>
        </Reveal>
        <Reveal className="poster-grid">
          {posters.map((p, i) =>
          <div className="poster" key={p.id} title={p.desc} onClick={open(p.id, i)}>
              <img className="poster-baked" src={p.src} alt={p.desc} />
            </div>
          )}
        </Reveal>
        </div>
        <div className="billboards-stop" id="billboards">
        <Reveal className="billboard-wrap">
          <div className="billboard" title="48 Sheet Billboard · Out Of Home" onClick={open("billboard-1", 3)}>
            <img className="baked-cover" src="posters/Billboard_1_full.webp" alt="White Noise — 48 sheet billboard" />
          </div>
        </Reveal>
        <Reveal className="billboard-wrap" delay={100}>
          <div className="billboard" title="Digital Transit Board · Motion Ready" onClick={open("billboard-2", 4)}>
            <DigiBoard />
          </div>
        </Reveal>
        </div>
      </div>
    </section>);

}

Object.assign(window, { Nav, Hero, Trailer, Formats, Posters });