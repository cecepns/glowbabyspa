require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 5001;
const JWT_SECRET = process.env.JWT_SECRET || "glowbabyspa_secret";

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, process.env.UPLOAD_DIR || "uploads-glowbabyspa")));

// ─── Database Pool ───────────────────────────────────────────
const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "glowbabyspa",
  waitForConnections: true,
  connectionLimit: 10,
});

// ─── Helpers ─────────────────────────────────────────────────
const ok = (res, data, pagination = null) => {
  const body = { success: true, data };
  if (pagination) body.pagination = pagination;
  res.json(body);
};

const fail = (res, message, status = 400) => {
  res.status(status).json({ success: false, message });
};

const paginate = (query) => {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 10));
  const offset = (page - 1) * limit;
  const search = (query.search || "").trim();
  const sort = query.sort || "id";
  const order = query.order?.toUpperCase() === "ASC" ? "ASC" : "DESC";
  return { page, limit, offset, search, sort, order };
};

const buildPagination = (total, page, limit) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit) || 1,
});

const sanitize = (str) => (str ? String(str).replace(/[<>'"]/g, "") : "");

const generateInvoice = () => {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.floor(Math.random() * 10000).toString().padStart(4, "0");
  return `GBS-${date}-${rand}`;
};

// ─── Auth Middleware ─────────────────────────────────────────
const authMiddleware = async (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return fail(res, "Token tidak ditemukan", 401);
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const [users] = await pool.query("SELECT id, name, email, role FROM users WHERE id = ? AND is_active = 1", [decoded.id]);
    if (!users.length) return fail(res, "User tidak valid", 401);
    req.user = users[0];
    next();
  } catch {
    return fail(res, "Token tidak valid", 401);
  }
};

// ─── AUTH ────────────────────────────────────────────────────
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return fail(res, "Email dan password wajib diisi");
    const [users] = await pool.query("SELECT * FROM users WHERE email = ? AND is_active = 1", [email]);
    if (!users.length) return fail(res, "Email atau password salah", 401);
    const user = users[0];
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return fail(res, "Email atau password salah", 401);
    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: "7d" });
    ok(res, { token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.get("/api/auth/profile", authMiddleware, async (req, res) => {
  ok(res, req.user);
});

// ─── DASHBOARD ───────────────────────────────────────────────
app.get("/api/dashboard", authMiddleware, async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const [[salesToday]] = await pool.query(
      "SELECT COALESCE(SUM(total), 0) as total, COUNT(*) as count FROM transactions WHERE DATE(created_at) = ?",
      [today]
    );
    const [[bookingsToday]] = await pool.query(
      "SELECT COUNT(*) as count FROM bookings WHERE booking_date = ? AND status != 'batal'",
      [today]
    );
    const [[customers]] = await pool.query("SELECT COUNT(*) as count FROM customers");
    const [[lowStock]] = await pool.query(
      "SELECT COUNT(*) as count FROM services WHERE type = 'produk' AND stock <= min_stock AND is_active = 1"
    );
    const [recentTransactions] = await pool.query(
      `SELECT t.*, c.name as customer_name FROM transactions t
       LEFT JOIN customers c ON t.customer_id = c.id
       ORDER BY t.created_at DESC LIMIT 5`
    );
    const [upcomingBookings] = await pool.query(
      `SELECT b.*, c.name as customer_name, c.phone as customer_phone, s.name as service_name
       FROM bookings b
       JOIN customers c ON b.customer_id = c.id
       JOIN services s ON b.service_id = s.id
       WHERE b.booking_date >= ? AND b.status IN ('booked','checkin')
       ORDER BY b.booking_date, b.booking_time LIMIT 5`,
      [today]
    );
    const [expiringMemberships] = await pool.query(
      `SELECT cm.*, c.name as customer_name, c.phone as customer_phone, mp.name as package_name
       FROM customer_memberships cm
       JOIN customers c ON cm.customer_id = c.id
       JOIN membership_packages mp ON cm.package_id = mp.id
       WHERE cm.status = 'active' AND cm.end_date BETWEEN ? AND DATE_ADD(?, INTERVAL 7 DAY)`,
      [today, today]
    );
    ok(res, { salesToday, bookingsToday, customers, lowStock, recentTransactions, upcomingBookings, expiringMemberships });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

// ─── CUSTOMERS ───────────────────────────────────────────────
app.get("/api/customers", authMiddleware, async (req, res) => {
  try {
    const { page, limit, offset, search, sort, order } = paginate(req.query);
    let where = "WHERE 1=1";
    const params = [];
    if (search) {
      where += " AND (name LIKE ? OR phone LIKE ? OR email LIKE ? OR baby_name LIKE ?)";
      const s = `%${search}%`;
      params.push(s, s, s, s);
    }
    const allowedSort = ["id", "name", "phone", "created_at"];
    const sortCol = allowedSort.includes(sort) ? sort : "id";
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM customers ${where}`, params);
    const [rows] = await pool.query(
      `SELECT * FROM customers ${where} ORDER BY ${sortCol} ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    ok(res, rows, buildPagination(total, page, limit));
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.get("/api/customers/:id", authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM customers WHERE id = ?", [req.params.id]);
    if (!rows.length) return fail(res, "Customer tidak ditemukan", 404);
    const [memberships] = await pool.query(
      `SELECT cm.*, mp.name as package_name FROM customer_memberships cm
       JOIN membership_packages mp ON cm.package_id = mp.id
       WHERE cm.customer_id = ? ORDER BY cm.created_at DESC`,
      [req.params.id]
    );
    ok(res, { ...rows[0], memberships });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.post("/api/customers", authMiddleware, async (req, res) => {
  try {
    const { name, phone, email, address, baby_name, baby_birth_date, notes } = req.body;
    if (!name || !phone) return fail(res, "Nama dan telepon wajib diisi");
    const [result] = await pool.query(
      "INSERT INTO customers (name, phone, email, address, baby_name, baby_birth_date, notes) VALUES (?,?,?,?,?,?,?)",
      [sanitize(name), sanitize(phone), sanitize(email), sanitize(address), sanitize(baby_name), baby_birth_date || null, sanitize(notes)]
    );
    const [rows] = await pool.query("SELECT * FROM customers WHERE id = ?", [result.insertId]);
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.put("/api/customers/:id", authMiddleware, async (req, res) => {
  try {
    const { name, phone, email, address, baby_name, baby_birth_date, notes } = req.body;
    if (!name || !phone) return fail(res, "Nama dan telepon wajib diisi");
    await pool.query(
      "UPDATE customers SET name=?, phone=?, email=?, address=?, baby_name=?, baby_birth_date=?, notes=? WHERE id=?",
      [sanitize(name), sanitize(phone), sanitize(email), sanitize(address), sanitize(baby_name), baby_birth_date || null, sanitize(notes), req.params.id]
    );
    const [rows] = await pool.query("SELECT * FROM customers WHERE id = ?", [req.params.id]);
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.delete("/api/customers/:id", authMiddleware, async (req, res) => {
  try {
    await pool.query("DELETE FROM customers WHERE id = ?", [req.params.id]);
    ok(res, { message: "Customer berhasil dihapus" });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

// ─── SERVICES ────────────────────────────────────────────────
app.get("/api/services", authMiddleware, async (req, res) => {
  try {
    const { page, limit, offset, search, sort, order } = paginate(req.query);
    const { type, is_active } = req.query;
    let where = "WHERE 1=1";
    const params = [];
    if (search) {
      where += " AND name LIKE ?";
      params.push(`%${search}%`);
    }
    if (type) { where += " AND type = ?"; params.push(type); }
    if (is_active !== undefined) { where += " AND is_active = ?"; params.push(is_active === "true" || is_active === "1" ? 1 : 0); }
    const allowedSort = ["id", "name", "price", "stock", "type"];
    const sortCol = allowedSort.includes(sort) ? sort : "id";
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM services ${where}`, params);
    const [rows] = await pool.query(
      `SELECT * FROM services ${where} ORDER BY ${sortCol} ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    ok(res, rows, buildPagination(total, page, limit));
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.get("/api/services/:id", authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM services WHERE id = ?", [req.params.id]);
    if (!rows.length) return fail(res, "Service tidak ditemukan", 404);
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.post("/api/services", authMiddleware, async (req, res) => {
  try {
    const { name, type, price, stock, min_stock, duration_minutes, description, is_active } = req.body;
    if (!name || !type) return fail(res, "Nama dan tipe wajib diisi");
    const [result] = await pool.query(
      "INSERT INTO services (name, type, price, stock, min_stock, duration_minutes, description, is_active) VALUES (?,?,?,?,?,?,?,?)",
      [sanitize(name), type, price || 0, stock || 0, min_stock || 5, duration_minutes || 60, sanitize(description), is_active !== false ? 1 : 0]
    );
    const [rows] = await pool.query("SELECT * FROM services WHERE id = ?", [result.insertId]);
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.put("/api/services/:id", authMiddleware, async (req, res) => {
  try {
    const { name, type, price, stock, min_stock, duration_minutes, description, is_active } = req.body;
    await pool.query(
      "UPDATE services SET name=?, type=?, price=?, stock=?, min_stock=?, duration_minutes=?, description=?, is_active=? WHERE id=?",
      [sanitize(name), type, price, stock, min_stock, duration_minutes, sanitize(description), is_active ? 1 : 0, req.params.id]
    );
    const [rows] = await pool.query("SELECT * FROM services WHERE id = ?", [req.params.id]);
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.delete("/api/services/:id", authMiddleware, async (req, res) => {
  try {
    await pool.query("DELETE FROM services WHERE id = ?", [req.params.id]);
    ok(res, { message: "Service berhasil dihapus" });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

// ─── THERAPISTS ──────────────────────────────────────────────
app.get("/api/therapists", authMiddleware, async (req, res) => {
  try {
    const { page, limit, offset, search, sort, order } = paginate(req.query);
    let where = "WHERE 1=1";
    const params = [];
    if (search) { where += " AND name LIKE ?"; params.push(`%${search}%`); }
    if (req.query.is_active !== undefined) { where += " AND is_active = ?"; params.push(req.query.is_active === "true" ? 1 : 0); }
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM therapists ${where}`, params);
    const [rows] = await pool.query(`SELECT * FROM therapists ${where} ORDER BY ${sort === "name" ? "name" : "id"} ${order} LIMIT ? OFFSET ?`, [...params, limit, offset]);
    ok(res, rows, buildPagination(total, page, limit));
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.post("/api/therapists", authMiddleware, async (req, res) => {
  try {
    const { name, phone, specialty, is_active } = req.body;
    if (!name) return fail(res, "Nama wajib diisi");
    const [result] = await pool.query("INSERT INTO therapists (name, phone, specialty, is_active) VALUES (?,?,?,?)", [sanitize(name), sanitize(phone), sanitize(specialty), is_active !== false ? 1 : 0]);
    const [rows] = await pool.query("SELECT * FROM therapists WHERE id = ?", [result.insertId]);
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.put("/api/therapists/:id", authMiddleware, async (req, res) => {
  try {
    const { name, phone, specialty, is_active } = req.body;
    await pool.query("UPDATE therapists SET name=?, phone=?, specialty=?, is_active=? WHERE id=?", [sanitize(name), sanitize(phone), sanitize(specialty), is_active ? 1 : 0, req.params.id]);
    const [rows] = await pool.query("SELECT * FROM therapists WHERE id = ?", [req.params.id]);
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.delete("/api/therapists/:id", authMiddleware, async (req, res) => {
  try {
    await pool.query("DELETE FROM therapists WHERE id = ?", [req.params.id]);
    ok(res, { message: "Terapis berhasil dihapus" });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

// ─── THERAPIST ATTENDANCE ────────────────────────────────────
app.get("/api/therapist-attendance", authMiddleware, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = paginate(req.query);
    const { therapist_id, date_from, date_to, status } = req.query;
    let where = "WHERE 1=1";
    const params = [];
    if (therapist_id) { where += " AND ta.therapist_id = ?"; params.push(therapist_id); }
    if (date_from) { where += " AND ta.attendance_date >= ?"; params.push(date_from); }
    if (date_to) { where += " AND ta.attendance_date <= ?"; params.push(date_to); }
    if (status) { where += " AND ta.status = ?"; params.push(status); }
    if (search) { where += " AND t.name LIKE ?"; params.push(`%${search}%`); }
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM therapist_attendance ta JOIN therapists t ON ta.therapist_id = t.id ${where}`, params);
    const [rows] = await pool.query(
      `SELECT ta.*, t.name as therapist_name FROM therapist_attendance ta
       JOIN therapists t ON ta.therapist_id = t.id ${where}
       ORDER BY ta.attendance_date ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    ok(res, rows, buildPagination(total, page, limit));
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.post("/api/therapist-attendance", authMiddleware, async (req, res) => {
  try {
    const { therapist_id, attendance_date, check_in, check_out, status, notes } = req.body;
    if (!therapist_id || !attendance_date) return fail(res, "Terapis dan tanggal wajib diisi");
    const [result] = await pool.query(
      "INSERT INTO therapist_attendance (therapist_id, attendance_date, check_in, check_out, status, notes) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE check_in=VALUES(check_in), check_out=VALUES(check_out), status=VALUES(status), notes=VALUES(notes)",
      [therapist_id, attendance_date, check_in || null, check_out || null, status || "hadir", sanitize(notes)]
    );
    const id = result.insertId || (await pool.query("SELECT id FROM therapist_attendance WHERE therapist_id=? AND attendance_date=?", [therapist_id, attendance_date]))[0][0]?.id;
    const [rows] = await pool.query("SELECT ta.*, t.name as therapist_name FROM therapist_attendance ta JOIN therapists t ON ta.therapist_id=t.id WHERE ta.id=?", [id]);
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.put("/api/therapist-attendance/:id", authMiddleware, async (req, res) => {
  try {
    const { check_in, check_out, status, notes } = req.body;
    await pool.query("UPDATE therapist_attendance SET check_in=?, check_out=?, status=?, notes=? WHERE id=?", [check_in, check_out, status, sanitize(notes), req.params.id]);
    const [rows] = await pool.query("SELECT ta.*, t.name as therapist_name FROM therapist_attendance ta JOIN therapists t ON ta.therapist_id=t.id WHERE ta.id=?", [req.params.id]);
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.delete("/api/therapist-attendance/:id", authMiddleware, async (req, res) => {
  try {
    await pool.query("DELETE FROM therapist_attendance WHERE id = ?", [req.params.id]);
    ok(res, { message: "Absensi berhasil dihapus" });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

// ─── BOOKINGS ────────────────────────────────────────────────
app.get("/api/bookings", authMiddleware, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = paginate(req.query);
    const { status, date_from, date_to, booking_date } = req.query;
    let where = "WHERE 1=1";
    const params = [];
    if (status) { where += " AND b.status = ?"; params.push(status); }
    if (booking_date) { where += " AND b.booking_date = ?"; params.push(booking_date); }
    if (date_from) { where += " AND b.booking_date >= ?"; params.push(date_from); }
    if (date_to) { where += " AND b.booking_date <= ?"; params.push(date_to); }
    if (search) { where += " AND (c.name LIKE ? OR c.phone LIKE ? OR s.name LIKE ?)"; const s = `%${search}%`; params.push(s, s, s); }
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM bookings b JOIN customers c ON b.customer_id=c.id JOIN services s ON b.service_id=s.id ${where}`, params);
    const [rows] = await pool.query(
      `SELECT b.*, c.name as customer_name, c.phone as customer_phone, s.name as service_name, t.name as therapist_name
       FROM bookings b JOIN customers c ON b.customer_id=c.id JOIN services s ON b.service_id=s.id
       LEFT JOIN therapists t ON b.therapist_id=t.id ${where}
       ORDER BY b.booking_date ${order}, b.booking_time ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    ok(res, rows, buildPagination(total, page, limit));
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.post("/api/bookings", authMiddleware, async (req, res) => {
  try {
    const { customer_id, service_id, therapist_id, booking_date, booking_time, status, notes } = req.body;
    if (!customer_id || !service_id || !booking_date || !booking_time) return fail(res, "Data booking tidak lengkap");
    const [result] = await pool.query(
      "INSERT INTO bookings (customer_id, service_id, therapist_id, booking_date, booking_time, status, notes) VALUES (?,?,?,?,?,?,?)",
      [customer_id, service_id, therapist_id || null, booking_date, booking_time, status || "booked", sanitize(notes)]
    );
    const [rows] = await pool.query(
      `SELECT b.*, c.name as customer_name, c.phone as customer_phone, s.name as service_name, t.name as therapist_name
       FROM bookings b JOIN customers c ON b.customer_id=c.id JOIN services s ON b.service_id=s.id LEFT JOIN therapists t ON b.therapist_id=t.id WHERE b.id=?`,
      [result.insertId]
    );
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.put("/api/bookings/:id", authMiddleware, async (req, res) => {
  try {
    const { customer_id, service_id, therapist_id, booking_date, booking_time, status, notes } = req.body;
    await pool.query(
      "UPDATE bookings SET customer_id=?, service_id=?, therapist_id=?, booking_date=?, booking_time=?, status=?, notes=? WHERE id=?",
      [customer_id, service_id, therapist_id || null, booking_date, booking_time, status, sanitize(notes), req.params.id]
    );
    const [rows] = await pool.query(
      `SELECT b.*, c.name as customer_name, c.phone as customer_phone, s.name as service_name, t.name as therapist_name
       FROM bookings b JOIN customers c ON b.customer_id=c.id JOIN services s ON b.service_id=s.id LEFT JOIN therapists t ON b.therapist_id=t.id WHERE b.id=?`,
      [req.params.id]
    );
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.patch("/api/bookings/:id/status", authMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    const valid = ["booked", "checkin", "selesai", "batal"];
    if (!valid.includes(status)) return fail(res, "Status tidak valid");
    await pool.query("UPDATE bookings SET status=? WHERE id=?", [status, req.params.id]);
    const [rows] = await pool.query(
      `SELECT b.*, c.name as customer_name, c.phone as customer_phone, s.name as service_name, t.name as therapist_name
       FROM bookings b JOIN customers c ON b.customer_id=c.id JOIN services s ON b.service_id=s.id LEFT JOIN therapists t ON b.therapist_id=t.id WHERE b.id=?`,
      [req.params.id]
    );
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.delete("/api/bookings/:id", authMiddleware, async (req, res) => {
  try {
    await pool.query("DELETE FROM bookings WHERE id = ?", [req.params.id]);
    ok(res, { message: "Booking berhasil dihapus" });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

// ─── DISCOUNTS ───────────────────────────────────────────────
app.get("/api/discounts", authMiddleware, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = paginate(req.query);
    let where = "WHERE 1=1";
    const params = [];
    if (search) { where += " AND name LIKE ?"; params.push(`%${search}%`); }
    if (req.query.is_active !== undefined) { where += " AND is_active = ?"; params.push(req.query.is_active === "true" ? 1 : 0); }
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM discounts ${where}`, params);
    const [rows] = await pool.query(`SELECT * FROM discounts ${where} ORDER BY id ${order} LIMIT ? OFFSET ?`, [...params, limit, offset]);
    ok(res, rows, buildPagination(total, page, limit));
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.post("/api/discounts", authMiddleware, async (req, res) => {
  try {
    const { name, type, value, min_purchase, max_discount, start_date, end_date, is_active } = req.body;
    if (!name || !type || value === undefined) return fail(res, "Data diskon tidak lengkap");
    const [result] = await pool.query(
      "INSERT INTO discounts (name, type, value, min_purchase, max_discount, start_date, end_date, is_active) VALUES (?,?,?,?,?,?,?,?)",
      [sanitize(name), type, value, min_purchase || 0, max_discount || null, start_date || null, end_date || null, is_active !== false ? 1 : 0]
    );
    const [rows] = await pool.query("SELECT * FROM discounts WHERE id = ?", [result.insertId]);
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.put("/api/discounts/:id", authMiddleware, async (req, res) => {
  try {
    const { name, type, value, min_purchase, max_discount, start_date, end_date, is_active } = req.body;
    await pool.query(
      "UPDATE discounts SET name=?, type=?, value=?, min_purchase=?, max_discount=?, start_date=?, end_date=?, is_active=? WHERE id=?",
      [sanitize(name), type, value, min_purchase, max_discount, start_date, end_date, is_active ? 1 : 0, req.params.id]
    );
    const [rows] = await pool.query("SELECT * FROM discounts WHERE id = ?", [req.params.id]);
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.delete("/api/discounts/:id", authMiddleware, async (req, res) => {
  try {
    await pool.query("DELETE FROM discounts WHERE id = ?", [req.params.id]);
    ok(res, { message: "Diskon berhasil dihapus" });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

// ─── MEMBERSHIP PACKAGES ─────────────────────────────────────
app.get("/api/membership-packages", authMiddleware, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = paginate(req.query);
    let where = "WHERE 1=1";
    const params = [];
    if (search) { where += " AND name LIKE ?"; params.push(`%${search}%`); }
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM membership_packages ${where}`, params);
    const [rows] = await pool.query(`SELECT * FROM membership_packages ${where} ORDER BY id ${order} LIMIT ? OFFSET ?`, [...params, limit, offset]);
    for (const pkg of rows) {
      const [items] = await pool.query(
        `SELECT mpi.*, s.name as service_name, s.type as service_type, s.price as service_price
         FROM membership_package_items mpi JOIN services s ON mpi.service_id=s.id WHERE mpi.package_id=?`,
        [pkg.id]
      );
      pkg.items = items;
    }
    ok(res, rows, buildPagination(total, page, limit));
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.get("/api/membership-packages/:id", authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM membership_packages WHERE id = ?", [req.params.id]);
    if (!rows.length) return fail(res, "Paket tidak ditemukan", 404);
    const [items] = await pool.query(
      `SELECT mpi.*, s.name as service_name, s.type as service_type, s.price as service_price
       FROM membership_package_items mpi JOIN services s ON mpi.service_id=s.id WHERE mpi.package_id=?`,
      [req.params.id]
    );
    ok(res, { ...rows[0], items });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.post("/api/membership-packages", authMiddleware, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { name, price, duration_days, description, is_active, items } = req.body;
    if (!name) return fail(res, "Nama paket wajib diisi");
    const [result] = await conn.query(
      "INSERT INTO membership_packages (name, price, duration_days, description, is_active) VALUES (?,?,?,?,?)",
      [sanitize(name), price || 0, duration_days || 30, sanitize(description), is_active !== false ? 1 : 0]
    );
    if (items?.length) {
      for (const item of items) {
        await conn.query("INSERT INTO membership_package_items (package_id, service_id, quantity) VALUES (?,?,?)", [result.insertId, item.service_id, item.quantity || 1]);
      }
    }
    await conn.commit();
    const [rows] = await pool.query("SELECT * FROM membership_packages WHERE id = ?", [result.insertId]);
    ok(res, rows[0]);
  } catch (err) {
    await conn.rollback();
    fail(res, err.message, 500);
  } finally {
    conn.release();
  }
});

app.put("/api/membership-packages/:id", authMiddleware, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { name, price, duration_days, description, is_active, items } = req.body;
    await conn.query(
      "UPDATE membership_packages SET name=?, price=?, duration_days=?, description=?, is_active=? WHERE id=?",
      [sanitize(name), price, duration_days, sanitize(description), is_active ? 1 : 0, req.params.id]
    );
    if (items) {
      await conn.query("DELETE FROM membership_package_items WHERE package_id = ?", [req.params.id]);
      for (const item of items) {
        await conn.query("INSERT INTO membership_package_items (package_id, service_id, quantity) VALUES (?,?,?)", [req.params.id, item.service_id, item.quantity || 1]);
      }
    }
    await conn.commit();
    const [rows] = await pool.query("SELECT * FROM membership_packages WHERE id = ?", [req.params.id]);
    ok(res, rows[0]);
  } catch (err) {
    await conn.rollback();
    fail(res, err.message, 500);
  } finally {
    conn.release();
  }
});

app.delete("/api/membership-packages/:id", authMiddleware, async (req, res) => {
  try {
    await pool.query("DELETE FROM membership_packages WHERE id = ?", [req.params.id]);
    ok(res, { message: "Paket membership berhasil dihapus" });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

// ─── CUSTOMER MEMBERSHIPS ────────────────────────────────────
app.get("/api/customer-memberships", authMiddleware, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = paginate(req.query);
    const { status, customer_id, expiring } = req.query;
    let where = "WHERE 1=1";
    const params = [];
    if (status) { where += " AND cm.status = ?"; params.push(status); }
    if (customer_id) { where += " AND cm.customer_id = ?"; params.push(customer_id); }
    if (expiring === "true") {
      where += " AND cm.status = 'active' AND cm.end_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)";
    }
    if (search) { where += " AND (c.name LIKE ? OR c.phone LIKE ? OR mp.name LIKE ?)"; const s = `%${search}%`; params.push(s, s, s); }
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM customer_memberships cm JOIN customers c ON cm.customer_id=c.id JOIN membership_packages mp ON cm.package_id=mp.id ${where}`,
      params
    );
    const [rows] = await pool.query(
      `SELECT cm.*, c.name as customer_name, c.phone as customer_phone, mp.name as package_name, mp.duration_days
       FROM customer_memberships cm JOIN customers c ON cm.customer_id=c.id JOIN membership_packages mp ON cm.package_id=mp.id
       ${where} ORDER BY cm.end_date ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    ok(res, rows, buildPagination(total, page, limit));
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.post("/api/customer-memberships", authMiddleware, async (req, res) => {
  try {
    const { customer_id, package_id, start_date } = req.body;
    if (!customer_id || !package_id || !start_date) return fail(res, "Data membership tidak lengkap");
    const [pkgs] = await pool.query("SELECT duration_days FROM membership_packages WHERE id = ?", [package_id]);
    if (!pkgs.length) return fail(res, "Paket tidak ditemukan");
    const start = new Date(start_date);
    const end = new Date(start);
    end.setDate(end.getDate() + pkgs[0].duration_days);
    const end_date = end.toISOString().slice(0, 10);
    const [result] = await pool.query(
      "INSERT INTO customer_memberships (customer_id, package_id, start_date, end_date, status) VALUES (?,?,?,?,?)",
      [customer_id, package_id, start_date, end_date, "active"]
    );
    const [rows] = await pool.query(
      `SELECT cm.*, c.name as customer_name, mp.name as package_name FROM customer_memberships cm
       JOIN customers c ON cm.customer_id=c.id JOIN membership_packages mp ON cm.package_id=mp.id WHERE cm.id=?`,
      [result.insertId]
    );
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.put("/api/customer-memberships/:id", authMiddleware, async (req, res) => {
  try {
    const { status, end_date } = req.body;
    await pool.query("UPDATE customer_memberships SET status=?, end_date=COALESCE(?, end_date) WHERE id=?", [status, end_date, req.params.id]);
    const [rows] = await pool.query(
      `SELECT cm.*, c.name as customer_name, mp.name as package_name FROM customer_memberships cm
       JOIN customers c ON cm.customer_id=c.id JOIN membership_packages mp ON cm.package_id=mp.id WHERE cm.id=?`,
      [req.params.id]
    );
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

// Get membership benefits with usage for POS
app.get("/api/customer-memberships/:id/benefits", authMiddleware, async (req, res) => {
  try {
    const [memberships] = await pool.query(
      `SELECT cm.*, mp.name as package_name FROM customer_memberships cm
       JOIN membership_packages mp ON cm.package_id=mp.id WHERE cm.id=?`,
      [req.params.id]
    );
    if (!memberships.length) return fail(res, "Membership tidak ditemukan", 404);
    const cm = memberships[0];
    const [items] = await pool.query(
      `SELECT mpi.*, s.name as service_name, s.type as service_type, s.price as service_price,
        COALESCE((SELECT SUM(used_quantity) FROM membership_usage mu WHERE mu.customer_membership_id=? AND mu.service_id=mpi.service_id), 0) as used_quantity
       FROM membership_package_items mpi JOIN services s ON mpi.service_id=s.id WHERE mpi.package_id=?`,
      [cm.id, cm.package_id]
    );
    const benefits = items.map((i) => ({
      ...i,
      remaining_quantity: Math.max(0, i.quantity - i.used_quantity),
    }));
    ok(res, { membership: cm, benefits });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.get("/api/customers/:id/active-membership", authMiddleware, async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const [rows] = await pool.query(
      `SELECT cm.*, mp.name as package_name FROM customer_memberships cm
       JOIN membership_packages mp ON cm.package_id=mp.id
       WHERE cm.customer_id=? AND cm.status='active' AND cm.end_date >= ? ORDER BY cm.end_date DESC LIMIT 1`,
      [req.params.id, today]
    );
    if (!rows.length) return ok(res, null);
    const cm = rows[0];
    const [items] = await pool.query(
      `SELECT mpi.*, s.name as service_name, s.type as service_type, s.price as service_price,
        COALESCE((SELECT SUM(used_quantity) FROM membership_usage mu WHERE mu.customer_membership_id=? AND mu.service_id=mpi.service_id), 0) as used_quantity
       FROM membership_package_items mpi JOIN services s ON mpi.service_id=s.id WHERE mpi.package_id=?`,
      [cm.id, cm.package_id]
    );
    const benefits = items.map((i) => ({ ...i, remaining_quantity: Math.max(0, i.quantity - i.used_quantity) }));
    ok(res, { membership: cm, benefits });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

// ─── INVENTORY ───────────────────────────────────────────────
app.get("/api/inventory", authMiddleware, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = paginate(req.query);
    let where = "WHERE s.type = 'produk'";
    const params = [];
    if (search) { where += " AND s.name LIKE ?"; params.push(`%${search}%`); }
    if (req.query.low_stock === "true") { where += " AND s.stock <= s.min_stock"; }
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM services s ${where}`, params);
    const [rows] = await pool.query(
      `SELECT s.id, s.name, s.stock, s.min_stock, s.price, s.is_active,
        CASE WHEN s.stock <= s.min_stock THEN 1 ELSE 0 END as is_low_stock
       FROM services s ${where} ORDER BY s.stock ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    ok(res, rows, buildPagination(total, page, limit));
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.get("/api/inventory/movements", authMiddleware, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = paginate(req.query);
    const { service_id, type, date_from, date_to } = req.query;
    let where = "WHERE 1=1";
    const params = [];
    if (service_id) { where += " AND im.service_id = ?"; params.push(service_id); }
    if (type) { where += " AND im.type = ?"; params.push(type); }
    if (date_from) { where += " AND DATE(im.created_at) >= ?"; params.push(date_from); }
    if (date_to) { where += " AND DATE(im.created_at) <= ?"; params.push(date_to); }
    if (search) { where += " AND s.name LIKE ?"; params.push(`%${search}%`); }
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM inventory_movements im JOIN services s ON im.service_id=s.id ${where}`, params);
    const [rows] = await pool.query(
      `SELECT im.*, s.name as service_name, u.name as created_by_name
       FROM inventory_movements im JOIN services s ON im.service_id=s.id LEFT JOIN users u ON im.created_by=u.id
       ${where} ORDER BY im.created_at ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    ok(res, rows, buildPagination(total, page, limit));
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.post("/api/inventory/adjust", authMiddleware, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { service_id, type, quantity, notes } = req.body;
    if (!service_id || !type || !quantity) return fail(res, "Data stok tidak lengkap");
    const [services] = await conn.query("SELECT * FROM services WHERE id = ? AND type = 'produk'", [service_id]);
    if (!services.length) return fail(res, "Produk tidak ditemukan");
    const stockBefore = services[0].stock;
    let stockAfter = stockBefore;
    if (type === "in") stockAfter += parseInt(quantity);
    else if (type === "out") stockAfter -= parseInt(quantity);
    else stockAfter = parseInt(quantity);
    if (stockAfter < 0) return fail(res, "Stok tidak cukup");
    await conn.query("UPDATE services SET stock = ? WHERE id = ?", [stockAfter, service_id]);
    const [result] = await conn.query(
      "INSERT INTO inventory_movements (service_id, type, quantity, stock_before, stock_after, notes, created_by) VALUES (?,?,?,?,?,?,?)",
      [service_id, type, quantity, stockBefore, stockAfter, sanitize(notes), req.user.id]
    );
    await conn.commit();
    const [rows] = await pool.query("SELECT im.*, s.name as service_name FROM inventory_movements im JOIN services s ON im.service_id=s.id WHERE im.id=?", [result.insertId]);
    ok(res, rows[0]);
  } catch (err) {
    await conn.rollback();
    fail(res, err.message, 500);
  } finally {
    conn.release();
  }
});

// ─── TRANSACTIONS (POS) ──────────────────────────────────────
app.get("/api/transactions", authMiddleware, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = paginate(req.query);
    const { date_from, date_to } = req.query;
    let where = "WHERE 1=1";
    const params = [];
    if (date_from) { where += " AND DATE(t.created_at) >= ?"; params.push(date_from); }
    if (date_to) { where += " AND DATE(t.created_at) <= ?"; params.push(date_to); }
    if (search) { where += " AND (t.invoice_number LIKE ? OR c.name LIKE ?)"; const s = `%${search}%`; params.push(s, s); }
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM transactions t LEFT JOIN customers c ON t.customer_id=c.id ${where}`, params);
    const [rows] = await pool.query(
      `SELECT t.*, c.name as customer_name, c.phone as customer_phone, u.name as cashier_name
       FROM transactions t LEFT JOIN customers c ON t.customer_id=c.id LEFT JOIN users u ON t.created_by=u.id
       ${where} ORDER BY t.created_at ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    ok(res, rows, buildPagination(total, page, limit));
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.get("/api/transactions/:id", authMiddleware, async (req, res) => {
  try {
    const [transactions] = await pool.query(
      `SELECT t.*, c.name as customer_name, c.phone as customer_phone, u.name as cashier_name, d.name as discount_name
       FROM transactions t LEFT JOIN customers c ON t.customer_id=c.id LEFT JOIN users u ON t.created_by=u.id
       LEFT JOIN discounts d ON t.discount_id=d.id WHERE t.id=?`,
      [req.params.id]
    );
    if (!transactions.length) return fail(res, "Transaksi tidak ditemukan", 404);
    const [items] = await pool.query(
      `SELECT ti.*, s.name as service_name, s.type as service_type, th.name as therapist_name
       FROM transaction_items ti JOIN services s ON ti.service_id=s.id LEFT JOIN therapists th ON ti.therapist_id=th.id
       WHERE ti.transaction_id=?`,
      [req.params.id]
    );
    ok(res, { ...transactions[0], items });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.post("/api/transactions", authMiddleware, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { customer_id, items, discount_id, payment_method, notes } = req.body;
    if (!items?.length) return fail(res, "Keranjang kosong");

    let subtotal = 0;
    let membershipDiscount = 0;
    const processedItems = [];
    let activeMembership = null;
    let membershipBenefits = {};

    if (customer_id) {
      const today = new Date().toISOString().slice(0, 10);
      const [memberships] = await conn.query(
        `SELECT cm.* FROM customer_memberships cm WHERE cm.customer_id=? AND cm.status='active' AND cm.end_date >= ? ORDER BY cm.end_date DESC LIMIT 1`,
        [customer_id, today]
      );
      if (memberships.length) {
        activeMembership = memberships[0];
        const [benefits] = await conn.query(
          `SELECT mpi.service_id, mpi.quantity,
            COALESCE((SELECT SUM(used_quantity) FROM membership_usage mu WHERE mu.customer_membership_id=? AND mu.service_id=mpi.service_id), 0) as used
           FROM membership_package_items mpi WHERE mpi.package_id=?`,
          [activeMembership.id, activeMembership.package_id]
        );
        benefits.forEach((b) => {
          membershipBenefits[b.service_id] = Math.max(0, b.quantity - b.used);
        });
      }
    }

    for (const item of items) {
      const [svc] = await conn.query("SELECT * FROM services WHERE id = ? AND is_active = 1", [item.service_id]);
      if (!svc.length) { await conn.rollback(); return fail(res, `Service ID ${item.service_id} tidak ditemukan`); }
      const service = svc[0];
      const qty = item.quantity || 1;
      const originalPrice = parseFloat(service.price);
      let price = originalPrice;
      let itemDiscount = 0;
      let isMembershipFree = false;

      if (activeMembership && membershipBenefits[service.id] > 0) {
        const freeQty = Math.min(qty, membershipBenefits[service.id]);
        const paidQty = qty - freeQty;
        itemDiscount = freeQty * originalPrice;
        membershipDiscount += itemDiscount;
        isMembershipFree = freeQty > 0;
        membershipBenefits[service.id] -= freeQty;
        price = paidQty > 0 ? originalPrice : 0;
      }

      if (service.type === "produk") {
        if (service.stock < qty) { await conn.rollback(); return fail(res, `Stok ${service.name} tidak cukup`); }
      }

      const lineTotal = (isMembershipFree ? (qty - (itemDiscount / originalPrice)) * originalPrice : price * qty);
      subtotal += originalPrice * qty;
      processedItems.push({
        service_id: service.id,
        quantity: qty,
        price: isMembershipFree ? Math.max(0, originalPrice * qty - itemDiscount) / qty : originalPrice,
        original_price: originalPrice,
        discount_amount: itemDiscount,
        is_membership_free: isMembershipFree ? 1 : 0,
        therapist_id: item.therapist_id || null,
        membership_free_qty: isMembershipFree ? Math.min(qty, itemDiscount / originalPrice || 0) : 0,
      });
    }

    let discountAmount = 0;
    if (discount_id) {
      const [discounts] = await conn.query("SELECT * FROM discounts WHERE id = ? AND is_active = 1", [discount_id]);
      if (discounts.length) {
        const disc = discounts[0];
        const today = new Date().toISOString().slice(0, 10);
        const validDate = (!disc.start_date || disc.start_date <= today) && (!disc.end_date || disc.end_date >= today);
        const payableSubtotal = subtotal - membershipDiscount;
        if (validDate && payableSubtotal >= (disc.min_purchase || 0)) {
          if (disc.type === "percent") {
            discountAmount = payableSubtotal * (disc.value / 100);
            if (disc.max_discount) discountAmount = Math.min(discountAmount, disc.max_discount);
          } else {
            discountAmount = disc.value;
          }
        }
      }
    }

    const total = Math.max(0, subtotal - membershipDiscount - discountAmount);
    const invoice = generateInvoice();

    const [txResult] = await conn.query(
      "INSERT INTO transactions (invoice_number, customer_id, subtotal, discount_amount, discount_id, membership_discount, total, payment_method, notes, created_by) VALUES (?,?,?,?,?,?,?,?,?,?)",
      [invoice, customer_id || null, subtotal, discountAmount, discount_id || null, membershipDiscount, total, payment_method || "cash", sanitize(notes), req.user.id]
    );

    for (const pi of processedItems) {
      await conn.query(
        "INSERT INTO transaction_items (transaction_id, service_id, quantity, price, original_price, discount_amount, is_membership_free, therapist_id) VALUES (?,?,?,?,?,?,?,?)",
        [txResult.insertId, pi.service_id, pi.quantity, pi.price, pi.original_price, pi.discount_amount, pi.is_membership_free, pi.therapist_id]
      );

      const [svc] = await conn.query("SELECT * FROM services WHERE id = ?", [pi.service_id]);
      if (svc[0].type === "produk") {
        const stockBefore = svc[0].stock;
        const stockAfter = stockBefore - pi.quantity;
        await conn.query("UPDATE services SET stock = ? WHERE id = ?", [stockAfter, pi.service_id]);
        await conn.query(
          "INSERT INTO inventory_movements (service_id, type, quantity, stock_before, stock_after, notes, reference_type, reference_id, created_by) VALUES (?,?,?,?,?,?,?,?,?)",
          [pi.service_id, "out", pi.quantity, stockBefore, stockAfter, `Penjualan ${invoice}`, "transaction", txResult.insertId, req.user.id]
        );
      }

      if (activeMembership && pi.is_membership_free) {
        const freeQty = Math.round(pi.discount_amount / pi.original_price) || 1;
        await conn.query(
          "INSERT INTO membership_usage (customer_membership_id, service_id, used_quantity, transaction_id) VALUES (?,?,?,?)",
          [activeMembership.id, pi.service_id, freeQty, txResult.insertId]
        );
      }
    }

    await conn.commit();
    const [result] = await pool.query(
      `SELECT t.*, c.name as customer_name, c.phone as customer_phone FROM transactions t LEFT JOIN customers c ON t.customer_id=c.id WHERE t.id=?`,
      [txResult.insertId]
    );
    const [resultItems] = await pool.query(
      `SELECT ti.*, s.name as service_name, s.type as service_type FROM transaction_items ti JOIN services s ON ti.service_id=s.id WHERE ti.transaction_id=?`,
      [txResult.insertId]
    );
    ok(res, { ...result[0], items: resultItems });
  } catch (err) {
    await conn.rollback();
    fail(res, err.message, 500);
  } finally {
    conn.release();
  }
});

// ─── REPORTS ─────────────────────────────────────────────────
app.get("/api/reports/sales", authMiddleware, async (req, res) => {
  try {
    const { date_from, date_to, month, year } = req.query;
    let where = "WHERE 1=1";
    const params = [];
    if (date_from) { where += " AND DATE(t.created_at) >= ?"; params.push(date_from); }
    if (date_to) { where += " AND DATE(t.created_at) <= ?"; params.push(date_to); }
    if (month && year) {
      where += " AND MONTH(t.created_at) = ? AND YEAR(t.created_at) = ?";
      params.push(month, year);
    }
    const [summary] = await pool.query(
      `SELECT COUNT(*) as total_transactions, COALESCE(SUM(subtotal),0) as total_subtotal,
        COALESCE(SUM(discount_amount),0) as total_discount, COALESCE(SUM(membership_discount),0) as total_membership_discount,
        COALESCE(SUM(total),0) as total_revenue
       FROM transactions t ${where}`,
      params
    );
    const [byPayment] = await pool.query(
      `SELECT payment_method, COUNT(*) as count, COALESCE(SUM(total),0) as total FROM transactions t ${where} GROUP BY payment_method`,
      params
    );
    const [byService] = await pool.query(
      `SELECT s.name, s.type, SUM(ti.quantity) as qty, SUM(ti.price * ti.quantity) as revenue
       FROM transaction_items ti JOIN transactions t ON ti.transaction_id=t.id JOIN services s ON ti.service_id=s.id
       ${where.replace("t.", "t.")} GROUP BY s.id, s.name, s.type ORDER BY revenue DESC`,
      params
    );
    const [daily] = await pool.query(
      `SELECT DATE(t.created_at) as date, COUNT(*) as transactions, COALESCE(SUM(total),0) as revenue
       FROM transactions t ${where} GROUP BY DATE(t.created_at) ORDER BY date`,
      params
    );
    const [transactions] = await pool.query(
      `SELECT t.*, c.name as customer_name FROM transactions t LEFT JOIN customers c ON t.customer_id=c.id
       ${where} ORDER BY t.created_at DESC LIMIT 500`,
      params
    );
    ok(res, { summary: summary[0], byPayment, byService, daily, transactions });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.get("/api/reports/bookings", authMiddleware, async (req, res) => {
  try {
    const { date_from, date_to, month, year, status } = req.query;
    let where = "WHERE 1=1";
    const params = [];
    if (date_from) { where += " AND b.booking_date >= ?"; params.push(date_from); }
    if (date_to) { where += " AND b.booking_date <= ?"; params.push(date_to); }
    if (month && year) { where += " AND MONTH(b.booking_date) = ? AND YEAR(b.booking_date) = ?"; params.push(month, year); }
    if (status) { where += " AND b.status = ?"; params.push(status); }
    const [summary] = await pool.query(
      `SELECT COUNT(*) as total, SUM(CASE WHEN status='booked' THEN 1 ELSE 0 END) as booked,
        SUM(CASE WHEN status='checkin' THEN 1 ELSE 0 END) as checkin,
        SUM(CASE WHEN status='selesai' THEN 1 ELSE 0 END) as selesai,
        SUM(CASE WHEN status='batal' THEN 1 ELSE 0 END) as batal
       FROM bookings b ${where}`,
      params
    );
    const [bookings] = await pool.query(
      `SELECT b.*, c.name as customer_name, c.phone as customer_phone, s.name as service_name, t.name as therapist_name
       FROM bookings b JOIN customers c ON b.customer_id=c.id JOIN services s ON b.service_id=s.id
       LEFT JOIN therapists t ON b.therapist_id=t.id ${where} ORDER BY b.booking_date DESC`,
      params
    );
    ok(res, { summary: summary[0], bookings });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.get("/api/reports/memberships", authMiddleware, async (req, res) => {
  try {
    const { date_from, date_to, status } = req.query;
    let where = "WHERE 1=1";
    const params = [];
    if (date_from) { where += " AND cm.start_date >= ?"; params.push(date_from); }
    if (date_to) { where += " AND cm.end_date <= ?"; params.push(date_to); }
    if (status) { where += " AND cm.status = ?"; params.push(status); }
    const [memberships] = await pool.query(
      `SELECT cm.*, c.name as customer_name, c.phone as customer_phone, mp.name as package_name, mp.price as package_price
       FROM customer_memberships cm JOIN customers c ON cm.customer_id=c.id JOIN membership_packages mp ON cm.package_id=mp.id
       ${where} ORDER BY cm.created_at DESC`,
      params
    );
    const [summary] = await pool.query(
      `SELECT COUNT(*) as total, SUM(CASE WHEN status='active' THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN status='expired' THEN 1 ELSE 0 END) as expired
       FROM customer_memberships cm ${where}`,
      params
    );
    ok(res, { summary: summary[0], memberships });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

// ─── WHATSAPP ────────────────────────────────────────────────
app.get("/api/whatsapp/templates", authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM whatsapp_templates WHERE is_active = 1 ORDER BY type");
    ok(res, rows);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.put("/api/whatsapp/templates/:id", authMiddleware, async (req, res) => {
  try {
    const { name, template, is_active } = req.body;
    await pool.query("UPDATE whatsapp_templates SET name=?, template=?, is_active=? WHERE id=?", [sanitize(name), template, is_active ? 1 : 0, req.params.id]);
    const [rows] = await pool.query("SELECT * FROM whatsapp_templates WHERE id = ?", [req.params.id]);
    ok(res, rows[0]);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

const formatCurrency = (n) => `Rp ${parseFloat(n || 0).toLocaleString("id-ID")}`;
const formatDate = (d) => new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

app.get("/api/whatsapp/generate/receipt/:transactionId", authMiddleware, async (req, res) => {
  try {
    const [tx] = await pool.query(
      `SELECT t.*, c.name as customer_name, c.phone as customer_phone FROM transactions t LEFT JOIN customers c ON t.customer_id=c.id WHERE t.id=?`,
      [req.params.transactionId]
    );
    if (!tx.length) return fail(res, "Transaksi tidak ditemukan", 404);
    const [items] = await pool.query(
      `SELECT ti.*, s.name as service_name FROM transaction_items ti JOIN services s ON ti.service_id=s.id WHERE ti.transaction_id=?`,
      [req.params.transactionId]
    );
    const [templates] = await pool.query("SELECT * FROM whatsapp_templates WHERE type='receipt' AND is_active=1 LIMIT 1");
    let template = templates[0]?.template || "Invoice: {{invoice_number}} Total: {{total}}";
    const itemsText = items.map((i) => {
      const line = `• ${i.service_name} x${i.quantity}`;
      if (i.is_membership_free) return `${line} - ${formatCurrency(i.original_price * i.quantity)} → *GRATIS (Membership)*`;
      if (i.discount_amount > 0) return `${line} - ~${formatCurrency(i.original_price * i.quantity)}~ ${formatCurrency(i.price * i.quantity)}`;
      return `${line} - ${formatCurrency(i.price * i.quantity)}`;
    }).join("\n");
    const message = template
      .replace(/\{\{customer_name\}\}/g, tx[0].customer_name || "Customer")
      .replace(/\{\{invoice_number\}\}/g, tx[0].invoice_number)
      .replace(/\{\{date\}\}/g, formatDate(tx[0].created_at))
      .replace(/\{\{items\}\}/g, itemsText)
      .replace(/\{\{subtotal\}\}/g, formatCurrency(tx[0].subtotal))
      .replace(/\{\{discount\}\}/g, formatCurrency((tx[0].discount_amount || 0) + (tx[0].membership_discount || 0)))
      .replace(/\{\{total\}\}/g, formatCurrency(tx[0].total))
      .replace(/\{\{payment_method\}\}/g, tx[0].payment_method?.toUpperCase() || "CASH");
    const phone = tx[0].customer_phone?.replace(/\D/g, "").replace(/^0/, "62") || "";
    ok(res, { message, phone, waUrl: phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : null });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.get("/api/whatsapp/generate/membership-expiry/:membershipId", authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT cm.*, c.name as customer_name, c.phone as customer_phone, mp.name as package_name
       FROM customer_memberships cm JOIN customers c ON cm.customer_id=c.id JOIN membership_packages mp ON cm.package_id=mp.id WHERE cm.id=?`,
      [req.params.membershipId]
    );
    if (!rows.length) return fail(res, "Membership tidak ditemukan", 404);
    const cm = rows[0];
    const [benefits] = await pool.query(
      `SELECT mpi.*, s.name as service_name,
        COALESCE((SELECT SUM(used_quantity) FROM membership_usage mu WHERE mu.customer_membership_id=? AND mu.service_id=mpi.service_id), 0) as used
       FROM membership_package_items mpi JOIN services s ON mpi.service_id=s.id WHERE mpi.package_id=?`,
      [cm.id, cm.package_id]
    );
    const remaining = benefits.map((b) => `• ${b.service_name}: ${Math.max(0, b.quantity - b.used)}/${b.quantity} tersisa`).join("\n");
    const [templates] = await pool.query("SELECT * FROM whatsapp_templates WHERE type='membership_expiry' AND is_active=1 LIMIT 1");
    let template = templates[0]?.template || "Membership {{package_name}} berakhir {{end_date}}";
    const message = template
      .replace(/\{\{customer_name\}\}/g, cm.customer_name)
      .replace(/\{\{package_name\}\}/g, cm.package_name)
      .replace(/\{\{end_date\}\}/g, formatDate(cm.end_date))
      .replace(/\{\{remaining_benefits\}\}/g, remaining || "Tidak ada sisa benefit");
    const phone = cm.customer_phone?.replace(/\D/g, "").replace(/^0/, "62") || "";
    ok(res, { message, phone, waUrl: phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : null });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.get("/api/whatsapp/generate/booking-reminder/:bookingId", authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT b.*, c.name as customer_name, c.phone as customer_phone, s.name as service_name, t.name as therapist_name
       FROM bookings b JOIN customers c ON b.customer_id=c.id JOIN services s ON b.service_id=s.id
       LEFT JOIN therapists t ON b.therapist_id=t.id WHERE b.id=?`,
      [req.params.bookingId]
    );
    if (!rows.length) return fail(res, "Booking tidak ditemukan", 404);
    const b = rows[0];
    const [templates] = await pool.query("SELECT * FROM whatsapp_templates WHERE type='booking_reminder' AND is_active=1 LIMIT 1");
    let template = templates[0]?.template || "Reminder booking {{booking_date}} {{booking_time}}";
    const message = template
      .replace(/\{\{customer_name\}\}/g, b.customer_name)
      .replace(/\{\{booking_date\}\}/g, formatDate(b.booking_date))
      .replace(/\{\{booking_time\}\}/g, b.booking_time?.slice(0, 5) || "")
      .replace(/\{\{service_name\}\}/g, b.service_name)
      .replace(/\{\{therapist_name\}\}/g, b.therapist_name || "-");
    const phone = b.customer_phone?.replace(/\D/g, "").replace(/^0/, "62") || "";
    ok(res, { message, phone, waUrl: phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : null });
  } catch (err) {
    fail(res, err.message, 500);
  }
});

app.get("/api/whatsapp/booking-reminders", authMiddleware, async (req, res) => {
  try {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().slice(0, 10);
    const [bookings] = await pool.query(
      `SELECT b.*, c.name as customer_name, c.phone as customer_phone, s.name as service_name, t.name as therapist_name
       FROM bookings b JOIN customers c ON b.customer_id=c.id JOIN services s ON b.service_id=s.id
       LEFT JOIN therapists t ON b.therapist_id=t.id
       WHERE b.booking_date = ? AND b.status = 'booked' ORDER BY b.booking_time`,
      [tomorrowStr]
    );
    ok(res, bookings);
  } catch (err) {
    fail(res, err.message, 500);
  }
});

// ─── Start Server ────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`GlowBabySpa API running on port ${PORT}`);
});
