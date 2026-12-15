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

const list = document.querySelector(".equipment-list");
const formModal = document.getElementById("formModal");
const borrowForm = document.getElementById("borrowForm");
const formMessage = document.getElementById("formMessage");
const field = (id) => document.getElementById(id);

let items = [];
let currentItem = null;
let schoolId = "";

const profileLoaded = getData("/api/profile/" + savedUser.id).then((u) => (schoolId = u.schoolId)).catch(() => {});

function toDateInput(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function badge(i) {
  const ok = i.is_available && i.available_quantity > 0;
  const text = !i.is_available ? "Unavailable" : ok ? "Available" : "Out of stock";
  const colors = ok ? "background:#dcfce7;color:#15803d" : "background:#fee2e2;color:#b91c1c";
  return `<span style="display:inline-block;margin-top:8px;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:700;${colors}">${text}</span>`;
}

async function loadEquipment() {
  items = await getData("/api/equipment");
  list.innerHTML = items.map((i) =>
    `<div class="equipment-card" data-id="${i.equipment_id}"><div class="equipment-img"></div>
     <h3>${esc(i.name)}</h3><p>Available: ${i.available_quantity}</p>${badge(i)}</div>`
  ).join("");
}
keepUpdated(loadEquipment);

list.addEventListener("click", function (event) {
  const card = event.target.closest(".equipment-card");
  if (!card) return;
  currentItem = items.find((i) => i.equipment_id === Number(card.dataset.id));
  if (!currentItem) return alert("Equipment did not load from the server. Check that the new server.js and routes.js are running and database-update.sql was run.");
  if (!currentItem.is_available) return alert("This item is currently unavailable.");
  if (!currentItem.available_quantity) return alert("This item is out of stock.");

  borrowForm.reset();
  field("pickedName").textContent = currentItem.name;
  field("pickedInfo").textContent = currentItem.available_quantity + " available  ·  Condition: " + currentItem.item_condition;
  field("pickedDesc").textContent = currentItem.description;
  field("borrowerName").value = savedUser.fullName || "";
  field("schoolId").value = schoolId;
  field("userType").value = savedUser.role || "";

  const today = toDateInput(new Date());
  field("quantity").max = currentItem.available_quantity;
  field("borrowDate").value = today;
  field("borrowDate").min = today;
  field("returnDate").min = today;
  formMessage.className = "form-message";
  formModal.classList.add("show");
});

field("borrowDate").addEventListener("change", function () {
  field("returnDate").min = this.value;
});

function closeForm() {
  formModal.classList.remove("show");
}
field("closeBtn").addEventListener("click", closeForm);
field("cancelBtn").addEventListener("click", closeForm);
formModal.addEventListener("click", (e) => { if (e.target === formModal) closeForm(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeForm(); });

borrowForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const response = await fetch("/api/requests", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      equipmentId: currentItem.equipment_id,
      quantity: Number(field("quantity").value),
      contact: field("contact").value.trim(),
      borrowDate: field("borrowDate").value,
      returnDate: field("returnDate").value,
      purpose: field("purpose").value.trim()
    })
  });
  const result = await response.json();

  if (!response.ok) {
    formMessage.textContent = result.message;
    formMessage.className = "form-message error";
    return;
  }
  alert("Request sent!");
  closeForm();
});

// Map equipment names from MySQL to your files in Dashboards/Images/
const imageMap = {
  "Projector": "Images/1.png",
  "Extension Cord": "Images/2.png",
  "Speaker": "Images/3.png",
  "Digital Camera": "Images/4.png",
  "Microphone": "Images/5.png",
  "HDMI Cable": "Images/6.png"
};

async function loadEquipment() {
  items = await getData("/api/equipment");
  list.innerHTML = items.map((i) => {
    const imgSrc = imageMap[i.name];
    return `<div class="equipment-card" data-id="${i.equipment_id}">
      <div class="equipment-img">
        ${imgSrc ? `<img src="${imgSrc}" alt="${esc(i.name)}">` : ""}
      </div>
      <h3>${esc(i.name)}</h3>
      <p>Available: ${i.available_quantity}</p>
      ${badge(i)}
    </div>`;
  }).join("");
}

// Opened from a Dashboard card: show that item's form right away
const wanted = new URLSearchParams(location.search).get("item");
if (wanted) {
  Promise.all([loadEquipment(), profileLoaded]).then(function () {
    const card = list.querySelector('[data-id="' + Number(wanted) + '"]');
    if (card) card.click();
    history.replaceState(null, "", "equipment.html"); // so a refresh does not reopen it
  });
}
})();