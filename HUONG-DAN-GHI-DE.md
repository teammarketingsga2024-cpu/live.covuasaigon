# CVSG Live V3.1 — bản đầy đủ ghi đè trực tiếp

ZIP chứa nội dung thư mục dự án ở ngay cấp gốc, không có thư mục bọc ngoài.

## Cập nhật từ V3.0

1. Dừng Agent và web cục bộ đang chạy bằng Ctrl+C. Không dừng Render.
2. Kiểm tra `git status --short` và `git branch --show-current` trong `D:\CVSG-Live-V3`. Giữ nhánh `feature/v3.1-camera-pairing`. Nếu có sửa đổi chưa commit, sao lưu và xem lại trước khi ghi đè.
3. Sao lưu toàn bộ thư mục V3 cũ sang thư mục riêng trên máy, bảo mật bản sao vì có thể chứa `.env` và dữ liệu ghi hình.
4. Giải nén tất cả nội dung ZIP vào `D:\CVSG-Live-V3`, chọn Replace the files in the destination. Không xóa thư mục trước khi giải nén. Không tạo thêm thư mục con bao ngoài.
5. Chạy `npm ci`, `npm run build`, `npm test`. Kết quả mong muốn là 7/7 nhóm test đạt.
6. Xem `git status --short`, `git diff --stat`, kiểm tra `.env` vẫn được ignore. Chưa push hay deploy nếu kiểm thử lỗi.

ZIP không chứa `.env`, `.git`, `node_modules`, bản ghi video, log, khóa xác thực hoặc `tests/cdp.mjs` của Antigravity. Giải nén ghi đè bình thường giữ các file không có trong ZIP; thao tác xóa hoặc thay nguyên thư mục thì không. Các file trùng tên (bao gồm README và .env.example) sẽ bị ghi đè. Bản này không có kiểm tra SHA hay tự rollback như bộ CAP-NHAT-V3.1.mjs.

Xem V3.1-UPDATE.md cho lệnh commit/push và quy trình deploy. Mục dùng script cập nhật trong tài liệu đó chỉ áp dụng ZIP Update riêng, không cần chạy với ZIP Full. Nếu commit cả tài liệu này, thêm `git add HUONG-DAN-GHI-DE.md`. Giữ nguyên database, không chạy lại SQL khi nâng cấp. Sau khi deploy V3.1, chạy lại Agent từ mã nguồn mới.

Đây là bản pilot; xem V3.1-TEST-RESULTS.md về giới hạn kiểm thử.
