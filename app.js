const app = document.querySelector("#app");
const loadingScreen = document.querySelector("#loadingScreen");
const toast = document.querySelector("#toast");
let cart = JSON.parse(localStorage.getItem("eclatCart") || "[]");
let saved = JSON.parse(localStorage.getItem("eclatSaved") || "[]");
sessionStorage.removeItem("sydAuthSession");
let currentSession = null;
let currentUser = "";
let orders = [];
let ordersLoaded = false;
let ordersLoading = false;
let ordersLoadError = false;
let selectedProduct;
let activeDraft = null;
let activeStyleFilter = "all";
let activeOccasionFilter = "all";
let savedFilter = "all";
let productViews = JSON.parse(localStorage.getItem("eclatProductViews") || "{}");

const products = [
  { name: "Thiệp hoa mẫu đơn – Peony", category: "floral", occasion: "wedding", style: "Đám cưới / Hoa mẫu đơn", price: "Từ 3.200đ", unitPrice: 3200, initials: "M & A", color: "#bf7f8e" },
  { name: "Thiệp cưới tối giản – Lumi", category: "minimal", occasion: "wedding", style: "Đám cưới / Tối giản", price: "Từ 2.500đ", unitPrice: 2500, initials: "H & L", color: "#b89a78" },
  { name: "Thiệp vintage – Rosé", category: "classic", occasion: "wedding", style: "Đám cưới / Cổ điển", price: "Từ 3.500đ", unitPrice: 3500, initials: "T & N", color: "#b87979" },
  { name: "Thiệp cưới thanh lịch – Élan", category: "classic", occasion: "wedding", style: "Đám cưới / Thanh lịch", price: "Từ 3.000đ", unitPrice: 3000, initials: "A & K", color: "#987d9d" },
  { name: "Thiệp sinh nhật – Confetti", category: "floral", occasion: "birthday", style: "Sinh nhật / Rực rỡ", price: "Từ 2.200đ", unitPrice: 2200, initials: "HAPPY", color: "#c98678" },
  { name: "Thiệp thôi nôi – Little Star", category: "minimal", occasion: "baby", style: "Thôi nôi / Dịu dàng", price: "Từ 2.400đ", unitPrice: 2400, initials: "1 YEAR", color: "#91a89b" },
  { name: "Thiệp khai trương – Bloom", category: "classic", occasion: "opening", style: "Khai trương / Trang trọng", price: "Từ 2.800đ", unitPrice: 2800, initials: "OPEN", color: "#b99a69" }
];
selectedProduct = products[0];

function recordProductView(product) {
  if (!product?.name) return;
  productViews[product.name] = (productViews[product.name] || 0) + 1;
  localStorage.setItem("eclatProductViews", JSON.stringify(productViews));
}

function hexToRgb(hex) {
  const clean = String(hex || "").replace("#", "");
  if (clean.length !== 6) return null;
  const num = Number.parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function isSimilarColor(hexA, hexB) {
  if (!hexA || !hexB) return false;
  if (hexA.toLowerCase() === hexB.toLowerCase()) return true;
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return false;
  const distance = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return distance < 55;
}

function getRecommendedProducts(baseProduct = null, limit = 4) {
  if (baseProduct) {
    return products
      .filter((p) => p.name !== baseProduct.name)
      .map((p) => {
        let score = 0;
        if (p.occasion === baseProduct.occasion) score += 3;
        if (p.category === baseProduct.category) score += 2;
        if (isSimilarColor(p.color, baseProduct.color)) score += 2;
        score += (productViews[p.name] || 0) * 0.25;
        return { product: p, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((item) => item.product);
  }

  const totalViews = Object.values(productViews).reduce((sum, count) => sum + count, 0);
  if (!totalViews) return [];

  const occasionAffinity = {};
  const categoryAffinity = {};
  const viewedProducts = [];
  for (const p of products) {
    const count = productViews[p.name] || 0;
    if (count > 0) {
      occasionAffinity[p.occasion] = (occasionAffinity[p.occasion] || 0) + count;
      categoryAffinity[p.category] = (categoryAffinity[p.category] || 0) + count;
      viewedProducts.push({ product: p, count });
    }
  }

  return products
    .map((p) => {
      let score = (occasionAffinity[p.occasion] || 0) * 3 + (categoryAffinity[p.category] || 0) * 2;
      for (const viewed of viewedProducts) {
        if (isSimilarColor(p.color, viewed.product.color)) score += viewed.count * 2;
      }
      score += (productViews[p.name] || 0) * 0.5;
      return { product: p, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.product);
}

function renderProductCard(product, index = 0) {
  return `
    <article class="product-card" data-name="${escapeHtml(product.name)}" data-index="${index}" data-search="${escapeHtml(`${product.name} ${product.style}`.toLowerCase())}">
      <div class="product-image"><div class="mini-card" style="color:${product.color}"><small>${escapeHtml(product.style.toUpperCase())}</small><strong>${escapeHtml(product.initials)}</strong><small>12 · 12 · 2026</small></div></div>
      <div class="product-info"><div><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.style)}</p></div><strong>${escapeHtml(product.price)}</strong></div>
    </article>
  `;
}

function recommendationsSection(baseProduct, heading, subtitle) {
  const items = getRecommendedProducts(baseProduct, 4);
  if (!items.length) return "";
  return `
    <section class="recommendations-section">
      <div class="section-heading">
        <div><p class="eyebrow">GỢI Ý</p><h2>${escapeHtml(heading)}</h2><p class="muted-copy">${escapeHtml(subtitle)}</p></div>
      </div>
      <div class="product-grid">
        ${items.map((product, index) => renderProductCard(product, index)).join("")}
      </div>
    </section>
  `;
}

function formatVnd(value) {
  return new Intl.NumberFormat("vi-VN").format(value) + "đ";
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2200);
}

async function copyText(text, successMessage) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const field = document.createElement("textarea");
      field.value = text;
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.append(field);
      field.select();
      const copied = document.execCommand("copy");
      field.remove();
      if (!copied) throw new Error("Clipboard copy was rejected.");
    }
    showToast(successMessage);
  } catch (error) {
    showToast("Không thể sao chép. Vui lòng chọn và sao chép thủ công.");
    console.error("Clipboard copy failed:", error);
  }
}

function navigate(route) {
  window.location.hash = route;
}

function routeName() {
  const hash = window.location.hash.replace("#", "") || "home";
  return hash.includes("/") ? hash.split("/")[0] : hash;
}

function loadingRoute(render) {
  loadingScreen.classList.remove("done");
  window.setTimeout(() => {
    try {
      render();
    } finally {
      loadingScreen.classList.add("done");
    }
  }, 420);
}

function updateHeader() {
  document.querySelector("#cartCount").textContent = cart.length;
  const accountButton = document.querySelector("#accountButton");
  if (accountButton) {
    accountButton.title = currentUser ? "Tài khoản của tôi" : "Đăng nhập";
    accountButton.setAttribute("aria-label", currentUser ? "Tài khoản khách hàng" : "Đăng nhập khách hàng");
  }
  const accountLink = document.querySelector("#accountNavLink");
  const registerLink = document.querySelector("#registerNavLink");
  const cartButton = document.querySelector("#cartButton");
  if (accountLink) {
    accountLink.hidden = Boolean(currentUser);
  }
  if (registerLink) registerLink.hidden = Boolean(currentUser);
  if (cartButton) cartButton.hidden = !currentUser;
  document.querySelectorAll("#mainNav a").forEach((link) => {
    link.classList.toggle("active", link.getAttribute("href") === "#" + routeName());
  });
}

function footerPage() {
  return `<footer class="site-footer"><a class="brand" href="#home"><span class="brand-mark">DNT</span><span>DNT</span></a><p>Dễ dàng · nhanh chóng · theo phong cách của bạn</p><nav aria-label="Điều hướng cuối trang"><a href="#home">Trang chủ</a><a href="#designer">Tạo thiệp</a><a href="#collections">Mẫu thiệp</a><a href="#saved">Thiệp đã lưu</a><a href="#cart">Giỏ hàng</a><a href="#checkout">Thanh toán</a><a href="#guide">Hướng dẫn</a></nav><small>© DNT</small></footer>`;
}

function homePage() {
  return `
    <section class="hero">
      <div class="hero-copy">
        <p class="eyebrow">SAVE YOUR DAY</p>
        <h1>Chọn thiệp <em>cho ngày đặc biệt</em></h1>
        <p class="hero-text">Hàng trăm mẫu thiệp thiết kế sẵn, dễ dàng tùy chỉnh theo phong cách của bạn.</p>
        <div class="hero-actions">
          <a class="primary-button" href="#designer">Bắt đầu thiết kế</a>
          <a class="text-button" href="#collections">Xem mẫu thiệp <span>→</span></a>
        </div>
        <div class="occasion-links" aria-label="Danh mục thiệp">
          <a href="#collections" data-occasion="wedding">Đám cưới</a>
          <a href="#collections" data-occasion="birthday">Sinh nhật</a>
          <a href="#collections" data-occasion="baby">Thôi nôi</a>
          <a href="#collections" data-occasion="opening">Khai trương</a>
        </div>
      </div>
      <div class="hero-art" aria-label="Mẫu thiệp cưới">
        <div class="hero-circle"></div>
        <div class="invite-card hero-card-back"><span>Save</span><small>YOUR DAY</small></div>
        <div class="invite-card hero-card-front">
          <small>THIỆP MỜI</small><strong>Minh <i>&</i> An</strong>
          <span>Trân trọng kính mời</span><b>12 · 12 · 2026</b>
        </div>
      </div>
    </section>
    <section class="catalog-section" id="collections">
      ${catalogContent("all")}
    </section>
  `;
}

function catalogContent(filter = "all") {
  const visible = products.filter((product) =>
    (filter === "all" || product.category === filter) &&
    (activeOccasionFilter === "all" || product.occasion === activeOccasionFilter)
  );
  return `
    <div class="section-heading">
      <div><p class="eyebrow">MẪU THIỆP</p><h2>${activeOccasionFilter === "all" ? "Hàng trăm mẫu thiệp" : ({wedding:"Thiệp đám cưới",birthday:"Thiệp sinh nhật",baby:"Thiệp thôi nôi",opening:"Thiệp khai trương"})[activeOccasionFilter]}</h2></div>
      <div class="filters" role="group" aria-label="Lọc mẫu thiệp">
        ${["all","floral","minimal","classic"].map((item) => `<button class="filter ${item === filter ? "active" : ""}" type="button" data-filter="${item}">${({all:"Tất cả",floral:"Hoa lá",minimal:"Tối giản",classic:"Cổ điển"})[item]}</button>`).join("")}
      </div>
    </div>
    <div class="catalog-tools">
      <div class="occasion-filters" role="group" aria-label="Danh mục thiệp">
        ${[["all","Tất cả"],["wedding","Đám cưới"],["birthday","Sinh nhật"],["baby","Thôi nôi"],["opening","Khai trương"]].map(([value,label]) => `<button class="occasion-filter ${value === activeOccasionFilter ? "active" : ""}" type="button" data-occasion-filter="${value}">${label}</button>`).join("")}
      </div>
      <label class="catalog-search"><span class="sr-only">Tìm kiếm mẫu thiệp</span><input id="templateSearch" type="search" placeholder="Tìm kiếm mẫu thiệp..." /><span aria-hidden="true">⌕</span></label>
    </div>
    <div class="product-grid">
      ${visible.map((product, index) => renderProductCard(product, index)).join("")}
    </div>
    ${recommendationsSection(null, "Gợi ý dành cho bạn", "Dựa trên màu sắc, thiết kế và chủ đề bạn đã xem")}
  `;
}

function collectionsPage() {
  return `<section class="page"><div class="page-heading"><p class="eyebrow">SAVE YOUR DAY</p><h1>Mẫu thiệp</h1><p>Hàng trăm mẫu thiệp thiết kế sẵn, dễ dàng tùy chỉnh theo phong cách của bạn.</p></div><section class="catalog-section">${catalogContent(activeStyleFilter)}</section></section>`;
}

function designerPage() {
  const designName = activeDraft?.name || "Minh & An";
  const designText = activeDraft?.inviteText || "Trân trọng kính mời";
  const designDate = activeDraft?.date || "12 . 12 . 2026";
  const designFont = activeDraft?.font || "script";
  const designColor = /^#[0-9a-f]{6}$/i.test(activeDraft?.color || "") ? activeDraft.color : selectedProduct.color;
  const designBackground = /^#[0-9a-f]{6}$/i.test(activeDraft?.background || "") ? activeDraft.background : "#fffefa";
  const designIcon = ["✿", "♡", "❀", "✦", "none"].includes(activeDraft?.icon) ? activeDraft.icon : "✿";
  const designSize = ["portrait", "classic", "square"].includes(activeDraft?.size) ? activeDraft.size : "portrait";
  return `
    <section class="page">
      <div class="page-heading"><p class="eyebrow">SAVE YOUR DAY</p><h1>Tạo thiệp</h1><p>Dễ dàng · nhanh chóng · theo phong cách của bạn</p></div>
      <section class="designer-section">
        <div class="designer-panel">
          <div class="designer-heading"><p class="eyebrow">CÔNG CỤ THIẾT KẾ</p><h2>Tùy chỉnh thiệp</h2></div>
          <div class="designer-tools" role="tablist" aria-label="Công cụ thiết kế">
            <button type="button" class="designer-tool active" role="tab" aria-selected="true" data-editor-tab="content">Nội dung</button>
            <button type="button" class="designer-tool" role="tab" aria-selected="false" data-editor-tab="style">Văn bản</button>
            <button type="button" class="designer-tool" role="tab" aria-selected="false" data-editor-tab="image">Hình ảnh</button>
            <button type="button" class="designer-tool" role="tab" aria-selected="false" data-editor-tab="background">Icon / Nền</button>
            <button type="button" class="designer-tool" role="tab" aria-selected="false" data-editor-tab="size">Kích thước</button>
          </div>
          <div class="editor-controls">
            <div class="editor-panel active" data-editor-panel="content">
              <label>Tên cô dâu - chú rể<input id="coupleName" value="${escapeHtml(designName)}" maxlength="28" /></label>
              <label>Nội dung<input id="inviteText" value="${escapeHtml(designText)}" maxlength="60" /></label>
              <label>Ngày tổ chức<input id="eventDate" value="${escapeHtml(designDate)}" maxlength="24" /></label>
            </div>
            <div class="editor-panel" data-editor-panel="style">
              <label>Font chữ<select id="fontChoice"><option value="script" ${designFont === "script" ? "selected" : ""}>Chữ viết</option><option value="serif" ${designFont === "serif" ? "selected" : ""}>Thanh lịch</option><option value="sans" ${designFont === "sans" ? "selected" : ""}>Hiện đại</option></select></label>
              <div class="editor-color"><span>Màu chữ</span><div class="swatches">
                <button class="swatch ${designColor === "#bf7f8e" ? "active" : ""}" style="--swatch:#bf7f8e" data-color="#bf7f8e" type="button" aria-label="Hồng phấn"></button>
                <button class="swatch ${designColor === "#b89a78" ? "active" : ""}" style="--swatch:#b89a78" data-color="#b89a78" type="button" aria-label="Nâu vàng"></button>
                <button class="swatch ${designColor === "#b87979" ? "active" : ""}" style="--swatch:#b87979" data-color="#b87979" type="button" aria-label="Hồng đất"></button>
                <button class="swatch ${designColor === "#987d9d" ? "active" : ""}" style="--swatch:#987d9d" data-color="#987d9d" type="button" aria-label="Tím khói"></button>
                <button class="swatch ${designColor === "#c98678" ? "active" : ""}" style="--swatch:#c98678" data-color="#c98678" type="button" aria-label="Cam đất"></button>
                <button class="swatch ${designColor === "#91a89b" ? "active" : ""}" style="--swatch:#91a89b" data-color="#91a89b" type="button" aria-label="Xanh sage"></button>
                <button class="swatch ${designColor === "#b99a69" ? "active" : ""}" style="--swatch:#b99a69" data-color="#b99a69" type="button" aria-label="Vàng champagne"></button>
              </div></div>
            </div>
            <div class="editor-panel" data-editor-panel="image">
              <label>Thêm hình ảnh<input id="imageUpload" type="file" accept="image/*" /></label>
              <p class="muted-copy">Ảnh được hiển thị trong bản xem trước của thiệp.</p>
            </div>
            <div class="editor-panel" data-editor-panel="background">
              <label>Icon trang trí<select id="iconChoice"><option value="✿" ${designIcon === "✿" ? "selected" : ""}>Hoa</option><option value="♡" ${designIcon === "♡" ? "selected" : ""}>Trái tim</option><option value="❀" ${designIcon === "❀" ? "selected" : ""}>Hoa lá</option><option value="✦" ${designIcon === "✦" ? "selected" : ""}>Ngôi sao</option><option value="none" ${designIcon === "none" ? "selected" : ""}>Không dùng icon</option></select></label>
              <label>Nền thiệp<select id="backgroundChoice"><option value="#fffefa" ${designBackground === "#fffefa" ? "selected" : ""}>Trắng kem</option><option value="#fff3f4" ${designBackground === "#fff3f4" ? "selected" : ""}>Hồng phấn</option><option value="#f1f3eb" ${designBackground === "#f1f3eb" ? "selected" : ""}>Xanh lá nhạt</option></select></label>
            </div>
            <div class="editor-panel" data-editor-panel="size">
              <label>Kích thước<select id="cardSize"><option value="portrait" ${designSize === "portrait" ? "selected" : ""}>10 × 15 cm · Đứng</option><option value="classic" ${designSize === "classic" ? "selected" : ""}>15 × 10 cm · Ngang</option><option value="square" ${designSize === "square" ? "selected" : ""}>15 × 15 cm · Vuông</option></select></label>
            </div>
          </div>
        </div>
        <div class="preview-panel">
          <div class="preview-toolbar"><span>Mặt trước</span><div class="zoom-controls"><button type="button" id="zoomOut">−</button><span id="zoomLabel">100%</span><button type="button" id="zoomIn">+</button></div></div>
          <div class="card-preview-wrap"><div class="card-preview ${designSize}" id="cardPreview" style="color:${designColor};background-color:${designBackground};--card-icon:'${designIcon === "none" ? "" : designIcon}'"><small>SAVE YOUR DAY</small><strong id="previewName">${escapeHtml(designName)}</strong><span id="previewText">${escapeHtml(designText)}</span><b id="previewDate">${escapeHtml(designDate)}</b><img class="uploaded-card-image" id="uploadedCardImage" alt="" hidden /></div></div>
          <div class="preview-actions"><button class="ghost-button" type="button" id="previewDesign">Xem trước</button><button class="ghost-button" type="button" id="downloadDesign">Tải về</button></div>
          <dialog class="design-preview-dialog" id="previewDialog"><button class="preview-dialog-close" type="button" id="closePreview" aria-label="Đóng">×</button><div class="preview-modal-content"></div></dialog>
        </div>
        <aside class="order-panel">
          <p class="eyebrow">MẪU THIỆP</p><h3>${selectedProduct.name}</h3>
          <label>Số lượng<select id="quantity"><option value="50">50 thiệp</option><option value="100" selected>100 thiệp</option><option value="150">150 thiệp</option><option value="200">200 thiệp</option></select></label>
          <label>Chất liệu<select id="paper"><option value="0">Canson 300gsm</option><option value="80000">Giấy mỹ thuật +80.000đ</option></select></label>
          <label>Hoàn thiện<select id="finish"><option value="0">Phủ mờ</option><option value="120000">Ép kim +120.000đ</option><option value="180000">Ép nhũ +180.000đ</option></select></label>
          <div class="price-line"><span>Tổng dự kiến</span><strong id="totalPrice">690.000đ</strong></div>
          <button class="add-cart-button" type="button" id="addCart">Thêm vào giỏ hàng</button>
          <button class="ghost-button" type="button" id="saveDesign" style="width:100%;margin-top:10px">Lưu thiệp</button>
        </aside>
      </section>
      ${recommendationsSection(selectedProduct, "Mẫu thiệp tương tự", "Các thiết kế có cùng chủ đề, phong cách hoặc màu sắc")}
    </section>`;
}

function guidePage() {
  return `<section class="page"><div class="page-heading"><p class="eyebrow">SAVE YOUR DAY</p><h1>Hướng Dẫn Sử Dụng</h1><p>Hàng trăm mẫu thiệp thiết kế sẵn, dễ dàng tùy chỉnh theo phong cách của bạn.</p></div><section class="how-section"><div class="steps"><article><span>01</span><h3>Bắt đầu thiết kế</h3><p>Nhấn nút tạo thiệp trên thanh menu để bắt đầu sáng tạo thiệp của bạn.</p><a class="text-button" href="#designer">Bắt đầu thiết kế</a></article><article><span>02</span><h3>Chọn mẫu và tùy chỉnh</h3><p>Chọn mẫu thiệp yêu thích, sau đó chỉnh sửa văn bản, hình ảnh, màu sắc theo ý thích.</p><a class="text-button" href="#collections">Chọn mẫu</a></article><article><span>03</span><h3>Lưu và đặt hàng</h3><p>Sau khi hoàn tất, nhấn “Lưu thiệp” hoặc “Thêm vào giỏ hàng” để tiếp tục thanh toán.</p><a class="text-button" href="#cart">Lưu và đặt hàng</a></article></div><p class="auth-note" style="text-align:center;margin-top:24px;font-style:italic">Choose your love and love your choice</p></section></section>`;
}

function chatboxPage() {
  return `
    <section class="page">
      <div class="page-heading">
        <p class="eyebrow">SAVE YOUR DAY · DNT</p>
        <h1>Chat Cùng Trợ Lý</h1>
        <p>Hàng trăm mẫu thiệp thiết kế sẵn, dễ dàng tùy chỉnh theo phong cách của bạn</p>
      </div>
      <section class="chatbox-shell">
        <div class="chatbox-messages" id="chatboxMessages">
          <div class="chat-bubble bot">
            <span class="chat-avatar">DNT</span>
            <div class="chat-text">Xin chào! Mình là trợ lý của <strong>DNT</strong>. Bạn cần mình hỗ trợ gì hôm nay?</div>
          </div>
        </div>
        <div class="chat-quick-replies">
          <button type="button" class="chat-chip" data-chat-prompt="Hướng dẫn thiết kế">Hướng dẫn thiết kế</button>
          <button type="button" class="chat-chip" data-chat-prompt="Theo dõi đơn hàng">Theo dõi đơn hàng</button>
          <button type="button" class="chat-chip" data-chat-prompt="Câu hỏi khác">Câu hỏi khác</button>
        </div>
        <form class="chatbox-form" id="chatboxForm">
          <input id="chatboxInput" type="text" placeholder="Nhập câu hỏi của bạn..." autocomplete="off" required />
          <button class="primary-button" type="submit">Gửi</button>
        </form>
      </section>
    </section>
  `;
}

function authPage(mode) {
  const recovery = mode === "recovery";
  const register = mode === "register";
  const reset = mode === "reset";
  const title = recovery ? "Khôi phục mật khẩu" : register ? "Tạo tài khoản" : reset ? "Đặt mật khẩu mới" : "Đăng nhập";
  const subtitle = recovery ? "Nhập email để nhận liên kết đặt lại mật khẩu." : register ? "Tạo tài khoản để lưu và quản lý thiệp mời." : reset ? "Chọn mật khẩu mới cho tài khoản của bạn." : "Đăng nhập để tiếp tục thiết kế thiệp theo phong cách của bạn.";
  return `<section class="auth-layout"><div class="auth-art"><div class="mini-card"><small>SAVE YOUR DAY</small><strong>M &amp; A</strong><small>12 · 12 · 2026</small></div></div><div class="auth-card"><p class="eyebrow">SAVE YOUR DAY</p><h1>${title}</h1><p>${subtitle}</p>
    <form id="authForm" data-mode="${mode}">
      ${register ? `<label class="form-field">Họ và tên<input id="authName" type="text" required autocomplete="name" placeholder="Nguyễn Văn A" /></label>` : ""}
      ${reset ? "" : `<label class="form-field">Email<input id="authEmail" type="email" required autocomplete="email" placeholder="ban@example.com" /></label>`}
      ${register ? `<label class="form-field">Số điện thoại<input id="authPhone" type="tel" pattern="[0-9+() .-]{9,18}" autocomplete="tel" placeholder="0901 234 567" /></label>` : ""}
      ${reset ? `<label class="form-field">Mật khẩu mới<input id="authPassword" type="password" required minlength="8" autocomplete="new-password" placeholder="Tối thiểu 8 ký tự" /></label><label class="form-field">Xác nhận mật khẩu<input id="authConfirmPassword" type="password" required minlength="8" autocomplete="new-password" /></label>` : !recovery ? `<label class="form-field">Mật khẩu<input id="authPassword" type="password" required minlength="8" autocomplete="${register ? "new-password" : "current-password"}" placeholder="Tối thiểu 8 ký tự" /></label>` : ""}
      ${register ? `<label class="form-field">Xác nhận mật khẩu<input id="authConfirmPassword" type="password" required minlength="8" autocomplete="new-password" placeholder="Nhập lại mật khẩu" /></label>` : ""}
      ${!recovery && !register && !reset ? `<div class="form-options"><span></span><a href="#recovery">Quên mật khẩu?</a></div>` : ""}
      <button class="primary-button" type="submit" id="authSubmit">${recovery ? "Gửi liên kết đặt lại" : reset ? "Cập nhật mật khẩu" : register ? "Đăng ký" : "Đăng nhập"}</button>
    </form>
    ${register ? `<p class="switch">Đã có tài khoản? <a href="#login">Đăng nhập</a></p>` : recovery || reset ? `<p class="switch">Bạn đã nhớ mật khẩu? <a href="#login">Đăng nhập ngay</a></p>` : `<p class="switch">Chưa có tài khoản? <a href="#register">Đăng ký</a></p>`}
    <p class="auth-note">${recovery ? "Chức năng đặt lại mật khẩu cần cấu hình nhà cung cấp gửi email." : "Tài khoản được lưu an toàn trên máy chủ MySQL. Google/Facebook cần cấu hình OAuth riêng."}</p>
  </div></section>`;
}

function authPopupPage(mode) {
  const register = mode === "register";
  return `<section class="auth-popup">
    <p class="eyebrow">SAVE YOUR DAY</p>
    <h2 id="authDialogTitle">${register ? "Tạo tài khoản" : "Chào mừng trở lại"}</h2>
    <p class="auth-popup-subtitle">${register ? "Lưu mẫu thiệp và quản lý đơn hàng của bạn." : "Đăng nhập để tiếp tục với những mẫu thiệp yêu thích."}</p>
    <div class="auth-mode-switch" role="tablist" aria-label="Chọn đăng nhập hoặc đăng ký">
      <button type="button" role="tab" data-auth-mode="login" aria-selected="${!register}">Đăng nhập</button>
      <button type="button" role="tab" data-auth-mode="register" aria-selected="${register}">Đăng ký</button>
    </div>
    <div class="auth-social-buttons">
      <button type="button" class="auth-social-button" data-social-provider="google"><span class="google-mark" aria-hidden="true">G</span><span>Tiếp tục với Google</span></button>
      <button type="button" class="auth-social-button" data-social-provider="facebook"><span class="facebook-mark" aria-hidden="true">f</span><span>Tiếp tục với Facebook</span></button>
    </div>
    <p class="auth-social-note" id="authSocialNote" aria-live="polite"></p>
    <div class="auth-divider"><span>hoặc bằng email</span></div>
    <form id="authForm" data-mode="${register ? "register" : "login"}">
      ${register ? `<label class="form-field">Họ và tên<input id="authName" type="text" required autocomplete="name" placeholder="Nguyễn Văn A" /></label>` : ""}
      <label class="form-field">Email<input id="authEmail" type="email" required autocomplete="email" placeholder="ban@example.com" /></label>
      ${register ? `<label class="form-field">Số điện thoại<input id="authPhone" type="tel" pattern="[0-9+() .-]{9,18}" autocomplete="tel" placeholder="0901 234 567" /></label>` : ""}
      <label class="form-field">Mật khẩu<input id="authPassword" type="password" required minlength="8" autocomplete="${register ? "new-password" : "current-password"}" placeholder="Tối thiểu 8 ký tự" /></label>
      ${register ? `<label class="form-field">Xác nhận mật khẩu<input id="authConfirmPassword" type="password" required minlength="8" autocomplete="new-password" placeholder="Nhập lại mật khẩu" /></label>` : `<div class="form-options"><label><input type="checkbox" /> Ghi nhớ đăng nhập</label><a href="#recovery">Quên mật khẩu?</a></div>`}
      <button class="primary-button" type="submit">${register ? "Tạo tài khoản" : "Đăng nhập"}</button>
    </form>
    <p class="auth-note">Đăng nhập email/mật khẩu cần chạy máy chủ Node.js và MySQL. Google/Facebook cần OAuth app, thông tin xác thực và callback URL; chưa được kết nối.</p>
  </section>`;
}

function showAuthDialog(mode = "login", returnTo = "") {
  const dialog = document.querySelector("#authDialog");
  if (returnTo) sessionStorage.setItem("eclatReturnTo", returnTo);
  else if (!dialog.open) sessionStorage.removeItem("eclatReturnTo");
  document.querySelector("#authDialogContent").innerHTML = authPopupPage(mode);
  bindAuthForm(document.querySelector("#authDialogContent #authForm"));
  bindSocialAuth(document.querySelector("#authDialogContent"));
  document.querySelectorAll("#authDialogContent [data-auth-mode]").forEach((button) => {
    button.addEventListener("click", () => showAuthDialog(button.dataset.authMode));
  });
  if (!dialog.open) dialog.showModal();
}

function closeAuthDialog() {
  const dialog = document.querySelector("#authDialog");
  if (dialog.open) dialog.close();
  sessionStorage.removeItem("eclatReturnTo");
}

function returnAfterAuthentication(route) {
  if (routeName() === route) render();
  else navigate(route);
}

function saveAuthSession(session) {
  currentSession = session;
  currentUser = session?.email || "";
  updateHeader();
}

async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    credentials: "same-origin",
    headers: {
      ...(options.body ? { "content-type": "application/json" } : {}),
      ...options.headers
    }
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Máy chủ chưa thể xử lý yêu cầu.");
  return result;
}

function bindSocialAuth(root = document) {
  root.querySelectorAll("[data-social-provider]").forEach((button) => {
    button.addEventListener("click", () => {
      const note = root.querySelector("#authSocialNote");
      if (note) note.textContent = `Đăng nhập ${button.dataset.socialProvider === "google" ? "Google" : "Facebook"} chưa được kết nối. Cần tạo OAuth app và cấu hình callback trên máy chủ.`;
      else showToast("Đăng nhập OAuth chưa được cấu hình.");
    });
  });
}

async function loadOrders() {
  if (!currentUser || ordersLoading || ordersLoaded || ordersLoadError) return;
  ordersLoading = true;
  try {
    orders = await apiRequest("/api/orders");
    ordersLoaded = true;
  } catch (error) {
    ordersLoadError = true;
    showToast(error.message);
  } finally {
    ordersLoading = false;
    if (routeName() === "account") render();
  }
}

function resetPage() {
  return authPage("recovery");
}

function accountPage() {
  const profile = currentSession || {};
  return `<section class="page"><div class="page-heading"><p class="eyebrow">TÀI KHOẢN KHÁCH HÀNG</p><h1>Xin chào, ${escapeHtml(profile.full_name || profile.name || currentUser)}</h1></div><div class="saved-layout"><section class="customer-profile"><div><span>Họ và tên</span><strong>${escapeHtml(profile.full_name || profile.name || "Khách hàng")}</strong></div><div><span>Email</span><strong>${escapeHtml(currentUser)}</strong></div><div><span>Số điện thoại</span><strong>${escapeHtml(profile.phone || "Chưa cập nhật")}</strong></div><div><span>Thiệp đã lưu</span><strong>${saved.length}</strong></div><button class="ghost-button" type="button" id="logoutButton">Đăng xuất</button></section><h2 class="account-orders-title">Đơn hàng của tôi</h2>${orders.length ? orders.map((order) => `<article class="cart-item account-order"><div><strong>${escapeHtml(order.id)}</strong><p>${escapeHtml(order.createdAt)}</p></div><div><span>${order.items.length} mẫu thiệp</span><small>${escapeHtml(order.paymentStatus || "Chờ xác nhận")}</small></div><strong>${formatVnd(order.total)}</strong></article>`).join("") : `<p class="muted-copy">${ordersLoadError ? "Không thể tải đơn hàng. Vui lòng tải lại trang." : ordersLoaded ? "Bạn chưa có đơn hàng nào." : "Đang tải đơn hàng..."}</p>`}</div></section>`;
}

function savedPage() {
  const visible = saved.map((item, index) => ({ item, index })).filter(({ item }) => {
    if (savedFilter === "editing") return item.status === "Đang chỉnh sửa";
    if (savedFilter === "favorite") return item.favorite;
    return true;
  });
  const cards = visible.map(({ item, index }) => `<article class="saved-item"><div class="mini-card" style="color:${/^#[0-9a-f]{6}$/i.test(item.color || "") ? item.color : "#bf7f8e"};background-color:${/^#[0-9a-f]{6}$/i.test(item.background || "") ? item.background : "#fffefa"}"><small>${escapeHtml(item.productName || "THIỆP MỜI")}</small><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.date)}</small></div><div class="saved-status">${escapeHtml(item.status || "Đã lưu")}</div><div class="saved-actions"><button class="ghost-button" type="button" data-favorite="${index}" aria-pressed="${Boolean(item.favorite)}">${item.favorite ? "♥ Yêu thích" : "♡ Yêu thích"}</button><button class="ghost-button" type="button" data-edit="${index}">Chỉnh sửa</button><button class="ghost-button" type="button" data-remove-saved="${index}">Xóa</button></div></article>`).join("");
  return `<section class="page"><div class="page-heading"><p class="eyebrow">SAVE YOUR DAY</p><h1>Thiệp Đã Lưu</h1><p>Những mẫu thiệp bạn đã lưu để tham khảo và chỉnh sửa.</p></div><div class="saved-layout"><div class="saved-filters" role="group" aria-label="Lọc thiệp đã lưu"><button type="button" class="${savedFilter === "all" ? "active" : ""}" data-saved-filter="all">Tất cả</button><button type="button" class="${savedFilter === "editing" ? "active" : ""}" data-saved-filter="editing">Đang chỉnh sửa</button><button type="button" class="${savedFilter === "favorite" ? "active" : ""}" data-saved-filter="favorite">Mẫu yêu thích</button></div>${cards ? `<div class="saved-grid">${cards}</div>` : `<div class="empty-state"><h2>${saved.length ? "Chưa có thiệp trong mục này" : "Chưa có thiệp nào được lưu"}</h2><p>Thiết kế thiệp và lưu lại để tham khảo hoặc chỉnh sửa.</p><a class="primary-button" href="#designer" style="margin-top:20px">Tạo thiệp</a></div>`}</div></section>`;
}

function cartPage() {
  if (!cart.length) return `<section class="page"><div class="page-heading"><p class="eyebrow">ĐƠN HÀNG</p><h1>Giỏ Hàng</h1><p>Kiểm tra lại đơn hàng của bạn trước khi thanh toán nhé!</p></div><div class="cart-layout"><div class="empty-state" style="grid-column:1/-1"><h2>Giỏ hàng đang trống</h2><p>Chọn một mẫu thiệp để bắt đầu thiết kế.</p><a class="primary-button" href="#collections" style="margin-top:20px">Xem bộ sưu tập</a></div></div>${recommendationsSection(null, "Có thể bạn cũng thích", "Các mẫu thiệp được yêu thích")}</section>`;
  const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
  return `<section class="page"><div class="page-heading"><p class="eyebrow">ĐƠN HÀNG</p><h1>Giỏ Hàng</h1><p>Kiểm tra lại đơn hàng của bạn trước khi thanh toán nhé!</p></div><div class="cart-layout"><div class="cart-list">${cart.map((item, index) => `<article class="cart-item"><div class="cart-thumb" style="color:${escapeHtml(item.color || "#bf7f8e")}">${escapeHtml(item.coupleName || item.name)}</div><div><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.coupleName || "")} · ${escapeHtml(item.paper || "")} · ${escapeHtml(item.finish || "")}</p><label class="cart-quantity">Số lượng<select data-cart-quantity="${index}">${[50,100,150,200].map((quantity) => `<option value="${quantity}" ${Number(item.quantity) === quantity ? "selected" : ""}>${quantity} thiệp</option>`).join("")}</select></label><strong>${formatVnd(item.total)}</strong></div><button class="ghost-button" type="button" data-remove-cart="${index}">Xóa</button></article>`).join("")}</div><aside class="cart-summary"><h2>Tổng đơn hàng</h2><div class="summary-row"><span>Tạm tính</span><strong>${formatVnd(subtotal)}</strong></div><div class="summary-row"><span>Phí vận chuyển</span><span>Miễn phí</span></div><div class="summary-row total"><span>Tổng cộng</span><span>${formatVnd(subtotal)}</span></div><a class="primary-button" href="#checkout" style="width:100%;justify-content:center;margin-top:18px">Tiến hành thanh toán →</a></aside></div>${recommendationsSection(null, "Có thể bạn cũng thích", "Dựa trên các mẫu thiệp bạn đã xem")}</section>`;
}

function checkoutPage() {
  if (!cart.length) return `<section class="page"><div class="page-heading"><p class="eyebrow">THANH TOÁN</p><h1>Giỏ hàng đang trống</h1></div><div class="saved-layout"><a class="primary-button" href="#collections">Chọn mẫu thiệp</a></div></section>`;
  const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
  const profile = currentSession || {};
  return `<section class="page"><div class="page-heading"><p class="eyebrow">THANH TOÁN</p><h1>Thanh Toán</h1><p>Vui lòng kiểm tra thông tin và chọn phương thức thanh toán phù hợp</p></div><div class="checkout-steps"><span class="step active">1. Thông tin nhận hàng</span><span class="step active">2. Thanh toán</span><span class="step">3. Xác nhận đơn hàng</span></div><div class="checkout-layout"><form class="checkout-form" id="checkoutForm"><h2>Thông tin nhận hàng</h2>${currentUser ? `<p class="signed-in-note">Đang đặt hàng với tài khoản <strong>${escapeHtml(currentUser)}</strong> · <a href="#account">Quản lý tài khoản</a></p>` : `<p class="signed-in-note">Cần đăng nhập trước khi đặt hàng. <a href="#login" data-auth-redirect="checkout">Đăng nhập</a> · <a href="#register" data-auth-redirect="checkout">Đăng ký</a></p>`}<div class="form-grid"><label class="form-field">Họ và tên<input id="checkoutName" required autocomplete="name" value="${escapeHtml(profile.full_name || profile.name || "")}" placeholder="Nguyễn Văn A" /></label><label class="form-field">Số điện thoại<input id="checkoutPhone" type="tel" required pattern="[0-9+() .-]{9,18}" autocomplete="tel" value="${escapeHtml(profile.phone || "")}" placeholder="0901 234 567" /></label><label class="form-field wide">Email<input id="checkoutEmail" type="email" required autocomplete="email" value="${escapeHtml(currentUser || "")}" placeholder="ban@example.com" /></label><label class="form-field wide">Địa chỉ nhận hàng<textarea id="checkoutAddress" required autocomplete="street-address" placeholder="Số nhà, đường, phường/xã, quận/huyện"></textarea></label><label class="form-field wide">Ghi chú (tùy chọn)<input id="checkoutNote" type="text" placeholder="Thời gian nhận hàng, lưu ý cho đơn vị giao hàng..." /></label></div><h2 class="payment-heading">Phương thức thanh toán</h2><div class="payment-methods"><label class="payment-option"><input type="radio" name="paymentMethod" value="bank_transfer" checked /><span>Chuyển khoản ngân hàng (VietQR)</span><small>Miễn phí</small></label><label class="payment-option"><input type="radio" name="paymentMethod" value="ewallet" /><span>Ví điện tử (MoMo / ZaloPay / VNPay)</span><small>Miễn phí</small></label><label class="payment-option"><input type="radio" name="paymentMethod" value="card" /><span>Thẻ tín dụng / ghi nợ (VISA / Mastercard)</span><small>Miễn phí</small></label><label class="payment-option"><input type="radio" name="paymentMethod" value="cod" /><span>Thanh toán khi nhận hàng (COD)</span><small>+10.000đ</small></label></div><p class="payment-warning">Đơn tạo mới sẽ ở trạng thái <strong>chờ thanh toán</strong> cho đến khi hệ thống xác nhận giao dịch.</p><button class="primary-button" type="submit" style="width:100%;justify-content:center;height:50px">Đặt hàng ngay →</button></form><aside class="cart-summary"><h2>Đơn hàng của bạn</h2><div class="summary-row"><span>${cart.length} mẫu thiệp</span><strong>${formatVnd(subtotal)}</strong></div><div class="summary-row"><span>Phí vận chuyển</span><span>Miễn phí</span></div><div class="summary-row total"><span>Tổng cộng</span><span>${formatVnd(subtotal)}</span></div></aside></div></section>`;
}

function orderCompletePage() {
  const order = orders[0];
  if (!order) return `<section class="page"><div class="page-heading"><p class="eyebrow">ĐƠN HÀNG</p><h1>Chưa có đơn hàng</h1></div><div class="saved-layout"><a class="primary-button" href="#collections">Xem bộ sưu tập</a></div></section>`;
  return `<section class="page"><div class="page-heading"><p class="eyebrow">CẢM ƠN BẠN</p><h1>Đơn hàng đã được ghi nhận</h1><p>Mã đơn ${escapeHtml(order.id)} · ${escapeHtml(new Intl.DateTimeFormat("vi-VN", { dateStyle:"medium", timeStyle:"short" }).format(new Date(order.createdAt)))}</p></div><div class="saved-layout"><div class="empty-state"><h2>Đơn hàng đang chờ thanh toán</h2><p>Tổng cộng: <strong>${formatVnd(order.total)}</strong></p><p class="payment-warning">Chưa có nhà cung cấp thanh toán được kết nối. Trạng thái đơn hàng là <strong>${escapeHtml(order.paymentStatus)}</strong>; chưa nhận hoặc xác minh khoản thanh toán nào.</p><a class="primary-button" href="#collections">Tiếp tục xem thiệp</a></div></div></section>`;
}

function bindProductCards() {
  document.querySelectorAll(".product-card").forEach((card) => card.addEventListener("click", () => {
    selectedProduct = products.find((product) => product.name === card.dataset.name) || products[0];
    recordProductView(selectedProduct);
    activeDraft = null;
    if (routeName() === "designer") render();
    else navigate("designer");
  }));
}

function bindDesigner() {
  bindProductCards();
  const coupleName = document.querySelector("#coupleName");
  const inviteText = document.querySelector("#inviteText");
  const eventDate = document.querySelector("#eventDate");
  const cardPreview = document.querySelector("#cardPreview");
  if (!cardPreview) return;
  const initialColor = /^#[0-9a-f]{6}$/i.test(activeDraft?.color || "") ? activeDraft.color : selectedProduct.color;
  const uploadedImage = document.querySelector("#uploadedCardImage");
  cardPreview.style.color = initialColor;
  cardPreview.style.setProperty("--card-icon", activeDraft?.icon === "none" ? "''" : `'${activeDraft?.icon || "✿"}'`);
  if (activeDraft?.background && /^#[0-9a-f]{6}$/i.test(activeDraft.background)) cardPreview.style.backgroundColor = activeDraft.background;
  if (activeDraft?.size) cardPreview.classList.add(activeDraft.size);
  if (uploadedImage && activeDraft?.imageData) {
    uploadedImage.src = activeDraft.imageData;
    uploadedImage.hidden = false;
  }
  document.querySelectorAll(".swatch").forEach((swatch) => swatch.classList.toggle("active", swatch.dataset.color === initialColor));
  const fonts = { script:'"Great Vibes", cursive', serif:'"Playfair Display", serif', sans:'"DM Sans", sans-serif' };
  const fontChoice = document.querySelector("#fontChoice");
  if (fontChoice) document.querySelector("#previewName").style.fontFamily = fonts[fontChoice.value];
  coupleName?.addEventListener("input", (e) => document.querySelector("#previewName").textContent = e.target.value || "Tên của bạn");
  inviteText?.addEventListener("input", (e) => document.querySelector("#previewText").textContent = e.target.value || "Lời mời");
  eventDate?.addEventListener("input", (e) => document.querySelector("#previewDate").textContent = e.target.value || "Ngày tổ chức");
  fontChoice?.addEventListener("change", (e) => {
    document.querySelector("#previewName").style.fontFamily = fonts[e.target.value];
  });
  document.querySelectorAll("[data-editor-tab]").forEach((tab) => tab.addEventListener("click", () => {
    document.querySelectorAll("[data-editor-tab]").forEach((item) => {
      const active = item === tab;
      item.classList.toggle("active", active);
      item.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll("[data-editor-panel]").forEach((panel) => panel.classList.toggle("active", panel.dataset.editorPanel === tab.dataset.editorTab));
  }));
  document.querySelectorAll(".swatch").forEach((swatch) => swatch.addEventListener("click", () => {
    document.querySelector(".swatch.active")?.classList.remove("active"); swatch.classList.add("active"); cardPreview.style.color = swatch.dataset.color;
  }));
  document.querySelector("#iconChoice")?.addEventListener("change", (e) => {
    cardPreview.style.setProperty("--card-icon", e.target.value === "none" ? "''" : `'${e.target.value}'`);
  });
  document.querySelector("#backgroundChoice")?.addEventListener("change", (e) => {
    cardPreview.style.backgroundColor = e.target.value;
  });
  document.querySelector("#cardSize")?.addEventListener("change", (e) => {
    cardPreview.classList.remove("portrait", "classic", "square");
    cardPreview.classList.add(e.target.value);
  });
  document.querySelector("#imageUpload")?.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { showToast("Vui lòng chọn tệp hình ảnh."); return; }
    if (file.size > 2 * 1024 * 1024) { showToast("Ảnh cần nhỏ hơn 2 MB để lưu thiết kế."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") { showToast("Không thể đọc hình ảnh này."); return; }
      uploadedImage.src = reader.result;
      uploadedImage.hidden = false;
    };
    reader.onerror = () => showToast("Không thể đọc hình ảnh này.");
    reader.readAsDataURL(file);
  });
  const previewDialog = document.querySelector("#previewDialog");
  document.querySelector("#previewDesign")?.addEventListener("click", () => {
    const clone = cardPreview.cloneNode(true);
    clone.removeAttribute("id");
    clone.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
    document.querySelector(".preview-modal-content").replaceChildren(clone);
    previewDialog.showModal();
  });
  document.querySelector("#closePreview")?.addEventListener("click", () => previewDialog.close());
  previewDialog?.addEventListener("click", (event) => {
    if (event.target === previewDialog) previewDialog.close();
  });
  document.querySelector("#downloadDesign")?.addEventListener("click", () => {
    const color = document.querySelector(".swatch.active")?.dataset.color || initialColor;
    const background = document.querySelector("#backgroundChoice").value;
    const icon = document.querySelector("#iconChoice")?.value || "✿";
    const imageMarkup = uploadedImage?.src ? `<image href="${escapeHtml(uploadedImage.src)}" x="48" y="58" width="304" height="424" preserveAspectRatio="xMidYMid slice" opacity=".18"/>` : "";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="540" viewBox="0 0 400 540"><rect width="400" height="540" fill="${background}"/><rect x="14" y="14" width="372" height="512" fill="none" stroke="${color}" opacity=".55"/>${imageMarkup}<text x="200" y="82" text-anchor="middle" fill="${color}" font-family="serif" font-size="16">SAVE YOUR DAY</text><text x="200" y="210" text-anchor="middle" fill="${color}" font-family="serif" font-size="42">${escapeHtml(icon === "none" ? "" : icon)}</text><text x="200" y="282" text-anchor="middle" fill="${color}" font-family="serif" font-size="38">${escapeHtml(coupleName?.value || "Minh & An")}</text><text x="200" y="340" text-anchor="middle" fill="${color}" font-family="serif" font-size="18">${escapeHtml(inviteText?.value || "Trân trọng kính mời")}</text><text x="200" y="430" text-anchor="middle" fill="${color}" font-family="serif" font-size="16">${escapeHtml(eventDate?.value || "Ngày tổ chức")}</text></svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "thiep-moi-save-your-day.svg";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Đã tải thiết kế thiệp.");
  });
  const quantity = document.querySelector("#quantity");
  const paper = document.querySelector("#paper");
  const finish = document.querySelector("#finish");
  if (!coupleName || !inviteText || !eventDate || !quantity || !paper || !finish) return;
  const updatePrice = () => {
    const discount = { "50":500, "100":0, "150":-200, "200":-400 };
    const unitPrice = selectedProduct.unitPrice + discount[quantity.value];
    document.querySelector("#totalPrice").textContent = formatVnd(Number(quantity.value) * unitPrice + Number(paper.value) + Number(finish.value));
  };
  [quantity,paper,finish].forEach((el) => el?.addEventListener("change", updatePrice));
  updatePrice();
  document.querySelector("#addCart")?.addEventListener("click", () => {
    const totalText = document.querySelector("#totalPrice").textContent.replace(/\./g,"").replace("đ","");
    const item = {
      name:selectedProduct.name, coupleName:coupleName.value, inviteText:inviteText.value, eventDate:eventDate.value,
      color:document.querySelector(".swatch.active")?.dataset.color || initialColor, quantity:Number(quantity.value), unitPrice:selectedProduct.unitPrice,
      paper:paper.options[paper.selectedIndex].text, paperAmount:Number(paper.value),
      finish:finish.options[finish.selectedIndex].text, finishAmount:Number(finish.value), total:Number(totalText),
      font:document.querySelector("#fontChoice").value,
      background:document.querySelector("#backgroundChoice").value,
      icon:document.querySelector("#iconChoice").value,
      size:document.querySelector("#cardSize").value,
      imageData:uploadedImage.src || ""
    };
    const nextCart = [...cart, item];
    try {
      localStorage.setItem("eclatCart", JSON.stringify(nextCart));
      cart = nextCart;
      updateHeader();
      showToast("Đã thêm thiệp vào giỏ hàng");
    } catch (error) {
      showToast("Không đủ dung lượng để lưu giỏ hàng. Hãy thử ảnh nhỏ hơn.");
      console.error("Cart storage failed:", error);
    }
  });
  document.querySelector("#saveDesign")?.addEventListener("click", () => {
    const draft = {
      name:coupleName.value, date:eventDate.value, inviteText:inviteText.value,
      productName:selectedProduct.name, color:document.querySelector(".swatch.active")?.dataset.color || initialColor,
      font:document.querySelector("#fontChoice").value,
      background:document.querySelector("#backgroundChoice").value,
      icon:document.querySelector("#iconChoice").value,
      size:document.querySelector("#cardSize").value,
      imageData:uploadedImage.src || "",
      status:"Đã lưu",
      favorite:activeDraft?.favorite || false
    };
    const nextSaved = saved.slice();
    const savedIndex = saved.indexOf(activeDraft);
    if (savedIndex >= 0) nextSaved[savedIndex] = draft;
    else nextSaved.push(draft);
    try {
      localStorage.setItem("eclatSaved", JSON.stringify(nextSaved));
      saved = nextSaved;
      activeDraft = draft;
      showToast("Đã lưu thiệp");
    } catch (error) {
      showToast("Không đủ dung lượng để lưu thiết kế. Hãy thử ảnh nhỏ hơn.");
      console.error("Design storage failed:", error);
    }
  });
  let zoom = 100;
  document.querySelector("#zoomIn")?.addEventListener("click", () => { zoom = Math.min(125, zoom + 10); cardPreview.style.transform=`scale(${zoom/100})`; document.querySelector("#zoomLabel").textContent=zoom+"%"; });
  document.querySelector("#zoomOut")?.addEventListener("click", () => { zoom = Math.max(70, zoom - 10); cardPreview.style.transform=`scale(${zoom/100})`; document.querySelector("#zoomLabel").textContent=zoom+"%"; });
}

function bindCatalog() {
  document.querySelectorAll(".filter").forEach((button) => button.addEventListener("click", () => {
    const catalog = document.querySelector(".catalog-section");
    activeStyleFilter = button.dataset.filter;
    catalog.innerHTML = catalogContent(activeStyleFilter);
    bindCatalog();
  }));
  document.querySelectorAll("[data-occasion-filter]").forEach((button) => button.addEventListener("click", () => {
    const catalog = document.querySelector(".catalog-section");
    activeOccasionFilter = button.dataset.occasionFilter;
    catalog.innerHTML = catalogContent(activeStyleFilter);
    bindCatalog();
  }));
  document.querySelectorAll("[data-occasion]").forEach((link) => link.addEventListener("click", () => {
    activeOccasionFilter = link.dataset.occasion;
  }));
  document.querySelector("#templateSearch")?.addEventListener("input", (event) => {
    const query = event.target.value.trim().toLocaleLowerCase("vi");
    document.querySelectorAll(".product-card").forEach((card) => {
      card.hidden = !card.dataset.search.includes(query);
    });
  });
  bindProductCards();
}

function bindAuthForm(form) {
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const mode = form.dataset.mode;
    try {
      if (mode === "recovery") {
        const email = form.querySelector("#authEmail").value.trim().toLowerCase();
        await apiRequest("/api/auth/recovery", {
          method: "POST",
          body: JSON.stringify({ email })
        });
        return;
      }
      const email = form.querySelector("#authEmail").value.trim().toLowerCase();
      const password = form.querySelector("#authPassword").value;
      if (mode === "register") {
        if (password !== form.querySelector("#authConfirmPassword").value) {
          showToast("Mật khẩu xác nhận chưa khớp.");
          return;
        }
        const result = await apiRequest("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            email,
            password,
            name: form.querySelector("#authName").value.trim(),
            phone: form.querySelector("#authPhone")?.value.trim() || ""
          })
        });
        saveAuthSession(result.user);
        ordersLoaded = false;
        ordersLoadError = false;
        const returnTo = sessionStorage.getItem("eclatReturnTo") || "account";
        closeAuthDialog();
        returnAfterAuthentication(returnTo);
        return;
      }
      const result = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      saveAuthSession(result.user);
      ordersLoaded = false;
      ordersLoadError = false;
      const returnTo = sessionStorage.getItem("eclatReturnTo") || "account";
      closeAuthDialog();
      returnAfterAuthentication(returnTo);
    } catch (error) {
      showToast(error.message || "Không thể hoàn tất yêu cầu xác thực.");
      console.error("Authentication request failed:", error);
    }
  });
}

function bindChatbox() {
  const form = document.querySelector("#chatboxForm");
  const messages = document.querySelector("#chatboxMessages");
  const input = document.querySelector("#chatboxInput");
  if (!form || !messages || !input) return;

  const appendMessage = (sender, text) => {
    const bubble = document.createElement("div");
    bubble.className = `chat-bubble ${sender}`;
    bubble.innerHTML = sender === "bot"
      ? `<span class="chat-avatar">DNT</span><div class="chat-text">${escapeHtml(text)}</div>`
      : `<div class="chat-text">${escapeHtml(text)}</div>`;
    messages.appendChild(bubble);
    messages.scrollTop = messages.scrollHeight;
  };

  const replyFor = (text) => {
    const q = text.toLowerCase();
    if (q.includes("thiết kế") || q.includes("hướng dẫn")) {
      return "Bạn có thể vào mục Tạo thiệp trên thanh menu, chọn mẫu ưng ý rồi tùy chỉnh nội dung, font chữ, màu sắc, hình ảnh và kích thước.";
    }
    if (q.includes("đơn hàng") || q.includes("theo dõi")) {
      return currentUser
        ? "Bạn có thể xem trạng thái các đơn hàng đã đặt tại mục Tài khoản."
        : "Vui lòng đăng nhập để kiểm tra lịch sử và trạng thái đơn hàng của bạn.";
    }
    if (q.includes("thanh toán") || q.includes("giá")) {
      return "Save Your Day hỗ trợ Chuyển khoản ngân hàng (VietQR), Ví điện tử (MoMo/ZaloPay/VNPay), Thẻ và COD. Giá thiệp từ 2.200đ/thiệp.";
    }
    return "Cảm ơn bạn đã nhắn cho DNT! Bạn có thể chọn mẫu tại mục Mẫu thiệp hoặc liên hệ hotline để được tư vấn thêm.";
  };

  document.querySelectorAll("[data-chat-prompt]").forEach((chip) => {
    chip.addEventListener("click", () => {
      const prompt = chip.dataset.chatPrompt;
      appendMessage("user", prompt);
      appendMessage("bot", replyFor(prompt));
    });
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    appendMessage("user", text);
    input.value = "";
    appendMessage("bot", replyFor(text));
  });
}

function bindPageEvents() {
  bindProductCards();
  bindChatbox();
  bindCatalog();
  bindDesigner();
  bindAuthForm(document.querySelector("#authForm"));
  document.querySelector("#logoutButton")?.addEventListener("click", async () => {
    try {
      await apiRequest("/api/auth/logout", { method: "POST", body: "{}" });
    } catch (error) {
      showToast(error.message || "Không thể đăng xuất.");
      console.error("Sign out request failed:", error);
    } finally {
      saveAuthSession(null);
      orders = [];
      ordersLoaded = false;
      navigate("home");
    }
  });
  document.querySelector("#mainNav").classList.remove("open");
  document.querySelector("#menuButton").setAttribute("aria-expanded", "false");
  document.querySelectorAll("#mainNav a").forEach((link) => link.addEventListener("click", () => {
    document.querySelector("#mainNav").classList.remove("open");
    document.querySelector("#menuButton").setAttribute("aria-expanded", "false");
  }));
  document.querySelectorAll("[data-auth-redirect]").forEach((link) => link.addEventListener("click", () => {
    sessionStorage.setItem("eclatReturnTo", link.dataset.authRedirect);
  }));
  document.querySelectorAll("[data-copy-transfer]").forEach((button) => button.addEventListener("click", () => {
    copyText(button.dataset.copyTransfer, "Đã sao chép nội dung chuyển khoản.");
  }));
  document.querySelectorAll("[data-copy-account]").forEach((button) => button.addEventListener("click", () => {
    copyText(button.dataset.copyAccount, "Đã sao chép số tài khoản.");
  }));
  document.querySelectorAll("[data-remove-cart]").forEach((button) => button.addEventListener("click", () => {
    cart.splice(Number(button.dataset.removeCart),1); localStorage.setItem("eclatCart",JSON.stringify(cart)); updateHeader(); render();
  }));
  document.querySelectorAll("[data-cart-quantity]").forEach((select) => select.addEventListener("change", () => {
    const item = cart[Number(select.dataset.cartQuantity)];
    item.quantity = Number(select.value);
    const discount = { 50:500, 100:0, 150:-200, 200:-400 };
    item.total = item.quantity * ((item.unitPrice || 3200) + discount[item.quantity]) + (item.paperAmount || 0) + (item.finishAmount || 0);
    localStorage.setItem("eclatCart", JSON.stringify(cart));
    render();
  }));
  document.querySelectorAll("[data-remove-saved]").forEach((button) => button.addEventListener("click", () => {
    saved.splice(Number(button.dataset.removeSaved),1); localStorage.setItem("eclatSaved",JSON.stringify(saved)); render();
  }));
  document.querySelectorAll("[data-saved-filter]").forEach((button) => button.addEventListener("click", () => {
    savedFilter = button.dataset.savedFilter;
    render();
  }));
  document.querySelectorAll("[data-favorite]").forEach((button) => button.addEventListener("click", () => {
    const item = saved[Number(button.dataset.favorite)];
    item.favorite = !item.favorite;
    localStorage.setItem("eclatSaved", JSON.stringify(saved));
    render();
  }));
  document.querySelectorAll("[data-edit]").forEach((button) => button.addEventListener("click", () => {
    activeDraft = saved[Number(button.dataset.edit)];
    activeDraft.status = "Đang chỉnh sửa";
    localStorage.setItem("eclatSaved", JSON.stringify(saved));
    selectedProduct = products.find((product) => product.name === activeDraft.productName) || products[0];
    navigate("designer");
  }));
  document.querySelector("#checkoutForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!cart.length) { showToast("Giỏ hàng đang trống."); navigate("cart"); return; }
    if (!currentUser) {
      sessionStorage.setItem("eclatReturnTo", "checkout");
      showAuthDialog("login", "checkout");
      showToast("Đăng nhập để gửi đơn hàng.");
      return;
    }
    const form = event.currentTarget;
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      const order = await apiRequest("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          name: document.querySelector("#checkoutName").value.trim(),
          phone: document.querySelector("#checkoutPhone").value.trim(),
          email: document.querySelector("#checkoutEmail").value.trim().toLowerCase(),
          address: document.querySelector("#checkoutAddress").value.trim(),
          items: cart.map((item) => ({
            name: item.name,
            quantity: item.quantity,
            paperAmount: item.paperAmount,
            finishAmount: item.finishAmount,
            coupleName: item.coupleName,
            inviteText: item.inviteText,
            eventDate: item.eventDate,
            color: item.color,
            font: item.font,
            background: item.background,
            icon: item.icon,
            size: item.size,
            paper: item.paper,
            finish: item.finish
          }))
        })
      });
      orders = [order, ...orders];
      ordersLoaded = true;
      saved.forEach((design) => {
        if (cart.some((item) => item.name === design.productName && item.coupleName === design.name)) design.status = "Đã đặt in";
      });
      localStorage.setItem("eclatSaved", JSON.stringify(saved));
      cart = [];
      localStorage.setItem("eclatCart", "[]");
      updateHeader();
      navigate("order-complete");
    } catch (error) {
      showToast(error.message || "Không thể gửi đơn hàng.");
      console.error("Order submission failed:", error);
      submit.disabled = false;
    }
  });
}

function render() {
  const route = routeName();
  if ((route === "account" || route === "designer" || route === "checkout" || route === "cart") && !currentUser) {
    showAuthDialog("login");
    navigate("home");
    return;
  }
  if (route === "reset") { navigate("recovery"); return; }
  const pages = {
    home: homePage,
    collections: collectionsPage,
    designer: designerPage,
    guide: guidePage,
    chatbox: chatboxPage,
    login: () => authPage("login"),
    register: () => authPage("register"),
    recovery: () => authPage("recovery"),
    reset: resetPage,
    account: accountPage,
    saved: savedPage,
    cart: cartPage,
    checkout: checkoutPage,
    "order-complete": orderCompletePage
  };
  app.innerHTML = (pages[route] || homePage)() + footerPage();
  updateHeader();
  bindPageEvents();
  if (route === "account") loadOrders();
  window.scrollTo(0,0);
}

document.querySelector("#cartButton").addEventListener("click", () => navigate("cart"));
document.querySelector("#savedButton").addEventListener("click", () => navigate("saved"));
document.querySelector("#accountButton")?.addEventListener("click", () => {
  if (currentUser) navigate("account");
  else showAuthDialog("login");
});
document.addEventListener("click", (event) => {
  const link = event.target.closest('a[href="#login"], a[href="#register"]');
  if (!link) return;
  event.preventDefault();
  const returnTo = link.dataset.authRedirect || sessionStorage.getItem("eclatReturnTo") || "";
  showAuthDialog(link.getAttribute("href") === "#register" ? "register" : "login", returnTo);
});
document.querySelector("#authDialogClose").addEventListener("click", closeAuthDialog);
document.querySelector("#authDialog").addEventListener("click", (event) => {
  if (event.target === event.currentTarget) closeAuthDialog();
});
document.querySelector("#authDialog").addEventListener("close", () => {
  sessionStorage.removeItem("eclatReturnTo");
});
document.querySelector("#menuButton").addEventListener("click", (event) => {
  const isOpen = document.querySelector("#mainNav").classList.toggle("open");
  event.currentTarget.setAttribute("aria-expanded", String(isOpen));
});
document.querySelector("#navChatButton").addEventListener("click", () => {
  document.querySelector("#mainNav").classList.remove("open");
  document.querySelector("#menuButton").setAttribute("aria-expanded", "false");
  document.querySelector("#chatbox").classList.add("open");
});

const chatbox = document.querySelector("#chatbox");
document.querySelector("#chatFab").addEventListener("click", () => chatbox.classList.toggle("open"));
document.querySelector("#chatClose").addEventListener("click", () => chatbox.classList.remove("open"));
function sendChatMessage(text) {
  const messageText = text.trim();
  if (!messageText) return;
  const messages = document.querySelector("#chatMessages");
  const message = document.createElement("div");
  message.className = "chat-message user";
  message.textContent = messageText;
  messages.append(message);
  const normalized = messageText.toLocaleLowerCase("vi");
  let replyText = "Cảm ơn bạn đã nhắn. Mình có thể hỗ trợ chọn mẫu, tùy chỉnh nội dung và cách đặt thiệp.";
  if (normalized.includes("hướng dẫn") || normalized.includes("thiết kế")) {
    replyText = "Bạn chọn mẫu thiệp, chỉnh nội dung và màu sắc trong mục Tạo thiệp, sau đó lưu thiết kế hoặc thêm vào giỏ hàng để đặt in.";
  } else if (normalized.includes("đơn hàng") || normalized.includes("theo dõi")) {
    replyText = "Bạn có thể xem đơn hàng đã gửi trong mục Tài khoản → Đơn hàng. Theo dõi vận chuyển chưa được kết nối.";
  } else if (normalized.includes("câu hỏi khác")) {
    replyText = "Bạn cứ nhập câu hỏi về mẫu thiệp, chất liệu hoặc cách đặt hàng nhé.";
  }
  window.setTimeout(() => {
    const reply = document.createElement("div");
    reply.className = "chat-message bot";
    reply.textContent = replyText;
    messages.append(reply);
    messages.scrollTop = messages.scrollHeight;
  }, 500);
  messages.scrollTop = messages.scrollHeight;
}
document.querySelector("#chatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector("#chatText");
  sendChatMessage(input.value);
  input.value = "";
});
document.querySelectorAll("[data-chat-suggestion]").forEach((button) => button.addEventListener("click", () => sendChatMessage(button.dataset.chatSuggestion)));

window.addEventListener("hashchange", () => loadingRoute(render));

async function initializeApp() {
  if (location.protocol !== "file:") {
    try {
      const result = await apiRequest("/api/auth/session");
      saveAuthSession(result.user);
    } catch (error) {
      currentSession = null;
      currentUser = "";
      toast.textContent = "";
      console.warn("Session restore failed; authentication requires the app server and MySQL:", error);
    }
  }
  if (!window.location.hash) window.location.hash = "home";
  loadingRoute(render);
}

initializeApp();
