/* svg-slot.js — drop slot that ALSO accepts .svg (plus raster).
   Used for poster #3. Unlike <image-slot>, it does not canvas-re-encode:
   it stores the file as a data URL and shows it in an <img>, so vector
   SVGs stay crisp. SVGs loaded via <img> cannot execute script, so this
   is safe for display. Persists to localStorage by id. */
(function () {
  const ACCEPT = ['image/svg+xml', 'image/png', 'image/jpeg', 'image/webp', 'image/avif'];
  const KEY = (id) => 'svgslot:' + id;

  const icon =
    '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/>' +
    '<path d="m21 15-5-5L5 21"/></svg>';

  class SvgSlot extends HTMLElement {
    constructor() { super(); this._depth = 0; }

    connectedCallback() {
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

      ['dragenter', 'dragover', 'dragleave', 'drop'].forEach((t) => this.addEventListener(t, this));

      // restore
      try {
        const saved = localStorage.getItem(KEY(this.getAttribute('id')));
        if (saved) this._show(saved);
      } catch (e) {}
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
        this._show(url);
        try { localStorage.setItem(KEY(this.getAttribute('id')), url); } catch (e) { this._setError('Too large to save locally.'); }
      };
      reader.onerror = () => this._setError('Could not read file.');
      reader.readAsDataURL(file);
    }

    _show(url) { this._img.src = url; this._img.style.display = 'block'; this._empty.style.display = 'none'; }
    _clear() {
      this._img.src = ''; this._img.style.display = 'none'; this._empty.style.display = 'flex';
      try { localStorage.removeItem(KEY(this.getAttribute('id'))); } catch (e) {}
    }
    _setError(msg) {
      if (!msg) { this._err.style.display = 'none'; return; }
      this._err.textContent = msg; this._err.style.display = 'block';
      clearTimeout(this._et); this._et = setTimeout(() => { this._err.style.display = 'none'; }, 3000);
    }
  }

  if (!customElements.get('svg-slot')) customElements.define('svg-slot', SvgSlot);
})();
