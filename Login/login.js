const loginForm = document.getElementById("loginForm");
const loginIdInput = document.getElementById("loginId");
const passwordInput = document.getElementById("password");
const showPasswordBox = document.getElementById("showPassword");
const messageBox = document.getElementById("message");


showPasswordBox.addEventListener("change", function () {
  passwordInput.type = showPasswordBox.checked ? "text" : "password";
});


function showMessage(text, isError) {
  messageBox.textContent = text;
  messageBox.className = isError ? "error" : "success";
  messageBox.hidden = false;
}

// When the Login button is clicked
loginForm.addEventListener("submit", async function (event) {
  event.preventDefault(); // stop the page from reloading
  messageBox.hidden = true;

  const loginId = loginIdInput.value.trim();
  const password = passwordInput.value;

  // Make sure both fields are filled in
  if (loginId === "" || password === "") {
    showMessage("Enter your institutional email and your password.", true);
    return;
  }

  // Send the email and password to the server
  try {
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ loginId: loginId, password: password })
    });

    const data = await response.json();

    if (response.ok) {
      // Save the whole response (id, fullName, email, role)
      sessionStorage.setItem("user", JSON.stringify(data));

      // Go to the right page
      if (data.role === "Administrator") {
        window.location.replace("/admin-dashboard/Html/admin.html");
      } else {
        window.location.replace("/dashboards/user.html");
      }
    } else {
      // The server's message: not registered, wrong password, etc.
      showMessage(data.message, true);
    }
  } catch (error) {
    showMessage("Cannot reach the server. Please try again.", true);
  }
});