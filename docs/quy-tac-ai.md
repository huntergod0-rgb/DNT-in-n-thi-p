# Quy chuẩn chung AI và yêu cầu dự án Website Thiết kế & In ấn Thiệp DNT

Tài liệu tổng hợp quy tắc bảo vệ code/giao diện, prompt nền AI và yêu cầu nghiệp vụ cốt lõi cho dự án **DNT** (Website thiết kế, in ấn thiệp và đặt hàng). Mọi thành viên và AI cần đọc trước khi làm nhiệm vụ.

## 1. Mục tiêu và phạm vi
Website **DNT** hỗ trợ khách hàng xem mẫu thiệp, tự thiết kế thiệp trực tuyến, lưu bản thiết kế, quản lý giỏ hàng, đặt in và theo dõi đơn hàng; đồng thời hỗ trợ nhân viên/quản trị viên quản lý mẫu thiệp, đơn hàng và cấu hình hệ thống.

Ba vai trò:
- **Khách hàng:** xem mẫu, thiết kế thiệp, lưu bản thiết kế, quản lý giỏ hàng, đăng ký/đăng nhập, đặt hàng, theo dõi đơn hàng.
- **Nhân viên:** quản lý đơn hàng, kiểm tra file thiết kế, cập nhật trạng thái in ấn và giao hàng, hỗ trợ khách hàng.
- **Quản trị viên:** quản lý tài khoản, phân quyền, danh mục/giá mẫu thiệp, cấu hình hệ thống và báo cáo thống kê.

## 2. Công nghệ và kiến trúc hiện có
Theo cấu trúc repository hiện tại:
- **Frontend:** HTML5 (`index.html`), CSS3 (`styles.css`), JavaScript thuần (`app.js`), lưu trữ tạm bản thiết kế và giỏ hàng trên `localStorage`.
- **Backend:** Node.js (`server.js`), kiểm thử với `server.test.js` (`npm test`).
- **Cơ sở dữ liệu:** MySQL (`mysql/schema.sql`), kết nối qua biến môi trường trong `.env`.
- **Bảo mật:** `bcrypt` cho mật khẩu, session cookie `HttpOnly`, `SameSite`, lưu hash token trong MySQL.

Luôn kiểm tra code thực tế và cấu hình hiện có. Không tự ý thêm framework/thư viện hoặc đổi kiến trúc. Nếu tính năng nào (như OAuth Google/Facebook, gửi email, cổng thanh toán) chưa được cấu hình, không được giả định đã hoạt động; phải nêu rõ là placeholder/mock và phần cần tích hợp.

## 3. Yêu cầu nghiệp vụ cốt lõi

### 3.1 Tài khoản và xác thực
- Đăng ký tài khoản với email duy nhất, mật khẩu hợp lệ (hash bằng `bcrypt`).
- Đăng nhập email/mật khẩu, quản lý session phía server.
- Nút Google/Facebook hiện là placeholder; chỉ triển khai thật khi có OAuth credentials và callback.
- Quên mật khẩu/xác thực email chỉ hoạt động thật khi có dịch vụ gửi email.

### 3.2 Danh mục mẫu thiệp & Thiết kế
- Hiển thị danh mục mẫu thiệp, tìm kiếm và lọc theo chủ đề/giá.
- Trình thiết kế thiệp cho phép tùy chỉnh nội dung, font, màu sắc, bố cục và lưu vào `localStorage`.
- Đảm bảo giao diện thiết kế hoạt động mượt trên cả desktop và mobile.

### 3.3 Giỏ hàng & Đặt hàng
- Quản lý giỏ hàng trên `localStorage` (thêm, sửa số lượng, xóa sản phẩm).
- Đặt hàng yêu cầu session đăng nhập hợp lệ.
- **Nguyên tắc bảo mật giá:** Giá sản phẩm và tổng tiền đơn hàng phải được tính toán ở `server.js` dựa trên dữ liệu trong MySQL, không tin tưởng giá từ client.
- Đơn hàng mới tạo có trạng thái `pending` và `payment_method = 'unconfigured'` cho đến khi tích hợp thanh toán.

### 3.4 Thanh toán & Vận hành đơn hàng
- Không giả lập thanh toán thành công từ phía client.
- Khi tích hợp QR/chuyển khoản/cổng thanh toán, bắt buộc có webhook xác thực chữ ký và idempotent.
- Nhân viên/Quản trị viên theo dõi, cập nhật trạng thái đơn hàng và quản lý danh mục sản phẩm.

## 4. Quy tắc bảo vệ code và giao diện gốc (bắt buộc)
1. **Không tự ý thay đổi giao diện gốc:** giữ bố cục, màu sắc, font, header, footer, spacing và phong cách đã thống nhất. Chỉ đổi khi nhiệm vụ yêu cầu hoặc nhóm chấp thuận.
2. **Không ghi đè code người khác:** đọc và hiểu trước khi sửa; không xóa/viết lại toàn bộ file chỉ để làm tính năng nhỏ.
3. **Không sửa ngoài phạm vi:** chỉ chỉnh file/chức năng liên quan. Nếu cần sửa file dùng chung hoặc phần người khác, báo trước lý do và phạm vi.
4. **Không xóa chức năng hiện có:** chức năng cũ phải tiếp tục hoạt động.
5. **Không tự đổi tên file, thư mục, biến, hàm, ID, class, selector, API contract:** kiểm tra tham chiếu và xin thống nhất nếu cần.
6. **Không tự đổi công nghệ, framework, thư viện hoặc cấu trúc dự án.**
7. **Ưu tiên bổ sung/tái sử dụng:** tránh code, component, CSS hoặc dữ liệu trùng lặp.
8. **CSS có phạm vi:** tránh selector toàn cục như `*`, `body`, `header`, `button`, `input` gây ảnh hưởng toàn trang; ưu tiên class/component cụ thể.
9. **Không tự thay schema/dữ liệu/API dùng chung:** rà soát nơi sử dụng và báo trước nếu có tác động.
10. **Không tự merge, push nhánh chung, xóa branch hoặc sửa branch người khác:** làm trên branch được giao, tích hợp qua Pull Request.
11. **Kiểm thử:** kiểm tra chức năng mới/cũ, desktop/mobile, đường dẫn, Console, `npm test`, `node --check app.js`, `node --check server.js`. Không tuyên bố đã test nếu chưa chạy.
12. **Thay đổi lớn phải xin xác nhận:** nếu viết lại, đổi kiến trúc, đổi UI chung hoặc sửa nhiều file ngoài phạm vi, dừng và nêu phương án/rủi ro/file ảnh hưởng.
13. **Không commit thông tin bí mật:** `.env`, mật khẩu, token, API key, dữ liệu cá nhân thật; dùng dữ liệu mẫu ẩn danh.
14. **Không giả lập backend/thanh toán/email như thật:** ghi rõ mock/demo và những phần chưa tích hợp.

**Nguyên tắc cốt lõi:** Giữ phần đang hoạt động → bổ sung đúng nhiệm vụ → tránh ảnh hưởng phần người khác → kiểm tra trước bàn giao.

## 5. Quy trình AI làm việc
Trước khi code:
1. Đọc tài liệu này (`docs/quy-tac-ai.md`), `README.md`, `docs/quy-tac.md` và code liên quan.
2. Kiểm tra branch (nếu là Git repo), thay đổi chưa commit và file liên quan; không xóa thay đổi người dùng.
3. Phân tích nhiệm vụ, nêu kế hoạch.
4. Liệt kê file dự kiến tạo/sửa và nguy cơ ảnh hưởng.
5. Chờ xác nhận nếu thay đổi lớn hoặc ngoài phạm vi.

Sau khi code:
1. Liệt kê file tạo/sửa.
2. Nêu chức năng hoàn thành và cách kiểm tra.
3. Báo cáo test đã chạy thực tế (`npm test`, `node --check`, v.v.) và kết quả; nêu test chưa chạy.
4. Kiểm tra responsive, đường dẫn, Console và chức năng liên quan.
5. Nêu giới hạn/mock/backend cần tích hợp.
6. Không tự commit/merge/push nếu chưa được yêu cầu.

## 6. Prompt nền AI — copy dùng trước khi giao nhiệm vụ

Bạn là AI hỗ trợ phát triển dự án Website Thiết kế & In ấn Thiệp DNT.

Trước tiên hãy đọc `docs/quy-tac-ai.md`, `README.md`, `docs/quy-tac.md` và code hiện tại có liên quan. Tuân thủ yêu cầu báo cáo, công nghệ, cấu trúc repository và quy tắc nhóm.

**Bảo vệ code và giao diện:** Không tự ý thay đổi giao diện gốc; không viết lại toàn bộ file; không ghi đè/xóa code hiện có hoặc của thành viên khác; không sửa ngoài phạm vi; không tự đổi cấu trúc, công nghệ, file, tên biến/hàm/ID/class, schema hay API contract; không làm hỏng chức năng cũ. Đọc code trước khi sửa, ưu tiên bổ sung/tái sử dụng. CSS phải giới hạn phạm vi, không gây ảnh hưởng toàn website.

Không tự merge, push nhánh chung hay xóa branch. Không commit secrets. Không giả lập backend/API/email/thanh toán như chức năng thật.

**Quy trình:** (1) phân tích yêu cầu; (2) kiểm tra code và branch; (3) trình bày kế hoạch, file dự kiến sửa/tạo, rủi ro; (4) chờ xác nhận nếu thay đổi lớn/ngoài phạm vi; (5) code đúng nhiệm vụ; (6) kiểm tra chức năng cũ/mới, responsive, đường dẫn, Console; (7) báo cáo file thay đổi, kết quả test thực tế, phần chưa làm và cách kiểm tra.

Nếu nghiệp vụ báo cáo mâu thuẫn/thiếu, không tự suy đoán; nêu vấn đề và hỏi người phụ trách. Tôi sẽ gửi nhiệm vụ cụ thể sau. Trước mắt hãy phân tích, chưa sửa code cho đến khi trình bày kế hoạch.

## 7. Checklist trước khi chấp nhận Pull Request
- [ ] Đúng nhiệm vụ, không sửa lan module.
- [ ] Không đổi giao diện gốc ngoài yêu cầu.
- [ ] Không xóa/ghi đè code cũ.
- [ ] Chức năng cũ vẫn hoạt động (`npm test` pass).
- [ ] Không thay đổi ngoài dự kiến về dependency/schema/API.
- [ ] Không chứa secret (`.env`) hoặc dữ liệu cá nhân thật.
- [ ] Kiểm tra desktop và mobile.
- [ ] Console không có lỗi nghiêm trọng.
- [ ] Có danh sách file thay đổi và hướng dẫn test.
- [ ] Nêu rõ mock/demo và phần chưa hoàn thành.
