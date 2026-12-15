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

function updateClock() {
  const now = new Date();
  document.getElementById("liveDay").textContent = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  document.getElementById("liveTime").textContent = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" });
}
updateClock();
setInterval(updateClock, 1000);

const fullName = savedUser.fullName || "User";
const firstName = fullName.split(" ")[0];
document.getElementById("welcomeText").textContent = "Welcome, " + firstName + "!";
document.getElementById("userName").textContent = fullName;
document.getElementById("userInitial").textContent = firstName[0].toUpperCase();

keepUpdated(async function () {
  const [items, mine] = await Promise.all([getData("/api/equipment"), getData("/api/my-requests")]);

  document.getElementById("statAvailable").textContent = items.reduce((sum, i) => sum + (i.is_available ? i.available_quantity : 0), 0);
  document.getElementById("statActive").textContent = mine.filter((r) => r.status === "Pending" || r.status === "Approved").length;
  document.getElementById("statOverdue").textContent = mine.filter((r) => r.status === "Approved" && r.days_late > 0).length;

  document.getElementById("equipmentGrid").innerHTML = items.slice(0, 3).map((i) =>
    `<div class="equipment-card" data-id="${i.equipment_id}" style="cursor:pointer"><div class="equipment-img"></div><h4>${esc(i.name)}</h4>
     <p class="equipment-qty">Available: ${i.available_quantity}</p>
     <span class="status ${i.is_available && i.available_quantity ? "available" : "unavailable"}">${!i.is_available ? "Unavailable" : i.available_quantity ? "Available" : "Out of stock"}</span></div>`
  ).join("");

  document.getElementById("recentRequests").innerHTML = mine.slice(0, 5).map((r) =>
    `<tr><td>${esc(r.equipment)} (${r.quantity}x)</td><td>${esc(r.purpose)}</td>
     <td><span class="status ${r.status}">${r.status}</span></td><td>${formatDate(r.borrow_date)}</td></tr>`
  ).join("") || '<tr><td colspan="4" style="text-align:center">No requests yet.</td></tr>';
});

// Clicking a card opens its borrow form on Browse Equipment
document.getElementById("equipmentGrid").addEventListener("click", function (event) {
  const card = event.target.closest(".equipment-card[data-id]");
  if (card) location.href = "equipment.html?item=" + card.dataset.id;
});
})();