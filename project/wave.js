/* ============================================================
   wave.js — the continuous signal
   A single meandering, sine-like waveform that weaves DOWN the whole
   page (below the hero, through the footer) on a fixed full-viewport
   canvas behind all content. It is the connective thread that used to
   be the record groove — now site-wide.

   Behaviour (per the brief):
     • smooth oscillating line, a couple of layered passes for depth;
     • meanders left/right as it travels down the page;
     • scroll-reactive: amplitude swells at each transition seam and
       reacts a little to scroll speed; a moving accent "playhead"
       tracks the viewport centre as you scroll;
     • automatically dimmed wherever it would cross text or images, so
       it never fights the content — bright in the whitespace, ghosted
       behind type/media.
   Pure vanilla, no deps. Honours prefers-reduced-motion (no idle
   motion / no speed reactivity; still redraws the correct slice on
   scroll so the line stays put relative to the page).
   ============================================================ */
(function () {
  "use strict";

  var VIS = 8;                      // 1..10 visibility (from the brief)
  var visK = VIS / 10;

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var canvas, ctx, dpr = 1, vw = 0, vh = 0;
  var maskCanvas, maskCtx;          // offscreen feather mask (blur works in source-over here)
  var heroBottom = 0;               // document Y where the wave begins
  var waveEnd = Infinity;           // document Y where the wave stops (top of footer)
  var seams = [];                   // [{ y, sigma }] document-space swell centres
  var avoid = new Set();            // content elements currently near the viewport
  var io = null;

  // colour probes — resolve the live CSS vars (incl. oklch + tweaks) to rgb
  var fgProbe, accProbe;

  // scroll state
  var sLast = 0, vel = 0, lastActivity = 0, raf = 0;

  var LAYERS = [
    { k: 1.18, phase: 0.0, freq: 0.00150, alpha: 0.55, w: 1.1 },   // back, wider & fainter
    { k: 1.00, phase: 1.7, freq: 0.00178, alpha: 1.00, w: 1.6 }    // front
  ];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function scrollY() {
    if (typeof window.__waveScrollOverride === "number") return window.__waveScrollOverride;
    return window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
  }

  function rgba(probe, a) {
    var c = getComputedStyle(probe).color;                 // "rgb(r, g, b)"
    return c.replace(/rgba?\(([^)]+)\)/, function (_, inner) {
      var p = inner.split(",").slice(0, 3).join(",");
      return "rgba(" + p + "," + a + ")";
    });
  }

  // ---- layout scan: hero bottom + seam swell centres (document space) ----
  function scan() {
    var sy = scrollY();
    var hero = document.querySelector(".hero");
    heroBottom = hero ? (hero.getBoundingClientRect().bottom + sy) : 0;
    var footer = document.querySelector(".footer");
    waveEnd = footer ? (footer.getBoundingClientRect().top + sy) : Infinity;
    seams = [];
    var nodes = document.querySelectorAll("[data-interlude]");
    for (var i = 0; i < nodes.length; i++) {
      var r = nodes[i].getBoundingClientRect();
      seams.push({ y: r.top + sy + r.height / 2, sigma: Math.max(120, r.height * 0.72) });
    }
  }

  // amplitude at a document Y: calm base once past the hero, big swells at seams
  function ampAt(docY) {
    if (docY <= heroBottom || docY >= waveEnd) return 0;
    var base = vw * 0.155 * (0.55 + 0.6 * visK);
    var swell = 0;
    for (var i = 0; i < seams.length; i++) {
      var d = (docY - seams[i].y) / seams[i].sigma;
      swell += Math.exp(-d * d) * vw * 0.34;
    }
    var fin = clamp((docY - heroBottom) / 320, 0, 1);     // ease in just below hero
    var finOut = clamp((waveEnd - docY) / 320, 0, 1);     // ease out into the footer
    return (base + swell) * fin * finOut;
  }

  // horizontal position of a layer's line at document Y
  function xAt(docY, L) {
    var t = docY * L.freq + L.phase;
    var m = Math.sin(t) * 0.62 + Math.sin(t * 0.43 + 1.3) * 0.38;  // organic meander
    return vw * 0.5 + m * ampAt(docY) * L.k;
  }

  // ---- content-aware erase: dim the wave wherever it overlaps text / media ----
  var AVOID_SEL = [
    "img", "image-slot", "svg-slot", "video", "canvas.viz",
    "h1", "h2", "h3", "h4", "h5", "p", "li", "blockquote",
    ".section-head", ".seam-word", ".cap", ".specs", ".tracklist",
    ".fmt-tab", ".tag", ".brand", ".links", ".cat", ".campaign-hint",
    "button", ".play-btn", ".credits .col", ".stream a"
  ].map(function (s) { return "#root " + s; }).join(",");

  function observeAvoid() {
    if (io) io.disconnect();
    io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) avoid.add(entries[i].target);
        else avoid.delete(entries[i].target);
      }
      schedule();
    }, { rootMargin: "300px 0px" });
    var els = document.querySelectorAll(AVOID_SEL);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      // In the Posters & Billboards campaign, keep the line visible everywhere
      // except directly behind the artwork itself — so ignore headings, the
      // hint and the corner tags; only the poster images / billboard slots dim.
      if (el.closest && el.closest("#campaign")) {
        var tag = el.tagName.toLowerCase();
        if (tag !== "img" && tag !== "svg-slot" && tag !== "image-slot") continue;
      }
      io.observe(el);
    }
  }

  // Feather a rect into the mask: solid core that ramps to zero over `f` px on
  // every edge & corner, using gradients (canvas ctx.filter blur is a no-op in
  // this engine, so we cannot rely on it). The regions tile the rect exactly,
  // so there is no additive overlap within a single element.
  function featherRect(c, x, y, w, h, f, A) {
    function col(a) { return "rgba(0,0,0," + a + ")"; }
    var x2 = x + w, y2 = y + h, ix = x + f, iy = y + f, ix2 = x2 - f, iy2 = y2 - f;
    var iw = w - 2 * f, ih = h - 2 * f, g;
    // core
    c.fillStyle = col(A); c.fillRect(ix, iy, iw, ih);
    // top / bottom edges
    g = c.createLinearGradient(0, y, 0, iy); g.addColorStop(0, col(0)); g.addColorStop(1, col(A));
    c.fillStyle = g; c.fillRect(ix, y, iw, f);
    g = c.createLinearGradient(0, iy2, 0, y2); g.addColorStop(0, col(A)); g.addColorStop(1, col(0));
    c.fillStyle = g; c.fillRect(ix, iy2, iw, f);
    // left / right edges
    g = c.createLinearGradient(x, 0, ix, 0); g.addColorStop(0, col(0)); g.addColorStop(1, col(A));
    c.fillStyle = g; c.fillRect(x, iy, f, ih);
    g = c.createLinearGradient(ix2, 0, x2, 0); g.addColorStop(0, col(A)); g.addColorStop(1, col(0));
    c.fillStyle = g; c.fillRect(ix2, iy, f, ih);
    // corners (radial ramp from the inner corner outward)
    function corner(cx, cy, rx, ry) {
      var rg = c.createRadialGradient(cx, cy, 0, cx, cy, f);
      rg.addColorStop(0, col(A)); rg.addColorStop(1, col(0));
      c.fillStyle = rg; c.fillRect(rx, ry, f, f);
    }
    corner(ix, iy, x, y);
    corner(ix2, iy, ix2, y);
    corner(ix, iy2, x, iy2);
    corner(ix2, iy2, ix2, iy2);
  }

  function dimUnderContent() {
    if (!maskCtx) return;
    // Build a feathered erase-mask on the offscreen canvas, then composite it
    // onto the main canvas with destination-out. The gradient feather (~28px)
    // lets the line ramp down smoothly toward its ~16% ghost as it approaches
    // an element, instead of snapping from full brightness to the ghost.
    var A = 0.84, F = 28;
    maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    maskCtx.clearRect(0, 0, vw, vh);
    maskCtx.globalCompositeOperation = "source-over";

    avoid.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -80 || r.top > vh + 80 || r.width < 2 || r.height < 2) return;
      // The campaign artwork blocks sit in a full-width column stacked with tiny
      // (~22px) gaps, and both wave lines run down the centre. A normal outward
      // pad would bleed the dim into those gaps from both sides and swallow the
      // line. So for the posters/billboards the feather is purely INWARD (no
      // outward pad): the gaps between artwork stay fully bright and both lines
      // remain visible there, while the line still fades smoothly as it slides
      // behind each piece.
      var pad = (el.closest && el.closest("#campaign")) ? 0 : 6;
      var x = r.left - pad, y = r.top - pad, w = r.width + pad * 2, h = r.height + pad * 2;
      var f = Math.min(F, w / 2, h / 2);
      featherRect(maskCtx, x, y, w, h, f, A);
    });

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "destination-out";
    ctx.drawImage(maskCanvas, 0, 0);
    ctx.restore();
  }

  // ---- draw one frame (canvas is fixed; we render the on-screen slice) ----
  function draw() {
    var sy = scrollY();
    vel += (Math.min(Math.abs(sy - sLast), 200) - vel) * 0.25;
    sLast = sy;
    var speedK = reduce ? 0 : clamp(vel / 60, 0, 1);

    ctx.clearRect(0, 0, vw, vh);

    var step = 7;
    var i, y, docY;
    for (var li = 0; li < LAYERS.length; li++) {
      var L = LAYERS[li];
      ctx.beginPath();
      var started = false;
      for (y = -step; y <= vh + step; y += step) {
        docY = sy + y;
        if (docY <= heroBottom || docY >= waveEnd) { started = false; continue; }
        var x = xAt(docY, L);
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(fgProbe, (0.10 + 0.17 * visK) * L.alpha);
      ctx.lineWidth = (L.w + speedK * 0.5) * dpr;
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    // moving accent playhead — rides the FRONT line at the viewport centre
    var pDocY = sy + vh * 0.5;
    if (pDocY > heroBottom + 30 && pDocY < waveEnd - 30) {
      var FL = LAYERS[LAYERS.length - 1];
      // a short bright segment of the line around the playhead
      ctx.beginPath();
      var first = true;
      for (y = vh * 0.5 - 80; y <= vh * 0.5 + 80; y += step) {
        var dy = sy + y, xx = xAt(dy, FL);
        if (first) { ctx.moveTo(xx, y); first = false; } else ctx.lineTo(xx, y);
      }
      ctx.strokeStyle = rgba(accProbe, 0.85);
      ctx.lineWidth = (2.0 + speedK * 1.2) * dpr;
      ctx.lineJoin = "round";
      ctx.shadowColor = rgba(accProbe, 0.6);
      ctx.shadowBlur = (10 + speedK * 14) * dpr;
      ctx.stroke();
      ctx.shadowBlur = 0;
      // the playhead dot
      var px = xAt(pDocY, FL);
      ctx.beginPath();
      ctx.arc(px, vh * 0.5, (3.2 + speedK * 1.4) * dpr, 0, Math.PI * 2);
      ctx.fillStyle = rgba(accProbe, 0.95);
      ctx.shadowColor = rgba(accProbe, 0.7);
      ctx.shadowBlur = (12 + speedK * 16) * dpr;
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    dimUnderContent();
  }

  // ---- scheduling: redraw on scroll/resize, idle out after activity stops ----
  function loop() {
    raf = 0;
    draw();
    var idle = performance.now() - lastActivity;
    // keep running while there's residual scroll velocity to settle, then rest
    if (idle < 650 || vel > 0.3) raf = requestAnimationFrame(loop);
  }
  function schedule() { lastActivity = performance.now(); if (!raf) raf = requestAnimationFrame(loop); }

  function setSize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = window.innerWidth; vh = window.innerHeight;
    canvas.width = vw * dpr; canvas.height = vh * dpr;
    canvas.style.width = vw + "px"; canvas.style.height = vh + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!maskCanvas) { maskCanvas = document.createElement("canvas"); maskCtx = maskCanvas.getContext("2d"); }
    maskCanvas.width = vw * dpr; maskCanvas.height = vh * dpr;
  }

  function onResize() { setSize(); scan(); schedule(); }

  function build() {
    canvas = document.createElement("canvas");
    canvas.className = "wave-field";
    canvas.setAttribute("aria-hidden", "true");
    var root = document.getElementById("root");
    document.body.insertBefore(canvas, root);
    ctx = canvas.getContext("2d");

    fgProbe = document.createElement("span");
    accProbe = document.createElement("span");
    fgProbe.style.cssText = accProbe.style.cssText =
      "position:absolute;left:-9999px;top:-9999px;width:0;height:0;pointer-events:none;";
    fgProbe.style.color = "var(--fg)";
    accProbe.style.color = "var(--accent)";
    document.body.appendChild(fgProbe);
    document.body.appendChild(accProbe);

    setSize();
    scan();
    observeAvoid();

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    // re-scan when React re-renders (format switch, track toggles, slot drops)
    var root2 = document.getElementById("root");
    if (root2) {
      var mo = new MutationObserver(function () {
        clearTimeout(build._t);
        build._t = setTimeout(function () { scan(); observeAvoid(); schedule(); }, 160);
      });
      mo.observe(root2, { childList: true, subtree: true });
    }

    window.addEventListener("wave:redraw", function () { scan(); schedule(); });
    // synchronous render hook (used for verification; harmless in production)
    window.__waveForce = function (s) {
      var prev = window.__waveScrollOverride;
      window.__waveScrollOverride = undefined;   // scan layout against the REAL scroll
      scan();
      window.__waveScrollOverride = (typeof s === "number") ? s : prev;
      draw();
    };
    schedule();
  }

  // boot once content has mounted (mirrors motion.js). rAF is the primary tick,
  // with a setTimeout fallback so we still boot where rAF is throttled.
  var booted = false;
  function boot() {
    if (booted) return;
    if (!document.getElementById("root") || !document.querySelector(".hero") || !document.querySelector("[data-interlude]")) {
      requestAnimationFrame(boot);
      setTimeout(boot, 250);
      return;
    }
    booted = true;
    build();
  }
  boot();
})();
