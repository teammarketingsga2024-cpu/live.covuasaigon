# CVSG Live V3.0 — Kết quả kiểm thử

Môi trường: Linux, Node 22.16.0, FFmpeg 7.1.5, Chromium. API sử dụng MemoryStore; không kết nối Supabase thật. Mã nguồn được phát triển trên bản V2.2 do người dùng đã nhận.

| Hạng mục | Kết quả và phạm vi |
|---|---|
| `npm run build` | Đạt kiểm tra cú pháp JS/MJS và script HTML LAN |
| `npm test` | 6/6 nhóm test đạt (nhiều assertions): auth, phân quyền, version, CSRF, camera mapping, QR, 128 vị trí, nhiều Agent, lệnh đúng cụm, bật/tắt stream, signed playback, khóa/thu hồi, JWT, relay delay/lease/overflow. Cloudflare được mock, JWT RSA kiểm tra chữ ký thật. |
| `node tests/integration.mjs` | Đạt trên mã V3: hai SRT mã hóa đồng thời, ghép QR một lần, ảnh JPEG thật từ H.264, điều khiển ghi MP4, ffprobe xác nhận H.264, phát hiện mất và khôi phục nguồn. |
| `node tests/multi-agent-media.mjs` | Đạt: 4 luồng video SRT mã hóa đồng thời từ nguồn test (640×360, 25fps) qua 2 tiến trình Agent trên cùng host, camera 1/2/17/18; dừng các nguồn và báo offline. Không phải test Wi-Fi thực hay Full HD. |
| `node tests/relay-media.mjs` | Đạt: FFmpeg chuyển fragment MP4 thành FLV H.264 + AAC im lặng, kiểm tra chặn gửi trước độ trễ 2 giây. URL Cloudflare thay bằng file FLV cục bộ trong bài thử. |
| `tests/browser-offline.py` | Đạt: render Admin desktop + Parent mobile, thêm camera 17 và thêm hàng loạt 5–8, bố cục monitor, truy cập Agent 8, hiển thị điều khiển nhóm, chuyển vòng, mapping, vùng zoom; API fixture, không phải browser end-to-end trên localhost hoặc production. |
| Supabase SQL/migration và Render | Đã chuẩn bị; chưa chạy trên project Render/Supabase thật. |
| Cloudflare RTMPS + player HLS từ xa | Mã tích hợp đã viết, chưa có tài khoản thật để xác minh end-to-end. |
| 16/128 luồng, 60 phút, đông người, iPhone/Android thật | Chưa kiểm thử. Không cam kết tải tối đa theo số vị trí cấu hình. |

Log trong `qa/`. `qa/media-final.log` là bài chạy lại sau khi tách thư mục ghi hình và thay thông số nguồn thử. Chỉ thử với vật mẫu. Không có chứng nhận sản phẩm, bảo mật production hoặc độ trễ chống gian lận end-to-end. Cần kiểm thử bằng tài khoản Cloud và thiết bị thật trước sự kiện.
