# CVSG Live Studio V4.4 · WebRTC Pilot

Bản FULL dựa trên ZIP V4.3, giữ nguyên toàn bộ chế độ SRT, Agent giải đấu, trang /watch và quyền chia sẻ V4.2. Thêm Studio WebRTC và trang camera HTTPS. **Không phải bản đã kiểm thử trên iPhone thật hoặc bản phát giải đấu WebRTC hoàn chỉnh.**

## 1. Cập nhật Windows

Dừng Studio V4.3 bằng nút Thoát. Nếu còn Terminal đang chạy `START-STUDIO.bat`, dừng tiến trình đó bằng Ctrl+C. Không đóng toàn bộ Node đang chạy các ứng dụng khác. Sao lưu thư mục `D:\CVSG-Live-V3`. Giải nén ZIP vào đúng thư mục này, ghi đè các file trùng. Giữ `.git`, `.env`, `lan-pilot/recordings`, các cấu hình/hồ sơ cục bộ và thông tin Supabase. ZIP không chứa các mục đó.

Trong PowerShell:

```powershell
cd D:\CVSG-Live-V3
npm pkg get version
npm ci
npm run build
npm test
```

Kết quả đã kiểm tra trên Node 22.16.0: `4.4.0`, `CVSG Live V4.4 source syntax OK`, 27 tests, 27 pass, 0 fail. Nếu máy bạn khác kết quả, không push trước khi kiểm tra lỗi.

## 2. Deploy website mới (bắt buộc cho WebRTC)

Trang camera cần HTTPS để xin quyền camera trên iPhone/Android. Máy chủ website hiện có `https://cvsg-live.onrender.com` làm signaling. Không thay Supabase, không chạy SQL mới, không tạo dịch vụ Render khác. Giữ `APP_ORIGIN=https://cvsg-live.onrender.com` (đúng với tên miền mà Studio đang dùng). Nếu thay tên miền, cần chỉnh cloudOrigin trong Studio cho khớp.

```powershell
git status --short
git branch --show-current
```

Kiểm tra nhánh `main` và chắc chắn không có `.env`, mật khẩu, file ghi hình hay thay đổi không liên quan được đưa vào commit. Sau khi xác nhận:

```powershell
git add -A
git diff --cached --stat
git commit -m "CVSG Live V4.4 WebRTC pilot"
git push origin main
```

Nếu Render bật Auto-Deploy trên nhánh main, nó tự triển khai. Nếu không, vào service CVSG Live > Manual Deploy > Deploy latest commit. Giữ Build Command `npm ci && npm run build`, Start Command `npm start` và Health Check `/api/health`. Đợi service báo Live rồi mở `https://cvsg-live.onrender.com/api/health`. Cần thấy `"version":"4.4.0"` và `"rtc":true`. Đây là dấu hiệu server mới đã sẵn sàng, không phải xác nhận camera đã truyền thành công.

## 3. Mở Studio WebRTC

Chạy `CVSG-LIVE-STUDIO.vbs` hoặc `START-STUDIO.bat`. Trình duyệt mở `http://127.0.0.1:8790/webrtc`. Nếu không mở, tự truy cập địa chỉ này. Chế độ này không khởi động Agent SRT/FFmpeg tự động. Không cần quyền admin Windows, không mở cổng 9001, không sửa router để sử dụng chế độ WebRTC. Tuy nhiên mạng hoặc firewall vẫn có thể cản lưu lượng ICE/UDP của trình duyệt.

- Điện thoại và máy tính nên cùng Wi-Fi đáng tin cậy, cả hai có Internet.
- Bấm **Thêm CAM**. QR hiệu lực 5 phút, chỉ ghép một điện thoại.
- Dùng camera điện thoại quét QR; mở trang `https://cvsg-live.onrender.com/camera` bằng Safari/Chrome. Không dùng trình duyệt trong app nhắn tin.
- Chọn Camera sau, chất lượng 720p hoặc 480p, giữ phương thức **WebRTC · Video trực tiếp**.
- Bấm **Bật camera và kết nối** và cho phép quyền camera. Không xin microphone.
- Giữ trang điện thoại mở; không khóa màn hình hoặc chuyển app. Studio chỉ báo **WEBRTC · LIVE** khi trình phát thật sự có khung hình. Dòng dưới ghi kích thước khung hình và lượng dữ liệu nhận.
- Thêm camera thứ hai tương tự. Tối đa 16 ô trong UI; chưa kiểm thử tải 16 điện thoại thật. Bấm Phóng to hoặc đổi Bố cục. Ghép lại QR sẽ thu hồi phiên cũ. Dừng tất cả đóng các phiên.

Nếu tải lại trang Studio trong cùng tiến trình Node, Studio yêu cầu kết nối lại. Nếu khởi động lại tiến trình, Render redeploy/restart hoặc QR/phiên hết hạn, phải cấp QR mới. Phiên được giữ trong RAM, không phải lưu cấu hình ghép lâu dài.

## 4. Nếu WebRTC không có hình

Trước hết kiểm tra điện thoại có thấy ảnh camera xem trước, Studio báo Đã ghép hay chưa, có Internet và camera không bị từ chối quyền. Nếu vẫn báo Mất đường truyền, dừng camera trên điện thoại, chọn **HTTPS · Ảnh dự phòng (1 FPS)** và bấm bật lại.

Chế độ HTTPS dùng cùng QR, gửi ảnh JPEG kích thước tối đa 480 px qua máy chủ Render. Studio hiển thị **HTTPS · ẢNH DỰ PHÒNG**, không báo LIVE. Đây là phương án chẩn đoán/ảnh cập nhật, không phải video liên tục. Giới hạn 1 ảnh/giây, tối đa 4 camera HTTPS hoạt động đồng thời, tối đa 10 phút sử dụng HTTPS mỗi phiên. Máy chủ chỉ giữ ảnh gần nhất trong RAM, không lưu disk hay Supabase; ảnh không được trả lại sau 10 giây và được xóa ở lần dọn dẹp tiếp theo. Chỉ sử dụng vật mẫu, không dùng hình trẻ em trong pilot.

Nếu HTTPS có hình nhưng WebRTC không có, đường HTTP/Internet đã hoạt động; khả năng đường WebRTC P2P (ICE/NAT/firewall) chưa thông. Giải pháp video liên tục trên mạng khó là TURN đã cấu hình đúng, có thể phát sinh phí. V4.4 chưa cung cấp TURN relay. Không hứa WebRTC chắc chắn vượt được mọi firewall, vì nó vẫn thường dùng UDP.

## 5. Các chức năng giải đấu hiện tại

Bấm **Studio SRT / Giải đấu** để quay về `http://127.0.0.1:8790/`. Chọn Khởi động Studio nếu Agent đang dừng. Cấu hình V4.3, camera SRT/Larix, FFmpeg, ghi hình, gán bàn, điều khiển Agent và trang phụ huynh /watch được giữ nguyên theo luồng cũ. Phát Internet cho phụ huynh vẫn cần Cloudflare Stream. WebRTC mới chỉ cung cấp xem trước nội bộ độc lập; các camera WebRTC không tự xuất hiện trong Admin, không dùng được ghi hình/Cloudflare Stream của SRT. Chưa đồng bộ camera WebRTC với lịch thi đấu hoặc quyền xem phụ huynh.

## 6. Bảo mật / chi phí / giới hạn

- WebRTC: broker chỉ trao đổi thông tin signaling (SDP, có thể chứa metadata mạng). Media đi P2P bằng WebRTC được mã hóa, không tải video lên Render ở chế độ trực tiếp. STUN mặc định `stun.cloudflare.com:3478` hỗ trợ tìm đường truyền; không phải TURN.
- QR chứa mã ngẫu nhiên, dùng một lần, có hạn; key chủ Studio không gửi cho điện thoại. Token không nằm trong URL request HTTP, fragment bị bỏ sau khi ghép. Đóng phiên thu hồi token; session tối đa 12 giờ và hết hạn nếu Studio mất heartbeat quá 2 phút. Không công khai WebRTC vào /watch.
- Broker thử nghiệm tạo phiên không cần đăng nhập, có giới hạn 128 phiên đồng thời và 32 lượt tạo/phút toàn máy chủ. Đây là chống quá tải cơ bản, không phải bảo vệ hoàn chỉnh trước lạm dụng; cần bổ sung kiểm soát truy cập trước khi vận hành chính thức công khai. Không dùng với hình học viên thật trước kiểm thử bảo mật và sự đồng ý phù hợp.
- Không cần thêm nhà cung cấp trả phí để thử chế độ P2P. Render miễn phí có thể ngủ, khởi động chậm, giới hạn băng thông hoặc khởi động lại. HTTPS dự phòng dùng băng thông Render; TURN, phát Internet hoặc tải cao có thể phát sinh chi phí.
- Chưa kiểm thử iPhone/Android thật, Windows thật, HTTPS Render sản xuất hoặc 16 nguồn đồng thời. Chromium của môi trường kiểm thử bị quản trị viên chặn truy cập mạng/camera/WebRTC UDP. Các bài browser mock chỉ chứng minh giao diện, không chứng minh media P2P thật. Xem `V4.4-TEST-RESULTS.md`.
