/* ==========================================================================
   SafeHer — Home Page Controller (SOS, GPS, Contacts, Timer, Checklist)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const {
    escapeHtml,
    showToast,
    DEFAULT_HELPLINES,
    getCustomContacts,
    saveCustomContacts,
    getPrimaryContact,
    getSavedLocation,
    saveLocation,
    fetchLocation,
    buildSosPayload,
    toggleSiren,
    isSirenActive,
    openFakeCallModal,
    openSosModal,
    startSiren
  } = window.WSApp;

  // Elements
  const statContacts = document.getElementById('stat-contacts');
  const statAlerts = document.getElementById('stat-alerts');
  const statGps = document.getElementById('stat-gps');

  const sosBtn = document.getElementById('sos-btn');
  const heroSirenBtn = document.getElementById('hero-siren-btn');
  const toolkitSirenBtn = document.getElementById('toolkit-siren-btn');
  const toolkitFakecallBtn = document.getElementById('toolkit-fakecall-btn');

  const locationStatus = document.getElementById('location-status');
  const locationCoords = document.getElementById('location-coords');
  const locationTime = document.getElementById('location-time');
  const gpsAccuracyBadge = document.getElementById('gps-accuracy-badge');
  const getLocationBtn = document.getElementById('get-location-btn');
  const watchLocationBtn = document.getElementById('watch-location-btn');
  const nearbyPoliceLink = document.getElementById('nearby-police-link');
  const nearbyHospitalLink = document.getElementById('nearby-hospital-link');
  const openMapsLink = document.getElementById('open-maps-link');

  const contactsListEl = document.getElementById('contacts-list');
  const addContactBtn = document.getElementById('add-contact-btn');
  const addContactModal = document.getElementById('add-contact-modal');
  const addContactForm = document.getElementById('add-contact-form');

  // ========================================================================
  // Stats & Siren Sync
  // ========================================================================
  function refreshStats() {
    const contactsCount = DEFAULT_HELPLINES.length + getCustomContacts().length;
    if (statContacts) statContacts.textContent = String(contactsCount);

    let alertsCount = 0;
    try {
      alertsCount = (JSON.parse(localStorage.getItem('alerts')) || []).length;
    } catch {}
    if (statAlerts) statAlerts.textContent = String(alertsCount);
  }

  function syncSirenButtons(active) {
    if (heroSirenBtn) heroSirenBtn.textContent = active ? '🔇 Stop Siren' : '🔊 Siren';
    if (toolkitSirenBtn) {
      toolkitSirenBtn.textContent = active ? 'Stop Siren' : 'Activate Siren';
      toolkitSirenBtn.className = active ? 'btn btn-secondary btn-sm' : 'btn btn-sos btn-sm';
    }
  }

  document.addEventListener('siren-state', (e) => syncSirenButtons(Boolean(e.detail?.active)));

  if (sosBtn) sosBtn.addEventListener('click', () => {
    openSosModal().then(refreshStats);
  });
  if (heroSirenBtn) heroSirenBtn.addEventListener('click', toggleSiren);
  if (toolkitSirenBtn) toolkitSirenBtn.addEventListener('click', toggleSiren);
  if (toolkitFakecallBtn) toolkitFakecallBtn.addEventListener('click', openFakeCallModal);
  syncSirenButtons(isSirenActive());

  // ========================================================================
  // Safety Check-In Timer
  // ========================================================================
  const checkinMinutes = document.getElementById('checkin-minutes');
  const checkinStartBtn = document.getElementById('checkin-start-btn');
  const checkinSafeBtn = document.getElementById('checkin-safe-btn');
  const checkinStatus = document.getElementById('checkin-status');
  let checkinTimerId = null;
  let checkinRemaining = 0;

  function stopCheckinTimer(markedSafe) {
    clearInterval(checkinTimerId);
    checkinTimerId = null;
    if (checkinStartBtn) checkinStartBtn.style.display = 'inline-flex';
    if (checkinMinutes) checkinMinutes.style.display = 'inline-block';
    if (checkinSafeBtn) checkinSafeBtn.style.display = 'none';
    if (checkinStatus) {
      checkinStatus.textContent = markedSafe
        ? 'Checked in safe! Set a countdown anytime while traveling.'
        : 'Set a countdown while traveling; triggers SOS if not marked safe.';
    }
  }

  if (checkinStartBtn) {
    checkinStartBtn.addEventListener('click', () => {
      const mins = Number(checkinMinutes.value) || 15;
      checkinRemaining = mins * 60;
      checkinStartBtn.style.display = 'none';
      checkinMinutes.style.display = 'none';
      checkinSafeBtn.style.display = 'inline-flex';

      const renderTick = () => {
        const m = String(Math.floor(checkinRemaining / 60)).padStart(2, '0');
        const s = String(checkinRemaining % 60).padStart(2, '0');
        checkinStatus.innerHTML = `<strong style="color:var(--primary);">Active: ${m}:${s}</strong> remaining — tap "I'm Safe" when you arrive.`;
      };

      renderTick();
      showToast(`Safety check-in timer started for ${mins} min.`, 'info');

      checkinTimerId = setInterval(() => {
        checkinRemaining--;
        if (checkinRemaining <= 0) {
          stopCheckinTimer(false);
          showToast('Check-in timer expired! Triggering SOS dispatch.', 'error', 6000);
          startSiren();
          openSosModal();
        } else {
          renderTick();
        }
      }, 1000);
    });
  }

  if (checkinSafeBtn) {
    checkinSafeBtn.addEventListener('click', () => {
      stopCheckinTimer(true);
      showToast('Glad you are safe! Check-in cleared.', 'success');
    });
  }

  // ========================================================================
  // GPS Location Tracking & Sharing
  // ========================================================================
  let activeLocation = getSavedLocation();
  let watchId = null;

  function renderLocation(loc) {
    if (!loc) return;
    activeLocation = loc;
    locationStatus.textContent = 'Live Coordinates Ready';
    locationCoords.textContent = `Latitude: ${loc.lat}, Longitude: ${loc.lon}`;
    const timeStr = loc.updatedAt ? new Date(loc.updatedAt).toLocaleTimeString() : 'Just now';
    locationTime.textContent = `Last updated: ${timeStr}`;

    gpsAccuracyBadge.textContent = `±${loc.accuracy || '?'}m accuracy`;
    gpsAccuracyBadge.className = 'badge badge-safe';
    if (statGps) statGps.textContent = 'Active';

    const mapsUrl = `https://maps.google.com/?q=${loc.lat},${loc.lon}`;
    openMapsLink.href = mapsUrl;
    openMapsLink.style.display = 'inline-flex';
    nearbyPoliceLink.href = `https://www.google.com/maps/search/Police+Station/@${loc.lat},${loc.lon},15z`;
    nearbyHospitalLink.href = `https://www.google.com/maps/search/Hospital/@${loc.lat},${loc.lon},15z`;
  }

  if (activeLocation) {
    renderLocation(activeLocation);
    locationStatus.textContent = 'Last Saved Location';
  }

  getLocationBtn.addEventListener('click', async () => {
    getLocationBtn.disabled = true;
    getLocationBtn.textContent = 'Fetching...';
    try {
      const loc = await fetchLocation();
      renderLocation(loc);
      showToast('Live GPS coordinates updated.', 'success');
    } catch (err) {
      locationStatus.textContent = 'GPS Unavailable';
      locationCoords.textContent = err.message;
      gpsAccuracyBadge.textContent = 'Error';
      gpsAccuracyBadge.className = 'badge badge-warn';
      if (statGps) statGps.textContent = 'Blocked';
      showToast(err.message, 'error');
    } finally {
      getLocationBtn.disabled = false;
      getLocationBtn.textContent = '📍 Get Current Location';
    }
  });

  watchLocationBtn.addEventListener('click', () => {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
      watchLocationBtn.textContent = '📡 Live Watch: Off';
      watchLocationBtn.className = 'btn btn-secondary';
      showToast('Live GPS watch stopped.', 'info');
      return;
    }
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported by your browser.', 'error');
      return;
    }
    watchLocationBtn.textContent = '📡 Live Watch: On';
    watchLocationBtn.className = 'btn btn-safe';
    showToast('Live GPS watch enabled.', 'success');
    watchId = navigator.geolocation.watchPosition(
      (pos) => renderLocation(saveLocation(pos.coords)),
      () => {
        showToast('Unable to stream live location.', 'error');
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
        watchLocationBtn.textContent = '📡 Live Watch: Off';
        watchLocationBtn.className = 'btn btn-secondary';
      },
      { enableHighAccuracy: true, maximumAge: 5000 }
    );
  });

  async function requireLocationForShare() {
    if (activeLocation) return activeLocation;
    try {
      const loc = await fetchLocation();
      renderLocation(loc);
      return loc;
    } catch (err) {
      showToast('Fetch your location first or enable GPS.', 'error');
      return null;
    }
  }

  document.getElementById('share-wa-btn').addEventListener('click', async () => {
    const loc = await requireLocationForShare();
    if (!loc) return;
    const primary = getPrimaryContact();
    const { text } = buildSosPayload(loc, '📍 Sharing my live location with you:');
    const phone = primary ? primary.number.replace(/[^\d]/g, '') : '';
    const url = phone
      ? `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener');
  });

  document.getElementById('share-sms-btn').addEventListener('click', async () => {
    const loc = await requireLocationForShare();
    if (!loc) return;
    const primary = getPrimaryContact();
    const { text } = buildSosPayload(loc, '📍 Sharing my live location:');
    window.location.href = `sms:${primary ? encodeURIComponent(primary.number) : ''}?body=${encodeURIComponent(text)}`;
  });

  document.getElementById('share-email-btn').addEventListener('click', async () => {
    const loc = await requireLocationForShare();
    if (!loc) return;
    const { text } = buildSosPayload(loc, 'Sharing my current GPS location:');
    window.location.href = `mailto:?subject=${encodeURIComponent('My Current Live Location')}&body=${encodeURIComponent(text)}`;
  });

  document.getElementById('copy-location-btn').addEventListener('click', async () => {
    const loc = await requireLocationForShare();
    if (!loc) return;
    const url = `https://maps.google.com/?q=${loc.lat},${loc.lon}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Google Maps link copied!', 'success');
    } catch {
      showToast('Could not copy link automatically.', 'error');
    }
  });

  // ========================================================================
  // Emergency & Trusted Contacts
  // ========================================================================
  function renderContacts() {
    const custom = getCustomContacts();
    contactsListEl.innerHTML = '';

    const all = [...custom, ...DEFAULT_HELPLINES];
    all.forEach((contact) => {
      const li = document.createElement('li');
      li.className = 'contact-item';

      const badgeHtml = contact.builtin
        ? `<span class="badge">Helpline</span>`
        : contact.primary
          ? `<span class="badge badge-primary">★ Primary SOS</span>`
          : `<span class="badge badge-safe">Trusted</span>`;

      li.innerHTML = `
        <div class="contact-info">
          <div class="contact-name">
            ${escapeHtml(contact.name)}
            ${badgeHtml}
          </div>
          <div class="contact-meta">${escapeHtml(contact.number)} &middot; ${escapeHtml(contact.relation || 'Contact')}</div>
        </div>
        <div class="contact-actions">
          <a href="tel:${escapeHtml(contact.number)}" class="btn btn-sm btn-safe" title="Call ${escapeHtml(contact.name)}">📞 Call</a>
          ${!contact.builtin ? `
            <button type="button" class="btn btn-sm btn-secondary" data-star-id="${escapeHtml(contact.id)}" title="Set as Primary SOS contact">${contact.primary ? '★' : '☆'}</button>
            <button type="button" class="btn btn-sm btn-secondary" data-delete-id="${escapeHtml(contact.id)}" title="Remove contact" aria-label="Remove contact">🗑️</button>
          ` : ''}
        </div>
      `;
      contactsListEl.appendChild(li);
    });

    contactsListEl.querySelectorAll('[data-star-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-star-id');
        const updated = getCustomContacts().map((c) => ({ ...c, primary: c.id === id }));
        saveCustomContacts(updated);
        renderContacts();
        showToast('Primary SOS contact updated.', 'success');
      });
    });

    contactsListEl.querySelectorAll('[data-delete-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-delete-id');
        const updated = getCustomContacts().filter((c) => c.id !== id);
        saveCustomContacts(updated);
        renderContacts();
        refreshStats();
        showToast('Contact removed.', 'info');
      });
    });
  }

  addContactBtn.addEventListener('click', () => addContactModal.classList.add('open'));
  addContactModal.addEventListener('click', (e) => {
    if (e.target === addContactModal || e.target.hasAttribute('data-close-modal')) {
      addContactModal.classList.remove('open');
    }
  });

  addContactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('contact-name').value.trim();
    const number = document.getElementById('contact-phone').value.trim();
    const relation = document.getElementById('contact-relation').value.trim() || 'Trusted Contact';
    const isPrimary = document.getElementById('contact-primary').checked;

    if (!name || !number) {
      showToast('Please enter both name and phone number.', 'error');
      return;
    }

    let list = getCustomContacts();
    if (isPrimary) {
      list = list.map((c) => ({ ...c, primary: false }));
    }

    list.unshift({
      id: `c-${Date.now()}`,
      name,
      number,
      relation,
      primary: isPrimary || list.length === 0,
      builtin: false
    });

    saveCustomContacts(list);
    addContactForm.reset();
    addContactModal.classList.remove('open');
    renderContacts();
    refreshStats();
    showToast(`${name} added to trusted contacts!`, 'success');
  });

  // ========================================================================
  // Pre-Departure Readiness Checklist
  // ========================================================================
  const CHECKLIST_ITEMS = [
    { id: 'chk-battery', label: 'Phone battery above 50% + power bank packed' },
    { id: 'chk-gps', label: 'Location / GPS permissions enabled for instant SOS' },
    { id: 'chk-contact', label: 'Primary trusted emergency contact saved & verified' },
    { id: 'chk-share', label: 'Trip details or cab number shared with family/friend' },
    { id: 'chk-tools', label: 'Basic safety essentials (whistle / pepper spray) accessible' },
    { id: 'chk-shortcut', label: 'Hardware SOS button (5× power press) tested' }
  ];

  const checklistEl = document.getElementById('readiness-checklist');
  const checklistProgress = document.getElementById('checklist-progress');

  function getChecklistState() {
    try {
      return JSON.parse(localStorage.getItem('ws_checklist')) || {};
    } catch {
      return {};
    }
  }

  function renderChecklist() {
    const state = getChecklistState();
    const heading = checklistEl.querySelector('h3');
    checklistEl.innerHTML = '';
    if (heading) checklistEl.appendChild(heading);

    let doneCount = 0;
    CHECKLIST_ITEMS.forEach((item) => {
      const checked = Boolean(state[item.id]);
      if (checked) doneCount++;

      const label = document.createElement('label');
      label.className = `checklist-item${checked ? ' checked' : ''}`;
      label.innerHTML = `
        <input type="checkbox" ${checked ? 'checked' : ''} />
        <span>${escapeHtml(item.label)}</span>
      `;
      label.querySelector('input').addEventListener('change', (e) => {
        const nextState = getChecklistState();
        nextState[item.id] = e.target.checked;
        localStorage.setItem('ws_checklist', JSON.stringify(nextState));
        renderChecklist();
      });
      checklistEl.appendChild(label);
    });

    checklistProgress.textContent = `${doneCount} / ${CHECKLIST_ITEMS.length} Ready`;
    checklistProgress.className = doneCount === CHECKLIST_ITEMS.length ? 'badge badge-safe' : 'badge badge-primary';
  }

  renderContacts();
  refreshStats();
  renderChecklist();
});
