/* svg-slot.js — drop slot that ALSO accepts .svg (plus raster).
   Used for the campaign posters/billboards. Unlike <image-slot>, it does not
   canvas-re-encode: it stores the file as a data URL and shows it in an
   <img>, so vector SVGs stay crisp. SVGs loaded via <img> cannot execute
   script, so this is safe for display.

   Persistence: drops are saved to the PROJECT via a `.svg-slots.state.json`
   sidecar (read via fetch, written via window.omelette.writeFile — same
   pattern as image-slot.js), so dropped artwork travels with the project as
   an asset. localStorage is kept as a read fallback and is migrated into
   the sidecar on first load. */
(function () {
  const ACCEPT = ['image/svg+xml', 'image/png', 'image/jpeg', 'image/webp', 'image/avif'];
  const STATE_FILE = '.svg-slots.state.json';
  const LS_KEY = (id) => 'svgslot:' + id;

  // ── Shared sidecar store ────────────────────────────────────────────────
  const subs = new Set();
  let slots = {};
  const tombstones = new Set(); // ids cleared before the fetch resolved
  let loaded = false;
  let loadP = null;

  function load() {
    if (loadP) return loadP;
    loadP = fetch(STATE_FILE)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j && typeof j === 'object') {
          // In-memory changes (drop/clear racing ahead of fetch) win.
          slots = Object.assign({}, j, slots);
          for (const id of tombstones) delete slots[id];
        }
        tombstones.clear();
      })
      .catch(() => {})
      .then(() => { loaded = true; subs.forEach((fn) => fn()); });
    return loadP;
  }

  // Serialized writes — a save requested mid-flight re-fires on completion.
  let saving = false;
  let saveDirty = false;
  function save() {
    if (saving) { saveDirty = true; return; }
    const w = window.omelette && window.omelette.writeFile;
    if (!w) return;
    saving = true;
    Promise.resolve(w(STATE_FILE, JSON.stringify(slots)))
      .catch(() => {})
      .then(() => { saving = false; if (saveDirty) { saveDirty = false; save(); } });
  }

  // Sidecar values are not guaranteed canvas-originated — only trust
  // data:image/ URLs.
  function getSlot(id) {
    const v = id ? slots[id] : null;
    return v && /^data:image\//i.test(v) ? v : null;
  }

  function setSlot(id, url) {
    if (!id) return;
    if (url) { slots[id] = url; tombstones.delete(id); }
    else { delete slots[id]; if (!loaded) tombstones.add(id); }
    subs.forEach((fn) => fn());
    if (loaded) save(); else load().then(save);
  }

  // Read accessor for the gallery (and anyone else). Falls back to
  // localStorage so legacy drops still show before migration completes.
  window.svgSlotArt = function (id) {
    const v = getSlot(id);
    if (v) return v;
    try {
      const ls = localStorage.getItem(LS_KEY(id));
      return ls && /^data:image\//i.test(ls) ? ls : null;
    } catch (e) { return null; }
  };

  const icon =
    '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/>' +
    '<path d="m21 15-5-5L5 21"/></svg>';

  class SvgSlot extends HTMLElement {
    constructor() { super(); this._depth = 0; this._subFn = () => this._sync(); }

    connectedCallback() {
      if (!this.shadowRoot) {
        const fit = this.getAttribute('fit') || 'cover';
        const ph = this.getAttribute('placeholder') || 'Drop image';
        const root = this.attachShadow({ mode: 'open' });
        root.innerHTML =
          '<style>' +
          ':host{display:block;position:relative;overflow:hidden;background:transparent;' +
          '  font-family:"Space Mono",ui-monospace,monospace;color:#8d8d88}' +
          '.img{position:absolute;inset:0;width:100%;height:100%;object-fit:' + fit + ';display:none}' +
          '.empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;' +
          '  justify-content:center;gap:6px;text-align:center;padding:12px;box-sizing:border-box;' +
          '  cursor:pointer;user-select:none;border:1px dashed rgba(141,141,136,.35)}' +
          '.empty svg{opacity:.45}' +
          '.empty .cap{max-width:90%;font-weight:500;letter-spacing:.01em;font-size:12px}' +
          '.empty .sub{font-size:10px;opacity:.7;letter-spacing:.08em;text-transform:uppercase}' +
          ':host([data-over]) .empty{border-color:var(--accent,#d33);color:var(--accent,#d33)}' +
          '.ctl{position:absolute;top:8px;right:8px;display:none;gap:6px;z-index:4}' +
          ':host(:hover) .ctl{display:flex}' +
          '.ctl button{font:inherit;font-size:10px;letter-spacing:.08em;text-transform:uppercase;' +
          '  padding:5px 9px;border:1px solid rgba(255,255,255,.4);background:rgba(0,0,0,.55);' +
          '  color:#fff;cursor:pointer;border-radius:2px}' +
          '.ctl button:hover{background:var(--accent,#d33);border-color:var(--accent,#d33)}' +
          '.err{position:absolute;left:8px;bottom:8px;z-index:5;font-size:10px;color:#fff;' +
          '  background:#c0392b;padding:4px 8px;border-radius:2px;display:none}' +
          '</style>' +
          '<img class="img" alt="">' +
          '<div class="empty"><span>' + icon + '</span>' +
          '<span class="cap"></span><span class="sub">SVG · PNG · JPG</span></div>' +
          '<div class="ctl"><button data-act="replace">Replace</button>' +
          '<button data-act="clear">Remove</button></div>' +
          '<div class="err"></div>' +
          '<input type="file" accept="' + ACCEPT.join(',') + '" hidden>';

        this._img = root.querySelector('.img');
        this._empty = root.querySelector('.empty');
        this._cap = root.querySelector('.cap');
        this._err = root.querySelector('.err');
        this._input = root.querySelector('input');
        this._cap.textContent = ph;

        this._empty.addEventListener('click', () => this._input.click());
        root.querySelector('[data-act="replace"]').addEventListener('click', () => this._input.click());
        root.querySelector('[data-act="clear"]').addEventListener('click', () => this._clear());
        this._input.addEventListener('change', () => { if (this._input.files[0]) this._ingest(this._input.files[0]); });
      }

      ['dragenter', 'dragover', 'dragleave', 'drop'].forEach((t) => this.addEventListener(t, this));
      subs.add(this._subFn);

      // Restore: localStorage shows instantly; sidecar hydrates via _sync
      // once the fetch lands. Then migrate any legacy localStorage-only
      // value into the sidecar so it becomes a saved project asset.
      this._sync();
      const id = this.getAttribute('id');
      load().then(() => {
        if (id && !getSlot(id)) {
          try {
            const ls = localStorage.getItem(LS_KEY(id));
            if (ls && /^data:image\//i.test(ls)) setSlot(id, ls);
          } catch (e) {}
        }
        this._sync();
      });
    }

    disconnectedCallback() {
      ['dragenter', 'dragover', 'dragleave', 'drop'].forEach((t) => this.removeEventListener(t, this));
      subs.delete(this._subFn);
    }

    handleEvent(e) {
      if (e.type === 'dragenter' || e.type === 'dragover') {
        e.preventDefault(); e.stopPropagation();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
        if (e.type === 'dragenter') this._depth++;
        this.setAttribute('data-over', '');
      } else if (e.type === 'dragleave') {
        if (--this._depth <= 0) { this._depth = 0; this.removeAttribute('data-over'); }
      } else if (e.type === 'drop') {
        e.preventDefault(); e.stopPropagation();
        this._depth = 0; this.removeAttribute('data-over');
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) this._ingest(f);
      }
    }

    _ingest(file) {
      this._setError(null);
      const type = file.type || (/\.svg$/i.test(file.name) ? 'image/svg+xml' : '');
      if (ACCEPT.indexOf(type) < 0) { this._setError('Drop an SVG, PNG, JPEG or WebP.'); return; }
      const reader = new FileReader();
      reader.onload = () => {
        const url = reader.result;
        const id = this.getAttribute('id');
        // Save to the project sidecar (asset) — localStorage kept in sync
        // as a fallback for read-only contexts.
        setSlot(id, url);
        try { localStorage.setItem(LS_KEY(id), url); } catch (e) {}
        this._show(url);
      };
      reader.onerror = () => this._setError('Could not read file.');
      reader.readAsDataURL(file);
    }

    _sync() {
      const url = window.svgSlotArt(this.getAttribute('id'));
      if (url) this._show(url); else this._showEmpty();
    }

    _show(url) {
      if (this._img.getAttribute('src') !== url) this._img.src = url;
      this._img.style.display = 'block'; this._empty.style.display = 'none';
    }
    _showEmpty() {
      this._img.removeAttribute('src'); this._img.style.display = 'none';
      this._empty.style.display = 'flex';
    }
    _clear() {
      const id = this.getAttribute('id');
      setSlot(id, null);
      try { localStorage.removeItem(LS_KEY(id)); } catch (e) {}
      this._showEmpty();
    }
    _setError(msg) {
      if (!msg) { this._err.style.display = 'none'; return; }
      this._err.textContent = msg; this._err.style.display = 'block';
      clearTimeout(this._et); this._et = setTimeout(() => { this._err.style.display = 'none'; }, 3000);
    }
  }

  if (!customElements.get('svg-slot')) customElements.define('svg-slot', SvgSlot);
})();
