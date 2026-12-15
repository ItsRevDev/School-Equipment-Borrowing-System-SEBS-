(function () {
  const message = document.getElementById("profileMessage");


  function showError(text) {
    message.textContent = text;
    message.className = "profile-message error";
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  // Who is logged in? (saved by login.js)
  let saved = null;
  try {
    saved = JSON.parse(sessionStorage.getItem("user"));
  } catch (e) {}

  if (!saved || !saved.id) {
    showError("Please log out and log in again to load your profile.");
    return;
  }

  async function loadProfile() {
    try {
      const response = await fetch("/api/profile/" + saved.id);
      const u = await response.json();
      if (!response.ok) {
        showError(u.message);
        return;
      }

      setText("profileInitial", u.fullName.charAt(0).toUpperCase());
      setText("userInitial", u.fullName.charAt(0).toUpperCase());
      setText("userName", u.fullName);
      setText("profileName", u.fullName);
      setText("profileEmail", u.email);
      setText("profileRole", u.role);

      setText("detailName", u.fullName);
      setText("detailSchoolId", u.schoolId);
      setText("detailEmail", u.email);
      setText("detailRole", u.role);
      setText("detailStatus", u.borrowingStatus);
      setText("detailWarnings", u.warningCount);
      setText("detailSince", new Date(u.createdAt).toLocaleDateString("en-US", {
        year: "numeric", month: "long", day: "numeric"
      }));
    } catch (error) {
      showError("Cannot reach the server. Please try again.");
    }
  }

  async function loadCounts() {
    try {
      const response = await fetch("/api/my-requests");
      if (!response.ok) return;
      const mine = await response.json();
      const count = (status) => mine.filter((r) => r.status === status).length;

      setText("statActiveBorrows", count("Approved"));
      setText("statPending", count("Pending"));
      setText("statReturned", count("Returned"));
    } catch (error) {
      console.error("Counts error:", error.message);
    }
  }

  loadProfile();
  loadCounts();
  setInterval(loadCounts, 5000);
})();
