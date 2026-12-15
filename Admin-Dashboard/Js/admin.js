/* Logic for all admin pages. The page is chosen by <body data-page="...">.
   Needs data.js loaded first. */

(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const page = document.body.dataset.page;
  const state = { reqFilter: 'All', noteFilter: 'All', search: '' };
  const fmtD = SEBS.fmtDate;
  const fmtDT = SEBS.fmtDateTime;

  /* ---------- Small helpers ---------- */
  const statusOf = r => SEBS.isOverdue(r) ? 'Overdue' : r.status;
  const badge = s => '<span class="status ' + esc(s.replace(/\s/g, '')) + '">' + esc(s) + '</span>';
  const eqStatus = e => !e.enabled ? 'Unavailable' : e.available <= 0 ? 'Out of Stock' : 'Available';
  const emptyRow = (cols, text) => '<tr><td colspan="' + cols + '" class="empty">' + esc(text) + '</td></tr>';
  const pad = n => String(n).padStart(2, '0');
  const toLocalInput = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  const matches = (text, q) => !q || text.toLowerCase().indexOf(q.toLowerCase()) !== -1;

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(x => x.remove());
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2600);
  }

  function openModal(title, bodyHTML, submitLabel, onSubmit, danger) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML =
      '<form class="modal">' +
        '<h3>' + esc(title) + '</h3>' +
        '<div class="modal-body">' + bodyHTML + '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn btn-light" data-close>' + (onSubmit ? 'Cancel' : 'Close') + '</button>' +
          (onSubmit ? '<button type="submit" class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '">' + esc(submitLabel) + '</button>' : '') +
        '</div>' +
      '</form>';
    document.body.appendChild(overlay);
    const form = overlay.querySelector('form');
    const close = () => overlay.remove();
    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.hasAttribute('data-close')) close();
    });
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (onSubmit && onSubmit(form) !== false) close();
    });
    const first = form.querySelector('input, select, textarea');
    if (first) first.focus();
  }

  function reqActions(r) {
    if (r.status === 'Pending') {
      return '<div class="actions">' +
        '<button class="btn btn-success btn-sm" data-action="approve" data-id="' + esc(r.id) + '">Approve</button>' +
        '<button class="btn btn-danger btn-sm" data-action="reject" data-id="' + esc(r.id) + '">Reject</button>' +
        '</div>';
    }
    if (r.status === 'Approved') {
      return '<div class="actions">' +
        '<button class="btn btn-primary btn-sm" data-action="return" data-id="' + esc(r.id) + '">Mark Returned</button>' +
        (SEBS.isOverdue(r) ? '<button class="btn btn-light btn-sm" data-action="remind" data-id="' + esc(r.id) + '">Send Reminder</button>' : '') +
        '</div>';
    }
    return '<span class="muted">—</span>';
  }

  /* ---------- DASHBOARD (admin.html) ---------- */
  function renderDashboard() {
    const eq = SEBS.get('equipment');
    const rq = SEBS.get('requests');
    const pending = rq.filter(r => r.status === 'Pending');
    const overdue = rq.filter(SEBS.isOverdue);

    $('statAvailable').textContent = eq.filter(e => e.enabled).reduce((s, e) => s + e.available, 0);
    $('statPending').textContent = pending.length;
    $('statOverdue').textContent = overdue.length;
    $('statReturned').textContent = SEBS.returnedThisMonth(rq).length;

    const avail = eq.filter(e => e.enabled && e.available > 0);
    $('equipmentGrid').innerHTML = avail.length
      ? avail.map(e =>
          '<div class="equipment-card"><h4>' + esc(e.name) + '</h4>' +
          '<p class="muted">' + esc(e.category) + '</p>' +
          '<span class="badge">' + e.available + ' of ' + e.total + ' available</span></div>').join('')
      : '<p class="empty">No equipment is available right now.</p>';

    $('pendingBody').innerHTML = pending.length
      ? pending.slice(0, 5).map(r =>
          '<tr><td>' + esc(r.userName) + '</td><td>' + esc(r.equipment) + ' (×' + r.qty + ')</td>' +
          '<td>' + esc(r.purpose) + '</td><td>' + fmtD(r.requestDate) + '</td><td>' + reqActions(r) + '</td></tr>').join('')
      : emptyRow(5, 'No pending requests.');

    $('overdueBody').innerHTML = overdue.length
      ? overdue.map(r =>
          '<tr><td>' + esc(r.userName) + '</td><td>' + esc(r.equipment) + ' (×' + r.qty + ')</td>' +
          '<td>' + fmtDT(r.dueDate) + '</td><td><span class="status Overdue">' + SEBS.timeLeft(r.dueDate) + '</span></td>' +
          '<td>' + reqActions(r) + '</td></tr>').join('')
      : emptyRow(5, 'No overdue items. Great!');
  }

  function tickClock() {
    if (!$('liveTime')) return;
    const n = new Date();
    $('liveDay').textContent = n.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    $('liveTime').textContent = n.toLocaleTimeString('en-US');
  }

  /* ---------- EQUIPMENT MANAGEMENT (equipment-admin.html) ---------- */
  function renderEquipment() {
    const eq = SEBS.get('equipment');
    $('statTypes').textContent = eq.length;
    $('statUnits').textContent = eq.filter(e => e.enabled).reduce((s, e) => s + e.available, 0);
    $('statOut').textContent = eq.filter(e => eqStatus(e) !== 'Available').length;

    const rows = eq.filter(e => matches(e.name + ' ' + e.category, state.search));
    $('equipmentBody').innerHTML = rows.length
      ? rows.map(e => {
          const s = eqStatus(e);
          return '<tr><td><strong>' + esc(e.name) + '</strong></td><td>' + esc(e.category) + '</td>' +
            '<td>' + e.total + '</td><td>' + e.available + '</td><td>' + badge(s) + '</td>' +
            '<td><div class="actions">' +
              '<button class="btn btn-primary btn-sm" data-action="eq-edit" data-id="' + esc(e.id) + '">Edit</button>' +
              '<button class="btn btn-light btn-sm" data-action="eq-toggle" data-id="' + esc(e.id) + '">' + (e.enabled ? 'Set Unavailable' : 'Set Available') + '</button>' +
              '<button class="btn btn-danger btn-sm" data-action="eq-delete" data-id="' + esc(e.id) + '">Delete</button>' +
            '</div></td></tr>';
        }).join('')
      : emptyRow(6, 'No equipment found.');
  }

  function equipmentForm(e) {
    e = e || { name: '', category: '', total: 1, enabled: true };
    openModal(e.id ? 'Edit Equipment' : 'Add Equipment',
      '<label>Name<input type="text" name="name" value="' + esc(e.name) + '" required maxlength="60"></label>' +
      '<label>Category<input type="text" name="category" value="' + esc(e.category) + '" required maxlength="40" placeholder="e.g. Electronics"></label>' +
      '<label>Total quantity<input type="number" name="total" value="' + e.total + '" min="1" max="999" required></label>' +
      '<label class="check"><input type="checkbox" name="enabled"' + (e.enabled ? ' checked' : '') + '> Available for borrowing</label>',
      e.id ? 'Save Changes' : 'Add Equipment',
      f => {
        const res = SEBS.saveEquipment({
          id: e.id,
          name: f.elements.name.value.trim(),
          category: f.elements.category.value.trim(),
          total: parseInt(f.elements.total.value, 10),
          enabled: f.elements.enabled.checked
        });
        if (!res.ok) { toast(res.error); return false; }
        toast(e.id ? 'Equipment updated.' : 'Equipment added.');
        render();
      });
  }

  /* ---------- BORROWING REQUESTS / MONITORING (requests-admin.html) ---------- */
  function renderRequests() {
    const rq = SEBS.get('requests');
    $('statPending').textContent = rq.filter(r => r.status === 'Pending').length;
    $('statBorrowed').textContent = rq.filter(r => r.status === 'Approved').length;
    $('statOverdue').textContent = rq.filter(SEBS.isOverdue).length;
    $('statReturned').textContent = SEBS.returnedThisMonth(rq).length;

    const sorted = rq.slice().sort((a, b) => new Date(b.requestDate) - new Date(a.requestDate));
    const rows = sorted.filter(r =>
      (state.reqFilter === 'All' || statusOf(r) === state.reqFilter) &&
      matches(r.userName + ' ' + r.equipment + ' ' + r.purpose, state.search));

    $('requestsBody').innerHTML = rows.length
      ? rows.map(r =>
          '<tr><td>' + esc(r.userName) + '</td><td>' + esc(r.equipment) + '</td><td>' + r.qty + '</td>' +
          '<td>' + esc(r.purpose) + '</td><td>' + fmtD(r.requestDate) + '</td>' +
          '<td>' + (r.dueDate ? fmtDT(r.dueDate) : '—') + '</td>' +
          '<td>' + badge(statusOf(r)) + '</td><td>' + reqActions(r) + '</td></tr>').join('')
      : emptyRow(8, 'No requests found.');

    const overdue = rq.filter(SEBS.isOverdue).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    $('overdueBody').innerHTML = overdue.length
      ? overdue.map(r =>
          '<tr><td>' + esc(r.userName) + '</td><td>' + esc(r.equipment) + ' (×' + r.qty + ')</td>' +
          '<td>' + fmtDT(r.borrowDate) + '</td><td>' + fmtDT(r.dueDate) + '</td>' +
          '<td><span class="status Overdue">' + SEBS.timeLeft(r.dueDate) + '</span></td>' +
          '<td>' + reqActions(r) + '</td></tr>').join('')
      : emptyRow(6, 'No overdue or unreturned equipment.');
  }

  /* ---------- USERS (users-admin.html) ---------- */
  function userStats() {
    const rq = SEBS.get('requests');
    return SEBS.get('users').map(u => {
      const mine = rq.filter(r => r.userId === u.id);
      return {
        user: u,
        total: mine.length,
        borrowing: mine.filter(r => r.status === 'Approved').length,
        overdue: mine.filter(SEBS.isOverdue).length,
        requests: mine
      };
    });
  }

  function renderUsers() {
    const all = userStats();
    $('statUsers').textContent = all.length;
    $('statBorrowing').textContent = all.filter(s => s.borrowing > 0).length;
    $('statOverdue').textContent = all.filter(s => s.overdue > 0).length;

    const rows = all.filter(s => matches(s.user.name + ' ' + s.user.idNo + ' ' + s.user.email + ' ' + s.user.role, state.search));
    $('usersBody').innerHTML = rows.length
      ? rows.map(s =>
          '<tr><td><strong>' + esc(s.user.name) + '</strong><div class="muted">' + esc(s.user.email) + '</div></td>' +
          '<td>' + esc(s.user.idNo) + '</td><td>' + esc(s.user.role) + '</td>' +
          '<td>' + s.borrowing + '</td><td>' + s.overdue + '</td><td>' + s.total + '</td>' +
          '<td>' + (s.overdue ? badge('Overdue') : s.borrowing ? badge('Borrowing') : badge('Good Standing')) + '</td>' +
          '<td><button class="btn btn-light btn-sm" data-action="user-view" data-id="' + esc(s.user.id) + '">View</button></td></tr>').join('')
      : emptyRow(8, 'No users found.');
  }

  function viewUser(id) {
    const s = userStats().find(x => x.user.id === id);
    if (!s) return;
    const list = s.requests.slice().sort((a, b) => new Date(b.requestDate) - new Date(a.requestDate));
    const rows = list.length
      ? list.map(r => '<tr><td>' + esc(r.equipment) + ' (×' + r.qty + ')</td><td>' + badge(statusOf(r)) + '</td><td>' + fmtD(r.requestDate) + '</td></tr>').join('')
      : emptyRow(3, 'No requests yet.');
    openModal(s.user.name,
      '<p class="muted">' + esc(s.user.role) + ' · ' + esc(s.user.idNo) + ' · ' + esc(s.user.email) + '</p>' +
      '<div class="table-wrap"><table><thead><tr><th>Equipment</th><th>Status</th><th>Date</th></tr></thead><tbody>' + rows + '</tbody></table></div>',
      '', null);
  }

  /* ---------- NOTIFICATIONS / REMINDERS (notifications-admin.html) ---------- */
  function renderNotifications() {
    const rq = SEBS.get('requests');
    const active = rq.filter(r => r.status === 'Approved').sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    $('scheduleBody').innerHTML = active.length
      ? active.map(r =>
          '<tr><td>' + esc(r.userName) + '</td><td>' + esc(r.equipment) + ' (×' + r.qty + ')</td>' +
          '<td>' + fmtDT(r.dueDate) + '</td>' +
          '<td>' + (SEBS.isOverdue(r) ? '<span class="status Overdue">' : '<span class="status Approved">') + SEBS.timeLeft(r.dueDate) + '</span></td>' +
          '<td>' + (SEBS.isOverdue(r) ? '<button class="btn btn-light btn-sm" data-action="remind" data-id="' + esc(r.id) + '">Send Reminder</button>' : '<span class="muted">—</span>') + '</td></tr>').join('')
      : emptyRow(5, 'Nothing is currently borrowed.');

    const notes = SEBS.get('notes').slice().sort((a, b) => new Date(b.time) - new Date(a.time))
      .filter(n => state.noteFilter === 'All' || n.type === state.noteFilter);
    $('noteList').innerHTML = notes.length
      ? notes.map(n =>
          '<div class="note ' + esc(n.type) + '">' +
            '<div class="note-top"><strong>' + esc(n.type) + ' · ' + esc(n.userName) + '</strong><span class="muted">' + fmtDT(n.time) + '</span></div>' +
            '<p>' + esc(n.message) + '</p>' +
            (n.dueDate ? '<p class="muted">Return by: ' + fmtDT(n.dueDate) + '</p>' : '') +
          '</div>').join('')
      : '<p class="empty">No notifications.</p>';
  }

  /* ---------- Actions (buttons) ---------- */
  const actions = {
    approve(id) {
      const r = SEBS.get('requests').find(x => x.id === id);
      if (!r) return;
      const def = SEBS.suggestDue();
      openModal('Approve Request',
        '<p><strong>' + esc(r.userName) + '</strong> wants <strong>' + r.qty + ' × ' + esc(r.equipment) + '</strong> for "' + esc(r.purpose) + '".</p>' +
        '<label>Return date &amp; time<input type="datetime-local" name="due" value="' + toLocalInput(def) + '" required></label>' +
        '<p class="muted">' + esc(ruleHint()) + '</p>',
        'Approve',
        f => {
          const v = f.elements.due.value;
          const d = new Date(v);
          if (!v || isNaN(d) || d <= new Date()) { toast('Choose a return date and time in the future.'); return false; }
          const res = SEBS.approve(id, d.toISOString());
          if (!res.ok) { toast(res.error); return false; }
          toast('Request approved.');
          render();
        });
    },
    reject(id) {
      const r = SEBS.get('requests').find(x => x.id === id);
      if (!r) return;
      openModal('Reject Request',
        '<p>Reject <strong>' + esc(r.userName) + '</strong>\'s request for <strong>' + esc(r.equipment) + '</strong>?</p>' +
        '<label>Reason (optional)<textarea name="reason" rows="3" maxlength="200"></textarea></label>',
        'Reject',
        f => {
          const res = SEBS.reject(id, f.elements.reason.value.trim());
          if (!res.ok) { toast(res.error); return false; }
          toast('Request rejected.');
          render();
        });
    },
    return(id) {
      confirmBox('Mark this equipment as returned?', 'Mark Returned', () => {
        const res = SEBS.markReturned(id);
        toast(res.ok ? 'Marked as returned.' : res.error);
        render();
      });
    },
    remind(id) {
      const res = SEBS.sendReminder(id);
      toast(res.ok ? 'Reminder sent.' : res.error);
      render();
    },
    'eq-add'() { equipmentForm(); },
    'eq-edit'(id) { equipmentForm(SEBS.get('equipment').find(x => x.id === id)); },
    'eq-toggle'(id) {
      const res = SEBS.toggleEquipment(id);
      toast(res.ok ? (res.enabled ? 'Marked as available.' : 'Marked as unavailable.') : res.error);
      render();
    },
    'eq-delete'(id) {
      confirmBox('Delete this equipment?', 'Delete', () => {
        const res = SEBS.deleteEquipment(id);
        toast(res.ok ? 'Equipment deleted.' : res.error);
        render();
      }, true);
    },
    'user-view'(id) { viewUser(id); },
    'adm-add'() { adminForm(); },
    'adm-edit'(id) { adminForm(SEBS.get('admins').find(x => x.id === id)); },
    'adm-reset'(id) {
      const a = SEBS.get('admins').find(x => x.id === id);
      if (a) resetPasswordForm(a);
    },
    'adm-toggle'(id) {
      const a = SEBS.get('admins').find(x => x.id === id);
      if (!a) return;
      const me = SEBS.currentAdmin();
      const next = !a.active;
      const run = () => {
        const res = SEBS.setAdminActive(id, next, me && me.id);
        toast(res.ok ? (next ? 'Account activated.' : 'Account deactivated.') : res.error);
        render();
      };
      if (next) run();
      else confirmBox('Deactivate ' + a.name + '? They will not be able to log in until you activate the account again.', 'Deactivate', run, true);
    },
    'adm-delete'(id) {
      const a = SEBS.get('admins').find(x => x.id === id);
      if (!a) return;
      const me = SEBS.currentAdmin();
      confirmBox('Delete the account of ' + a.name + '? This cannot be undone.', 'Delete', () => {
        const res = SEBS.deleteAdmin(id, me && me.id);
        toast(res.ok ? 'Account deleted.' : res.error);
        render();
      }, true);
    }
  };

  /* ---------- SETTINGS (settings-admin.html) ---------- */
  function applyAdminName() {
    const a = SEBS.currentAdmin();
    const name = a ? a.name : 'Admin';
    if ($('userName')) $('userName').textContent = name;
    if ($('userInitial')) {
      if (a && a.photo) $('userInitial').innerHTML = '<img alt="" src="' + esc(a.photo) + '">';
      else $('userInitial').textContent = name.charAt(0).toUpperCase();
    }
    if ($('welcomeText')) $('welcomeText').textContent = 'Welcome, ' + name;
  }


  function ruleHint() {
    const s = SEBS.getSettings();
    let t = 'Maximum borrowing time: ' + SEBS.fmtHours(s.maxHours) + '.';
    if (s.enforceCutoff) t += ' Return by ' + SEBS.fmtTime12(s.returnCutoff) + '.';
    if (!s.allowWeekend) t += ' No weekend returns.';
    return t;
  }

  
  function confirmBox(message, label, onYes, danger) {
    openModal('Please confirm', '<p>' + esc(message) + '</p>', label, () => { onYes(); }, danger);
  }
  window.sebsConfirm = (message, onYes, label) => confirmBox(message, label || 'Confirm', onYes);
  window.sebsOnLogout = () => SEBS.logoutAdmin();

  const avatarHTML = a =>
    '<span class="avatar">' + (a.photo ? '<img alt="" src="' + esc(a.photo) + '">' : esc((a.name || '?').charAt(0).toUpperCase())) + '</span>';

 
  let pendingPhoto;  
  function showPhoto(url, name) {
    $('photoPreview').innerHTML = url
      ? '<img alt="Profile picture" src="' + esc(url) + '">'
      : esc((name || 'A').charAt(0).toUpperCase());
  }

  function resizeImage(file, size, ok, fail) {
    const reader = new FileReader();
    reader.onerror = fail;
    reader.onload = () => {
      const img = new Image();
      img.onerror = fail;
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const c = document.createElement('canvas');
        c.width = c.height = size;
        c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        ok(c.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function initProfile() {
    const me = SEBS.currentAdmin();
    if (!me) { toast('No active admin account found.'); return; }
    $('setName').value = me.name;
    $('setEmail').value = me.email;
    showPhoto(me.photo, me.name);

    $('setPhoto').addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      if (!/^image\//.test(file.type)) { toast('Please choose an image file.'); e.target.value = ''; return; }
      if (file.size > 5 * 1024 * 1024) { toast('That image is too big (max 5 MB).'); e.target.value = ''; return; }
      resizeImage(file, 160,
        url => { pendingPhoto = url; showPhoto(url, $('setName').value); },
        () => toast('Could not read that image.'));
    });

    $('removePhoto').addEventListener('click', () => {
      pendingPhoto = '';
      $('setPhoto').value = '';
      showPhoto('', $('setName').value);
    });

    $('profileForm').addEventListener('submit', e => {
      e.preventDefault();
      const data = { name: $('setName').value.trim(), email: $('setEmail').value.trim() };
      if (pendingPhoto !== undefined) data.photo = pendingPhoto;
      const res = SEBS.updateProfile(SEBS.currentAdmin().id, data);
      if (!res.ok) { toast(res.error); return; }
      pendingPhoto = undefined;
      applyAdminName();
      renderAccounts();
      toast('Profile saved.');
    });

    $('passwordForm').addEventListener('submit', e => {
      e.preventDefault();
      if ($('pwNew').value !== $('pwConfirm').value) { toast('The new passwords do not match.'); return; }
      const res = SEBS.changePassword(SEBS.currentAdmin().id, $('pwCurrent').value, $('pwNew').value);
      if (!res.ok) { toast(res.error); return; }
      e.target.reset();
      toast('Password changed.');
    });
  }

  /* ----- Account Management ----- */
  function renderAccounts() {
    const body = $('accountsBody');
    if (!body) return;
    const me = SEBS.currentAdmin();
    const isSuper = !!me && me.role === 'Super Admin';
    $('addAdminBtn').hidden = !isSuper;
    $('accountsNote').textContent = isSuper ? '' : 'Only a Super Admin can add or change accounts.';
    const admins = SEBS.get('admins');
    body.innerHTML = admins.length
      ? admins.map(a => {
          const self = !!me && a.id === me.id;
          const btns = '<div class="actions">' +
            '<button class="btn btn-primary btn-sm" data-action="adm-edit" data-id="' + esc(a.id) + '">Edit</button>' +
            (self ? '' : '<button class="btn btn-light btn-sm" data-action="adm-toggle" data-id="' + esc(a.id) + '">' + (a.active ? 'Deactivate' : 'Activate') + '</button>') +
            '<button class="btn btn-light btn-sm" data-action="adm-reset" data-id="' + esc(a.id) + '">Reset Password</button>' +
            (self ? '' : '<button class="btn btn-danger btn-sm" data-action="adm-delete" data-id="' + esc(a.id) + '">Delete</button>') +
            '</div>';
          return '<tr><td><div class="who">' + avatarHTML(a) + '<div><strong>' + esc(a.name) + '</strong>' +
            (self ? ' <span class="muted">(you)</span>' : '') + '<div class="muted">' + esc(a.email) + '</div></div></div></td>' +
            '<td>' + esc(a.role) + '</td><td>' + badge(a.active ? 'Active' : 'Deactivated') + '</td>' +
            '<td>' + fmtD(a.created) + '</td><td>' + (isSuper ? btns : '<span class="muted">—</span>') + '</td></tr>';
        }).join('')
      : emptyRow(5, 'No accounts.');
  }

  function adminForm(a) {
    const me = SEBS.currentAdmin();
    const edit = !!a;
    a = a || { name: '', email: '', role: 'Admin' };
    const self = edit && !!me && a.id === me.id;
    openModal(edit ? 'Edit Account' : 'Add Admin Account',
      '<label>Full name<input type="text" name="name" value="' + esc(a.name) + '" required maxlength="60"></label>' +
      '<label>Email<input type="email" name="email" value="' + esc(a.email) + '" required maxlength="80"></label>' +
      '<label>Role<select name="role"' + (self ? ' disabled' : '') + '>' +
        '<option' + (a.role === 'Admin' ? ' selected' : '') + '>Admin</option>' +
        '<option' + (a.role === 'Super Admin' ? ' selected' : '') + '>Super Admin</option></select>' +
        (self ? '<span class="muted">You cannot change your own role.</span>' : '<span class="muted">Only a Super Admin can manage accounts.</span>') + '</label>' +
      (edit ? '' : '<label>Temporary password<input type="text" name="password" required minlength="6" maxlength="60"><span class="muted">At least 6 characters. Give it to the new admin.</span></label>'),
      edit ? 'Save Changes' : 'Add Account',
      f => {
        const data = { name: f.elements.name.value.trim(), email: f.elements.email.value.trim(), role: f.elements.role.value };
        const res = edit
          ? SEBS.editAdmin(a.id, data, me && me.id)
          : SEBS.addAdmin(Object.assign(data, { password: f.elements.password.value }), me && me.id);
        if (!res.ok) { toast(res.error); return false; }
        toast(edit ? 'Account updated.' : 'Account added.');
        applyAdminName();
        render();
      });
  }

  function resetPasswordForm(a) {
    const me = SEBS.currentAdmin();
    openModal('Reset Password',
      '<p>Set a new temporary password for <strong>' + esc(a.name) + '</strong>.</p>' +
      '<label>New password<input type="text" name="password" required minlength="6" maxlength="60"></label>',
      'Reset Password',
      f => {
        const res = SEBS.resetAdminPassword(a.id, f.elements.password.value, me && me.id);
        if (!res.ok) { toast(res.error); return false; }
        toast('Password reset.');
      });
  }

  /* ----- Borrowing Rules ----- */
  function initRules() {
    const s = SEBS.getSettings();
    $('setDefHours').value = s.defaultHours;
    $('setMaxHours').value = s.maxHours;
    $('setMaxQty').value = s.maxQty;
    $('setMaxActive').value = s.maxActive;
    $('setCutoffOn').checked = s.enforceCutoff;
    $('setCutoff').value = s.returnCutoff;
    $('setWeekend').checked = s.allowWeekend;
    $('setGrace').value = s.graceMinutes;
    $('setAuto').checked = s.autoReminders;
    $('setReminderHrs').value = s.reminderHours;

    const intIn = (id, min, max) => {
      const v = parseInt($(id).value, 10);
      return isNaN(v) || v < min || v > max ? null : v;
    };

    $('rulesForm').addEventListener('submit', e => {
      e.preventDefault();
      const defH = intIn('setDefHours', 1, 720);
      const maxH = intIn('setMaxHours', 1, 720);
      const maxQty = intIn('setMaxQty', 1, 100);
      const maxActive = intIn('setMaxActive', 1, 50);
      const grace = intIn('setGrace', 0, 1440);
      const rem = intIn('setReminderHrs', 1, 72);
      const cutoff = $('setCutoff').value;
      if (defH === null) { toast('Default borrowing duration must be 1 to 720 hours.'); return; }
      if (maxH === null) { toast('Maximum borrowing duration must be 1 to 720 hours.'); return; }
      if (defH > maxH) { toast('Default duration cannot be longer than the maximum.'); return; }
      if (maxQty === null) { toast('Max units per request must be 1 to 100.'); return; }
      if (maxActive === null) { toast('Max active requests must be 1 to 50.'); return; }
      if ($('setCutoffOn').checked && !/^\d{2}:\d{2}$/.test(cutoff)) { toast('Choose the daily return cutoff time.'); return; }
      if (grace === null) { toast('Grace period must be 0 to 1440 minutes.'); return; }
      if (rem === null) { toast('Reminder time must be 1 to 72 hours.'); return; }
      SEBS.saveSettings({
        defaultHours: defH,
        maxHours: maxH,
        maxQty: maxQty,
        maxActive: maxActive,
        enforceCutoff: $('setCutoffOn').checked,
        returnCutoff: /^\d{2}:\d{2}$/.test(cutoff) ? cutoff : '17:00',
        allowWeekend: $('setWeekend').checked,
        graceMinutes: grace,
        autoReminders: $('setAuto').checked,
        reminderHours: rem
      });
      toast('Borrowing rules saved.');
    });
  }

  /* ----- Data ----- */
  function renderDataCounts() {
    const el = $('dataCounts');
    if (!el) return;
    const c = SEBS.dataCounts();
    el.innerHTML = [['Equipment', c.equipment], ['Requests', c.requests], ['Users', c.users], ['Notifications', c.notes]]
      .map(x => '<span class="count-pill"><strong>' + x[1] + '</strong> ' + x[0] + '</span>').join('');
  }

  function initSettings() {
    initProfile();
    initRules();

    $('resetSample').addEventListener('click', () => {
      confirmBox('Replace all equipment, requests, users and notifications with the sample data? Admin accounts and settings are kept.', 'Restore', () => {
        SEBS.resetData('sample');
        renderDataCounts();
        toast('Sample data restored.');
      });
    });

    $('clearAll').addEventListener('click', () => {
      confirmBox('Delete ALL equipment, requests, users and notifications? Admin accounts and settings are kept. This cannot be undone.', 'Clear All', () => {
        SEBS.resetData('clear');
        renderDataCounts();
        toast('All data cleared.');
      }, true);
    });

    renderAccounts();
    renderDataCounts();
  }

  /* ---------- Render + events ---------- */
  const renderers = {
    dashboard: renderDashboard,
    equipment: renderEquipment,
    requests: renderRequests,
    users: renderUsers,
    notifications: renderNotifications,
    settings: function () { renderAccounts(); renderDataCounts(); }   
  };

  function render() {
    if (renderers[page]) renderers[page]();
    const current = page === 'requests' ? state.reqFilter : state.noteFilter;
    document.querySelectorAll('[data-filter]').forEach(c => c.classList.toggle('active', c.dataset.filter === current));
  }

  document.addEventListener('click', e => {
    const chip = e.target.closest('[data-filter]');
    if (chip) {
      if (page === 'requests') state.reqFilter = chip.dataset.filter;
      else state.noteFilter = chip.dataset.filter;
      render();
      return;
    }
    const btn = e.target.closest('[data-action]');
    if (btn && actions[btn.dataset.action]) actions[btn.dataset.action](btn.dataset.id);
  });

  const searchBox = $('searchBox');
  if (searchBox) {
    searchBox.addEventListener('input', () => { state.search = searchBox.value.trim(); render(); });
  }

  applyAdminName();
  if (page === 'settings') initSettings();
  SEBS.runAutoReminders();

  render();
  tickClock();
  setInterval(tickClock, 1000);
  setInterval(function () { SEBS.runAutoReminders(); render(); }, 30000);  
  window.addEventListener('storage', render);    // updates when the user page changes data
})();