/* ==========================================================================
   SafeHer — Reports & Quick Alerts Controller
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const {
    escapeHtml,
    showToast,
    fetchLocation,
    getSavedLocation,
    buildSosPayload,
    logAlertRecord,
    getPrimaryContact
  } = window.WSApp;

  const predefinedMessages = [
    'I feel unsafe here',
    'I am in danger, please help!',
    'Followed by someone',
    'Trapped, I need immediate help!',
    'Emergency! Contact police now!',
    'Need help at my location urgently',
    'Suspicious person nearby',
    'Sharing check-in: reached safely'
  ];

  const chipsContainer = document.getElementById('predefinedMessages');
  const severitySelect = document.getElementById('severitySelect');
  const customMessageInput = document.getElementById('customMessage');
  const sendCustomBtn = document.getElementById('sendCustomBtn');
  const alertStatusBox = document.getElementById('alertStatusBox');
  const tableBody = document.querySelector('#alertTable tbody');
  const alertSearch = document.getElementById('alertSearch');
  const alertFilter = document.getElementById('alertFilter');
  const exportCsvBtn = document.getElementById('exportCsvBtn');
  const clearAlertsBtn = document.getElementById('clearAlertsBtn');

  function getAlerts() {
    try {
      return JSON.parse(localStorage.getItem('alerts')) || [];
    } catch {
      return [];
    }
  }

  function saveAlerts(list) {
    localStorage.setItem('alerts', JSON.stringify(list));
  }

  async function triggerAlert(message, forcedSeverity) {
    const severity = forcedSeverity || (message.toLowerCase().includes('safe') ? 'Safe Check-in' : severitySelect.value);
    alertStatusBox.style.display = 'block';
    alertStatusBox.innerHTML = `<strong>Capturing location and logging alert...</strong>`;

    let loc = getSavedLocation();
    let gpsWarning = '';
    try {
      loc = await fetchLocation();
    } catch (err) {
      gpsWarning = err.message;
    }

    logAlertRecord(message, loc, severity);
    showAlerts();

    const payload = buildSosPayload(loc, message);
    const primary = getPrimaryContact();
    const waPhone = primary ? primary.number.replace(/[^\d]/g, '') : '';
    const waUrl = waPhone
      ? `https://api.whatsapp.com/send?phone=${waPhone}&text=${encodeURIComponent(payload.text)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(payload.text)}`;
    const smsUrl = `sms:${primary ? encodeURIComponent(primary.number) : ''}?body=${encodeURIComponent(payload.text)}`;

    alertStatusBox.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
        <strong>✅ Alert Logged (${escapeHtml(severity)})</strong>
        <span class="badge ${loc ? 'badge-safe' : 'badge-warn'}">${loc ? `Lat ${loc.lat}, Lon ${loc.lon}` : 'GPS Unavailable'}</span>
      </div>
      ${gpsWarning ? `<p class="card-subtitle" style="margin-top:0.35rem;">${escapeHtml(gpsWarning)}</p>` : ''}
      <div class="btn-group" style="margin-top:0.75rem;">
        <a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-sm btn-primary">💬 Send via WhatsApp</a>
        <a href="${smsUrl}" class="btn btn-sm btn-secondary">✉️ Send SMS</a>
        <button type="button" class="btn btn-sm btn-outline" id="copyLoggedAlertBtn">📋 Copy Alert</button>
      </div>
    `;

    alertStatusBox.querySelector('#copyLoggedAlertBtn').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(payload.text);
        showToast('Alert text copied to clipboard!', 'success');
      } catch {
        showToast('Copy failed.', 'error');
      }
    });

    showToast('Alert logged to history.', 'success');
  }

  function createChips() {
    predefinedMessages.forEach((msg) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-chip';
      btn.textContent = msg;
      btn.addEventListener('click', () => triggerAlert(msg));
      chipsContainer.appendChild(btn);
    });
  }

  sendCustomBtn.addEventListener('click', () => {
    const msg = customMessageInput.value.trim();
    if (!msg) {
      showToast('Please type a message first.', 'error');
      customMessageInput.focus();
      return;
    }
    triggerAlert(msg, severitySelect.value);
    customMessageInput.value = '';
  });

  function severityBadgeClass(sev) {
    if (sev === 'Safe Check-in') return 'badge-safe';
    if (sev === 'Suspicious Activity') return 'badge-warn';
    return 'badge-sos';
  }

  function showAlerts() {
    const query = (alertSearch.value || '').toLowerCase().trim();
    const filter = alertFilter.value;
    const alerts = getAlerts();

    const filtered = alerts.filter((a) => {
      const sev = a.severity || 'Urgent';
      const matchesFilter = filter === 'ALL' || sev === filter;
      const matchesSearch = !query ||
        (a.message || '').toLowerCase().includes(query) ||
        (a.location || '').toLowerCase().includes(query) ||
        (a.time || '').toLowerCase().includes(query);
      return matchesFilter && matchesSearch;
    });

    tableBody.innerHTML = '';
    if (filtered.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:1.5rem;">No alerts match your current filter.</td></tr>`;
      return;
    }

    filtered.forEach((alert, idx) => {
      const sev = alert.severity || 'Urgent';
      const mapUrl = (typeof alert.lat === 'number' && typeof alert.lon === 'number')
        ? `https://maps.google.com/?q=${alert.lat},${alert.lon}`
        : null;

      const row = document.createElement('tr');
      row.innerHTML = `
        <td style="white-space:nowrap;">${escapeHtml(alert.time)}</td>
        <td><span class="badge ${severityBadgeClass(sev)}">${escapeHtml(sev)}</span></td>
        <td>${escapeHtml(alert.message)}</td>
        <td>${mapUrl ? `<a href="${mapUrl}" target="_blank" rel="noopener">${escapeHtml(alert.location)} ↗</a>` : escapeHtml(alert.location || 'Unavailable')}</td>
        <td><button type="button" class="btn btn-sm btn-secondary" data-del-idx="${idx}" aria-label="Delete alert">🗑️</button></td>
      `;

      row.querySelector('[data-del-idx]').addEventListener('click', () => {
        const all = getAlerts();
        const targetIndex = alert.id ? all.findIndex((x) => x.id === alert.id) : idx;
        if (targetIndex > -1) {
          all.splice(targetIndex, 1);
          saveAlerts(all);
          showAlerts();
          showToast('Alert entry deleted.', 'info');
        }
      });

      tableBody.appendChild(row);
    });
  }

  alertSearch.addEventListener('input', showAlerts);
  alertFilter.addEventListener('change', showAlerts);

  exportCsvBtn.addEventListener('click', () => {
    const alerts = getAlerts();
    if (alerts.length === 0) {
      showToast('No alerts to export yet.', 'info');
      return;
    }
    const headers = ['Time', 'Severity', 'Message', 'Location'];
    const csvRows = [
      headers.join(','),
      ...alerts.map((a) => [
        `"${String(a.time || '').replace(/"/g, '""')}"`,
        `"${String(a.severity || 'Urgent').replace(/"/g, '""')}"`,
        `"${String(a.message || '').replace(/"/g, '""')}"`,
        `"${String(a.location || '').replace(/"/g, '""')}"`
      ].join(','))
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `safeher-alerts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Alerts exported as CSV.', 'success');
  });

  clearAlertsBtn.addEventListener('click', () => {
    if (getAlerts().length === 0) return;
    saveAlerts([]);
    showAlerts();
    showToast('Alert history cleared.', 'info');
  });

  // Feedback persistence
  const feedbackForm = document.getElementById('feedbackForm');
  const feedbackInput = document.getElementById('feedback');
  const feedbackList = document.getElementById('feedbackList');

  function renderFeedback() {
    let items = [];
    try {
      items = JSON.parse(localStorage.getItem('ws_feedback')) || [];
    } catch {}
    feedbackList.innerHTML = '';
    items.slice(0, 5).forEach((item) => {
      const div = document.createElement('div');
      div.className = 'location-box';
      div.style.marginBottom = '0';
      div.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-size:0.8rem;color:var(--text-muted);margin-bottom:0.25rem;">
          <span>Submitted Feedback</span>
          <span>${escapeHtml(item.time)}</span>
        </div>
        <p style="font-size:0.92rem;">${escapeHtml(item.text)}</p>
      `;
      feedbackList.appendChild(div);
    });
  }

  feedbackForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = feedbackInput.value.trim();
    if (!text) return;
    let items = [];
    try {
      items = JSON.parse(localStorage.getItem('ws_feedback')) || [];
    } catch {}
    items.unshift({ text, time: new Date().toLocaleString() });
    localStorage.setItem('ws_feedback', JSON.stringify(items));
    feedbackForm.reset();
    renderFeedback();
    showToast('Thank you for your feedback!', 'success');
  });

  createChips();
  showAlerts();
  renderFeedback();
});
