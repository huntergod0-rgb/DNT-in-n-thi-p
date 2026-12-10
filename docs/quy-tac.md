# Quy tắc nghiệp vụ DNT (nguồn duy nhất cho hệ thống)

## 1. Vai trò và tài khoản
- Vai trò:
  - **Khách hàng (`customer`):** xem mẫu thiệp, thiết kế thiệp, lưu bản thiết kế, thêm vào giỏ hàng, đặt hàng, theo dõi đơn hàng và quản lý tài khoản.
  - **Nhân viên / Quản lý đơn (`staff`):** xem danh sách đơn hàng, cập nhật trạng thái xử lý/in ấn/giao hàng, quản lý mẫu thiệp và kiểm tra nội dung file in.
  - **Quản trị viên (`admin`):** quản lý tài khoản, phân quyền, cấu hình bảng giá/tham số hệ thống, mẫu thiệp, khuyến mãi và báo cáo doanh thu.
- Đăng ký: nhập họ tên (hoặc tên hiển thị), email, mật khẩu (ít nhất 8 ký tự), xác nhận mật khẩu. Email là duy nhất.
- Đăng nhập: dùng email và mật khẩu; sai thông tin thì báo chung "Email hoặc mật khẩu không đúng". Nút Google/Facebook hiện là placeholder, chỉ kích hoạt khi đã cấu hình OAuth thật.
- Phiên đăng nhập: server hash mật khẩu bằng `bcrypt`, cấp session cookie `HttpOnly`, `SameSite`, lưu hash của session token trong MySQL.
- Xóa tài khoản (nếu triển khai): ưu tiên xóa mềm, giữ lại lịch sử đơn hàng để đối soát.

## 2. Tham số hệ thống (mặc định tham khảo, quản trị viên cấu hình)
| Tham số | Giá trị mặc định |
|---|---|
| Đơn vị tiền tệ | VNĐ |
| Số lượng đặt tối thiểu / mẫu | Theo cấu hình từng sản phẩm |
| Thuế / phụ phí | Theo cấu hình hệ thống |
| Trạng thái đơn hàng mặc định khi tạo | `pending` (Chờ xử lý) |
| Phương thức thanh toán mặc định (chưa cấu hình cổng) | `unconfigured` |
| Thời gian giữ thiết kế trên trình duyệt | Lưu `localStorage` (hoặc đồng bộ tài khoản nếu mở rộng) |
| Giới hạn kích thước dữ liệu thiết kế | Theo giới hạn payload của server |

## 3. Danh mục mẫu thiệp và tìm kiếm
- Phân loại theo dịp/chủ đề: Thiệp cưới, Thiệp sinh nhật, Thiệp mời sự kiện, Thiệp cảm ơn, Thiệp doanh nghiệp, v.v.
- Tìm kiếm theo tên mẫu, mã mẫu, từ khóa; lọc theo danh mục, chất liệu giấy, mức giá.
- Mỗi mẫu thiệp có: tên, mô tả, giá cơ bản (lưu trong MySQL), hình ảnh xem trước, thông số kích thước/giấy in và trạng thái hiển thị.
- Giá sản phẩm và tổng tiền đơn hàng luôn do **server tính toán** từ bảng giá trong MySQL, không tin tưởng giá gửi từ trình duyệt.

## 4. Thiết kế thiệp (Designer)
- Khách hàng chọn mẫu thiệp có sẵn hoặc tạo thiết kế mới trên trình duyệt.
- Cho phép chỉnh sửa văn bản (tên, ngày giờ, địa điểm, lời mời), font chữ, màu sắc, bố cục, hình ảnh/họa tiết theo khung cho phép.
- Lưu bản thiết kế vào `localStorage` để chỉnh sửa tiếp; khi đặt hàng, dữ liệu thiết kế được đính kèm vào đơn hàng.
- Hỗ trợ xem trước (preview) trước khi thêm vào giỏ hàng.

## 5. Giỏ hàng và Đặt hàng
- Khách hàng có thể thêm mẫu thiệp (kèm số lượng, tùy chọn giấy/kích thước, bản thiết kế) vào giỏ hàng.
- Giỏ hàng lưu trên `localStorage` của trình duyệt.
- **Đặt hàng:** bắt buộc đã đăng nhập (có session hợp lệ). Khách hàng nhập thông tin người nhận (họ tên, số điện thoại, địa chỉ giao hàng, ghi chú).
- Khi gửi đơn hàng lên server:
  - Server kiểm tra session hợp lệ.
  - Server tra cứu giá từng sản phẩm từ MySQL, tính tổng tiền.
  - Tạo đơn hàng với trạng thái `pending` và `payment_method = 'unconfigured'` (cho đến khi tích hợp cổng thanh toán thật).

## 6. Thanh toán
- Hiện tại chưa kết nối cổng thanh toán thật (QR/chuyển khoản ngân hàng/ví điện tử).
- Không tự ý đánh dấu đơn hàng là "Đã thanh toán" chỉ dựa trên thao tác phía client.
- Khi tích hợp thanh toán: phải dùng webhook có xác thực chữ ký (signature-verified) và chống xử lý trùng (idempotent) trước khi cập nhật trạng thái đã thanh toán.

## 7. Xử lý đơn hàng (Nhân viên / Quản trị viên)
- Luồng trạng thái đơn hàng đề xuất: `pending` (Chờ xác nhận) → `confirmed` (Đã xác nhận) → `printing` (Đang in) → `shipping` (Đang giao) → `completed` (Hoàn thành) hoặc `cancelled` (Đã hủy).
- Nhân viên kiểm tra thông tin đơn, bản thiết kế khách gửi; nếu thiếu thông tin hoặc lỗi file in thì liên hệ khách hàng điều chỉnh trước khi chuyển sang in.

## 8. Thông báo
- Thông báo trạng thái tài khoản, xác nhận đơn hàng, cập nhật tiến độ in/giao hàng.
- Email xác thực, quên mật khẩu và thông báo đơn hàng chỉ được xem là gửi thật khi đã cấu hình dịch vụ gửi email (SMTP/provider); bản demo/chưa cấu hình phải ghi rõ mô phỏng.

## 9. Báo cáo và thống kê (Quản trị viên)
- Thống kê doanh thu, số lượng đơn hàng theo trạng thái, mẫu thiệp bán chạy, số lượng khách hàng mới.
- Lọc theo khoảng thời gian; hỗ trợ in hoặc xuất dữ liệu khi tính năng được triển khai.
