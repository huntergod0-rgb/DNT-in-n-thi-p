(function () {
  if (document.getElementById("dntGlobalFooter")) return;

  const legalDocs = {
    company: {
      title: "Thông tin doanh nghiệp DNT",
      body: "Đơn vị: Hộ kinh doanh Thiết kế & In ấn DNT (Thông tin tượng trưng).\nMã số hộ kinh doanh: 0109998888.\nĐịa chỉ: 123 Đường Mẫu Thiết Kế, Quận 1, TP. Hồ Chí Minh.\nEmail hỗ trợ: support@dnt-print.example · Hotline: 0900 000 000."
    },
    privacy: {
      title: "Chính sách bảo mật",
      body: "DNT thu thập họ tên, email, số điện thoại, địa chỉ nhận hàng và dữ liệu thiết kế thiệp chỉ để phục vụ in ấn, giao hàng và hỗ trợ khách hàng. Thông tin không được chia sẻ cho bên thứ ba ngoài đơn vị vận chuyển."
    },
    terms: {
      title: "Điều khoản dịch vụ",
      body: "Khách hàng chịu trách nhiệm về nội dung chữ, hình ảnh và bản quyền trên mẫu thiệp tự thiết kế. DNT có quyền từ chối in các nội dung vi phạm pháp luật hoặc thuần phong mỹ tục."
    },
    trading: {
      title: "Điều kiện giao dịch chung",
      body: "Đơn hàng chỉ được đưa vào in ấn sau khi khách hàng xác nhận mẫu thiết kế cuối cùng và hoàn tất đặt hàng trên hệ thống."
    },
    payment: {
      title: "Chính sách thanh toán",
      body: "Hỗ trợ thanh toán khi nhận hàng (COD) hoặc chuyển khoản theo thông tin xác nhận đơn hàng của DNT."
    },
    refund: {
      title: "Chính sách hoàn tiền & Đổi trả",
      body: "DNT hỗ trợ in lại miễn phí hoặc hoàn tiền nếu sản phẩm in sai mẫu đã duyệt, sai quy cách giấy hoặc hư hỏng do quá trình vận chuyển."
    },
    process: {
      title: "Quy trình giao dịch",
      body: "Bước 1: Chọn mẫu & thiết kế thiệp → Bước 2: Thêm vào giỏ hàng & đặt in → Bước 3: DNT kiểm tra file & in ấn → Bước 4: Giao hàng & nhận thiệp."
    },
    content: {
      title: "Chính sách nội dung",
      body: "Mọi mẫu thiệp, hình minh họa và bố cục trên DNT thuộc quyền sử dụng cho mục đích đặt in cá nhân/sự kiện của khách hàng."
    },
    about: {
      title: "Về DNT",
      body: "DNT là nền tảng thiết kế và đặt in thiệp mời trực tuyến (thiệp cưới, sinh nhật, khai trương, sự kiện) giúp bạn tự tay tạo nên tấm thiệp mang dấu ấn riêng."
    }
  };

  const style = document.createElement("style");
  style.textContent = `
    .dnt-footer {
      background: #f1dcd5;
      color: #49363b;
      padding: 48px 5.5% 28px;
      margin-top: 0;
      font-size: 13px;
      line-height: 1.7;
      border-top: 1px solid rgba(114,0,2,0.12);
    }
    .dnt-footer-grid {
      max-width: 1200px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: 1.4fr 1fr 1fr;
      gap: 36px;
      padding-bottom: 32px;
      border-bottom: 1px solid rgba(114,0,2,0.14);
    }
    .dnt-footer-brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-family: "Grand Hotel", cursive;
      font-size: 28px;
      font-weight: 400;
      color: #720002;
      text-decoration: none;
      margin-bottom: 12px;
    }
    .dnt-footer-mark {
      width: 48px;
      height: 48px;
      border: 1px solid rgba(114,0,2,0.2);
      border-radius: 50%;
      display: grid;
      place-items: center;
      overflow: hidden;
      background: #fff;
    }
    .dnt-footer-mark img {
      width: 100%;
      height: 100%;
      max-width: 48px;
      max-height: 48px;
      object-fit: contain;
      display: block;
    }
    .dnt-footer h3 {
      margin: 0 0 12px;
      font-size: 14px;
      font-weight: 700;
      color: #720002;
    }
    .dnt-footer-links {
      display: grid;
      gap: 8px;
    }
    .dnt-footer-links a,
    .dnt-footer-links button {
      background: none;
      border: 0;
      padding: 0;
      text-align: left;
      color: #49363b;
      font-size: 13px;
      cursor: pointer;
      text-decoration: none;
    }
    .dnt-footer-links a:hover,
    .dnt-footer-links button:hover {
      color: #720002;
      text-decoration: underline;
    }
    .dnt-footer-bottom {
      max-width: 1200px;
      margin: 20px auto 0;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 12px;
      color: #6e565c;
      font-size: 12px;
    }
    .dnt-legal-dialog {
      max-width: 520px;
      width: calc(100% - 32px);
      border: 1px solid var(--line, #eadcdf);
      border-radius: 8px;
      padding: 24px;
      background: var(--paper, #fffdfb);
      color: var(--ink, #49363b);
    }
    .dnt-legal-dialog::backdrop {
      background: rgba(20, 17, 18, 0.55);
    }
    .dnt-legal-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 12px;
    }
    .dnt-legal-head h4 {
      margin: 0;
      font-family: "Playfair Display", serif;
      font-size: 20px;
    }
    .dnt-legal-close {
      border: 0;
      background: transparent;
      font-size: 22px;
      cursor: pointer;
      color: var(--ink, #49363b);
    }
    .dnt-legal-body {
      margin: 0;
      white-space: pre-line;
      font-size: 14px;
      line-height: 1.65;
    }
    @media (max-width: 768px) {
      .dnt-footer-grid {
        grid-template-columns: 1fr;
        gap: 24px;
      }
    }
  `;
  document.head.appendChild(style);

  const footer = document.createElement("footer");
  footer.id = "dntGlobalFooter";
  footer.className = "dnt-footer";
  footer.innerHTML = `
    <div class="dnt-footer-grid">
      <div>
        <a class="dnt-footer-brand" href="index.html">
          <span class="dnt-footer-mark"><img src="logo-dnt.png" alt="DNT" /></span>
          <span>DNT</span>
        </a>
        <p style="margin:0 0 10px;color:#49363b;">
          Nền tảng thiết kế và đặt in thiệp mời trực tuyến hiện đại, tinh tế, giúp bạn gửi trao lời mời trọn vẹn cho mọi dịp đặc biệt.
        </p>
        <p style="margin:0;color:#720002;font-weight:600;">Website: DNT · Thiết kế &amp; In ấn Thiệp</p>
      </div>

      <div>
        <h3>Sản phẩm</h3>
        <div class="dnt-footer-links">
          <a href="index.html#collections">Mẫu thiệp nổi bật</a>
          <a href="index.html#designer">Thiết kế thiệp online</a>
          <a href="index.html#saved">Thiệp đã lưu</a>
          <a href="index.html#guide">Hướng dẫn đặt in</a>
          <a href="hosokhachhang.html">Theo dõi đơn hàng</a>
        </div>
      </div>

      <div>
        <h3>Pháp lý</h3>
        <div class="dnt-footer-links">
          <button type="button" data-legal="company">Thông tin doanh nghiệp</button>
          <button type="button" data-legal="privacy">Chính sách bảo mật</button>
          <button type="button" data-legal="terms">Điều khoản dịch vụ</button>
          <button type="button" data-legal="trading">Điều kiện giao dịch chung</button>
          <button type="button" data-legal="payment">Chính sách thanh toán</button>
          <button type="button" data-legal="refund">Chính sách hoàn tiền</button>
          <button type="button" data-legal="process">Quy trình giao dịch</button>
          <button type="button" data-legal="content">Chính sách nội dung</button>
          <button type="button" data-legal="about">Về DNT</button>
        </div>
      </div>
    </div>

    <div class="dnt-footer-bottom">
      <div>
        <strong>HỘ KINH DOANH THIẾT KẾ &amp; IN ẤN DNT</strong> · Mã số tượng trưng: 0109998888<br />
        Địa chỉ: 123 Đường Mẫu Thiết Kế, Quận 1, TP. Hồ Chí Minh · Email: support@dnt-print.example
      </div>
      <div>© 2026 DNT. All Rights Reserved.</div>
    </div>

    <dialog class="dnt-legal-dialog" id="dntLegalDialog">
      <div class="dnt-legal-head">
        <h4 id="dntLegalTitle"></h4>
        <button type="button" class="dnt-legal-close" id="dntLegalClose" aria-label="Đóng">×</button>
      </div>
      <p class="dnt-legal-body" id="dntLegalBody"></p>
    </dialog>
  `;
  document.body.appendChild(footer);

  const dialog = document.getElementById("dntLegalDialog");
  const titleEl = document.getElementById("dntLegalTitle");
  const bodyEl = document.getElementById("dntLegalBody");

  footer.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-legal]");
    if (!btn) return;
    const doc = legalDocs[btn.dataset.legal];
    if (!doc) return;
    titleEl.textContent = doc.title;
    bodyEl.textContent = doc.body;
    dialog.showModal();
  });

  document.getElementById("dntLegalClose").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
})();
