// Equipment, borrow requests, and admin routes
module.exports = function (app, db, requireLogin, requireAdmin) {
  
  const safe = (handler) => async (req, res) => {
    try {
      await handler(req, res);
    } catch (error) {
      console.error(req.path, error.message);
      res.status(500).json({ message: "Something went wrong on the server." });
    }
  };

  const isCount = (n) => Number.isInteger(n) && n > 0;

  
  app.get("/api/equipment", requireLogin, safe(async (req, res) => {
    const [rows] = await db.query("SELECT * FROM equipment WHERE is_deleted = FALSE ORDER BY name");
    res.json(rows);
  }));

  app.post("/api/requests", requireLogin, safe(async (req, res) => {
    if (req.session.user.role === "Administrator") {
      return res.status(403).json({ message: "You are logged in as Admin in this browser. Log in again as a student or teacher." });
    }

    const equipmentId = Number(req.body.equipmentId);
    const quantity = Number(req.body.quantity);
    const contact = String(req.body.contact || "").trim();
    const purpose = String(req.body.purpose || "").trim();
    const borrowDate = String(req.body.borrowDate || "");
    const returnDate = String(req.body.returnDate || "");
    const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);

    if (!isCount(equipmentId) || !isCount(quantity) || !/^09\d{9}$/.test(contact) || !purpose ||
        !isDate(borrowDate) || !isDate(returnDate) || returnDate < borrowDate) {
      return res.status(400).json({ message: "Please complete the form correctly." });
    }

    const [users] = await db.query("SELECT borrowing_status FROM users WHERE user_id = ?", [req.session.user.id]);
    if (users[0].borrowing_status === "Suspended") {
      return res.status(403).json({ message: "Your borrowing is suspended." });
    }

    const [items] = await db.query("SELECT available_quantity FROM equipment WHERE equipment_id = ? AND is_available = TRUE AND is_deleted = FALSE", [equipmentId]);
    if (items.length === 0 || items[0].available_quantity < quantity) {
      return res.status(409).json({ message: "This item is unavailable or out of stock." });
    }

    await db.query(
      "INSERT INTO borrow_requests (user_id, equipment_id, quantity, contact, purpose, borrow_date, due_date) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [req.session.user.id, equipmentId, quantity, contact, purpose.slice(0, 255), borrowDate, returnDate]
    );
    res.json({ message: "Request sent." });
  }));


  const requestQuery = (where) => `
    SELECT r.request_id, u.full_name, u.school_id, e.name AS equipment, r.quantity, r.contact,
           r.purpose, r.status, r.remarks,
           DATE_FORMAT(r.created_at, '%Y-%m-%d') AS requested_date,
           DATE_FORMAT(r.borrow_date, '%Y-%m-%d') AS borrow_date,
           DATE_FORMAT(r.due_date, '%Y-%m-%d') AS due_date,
           GREATEST(DATEDIFF(CURDATE(), r.due_date), 0) AS days_late,
           (r.status = 'Returned' AND DATE_FORMAT(r.returned_at, '%Y-%m') = DATE_FORMAT(CURDATE(), '%Y-%m')) AS returned_this_month
    FROM borrow_requests r
    JOIN users u ON u.user_id = r.user_id
    JOIN equipment e ON e.equipment_id = r.equipment_id
    ${where}
    ORDER BY r.request_id DESC`;

  app.get("/api/my-requests", requireLogin, safe(async (req, res) => {
    const [rows] = await db.query(requestQuery("WHERE r.user_id = ?"), [req.session.user.id]);
    res.json(rows);
  }));

  //admin
  app.get("/api/admin/requests", requireAdmin, safe(async (req, res) => {
    const [rows] = await db.query(requestQuery(""));
    res.json(rows);
  }));

  app.get("/api/admin/users", requireAdmin, safe(async (req, res) => {
    const [rows] = await db.query(
      `SELECT u.user_id, u.full_name, u.school_id, u.email, u.role, u.borrowing_status,
              COUNT(r.request_id) AS total_requests,
              COUNT(CASE WHEN r.status = 'Pending' THEN 1 END) AS pending,
              COUNT(CASE WHEN r.status = 'Approved' THEN 1 END) AS borrowed
       FROM users u
       LEFT JOIN borrow_requests r ON r.user_id = u.user_id
       GROUP BY u.user_id
       ORDER BY u.full_name`
    );
    res.json(rows);
  }));

  app.post("/api/admin/equipment", requireAdmin, safe(async (req, res) => {
    const name = String(req.body.name || "").trim();
    const description = String(req.body.description || "").trim();
    const quantity = Number(req.body.quantity);
    if (!name || !isCount(quantity)) {
      return res.status(400).json({ message: "Enter a name and quantity." });
    }
    const [found] = await db.query("SELECT equipment_id, is_deleted FROM equipment WHERE name = ?", [name]);
    if (found.length && !found[0].is_deleted) {
      return res.status(409).json({ message: "That equipment already exists." });
    }
    if (found.length) {
      
      await db.query(
        "UPDATE equipment SET is_deleted = FALSE, is_available = TRUE, description = ?, total_quantity = ?, available_quantity = ? WHERE equipment_id = ?",
        [description, quantity, quantity, found[0].equipment_id]
      );
      return res.json({ message: "Equipment added." });
    }

    await db.query(
      "INSERT INTO equipment (name, description, total_quantity, available_quantity) VALUES (?, ?, ?, ?)",
      [name, description, quantity, quantity]
    );
    res.json({ message: "Equipment added." });
  }));

  app.post("/api/admin/equipment/:id/availability", requireAdmin, safe(async (req, res) => {
    await db.query("UPDATE equipment SET is_available = ? WHERE equipment_id = ?",
      [req.body.available === true, req.params.id]);
    res.json({ message: "Status updated." });
  }));

  app.post("/api/admin/equipment/:id/delete", requireAdmin, safe(async (req, res) => {
    const [open] = await db.query(
      "SELECT request_id FROM borrow_requests WHERE equipment_id = ? AND status IN ('Pending', 'Approved') LIMIT 1",
      [req.params.id]
    );
    if (open.length) {
      return res.status(409).json({ message: "Finish its pending or borrowed requests first." });
    }
    await db.query("UPDATE equipment SET is_deleted = TRUE WHERE equipment_id = ?", [req.params.id]);
    res.json({ message: "Equipment deleted." });
  }));

  app.post("/api/admin/equipment/:id", requireAdmin, safe(async (req, res) => {
    const total = Number(req.body.total);
    if (!Number.isInteger(total) || total < 0) {
      return res.status(400).json({ message: "Enter a whole number, 0 or higher." });
    }
  
    const [result] = await db.query(
      `UPDATE equipment SET available_quantity = available_quantity + (? - total_quantity), total_quantity = ?
       WHERE equipment_id = ? AND available_quantity + (? - total_quantity) >= 0`,
      [total, total, req.params.id, total]
    );
    if (!result.affectedRows) {
      return res.status(409).json({ message: "Total can't be lower than the number currently borrowed." });
    }
    res.json({ message: "Stock updated." });
  }));

  app.post("/api/admin/requests/:id/:action", requireAdmin, safe(async (req, res) => {
    const actions = {
      approve: { from: "Pending", to: "Approved", stock: -1 },
      reject: { from: "Pending", to: "Rejected", stock: 0 },
      return: { from: "Approved", to: "Returned", stock: 1 }
    };
    const action = actions[req.params.action];
    if (!action) return res.status(400).json({ message: "Unknown action." });

    // A transaction keeps the request and the stock count in sync
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [rows] = await conn.query("SELECT * FROM borrow_requests WHERE request_id = ? FOR UPDATE", [req.params.id]);
      const request = rows[0];
      if (!request || request.status !== action.from) {
        await conn.rollback();
        return res.status(409).json({ message: "This request was already handled or does not exist." });
      }

      const change = action.stock * request.quantity;
      const [updated] = await conn.query(
        "UPDATE equipment SET available_quantity = available_quantity + ? WHERE equipment_id = ? AND available_quantity + ? >= 0",
        [change, request.equipment_id, change]
      );
      if (updated.affectedRows === 0) {
        await conn.rollback();
        return res.status(409).json({ message: "Not enough stock." });
      }

      await conn.query(
        "UPDATE borrow_requests SET status = ?, returned_at = IF(? = 'Returned', NOW(), NULL) WHERE request_id = ?",
        [action.to, action.to, request.request_id]
      );
      await conn.query("UPDATE borrow_requests SET remarks = ? WHERE request_id = ?",
        [String((req.body && req.body.remarks) || "").slice(0, 255), request.request_id]);
      await conn.commit();
      res.json({ message: "Request " + action.to.toLowerCase() + "." });
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }));
};