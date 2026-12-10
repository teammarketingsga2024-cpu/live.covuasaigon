# SAIGON LIVE STUDIO V4.6.1 — Viewer First / Full HD

Bản cập nhật dựa trên ZIP V4.6. Giữ WebRTC, hai thương hiệu, hệ thống giải đấu/cá nhân, phân quyền, SRT, Facebook/YouTube và bản ghi. Thay đổi: luồng phát website dễ tìm, kiểm tra cấu hình/Live Input, tùy chọn tạo Live Input tự động khi được chấp thuận, trang xem ngắn hơn, chọn thí sinh mở video, 1080p từ camera đến đầu ra. Không tự đăng ký dịch vụ Cloudflare hoặc công khai hình ảnh.

## A. Cập nhật và kiểm thử

1. Dừng Studio và các luồng/bản ghi đang chạy. Sao lưu dự án `D:\CVSG-Live-V3`. Giữ `.env`, `.git`, thư mục hồ sơ và bản ghi. Giải nén ZIP ghi đè file trùng tên.
2. PowerShell tại thư mục dự án:

```powershell
cd D:\CVSG-Live-V3
npm pkg get version
npm ci
npm run build
npm test
```

Kỳ vọng: 4.6.1, build thành công, 40/40 test tự động. Nếu lỗi, dừng trước khi push.

3. `git status`, `git branch --show-current`. Nếu đang ở `main`, kiểm tra file thay đổi, `git add .`, `git diff --cached --name-only`. Chỉ commit khi chắc chắn không chứa khóa thật, dữ liệu học viên hay bản ghi:

```powershell
git commit -m "Saigon Live 4.6.1 viewer first and Full HD"
git push origin main
```

Render: Deploy latest commit nếu chưa tự deploy. Mở https://cvsg-live.onrender.com/api/health: `version` phải là `4.6.1`. Giữ dịch vụ Render, Supabase và dữ liệu cũ. Không cần migration.

4. `npm run studio`, giữ Terminal mở, truy cập `http://127.0.0.1:8790/webrtc`. Thêm CAM, quét QR, chọn 1080p nếu cần, bật camera. 720p vẫn là mặc định để giữ ổn định. Điện thoại báo độ phân giải camera thực tế, Studio báo độ phân giải thực nhận. Trình duyệt/đường truyền có thể giảm độ phân giải. Đầu ra phát/ghi có thể chọn 1080p riêng; nếu đầu vào thấp hơn thì không tăng chi tiết thực.

## B. Nếu phụ huynh không xem được

Kiểm tra `streamConfigured` trong `/api/health` hoặc dòng trạng thái website trên Studio. `false` = chưa có bộ cấu hình phân phối video (không có nghĩa Render hay camera lỗi). `true` = có giá trị cấu hình đúng hình thức, chưa xác nhận Cloudflare nhận video. WebRTC từ điện thoại đến máy chỉ là đầu vào.

### Thiết lập một lần nếu chưa có Cloudflare Stream

Cloudflare Stream là dịch vụ trả phí. Chỉ đăng ký nếu bạn chấp nhận chi phí lưu trữ/phân phối. Không phải điều kiện cho xem nội bộ hoặc Facebook/YouTube. V4.6.1 không có đường phát video Internet miễn phí thay thế Cloudflare.

- Đăng nhập https://dash.cloudflare.com/ và mở Stream. Kích hoạt dịch vụ theo nhu cầu. Xem giá hiện hành https://developers.cloudflare.com/stream/pricing/.
- Lấy Account ID, Customer code/hostname của Stream và tạo API token phạm vi đúng tài khoản, quyền Stream Write để tạo Live Input. Lưu trong **Render > cvsg-live > Environment**, không đưa lên GitHub, không gửi vào chat, không nhập token vào camera.
- Các biến Render: `CF_ACCOUNT_ID` (32 ký tự hex), `CF_STREAM_API_TOKEN` (token thật), `CF_STREAM_HOST` (dạng `customer-...cloudflarestream.com`, không có https://), `APP_ORIGIN=https://cvsg-live.onrender.com` (hoặc domain HTTPS thực tế, không dấu / cuối). Không đổi Supabase.
- Khuyến nghị khóa ký URL Cloudflare: `CF_STREAM_SIGNING_KEY_ID` và `CF_STREAM_SIGNING_PEM_B64` (chuỗi base64 của PEM khóa riêng, theo Cloudflare). Nếu không có, mã nguồn dùng API token endpoint như V4.6; nếu token phát live không tạo được, cấu hình signing key. Giữ các khóa server-only.
- Deploy lại Render. Kiểm tra health. Cấu hình Cloudflare chi tiết theo https://developers.cloudflare.com/stream/stream-live/start-stream-live/ và https://developers.cloudflare.com/stream/viewing-videos/securing-your-stream/.

### Phát một camera

1. Trong Admin, tạo hoặc chọn sự kiện, nhập danh sách và phân vị trí mẫu, xác nhận đã vào vị trí, chuyển sự kiện sang Đang diễn ra. Dữ liệu học viên thật chỉ khi có quyền.
2. Trên ô camera Studio đang có hình bấm **Phát website**. Đăng nhập tài khoản admin, chọn sự kiện. Chọn camera sự kiện có vị trí tương ứng, hoặc mở Gán vị trí / quyền xem. Nếu chưa chọn camera, form mới gợi ý số camera chưa dùng. Không gán trùng một vị trí ở hai camera.
3. Xác nhận quyền ghi/phát toàn bộ khung hình. Chọn quyền Công khai (xuất hiện trên /live), Chỉ link riêng (phải cấp link trong /view-access), hoặc Không phát (mặc định). Điền Live Input ID đã có. Nếu chưa có ID, có thể tích **Tự tạo Live Input** và xác nhận chi phí; hệ thống tạo trên tài khoản Cloudflare đã cấu hình, `automatic`, `requireSignedURLs=true`, `allowedOrigins` đúng domain. Không tự tạo nếu không chấp thuận. Nếu thao tác tạo bị gián đoạn, kiểm tra dashboard Cloudflare trước khi thử lại; có thể có input chưa gán.
4. Bấm **Kiểm tra sẵn sàng**: Cloudflare, sự kiện active, vị trí, quyền, Live Input hợp lệ, không trùng SRT và trễ 0–120 giây. Nếu cần sửa, sửa đúng mục báo thiếu. Với /watch, số vị trí đã xác nhận ở ca/vòng hiện tại phải phù hợp; tên công khai cần đồng ý riêng trong /view-access. Không bỏ qua cơ chế quyền xem.
5. Chọn chất lượng 720p hoặc 1080p, **Phát camera lên website**. Chờ hết độ trễ sự kiện (thường 60 giây) cộng thời gian Cloudflare khởi động. Giữ trình duyệt Studio mở. Bấm kiểm tra sẵn sàng lần nữa: nếu Studio đang gửi, hệ thống kiểm tra trạng thái lifecycle Cloudflare và thử tạo token xem (không lộ khóa). `Cloudflare đã báo nhận video và tạo được quyền xem` vẫn cần kiểm tra hình thật trên thiết bị phụ huynh.
6. Mở /live từ một thiết bị khác. Chọn camera hoặc Xem nhiều camera (tối đa 4 luồng). Nếu iOS chặn autoplay, bấm Play trong video. Mở /watch, tìm tên hoặc số bàn được phép công khai, chọn kết quả. Với link riêng, dùng link /watch do /view-access tạo; không đăng công khai token.
7. Nếu dừng phát/đổi vòng/thu hồi quyền, có độ trễ và thời hạn token cũ; không coi việc thu hồi tức thời ở CDN là đã được bảo đảm. Dừng luồng trước khi thay đổi quyền/đổi người trong khung hình khi cần bảo vệ riêng tư.

### Kiểm tra khi đã cấu hình mà vẫn chưa xem được

- Chưa có camera trên trang /live: sự kiện chưa active hoặc chưa cấp công khai.
- Camera hiện nhưng Chờ phát: Studio chưa gửi, đang đệm, mất video, Live Input sai hoặc lease hết. Kiểm tra bảng sẵn sàng.
- Studio gửi nhưng Cloudflare chưa live: kiểm tra Stream dashboard, RTMPS, mạng upload, FFmpeg, thời gian đệm.
- Cloudflare live nhưng không tạo token: kiểm tra quyền API và cấu hình signing key.
- Có token nhưng iframe chưa hiện hình: xem Stream dashboard/player, allowed origins và trình duyệt; bấm Play nếu bị chặn autoplay.
- /live có camera nhưng /watch không có tên: xác nhận phân vị trí và quyền công khai tên; cấp link riêng nếu cần.

## C. Giới hạn

Đã thử API và giao diện với dữ liệu mẫu, Cloudflare mock, FFmpeg loopback RTMP 1080p tổng hợp. Chưa kiểm thử tài khoản Cloudflare thật, Render thật, điện thoại thật ở 1080p, Facebook/YouTube thật hay 16 camera đồng thời. Không thay đổi mô hình phân phối video; phải có Cloudflare Stream cho web xem liên tục. Giới hạn bản thử: tối đa 16 nguồn điện thoại, 4 đầu ra web đồng thời trên mỗi Studio, 4 trình phát trên mỗi thiết bị xem, 6 phiên phát/ghi tổng cộng. Chưa kiểm thử tải ở quy mô giải đấu. Full HD cần nhiều CPU, Wi-Fi và upload; ưu tiên thử 1 camera trước. Bộ đệm vẫn hữu hạn, sẽ dừng nếu máy không gửi kịp thay vì bỏ qua độ trễ. Không dùng ảnh học viên thật khi chưa đủ quyền.
