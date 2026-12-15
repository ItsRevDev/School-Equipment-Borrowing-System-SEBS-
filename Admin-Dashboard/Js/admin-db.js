// Admin pages: dashboard, requests, users, equipment (all from MySQL)
(function () {
  const page = document.body.dataset.page;
  const $ = (id) => document.getElementById(id);
  const me = JSON.parse(sessionStorage.getItem("user")) || {};
  let requests = [];
  let filter = "All";

  if ($("userName")) $("userName").textContent = me.fullName || "Admin";


  function clock() {
    const now = new Date();
    if ($("liveDay")) $("liveDay").textContent = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    if ($("liveTime")) $("liveTime").textContent = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" });
  }
  clock();
  setInterval(clock, 1000);

  function esc(text) {
    const div = document.createElement("div");
    div.textContent = text == null ? "" : text;
    return div.innerHTML;
  }
  const setText = (id, value) => { if ($(id)) $(id).textContent = value; };
  const fill = (id, html, cols) => {
    if ($(id)) $(id).innerHTML = html || `<tr><td colspan="${cols}" style="text-align:center">Nothing to show.</td></tr>`;
  };

  async function getData(url) {
    const response = await fetch(url);
    if (response.status === 401 || response.status === 403) location.href = "/login.html";
    if (!response.ok) throw new Error("Could not load " + url);
    return response.json();
  }
  async function send(url, body) {
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
    const result = await response.json();
    if (!response.ok) alert(result.message);
    await load();
    return response.ok;
  }

  const isOverdue = (r) => r.status === "Approved" && r.days_late > 0;
  const colors = { approve: "btn-success", reject: "btn-danger", return: "btn-primary" };
  const button = (r, action, label) => `<button type="button" class="btn btn-sm ${colors[action]}" data-id="${r.request_id}" data-action="${action}">${label}</button>`;
  const actions = (r) =>
    r.status === "Pending" ? button(r, "approve", "Approve") + " " + button(r, "reject", "Reject") :
    r.status === "Approved" ? button(r, "return", "Mark as Returned") : "-";
  const borrower = (r) => `${esc(r.full_name)}<br><small>${esc(r.school_id)} · ${esc(r.contact)}</small>`;
  const item = (r) => `${esc(r.equipment)} (${r.quantity}x)`;

  function showRequests() {
    const overdue = requests.filter(isOverdue);
    const pending = requests.filter((r) => r.status === "Pending");
    setText("statPending", pending.length);
    setText("statBorrowed", requests.filter((r) => r.status === "Approved").length);
    setText("statOverdue", overdue.length);
    setText("statReturned", requests.filter((r) => r.returned_this_month).length);

    fill("pendingBody", pending.slice(0, 5).map((r) =>
      `<tr><td>${borrower(r)}</td><td>${item(r)}</td><td>${esc(r.purpose)}</td><td>${r.borrow_date}</td><td>${actions(r)}</td></tr>`).join(""), 5);

  
    const cols = page === "requests" ? 6 : 5;
    fill("overdueBody", overdue.map((r) =>
      `<tr><td>${borrower(r)}</td><td>${item(r)}</td>${cols === 6 ? `<td>${r.borrow_date}</td>` : ""}
       <td>${r.due_date}</td><td>${r.days_late} day(s)</td><td>${actions(r)}</td></tr>`).join(""), cols);

    const search = $("searchBox") ? $("searchBox").value.toLowerCase() : "";
    const shown = requests.filter((r) =>
      (filter === "All" || (filter === "Overdue" ? isOverdue(r) : r.status === filter)) &&
      (r.full_name + " " + r.equipment).toLowerCase().includes(search));
    fill("requestsBody", shown.map((r) =>
      `<tr><td>${borrower(r)}</td><td>${esc(r.equipment)}</td><td>${r.quantity}</td><td>${esc(r.purpose)}</td>
       <td>${r.requested_date}</td><td>${r.due_date}</td><td><span class="status ${r.status}">${r.status}</span></td><td>${actions(r)}</td></tr>`).join(""), 8);
  }

  async function load() {
    if (page === "dashboard" || page === "requests") {
      requests = await getData("/api/admin/requests");
      showRequests();
    }
    if (page === "dashboard") {
      const items = await getData("/api/equipment");
      setText("statAvailable", items.reduce((sum, i) => sum + (i.is_available ? i.available_quantity : 0), 0));
      $("equipmentGrid").innerHTML = items.map((i) =>
        `<div class="equipment-card"><h4>${esc(i.name)}</h4><p>Available: ${i.available_quantity} of ${i.total_quantity}</p></div>`).join("");
    }
    if (page === "users") {
      const users = await getData("/api/admin/users");
      fill("usersBody", users.map((u) =>
        `<tr><td>${esc(u.full_name)}</td><td>${esc(u.school_id)}</td><td>${esc(u.email)}</td><td>${u.role}</td>
         <td>${u.total_requests}</td><td>${u.pending}</td><td>${u.borrowed}</td><td>${u.borrowing_status}</td></tr>`).join(""), 8);
    }
    if (page === "equipment") {
      const items = await getData("/api/equipment");
      fill("equipmentBody", items.map((i) =>
        `<tr><td>${esc(i.name)}</td><td>${esc(i.description)}</td><td>${i.total_quantity}</td><td>${i.available_quantity}</td>
         <td><span class="status ${i.is_available ? "Available" : "Unavailable"}">${i.is_available ? "Available" : "Unavailable"}</span></td>
         <td><div class="actions"><button type="button" class="btn btn-sm btn-light" data-stock="${i.equipment_id}" data-total="${i.total_quantity}">Change Stock</button>
             <button type="button" class="btn btn-sm ${i.is_available ? "btn-light" : "btn-success"}" data-toggle="${i.equipment_id}" data-available="${i.is_available}">${i.is_available ? "Set Unavailable" : "Set Available"}</button>
             <button type="button" class="btn btn-sm btn-danger" data-delete="${i.equipment_id}">Delete</button></div></td></tr>`).join(""), 6);
    }
  }

  document.addEventListener("click", function (event) {
    const b = event.target.closest("button");
    if (!b) return;
    if (b.dataset.action) {
      let remarks = "";
      if (b.dataset.action === "reject") {
        remarks = prompt("Reason for rejecting (optional):");
        if (remarks === null) return; 
      }
      send(`/api/admin/requests/${b.dataset.id}/${b.dataset.action}`, { remarks });
    }
    if (b.dataset.stock) {
      const total = prompt("New total quantity:", b.dataset.total);
      if (total !== null && total.trim() !== "") send("/api/admin/equipment/" + b.dataset.stock, { total: Number(total) });
    }
    if (b.dataset.toggle) {
      send(`/api/admin/equipment/${b.dataset.toggle}/availability`, { available: b.dataset.available !== "1" });
    }
    if (b.dataset.delete && confirm("Delete this equipment?")) {
      send(`/api/admin/equipment/${b.dataset.delete}/delete`);
    }
    if (b.dataset.filter) {
      document.querySelector(".chip.active").classList.remove("active");
      b.classList.add("active");
      filter = b.dataset.filter;
      showRequests();
    }
  });

  if ($("searchBox")) $("searchBox").addEventListener("input", showRequests);

  if ($("addForm")) $("addForm").addEventListener("submit", async function (event) {
    event.preventDefault();
    const ok = await send("/api/admin/equipment", { name: $("eqName").value, description: $("eqDesc").value, quantity: Number($("eqQty").value) });
    if (ok) this.reset();
  });

  const run = () => load().catch((e) => console.error(e.message));
  run();
  setInterval(run, 5000);
})();