
(function () {
  const LOGIN_URL = '/login.html';

  let user = null;
  try {
    user = JSON.parse(sessionStorage.getItem('user'));
  } catch (e) {}

  function checkAccess() {
    const u = JSON.parse(sessionStorage.getItem('user') || 'null');
    if (!u || u.role !== 'Administrator') {
      window.location.replace(LOGIN_URL);
    }
  }

  checkAccess();


  window.addEventListener('pageshow', checkAccess);

 
  const sidebar = document.getElementById('sidebar');
  const toggleBtn = document.getElementById('toggleBtn');
  const logoutBtn = document.getElementById('logoutBtn');


  if (window.innerWidth <= 800) sidebar.classList.add('closed');

  toggleBtn.addEventListener('click', function () {
    sidebar.classList.toggle('closed');
  });


  if (user) {
    const name = user.fullName || 'Admin';
    const nameEl = document.getElementById('userName');
    const initialEl = document.getElementById('userInitial');
    if (nameEl) nameEl.textContent = name;
    if (initialEl) initialEl.textContent = name.charAt(0).toUpperCase();
  }


  const file = location.pathname.split('/').pop() || 'admin.html';
  document.querySelectorAll('.menu-link').forEach(function (link) {
    if (link.getAttribute('href') === file) link.classList.add('active');
  });


  function showLogoutConfirm(message, onYes, yesText) {
    const overlay = document.createElement('div');
    overlay.className = 'confirm-overlay';
    overlay.innerHTML =
      '<div class="confirm-box">' +
        '<h3>' + (yesText || 'Confirm') + '</h3>' +
        '<p>' + message + '</p>' +
        '<div class="confirm-actions">' +
          '<button type="button" class="confirm-cancel">Cancel</button>' +
          '<button type="button" class="confirm-yes">' + (yesText || 'Yes') + '</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);

    function close() { overlay.remove(); }

    overlay.querySelector('.confirm-cancel').addEventListener('click', close);
    overlay.querySelector('.confirm-yes').addEventListener('click', function () {
      close();
      onYes();
    });
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) close();
    });
  }

 
  logoutBtn.addEventListener('click', function (e) {
    e.preventDefault();

    showLogoutConfirm('Do you want to log out?', function () {
      sessionStorage.clear();
      if (window.sebsOnLogout) window.sebsOnLogout();
      window.location.replace(LOGIN_URL);
    }, 'Log out');
  });
})();