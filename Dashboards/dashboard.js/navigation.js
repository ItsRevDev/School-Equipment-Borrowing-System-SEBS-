// Makes the side menu and top bar work on every page.

(function () {
  const LOGIN_URL = "/login.html";

  function checkAccess() {
    if (!sessionStorage.getItem("user")) {
      window.location.replace(LOGIN_URL);
    }
  }

  checkAccess();
  window.addEventListener("pageshow", checkAccess);


  const sidebar = document.getElementById("sidebar");
  const toggleBtn = document.getElementById("toggleBtn");
  const logoutBtn = document.getElementById("logoutBtn");

  let user = {};
  try {
    user = JSON.parse(sessionStorage.getItem("user")) || {};
  } catch (e) {}

  const displayName = user.fullName || user.name || "User";
  document.getElementById("userName").textContent = displayName;
  document.getElementById("userInitial").textContent = displayName.charAt(0).toUpperCase();

  const currentPage = window.location.pathname.split("/").pop();
  document.querySelectorAll(".menu-link").forEach(function (link) {
    if (link.getAttribute("href") === currentPage) {
      link.classList.add("active");
    }
  });

  toggleBtn.addEventListener("click", function () {
    sidebar.classList.toggle("closed");
  });


  if (window.innerWidth <= 800) {
    sidebar.classList.add("closed");
  }

  function sebsConfirm(message, onYes, yesText) {
    const overlay = document.createElement("div");
    overlay.className = "confirm-overlay";
    overlay.innerHTML =
      '<div class="confirm-box">' +
        '<h3>' + (yesText || "Confirm") + '</h3>' +
        '<p>' + message + '</p>' +
        '<div class="confirm-actions">' +
          '<button type="button" class="confirm-cancel">Cancel</button>' +
          '<button type="button" class="confirm-yes">' + (yesText || "Yes") + '</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);

    function close() {
      overlay.remove();
    }

    overlay.querySelector(".confirm-cancel").addEventListener("click", close);
    overlay.querySelector(".confirm-yes").addEventListener("click", function () {
      close();
      onYes();
    });

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) close();
    });
  }

  logoutBtn.addEventListener("click", function (e) {
    e.preventDefault();

    sebsConfirm("Do you want to log out?", function () {
      sessionStorage.clear();
      window.location.replace(LOGIN_URL);
    }, "Log out");
  });
})();