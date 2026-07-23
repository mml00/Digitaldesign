/* sections.jsx — Hero, Trailer, Formats, Posters/Billboards */
const { useState: useStateS, useEffect: useEffectS, useRef: useRefS } = React;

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
  return (
    <header className="hero" id="top">
      <div className="bg">
        <image-slot id="hero-art" fit="cover" placeholder="Drop album key art (full-bleed)"></image-slot>
      </div>
      <div className="scrim"></div>
      <div className="content">
        <div className="meta-row">
          <div>ARTIST NAME<br />RELEASE — 09 / 2026</div>
          <div className="r">DEBUT ALBUM<br />10 TRACKS · 38 MIN</div>
        </div>
        <h1>
          <span data-text="WHITE">WHITE</span>
          <span className="l2 out">NOISE</span>
        </h1>
        <div className="sub">
          <span className="tag solid">COMING SOON</span>
          <a className="tag" href="#physical">12&quot; VINYL</a>
          <a className="tag" href="#physical">CD</a>
          <a className="tag" href="#tracklist">DIGITAL</a>
          <span>Recorded between signal &amp; static.</span>
        </div>
      </div>
    </header>);

}

function Trailer() {
  const ref = useReveal();
  const [playing, setPlaying] = useStateS(false);
  const [prog, setProg] = useStateS(0);
  useEffectS(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setProg((p) => {if (p >= 100) {clearInterval(id);setPlaying(false);return 0;}return p + 0.5;});
    }, 40);
    return () => clearInterval(id);
  }, [playing]);
  return (
    <section className="section" id="trailer">
      <div className="wrap">
        <div ref={ref} data-reveal>
          <Kicker n="01">Album Trailer</Kicker>
          <h2 className="section-head">A Teaser<br />For The Static</h2>
        </div>
        <div className={"trailer-frame" + (playing ? " playing" : "")} data-reveal ref={useReveal()}
        onClick={() => setPlaying((v) => !v)}>
          <image-slot id="trailer-poster" fit="cover" placeholder="Drop trailer poster frame (16:9)"></image-slot>
          <span className="corner tl">REC ●</span>
          <span className="corner tr">00:90</span>
          <span className="corner bl">ALBUM TRAILER</span>
          <span className="corner br">{playing ? "PLAYING" : "PRESS PLAY"}</span>
          <div className="play-overlay">
            <div className="play-btn"><PlayIcon /></div>
          </div>
          <div className="scrub" style={{ width: prog + "%" }}></div>
        </div>
        <p className="trailer-note">▲ Placeholder player — drop your poster frame above; swap in the real video file at launch.</p>
      </div>
    </section>);

}

function Formats() {
  return (
    <section className="section" id="physical">
      <div className="wrap">
        <Reveal>
          <Kicker n="02">Physical Editions</Kicker>
          <h2 className="section-head">CD &amp; Vinyl</h2>
        </Reveal>
        <div className="formats">
          {/* VINYL */}
          <Reveal className="format-card">
            <div className="cap"><span>EDITION A</span><b>12&quot; VINYL</b></div>
            <div className="vinyl-stage">
              <div className="record">
                <div className="label"><image-slot id="vinyl-label" shape="circle" fit="cover" placeholder="Center label art"></image-slot></div>
                <div className="spindle"></div>
              </div>
              <div className="vinyl-sleeve"><image-slot id="vinyl-sleeve" fit="cover" placeholder="Sleeve / jacket art"></image-slot></div>
            </div>
            <h3>The Record</h3>
            <div className="specs"><span>180g black wax</span><span>Gatefold</span><span>Ltd. 500</span><span>45 RPM</span></div>
          </Reveal>
          {/* CD */}
          <Reveal className="format-card" delay={120}>
            <div className="cap"><span>EDITION B</span><b>COMPACT DISC</b></div>
            <div className="cd-stage">
              <div className="cd-disc">
                <image-slot id="cd-disc-art" shape="circle" fit="cover" placeholder="Disc face"></image-slot>
                <div className="hole"></div>
              </div>
              <div className="cd-case"><image-slot id="cd-cover" fit="cover" placeholder="CD cover art"></image-slot></div>
            </div>
            <h3>The Disc</h3>
            <div className="specs"><span>Digipak</span><span>16pp booklet</span><span>Lyrics</span></div>
          </Reveal>
        </div>
      </div>
    </section>);

}

function Posters() {
  const posters = [
  { id: "poster-1", tag: "A1 · TYPE" },
  { id: "poster-2", tag: "A1 · PORTRAIT" },
  { id: "poster-3", tag: "A1 · ABSTRACT" }];

  return (
    <section className="section" id="campaign">
      <div className="wrap">
        <Reveal>
          <Kicker n="03">Out-Of-Home Campaign</Kicker>
          <h2 className="section-head">Posters &amp;<br />Billboards</h2>
        </Reveal>
        <Reveal className="poster-grid">
          {posters.map((p, i) =>
          <div className="poster" key={p.id}>
              <svg-slot id={p.id} fit="cover" placeholder={"Poster " + (i + 1) + " (ISO A · 1:\u221A2)"}></svg-slot>
              <span className="tag">{p.tag}</span>
            </div>
          )}
        </Reveal>
        <Reveal className="billboard-wrap">
          <div className="billboard">
            <svg-slot id="billboard-1" fit="cover" placeholder="Billboard artwork — 48 sheet (16:5)"></svg-slot>
            <div className="frameline"></div>
            <span className="tag">BILLBOARD · 48 SHEET</span>
            <span className="tag br">OUT OF HOME</span>
          </div>
        </Reveal>
        <Reveal className="billboard-wrap" delay={100}>
          <div className="billboard">
            <svg-slot id="billboard-2" fit="cover" placeholder="Transit / digital board (16:5)"></svg-slot>
            <div className="frameline"></div>
            <span className="tag">DIGITAL · TRANSIT</span>
            <span className="tag br">MOTION READY</span>
          </div>
        </Reveal>
      </div>
    </section>);

}

Object.assign(window, { Nav, Hero, Trailer, Formats, Posters });