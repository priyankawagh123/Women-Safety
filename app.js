/* ==========================================================================
   SafeHer — Shared Core Utilities, SOS Modal, Siren, Fake Call & Navigation
   ========================================================================== */

(function () {
  const STORAGE_KEYS = {
    theme: 'ws_theme',
    contacts: 'ws_contacts',
    alerts: 'alerts',
    lastLocation: 'ws_last_location'
  };

  const DEFAULT_HELPLINES = [
    { id: 'h-112', name: 'National Emergency', number: '112', relation: 'All-in-One Helpline', builtin: true },
    { id: 'h-100', name: 'Police', number: '100', relation: 'Emergency Police', builtin: true },
    { id: 'h-1091', name: 'Women Helpline', number: '1091', relation: '24x7 Support', builtin: true },
    { id: 'h-181', name: 'Women Domestic Abuse', number: '181', relation: 'NCW / State Helpline', builtin: true },
    { id: 'h-1930', name: 'Cyber Crime Helpline', number: '1930', relation: 'Online Fraud & Abuse', builtin: true }
  ];

  // Apply saved theme immediately
  const savedTheme = localStorage.getItem(STORAGE_KEYS.theme) || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Toast container
  function getToastContainer() {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message, type = 'info', duration = 3500) {
    const container = getToastContainer();
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.setAttribute('role', 'status');
    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = '0.2s ease';
      setTimeout(() => toast.remove(), 220);
    }, duration);
  }

  // Contacts management
  function getCustomContacts() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.contacts)) || [];
    } catch {
      return [];
    }
  }

  function saveCustomContacts(list) {
    localStorage.setItem(STORAGE_KEYS.contacts, JSON.stringify(list));
  }

  function getAllContacts() {
    return [...DEFAULT_HELPLINES, ...getCustomContacts()];
  }

  function getPrimaryContact() {
    const custom = getCustomContacts();
    return custom.find(c => c.primary) || custom[0] || null;
  }

  // Location helper
  function getSavedLocation() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.lastLocation));
    } catch {
      return null;
    }
  }

  function saveLocation(coords) {
    const data = {
      lat: Number(coords.latitude.toFixed(6)),
      lon: Number(coords.longitude.toFixed(6)),
      accuracy: Math.round(coords.accuracy || 0),
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEYS.lastLocation, JSON.stringify(data));
    return data;
  }

  function fetchLocation() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported by your browser.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve(saveLocation(pos.coords)),
        (err) => {
          const msg = err.code === 1
            ? 'Location permission denied. Enable GPS in browser settings.'
            : 'Unable to fetch GPS location right now.';
          reject(new Error(msg));
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
      );
    });
  }

  function buildSosPayload(loc, customNote) {
    const baseMsg = customNote || '🚨 EMERGENCY SOS! I feel unsafe and need immediate help.';
    if (loc && typeof loc.lat === 'number' && typeof loc.lon === 'number') {
      const mapsLink = `https://maps.google.com/?q=${loc.lat},${loc.lon}`;
      const policeLink = `https://www.google.com/maps/search/Police+Station/@${loc.lat},${loc.lon},15z`;
      return {
        text: `${baseMsg}\nMy Live Location: ${mapsLink}\nCoordinates: ${loc.lat}, ${loc.lon} (±${loc.accuracy || '?'}m)\nNearest Police Stations: ${policeLink}`,
        mapsLink,
        policeLink,
        hospitalLink: `https://www.google.com/maps/search/Hospital/@${loc.lat},${loc.lon},15z`
      };
    }
    return {
      text: `${baseMsg}\n(GPS location unavailable — please call me immediately!)`,
      mapsLink: null,
      policeLink: 'https://www.google.com/maps/search/Police+Station/',
      hospitalLink: 'https://www.google.com/maps/search/Hospital/'
    };
  }

  function logAlertRecord(message, loc, severity = 'Urgent') {
    let alerts = [];
    try {
      alerts = JSON.parse(localStorage.getItem(STORAGE_KEYS.alerts)) || [];
    } catch {
      alerts = [];
    }
    const entry = {
      id: Date.now(),
      time: new Date().toLocaleString(),
      message,
      severity,
      location: loc ? `Lat: ${loc.lat}, Lon: ${loc.lon}` : 'Location unavailable',
      lat: loc ? loc.lat : null,
      lon: loc ? loc.lon : null
    };
    alerts.unshift(entry);
    localStorage.setItem(STORAGE_KEYS.alerts, JSON.stringify(alerts));
    return entry;
  }

  // ========================================================================
  // Web Audio Emergency Siren
  // ========================================================================
  let sirenCtx = null;
  let sirenOsc = null;
  let sirenGain = null;
  let sirenInterval = null;
  let sirenActive = false;

  function ensureSirenBanner() {
    let banner = document.getElementById('siren-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'siren-banner';
      banner.className = 'siren-banner';
      banner.innerHTML = `
        <span>🔊 EMERGENCY SIREN ACTIVE</span>
        <button type="button" class="btn btn-sm" style="background:#fff;color:#9f1239;" id="stop-siren-banner-btn">Stop Siren</button>
      `;
      document.body.prepend(banner);
      banner.querySelector('#stop-siren-banner-btn').addEventListener('click', stopSiren);
    }
    return banner;
  }

  function startSiren() {
    if (sirenActive) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      sirenCtx = new AudioCtx();
      sirenOsc = sirenCtx.createOscillator();
      sirenGain = sirenCtx.createGain();
      sirenOsc.type = 'sawtooth';
      sirenOsc.frequency.value = 880;
      sirenGain.gain.value = 0.25;
      sirenOsc.connect(sirenGain);
      sirenGain.connect(sirenCtx.destination);
      sirenOsc.start();

      let high = true;
      sirenInterval = setInterval(() => {
        if (sirenOsc && sirenCtx) {
          sirenOsc.frequency.setTargetAtTime(high ? 1240 : 760, sirenCtx.currentTime, 0.08);
          high = !high;
        }
      }, 360);

      sirenActive = true;
      ensureSirenBanner().classList.add('active');
      document.dispatchEvent(new CustomEvent('siren-state', { detail: { active: true } }));
      showToast('Emergency siren activated!', 'error');
    } catch {
      showToast('Could not start audio siren in this browser.', 'error');
    }
  }

  function stopSiren() {
    if (!sirenActive) return;
    clearInterval(sirenInterval);
    try {
      if (sirenOsc) sirenOsc.stop();
      if (sirenCtx) sirenCtx.close();
    } catch {
      // ignore cleanup errors
    }
    sirenOsc = null;
    sirenGain = null;
    sirenCtx = null;
    sirenActive = false;
    const banner = document.getElementById('siren-banner');
    if (banner) banner.classList.remove('active');
    document.dispatchEvent(new CustomEvent('siren-state', { detail: { active: false } }));
    showToast('Siren stopped.', 'info');
  }

  function toggleSiren() {
    if (sirenActive) stopSiren();
    else startSiren();
    return sirenActive;
  }

  // ========================================================================
  // Fake Incoming Call Simulator
  // ========================================================================
  let ringInterval = null;
  let ringCtx = null;
  let callTimerInterval = null;

  function playRingBurst() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!ringCtx) ringCtx = new AudioCtx();
      const osc = ringCtx.createOscillator();
      const gain = ringCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 440;
      gain.gain.value = 0.12;
      osc.connect(gain);
      gain.connect(ringCtx.destination);
      osc.start();
      setTimeout(() => {
        try { osc.stop(); } catch {}
      }, 450);
    } catch {
      // silent fallback
    }
  }

  function stopRingtone() {
    clearInterval(ringInterval);
    clearInterval(callTimerInterval);
    try {
      if (ringCtx) ringCtx.close();
    } catch {}
    ringCtx = null;
  }

  function showFakeCallScreen(callerName = 'Mom') {
    let screen = document.getElementById('fake-call-screen');
    if (!screen) {
      screen = document.createElement('div');
      screen.id = 'fake-call-screen';
      screen.className = 'fake-call-screen';
      document.body.appendChild(screen);
    }

    const initial = escapeHtml(callerName.trim().charAt(0).toUpperCase() || 'M');
    const safeName = escapeHtml(callerName);

    screen.innerHTML = `
      <div>
        <div class="caller-avatar">${initial}</div>
        <h2 style="color:#fff;font-size:1.9rem;margin-bottom:0.3rem;">${safeName}</h2>
        <p id="fake-call-status" style="color:#cbd5e1;font-size:1rem;">Incoming Mobile Call...</p>
      </div>
      <div id="fake-call-script" style="display:none;max-width:340px;background:rgba(255,255,255,0.08);padding:1rem;border-radius:14px;color:#e2e8f0;font-size:0.92rem;">
        "Hey! I'm right outside waiting for you — walk toward the main road now, I see you."
      </div>
      <div class="call-actions" id="fake-call-controls">
        <button type="button" class="call-btn call-decline" id="fake-call-decline" aria-label="Decline call">✕</button>
        <button type="button" class="call-btn call-accept" id="fake-call-accept" aria-label="Accept call">📞</button>
      </div>
    `;

    screen.classList.add('active');
    playRingBurst();
    ringInterval = setInterval(playRingBurst, 1500);

    const endCall = () => {
      stopRingtone();
      screen.classList.remove('active');
    };

    screen.querySelector('#fake-call-decline').addEventListener('click', endCall);
    screen.querySelector('#fake-call-accept').addEventListener('click', () => {
      clearInterval(ringInterval);
      let secs = 0;
      const statusEl = screen.querySelector('#fake-call-status');
      const scriptEl = screen.querySelector('#fake-call-script');
      const controlsEl = screen.querySelector('#fake-call-controls');
      scriptEl.style.display = 'block';
      statusEl.textContent = '00:00';
      callTimerInterval = setInterval(() => {
        secs++;
        const m = String(Math.floor(secs / 60)).padStart(2, '0');
        const s = String(secs % 60).padStart(2, '0');
        statusEl.textContent = `${m}:${s}`;
      }, 1000);
      controlsEl.innerHTML = `<button type="button" class="call-btn call-decline" id="fake-call-hangup" aria-label="End call">✕</button>`;
      controlsEl.querySelector('#fake-call-hangup').addEventListener('click', endCall);
    });
  }

  function openFakeCallModal() {
    let modal = document.getElementById('fake-call-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'fake-call-modal';
      modal.className = 'modal-backdrop';
      modal.innerHTML = `
        <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="fake-call-modal-title">
          <div class="modal-header">
            <h3 id="fake-call-modal-title">📞 Schedule Fake Call</h3>
            <button type="button" class="modal-close" data-close-modal>&times;</button>
          </div>
          <p class="card-subtitle" style="margin-bottom:1rem;">Simulate a realistic incoming call to help exit an uncomfortable situation safely.</p>
          <div class="stack-md">
            <div class="form-group">
              <label class="form-label" for="fc-caller">Caller Name</label>
              <input type="text" id="fc-caller" class="input" value="Mom" placeholder="e.g. Mom, Dad, Office" />
            </div>
            <div class="form-group">
              <label class="form-label" for="fc-delay">Trigger Delay</label>
              <select id="fc-delay" class="select">
                <option value="0">Immediately</option>
                <option value="5">In 5 seconds</option>
                <option value="10">In 10 seconds</option>
                <option value="30">In 30 seconds</option>
              </select>
            </div>
            <div class="btn-group">
              <button type="button" class="btn btn-primary" id="fc-start-btn">Trigger Fake Call</button>
              <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.addEventListener('click', (e) => {
        if (e.target === modal || e.target.hasAttribute('data-close-modal')) {
          modal.classList.remove('open');
        }
      });
      modal.querySelector('#fc-start-btn').addEventListener('click', () => {
        const caller = modal.querySelector('#fc-caller').value.trim() || 'Mom';
        const delay = Number(modal.querySelector('#fc-delay').value) || 0;
        modal.classList.remove('open');
        if (delay === 0) {
          showFakeCallScreen(caller);
        } else {
          showToast(`Fake call from ${caller} scheduled in ${delay}s.`, 'info');
          setTimeout(() => showFakeCallScreen(caller), delay * 1000);
        }
      });
    }
    modal.classList.add('open');
  }

  // ========================================================================
  // Global SOS Quick Modal
  // ========================================================================
  async function openSosModal() {
    let modal = document.getElementById('global-sos-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'global-sos-modal';
      modal.className = 'modal-backdrop';
      modal.innerHTML = `
        <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="sos-modal-title">
          <div class="modal-header">
            <h3 id="sos-modal-title" style="color:var(--sos);">🚨 Emergency SOS Dispatch</h3>
            <button type="button" class="modal-close" data-close-modal>&times;</button>
          </div>
          <div id="sos-modal-body" class="stack-md"></div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.addEventListener('click', (e) => {
        if (e.target === modal || e.target.hasAttribute('data-close-modal')) {
          modal.classList.remove('open');
        }
      });
    }

    const body = modal.querySelector('#sos-modal-body');
    body.innerHTML = `<p>Fetching your live GPS coordinates and preparing emergency options...</p>`;
    modal.classList.add('open');

    let loc = getSavedLocation();
    try {
      loc = await fetchLocation();
    } catch {
      // Use saved location if fresh GPS failed
    }

    const payload = buildSosPayload(loc);
    const primary = getPrimaryContact();
    logAlertRecord('SOS Alert Triggered', loc, 'Urgent');

    const waNumber = primary ? primary.number.replace(/[^\d]/g, '') : '';
    const waUrl = waNumber
      ? `https://api.whatsapp.com/send?phone=${waNumber}&text=${encodeURIComponent(payload.text)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(payload.text)}`;
    const smsUrl = `sms:${primary ? encodeURIComponent(primary.number) : ''}?body=${encodeURIComponent(payload.text)}`;
    const mailUrl = `mailto:?subject=${encodeURIComponent('🚨 SOS Alert - Immediate Help Needed')}&body=${encodeURIComponent(payload.text)}`;

    body.innerHTML = `
      <div class="location-box">
        <strong>${loc ? '📍 GPS Location Ready' : '⚠️ GPS Unavailable'}</strong>
        <div class="location-coords">${loc ? `Lat ${loc.lat}, Lon ${loc.lon} (±${loc.accuracy}m)` : 'Enable GPS permissions to include exact coordinates.'}</div>
      </div>
      ${primary ? `<p style="font-size:0.9rem;">Primary Contact: <strong>${escapeHtml(primary.name)}</strong> (${escapeHtml(primary.number)})</p>` : ''}
      <div class="btn-group">
        <a href="tel:112" class="btn btn-sos">📞 Call 112</a>
        <a href="tel:1091" class="btn btn-primary">📞 Women Helpline 1091</a>
        ${primary ? `<a href="tel:${escapeHtml(primary.number)}" class="btn btn-safe">📞 Call ${escapeHtml(primary.name)}</a>` : ''}
      </div>
      <div class="btn-group">
        <a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-secondary">💬 Send via WhatsApp</a>
        <a href="${smsUrl}" class="btn btn-secondary">✉️ Send SMS</a>
        <a href="${mailUrl}" class="btn btn-secondary">📧 Send Email</a>
        <button type="button" class="btn btn-outline" id="sos-copy-btn">📋 Copy SOS Message</button>
      </div>
      <div class="btn-group">
        <a href="${payload.policeLink}" target="_blank" rel="noopener" class="btn btn-sm btn-secondary">🚓 Nearest Police Station</a>
        <a href="${payload.hospitalLink}" target="_blank" rel="noopener" class="btn btn-sm btn-secondary">🏥 Nearest Hospital</a>
        <button type="button" class="btn btn-sm btn-sos" id="sos-siren-toggle">${sirenActive ? '🔇 Stop Siren' : '🔊 Sound Siren'}</button>
      </div>
    `;

    body.querySelector('#sos-copy-btn').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(payload.text);
        showToast('SOS message copied to clipboard!', 'success');
      } catch {
        showToast('Copy failed — use WhatsApp or SMS buttons.', 'error');
      }
    });

    body.querySelector('#sos-siren-toggle').addEventListener('click', (e) => {
      const nowActive = toggleSiren();
      e.target.textContent = nowActive ? '🔇 Stop Siren' : '🔊 Sound Siren';
    });
  }

  // ========================================================================
  // Discreet Cover Mode (Press Esc or click Quick Exit)
  // ========================================================================
  function toggleDiscreetMode(forceState) {
    let overlay = document.getElementById('discreet-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'discreet-overlay';
      overlay.className = 'discreet-overlay';
      overlay.innerHTML = `
        <div class="discreet-inner stack-md">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #cbd5e1;padding-bottom:1rem;">
            <div>
              <h2 style="color:#0f172a;margin:0;">Daily Study & Reading Notes</h2>
              <p style="color:#64748b;font-size:0.88rem;">Personal Notebook — Offline Draft</p>
            </div>
            <div style="display:flex;gap:0.5rem;">
              <a href="https://www.wikipedia.org" class="btn btn-sm btn-secondary" rel="noopener">Leave to Wikipedia</a>
              <button type="button" class="btn btn-sm btn-primary" id="discreet-return-btn">Return</button>
            </div>
          </div>
          <div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:1.25rem;">
            <h3 style="color:#1e293b;margin-bottom:0.5rem;">Weekly Reading List</h3>
            <ul style="padding-left:1.25rem;color:#475569;line-height:1.8;">
              <li>Chapter 4: Effective communication and presentation skills</li>
              <li>Summary notes on project management fundamentals</li>
              <li>Review calendar schedule for Friday seminar</li>
              <li>Prepare slides for Monday team sync</li>
            </ul>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      overlay.querySelector('#discreet-return-btn').addEventListener('click', () => toggleDiscreetMode(false));
    }

    const next = typeof forceState === 'boolean' ? forceState : !overlay.classList.contains('active');
    overlay.classList.toggle('active', next);
  }

  // ========================================================================
  // Wire Global Header Controls on DOMContentLoaded
  // ========================================================================
  document.addEventListener('DOMContentLoaded', () => {
    const navToggle = document.getElementById('nav-toggle');
    const navLinks = document.getElementById('nav-links');
    if (navToggle && navLinks) {
      navToggle.addEventListener('click', () => {
        const open = navLinks.classList.toggle('open');
        navToggle.setAttribute('aria-expanded', String(open));
      });
    }

    // Highlight active nav link
    const currentFile = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    document.querySelectorAll('.nav-links a').forEach((link) => {
      const href = (link.getAttribute('href') || '').toLowerCase();
      if (href === currentFile || (currentFile === '' && href === 'index.html')) {
        link.classList.add('active');
      }
    });

    // Theme toggle
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      const updateThemeIcon = () => {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        themeBtn.textContent = isDark ? '☀️' : '🌙';
        themeBtn.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
      };
      updateThemeIcon();
      themeBtn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        const next = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem(STORAGE_KEYS.theme, next);
        updateThemeIcon();
      });
    }

    // Discreet mode button
    const discreetBtn = document.getElementById('discreet-btn');
    if (discreetBtn) {
      discreetBtn.addEventListener('click', () => toggleDiscreetMode(true));
    }

    // Global SOS button in header
    document.querySelectorAll('[data-open-sos]').forEach((btn) => {
      btn.addEventListener('click', openSosModal);
    });

    // Escape key triggers/toggles discreet mode when no modal is open
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const openModal = document.querySelector('.modal-backdrop.open');
        if (openModal) {
          openModal.classList.remove('open');
        } else {
          toggleDiscreetMode();
        }
      }
    });
  });

  window.WSApp = {
    STORAGE_KEYS,
    DEFAULT_HELPLINES,
    escapeHtml,
    showToast,
    getCustomContacts,
    saveCustomContacts,
    getAllContacts,
    getPrimaryContact,
    getSavedLocation,
    saveLocation,
    fetchLocation,
    buildSosPayload,
    logAlertRecord,
    startSiren,
    stopSiren,
    toggleSiren,
    isSirenActive: () => sirenActive,
    openFakeCallModal,
    showFakeCallScreen,
    openSosModal,
    toggleDiscreetMode
  };
})();
