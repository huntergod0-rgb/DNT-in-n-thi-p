# Danh sách trang và module cần làm — DNT

Mỗi dòng nêu rõ: tên file/module, chức năng chính, quy tắc áp dụng (mục trong `docs/quy-tac.md`). Làm theo thứ tự ưu tiên P0 → P4, mỗi lần một phần/trang.

## P0. Chuẩn bị & Đồng bộ thương hiệu DNT
| Việc | Nội dung |
|---|---|
| Đồng bộ thương hiệu | Kiểm tra và cập nhật tên thương hiệu **DNT** (thay cho tên cũ nếu còn sót) trên giao diện, tiêu đề trang, footer, `README.md` |
| Kiểm tra cấu trúc hiện có | Rà soát `index.html`, `styles.css`, `app.js`, `server.js`, `mysql/schema.sql`, `server.test.js` trước khi thêm tính năng |
| Biến môi trường & DB | Đảm bảo `.env.example` đầy đủ, `.env` không bị lộ, chạy `mysql/schema.sql` và `npm test` ổn định |

## P1. Giao diện công khai & Thiết kế thiệp (Khách chưa/đã đăng nhập)
| File / Khu vực | Thành phần & Nghiệp vụ |
|---|---|
| `index.html` (Trang chủ) | Banner giới thiệu DNT, danh mục mẫu thiệp nổi bật, tìm kiếm/lọc mẫu thiệp (mục 3) |
| Khu vực Thiết kế thiệp (Designer) | Chọn mẫu, chỉnh sửa text/font/màu/bố cục, xem trước, lưu bản thiết kế vào `localStorage` (mục 4) |
| Khu vực Giỏ hàng | Thêm/sửa số lượng/xóa mẫu thiệp đã chọn hoặc đã thiết kế, hiển thị tạm tính (mục 5) |
| Đăng nhập / Đăng ký | Form đăng nhập, đăng ký email/mật khẩu; giữ nút Google/Facebook ở trạng thái placeholder nếu chưa cấu hình OAuth (mục 1) |

## P2. Khách hàng đã đăng nhập (`customer`)
| File / Khu vực | Thành phần & Nghiệp vụ |
|---|---|
| Đặt hàng (Checkout) | Nhập thông tin giao hàng, gửi đơn lên `server.js`, server tính lại giá từ MySQL và tạo đơn `pending` (mục 5) |
| Lịch sử đơn hàng | Xem danh sách đơn đã đặt, trạng thái (`pending`, `confirmed`, `printing`, `shipping`, `completed`, `cancelled`), chi tiết đơn |
| Hồ sơ cá nhân | Xem/cập nhật thông tin cá nhân, đổi mật khẩu |
| Bản thiết kế đã lưu | Xem lại, chỉnh sửa tiếp hoặc đặt in lại các bản thiết kế đã lưu |

## P3. Nhân viên (`staff`)
| File / Khu vực | Thành phần & Nghiệp vụ |
|---|---|
| Quản lý đơn hàng | Xem danh sách đơn, lọc theo trạng thái, xem file/dữ liệu thiết kế khách gửi, cập nhật trạng thái xử lý/in/giao (mục 7) |
| Quản lý mẫu thiệp | Thêm/sửa/ẩn mẫu thiệp, cập nhật giá cơ bản và thông số giấy in (mục 3) |

## P4. Quản trị viên (`admin`)
| File / Khu vực | Thành phần & Nghiệp vụ |
|---|---|
| Quản lý tài khoản | Tìm kiếm, lọc, khóa/mở khóa tài khoản, phân quyền `customer` / `staff` / `admin` (mục 1) |
| Cấu hình hệ thống | Quản lý tham số mặc định, bảng giá, khuyến mãi (mục 2) |
| Báo cáo & Thống kê | Doanh thu, số đơn theo trạng thái, mẫu thiệp bán chạy, lọc theo ngày (mục 9) |

## P5. Mở rộng (làm sau khi hoàn thiện lõi)
- Tích hợp OAuth Google/Facebook thật.
- Tích hợp dịch vụ gửi email (xác thực tài khoản, quên mật khẩu, thông báo đơn hàng).
- Tích hợp cổng thanh toán QR/chuyển khoản kèm webhook xác thực chữ ký và idempotent (mục 6).

## Thứ tự giao việc cho AI
1. Rà soát và đồng bộ thương hiệu **DNT** trên các file hiện có (P0).
2. Hoàn thiện/kiểm tra luồng công khai: danh mục, thiết kế thiệp, giỏ hàng, đăng ký/đăng nhập (P1).
3. Hoàn thiện luồng khách hàng: đặt hàng, lịch sử đơn hàng, hồ sơ (P2).
4. Xây dựng khu vực nhân viên & quản trị viên (P3, P4).
5. Tích hợp dịch vụ ngoài (OAuth, Email, Thanh toán) khi có cấu hình thật (P5).

## Mẫu prompt cho mỗi nhiệm vụ
```
Thực hiện phần <tên trang/module> theo docs/trang-can-lam.md.
Giữ nguyên giao diện, CSS và cấu trúc hiện có trong index.html, app.js, server.js.
Quy tắc áp dụng ở mục <số> của docs/quy-tac.md. Toàn bộ chữ bằng tiếng Việt.
Hãy nêu kế hoạch (file nào tạo hoặc sửa) trước khi viết code.
```
