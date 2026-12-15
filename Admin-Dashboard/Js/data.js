/* Shared data for BOTH the user pages and the admin pages.
   Everything is saved in localStorage, so when the admin approves a request,
   the user sees it too (same browser). Load this file BEFORE admin.js / user.js. */

const SEBS = (function () {
  const KEYS = {
    equipment: 'sebs_equipment',
    requests: 'sebs_requests',
    users: 'sebs_users',
    notes: 'sebs_notifications',
    settings: 'sebs_settings',
    admins: 'sebs_admins',
    currentAdmin: 'sebs_current_admin'
  };

  const DEFAULT_SETTINGS = {
    defaultHours: 24,       
    maxHours: 72,          
    maxQty: 5,              
    maxActive: 3,           
    enforceCutoff: true,     
    returnCutoff: '17:00',  
    allowWeekend: false,     
    graceMinutes: 0,         
    autoReminders: true,     
    reminderHours: 3         
  };

  const hrs = h => new Date(Date.now() + h * 3600000).toISOString();

  /* ---------- Sample data (only used the first time) ---------- */
  const seeds = {
    equipment: () => [
      { id: 'EQ1', name: 'Projector',      category: 'Electronics', total: 5,  available: 3,  enabled: true },
      { id: 'EQ2', name: 'Laptop',         category: 'Electronics', total: 10, available: 7,  enabled: true },
      { id: 'EQ3', name: 'Extension Cord', category: 'Accessories', total: 8,  available: 8,  enabled: true },
      { id: 'EQ4', name: 'Speaker',        category: 'Audio',       total: 4,  available: 0,  enabled: true },
      { id: 'EQ5', name: 'Digital Camera', category: 'Electronics', total: 3,  available: 2,  enabled: true },
      { id: 'EQ6', name: 'Microphone',     category: 'Audio',       total: 6,  available: 6,  enabled: true },
      { id: 'EQ7', name: 'HDMI Cable',     category: 'Accessories', total: 12, available: 12, enabled: false }
    ],
    admins: () => [
      { id: 'A1', name: 'Admin',       email: 'admin@school.edu',        role: 'Super Admin', active: true,  photo: '', passHash: hashPw('admin123'), created: hrs(-2000) },
      { id: 'A2', name: 'Maria Cruz',  email: 'maria.cruz@school.edu',   role: 'Admin',       active: true,  photo: '', passHash: hashPw('admin123'), created: hrs(-1000) },
      { id: 'A3', name: 'Roberto Tan', email: 'roberto.tan@school.edu',  role: 'Admin',       active: false, photo: '', passHash: hashPw('admin123'), created: hrs(-500) }
    ],
    users: () => [
      { id: 'U1', name: 'Juan Dela Cruz', idNo: '2024-0001', email: 'juan@school.edu',   role: 'Student' },
      { id: 'U2', name: 'Maria Santos',   idNo: '2024-0002', email: 'maria@school.edu',  role: 'Student' },
      { id: 'U3', name: 'Pedro Reyes',    idNo: 'T-1001',    email: 'pedro@school.edu',  role: 'Teacher' },
      { id: 'U4', name: 'Ana Lopez',      idNo: '2024-0004', email: 'ana@school.edu',    role: 'Student' },
      { id: 'U5', name: 'Carlo Mendoza',  idNo: '2024-0005', email: 'carlo@school.edu',  role: 'Student' },
      { id: 'U6', name: 'Liza Garcia',    idNo: 'T-1002',    email: 'liza@school.edu',   role: 'Teacher' }
    ],
    requests: () => [
      { id: 'R1',  userId: 'U1', userName: 'Juan Dela Cruz', equipmentId: 'EQ1', equipment: 'Projector',      qty: 1, purpose: 'Class presentation',   status: 'Approved', requestDate: hrs(-80), borrowDate: hrs(-72), dueDate: hrs(-20) },
      { id: 'R2',  userId: 'U2', userName: 'Maria Santos',   equipmentId: 'EQ1', equipment: 'Projector',      qty: 1, purpose: 'Group report',         status: 'Approved', requestDate: hrs(-8),  borrowDate: hrs(-5),  dueDate: hrs(43) },
      { id: 'R3',  userId: 'U3', userName: 'Pedro Reyes',    equipmentId: 'EQ2', equipment: 'Laptop',         qty: 2, purpose: 'Computer lab activity', status: 'Approved', requestDate: hrs(-100), borrowDate: hrs(-96), dueDate: hrs(-30) },
      { id: 'R4',  userId: 'U4', userName: 'Ana Lopez',      equipmentId: 'EQ2', equipment: 'Laptop',         qty: 1, purpose: 'Thesis writing',       status: 'Approved', requestDate: hrs(-4),  borrowDate: hrs(-2),  dueDate: hrs(22) },
      { id: 'R5',  userId: 'U5', userName: 'Carlo Mendoza',  equipmentId: 'EQ4', equipment: 'Speaker',        qty: 4, purpose: 'School event',         status: 'Approved', requestDate: hrs(-3),  borrowDate: hrs(-1),  dueDate: hrs(70) },
      { id: 'R6',  userId: 'U6', userName: 'Liza Garcia',    equipmentId: 'EQ5', equipment: 'Digital Camera', qty: 1, purpose: 'Yearbook photos',      status: 'Approved', requestDate: hrs(-24), borrowDate: hrs(-20), dueDate: hrs(5) },
      { id: 'R7',  userId: 'U1', userName: 'Juan Dela Cruz', equipmentId: 'EQ6', equipment: 'Microphone',     qty: 2, purpose: 'Speech contest',       status: 'Pending',  requestDate: hrs(-3) },
      { id: 'R8',  userId: 'U2', userName: 'Maria Santos',   equipmentId: 'EQ2', equipment: 'Laptop',         qty: 1, purpose: 'Video editing',        status: 'Pending',  requestDate: hrs(-1) },
      { id: 'R9',  userId: 'U3', userName: 'Pedro Reyes',    equipmentId: 'EQ1', equipment: 'Projector',      qty: 1, purpose: 'Seminar',              status: 'Pending',  requestDate: hrs(-6) },
      { id: 'R10', userId: 'U4', userName: 'Ana Lopez',      equipmentId: 'EQ5', equipment: 'Digital Camera', qty: 1, purpose: 'Project documentation', status: 'Returned', requestDate: hrs(-130), borrowDate: hrs(-120), dueDate: hrs(-72), returnedDate: hrs(-70) },
      { id: 'R11', userId: 'U5', userName: 'Carlo Mendoza',  equipmentId: 'EQ6', equipment: 'Microphone',     qty: 1, purpose: 'Radio broadcast',      status: 'Returned', requestDate: hrs(-110), borrowDate: hrs(-100), dueDate: hrs(-50), returnedDate: hrs(-52) },
      { id: 'R12', userId: 'U6', userName: 'Liza Garcia',    equipmentId: 'EQ4', equipment: 'Speaker',        qty: 1, purpose: 'Birthday party',       status: 'Rejected', requestDate: hrs(-30), note: 'Not for school activities.' }
    ],
    notes: () => [
      { id: 'N1', userName: 'Juan Dela Cruz', type: 'Approved', message: 'Your request for Projector was approved.',            dueDate: hrs(-20), time: hrs(-72) },
      { id: 'N2', userName: 'Pedro Reyes',    type: 'Approved', message: 'Your request for 2 Laptop was approved.',             dueDate: hrs(-30), time: hrs(-96) },
      { id: 'N3', userName: 'Liza Garcia',    type: 'Rejected', message: 'Your request for Speaker was rejected. Reason: Not for school activities.', time: hrs(-28) },
      { id: 'N4', userName: 'Ana Lopez',      type: 'Returned', message: 'Digital Camera was returned. Thank you!',             time: hrs(-70) },
      { id: 'N5', userName: 'Liza Garcia',    type: 'Approved', message: 'Your request for Digital Camera was approved.',       dueDate: hrs(5), time: hrs(-20) }
    ]
  };

  /* ---------- Storage helpers ---------- */
  function get(name) {
    try {
      const v = JSON.parse(localStorage.getItem(KEYS[name]));
      if (Array.isArray(v)) return v;
    } catch (e) { /* ignore and reseed */ }
    const s = seeds[name]();
    localStorage.setItem(KEYS[name], JSON.stringify(s));
    return s;
  }

  function set(name, value) {
    localStorage.setItem(KEYS[name], JSON.stringify(value));
  }

  const uid = prefix => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

  /* ---------- Date helpers ---------- */
  const fmtDate = iso => iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
  const fmtDateTime = iso => iso
    ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '—';

  function timeLeft(iso) {
    const diff = new Date(iso) - new Date();
    const a = Math.abs(diff);
    const d = Math.floor(a / 864e5);
    const h = Math.floor((a % 864e5) / 36e5);
    const m = Math.floor((a % 36e5) / 6e4);
    const txt = d ? d + 'd ' + h + 'h' : h ? h + 'h ' + m + 'm' : m + 'm';
    return diff < 0 ? txt + ' overdue' : txt + ' left';
  }

  const isOverdue = r => r.status === 'Approved' && !!r.dueDate &&
    new Date(r.dueDate).getTime() + getSettings().graceMinutes * 60000 < Date.now();

  function returnedThisMonth(requests) {
    const n = new Date();
    return requests.filter(r => {
      if (r.status !== 'Returned' || !r.returnedDate) return false;
      const d = new Date(r.returnedDate);
      return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear();
    });
  }

  /* ---------- Notifications ---------- */
  function notify(userName, type, message, dueDate) {
    const notes = get('notes');
    notes.push({ id: uid('N'), userName, type, message, dueDate: dueDate || null, time: new Date().toISOString() });
    set('notes', notes);
  }

  /* ---------- Settings ---------- */
  function getSettings() {
    try {
      const v = JSON.parse(localStorage.getItem(KEYS.settings));
      if (v && typeof v === 'object') return Object.assign({}, DEFAULT_SETTINGS, v);
    } catch (e) { /* use defaults */ }
    return Object.assign({}, DEFAULT_SETTINGS);
  }

  function saveSettings(values) {
    localStorage.setItem(KEYS.settings, JSON.stringify(Object.assign(getSettings(), values)));
  }

  
  function resetData(mode) {
    ['equipment', 'requests', 'users', 'notes'].forEach(name => {
      if (mode === 'clear') set(name, []);
      else { localStorage.removeItem(KEYS[name]); get(name); }
    });
  }

  function canRequest(userId, qty) {
    const s = getSettings();
    if (qty > s.maxQty) return { ok: false, error: 'You can borrow at most ' + s.maxQty + ' unit(s) per request.' };
    const active = get('requests').filter(r => r.userId === userId && (r.status === 'Pending' || r.status === 'Approved')).length;
    if (active >= s.maxActive) return { ok: false, error: 'You already have ' + active + ' active request(s). The limit is ' + s.maxActive + '.' };
    return { ok: true };
  }


  function runAutoReminders() {
    const s = getSettings();
    if (!s.autoReminders) return;
    const requests = get('requests');
    let changed = false;
    requests.forEach(r => {
      if (r.status !== 'Approved' || !r.dueDate || r.autoReminded) return;
      const left = new Date(r.dueDate) - new Date();
      if (left > 0 && left <= s.reminderHours * 3600000) {
        r.autoReminded = true;
        changed = true;
        notify(r.userName, 'Reminder', 'Reminder: please return ' + r.equipment + ' by ' + fmtDateTime(r.dueDate) + '.', r.dueDate);
      }
    });
    if (changed) set('requests', requests);
  }


  function hashPw(pw) {
    const s = 'sebs-demo-salt' + String(pw);
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) {
      const ch = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  }

  const ROLES = ['Admin', 'Super Admin'];
  const fail = error => ({ ok: false, error });
  const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  const emailTaken = (admins, email, exceptId) =>
    admins.some(a => a.id !== exceptId && a.email.toLowerCase() === email.toLowerCase());

  const isLastSuper = (admins, id) => {
    const t = admins.find(a => a.id === id);
    if (!t || t.role !== 'Super Admin' || !t.active) return false;
    return !admins.some(a => a.id !== id && a.role === 'Super Admin' && a.active);
  };
  const isSuper = actorId => {
    const a = get('admins').find(x => x.id === actorId);
    return !!a && a.active && a.role === 'Super Admin';
  };
  const NOT_SUPER = fail('Only a Super Admin can manage accounts.');

 
  function currentAdmin() {
    const admins = get('admins');
    let id = null;
    try { id = localStorage.getItem(KEYS.currentAdmin); } catch (e) { /* ignore */ }
    return admins.find(a => a.id === id && a.active) ||
      admins.find(a => a.active && a.role === 'Super Admin') ||
      admins.find(a => a.active) || null;
  }

  function loginAdmin(email, password) {
    const a = get('admins').find(x => x.email.toLowerCase() === String(email).trim().toLowerCase());
    if (!a || a.passHash !== hashPw(password)) return fail('Wrong email or password.');
    if (!a.active) return fail('This account is deactivated. Please contact a Super Admin.');
    localStorage.setItem(KEYS.currentAdmin, a.id);
    return { ok: true, admin: a };
  }

  function logoutAdmin() {
    try { localStorage.removeItem(KEYS.currentAdmin); } catch (e) { /* ignore */ }
  }

  function updateProfile(id, item) {
    const admins = get('admins');
    const a = admins.find(x => x.id === id);
    if (!a) return fail('Account not found.');
    const name = String(item.name || '').trim();
    const email = String(item.email || '').trim();
    if (!name) return fail('Please enter a name.');
    if (!validEmail(email)) return fail('Please enter a valid email address.');
    if (emailTaken(admins, email, id)) return fail('That email is already used by another account.');
    a.name = name;
    a.email = email;
    if (typeof item.photo === 'string') a.photo = item.photo;
    set('admins', admins);
    return { ok: true };
  }

  function changePassword(id, current, next) {
    const admins = get('admins');
    const a = admins.find(x => x.id === id);
    if (!a) return fail('Account not found.');
    if (a.passHash !== hashPw(current)) return fail('Your current password is wrong.');
    if (String(next).length < 6) return fail('The new password must be at least 6 characters.');
    if (next === current) return fail('The new password must be different from the current one.');
    a.passHash = hashPw(next);
    set('admins', admins);
    return { ok: true };
  }

  function addAdmin(item, actorId) {
    if (!isSuper(actorId)) return NOT_SUPER;
    const admins = get('admins');
    const name = String(item.name || '').trim();
    const email = String(item.email || '').trim();
    if (!name) return fail('Please enter a name.');
    if (!validEmail(email)) return fail('Please enter a valid email address.');
    if (emailTaken(admins, email)) return fail('That email is already used by another account.');
    if (ROLES.indexOf(item.role) === -1) return fail('Choose a role.');
    if (String(item.password || '').length < 6) return fail('The password must be at least 6 characters.');
    admins.push({ id: uid('A'), name, email, role: item.role, active: true, photo: '', passHash: hashPw(item.password), created: new Date().toISOString() });
    set('admins', admins);
    return { ok: true };
  }

  function editAdmin(id, item, actorId) {
    if (!isSuper(actorId)) return NOT_SUPER;
    const admins = get('admins');
    const a = admins.find(x => x.id === id);
    if (!a) return fail('Account not found.');
    const name = String(item.name || '').trim();
    const email = String(item.email || '').trim();
    if (!name) return fail('Please enter a name.');
    if (!validEmail(email)) return fail('Please enter a valid email address.');
    if (emailTaken(admins, email, id)) return fail('That email is already used by another account.');
    if (ROLES.indexOf(item.role) === -1) return fail('Choose a role.');
    if (item.role !== a.role) {
      if (id === actorId) return fail('You cannot change your own role.');
      if (isLastSuper(admins, id)) return fail('There must be at least one active Super Admin.');
    }
    a.name = name;
    a.email = email;
    a.role = item.role;
    set('admins', admins);
    return { ok: true };
  }

  function setAdminActive(id, active, actorId) {
    if (!isSuper(actorId)) return NOT_SUPER;
    const admins = get('admins');
    const a = admins.find(x => x.id === id);
    if (!a) return fail('Account not found.');
    if (!active) {
      if (id === actorId) return fail('You cannot deactivate your own account.');
      if (isLastSuper(admins, id)) return fail('There must be at least one active Super Admin.');
    }
    a.active = !!active;
    set('admins', admins);
    return { ok: true };
  }

  function resetAdminPassword(id, password, actorId) {
    if (!isSuper(actorId)) return NOT_SUPER;
    const admins = get('admins');
    const a = admins.find(x => x.id === id);
    if (!a) return fail('Account not found.');
    if (String(password).length < 6) return fail('The password must be at least 6 characters.');
    a.passHash = hashPw(password);
    set('admins', admins);
    return { ok: true };
  }

  function deleteAdmin(id, actorId) {
    if (!isSuper(actorId)) return NOT_SUPER;
    const admins = get('admins');
    if (!admins.find(x => x.id === id)) return fail('Account not found.');
    if (id === actorId) return fail('You cannot delete your own account.');
    if (isLastSuper(admins, id)) return fail('There must be at least one active Super Admin.');
    set('admins', admins.filter(x => x.id !== id));
    return { ok: true };
  }

  /* ---------- Borrowing rule helpers ---------- */
  const fmtHours = h => (h >= 24 && h % 24 === 0)
    ? (h / 24) + (h / 24 === 1 ? ' day' : ' days')
    : h + (h === 1 ? ' hour' : ' hours');

  const fmtTime12 = t => {
    const p = String(t).split(':').map(Number);
    return ((p[0] % 12) || 12) + ':' + String(p[1] || 0).padStart(2, '0') + ' ' + (p[0] < 12 ? 'AM' : 'PM');
  };

 
  function validateDue(iso) {
    const s = getSettings();
    const d = new Date(iso);
    if (isNaN(d)) return fail('Choose a valid return date and time.');
    if (d <= new Date()) return fail('Choose a return date and time in the future.');
    if (d.getTime() - Date.now() > s.maxHours * 3600000) {
      return fail('The return time cannot be more than ' + fmtHours(s.maxHours) + ' from now.');
    }
    if (!s.allowWeekend && (d.getDay() === 0 || d.getDay() === 6)) return fail('Returns on weekends are not allowed.');
    if (s.enforceCutoff) {
      const p = s.returnCutoff.split(':').map(Number);
      if (d.getHours() * 60 + d.getMinutes() > p[0] * 60 + p[1]) {
        return fail('Equipment must be returned by ' + fmtTime12(s.returnCutoff) + '.');
      }
    }
    return { ok: true };
  }

  function suggestDue() {
    const s = getSettings();
    const d = new Date(Date.now() + Math.min(s.defaultHours, s.maxHours) * 3600000);
    if (s.enforceCutoff) {
      const p = s.returnCutoff.split(':').map(Number);
      if (d.getHours() * 60 + d.getMinutes() > p[0] * 60 + p[1]) d.setHours(p[0], p[1], 0, 0);
      if (d <= new Date()) { d.setDate(d.getDate() + 1); d.setHours(p[0], p[1], 0, 0); }
    }
    if (!s.allowWeekend) while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    return d;
  }

  function dataCounts() {
    return {
      equipment: get('equipment').length,
      requests: get('requests').length,
      users: get('users').length,
      notes: get('notes').length
    };
  }

  /* ---------- Request actions ---------- */
  function approve(id, dueISO) {
    const requests = get('requests');
    const equipment = get('equipment');
    const r = requests.find(x => x.id === id);
    if (!r || r.status !== 'Pending') return { ok: false, error: 'This request is no longer pending.' };
    const eq = equipment.find(e => e.id === r.equipmentId);
    if (!eq || !eq.enabled) return { ok: false, error: 'This equipment is currently unavailable.' };
    const due = validateDue(dueISO);
    if (!due.ok) return due;
    if (eq.available < r.qty) return { ok: false, error: 'Only ' + eq.available + ' unit(s) of ' + eq.name + ' available.' };
    eq.available -= r.qty;
    r.status = 'Approved';
    r.borrowDate = new Date().toISOString();
    r.dueDate = dueISO;
    set('equipment', equipment);
    set('requests', requests);
    notify(r.userName, 'Approved', 'Your request for ' + (r.qty > 1 ? r.qty + ' ' : '') + r.equipment + ' was approved.', dueISO);
    return { ok: true };
  }

  function reject(id, reason) {
    const requests = get('requests');
    const r = requests.find(x => x.id === id);
    if (!r || r.status !== 'Pending') return { ok: false, error: 'This request is no longer pending.' };
    r.status = 'Rejected';
    r.note = reason || '';
    set('requests', requests);
    notify(r.userName, 'Rejected', 'Your request for ' + r.equipment + ' was rejected.' + (reason ? ' Reason: ' + reason : ''));
    return { ok: true };
  }

  function markReturned(id) {
    const requests = get('requests');
    const equipment = get('equipment');
    const r = requests.find(x => x.id === id);
    if (!r || r.status !== 'Approved') return { ok: false, error: 'This request is not currently borrowed.' };
    r.status = 'Returned';
    r.returnedDate = new Date().toISOString();
    const eq = equipment.find(e => e.id === r.equipmentId);
    if (eq) eq.available = Math.min(eq.total, eq.available + r.qty);
    set('equipment', equipment);
    set('requests', requests);
    notify(r.userName, 'Returned', r.equipment + ' was returned. Thank you!');
    return { ok: true };
  }

  function sendReminder(id) {
    const r = get('requests').find(x => x.id === id);
    if (!r || r.status !== 'Approved') return { ok: false, error: 'This request is not currently borrowed.' };
    notify(r.userName, 'Reminder', 'Reminder: please return ' + r.equipment + '. It was due ' + fmtDateTime(r.dueDate) + '.', r.dueDate);
    return { ok: true };
  }

  /* ---------- Equipment actions ---------- */
  function saveEquipment(item) {
    const equipment = get('equipment');
    if (item.id) {
      const e = equipment.find(x => x.id === item.id);
      if (!e) return { ok: false, error: 'Equipment not found.' };
      const borrowed = e.total - e.available;
      if (item.total < borrowed) return { ok: false, error: 'Total cannot be less than the ' + borrowed + ' unit(s) currently borrowed.' };
      e.name = item.name;
      e.category = item.category;
      e.total = item.total;
      e.available = item.total - borrowed;
      e.enabled = item.enabled;
    } else {
      equipment.push({ id: uid('EQ'), name: item.name, category: item.category, total: item.total, available: item.total, enabled: item.enabled });
    }
    set('equipment', equipment);
    return { ok: true };
  }

  function toggleEquipment(id) {
    const equipment = get('equipment');
    const e = equipment.find(x => x.id === id);
    if (!e) return { ok: false, error: 'Equipment not found.' };
    e.enabled = !e.enabled;
    set('equipment', equipment);
    return { ok: true, enabled: e.enabled };
  }

  function deleteEquipment(id) {
    const equipment = get('equipment');
    const e = equipment.find(x => x.id === id);
    if (!e) return { ok: false, error: 'Equipment not found.' };
    if (e.total - e.available > 0) return { ok: false, error: 'Cannot delete: some units are still borrowed.' };
    set('equipment', equipment.filter(x => x.id !== id));
    return { ok: true };
  }

  return {
    get, set, uid, fmtDate, fmtDateTime, timeLeft, isOverdue, returnedThisMonth,
    notify, approve, reject, markReturned, sendReminder,
    saveEquipment, toggleEquipment, deleteEquipment,
    getSettings, saveSettings, resetData, canRequest, runAutoReminders,
    currentAdmin, loginAdmin, logoutAdmin, updateProfile, changePassword,
    addAdmin, editAdmin, setAdminActive, resetAdminPassword, deleteAdmin,
    validateDue, suggestDue, fmtHours, fmtTime12, dataCounts
  };
})();