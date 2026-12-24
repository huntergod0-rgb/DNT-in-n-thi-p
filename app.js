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
  { name: "Thiệp hoa mẫu đơn – Peony", category: "floral", occasion: "wedding", style: "Đám cưới / Hoa mẫu đơn", price: "Từ 3.200đ", unitPrice: 3200, initials: "M & A", color: "#bf7f8e", image: "assets/figma/tpl-1.png", titleEn: "Botanical Minimalism" },
  { name: "Thiệp cưới tối giản – Lumi", category: "minimal", occasion: "wedding", style: "Đám cưới / Tối giản", price: "Từ 2.500đ", unitPrice: 2500, initials: "H & L", color: "#b89a78", image: "assets/figma/tpl-2.png", titleEn: "Romantic Elegance" },
  { name: "Thiệp vintage – Rosé", category: "classic", occasion: "wedding", style: "Đám cưới / Cổ điển", price: "Từ 3.500đ", unitPrice: 3500, initials: "T & N", color: "#b87979", image: "assets/figma/tpl-3.png", titleEn: "Modern Editorial" },
  { name: "Thiệp cưới thanh lịch – Élan", category: "classic", occasion: "wedding", style: "Đám cưới / Thanh lịch", price: "Từ 3.000đ", unitPrice: 3000, initials: "A & K", color: "#987d9d", image: "assets/figma/col-wedding.png", titleEn: "Classic Wedding" },
  { name: "Thiệp sinh nhật – Confetti", category: "floral", occasion: "birthday", style: "Sinh nhật / Rực rỡ", price: "Từ 2.200đ", unitPrice: 2200, initials: "HAPPY", color: "#c98678", image: "assets/figma/col-birthday.png", titleEn: "Birthday Celebration" },
  { name: "Thiệp thôi nôi – Little Star", category: "minimal", occasion: "baby", style: "Thôi nôi / Dịu dàng", price: "Từ 2.400đ", unitPrice: 2400, initials: "1 YEAR", color: "#91a89b", image: "assets/figma/cart-2.png", titleEn: "Little Star" },
  { name: "Thiệp khai trương – Bloom", category: "classic", occasion: "opening", style: "Khai trương / Trang trọng", price: "Từ 2.800đ", unitPrice: 2800, initials: "OPEN", color: "#b99a69", image: "assets/figma/col-event.png", titleEn: "Grand Opening" }
];
let catalogPageNumber = 1;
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

function computeCartSummary(subtotal) {
  const safeSubtotal = Number.isFinite(subtotal) && subtotal > 0 ? Math.round(subtotal) : 0;
  const shippingFee = safeSubtotal > 0 ? 30000 : 0;
  const vatAmount = Math.round(safeSubtotal * 0.08);
  return {
    subtotal: safeSubtotal,
    shippingFee,
    vatAmount,
    total: safeSubtotal + shippingFee + vatAmount
  };
}

function renderOrderSummaryRows(summary) {
  return `
    <div class="summary-row"><span>Tạm tính</span><strong>${formatVnd(summary.subtotal)}</strong></div>
    <div class="summary-row"><span>Phí giao hàng</span><span>${formatVnd(summary.shippingFee)}</span></div>
    <div class="summary-row"><span>VAT (8%)</span><span>${formatVnd(summary.vatAmount)}</span></div>
    <div class="summary-row total"><span>Tổng cộng</span><span class="commerce-price-red">${formatVnd(summary.total)}</span></div>
  `;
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
  const cartNavLink = document.querySelector("#cartNavLink");
  const profileAvatarLink = document.querySelector("#profileAvatarLink");
  if (accountLink) {
    accountLink.hidden = Boolean(currentUser);
  }
  if (registerLink) registerLink.hidden = true;
  if (cartButton) cartButton.hidden = !currentUser;
  if (cartNavLink) cartNavLink.hidden = !currentUser;
  if (profileAvatarLink) {
    profileAvatarLink.hidden = !currentUser;
    profileAvatarLink.href = currentSession?.role === "admin" ? "quanly.html" : "hosokhachhang.html";
    profileAvatarLink.title = currentSession?.role === "admin" ? "Trang quản lý DNT" : "Hồ sơ khách hàng";
  }
  document.querySelectorAll("#mainNav a").forEach((link) => {
    link.classList.toggle("active", link.getAttribute("href") === "#" + routeName());
  });
}

function footerPage() {
  return "";
}

function figmaBanner(subtitle, showStartBtn = false) {
  return `
    <section class="figma-banner">
      <img class="figma-banner-flower-l" src="assets/figma/flower-top.png" alt="" aria-hidden="true" />
      <img class="figma-banner-flower-r" src="assets/figma/flower-top.png" alt="" aria-hidden="true" />
      <div class="figma-banner-inner">
        <h1 class="figma-banner-title">SAVE YOUR DAY</h1>
        <p class="figma-banner-sub">${escapeHtml(subtitle)}</p>
        ${showStartBtn ? `<a class="figma-banner-cta" href="#designer" onclick="document.querySelector('#coupleName')?.focus()">BẮT ĐẦU THIẾT KẾ</a>` : ""}
      </div>
    </section>
  `;
}

let homeArrivalSlide = 0;

function homeArrivalsMarkup(slideIndex = 0) {
  const slides = [
    [
      { src: "assets/figma/tpl-1.png", title: "Thiệp hoa mẫu đơn – Peony", style: "tall" },
      { src: "assets/figma/tpl-2.png", title: "Thiệp cưới tối giản – Lumi", style: "wide-top" },
      { src: "assets/figma/col-event.png", title: "Thiệp khai trương – Bloom", style: "sub-left" },
      { src: "assets/figma/col-birthday.png", title: "Thiệp sinh nhật – Confetti", style: "sub-mid" },
      { src: "assets/figma/tpl-3.png", title: "Thiệp vintage – Rosé", style: "tall-right" }
    ],
    [
      { src: "assets/figma/col-wedding.png", title: "Thiệp cưới thanh lịch – Élan", style: "tall" },
      { src: "assets/figma/tpl-3.png", title: "Thiệp vintage – Rosé", style: "wide-top" },
      { src: "assets/figma/tpl-1.png", title: "Thiệp hoa mẫu đơn – Peony", style: "sub-left" },
      { src: "assets/figma/hero-card.png", title: "Thiệp cưới cổ điển DNT", style: "sub-mid" },
      { src: "assets/figma/col-birthday.png", title: "Thiệp sinh nhật – Confetti", style: "tall-right" }
    ],
    [
      { src: "assets/figma/col-birthday.png", title: "Thiệp sinh nhật – Confetti", style: "tall" },
      { src: "assets/figma/col-wedding.png", title: "Thiệp cưới thanh lịch – Élan", style: "wide-top" },
      { src: "assets/figma/tpl-2.png", title: "Thiệp cưới tối giản – Lumi", style: "sub-left" },
      { src: "assets/figma/col-event.png", title: "Thiệp khai trương – Bloom", style: "sub-mid" },
      { src: "assets/figma/tpl-1.png", title: "Thiệp hoa mẫu đơn – Peony", style: "tall-right" }
    ]
  ];
  const current = slides[((slideIndex % slides.length) + slides.length) % slides.length];
  return current.map((item) => `
    <a class="home-collage-card home-collage-${item.style}" href="#collections" title="${escapeHtml(item.title)}">
      <img src="${item.src}" alt="${escapeHtml(item.title)}" />
    </a>
  `).join("");
}

function homePage() {
  return `
    <section class="hero-figma">
      <div class="hero-figma-strip" aria-hidden="true">
        <img class="hero-figma-flower-tl" src="assets/figma/flower-top.png" alt="" />
        <img class="hero-figma-flower-tr" src="assets/figma/flower-top.png" alt="" />
      </div>
      <div class="hero-figma-stage">
        <img class="hero-figma-flower-bl" src="assets/figma/flower-left.png" alt="" aria-hidden="true" />
        <div class="hero-figma-copy">
          <h1>Your Story, Your Invitation</h1>
          <p>Lưu giữ khoảnh khắc qua từng tấm thiệp</p>
        </div>
        <div class="hero-figma-photo" aria-label="Mẫu thiệp cưới DNT">
          <img src="assets/figma/hero-card.png" alt="Mẫu thiệp cưới DNT" />
        </div>
      </div>

      <!-- New Arrivals + Create. Customize. Celebrate. -->
      <section class="home-arrivals-section">
        <img class="home-deco-flower home-deco-tr" src="assets/figma/flower-top.png" alt="" aria-hidden="true" />
        <div class="home-arrivals-top">
          <span class="home-arrivals-tag">New Arrivals</span>
          <div class="home-venn-badge" aria-label="Create. Customize. Celebrate.">
            <span class="venn-circle venn-left"></span>
            <span class="venn-circle venn-right"></span>
            <h2>Create. Customize. Celebrate.</h2>
          </div>
        </div>

        <div class="home-carousel-row">
          <button type="button" class="home-carousel-arrow" data-home-slide="-1" aria-label="Mẫu trước">◁</button>
          <div class="home-collage-grid" id="homeCollageGrid">
            ${homeArrivalsMarkup(homeArrivalSlide)}
          </div>
          <button type="button" class="home-carousel-arrow" data-home-slide="1" aria-label="Mẫu tiếp theo">▷</button>
        </div>

        <div class="home-arrivals-foot">
          <a class="home-see-details" href="#collections">See details</a>
          <div class="home-carousel-dots" role="tablist" aria-label="Chuyển slide mẫu mới">
            ${[0, 1, 2].map((idx) => `<button type="button" class="home-dot ${homeArrivalSlide % 3 === idx ? "active" : ""}" data-home-dot="${idx}" aria-label="Slide ${idx + 1}"></button>`).join("")}
          </div>
        </div>
      </section>

      <!-- Our Collections (4 circles) -->
      <section class="home-collections-section">
        <img class="home-deco-flower home-deco-bl" src="assets/figma/flower-top.png" alt="" aria-hidden="true" />
        <div class="home-section-head">
          <h2>Our Collections</h2>
        </div>
        <div class="home-circles-grid">
          <a class="home-circle-card" href="#collections" data-occasion="wedding">
            <div class="home-circle-img"><img src="assets/figma/col-wedding.png" alt="Wedding Collection" /></div>
            <span>Wedding</span>
          </a>
          <a class="home-circle-card" href="#collections" data-occasion="birthday">
            <div class="home-circle-img"><img src="assets/figma/col-birthday.png" alt="Birthday Collection" /></div>
            <span>Birthday</span>
          </a>
          <a class="home-circle-card" href="#collections" data-occasion="opening">
            <div class="home-circle-img"><img src="assets/figma/col-event.png" alt="Event Collection" /></div>
            <span>Event</span>
          </a>
          <a class="home-circle-card" href="#collections" data-occasion="baby">
            <div class="home-circle-img"><img src="assets/figma/tpl-3.png" alt="Anniversary Collection" /></div>
            <span>Anniversary</span>
          </a>
        </div>
      </section>

      <!-- Về Chúng Tôi & Founder -->
      <section class="home-about-section">
        <img class="home-deco-flower home-deco-ab-tl" src="assets/figma/flower-top.png" alt="" aria-hidden="true" />
        <img class="home-deco-flower home-deco-ab-tr" src="assets/figma/flower-top.png" alt="" aria-hidden="true" />
        <div class="home-about-inner">
          <div class="home-about-title-wrap">
            <span class="home-about-diamond" aria-hidden="true"></span>
            <h2>Về Chúng Tôi</h2>
          </div>
          <p class="home-about-lead">Nơi những cảm xúc được gửi trao qua từng tấm thiệp</p>
          <div class="home-about-copy">
            <p>Chúng tôi là thương hiệu chuyên cung cấp các sản phẩm thiệp thiết kế trực tuyến, mang đến giải pháp sáng tạo và cá nhân hóa tấm thiệp dành cho mọi dịp đặc biệt trong cuộc sống.</p>
            <p>Với mong muốn biến những tấm thiệp thông thường thành món quà mang dấu ấn riêng, chúng tôi xây dựng một không gian sáng tạo nơi khách hàng có thể tự do lựa chọn những mẫu thiết kế có sẵn hoặc tự tạo nên chiếc thiệp theo ý tưởng của mình.</p>
            <p>Từ thiệp sinh nhật, thiệp cưới, thiệp cảm ơn đến những lời chúc yêu thương, mỗi thiết kế đều được chăm chút về màu sắc, hình ảnh và từng chi tiết nhỏ nhằm mang lại trải nghiệm thẩm mỹ và cảm xúc trọn vẹn.</p>
          </div>

          <div class="home-founder-row" aria-label="Đội ngũ sáng lập DNT">
            <div class="home-founder-label" aria-hidden="true">FOUNDER</div>
            <div class="home-founder-cards">
              <article class="home-founder-card">
                <img src="assets/figma/col-wedding.png" alt="Hà Thị Trang Đài" />
                <div class="home-founder-overlay"></div>
                <span>Trang Đài</span>
              </article>
              <article class="home-founder-card">
                <img src="assets/figma/hero-card.png" alt="Trần Thị Kiều Nga" />
                <div class="home-founder-overlay"></div>
                <span>Kiều Nga</span>
              </article>
              <article class="home-founder-card">
                <img src="assets/figma/col-event.png" alt="Lại Quốc Tấn" />
                <div class="home-founder-overlay"></div>
                <span>Quốc Tấn</span>
              </article>
            </div>
          </div>
        </div>
      </section>
    </section>
  `;
}

function catalogContent(filter = "all") {
  const visible = products.filter((product) =>
    (filter === "all" || product.category === filter) &&
    (activeOccasionFilter === "all" || product.occasion === activeOccasionFilter)
  );
  const pageSize = 3;
  const totalPages = Math.max(1, Math.ceil(visible.length / pageSize));
  if (catalogPageNumber > totalPages) catalogPageNumber = 1;
  const paged = visible.slice((catalogPageNumber - 1) * pageSize, catalogPageNumber * pageSize);

  return `
    <div class="catalog-figma-wrap">
      <aside class="catalog-figma-sidebar">
        <div class="catalog-figma-side-head">Danh mục</div>
        <div class="catalog-figma-cats" role="group" aria-label="Danh mục thiệp">
          ${[
            ["all", "Tất cả mẫu thiệp"],
            ["wedding", "Wedding Collection"],
            ["birthday", "Birthday Collection"],
            ["opening", "Event Collection"],
            ["baby", "Anniversary & Baby"]
          ].map(([value, label]) => `<button type="button" class="catalog-figma-cat ${activeOccasionFilter === value ? "active" : ""}" data-occasion-filter="${value}">${label}</button>`).join("")}
        </div>
      </aside>

      <div class="catalog-figma-main">
        <div class="catalog-figma-search-row">
          <label class="catalog-figma-search">
            <span class="sr-only">Tìm kiếm mẫu thiệp</span>
            <input id="templateSearch" type="search" placeholder="Thanh tìm kiếm" />
            <span aria-hidden="true">⌕</span>
          </label>
        </div>

        <div class="catalog-figma-bar">Mẫu Thiệp</div>

        <div class="catalog-figma-stage">
          <button type="button" class="catalog-figma-arrow prev" data-catalog-nav="prev" aria-label="Trang trước">‹</button>
          <div class="catalog-figma-grid">
            ${paged.map((product, index) => `
              <article class="catalog-figma-card product-card" data-name="${escapeHtml(product.name)}" data-index="${index}" data-search="${escapeHtml(`${product.name} ${product.titleEn || ""} ${product.style}`.toLowerCase())}">
                <div class="catalog-figma-card-img">
                  <img src="${escapeHtml(product.image || "assets/figma/tpl-1.png")}" alt="${escapeHtml(product.name)}" />
                </div>
                <h3>${escapeHtml(product.titleEn || product.name)}</h3>
              </article>
            `).join("")}
          </div>
          <button type="button" class="catalog-figma-arrow next" data-catalog-nav="next" aria-label="Trang sau">›</button>
        </div>

        <div class="catalog-figma-pager" aria-label="Phân trang">
          ${Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => `
            <button type="button" class="catalog-figma-page-btn ${num === catalogPageNumber ? "active" : ""}" data-catalog-page="${num}">${num}</button>
          `).join("")}
          <button type="button" class="catalog-figma-page-btn" data-catalog-nav="next" aria-label="Trang kế">›</button>
        </div>
      </div>
    </div>
  `;
}

function collectionsPage() {
  return `<section class="page">${figmaBanner("Hàng trăm mẫu thiệp thiết kế sẵn, dễ dàng tùy chỉnh theo phong cách của bạn")}<section class="catalog-section" style="padding:0;background:transparent;">${catalogContent(activeStyleFilter)}</section></section>`;
}

function designerPage() {
  const designName = activeDraft?.name || "Minh & An";
  const designText = activeDraft?.inviteText || "Trân trọng kính mời";
  const designDate = activeDraft?.date || "12 . 12 . 2026";
  const designFont = activeDraft?.font || "script";
  const designColor = /^#[0-9a-f]{6}$/i.test(activeDraft?.color || "") ? activeDraft.color : (selectedProduct.color || "#720002");
  const designBackground = /^#[0-9a-f]{6}$/i.test(activeDraft?.background || "") ? activeDraft.background : "#fffefa";
  const designIcon = ["✿", "♡", "❀", "✦", "none"].includes(activeDraft?.icon) ? activeDraft.icon : "✿";
  const designSize = ["portrait", "classic", "landscape-wide", "square"].includes(activeDraft?.size) ? activeDraft.size : "portrait";
  return `
    <section class="page">
      ${figmaBanner("dễ dàng - nhanh chóng - theo phong cách của bạn", true)}
      <section class="designer-figma-wrap">
        <div class="designer-figma-tabs" role="tablist" aria-label="Công cụ thiết kế">
          <button type="button" class="designer-figma-tab active" role="tab" aria-selected="true" data-editor-tab="content">✎ Text</button>
          <button type="button" class="designer-figma-tab" role="tab" aria-selected="false" data-editor-tab="image">🖼 Image</button>
          <button type="button" class="designer-figma-tab" role="tab" aria-selected="false" data-editor-tab="style">▢ Colors</button>
          <button type="button" class="designer-figma-tab" role="tab" aria-selected="false" data-editor-tab="background">♡ Icon</button>
          <button type="button" class="designer-figma-tab" role="tab" aria-selected="false" data-editor-tab="size">✉ Envelope</button>
        </div>

        <div class="designer-figma-editor">
          <div class="designer-figma-editor-head">Invitation wording</div>
          <div class="designer-figma-editor-body editor-controls" style="margin-top:0;">
            <div class="editor-panel active" data-editor-panel="content">
              <p class="typo-label">Typography</p>
              <select id="fontChoice" class="typo-select" aria-label="Font chữ">
                <option value="luxurious" ${designFont === "luxurious" ? "selected" : ""}>Luxurious Roman</option>
                <option value="script" ${designFont === "script" ? "selected" : ""}>Great Vibes (Chữ viết)</option>
                <option value="serif" ${designFont === "serif" ? "selected" : ""}>Playfair Display (Thanh lịch)</option>
                <option value="sans" ${designFont === "sans" ? "selected" : ""}>DM Sans (Hiện đại)</option>
              </select>
              <div class="typo-grid-2">
                <label>Weight
                  <select id="fontWeightChoice" class="typo-select">
                    <option value="400">Regular</option>
                    <option value="600">SemiBold</option>
                    <option value="700">Bold</option>
                  </select>
                </label>
                <label>Size
                  <select id="fontSizeChoice" class="typo-select">
                    <option value="18">18</option>
                    <option value="24" selected>24</option>
                    <option value="32">32</option>
                    <option value="40">40</option>
                  </select>
                </label>
              </div>
              <div class="typo-grid-2">
                <label>Line height
                  <select id="lineHeightChoice" class="typo-select">
                    <option value="1.2">Auto</option>
                    <option value="1.5">1.5</option>
                    <option value="1.8">1.8</option>
                  </select>
                </label>
                <label>Letter spacing
                  <select id="letterSpacingChoice" class="typo-select">
                    <option value="0em">0%</option>
                    <option value="0.06em">6%</option>
                    <option value="0.12em">12%</option>
                  </select>
                </label>
              </div>
              <textarea id="inviteText" class="typo-textarea" maxlength="120" placeholder="Nhập văn bản tại đây">${escapeHtml(designText)}</textarea>
              <div class="typo-grid-2">
                <label>Tên cặp đôi<input id="coupleName" class="typo-input" value="${escapeHtml(designName)}" maxlength="28" /></label>
                <label>Ngày tổ chức<input id="eventDate" class="typo-input" value="${escapeHtml(designDate)}" maxlength="24" /></label>
              </div>
            </div>

            <div class="editor-panel" data-editor-panel="image">
              <label>Thêm hình ảnh<input id="imageUpload" type="file" accept="image/*" /></label>
              <label>Khung thiệp có sẵn
                <select id="frameChoice">
                  <option value="none">Không khung</option>
                  <option value="classic">Khung viền kép cổ điển</option>
                  <option value="floral">Khung hoa văn DNT</option>
                  <option value="minimal">Khung tối giản</option>
                </select>
              </label>
              <p class="muted-copy">Ảnh và khung được hiển thị trực tiếp trong bản xem trước.</p>
            </div>

            <div class="editor-panel" data-editor-panel="style">
              <div class="editor-color">
                <span>Màu chữ (Vòng thuần sắc &amp; Mã màu)</span>
                <div class="swatches">
                  <button class="swatch ${designColor === "#720002" ? "active" : ""}" style="--swatch:#720002" data-color="#720002" type="button" aria-label="Đỏ rượu"></button>
                  <button class="swatch ${designColor === "#bf7f8e" ? "active" : ""}" style="--swatch:#bf7f8e" data-color="#bf7f8e" type="button" aria-label="Hồng phấn"></button>
                  <button class="swatch ${designColor === "#b89a78" ? "active" : ""}" style="--swatch:#b89a78" data-color="#b89a78" type="button" aria-label="Nâu vàng"></button>
                  <button class="swatch ${designColor === "#987d9d" ? "active" : ""}" style="--swatch:#987d9d" data-color="#987d9d" type="button" aria-label="Tím khói"></button>
                  <button class="swatch ${designColor === "#91a89b" ? "active" : ""}" style="--swatch:#91a89b" data-color="#91a89b" type="button" aria-label="Xanh sage"></button>
                </div>
                <div class="color-wheel-row">
                  <input type="color" id="textColorPicker" value="${designColor}" aria-label="Chọn màu chữ" />
                  <input type="text" id="textColorHex" value="${designColor}" maxlength="7" aria-label="Mã màu chữ" />
                </div>
              </div>
              <label style="margin-top:14px;">Màu nền thiệp
                <select id="backgroundChoice">
                  <option value="#fffefa" ${designBackground === "#fffefa" ? "selected" : ""}>Trắng kem</option>
                  <option value="#fff3f4" ${designBackground === "#fff3f4" ? "selected" : ""}>Hồng phấn</option>
                  <option value="#f1f3eb" ${designBackground === "#f1f3eb" ? "selected" : ""}>Xanh lá nhạt</option>
                </select>
              </label>
              <div class="color-wheel-row">
                <input type="color" id="bgColorPicker" value="${designBackground}" aria-label="Chọn màu nền thiệp" />
                <input type="text" id="bgColorHex" value="${designBackground}" maxlength="7" aria-label="Mã màu nền thiệp" />
              </div>
            </div>

            <div class="editor-panel" data-editor-panel="background">
              <div class="editor-color">
                <span>Kéo thả icon vào thiệp (hoặc bấm để thêm)</span>
                <div class="icon-palette" id="iconPalette">
                  <button type="button" class="drag-icon-item" draggable="true" data-icon="♥">♥</button>
                  <button type="button" class="drag-icon-item" draggable="true" data-icon="💍">💍</button>
                  <button type="button" class="drag-icon-item" draggable="true" data-icon="🌸">🌸</button>
                  <button type="button" class="drag-icon-item" draggable="true" data-icon="🦋">🦋</button>
                  <button type="button" class="drag-icon-item" draggable="true" data-icon="🎀">🎀</button>
                  <button type="button" class="drag-icon-item" draggable="true" data-icon="✨">✨</button>
                  <button type="button" class="drag-icon-item" draggable="true" data-icon="👑">👑</button>
                  <button type="button" class="drag-icon-item" draggable="true" data-icon="🥂">🥂</button>
                </div>
                <small class="muted-copy">Mẹo: Kéo icon trên thiệp để đổi vị trí, bấm đúp để xóa.</small>
              </div>
            </div>

            <div class="editor-panel" data-editor-panel="size">
              <label>Bố cục &amp; Kích thước thiệp
                <select id="cardSize">
                  <option value="portrait" ${designSize === "portrait" ? "selected" : ""}>Thiệp đứng (10 × 15 cm)</option>
                  <option value="classic" ${designSize === "classic" ? "selected" : ""}>Thiệp ngang (15 × 10 cm)</option>
                  <option value="landscape-wide" ${designSize === "landscape-wide" ? "selected" : ""}>Thiệp ngang rộng (20 × 10 cm)</option>
                  <option value="square" ${designSize === "square" ? "selected" : ""}>Thiệp vuông (15 × 15 cm)</option>
                </select>
              </label>
              <label>Mẫu thiệp đang chọn
                <strong style="display:block;margin-top:6px;color:#720002;font-size:14px;">${escapeHtml(selectedProduct.name)}</strong>
              </label>
            </div>
          </div>
        </div>

        <div class="designer-figma-canvas">
          <div class="designer-figma-stage">
            <div class="card-preview ${designSize}" id="cardPreview" style="color:${designColor};background-color:${designBackground};--card-icon:'${designIcon === "none" ? "" : designIcon}'">
              <small>D N T</small>
              <strong id="previewName">${escapeHtml(designName)}</strong>
              <span id="previewText">${escapeHtml(designText)}</span>
              <b id="previewDate">${escapeHtml(designDate)}</b>
              <img class="uploaded-card-image" id="uploadedCardImage" alt="" hidden />
            </div>
          </div>

          <div class="designer-figma-bottom-actions">
            <div class="designer-figma-order-inline">
              <select id="quantity" aria-label="Số lượng"><option value="50">50 thiệp</option><option value="100" selected>100 thiệp</option><option value="150">150 thiệp</option><option value="200">200 thiệp</option></select>
              <select id="paper" aria-label="Chất liệu"><option value="0">Canson 300gsm</option><option value="80000">Giấy mỹ thuật +80.000đ</option></select>
              <select id="finish" aria-label="Hoàn thiện"><option value="0">Phủ mờ</option><option value="120000">Ép kim +120.000đ</option><option value="180000">Ép nhũ +180.000đ</option></select>
              <strong id="totalPrice" style="color:#720002;font-size:16px;padding:0 6px;">690.000đ</strong>
            </div>
            <div class="zoom-controls">
              <button type="button" id="zoomOut">−</button>
              <span id="zoomLabel">100%</span>
              <button type="button" id="zoomIn">+</button>
            </div>
          </div>

          <dialog class="design-preview-dialog" id="previewDialog"><button class="preview-dialog-close" type="button" id="closePreview" aria-label="Đóng">×</button><div class="preview-modal-content"></div></dialog>
        </div>

        <div class="designer-figma-right-rail">
          <div style="display:grid;gap:6px;justify-items:end;">
            <button class="designer-figma-link-btn" type="button" id="previewDesign">Preview</button>
            <button class="designer-figma-link-btn" type="button" id="downloadDesign" style="font-family:'Playfair Display',serif;font-size:16px;font-weight:600;">Tải SVG</button>
          </div>
          <div style="display:grid;gap:8px;justify-items:end;">
            <button class="designer-figma-link-btn" type="button" id="saveDesign">Save</button>
            <button class="designer-figma-add-btn" type="button" id="addCart">Add to cart</button>
          </div>
        </div>
      </section>
    </section>
  `;
}

function guidePage() {
  return `<section class="page">${figmaBanner("Hàng trăm mẫu thiệp thiết kế sẵn, dễ dàng tùy chỉnh theo phong cách của bạn")}<section class="how-section"><div class="steps"><article><span>01</span><h3>Bắt đầu thiết kế</h3><p>Nhấn nút tạo thiệp trên thanh menu để bắt đầu sáng tạo thiệp của bạn.</p><a class="text-button" href="#designer">Bắt đầu thiết kế</a></article><article><span>02</span><h3>Chọn mẫu và tùy chỉnh</h3><p>Chọn mẫu thiệp yêu thích, sau đó chỉnh sửa văn bản, hình ảnh, màu sắc theo ý thích.</p><a class="text-button" href="#collections">Chọn mẫu</a></article><article><span>03</span><h3>Lưu và đặt hàng</h3><p>Sau khi hoàn tất, nhấn “Save” hoặc “Add to cart” để tiếp tục thanh toán.</p><a class="text-button" href="#cart">Lưu và đặt hàng</a></article></div></section></section>`;
}

function chatboxPage() {
  return `
    <section class="page">
      ${figmaBanner("Trợ lý tư vấn thiết kế & đặt in thiệp DNT")}
      <section class="chat-figma-wrap">
        <div class="chat-figma-box">
          <div class="chat-figma-side">
            <div class="chat-figma-bot-head">
              <img src="assets/figma/bot-avatar.png" alt="DNT Bot" />
              <div>
                <strong style="color:#720002;font-size:18px;display:block;">DNT</strong>
                <small style="color:#2b8a3e;font-weight:700;">● Online</small>
              </div>
            </div>
            <button type="button" class="chat-figma-chip" data-chat-prompt="Bạn cần DNT hỗ trợ ?">Bạn cần DNT hỗ trợ ?</button>
            <button type="button" class="chat-figma-chip" data-chat-prompt="Hướng dẫn sử dụng ?">Hướng dẫn sử dụng ?</button>
            <button type="button" class="chat-figma-chip" data-chat-prompt="Kiểm tra đơn hàng ?">Kiểm tra đơn hàng ?</button>
          </div>
          <div class="chat-figma-main">
            <div class="chat-figma-msgs" id="chatboxMessages">
              <div class="chat-bubble bot">
                <span class="chat-avatar">DNT</span>
                <div class="chat-text">Xin chào! Mình là trợ lý của <strong>DNT</strong>. Bạn cần mình hỗ trợ gì hôm nay?</div>
              </div>
            </div>
            <form class="chat-figma-form" id="chatboxForm">
              <input id="chatboxInput" type="text" placeholder="Xin chào DNT..." autocomplete="off" required />
              <button class="chat-figma-send" type="submit" aria-label="Gửi">➤</button>
            </form>
          </div>
        </div>
      </section>
    </section>
  `;
}

function authPage(mode) {
  const recovery = mode === "recovery";
  const register = mode === "register";
  const reset = mode === "reset";
  const title = recovery ? "QUÊN MẬT KHẨU" : register ? "TẠO TÀI KHOẢN" : reset ? "ĐẶT MẬT KHẨU MỚI" : "ĐĂNG NHẬP";
  const subtitle = recovery ? "Nhập email hoặc số điện thoại để nhận mã xác thực." : register ? "Tạo tài khoản DNT để lưu thiết kế và đặt in thiệp." : reset ? "Chọn mật khẩu mới cho tài khoản của bạn." : "Đăng nhập DNT để tiếp tục thiết kế thiệp theo phong cách của bạn.";
  return `<section class="auth-layout" style="background:#f8eae2;"><div class="auth-art"><div class="mini-card" style="color:#720002;"><small>D N T</small><strong>M &amp; A</strong><small>12 · 12 · 2026</small></div></div><div class="auth-card"><p class="eyebrow" style="color:#720002;">D N T</p><h1 style="color:#720002;">${title}</h1><p>${subtitle}</p>
    <form id="authForm" data-mode="${mode}">
      ${register ? `<label class="form-field">HỌ VÀ TÊN<input id="authName" type="text" required autocomplete="name" placeholder="Nguyễn Văn A" /></label>` : ""}
      ${reset ? "" : `<label class="form-field">EMAIL<input id="authEmail" type="email" required autocomplete="email" placeholder="ban@example.com" /></label>`}
      ${register ? `<label class="form-field">SỐ ĐIỆN THOẠI<input id="authPhone" type="tel" pattern="[0-9+() .-]{9,18}" autocomplete="tel" placeholder="0901 234 567" required /></label>` : ""}
      ${register ? `<label class="form-field">ĐỊA CHỈ NHẬN HÀNG<input id="authAddress" type="text" autocomplete="street-address" placeholder="Số nhà, đường, phường/xã, quận/huyện" required /></label>` : ""}
      ${reset ? `<label class="form-field">MẬT KHẨU MỚI<input id="authPassword" type="password" required minlength="8" autocomplete="new-password" placeholder="Tối thiểu 8 ký tự" /></label><label class="form-field">XÁC NHẬN MẬT KHẨU<input id="authConfirmPassword" type="password" required minlength="8" autocomplete="new-password" /></label>` : !recovery ? `<label class="form-field">MẬT KHẨU<input id="authPassword" type="password" required minlength="8" autocomplete="${register ? "new-password" : "current-password"}" placeholder="Tối thiểu 8 ký tự" /></label>` : ""}
      ${register ? `<label class="form-field">XÁC NHẬN MẬT KHẨU<input id="authConfirmPassword" type="password" required minlength="8" autocomplete="new-password" placeholder="Nhập lại mật khẩu" /></label>` : ""}
      ${!recovery && !register && !reset ? `<div class="form-options"><span></span><a href="#recovery" style="color:#720002;">QUÊN MẬT KHẨU?</a></div>` : ""}
      <button class="primary-button" type="submit" id="authSubmit" style="background:#720002;">${recovery ? "Gửi mã xác thực" : reset ? "Cập nhật mật khẩu" : register ? "ĐĂNG KÝ" : "ĐĂNG NHẬP"}</button>
    </form>
    ${register ? `<p class="switch">Đã có tài khoản? <a href="#login" style="color:#720002;">Đăng nhập</a></p>` : recovery || reset ? `<p class="switch">Bạn đã nhớ mật khẩu? <a href="#login" style="color:#720002;">Đăng nhập ngay</a></p>` : `<p class="switch">Chưa có tài khoản? <a href="#register" style="color:#720002;">Đăng ký</a></p>`}
    <p class="auth-note">${recovery ? "Chức năng đặt lại mật khẩu cần cấu hình nhà cung cấp gửi email." : "Tài khoản được lưu an toàn trên máy chủ MySQL. Google OAuth chưa được kết nối."}</p>
  </div></section>`;
}

function authPopupPage(mode) {
  const register = mode === "register";
  return `<section class="auth-popup auth-popup-dnt">
    <img class="auth-popup-flower" src="assets/figma/flower-top.png" alt="" aria-hidden="true" />
    <div class="auth-popup-brand"><img src="logo-dnt.png" alt="DNT" /></div>
    <h2 id="authDialogTitle">${register ? "TẠO TÀI KHOẢN" : "ĐĂNG NHẬP"}</h2>
    <p class="auth-popup-subtitle">${register ? "Tạo tài khoản DNT để lưu thiết kế và đặt in thiệp." : "Đăng nhập DNT để tiếp tục với những mẫu thiệp yêu thích."}</p>
    <div class="auth-mode-switch" role="tablist" aria-label="Chọn đăng nhập hoặc đăng ký">
      <button type="button" role="tab" data-auth-mode="login" aria-selected="${!register}">Đăng nhập</button>
      <button type="button" role="tab" data-auth-mode="register" aria-selected="${register}">Đăng ký</button>
    </div>
    <form id="authForm" data-mode="${register ? "register" : "login"}">
      ${register ? `<label class="form-field">HỌ VÀ TÊN<input id="authName" type="text" required autocomplete="name" placeholder="Nguyễn Văn A" /></label>` : ""}
      <label class="form-field">${register ? "EMAIL" : "EMAIL / SỐ ĐIỆN THOẠI"}<input id="authEmail" type="email" required autocomplete="email" placeholder="ngvana@gmail.com" /></label>
      ${register ? `<label class="form-field">SỐ ĐIỆN THOẠI<input id="authPhone" type="tel" pattern="0[0-9]{9,10}" autocomplete="tel" placeholder="09xxxxxxxx" required /></label>` : ""}
      ${register ? `<label class="form-field">ĐỊA CHỈ NHẬN HÀNG<input id="authAddress" type="text" autocomplete="street-address" placeholder="Số nhà, đường, phường/xã, quận/huyện" required /></label>` : ""}
      <label class="form-field">MẬT KHẨU<input id="authPassword" type="password" required minlength="8" autocomplete="${register ? "new-password" : "current-password"}" placeholder="Tối thiểu 8 ký tự" /></label>
      ${register ? `<label class="form-field">XÁC NHẬN MẬT KHẨU<input id="authConfirmPassword" type="password" required minlength="8" autocomplete="new-password" placeholder="Nhập lại mật khẩu" /></label>` : `<div class="form-options"><label><input type="checkbox" /> Ghi nhớ đăng nhập</label><a href="dangnhap.html#forgot">QUÊN MẬT KHẨU?</a></div>`}
      <button class="primary-button" type="submit">${register ? "ĐĂNG KÝ" : "ĐĂNG NHẬP"}</button>
    </form>
    <div class="auth-divider"><span>HOẶC</span></div>
    <div class="auth-social-buttons">
      <button type="button" class="auth-social-button" data-social-provider="google"><span class="google-mark" aria-hidden="true">G</span><span>Đăng nhập thông qua Google</span></button>
    </div>
    <div class="demo-login-box" aria-label="Đăng nhập nhanh Demo trên máy tính">
      <div class="demo-login-label">VÀO NHANH TÀI KHOẢN DEMO (MÁY TÍNH)</div>
      <div class="demo-login-actions">
        <button type="button" class="demo-login-btn" data-demo-role="customer">👤 Demo Khách hàng</button>
        <button type="button" class="demo-login-btn" data-demo-role="admin">🛡 Demo Quản lý</button>
      </div>
    </div>
    <p class="auth-social-note" id="authSocialNote" aria-live="polite"></p>
  </section>`;
}

function showAuthDialog(mode = "login", returnTo = "") {
  const dialog = document.querySelector("#authDialog");
  if (returnTo) sessionStorage.setItem("eclatReturnTo", returnTo);
  else if (!dialog.open) sessionStorage.removeItem("eclatReturnTo");
  document.querySelector("#authDialogContent").innerHTML = authPopupPage(mode);
  bindAuthForm(document.querySelector("#authDialogContent #authForm"));
  bindSocialAuth(document.querySelector("#authDialogContent"));
  bindDemoAuth(document.querySelector("#authDialogContent"));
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

function bindDemoAuth(root = document) {
  root.querySelectorAll("[data-demo-role]").forEach((button) => {
    button.addEventListener("click", async () => {
      const note = root.querySelector("#authSocialNote");
      const role = button.dataset.demoRole;
      button.disabled = true;
      try {
        const result = await apiRequest("/api/auth/demo", {
          method: "POST",
          body: JSON.stringify({ role })
        });
        saveAuthSession(result.user);
        ordersLoaded = false;
        ordersLoadError = false;
        closeAuthDialog();
        if (result.user?.role === "admin") {
          window.location.href = "quanly.html";
          return;
        }
        const returnTo = sessionStorage.getItem("eclatReturnTo") || "home";
        returnAfterAuthentication(returnTo);
        showToast("Đã vào tài khoản Demo Khách hàng.");
      } catch (error) {
        const msg = error.message || "Không thể đăng nhập tài khoản Demo.";
        if (note) note.textContent = msg;
        showToast(msg);
        button.disabled = false;
      }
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
  const cards = visible.map(({ item, index }) => `<article class="saved-item"><div class="mini-card" style="color:${/^#[0-9a-f]{6}$/i.test(item.color || "") ? item.color : "#720002"};background-color:${/^#[0-9a-f]{6}$/i.test(item.background || "") ? item.background : "#fffefa"}"><small>${escapeHtml(item.productName || "THIỆP MỜI")}</small><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.date)}</small></div><div class="saved-status">${escapeHtml(item.status || "Đã lưu")}</div><div class="saved-actions"><button class="ghost-button" type="button" data-favorite="${index}" aria-pressed="${Boolean(item.favorite)}">${item.favorite ? "♥ Yêu thích" : "♡ Yêu thích"}</button><button class="ghost-button" type="button" data-edit="${index}">Chỉnh sửa</button><button class="ghost-button" type="button" data-remove-saved="${index}">Xóa</button></div></article>`).join("");
  return `<section class="page">${figmaBanner("Những mẫu thiệp bạn đã lưu để tham khảo và chỉnh sửa")}<div class="saved-layout"><div class="saved-filters" role="group" aria-label="Lọc thiệp đã lưu"><button type="button" class="${savedFilter === "all" ? "active" : ""}" data-saved-filter="all">Tất cả</button><button type="button" class="${savedFilter === "editing" ? "active" : ""}" data-saved-filter="editing">Đang chỉnh sửa</button><button type="button" class="${savedFilter === "favorite" ? "active" : ""}" data-saved-filter="favorite">Mẫu yêu thích</button></div>${cards ? `<div class="saved-grid">${cards}</div>` : `<div class="empty-state"><h2>${saved.length ? "Chưa có thiệp trong mục này" : "Chưa có thiệp nào được lưu"}</h2><p>Thiết kế thiệp và lưu lại để tham khảo hoặc chỉnh sửa.</p><a class="primary-button" href="#designer" style="margin-top:20px">Tạo thiệp</a></div>`}</div></section>`;
}

function cartPage() {
  if (!cart.length) {
    return `<section class="page">${figmaBanner("Những thiết kế bạn đã chọn")}<div class="commerce-figma-wrap"><h2 class="commerce-figma-title">Giỏ Hàng</h2><div class="empty-state"><h2>Giỏ hàng đang trống</h2><p>Chọn một mẫu thiệp để bắt đầu thiết kế.</p><a class="commerce-pay-btn" href="#collections" style="width:auto;padding:0 24px;margin-top:16px">Xem mẫu thiệp</a></div></div></section>`;
  }
  const allChecked = cart.every((item) => item.selected !== false);
  const selectedSubtotal = cart.reduce((sum, item) => sum + (item.selected === false ? 0 : item.total), 0);
  const summary = computeCartSummary(selectedSubtotal);
  return `
    <section class="page">
      ${figmaBanner("Những thiết kế bạn đã chọn")}
      <div class="commerce-figma-wrap">
        <h2 class="commerce-figma-title">Giỏ Hàng</h2>
        <div class="commerce-figma-grid">
          <div>
            <div class="commerce-table-head">
              <input type="checkbox" class="commerce-check" id="cartCheckAll" ${allChecked ? "checked" : ""} aria-label="Chọn tất cả" />
              <span>Sản phẩm (${cart.length})</span>
              <span>Giá tiền</span>
              <span>Số lượng</span>
              <span>Tổng giá</span>
              <button type="button" id="clearCartBtn" title="Xóa tất cả" style="background:none;border:0;color:#fff;cursor:pointer;font-size:16px;">🗑</button>
            </div>
            <div class="commerce-table-body">
              ${cart.map((item, index) => {
                const matched = products.find((p) => p.name === item.name);
                const thumb = item.imageData || matched?.image || "assets/figma/cart-1.png";
                return `
                  <article class="commerce-row">
                    <input type="checkbox" class="commerce-check" data-cart-check="${index}" ${item.selected !== false ? "checked" : ""} aria-label="Chọn ${escapeHtml(item.name)}" />
                    <div class="commerce-prod">
                      <img src="${escapeHtml(thumb)}" alt="${escapeHtml(item.name)}" />
                      <div>
                        <strong style="display:block;font-size:14px;">${escapeHtml(item.name)}</strong>
                        <small style="color:var(--muted);">${escapeHtml(item.coupleName || "")} · ${escapeHtml(item.paper || "")}</small>
                      </div>
                    </div>
                    <span>${formatVnd(item.unitPrice || 3200)}</span>
                    <div class="commerce-qty">
                      <button type="button" data-cart-step="${index}" data-delta="-50">−</button>
                      <span>${item.quantity}</span>
                      <button type="button" data-cart-step="${index}" data-delta="50">+</button>
                    </div>
                    <span class="commerce-price-red">${formatVnd(item.total)}</span>
                    <button type="button" data-remove-cart="${index}" title="Xóa" style="background:none;border:0;color:#720002;cursor:pointer;font-size:16px;">🗑</button>
                  </article>
                `;
              }).join("")}
            </div>
          </div>

          <aside class="commerce-summary-card">
            ${renderOrderSummaryRows(summary)}
            <a class="commerce-pay-btn" href="#checkout">Thanh toán</a>
          </aside>
        </div>
      </div>
    </section>
  `;
}

function checkoutPage() {
  if (!cart.length) return `<section class="page">${figmaBanner("Những thiết kế bạn đã chọn")}<div class="commerce-figma-wrap"><h2 class="commerce-figma-title">Giỏ hàng đang trống</h2><a class="commerce-pay-btn" href="#collections" style="width:auto;padding:0 24px;">Chọn mẫu thiệp</a></div></section>`;
  const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
  const summary = computeCartSummary(subtotal);
  const profile = currentSession || {};
  return `
    <section class="page">
      ${figmaBanner("Những thiết kế bạn đã chọn")}
      <div class="commerce-figma-wrap">
        <h2 class="commerce-figma-title">Thanh Toán</h2>
        <form class="commerce-figma-grid" id="checkoutForm">
          <div>
            <div class="checkout-addr-card">
              <h3 style="margin:0 0 14px;font-size:16px;color:#49363b;">📍 Địa chỉ giao hàng</h3>
              <div class="form-grid">
                <label class="form-field">Họ và tên<input id="checkoutName" required autocomplete="name" value="${escapeHtml(profile.full_name || profile.name || "")}" placeholder="Nguyễn Văn A" /></label>
                <label class="form-field">Số điện thoại<input id="checkoutPhone" type="tel" required pattern="[0-9+() .-]{9,18}" autocomplete="tel" value="${escapeHtml(profile.phone || "")}" placeholder="0901 234 567" /></label>
                <label class="form-field wide">Email<input id="checkoutEmail" type="email" required autocomplete="email" value="${escapeHtml(currentUser || "")}" placeholder="ban@example.com" /></label>
                <label class="form-field wide">Địa chỉ nhận hàng<textarea id="checkoutAddress" required autocomplete="street-address" placeholder="Số nhà, đường, phường/xã, quận/huyện">${escapeHtml(profile.address || "")}</textarea></label>
              </div>
              <div class="payment-methods" style="margin-top:12px;">
                <label class="payment-option"><input type="radio" name="paymentMethod" value="bank_transfer" checked /><span>Chuyển khoản ngân hàng (VietQR)</span><small>Miễn phí</small></label>
                <label class="payment-option"><input type="radio" name="paymentMethod" value="cod" /><span>Thanh toán khi nhận hàng (COD)</span><small>Miễn phí</small></label>
              </div>
              <p class="payment-warning">Đơn tạo mới sẽ ở trạng thái <strong>chờ thanh toán</strong> cho đến khi hệ thống xác nhận giao dịch.</p>
            </div>

            <div class="commerce-table-head" style="grid-template-columns:2.4fr 1fr 1fr 1fr;">
              <span>Sản phẩm (${cart.length})</span>
              <span>Giá tiền</span>
              <span>Số lượng</span>
              <span>Tổng giá</span>
            </div>
            <div class="commerce-table-body">
              ${cart.map((item) => {
                const matched = products.find((p) => p.name === item.name);
                const thumb = item.imageData || matched?.image || "assets/figma/cart-1.png";
                return `
                  <div class="commerce-row" style="grid-template-columns:2.4fr 1fr 1fr 1fr;">
                    <div class="commerce-prod">
                      <img src="${escapeHtml(thumb)}" alt="${escapeHtml(item.name)}" />
                      <strong>${escapeHtml(item.name)}</strong>
                    </div>
                    <span>${formatVnd(item.unitPrice || 3200)}</span>
                    <span>x${item.quantity}</span>
                    <span class="commerce-price-red">${formatVnd(item.total)}</span>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <aside class="commerce-summary-card">
            ${renderOrderSummaryRows(summary)}
            <button class="commerce-pay-btn" type="submit">Thanh toán</button>
          </aside>
        </form>
      </div>
    </section>
  `;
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
  const fonts = { luxurious:'"Luxurious Roman", serif', script:'"Great Vibes", cursive', serif:'"Playfair Display", serif', sans:'"DM Sans", sans-serif' };
  const fontChoice = document.querySelector("#fontChoice");
  const previewTextEl = document.querySelector("#previewText");
  const previewNameEl = document.querySelector("#previewName");
  if (fontChoice && previewNameEl) {
    previewNameEl.style.fontFamily = fonts[fontChoice.value] || fonts.script;
    if (previewTextEl) previewTextEl.style.fontFamily = fonts[fontChoice.value] || fonts.serif;
  }
  coupleName?.addEventListener("input", (e) => previewNameEl.textContent = e.target.value || "Tên của bạn");
  inviteText?.addEventListener("input", (e) => previewTextEl.textContent = e.target.value || "Lời mời");
  eventDate?.addEventListener("input", (e) => document.querySelector("#previewDate").textContent = e.target.value || "Ngày tổ chức");
  fontChoice?.addEventListener("change", (e) => {
    const f = fonts[e.target.value] || fonts.script;
    if (previewNameEl) previewNameEl.style.fontFamily = f;
    if (previewTextEl) previewTextEl.style.fontFamily = f;
  });
  document.querySelector("#fontWeightChoice")?.addEventListener("change", (e) => {
    if (previewTextEl) previewTextEl.style.fontWeight = e.target.value;
  });
  document.querySelector("#fontSizeChoice")?.addEventListener("change", (e) => {
    if (previewTextEl) previewTextEl.style.fontSize = Math.max(12, Number(e.target.value) * 0.55) + "px";
  });
  document.querySelector("#lineHeightChoice")?.addEventListener("change", (e) => {
    if (previewTextEl) previewTextEl.style.lineHeight = e.target.value;
  });
  document.querySelector("#letterSpacingChoice")?.addEventListener("change", (e) => {
    if (previewTextEl) previewTextEl.style.letterSpacing = e.target.value;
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
    document.querySelector(".swatch.active")?.classList.remove("active");
    swatch.classList.add("active");
    cardPreview.style.color = swatch.dataset.color;
    const p = document.querySelector("#textColorPicker");
    const h = document.querySelector("#textColorHex");
    if (p) p.value = swatch.dataset.color;
    if (h) h.value = swatch.dataset.color;
  }));
  const textColorPicker = document.querySelector("#textColorPicker");
  const textColorHex = document.querySelector("#textColorHex");
  textColorPicker?.addEventListener("input", (e) => {
    cardPreview.style.color = e.target.value;
    if (textColorHex) textColorHex.value = e.target.value;
  });
  textColorHex?.addEventListener("input", (e) => {
    if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) {
      cardPreview.style.color = e.target.value;
      if (textColorPicker) textColorPicker.value = e.target.value;
    }
  });
  document.querySelector("#backgroundChoice")?.addEventListener("change", (e) => {
    cardPreview.style.backgroundColor = e.target.value;
    const bp = document.querySelector("#bgColorPicker");
    const bh = document.querySelector("#bgColorHex");
    if (bp) bp.value = e.target.value;
    if (bh) bh.value = e.target.value;
  });
  const bgColorPicker = document.querySelector("#bgColorPicker");
  const bgColorHex = document.querySelector("#bgColorHex");
  bgColorPicker?.addEventListener("input", (e) => {
    cardPreview.style.backgroundColor = e.target.value;
    if (bgColorHex) bgColorHex.value = e.target.value;
  });
  bgColorHex?.addEventListener("input", (e) => {
    if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) {
      cardPreview.style.backgroundColor = e.target.value;
      if (bgColorPicker) bgColorPicker.value = e.target.value;
    }
  });
  document.querySelector("#frameChoice")?.addEventListener("change", (e) => {
    cardPreview.classList.remove("frame-classic", "frame-floral", "frame-minimal");
    if (e.target.value !== "none") cardPreview.classList.add("frame-" + e.target.value);
  });
  function addDroppedIcon(symbol, xPct, yPct) {
    const el = document.createElement("span");
    el.className = "dropped-card-icon";
    el.textContent = symbol;
    el.style.left = xPct + "%";
    el.style.top = yPct + "%";
    el.title = "Kéo để di chuyển · Bấm đúp để xóa";
    el.addEventListener("dblclick", () => el.remove());
    let dragging = false;
    el.addEventListener("pointerdown", (ev) => {
      dragging = true;
      el.setPointerCapture(ev.pointerId);
    });
    el.addEventListener("pointermove", (ev) => {
      if (!dragging) return;
      const rect = cardPreview.getBoundingClientRect();
      const x = Math.max(5, Math.min(95, ((ev.clientX - rect.left) / rect.width) * 100));
      const y = Math.max(5, Math.min(95, ((ev.clientY - rect.top) / rect.height) * 100));
      el.style.left = x + "%";
      el.style.top = y + "%";
    });
    el.addEventListener("pointerup", () => { dragging = false; });
    cardPreview.appendChild(el);
  }
  document.querySelectorAll(".drag-icon-item").forEach((btn) => {
    btn.addEventListener("dragstart", (e) => {
      e.dataTransfer?.setData("text/plain", btn.dataset.icon);
    });
    btn.addEventListener("click", () => addDroppedIcon(btn.dataset.icon, 50, 20));
  });
  cardPreview?.addEventListener("dragover", (e) => e.preventDefault());
  cardPreview?.addEventListener("drop", (e) => {
    e.preventDefault();
    const symbol = e.dataTransfer?.getData("text/plain");
    if (!symbol) return;
    const rect = cardPreview.getBoundingClientRect();
    const x = Math.max(5, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(5, Math.min(95, ((e.clientY - rect.top) / rect.height) * 100));
    addDroppedIcon(symbol, x, y);
  });
  document.querySelector("#cardSize")?.addEventListener("change", (e) => {
    cardPreview.classList.remove("portrait", "classic", "landscape-wide", "square");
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
    const color = document.querySelector("#textColorHex")?.value || document.querySelector(".swatch.active")?.dataset.color || initialColor;
    const background = document.querySelector("#bgColorHex")?.value || document.querySelector("#backgroundChoice")?.value || "#fffefa";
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
      color:document.querySelector("#textColorHex")?.value || document.querySelector(".swatch.active")?.dataset.color || initialColor, quantity:Number(quantity.value), unitPrice:selectedProduct.unitPrice,
      paper:paper.options[paper.selectedIndex].text, paperAmount:Number(paper.value),
      finish:finish.options[finish.selectedIndex].text, finishAmount:Number(finish.value), total:Number(totalText),
      font:document.querySelector("#fontChoice").value,
      background:document.querySelector("#bgColorHex")?.value || document.querySelector("#backgroundChoice")?.value || "#fffefa",
      icon:document.querySelector("#iconChoice")?.value || "✿",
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
      productName:selectedProduct.name, color:document.querySelector("#textColorHex")?.value || document.querySelector(".swatch.active")?.dataset.color || initialColor,
      font:document.querySelector("#fontChoice").value,
      background:document.querySelector("#bgColorHex")?.value || document.querySelector("#backgroundChoice")?.value || "#fffefa",
      icon:document.querySelector("#iconChoice")?.value || "✿",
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
    catalogPageNumber = 1;
    catalog.innerHTML = catalogContent(activeStyleFilter);
    bindCatalog();
  }));
  document.querySelectorAll("[data-catalog-page]").forEach((button) => button.addEventListener("click", () => {
    const catalog = document.querySelector(".catalog-section");
    catalogPageNumber = Number(button.dataset.catalogPage) || 1;
    catalog.innerHTML = catalogContent(activeStyleFilter);
    bindCatalog();
  }));
  document.querySelectorAll("[data-catalog-nav]").forEach((button) => button.addEventListener("click", () => {
    const catalog = document.querySelector(".catalog-section");
    const delta = button.dataset.catalogNav === "prev" ? -1 : 1;
    catalogPageNumber = Math.max(1, catalogPageNumber + delta);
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
            phone: form.querySelector("#authPhone")?.value.trim() || "",
            address: form.querySelector("#authAddress")?.value.trim() || ""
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
      if (result.user?.role === "admin") {
        window.location.href = "quanly.html";
        return;
      }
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

  const loadDbMessages = async () => {
    if (!currentUser) return;
    try {
      const data = await apiRequest("/api/chat");
      const list = data.messages || [];
      if (!list.length) return;
      messages.innerHTML = "";
      list.forEach((m) => appendMessage(m.senderRole === "admin" ? "bot" : "user", m.message));
    } catch (_) {}
  };
  loadDbMessages();

  const sendToServer = async (text) => {
    if (!currentUser) return;
    try {
      await apiRequest("/api/chat", { method: "POST", body: JSON.stringify({ message: text }) });
    } catch (_) {}
  };

  document.querySelectorAll("[data-chat-prompt]").forEach((chip) => {
    chip.addEventListener("click", () => {
      const prompt = chip.dataset.chatPrompt;
      appendMessage("user", prompt);
      sendToServer(prompt);
      if (!currentUser) appendMessage("bot", replyFor(prompt));
    });
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    appendMessage("user", text);
    input.value = "";
    sendToServer(text);
    if (!currentUser) appendMessage("bot", replyFor(text));
  });
}

function bindHomeShowcase() {
  const grid = document.querySelector("#homeCollageGrid");
  if (!grid) return;
  const updateSlide = (nextIdx) => {
    homeArrivalSlide = ((nextIdx % 3) + 3) % 3;
    grid.innerHTML = homeArrivalsMarkup(homeArrivalSlide);
    document.querySelectorAll("[data-home-dot]").forEach((dot) => {
      dot.classList.toggle("active", Number(dot.dataset.homeDot) === homeArrivalSlide);
    });
  };
  document.querySelectorAll("[data-home-slide]").forEach((btn) => {
    btn.addEventListener("click", () => updateSlide(homeArrivalSlide + Number(btn.dataset.homeSlide || 1)));
  });
  document.querySelectorAll("[data-home-dot]").forEach((dot) => {
    dot.addEventListener("click", () => updateSlide(Number(dot.dataset.homeDot || 0)));
  });
}

function bindPageEvents() {
  bindProductCards();
  bindHomeShowcase();
  bindChatbox();
  bindCatalog();
  bindDesigner();
  bindAuthForm(document.querySelector("#authForm"));
  bindDemoAuth(document);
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
  document.querySelector("#cartCheckAll")?.addEventListener("change", (e) => {
    const checked = e.target.checked;
    cart.forEach((item) => { item.selected = checked; });
    localStorage.setItem("eclatCart", JSON.stringify(cart));
    render();
  });
  document.querySelectorAll("[data-cart-check]").forEach((box) => box.addEventListener("change", () => {
    const item = cart[Number(box.dataset.cartCheck)];
    if (!item) return;
    item.selected = box.checked;
    localStorage.setItem("eclatCart", JSON.stringify(cart));
    render();
  }));
  document.querySelector("#clearCartBtn")?.addEventListener("click", () => {
    cart = [];
    localStorage.setItem("eclatCart", "[]");
    updateHeader();
    render();
  });
  document.querySelectorAll("[data-cart-step]").forEach((button) => button.addEventListener("click", () => {
    const item = cart[Number(button.dataset.cartStep)];
    if (!item) return;
    const nextQty = Math.max(50, Number(item.quantity || 50) + Number(button.dataset.delta || 0));
    item.quantity = nextQty;
    const unit = item.unitPrice || 3200;
    item.total = nextQty * unit + (item.paperAmount || 0) + (item.finishAmount || 0);
    localStorage.setItem("eclatCart", JSON.stringify(cart));
    updateHeader();
    render();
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
document.querySelector("#searchNavButton")?.addEventListener("click", () => {
  navigate("collections");
  window.setTimeout(() => document.querySelector("#templateSearch")?.focus(), 460);
});
document.querySelector("#navChatButton")?.addEventListener("click", () => {
  document.querySelector("#mainNav").classList.remove("open");
  document.querySelector("#menuButton").setAttribute("aria-expanded", "false");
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
  if (location.protocol !== "file:" || window.DntLocalDemo?.isFileMode()) {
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
