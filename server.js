import { randomBytes, randomUUID, createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer as createHttpServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import mysql from "mysql2/promise";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
const SESSION_COOKIE = "syd_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml"
};
let pool;
let schemaReadyPromise;

function sendJson(response, status, value, headers = {}) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    ...headers
  });
  response.end(JSON.stringify(value));
}

function createHttpError(status, message) {
  return Object.assign(new Error(message), { status });
}

async function readJson(request) {
  let raw = "";
  for await (const chunk of request) {
    raw += chunk;
    if (Buffer.byteLength(raw, "utf8") > 64 * 1024) throw createHttpError(413, "Request body is too large.");
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw createHttpError(400, "Request body must be valid JSON.");
  }
}

function parseCookies(header = "") {
  return Object.fromEntries(header.split(";").map((part) => {
    const separator = part.indexOf("=");
    if (separator < 0) return ["", ""];
    const name = part.slice(0, separator).trim();
    try {
      return [name, decodeURIComponent(part.slice(separator + 1).trim())];
    } catch {
      return [name, ""];
    }
  }).filter(([name]) => name));
}

function sessionCookie(token, maxAge = SESSION_MAX_AGE_SECONDS) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function sessionTokenHash(token) {
  return createHash("sha256").update(token).digest();
}

function requireMysqlConfig() {
  const { MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE } = process.env;
  if (!MYSQL_HOST || !MYSQL_USER || MYSQL_PASSWORD === undefined || !MYSQL_DATABASE) {
    throw createHttpError(503, "MySQL server configuration is incomplete. Set MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, and MYSQL_DATABASE.");
  }
}

function getPool() {
  requireMysqlConfig();
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.MYSQL_HOST,
      port: Number(process.env.MYSQL_PORT || 3306),
      user: process.env.MYSQL_USER,
      password: process.env.MYSQL_PASSWORD || "",
      database: process.env.MYSQL_DATABASE,
      connectionLimit: Number(process.env.MYSQL_CONNECTION_LIMIT || 10),
      waitForConnections: true,
      queueLimit: 0,
      ssl: process.env.MYSQL_SSL === "true" ? { rejectUnauthorized: true } : undefined,
      charset: "utf8mb4"
    });
  }
  return pool;
}

async function ensureSchema() {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      const db = getPool();
      await db.execute(`
        CREATE TABLE IF NOT EXISTS users (
          id CHAR(36) NOT NULL PRIMARY KEY,
          email VARCHAR(254) NOT NULL,
          password_hash VARCHAR(100) NOT NULL,
          full_name VARCHAR(120) NOT NULL,
          phone VARCHAR(32) NOT NULL DEFAULT '',
          address VARCHAR(500) NOT NULL DEFAULT '',
          role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
          active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY users_email_unique (email)
        ) ENGINE=InnoDB
      `);
      await db.execute(`
        CREATE TABLE IF NOT EXISTS sessions (
          token_hash BINARY(32) NOT NULL PRIMARY KEY,
          user_id CHAR(36) NOT NULL,
          expires_at DATETIME NOT NULL,
          user_agent VARCHAR(512) NOT NULL DEFAULT '',
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          KEY sessions_user_id_index (user_id),
          KEY sessions_expiration_index (expires_at),
          CONSTRAINT sessions_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB
      `);
      await db.execute(`
        CREATE TABLE IF NOT EXISTS products (
          product_name VARCHAR(120) NOT NULL PRIMARY KEY,
          unit_price INT UNSIGNED NOT NULL,
          active BOOLEAN NOT NULL DEFAULT TRUE
        ) ENGINE=InnoDB
      `);
      await db.execute(`
        INSERT IGNORE INTO products (product_name, unit_price) VALUES
          ('Thiệp hoa mẫu đơn – Peony', 3200),
          ('Thiệp cưới tối giản – Lumi', 2500),
          ('Thiệp vintage – Rosé', 3500),
          ('Thiệp cưới thanh lịch – Élan', 3000),
          ('Thiệp sinh nhật – Confetti', 2200),
          ('Thiệp thôi nôi – Little Star', 2400),
          ('Thiệp khai trương – Bloom', 2800)
      `);
      await db.execute(`
        CREATE TABLE IF NOT EXISTS orders (
          id CHAR(36) NOT NULL PRIMARY KEY,
          order_number VARCHAR(20) NOT NULL,
          user_id CHAR(36) NOT NULL,
          customer_name VARCHAR(120) NOT NULL,
          customer_phone VARCHAR(32) NOT NULL,
          customer_email VARCHAR(254) NOT NULL,
          shipping_address VARCHAR(500) NOT NULL,
          total_amount BIGINT UNSIGNED NOT NULL DEFAULT 0,
          currency CHAR(3) NOT NULL DEFAULT 'VND',
          payment_method VARCHAR(40) NOT NULL DEFAULT 'unconfigured',
          payment_status ENUM('pending', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'pending',
          order_status ENUM('pending', 'printing', 'shipping', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
          admin_note VARCHAR(500) NOT NULL DEFAULT '',
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY orders_number_unique (order_number),
          KEY orders_user_created_index (user_id, created_at),
          CONSTRAINT orders_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
        ) ENGINE=InnoDB
      `);
      await db.execute(`
        CREATE TABLE IF NOT EXISTS order_items (
          id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          order_id CHAR(36) NOT NULL,
          product_name VARCHAR(120) NOT NULL,
          quantity SMALLINT UNSIGNED NOT NULL,
          unit_price INT UNSIGNED NOT NULL,
          paper_amount INT UNSIGNED NOT NULL DEFAULT 0,
          finish_amount INT UNSIGNED NOT NULL DEFAULT 0,
          line_total BIGINT UNSIGNED NOT NULL,
          design_json JSON NOT NULL,
          KEY order_items_order_id_index (order_id),
          CONSTRAINT order_items_order_fk FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
          CONSTRAINT order_items_product_fk FOREIGN KEY (product_name) REFERENCES products(product_name)
        ) ENGINE=InnoDB
      `);
      const alters = [
        "ALTER TABLE users ADD COLUMN address VARCHAR(500) NOT NULL DEFAULT '' AFTER phone",
        "ALTER TABLE users ADD COLUMN role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer' AFTER address",
        "ALTER TABLE orders ADD COLUMN order_status ENUM('pending', 'printing', 'shipping', 'completed', 'cancelled') NOT NULL DEFAULT 'pending' AFTER payment_status",
        "ALTER TABLE orders ADD COLUMN admin_note VARCHAR(500) NOT NULL DEFAULT '' AFTER order_status"
      ];
      for (const sql of alters) {
        try { await db.execute(sql); } catch (err) {
          if (err?.code !== "ER_DUP_FIELDNAME" && err?.errno !== 1060) throw err;
        }
      }
      await db.execute(`
        CREATE TABLE IF NOT EXISTS chat_messages (
          id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          user_id CHAR(36) NOT NULL,
          sender_role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
          message VARCHAR(1000) NOT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          KEY chat_messages_user_created_index (user_id, created_at),
          CONSTRAINT chat_messages_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB
      `);
      const adminEmail = (process.env.ADMIN_EMAIL || "admin@dnt.vn").trim().toLowerCase();
      const adminPass = process.env.ADMIN_PASSWORD || "AdminDNT@2026";
      const [existing] = await db.execute("SELECT id FROM users WHERE email = ? LIMIT 1", [adminEmail]);
      if (!existing.length) {
        const hash = await bcrypt.hash(adminPass, 12);
        await db.execute(
          "INSERT INTO users (id, email, password_hash, full_name, phone, address, role) VALUES (?, ?, ?, ?, ?, ?, 'admin')",
          [randomUUID(), adminEmail, hash, "Quản lý DNT", "0900000000", "Xưởng thiết kế & in ấn DNT"]
        );
      }
      const demoEmail = (process.env.DEMO_CUSTOMER_EMAIL || "khachdemo@dnt.vn").trim().toLowerCase();
      const demoPass = process.env.DEMO_CUSTOMER_PASSWORD || "KhachDemo@2026";
      const [existingDemo] = await db.execute("SELECT id FROM users WHERE email = ? LIMIT 1", [demoEmail]);
      if (!existingDemo.length) {
        const demoHash = await bcrypt.hash(demoPass, 12);
        await db.execute(
          "INSERT INTO users (id, email, password_hash, full_name, phone, address, role) VALUES (?, ?, ?, ?, ?, ?, 'customer')",
          [randomUUID(), demoEmail, demoHash, "Nguyễn Minh Anh (Demo)", "0903456789", "123 Nguyễn Văn Cừ, P.4, Q.5, TP.HCM"]
        );
      }
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  return schemaReadyPromise;
}

function validateProfile(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw createHttpError(400, "Account details must be a JSON object.");
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const address = typeof body.address === "string" ? body.address.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (name.length < 1 || name.length > 120) throw createHttpError(400, "Please enter your name (up to 120 characters).");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw createHttpError(400, "Please enter a valid email address.");
  if (phone.length > 32 || (phone && !/^[0-9+() .-]{9,18}$/.test(phone))) throw createHttpError(400, "Please enter a valid phone number.");
  if (address.length > 500) throw createHttpError(400, "Shipping address must be 500 characters or fewer.");
  if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) throw createHttpError(400, "Password must be at least 8 characters and no more than 72 bytes.");
  return { name, email, phone, address, password };
}

async function createSession(connection, userId, request, response) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000).toISOString().slice(0, 19).replace("T", " ");
  await connection.execute(
    "INSERT INTO sessions (token_hash, user_id, expires_at, user_agent) VALUES (?, ?, ?, ?)",
    [sessionTokenHash(token), userId, expiresAt, String(request.headers["user-agent"] || "").slice(0, 512)]
  );
  await connection.execute("DELETE FROM sessions WHERE expires_at <= UTC_TIMESTAMP()");
  response.setHeader("set-cookie", sessionCookie(token));
}

async function findSessionUser(request, required = true) {
  const token = parseCookies(request.headers.cookie)[SESSION_COOKIE];
  if (!token || token.length > 256) {
    if (required) throw createHttpError(401, "Please sign in to continue.");
    return null;
  }
  await ensureSchema();
  const [rows] = await getPool().execute(
    `SELECT u.id, u.email, u.full_name, u.phone, u.address, u.role
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP() AND u.active = TRUE
     LIMIT 1`,
    [sessionTokenHash(token)]
  );
  if (!rows.length) {
    if (required) throw createHttpError(401, "Your session has expired. Please sign in again.");
    return null;
  }
  return { ...rows[0], id: String(rows[0].id), address: rows[0].address || "", role: rows[0].role || "customer" };
}

const DEMO_UNIT_PRICES = {
  "Thiệp hoa mẫu đơn – Peony": 3200,
  "Thiệp cưới tối giản – Lumi": 2500,
  "Thiệp vintage – Rosé": 3500,
  "Thiệp cưới thanh lịch – Élan": 3000,
  "Thiệp sinh nhật – Confetti": 2200,
  "Thiệp thôi nôi – Little Star": 2400,
  "Thiệp khai trương – Bloom": 2800
};

const DEMO_ACCOUNTS = {
  customer: {
    id: "demo-customer",
    email: "khachdemo@dnt.vn",
    full_name: "Nguyễn Minh Anh (Demo)",
    phone: "0903456789",
    address: "123 Nguyễn Văn Cừ, P.4, Q.5, TP.HCM",
    role: "customer"
  },
  admin: {
    id: "demo-admin",
    email: "admin@dnt.vn",
    full_name: "Quản lý DNT (Demo)",
    phone: "0900000000",
    address: "Xưởng thiết kế & in ấn DNT",
    role: "admin"
  }
};

const SHIPPING_FEE_VND = 30000;
const VAT_RATE = 0.08;
const demoSessions = new Map();
const demoOrders = [{
  id: "SDY-9F4A21B0",
  createdAt: new Date(Date.now() - 172800000).toISOString(),
  userId: DEMO_ACCOUNTS.customer.id,
  name: DEMO_ACCOUNTS.customer.full_name,
  phone: DEMO_ACCOUNTS.customer.phone,
  email: DEMO_ACCOUNTS.customer.email,
  address: DEMO_ACCOUNTS.customer.address,
  payment: "bank_transfer",
  paymentStatus: "pending",
  orderStatus: "printing",
  adminNote: "Xưởng đã duyệt mẫu thiết kế và đang in trên giấy Canson 300gsm.",
  ...computeOrderTotals(320000),
  items: [{ name: "Thiệp hoa mẫu đơn – Peony", quantity: 100, total: 320000, coupleName: "Minh Anh & Quốc Bảo" }]
}];
const demoChats = [
  { id: 1, userId: DEMO_ACCOUNTS.customer.id, senderRole: "customer", message: "Xin chào DNT, mình muốn hỏi tiến độ đơn hàng SDY-9F4A21B0 ạ.", createdAt: new Date(Date.now() - 3600000).toISOString() },
  { id: 2, userId: DEMO_ACCOUNTS.customer.id, senderRole: "admin", message: "Chào bạn! Đơn của bạn đã xong phần kiểm tra file và đang in tại xưởng DNT nhé.", createdAt: new Date(Date.now() - 1800000).toISOString() }
];

function findDemoSession(request) {
  const token = parseCookies(request.headers.cookie)[SESSION_COOKIE];
  if (!token) return null;
  const hash = sessionTokenHash(token).toString("hex");
  const entry = demoSessions.get(hash);
  if (!entry || entry.expiresAtMs <= Date.now()) {
    if (entry) demoSessions.delete(hash);
    return null;
  }
  return entry.user;
}

function issueDemoSession(user, response) {
  const token = randomBytes(32).toString("base64url");
  const hash = sessionTokenHash(token).toString("hex");
  demoSessions.set(hash, { user, expiresAtMs: Date.now() + SESSION_MAX_AGE_SECONDS * 1000 });
  response.setHeader("set-cookie", sessionCookie(token));
}

function isDemoLoginAllowed() {
  return process.env.ALLOW_DEMO_LOGIN !== "false";
}

function checkRequestOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return;
  const forwardedProto = request.headers["x-forwarded-proto"]?.split(",")[0].trim();
  const protocol = forwardedProto || (request.socket.encrypted ? "https" : "http");
  const host = request.headers["x-forwarded-host"]?.split(",")[0].trim() || request.headers.host;
  if (!host || origin !== `${protocol}://${host}`) throw createHttpError(403, "Cross-origin requests are not allowed.");
}

function validateOrderRequest(body, user) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw createHttpError(400, "Order details must be a JSON object.");
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const address = typeof body.address === "string" ? body.address.trim() : "";
  if (!name || name.length > 120 || !phone || phone.length > 32 || !address || address.length > 500) {
    throw createHttpError(400, "Please provide valid delivery details.");
  }
  if (!email || email !== user.email) throw createHttpError(400, "The order email must match your signed-in account.");
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 20) {
    throw createHttpError(400, "An order must contain between 1 and 20 items.");
  }
  return body.items.map((item) => {
    if (!item || typeof item.name !== "string" || item.name.length > 120 ||
        !Number.isInteger(item.quantity) || !Number.isInteger(item.paperAmount) ||
        !Number.isInteger(item.finishAmount)) {
      throw createHttpError(400, "An order item is invalid.");
    }
    const design = {};
    for (const key of ["coupleName", "inviteText", "eventDate", "color", "font", "background", "icon", "size", "paper", "finish"]) {
      if (typeof item[key] === "string") design[key] = item[key].slice(0, key === "inviteText" ? 160 : 80);
    }
    return {
      name: item.name,
      quantity: item.quantity,
      paperAmount: item.paperAmount,
      finishAmount: item.finishAmount,
      design
    };
  });
}

export function computeOrderTotals(subtotal) {
  const safeSubtotal = Number.isFinite(subtotal) && subtotal > 0 ? Math.round(subtotal) : 0;
  const shippingFee = safeSubtotal > 0 ? SHIPPING_FEE_VND : 0;
  const vatAmount = Math.round(safeSubtotal * VAT_RATE);
  return {
    subtotal: safeSubtotal,
    shippingFee,
    vatAmount,
    total: safeSubtotal + shippingFee + vatAmount
  };
}

function mapOrder(row, items) {
  const itemsSubtotal = items.reduce((sum, item) => sum + Number(item.line_total || 0), 0);
  const pricing = computeOrderTotals(itemsSubtotal);
  const storedTotal = Number(row.total_amount);
  const grandTotal = storedTotal > itemsSubtotal ? storedTotal : pricing.total;
  return {
    id: row.order_number,
    createdAt: row.created_at,
    name: row.customer_name,
    phone: row.customer_phone,
    email: row.customer_email,
    address: row.shipping_address,
    payment: row.payment_method,
    paymentStatus: row.payment_status,
    orderStatus: row.order_status || "pending",
    adminNote: row.admin_note || "",
    subtotal: pricing.subtotal,
    shippingFee: pricing.shippingFee,
    vatAmount: pricing.vatAmount,
    total: grandTotal,
    items: items.map((item) => ({
      name: item.product_name,
      quantity: item.quantity,
      total: Number(item.line_total),
      ...item.design
    }))
  };
}

async function listOrders(userId = null) {
  const query = userId
    ? "SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 100"
    : "SELECT * FROM orders ORDER BY created_at DESC LIMIT 200";
  const params = userId ? [userId] : [];
  const [rows] = await getPool().execute(query, params);
  if (!rows.length) return [];
  const ids = rows.map((row) => row.id);
  const placeholders = ids.map(() => "?").join(",");
  const [items] = await getPool().execute(
    `SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id`,
    ids
  );
  const byOrderId = new Map();
  for (const item of items) {
    const list = byOrderId.get(item.order_id) || [];
    const rawDesign = item.design_json ?? item.design;
    list.push({ ...item, design: typeof rawDesign === "string" ? JSON.parse(rawDesign) : (rawDesign || {}) });
    byOrderId.set(item.order_id, list);
  }
  return rows.map((row) => mapOrder(row, byOrderId.get(row.id) || []));
}

async function createOrder(user, body) {
  const items = validateOrderRequest(body, user);
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    let total = 0;
    const pricedItems = [];
    for (const item of items) {
      if (![50, 100, 150, 200].includes(item.quantity) ||
          ![0, 80000].includes(item.paperAmount) ||
          ![0, 120000, 180000].includes(item.finishAmount)) {
        throw createHttpError(400, "An order item has invalid quantity or options.");
      }
      const [products] = await connection.execute(
        "SELECT product_name, unit_price FROM products WHERE product_name = ? AND active = TRUE FOR UPDATE",
        [item.name]
      );
      if (!products.length) throw createHttpError(400, "An order contains a product that is no longer available.");
      const unitPrice = Number(products[0].unit_price);
      const discount = { 50: 500, 100: 0, 150: -200, 200: -400 }[item.quantity];
      const lineTotal = item.quantity * (unitPrice + discount) + item.paperAmount + item.finishAmount;
      if (!Number.isSafeInteger(lineTotal) || lineTotal <= 0) throw createHttpError(400, "An order item has an invalid total.");
      total += lineTotal;
      pricedItems.push({ ...item, unitPrice, lineTotal });
    }
    if (!Number.isSafeInteger(total)) throw createHttpError(400, "The order total is invalid.");
    const pricing = computeOrderTotals(total);

    const orderId = randomUUID();
    const orderNumber = `SDY-${randomBytes(4).toString("hex").toUpperCase()}`;
    await connection.execute(
      `INSERT INTO orders
       (id, order_number, user_id, customer_name, customer_phone, customer_email, shipping_address, total_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [orderId, orderNumber, user.id, body.name.trim(), body.phone.trim(), body.email.trim().toLowerCase(), body.address.trim(), pricing.total]
    );
    for (const item of pricedItems) {
      await connection.execute(
        `INSERT INTO order_items
         (order_id, product_name, quantity, unit_price, paper_amount, finish_amount, line_total, design_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [orderId, item.name, item.quantity, item.unitPrice, item.paperAmount, item.finishAmount, item.lineTotal, JSON.stringify(item.design)]
      );
    }
    await connection.commit();
    const [[order]] = await connection.execute("SELECT * FROM orders WHERE id = ?", [orderId]);
    return mapOrder(order, pricedItems.map((item) => ({
      product_name: item.name,
      quantity: item.quantity,
      line_total: item.lineTotal,
      design: item.design
    })));
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export function createServer() {
  return createHttpServer(async (request, response) => {
    response.setHeader("x-content-type-options", "nosniff");
    response.setHeader("referrer-policy", "strict-origin-when-cross-origin");
    response.setHeader("x-frame-options", "DENY");
    const url = new URL(request.url, "http://localhost");
    try {
      if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) checkRequestOrigin(request);
      if (request.method === "GET" && url.pathname === "/healthz") {
        return sendJson(response, 200, { ok: true });
      }
      if (request.method === "GET" && url.pathname === "/api/auth/session") {
        const demoUser = findDemoSession(request);
        if (demoUser) return sendJson(response, 200, { user: demoUser });
        const user = await findSessionUser(request, false);
        return sendJson(response, 200, { user });
      }
      if (request.method === "POST" && url.pathname === "/api/auth/register") {
        await ensureSchema();
        const input = validateProfile(await readJson(request));
        const passwordHash = await bcrypt.hash(input.password, 12);
        const connection = await getPool().getConnection();
        try {
          await connection.beginTransaction();
          const userId = randomUUID();
          await connection.execute(
            "INSERT INTO users (id, email, password_hash, full_name, phone, address, role) VALUES (?, ?, ?, ?, ?, ?, 'customer')",
            [userId, input.email, passwordHash, input.name, input.phone, input.address]
          );
          await createSession(connection, userId, request, response);
          await connection.commit();
          return sendJson(response, 201, { user: { id: userId, email: input.email, full_name: input.name, phone: input.phone, address: input.address, role: "customer" } });
        } catch (error) {
          await connection.rollback();
          if (error.code === "ER_DUP_ENTRY") throw createHttpError(409, "An account with this email already exists.");
          throw error;
        } finally {
          connection.release();
        }
      }
      if (request.method === "POST" && url.pathname === "/api/auth/login") {
        await ensureSchema();
        const body = await readJson(request);
        const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
        const password = typeof body?.password === "string" ? body.password : "";
        if (!email || email.length > 254 || !password || Buffer.byteLength(password, "utf8") > 72) {
          throw createHttpError(400, "Please enter a valid email and password.");
        }
        const [users] = await getPool().execute(
          "SELECT id, email, full_name, phone, address, role, password_hash FROM users WHERE email = ? AND active = TRUE LIMIT 1",
          [email]
        );
        if (!users.length || !await bcrypt.compare(password, users[0].password_hash)) {
          throw createHttpError(401, "Email or password is incorrect.");
        }
        const user = users[0];
        await createSession(getPool(), user.id, request, response);
        return sendJson(response, 200, { user: { id: String(user.id), email: user.email, full_name: user.full_name, phone: user.phone, address: user.address || "", role: user.role || "customer" } });
      }
      if (request.method === "POST" && url.pathname === "/api/auth/logout") {
        const token = parseCookies(request.headers.cookie)[SESSION_COOKIE];
        if (token) {
          const hashHex = sessionTokenHash(token).toString("hex");
          const hadDemo = demoSessions.delete(hashHex);
          if (!hadDemo) {
            try { await getPool().execute("DELETE FROM sessions WHERE token_hash = ?", [sessionTokenHash(token)]); } catch (_) {}
          }
        }
        return sendJson(response, 200, { ok: true }, { "set-cookie": sessionCookie("", 0) });
      }
      if (request.method === "POST" && url.pathname === "/api/auth/demo") {
        if (!isDemoLoginAllowed()) {
          throw createHttpError(403, "Demo quick login is disabled.");
        }
        const body = await readJson(request);
        const role = body?.role;
        if (role !== "customer" && role !== "admin") {
          throw createHttpError(400, "Demo role must be 'customer' or 'admin'.");
        }
        try {
          await ensureSchema();
          const targetEmail = role === "admin"
            ? (process.env.ADMIN_EMAIL || "admin@dnt.vn").trim().toLowerCase()
            : (process.env.DEMO_CUSTOMER_EMAIL || "khachdemo@dnt.vn").trim().toLowerCase();
          const [users] = await getPool().execute(
            "SELECT id, email, full_name, phone, address, role FROM users WHERE email = ? AND active = TRUE LIMIT 1",
            [targetEmail]
          );
          if (!users.length) throw createHttpError(404, "Demo account not found.");
          const user = users[0];
          await createSession(getPool(), user.id, request, response);
          return sendJson(response, 200, {
            user: {
              id: String(user.id),
              email: user.email,
              full_name: user.full_name,
              phone: user.phone,
              address: user.address || "",
              role: user.role || role
            }
          });
        } catch (error) {
          if (error?.status === 400 || error?.status === 404) throw error;
          console.warn("Demo login falling back to in-memory demo store:", error?.message || error);
          const demoUser = { ...DEMO_ACCOUNTS[role] };
          issueDemoSession(demoUser, response);
          return sendJson(response, 200, { user: demoUser });
        }
      }
      if (request.method === "POST" && url.pathname === "/api/auth/recovery") {
        await readJson(request);
        throw createHttpError(501, "Password recovery is not available until an email delivery provider is configured.");
      }
      if (request.method === "POST" && url.pathname === "/api/orders") {
        const demoUser = findDemoSession(request);
        if (demoUser) {
          const body = await readJson(request);
          const validated = validateOrderRequest(body, demoUser);
          const discountMap = { 50: 500, 100: 0, 150: -200, 200: -400 };
          let subtotal = 0;
          const items = validated.map((item) => {
            const unitPrice = DEMO_UNIT_PRICES[item.name];
            if (!unitPrice || ![50, 100, 150, 200].includes(item.quantity) ||
                ![0, 80000].includes(item.paperAmount) || ![0, 120000, 180000].includes(item.finishAmount)) {
              throw createHttpError(400, "An order item is invalid.");
            }
            const lineTotal = item.quantity * (unitPrice + discountMap[item.quantity]) + item.paperAmount + item.finishAmount;
            subtotal += lineTotal;
            return { name: item.name, quantity: item.quantity, total: lineTotal, ...item.design };
          });
          const newOrder = {
            id: `SDY-${randomBytes(4).toString("hex").toUpperCase()}`,
            createdAt: new Date().toISOString(),
            userId: demoUser.id,
            name: body.name.trim(),
            phone: body.phone.trim(),
            email: body.email.trim().toLowerCase(),
            address: body.address.trim(),
            payment: "unconfigured",
            paymentStatus: "pending",
            orderStatus: "pending",
            adminNote: "",
            ...computeOrderTotals(subtotal),
            items
          };
          demoOrders.unshift(newOrder);
          return sendJson(response, 201, newOrder);
        }
        const user = await findSessionUser(request);
        const order = await createOrder(user, await readJson(request));
        return sendJson(response, 201, order);
      }
      if (request.method === "GET" && url.pathname === "/api/orders") {
        const demoUser = findDemoSession(request);
        if (demoUser) {
          return sendJson(response, 200, demoOrders.filter((o) => o.userId === demoUser.id));
        }
        const user = await findSessionUser(request);
        return sendJson(response, 200, await listOrders(user.id));
      }
      if (request.method === "GET" && url.pathname === "/api/admin/orders") {
        const demoUser = findDemoSession(request);
        if (demoUser) {
          if (demoUser.role !== "admin") throw createHttpError(403, "Admin permission required.");
          return sendJson(response, 200, demoOrders);
        }
        const user = await findSessionUser(request);
        if (user.role !== "admin") throw createHttpError(403, "Admin permission required.");
        return sendJson(response, 200, await listOrders(null));
      }
      if (request.method === "PATCH" && url.pathname.startsWith("/api/admin/orders/")) {
        const orderNumber = decodeURIComponent(url.pathname.slice("/api/admin/orders/".length)).trim();
        const body = await readJson(request);
        const validStatuses = ["pending", "printing", "shipping", "completed", "cancelled"];
        const orderStatus = validStatuses.includes(body?.orderStatus) ? body.orderStatus : "pending";
        const adminNote = typeof body?.adminNote === "string" ? body.adminNote.trim().slice(0, 500) : "";
        const demoUser = findDemoSession(request);
        if (demoUser) {
          if (demoUser.role !== "admin") throw createHttpError(403, "Admin permission required.");
          const target = demoOrders.find((o) => o.id === orderNumber);
          if (!target) throw createHttpError(404, "Order not found.");
          target.orderStatus = orderStatus;
          target.adminNote = adminNote;
          return sendJson(response, 200, { ok: true, id: orderNumber, orderStatus, adminNote });
        }
        const user = await findSessionUser(request);
        if (user.role !== "admin") throw createHttpError(403, "Admin permission required.");
        const [result] = await getPool().execute(
          "UPDATE orders SET order_status = ?, admin_note = ? WHERE order_number = ?",
          [orderStatus, adminNote, orderNumber]
        );
        if (!result.affectedRows) throw createHttpError(404, "Order not found.");
        return sendJson(response, 200, { ok: true, id: orderNumber, orderStatus, adminNote });
      }
      if (request.method === "GET" && url.pathname === "/api/chat") {
        const demoUser = findDemoSession(request);
        if (demoUser) {
          if (demoUser.role === "admin") {
            const targetUserId = url.searchParams.get("userId");
            const customerMsgs = demoChats.filter((m) => m.userId === DEMO_ACCOUNTS.customer.id);
            const last = customerMsgs[customerMsgs.length - 1];
            const threads = customerMsgs.length ? [{
              userId: DEMO_ACCOUNTS.customer.id,
              fullName: DEMO_ACCOUNTS.customer.full_name,
              email: DEMO_ACCOUNTS.customer.email,
              lastMessage: last.message,
              lastAt: last.createdAt
            }] : [];
            const messages = targetUserId ? demoChats.filter((m) => m.userId === targetUserId) : [];
            return sendJson(response, 200, { threads, messages });
          }
          return sendJson(response, 200, { messages: demoChats.filter((m) => m.userId === demoUser.id) });
        }
        const user = await findSessionUser(request);
        if (user.role === "admin") {
          const targetUserId = url.searchParams.get("userId");
          const [threads] = await getPool().execute(
            `SELECT u.id AS userId, u.full_name AS fullName, u.email,
                    (SELECT m2.message FROM chat_messages m2 WHERE m2.user_id = u.id ORDER BY m2.id DESC LIMIT 1) AS lastMessage,
                    (SELECT m3.created_at FROM chat_messages m3 WHERE m3.user_id = u.id ORDER BY m3.id DESC LIMIT 1) AS lastAt
             FROM users u
             WHERE u.role = 'customer' AND EXISTS (SELECT 1 FROM chat_messages cm WHERE cm.user_id = u.id)
             ORDER BY lastAt DESC`
          );
          let messages = [];
          if (targetUserId) {
            const [rows] = await getPool().execute(
              "SELECT id, user_id AS userId, sender_role AS senderRole, message, created_at AS createdAt FROM chat_messages WHERE user_id = ? ORDER BY id ASC LIMIT 200",
              [targetUserId]
            );
            messages = rows;
          }
          return sendJson(response, 200, { threads, messages });
        }
        const [rows] = await getPool().execute(
          "SELECT id, user_id AS userId, sender_role AS senderRole, message, created_at AS createdAt FROM chat_messages WHERE user_id = ? ORDER BY id ASC LIMIT 200",
          [user.id]
        );
        return sendJson(response, 200, { messages: rows });
      }
      if (request.method === "POST" && url.pathname === "/api/chat") {
        const demoUser = findDemoSession(request);
        if (demoUser) {
          const body = await readJson(request);
          const message = typeof body?.message === "string" ? body.message.trim().slice(0, 1000) : "";
          if (!message) throw createHttpError(400, "Message cannot be empty.");
          const targetUserId = demoUser.role === "admin" ? String(body?.targetUserId || "") : demoUser.id;
          if (!targetUserId) throw createHttpError(400, "Missing customer targetUserId.");
          demoChats.push({
            id: demoChats.length + 1,
            userId: targetUserId,
            senderRole: demoUser.role === "admin" ? "admin" : "customer",
            message,
            createdAt: new Date().toISOString()
          });
          return sendJson(response, 201, { ok: true });
        }
        const user = await findSessionUser(request);
        const body = await readJson(request);
        const message = typeof body?.message === "string" ? body.message.trim().slice(0, 1000) : "";
        if (!message) throw createHttpError(400, "Message cannot be empty.");
        const targetUserId = user.role === "admin" ? String(body?.targetUserId || "") : user.id;
        if (!targetUserId) throw createHttpError(400, "Missing customer targetUserId.");
        const senderRole = user.role === "admin" ? "admin" : "customer";
        await getPool().execute(
          "INSERT INTO chat_messages (user_id, sender_role, message) VALUES (?, ?, ?)",
          [targetUserId, senderRole, message]
        );
        return sendJson(response, 201, { ok: true });
      }
      if (url.pathname.startsWith("/api/")) return sendJson(response, 404, { error: "Not found." });

      const requestedPath = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
      const filePath = resolve(root, `.${requestedPath}`);
      if (filePath !== root && !filePath.startsWith(`${root}${sep}`)) return sendJson(response, 404, { error: "Not found." });
      const info = await stat(filePath).catch(() => null);
      if (!info?.isFile()) return sendJson(response, 404, { error: "Not found." });
      response.writeHead(200, {
        "content-type": mimeTypes[extname(filePath)] || "application/octet-stream",
        "cache-control": extname(filePath) === ".html" ? "no-cache" : "public, max-age=3600"
      });
      return createReadStream(filePath).pipe(response);
    } catch (error) {
      const status = Number.isInteger(error.status) ? error.status : 500;
      if (status >= 500) console.error("Request failed:", error.message);
      return sendJson(response, status, { error: status >= 500 ? "The request could not be completed." : error.message });
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || "0.0.0.0";
  createServer().listen(port, host, () => console.log(`Save Your Day listening at http://${host}:${port}`));
}
