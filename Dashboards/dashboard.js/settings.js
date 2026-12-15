// Settings page of the user.

(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  let saved = {};
  try {
    saved = JSON.parse(sessionStorage.getItem('user')) || {};
  } catch (e) {}

  $('setName').value = saved.fullName || saved.name || '';


  async function loadAccount() {
    if (!saved.id) return;

    try {
      const response = await fetch('/api/profile/' + encodeURIComponent(saved.id));
      const u = await response.json();

      if (!response.ok) {
        showError(u.message || 'Could not load your account details.');
        return;
      }

      $('setName').value = u.fullName || $('setName').value;
      $('setEmail').value = u.email || '';
    } catch (e) {
      showError('Cannot reach the server. Please try again.');
    }
  }

  function showError(text) {
    const box = $('settingsMessage');
    box.textContent = text;
    box.classList.add('show');
  }
  const DEFAULT_RULES = {
    maxQty: 5, maxActive: 3, maxHours: 72,
    enforceCutoff: true, returnCutoff: '17:00', allowWeekend: false, graceMinutes: 0
  };

  function fmtHours(h) {
    if (h >= 24 && h % 24 === 0) return (h / 24) + (h / 24 === 1 ? ' day' : ' days');
    return h + (h === 1 ? ' hour' : ' hours');
  }

  function fmtTime12(t) {
    const p = String(t).split(':').map(Number);
    return ((p[0] % 12) || 12) + ':' + String(p[1] || 0).padStart(2, '0') + ' ' + (p[0] < 12 ? 'AM' : 'PM');
  }

  function renderRules() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem('sebs_settings')) || {}; } catch (e) {}
    const r = Object.assign({}, DEFAULT_RULES, s);

    const rows = [
      ['Maximum units per request', r.maxQty],
      ['Maximum active requests', r.maxActive],
      ['Maximum borrowing time', fmtHours(r.maxHours)],
      ['Return deadline', r.enforceCutoff ? 'Before ' + fmtTime12(r.returnCutoff) : 'Any time of the day'],
      ['Return on weekends', r.allowWeekend ? 'Allowed' : 'Not allowed'],
      ['Grace period before overdue', r.graceMinutes ? r.graceMinutes + ' minutes' : 'None']
    ];

    $('rulesList').innerHTML = rows
      .map(row => '<div class="rule-row"><span>' + esc(row[0]) + '</span><strong>' + esc(row[1]) + '</strong></div>')
      .join('');
  }

  renderRules();
  window.addEventListener('storage', renderRules);   // the admin saved new rules
  setInterval(renderRules, 30000);

  loadAccount();
})();