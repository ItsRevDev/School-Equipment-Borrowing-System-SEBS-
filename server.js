// Express ginamit to connect the server sa sql.
const express = require("express");
const session = require("express-session");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const mysql = require("mysql2/promise");
const path = require("path");
const addRoutes = require("./routes");

// MYSQL SERVER
const db = mysql.createPool({
  host: "localhost",
  user: "root",
  password: "put your mysql password here",
  database: "school_equipment_borrowing_test",
  allowPublicKeyRetrieval: true
});

const app = express();

// logout
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

app.use(express.json()); 


app.use(session({
  secret: crypto.randomBytes(32).toString("hex"),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax" }
}));

function deny(req, res, status, message) {
  if (req.originalUrl.startsWith("/api/")) return res.status(status).json({ message });
  res.redirect("/login.html");
}

function requireLogin(req, res, next) {
  if (!req.session.user) return deny(req, res, 401, "Please log in.");
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== "Administrator") {
    return deny(req, res, 403, "Admins only.");
  }
  next();
}
app.use(express.static(path.join(__dirname, "Login")));                 // /login.html
app.use("/Login", express.static(path.join(__dirname, "Login")));       // /Login/login.html also works
app.use("/dashboards", requireLogin, express.static(path.join(__dirname, "Dashboards")));
app.use("/admin-dashboard", requireAdmin, express.static(path.join(__dirname, "Admin-Dashboard")));


app.get("/", function (req, res) {
  res.redirect("/login.html");
});

//login
app.post("/api/login", async function (req, res) {
  const email = (req.body.loginId || "").trim();
  const password = req.body.password || "";

  if (email === "" || password === "") {
    return res.status(400).json({ message: "Enter your institutional email and your password." });
  }

  try {

    const [rows] = await db.query("SELECT * FROM users WHERE email = ?", [email]);

    if (rows.length === 0) {
      return res.status(404).json({ message: "This account is not registered yet." });
    }

    const user = rows[0];

  
    const passwordIsCorrect = await bcrypt.compare(password, user.password);

    if (!passwordIsCorrect) {
      return res.status(401).json({ message: "Incorrect password. Please try again." });
    }

    req.session.user = { id: user.user_id, role: user.role };
    res.json({
      id: user.user_id,
      fullName: user.full_name,
      email: user.email,
      role: user.role
    });
  } catch (error) {
    console.error("Login error:", error.message);
    res.status(500).json({ message: "Something went wrong on the server." });
  }
});

app.post("/api/logout", function (req, res) {
  req.session.destroy(function () {
    res.json({ message: "Logged out." });
  });
});

//DEMO ACCOUNTS
async function addDemoAccounts() {
  const [rows] = await db.query("SELECT COUNT(*) AS total FROM users");

  if (rows[0].total > 0) {
    return; // accounts already exist
  }

  const demoAccounts = [
    ["Juan Dela Cruz", "2023-00123", "2023-00123@rtu.edu.ph", "student123", "Student"],
    ["Maria Santos", "T-0001", "maria.santos@rtu.edu.ph", "teacher123", "Teacher"],
    ["Admin User", "A-0001", "admin@rtu.edu.ph", "admin123", "Administrator"]
  ];

  for (const account of demoAccounts) {
    const hashedPassword = await bcrypt.hash(account[3], 10);

    await db.query(
      "INSERT INTO users (full_name, school_id, email, password, role) VALUES (?, ?, ?, ?, ?)",
      [account[0], account[1], account[2], hashedPassword, account[4]]
    );
  }

  console.log("Demo accounts added.");
}

// profile
app.get("/api/profile/:id", requireLogin, async function (req, res) {
  const me = req.session.user;
  if (me.role !== "Administrator" && Number(req.params.id) !== me.id) {
    return res.status(403).json({ message: "You can only view your own profile." });
  }

  try {
    const [rows] = await db.query(
      "SELECT user_id, full_name, school_id, email, role, borrowing_status, warning_count, created_at FROM users WHERE user_id = ?",
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "User not found." });
    }

    const u = rows[0];
    res.json({
      id: u.user_id,
      fullName: u.full_name,
      schoolId: u.school_id,
      email: u.email,
      role: u.role,
      borrowingStatus: u.borrowing_status,
      warningCount: u.warning_count,
      createdAt: u.created_at
    });
  } catch (error) {
    console.error("Profile error:", error.message);
    res.status(500).json({ message: "Something went wrong on the server." });
  }
});

addRoutes(app, db, requireLogin, requireAdmin);

// Start Server
addDemoAccounts()
  .then(function () {
    app.listen(3002, function () {
      console.log("Server running at http://localhost:3002");
    });
  })
  .catch(function (error) {
    console.error("Could not connect to MySQL:", error.message);
  });
