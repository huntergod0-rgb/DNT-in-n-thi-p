(function () {
  if (window.location.protocol !== "file:") return;
  const SESSION_KEY = "dntLocalDemoSession";
  const ORDERS_KEY = "dntLocalDemoOrders";
  const CHAT_KEY = "dntLocalDemoChat";
  const DEMO_USERS = {
    customer: { id: "demo-customer", email: "khachdemo@dnt.vn", full_name: "Nguyễn Minh Anh (Demo)", phone: "0903456789", address: "123 Nguyễn Văn Cừ, P.4, Q.5, TP.HCM", role: "customer" },
    admin: { id: "demo-admin", email: "admin@dnt.vn", full_name: "Quản lý DNT (Demo)", phone: "0900000000", address: "Xưởng thiết kế & in ấn DNT", role: "admin" }
  };
  const UNIT_PRICES = {
    "Thiệp hoa mẫu đơn – Peony": 3200, "Thiệp cưới tối giản – Lumi": 2500, "Thiệp vintage – Rosé": 3500,
    "Thiệp cưới thanh lịch – Élan": 3000, "Thiệp sinh nhật – Confetti": 2200, "Thiệp thôi nôi – Little Star": 2400, "Thiệp khai trương – Bloom": 2800
  };
  function seedIfEmpty() {
    if (!localStorage.getItem(ORDERS_KEY)) {
      localStorage.setItem(ORDERS_KEY, JSON.stringify([{
        id: "SDY-9F4A21B0", createdAt: new Date(Date.now() - 172800000).toISOString(), userId: "demo-customer",
        name: DEMO_USERS.customer.full_name, phone: DEMO_USERS.customer.phone, email: DEMO_USERS.customer.email, address: DEMO_USERS.customer.address,
        payment: "bank_transfer", paymentStatus: "pending", orderStatus: "printing",
        adminNote: "Xưởng đã duyệt mẫu thiết kế và đang in trên giấy Canson 300gsm.",
        subtotal: 320000, shippingFee: 30000, vatAmount: 25600, total: 375600,
        items: [{ name: "Thiệp hoa mẫu đơn – Peony", quantity: 100, total: 320000, coupleName: "Minh Anh & Quốc Bảo" }]
      }]));
    }
    if (!localStorage.getItem(CHAT_KEY)) {
      localStorage.setItem(CHAT_KEY, JSON.stringify([
        { id: 1, userId: "demo-customer", senderRole: "customer", message: "Xin chào DNT, mình muốn hỏi tiến độ đơn hàng SDY-9F4A21B0 ạ.", createdAt: new Date(Date.now() - 3600000).toISOString() },
        { id: 2, userId: "demo-customer", senderRole: "admin", message: "Chào bạn! Đơn của bạn đã xong phần kiểm tra file và đang in tại xưởng DNT nhé.", createdAt: new Date(Date.now() - 1800000).toISOString() }
      ]));
    }
  }
  function readJsonStorage(key, fallback) { try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : fallback; } catch (_) { return fallback; } }
  function jsonResponse(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8" } }); }
  seedIfEmpty();
  window.DntLocalDemo = { isFileMode() { return window.location.protocol === "file:"; } };
  const nativeFetch = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = async function (input, init = {}) {
    const rawUrl = typeof input === "string" ? input : (input?.url || "");
    let pathname = rawUrl, search = "";
    try { const p = new URL(rawUrl, window.location.href); pathname = p.pathname; search = p.search; } catch (_) {}
    const idxApi = pathname.indexOf("/api/");
    if (idxApi === -1) return nativeFetch ? nativeFetch(input, init) : jsonResponse({ error: "Offline" }, 404);
    const apiPath = pathname.slice(idxApi), method = String(init.method || "GET").toUpperCase();
    let body = {};
    if (typeof init.body === "string" && init.body) { try { body = JSON.parse(init.body); } catch (_) { body = {}; } }
    if (apiPath === "/api/auth/session" && method === "GET") return jsonResponse({ user: readJsonStorage(SESSION_KEY, null) });
    if (apiPath === "/api/auth/demo" && method === "POST") {
      const role = body.role === "admin" ? "admin" : body.role === "customer" ? "customer" : "";
      if (!role) return jsonResponse({ error: "Vai trò Demo không hợp lệ." }, 400);
      seedIfEmpty();
      const user = DEMO_USERS[role];
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
      return jsonResponse({ user });
    }
    if (apiPath === "/api/auth/logout" && method === "POST") { localStorage.removeItem(SESSION_KEY); return jsonResponse({ ok: true }); }
    if (apiPath === "/api/orders" && method === "GET") {
      const u = readJsonStorage(SESSION_KEY, null);
      return u ? jsonResponse(readJsonStorage(ORDERS_KEY, [])) : jsonResponse({ error: "Please sign in to continue." }, 401);
    }
    if (apiPath === "/api/orders" && method === "POST") {
      const u = readJsonStorage(SESSION_KEY, null);
      if (!u) return jsonResponse({ error: "Please sign in to continue." }, 401);
      const discount = { 50: 500, 100: 0, 150: -200, 200: -400 };
      const items = (body.items || []).map((item) => {
        const unit = UNIT_PRICES[item.name] || 3000, qty = Number(item.quantity || 100), adj = discount[qty] ?? 0;
        return { name: item.name, quantity: qty, total: qty * (unit + adj) + Number(item.paperAmount || 0) + Number(item.finishAmount || 0), coupleName: item.coupleName || "" };
      });
      const subtotal = items.reduce((s, i) => s + i.total, 0), shippingFee = subtotal > 0 ? 30000 : 0, vatAmount = Math.round(subtotal * 0.08);
      const newOrder = { id: "SDY-" + Math.random().toString(16).slice(2, 10).toUpperCase(), createdAt: new Date().toISOString(), userId: u.id, name: body.name || u.full_name, phone: body.phone || u.phone, email: body.email || u.email, address: body.address || u.address, payment: "bank_transfer", paymentStatus: "pending", orderStatus: "pending", adminNote: "", subtotal, shippingFee, vatAmount, total: subtotal + shippingFee + vatAmount, items };
      const orders = readJsonStorage(ORDERS_KEY, []); orders.unshift(newOrder); localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
      return jsonResponse(newOrder, 201);
    }
    if (apiPath === "/api/admin/orders" && method === "GET") {
      const u = readJsonStorage(SESSION_KEY, null);
      return (!u || u.role !== "admin") ? jsonResponse({ error: "Admin permission required." }, 403) : jsonResponse(readJsonStorage(ORDERS_KEY, []));
    }
    if (apiPath.startsWith("/api/admin/orders/") && method === "PATCH") {
      const u = readJsonStorage(SESSION_KEY, null);
      if (!u || u.role !== "admin") return jsonResponse({ error: "Admin permission required." }, 403);
      const orderId = decodeURIComponent(apiPath.slice("/api/admin/orders/".length)).trim();
      const orders = readJsonStorage(ORDERS_KEY, []), idx = orders.findIndex((o) => o.id === orderId);
      if (idx === -1) return jsonResponse({ error: "Order not found." }, 404);
      if (body.orderStatus) orders[idx].orderStatus = body.orderStatus;
      if (typeof body.adminNote === "string") orders[idx].adminNote = body.adminNote;
      localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
      return jsonResponse(orders[idx]);
    }
    if (apiPath === "/api/chat" && method === "GET") {
      const u = readJsonStorage(SESSION_KEY, null);
      if (!u) return jsonResponse({ error: "Please sign in to continue." }, 401);
      const all = readJsonStorage(CHAT_KEY, []);
      if (u.role === "admin") {
        const uid = new URLSearchParams(search).get("userId") || "demo-customer";
        const msgs = all.filter((m) => m.userId === uid);
        return jsonResponse({ threads: [{ userId: "demo-customer", fullName: DEMO_USERS.customer.full_name, email: DEMO_USERS.customer.email, lastMessage: msgs[msgs.length - 1]?.message || "" }], messages: msgs });
      }
      return jsonResponse({ messages: all.filter((m) => m.userId === u.id) });
    }
    if (apiPath === "/api/chat" && method === "POST") {
      const u = readJsonStorage(SESSION_KEY, null);
      if (!u) return jsonResponse({ error: "Please sign in to continue." }, 401);
      const text = String(body.message || "").trim();
      if (!text) return jsonResponse({ error: "Message is required." }, 400);
      const all = readJsonStorage(CHAT_KEY, []);
      all.push({ id: all.length + 1, userId: u.role === "admin" ? (body.targetUserId || "demo-customer") : u.id, senderRole: u.role === "admin" ? "admin" : "customer", message: text, createdAt: new Date().toISOString() });
      localStorage.setItem(CHAT_KEY, JSON.stringify(all));
      return jsonResponse({ ok: true }, 201);
    }
    return jsonResponse({ error: "Not available in local file demo mode." }, 404);
  };
})();
