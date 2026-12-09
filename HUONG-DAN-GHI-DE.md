# CVSG Live Studio 4.0 — Quick Connect

Bản thử nghiệm dành cho Windows. Giao diện điều hành giống cách tổ chức nguồn và bố cục của OBS, chạy bằng trình duyệt trên **chính laptop**. Không phải OBS plugin, không phải ứng dụng EXE độc lập. Không AI, không Vercel.

## A. Cập nhật bản đang chạy

1. Dừng Agent cũ (`Ctrl+C` hoặc đóng Agent); sao lưu thư mục `D:\CVSG-Live-V3` và giữ riêng file `.env`. Không xóa `.git`, `.env`, dữ liệu ghi hình. Kiểm tra `git status --short`, bảo toàn thay đổi cục bộ chưa commit. Từ nhánh V3.x hiện tại tạo nhánh mới `git switch -c feature/v4-studio` (nếu đã tồn tại, kiểm tra rồi chuyển sang nhánh đó).
2. Giải nén toàn bộ file ZIP vào **bên trong** `D:\CVSG-Live-V3` và chọn ghi đè. ZIP không chứa `.env`, `.git`, hồ sơ Studio, video ghi hình hay node_modules. Cấu hình Render, Supabase không bị thay đổi. Nếu bạn tự sửa file mã nguồn khác, so sánh với backup trước khi ghi đè. File test cũ `tests/cdp.mjs` không nằm trong ZIP.
3. PowerShell trong thư mục dự án: `npm pkg get version` (4.0.0), `npm ci`, `npm run build`, `npm test` (12/12 nhóm đạt trên môi trường tác giả). Kiểm tra `git check-ignore .env` và `git ls-files -- .env` (dòng sau phải trống). Chỉ stage mã nguồn đã rà soát, không stage log, khóa, dữ liệu riêng hoặc `tests/cdp.mjs` chưa kiểm tra. Ví dụ `git add -A -- . ':!tests/cdp.mjs'` rồi `git diff --cached --name-only`. Sau khi kiểm tra, `git commit -m "Release CVSG Live Studio V4.0"` và `git push -u origin feature/v4-studio`.
4. Render > cvsg-live > Settings > Branch: chọn `feature/v4-studio`, Deploy latest commit. Giữ `npm ci && npm run build`, `npm start`, Node 22.16.0, `/api/health` và các biến môi trường hiện có. Kiểm tra `https://cvsg-live.onrender.com/api/health` trả `4.0.0`, `mode: supabase`; kiểm tra đăng nhập và dữ liệu mẫu. Không chạy lại SQL; V4 không thay schema. Nếu deploy lỗi, chuyển nhánh Render về bản trước.

## B. Thiết lập đúng một lần cho mỗi sự kiện/cụm Agent

- Máy tính đã có Node.js >=22 <25 và FFmpeg có SRT/libx264. Có thể chạy `CHECK-MAY.bat` nếu chưa chắc chắn. Đảm bảo Node, FFmpeg trên PATH của Windows. Giải nén trước khi mở file.
- Web Admin V4: chọn hoặc tạo sự kiện thử ở trạng thái chuẩn bị. Menu **Máy chủ Agent → Agent 1 → Tạo / thay khóa cụm → Sao chép cấu hình Studio**. Thao tác này thay khóa Agent cũ trong cụm, nên dừng Agent cũ trước. Không dán cấu hình vào chat, không chia sẻ ảnh chứa khóa. Nếu đã có cấu hình lưu, không tạo khóa mới mỗi lần mở Studio.
- Trên laptop, nhấp đúp `CVSG-LIVE-STUDIO.vbs`. File mở tiến trình Node và giao diện `http://127.0.0.1:8790` trong trình duyệt mặc định; nên dùng Chrome hoặc Edge. Nếu Windows chặn WSH hoặc giao diện không mở, chạy `START-STUDIO.bat`, rồi mở URL trên bằng Chrome/Edge. Bản này không có EXE hoặc installer độc lập.
- Cửa sổ Cài đặt: dán cấu hình Studio đã sao chép (một khối duy nhất), chọn card Wi-Fi/LAN kỹ thuật. Bấm **Lưu và khởi động**. Hồ sơ được lưu ngoài repository, dưới `%LOCALAPPDATA%\CVSG-Live-Studio\profile.dat` (DPAPI theo tài khoản Windows; Linux dùng file quyền 0600, không mã hóa). Không copy file sang máy khác. Cấu hình gồm địa chỉ server, ID sự kiện, token Agent và khóa SRT riêng theo vị trí camera. Chỉ hỗ trợ **một hồ sơ sự kiện/cụm hiện hành trên mỗi laptop/tài khoản Windows**.
- Khi nhãn Studio Online xuất hiện, web đã xác thực và Agent đã sync. Nếu cần, kiểm tra trên web Admin. Nếu web chưa phải V4, Studio không thiết lập được.

## C. Thêm camera: bấm một nút

1. Bấm **+ Thêm CAM** trên Studio. Hệ thống chọn vị trí chưa dùng trong cụm, xác nhận với web, mở listener theo vị trí, tạo mã QR riêng. V4 dùng lại vị trí trống của sự kiện trước khi tạo thêm; không cần điền số lượng camera. Cụm 1 gồm CAM 1–16, cụm 2 CAM 17–32… giới hạn cấu hình 8 cụm, 16 vị trí/cụm. Chưa kiểm thử tải 16 camera thật đồng thời.
2. Điện thoại và laptop cùng Wi-Fi riêng của kỹ thuật. Quét mã QR, bấm **Nhận cấu hình camera**, **Mở trong Larix Broadcaster** và chấp nhận cấu hình. Larix cần cài trước; chọn H.264 (không HEVC), 720p/25fps, 1.5–2 Mbps, keyframe 1–2s, tắt microphone; bấm phát trong app. Không thể buộc trình duyệt điện thoại tự mở camera/phát chỉ bằng QR. Nếu deep link không hoạt động, dùng cấu hình thủ công trong trang QR.
3. QR chỉ dùng một lần, hết hạn 5 phút. Sau khi nhận cấu hình, Studio vẫn chờ nguồn thật; chỉ khi nhận video SRT ngoài mới báo có tín hiệu. Cửa sổ thêm CAM tự đóng khi xác nhận nguồn, video xuất hiện trên lưới. Có tín hiệu SRT không chứng minh danh tính vật lý của điện thoại; kiểm tra hình trực tiếp.
4. Thêm CAM tiếp theo bằng cùng một nút. Các vị trí đặt trước chưa ghép không làm rối lưới Studio. Khi cần xem theo bàn, vào **Quản trị giải đấu → Gán bàn đấu**. Tên/bàn được đồng bộ về Studio, không tự gán bàn mới khi thêm vị trí thứ 5 trở lên. Chỉ thêm vị trí mới trong trạng thái chuẩn bị (setup, không phát chính thức).
5. Dùng **QR / ghép lại** nếu cần nhận lại cấu hình. **Thay thiết bị** đổi khóa SRT, điện thoại cũ không dùng được khóa cũ; chỉ dùng khi sự kiện chuẩn bị, không ghi/phát. Nếu camera bị xóa trên web, Studio đóng listener khi sync thấy thay đổi. Nếu dùng lại một vị trí với thiết bị khác, phải bấm Thay thiết bị để thu hồi khóa cũ. QR gửi trên HTTP nội bộ, chỉ dùng mạng kỹ thuật tin cậy; không mở port ra Internet. Nếu Wi-Fi/IP đổi, quét QR mới.

## D. Những lần sử dụng sau

Mở lại `CVSG-LIVE-STUDIO.vbs`: hồ sơ tự nạp, Agent tự khởi động nếu tìm được mạng đã lưu. Mở Larix trên các điện thoại, dùng cấu hình đã lưu và bấm phát. Không cần nhập lại URL, token, ID, cổng hoặc QR nếu đúng hồ sơ, IP và khóa chưa đổi. Camera phải ghép lại một lần khi chuyển từ Agent V3 chạy thủ công sang Studio V4 vì khóa cũ được sinh ngẫu nhiên.

- Video trực tiếp liên tục trên Studio trong LAN; bố cục 1/4/9/16 điều chỉnh lưới, có tập trung một camera và toàn màn hình. MSE H.264 yêu cầu Chrome/Edge hỗ trợ codec. Mỗi tile có nhãn SRT / VIDEO MẪU, bitrate, ghi hình từng camera. Dừng ghi trước khi thoát hoặc copy file. File MP4 nằm trong `lan-pilot/recordings/<event-id>/agent-<slot>`.
- **Dừng Studio** dừng Agent và video; **Thoát** dừng cả trình quản lý. Đóng tab đơn thuần không dừng tiến trình, chủ động chọn Thoát nếu không dùng. Không chạy `START-CLOUD-AGENT.bat` hoặc `START-LAN.bat` song song trên cùng laptop/cổng.
- Nếu mất Internet, Studio đang chạy tiếp tục nhận/ghi hình LAN nếu Wi-Fi còn; khởi động lại có thể dùng vị trí đã lưu khi web mất kết nối (không bỏ qua lỗi xác thực/phiên bản). Không thể thêm vị trí cloud mới hoặc quản lý quyền từ xa khi offline. Không cố thử khi sự kiện thật đang diễn ra. Sau khi có mạng, Agent tự đồng bộ lại. Nếu chuyển router hoặc IP, chọn lại mạng trong Cài đặt khi Studio đã dừng; điện thoại cần cấu hình IP mới.
- Nếu không có hình: trên điện thoại thử mở `http://<IP-laptop>:8787` cùng mạng Wi-Fi, cho phép Larix dùng mạng nội bộ. Windows Firewall chỉ mở HTTP TCP 8787 và dải UDP SRT cần dùng (9000 + ID camera) cho mạng Private và subnet kỹ thuật; không tắt Firewall, không port-forward. Cổng 8790 chỉ loopback; không mở trên mạng. Nếu cổng đang bị chiếm, thoát Agent cũ trước.

## E. Phát sóng qua Internet

Render Admin vẫn hiển thị ảnh kiểm tra nếu bật Cài đặt. Phiên kiểm thử live Internet V3.2 vẫn có trong Admin V4: một camera, tối đa 120s, Admin, chỉ vật mẫu trong trạng thái chuẩn bị. Studio mới xem video LAN liên tục, không cần Cloudflare. Không dùng luồng thử nghiệm để phát cho phụ huynh. Phát Internet chính thức vẫn cần Cloudflare Stream cấu hình từng Live Input, quyền xem và chính sách độ trễ theo README. Render Free có thể ngủ, chưa phù hợp vận hành chính thức. Không thay đổi schema, không xóa dữ liệu Supabase. Chưa có app CVSG Camera riêng, webcam USB/RTSP, native EXE, kéo thả scene, đa hồ sơ hay tự khởi động Windows. Đây là V4.0 pilot, không phải bản đầy đủ OBS.

Xem `V4.0-TEST-RESULTS.md` để biết kết quả và giới hạn. Kiểm thử bằng vật mẫu trước, không dùng dữ liệu trẻ em thật.
