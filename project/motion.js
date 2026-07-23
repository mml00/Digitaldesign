/* ============================================================
   motion.js — parallax & interaction controller (vanilla, no deps)
   Runs ONE rAF loop for: hero parallax + cursor-follow, section /
   interlude heading scrub, grain-field parallax, poster art drift,
   and scroll-linked vinyl/CD rotation. Delegated pointer handlers
   add 3D tilt (posters, CD case) and click-to-spin (vinyl, CD).

   Desktop-first: tilt + cursor-follow are gated to fine pointers.
   The script is a plain <script> placed after the Babel app, so it
   self-schedules until React has mounted the DOM, then wires up.
   ============================================================ */
(function () {
  "use strict";

  var P = 0.8;                 // parallax strength 8/10 (user choice)
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  // ---- shared mutable state ----
  var scrollY = window.pageYOffset || 0;
  var prevScrollY = scrollY;
  var heroMX = 0, heroMY = 0;        // hero cursor offset, -1..1
  var heroMXt = 0, heroMYt = 0;      // eased toward target
  var mx = -1, my = -1;              // global cursor (client coords) for disc hover/tilt
  var vinyl = { angle: 0, pull: 0, pullT: 0, vel: 0, velT: 0, tiltX: 0, tiltY: 0, hover: false };
  var cd    = { angle: 0, pull: 0, pullT: 0, vel: 0, velT: 0, tiltX: 0, tiltY: 0, hover: false };
  // symmetric ease-in-out so the open and close halves share the same speed curve
  function easeIO(x){ return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }

  // ---- cached nodes (refreshed on mutation / resize) ----
  var els = {};
  function refresh() {
    els.hero    = document.querySelector(".hero");
    els.heroBg  = document.querySelector(".hero .bg");
    els.heroH1  = document.querySelector(".hero h1");
    els.heads   = Array.prototype.slice.call(document.querySelectorAll(".section-head, .seam-line"));
    els.noise   = Array.prototype.slice.call(document.querySelectorAll(".seam-noise"));
    els.posterArt = Array.prototype.slice.call(document.querySelectorAll(
      ".poster > svg-slot, .poster > image-slot, .poster > img.poster-baked, .billboard > svg-slot, .billboard > image-slot"));
    els.vinylStage = document.querySelector(".vinyl-stage");
    els.record     = document.querySelector(".vinyl-stage .record");
    els.sleeve     = document.querySelector(".vinyl-stage .vinyl-sleeve");
    els.cdStage    = document.querySelector(".cd-stage");
    els.cdDisc     = document.querySelector(".cd-stage .cd-disc");
    els.cdCase     = document.querySelector(".cd-stage .cd-case");
    els.fmtViewport = document.querySelector(".fmt-viewport");
    els.nav = document.querySelector(".nav");
    els.trailerFrame = document.querySelector(".trailer-frame");
  }

  var vh = window.innerHeight || 1;
  function onResize() { vh = window.innerHeight || 1; refresh(); }

  // ---- hero cursor-follow (fine pointers, hero only) ----
  function bindHeroCursor() {
    if (!finePointer) return;
    document.addEventListener("mousemove", function (e) {
      var h = els.hero; if (!h) return;
      var r = h.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;          // hero off-screen: ignore
      heroMX = ((e.clientX - r.left) / r.width) * 2 - 1;
      heroMY = ((e.clientY - r.top) / r.height) * 2 - 1;
    }, { passive: true });
    if (els.hero) {
      els.hero.addEventListener("mouseleave", function () { heroMX = 0; heroMY = 0; });
    }
  }

  // ---- global cursor tracking (always on, so disc hover works regardless of
  // the finePointer heuristic and is testable). Poster/CD tilt flourishes stay
  // gated to fine pointers below. ----
  function bindCursor() {
    window.addEventListener("mousemove", function (e) {
      mx = e.clientX; my = e.clientY;
    }, { passive: true });
  }

  // ---- delegated pointer: poster / billboard tilt ----
  function bindTilt() {
    if (!finePointer) return;
    document.addEventListener("mousemove", function (e) {
      var card = e.target.closest && e.target.closest(".poster, .billboard");
      if (card) {
        var r = card.getBoundingClientRect();
        var x = ((e.clientX - r.left) / r.width) * 2 - 1;
        var y = ((e.clientY - r.top) / r.height) * 2 - 1;
        card.classList.add("tilting");
        card.style.transform =
          "perspective(1000px) rotateY(" + (x * 9).toFixed(2) + "deg) rotateX(" +
          (-y * 9).toFixed(2) + "deg) scale(1.03)";
      }
    }, { passive: true });
    document.addEventListener("mouseout", function (e) {
      var card = e.target.closest && e.target.closest(".poster, .billboard");
      if (card && (!e.relatedTarget || !card.contains(e.relatedTarget))) {
        card.classList.remove("tilting");
        card.style.transform = "";
      }
    });
  }

  // ---- per-frame transforms ----
  function inView(r) { return r.bottom > -120 && r.top < vh + 120; }

  function frame(now) {
    requestAnimationFrame(frame);
    var t = now || performance.now();
    var dt = Math.min(0.05, (t - (frame._last || t)) / 1000); frame._last = t;

    scrollY = window.pageYOffset || 0;
    var scrollDelta = scrollY - prevScrollY;
    prevScrollY = scrollY;

    // ease hero cursor
    heroMXt += (heroMX - heroMXt) * 0.08;
    heroMYt += (heroMY - heroMYt) * 0.08;

    // HERO bg parallax (slower than content) + cursor depth
    if (els.heroBg && els.hero) {
      var hr = els.hero.getBoundingClientRect();
      if (inView(hr)) {
        var past = Math.max(0, -hr.top);                 // px scrolled into hero
        var py = past * 0.12 * P;                         // bg sinks slower
        var cx = heroMXt * 20 * P, cy = heroMYt * 20 * P; // cursor depth
        els.heroBg.style.transform =
          "scale(1.28) translate3d(" + cx.toFixed(1) + "px," + (py + cy).toFixed(1) + "px,0)";
        if (els.heroH1) {
          els.heroH1.style.transform =
            "translate3d(" + (heroMXt * -12 * P).toFixed(1) + "px," + (heroMYt * -8 * P).toFixed(1) + "px,0)";
        }
      }
    }

    // NAV: hide while the full-screen video fills the viewport, show otherwise
    if (els.nav && els.trailerFrame) {
      var tf = els.trailerFrame.getBoundingClientRect();
      var inVideo = tf.top < 60 && tf.bottom > vh * 0.45;
      els.nav.classList.toggle("nav-hidden", inVideo);
    }

    // SECTION / INTERLUDE heading scrub
    for (var i = 0; i < els.heads.length; i++) {
      var h = els.heads[i], r = h.getBoundingClientRect();
      if (!inView(r)) continue;
      var dist = (r.top + r.height / 2) - vh / 2;         // +below center / -above
      var off = Math.max(-46, Math.min(46, -dist * 0.06 * P));
      h.style.transform = "translate3d(0," + off.toFixed(1) + "px,0)";
    }

    // GRAIN fields parallax (stronger for depth)
    for (var n = 0; n < els.noise.length; n++) {
      var nz = els.noise[n], nr = nz.getBoundingClientRect();
      if (!inView(nr)) continue;
      var nd = (nr.top + nr.height / 2) - vh / 2;
      nz.style.transform = "translate3d(0," + (-nd * 0.12 * P).toFixed(1) + "px,0)";
    }

    // POSTER / BILLBOARD art drift within frame
    for (var p = 0; p < els.posterArt.length; p++) {
      var a = els.posterArt[p], ar = a.getBoundingClientRect();
      if (!inView(ar)) continue;
      var isBillboard = a.parentNode && a.parentNode.classList.contains("billboard");
      if (isBillboard) { a.style.transform = "none"; continue; }
      var ad = (ar.top + ar.height / 2) - vh / 2;
      var ay = Math.max(-26, Math.min(26, -ad * 0.045 * P));
      a.style.transform = "scale(1.12) translate3d(0," + ay.toFixed(1) + "px,0)";
    }

    // ---- disc hover + tilt from the STABLE viewport rect (the .fmt-viewport
    // never translates, so the disc sliding out can't flip hover on/off). ----
    var discHover = false, tiltTX = 0, tiltTY = 0;
    if (els.fmtViewport) {
      var fr = els.fmtViewport.getBoundingClientRect();
      if (inView(fr) && mx >= fr.left && mx <= fr.right && my >= fr.top && my <= fr.bottom) {
        discHover = true;
        tiltTY = (((mx - fr.left) / fr.width) * 2 - 1) * 8;
        tiltTX = -(((my - fr.top) / fr.height) * 2 - 1) * 8;
      }
    }

    // VINYL: at rest the record sits BEHIND the sleeve (translateZ-, occluded).
    // On hover it plays out in three clean beats so it NEVER clips the cover:
    //   A  slide fully out to the side, still behind  (emerges from behind)
    //   B1 once completely clear, float forward in Z  (crosses the cover plane
    //       only while there is zero overlap, so no clipping)
    //   B2 glide back to hover over the sleeve's centre, now in front
    // Reversing hover runs the same beats backwards, so it's always clip-free.
    if (els.vinylStage) {
      vinyl.hover = discHover;
      vinyl.tiltX += (tiltTX - vinyl.tiltX) * 0.12;
      vinyl.tiltY += (tiltTY - vinyl.tiltY) * 0.12;
      els.vinylStage.style.transform =
        "rotateX(" + vinyl.tiltX.toFixed(2) + "deg) rotateY(" + vinyl.tiltY.toFixed(2) + "deg)";
    }
    if (els.record) {
      vinyl.velT = vinyl.hover ? 150 : 20;                           // deg/sec
      vinyl.vel += (vinyl.velT - vinyl.vel) * 0.06;
      vinyl.angle += vinyl.vel * dt + scrollDelta * 0.4 * P;
      // constant-rate progress + symmetric ease: moving apart (beat A) now takes
      // the same time as coming back together (beat B2), instead of front-loading.
      vinyl.pull += (vinyl.hover ? 1 : -1) * Math.min(dt, 0.05) / 0.9;
      vinyl.pull = Math.min(1, Math.max(0, vinyl.pull));
      var vp = easeIO(vinyl.pull);
      var vA  = Math.min(1, vp / 0.4);                              // slide out (behind)
      var vB1 = Math.min(1, Math.max(0, (vp - 0.40) / 0.25));       // float forward (held out)
      var vB2 = Math.min(1, Math.max(0, (vp - 0.65) / 0.35));       // glide back to centre (front)
      var V_OUT = -62;                                              // % of disc width — modest so the disc stays fully on screen
      var vx = V_OUT * vA - V_OUT * vB2;                            // 0 -> -106 -> 0
      var vz = -34 + 84 * vB1;                                      // behind (-34) -> in front (+50)
      var vlift = vB2 * 6;                                          // settles up a touch over the centre
      var vturn = vB2 * 7;                                          // slight hand-held turn at the end
      els.record.style.transform =
        "translate(-50%,-50%) translateX(" + vx.toFixed(2) + "%) translateY(" + (-vlift).toFixed(2) +
        "%) translateZ(" + vz.toFixed(1) + "px) rotateY(" + (-vturn).toFixed(2) + "deg) rotate(" + vinyl.angle.toFixed(2) + "deg)";
      // sleeve holds still while the disc emerges & comes forward (keeps the
      // occlusion intact); only tips back once the disc is centred in front.
      // sleeve parts to the RIGHT as the disc slides out to the left, then glides
      // back on the return beat. It carries most of the separation so the disc
      // itself travels less and stays completely on screen.
      var S_OUT = 48;                                              // % of sleeve width
      var sx = S_OUT * vA - S_OUT * vB2;                            // 0 -> +48 -> 0
      if (els.sleeve) {
        els.sleeve.style.transform =
          "translate(-50%,-50%) translateX(" + sx.toFixed(2) + "%) translateZ(" + (-22 * vB2).toFixed(1) + "px) rotateX(" + (8 * vB2).toFixed(2) + "deg)";
      }
    }

    // CD: identical three-beat choreography (disc exits the other side).
    if (els.cdStage) {
      cd.hover = discHover;
      cd.tiltX += (tiltTX - cd.tiltX) * 0.12;
      cd.tiltY += (tiltTY - cd.tiltY) * 0.12;
      els.cdStage.style.transform =
        "rotateX(" + cd.tiltX.toFixed(2) + "deg) rotateY(" + cd.tiltY.toFixed(2) + "deg)";
    }
    if (els.cdDisc) {
      cd.velT = cd.hover ? 150 : 20;
      cd.vel += (cd.velT - cd.vel) * 0.06;
      cd.angle += cd.vel * dt + scrollDelta * 0.4 * P;
      cd.pull += (cd.hover ? 1 : -1) * Math.min(dt, 0.05) / 0.9;
      cd.pull = Math.min(1, Math.max(0, cd.pull));
      var cp = easeIO(cd.pull);
      var cA  = Math.min(1, cp / 0.4);
      var cB1 = Math.min(1, Math.max(0, (cp - 0.40) / 0.25));
      var cB2 = Math.min(1, Math.max(0, (cp - 0.65) / 0.35));
      var C_OUT = 62;                                              // disc travels less so it stays fully on screen
      var cx = C_OUT * cA - C_OUT * cB2;
      var cz = -34 + 84 * cB1;
      var clift = cB2 * 6;
      var cturn = cB2 * 7;
      els.cdDisc.style.transform =
        "translate(-50%,-50%) translateX(" + cx.toFixed(2) + "%) translateY(" + (-clift).toFixed(2) +
        "%) translateZ(" + cz.toFixed(1) + "px) rotateY(" + cturn.toFixed(2) + "deg) rotate(" + cd.angle.toFixed(2) + "deg)";
      // case parts LEFT as the disc exits right (mirrors the vinyl sleeve) and
      // carries most of the separation so the disc stays on screen.
      var CASE_OUT = 48;
      var ccx = -CASE_OUT * (cA - cB2);                            // 0 -> -48 -> 0
      if (els.cdCase) {
        els.cdCase.style.transform =
          "translate(-50%,-50%) translateX(" + ccx.toFixed(2) + "%) translateZ(" + (-22 * cB2).toFixed(1) + "px) rotateX(" + (8 * cB2).toFixed(2) + "deg)";
      }
    }
  }

  // ---- boot: wait for React to mount, then wire up once ----
  function boot() {
    if (!document.querySelector(".hero") || !document.querySelector(".tracklist")) {
      return requestAnimationFrame(boot);
    }
    document.documentElement.classList.add("js-motion");
    refresh();
    bindCursor();
    bindHeroCursor();
    bindTilt();
    window.addEventListener("resize", onResize, { passive: true });
    // re-cache when React re-renders (track toggles, slot drops, etc.)
    var mo = new MutationObserver(function () {
      clearTimeout(boot._t); boot._t = setTimeout(refresh, 120);
    });
    var root = document.getElementById("root");
    if (root) mo.observe(root, { childList: true, subtree: true });
    requestAnimationFrame(frame);
  }
  boot();
})();
