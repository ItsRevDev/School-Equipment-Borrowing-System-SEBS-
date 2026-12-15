(function () {

const savedUser = JSON.parse(sessionStorage.getItem("user")) || {};

function esc(text) {
  const div = document.createElement("div");
  div.textContent = text == null ? "" : text;
  return div.innerHTML;
}

function formatDate(value) {
  if (!value) return "-";
  const p = value.split("-");
  return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}

async function getData(url) {
  const response = await fetch(url);
  if (response.status === 401) location.href = "/login.html";
  if (!response.ok) throw new Error("Could not load " + url);
  return response.json();
}


function keepUpdated(load) {
  const run = () => load().catch((e) => console.error(e.message));
  run();
  setInterval(run, 5000);
}

const tbody = document.getElementById("req-tbody");
let history = [];
let selected = "all";

function render() {
  document.getElementById("count-all").textContent = history.length;
  document.getElementById("count-approved").textContent = history.filter((r) => r.status === "Approved").length;
  document.getElementById("count-rejected").textContent = history.filter((r) => r.status === "Rejected").length;

  const rows = history.filter((r) => selected === "all" || r.status.toLowerCase() === selected);
  tbody.innerHTML = rows.map((r) => {
    const status = r.status.toLowerCase();
    return `<tr><td><strong>${esc(r.equipment)} (${r.quantity}x)</strong></td><td>${esc(r.purpose)}</td>
      <td><span class="status-pill ${status}">${status}</span></td>
      <td>${formatDate(r.borrow_date)}</td><td>${esc(r.remarks || "-")}</td></tr>`;
  }).join("") || '<tr><td colspan="5" style="text-align:center;padding:24px">No requests found.</td></tr>';
}

document.querySelectorAll(".pill-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelector(".pill-btn.active").classList.remove("active");
    btn.classList.add("active");
    selected = btn.dataset.status;
    render();
  });
});

keepUpdated(async function () {
  history = await getData("/api/my-requests");
  render();
});
})();