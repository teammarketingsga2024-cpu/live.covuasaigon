# Saigon Live Studio V4.6.1

**Hướng dẫn mới nhất:** `HUONG-DAN-GHI-DE.md`. Báo cáo: `V4.6.1-TEST-RESULTS.md`. Các phần phía dưới là tài liệu lịch sử của các bản trước.

# Saigon Live Studio 4.6 — Cờ Vua Sài Gòn × Saigon Art

Bản hiện tại: 4.6.0. Xem `HUONG-DAN-GHI-DE.md` và `V4.6-TEST-RESULTS.md` trước. Những nội dung bên dưới là lịch sử/hướng dẫn kỹ thuật các phiên bản cũ; định dạng dữ liệu Studio và giao thức được giữ tương thích.

# CVSG Live V4.5 — Broadcast Center

**Bản hướng dẫn ưu tiên:** [HUONG-DAN-GHI-DE.md](HUONG-DAN-GHI-DE.md). Xem [V4.5-TEST-RESULTS.md](V4.5-TEST-RESULTS.md) để phân biệt các bài test đã chạy với kiểm thử tài khoản thật còn thiếu. Phần lịch sử bên dưới mô tả các phiên bản trước; ưu tiên hướng dẫn V4.5 nếu có khác biệt.

# CVSG Live V4.4 – WebRTC Pilot

**Bắt đầu:** đọc [HUONG-DAN-GHI-DE.md](HUONG-DAN-GHI-DE.md). V4.4 bổ sung Studio WebRTC ở `/webrtc` (mặc định khi mở launcher), trang `/camera` HTTPS và chế độ ảnh dự phòng. Website Render phải chạy V4.4 trước khi ghép QR. Chế độ SRT/Agent/giải đấu ở `/` vẫn giữ nguyên, không thay schema Supabase. WebRTC xem trước riêng, chưa tích hợp ghi hình hoặc phát cho phụ huynh. Xem [V4.4-TEST-RESULTS.md](V4.4-TEST-RESULTS.md) để biết giới hạn kiểm thử.

---

## Tài liệu phiên bản trước (lịch sử, không dùng làm hướng dẫn khởi chạy V4.4)

# CVSG Live Studio V4.3 — Camera Connect · Simple Studio · Render + Supabase

**Bản thử nghiệm kỹ thuật (pilot), chưa phát hành production.** Không AI, không Vercel. Một website với Admin và phụ huynh, mã nguồn Node.js, Agent FFmpeg nhận video H.264/SRT qua Wi-Fi. V3 thêm 1–128 vị trí camera/sự kiện, 8 cụm Agent, bộ đệm phát trễ và tích hợp Cloudflare Stream thử nghiệm. Chỉ dùng kỳ thủ giả và vật mẫu; chưa sử dụng hình ảnh trẻ em thật.

## 0. V4.3: kết nối camera và chẩn đoán

- Cấu hình Grove theo [tài liệu Larix](https://softvelum.com/larix/grove/): AVC/H.264, 720p, 25 fps, 1.8 Mbps, GOP 2 giây, video-only, SRT Caller, AES-128, latency 500 ms. Không xóa các kết nối khác trong Larix. Người dùng cần chấp nhận import và chỉ bật kết nối mới, sau đó bấm phát. Các thông số encoder và reconnect là thiết lập của Larix; việc ứng dụng thật chấp nhận chúng cần xác minh trên thiết bị. Không tự động bật camera điện thoại.
- Mỗi QR dùng một lần. Sau khi nhận cấu hình, trang điện thoại kiểm tra tín hiệu bằng token ngắn hạn riêng (10 phút, chỉ trạng thái camera, không trả khóa). Không lưu token mới vào DB. Đổi QR hoặc xóa vị trí vô hiệu phiên trạng thái cũ. Có hướng dẫn nhập Grove thủ công khi deep link không hoạt động.
- FFmpeg giữ lỗi gần nhất qua các lần mở lại, báo riêng cổng bị chiếm, sai khóa, HEVC, lỗi đọc nguồn, timeout. Lỗi chỉ được phân loại từ thông tin FFmpeg có thật; không trả log thô chứa bí mật. Giữ xác thực SRT và hồ sơ cũ. Không thay đổi cơ chế xử lý video/ghi hình/phát Internet.
- Nút Chẩn đoán đọc quyền giữ cổng UDP của đúng FFmpeg, trạng thái nhận QR, khung hình và trình phát. Chưa xác minh cổng không đồng nghĩa cổng đóng. Cổng được giữ cũng không chứng minh UDP thông từ điện thoại. Tùy chọn `KIEM-TRA-MANG.bat` cho Windows: chỉ thay đổi quy tắc CVSG trên mạng Private hiện tại nếu người dùng nhập Y và cấp UAC. Không tắt Firewall, không mở port trên router, không tự đổi profile mạng.
- Bố cục Auto, camera có sẵn dùng lại cấu hình cũ. Không cần tạo giải đấu hoặc khóa Agent để thử LAN. Trang `/watch` không cần đăng nhập, giữ chính sách riêng tư V4.2. Không thay schema Supabase. Xem `HUONG-DAN-GHI-DE.md` và `V4.3-TEST-RESULTS.md` để biết cách cập nhật và giới hạn kiểm thử.

## 0A. Bản V4.2: trang người xem không bắt đăng nhập

- `/watch`: trang công khai không cần tài khoản. Mặc định không công khai camera, tên kỳ thủ hoặc sự kiện chưa diễn ra. Chỉ hiển thị bàn đã xác nhận ở vòng hiện tại của camera được Admin cấp chế độ công khai. Tên kỳ thủ cần được đồng ý công khai riêng.
- `/view-access`: Admin chọn quyền từng camera và tạo link riêng theo kỳ thủ (24h / 3 ngày / 7 ngày). Link bí mật dùng token ngẫu nhiên trong URL fragment, server chỉ lưu SHA-256 trong JSON sự kiện. Link không phải xác thực danh tính: ai có link đều xem được phạm vi được cấp. Thu hồi và hết hạn chặn yêu cầu mới; token Cloudflare đã cấp có thể tồn tại tối đa 5 phút. Mã hóa quyền tại server, không đưa stream key vào trình duyệt. Chỉ Admin đổi chính sách; Operator không thể tự đổi qua API cập nhật sự kiện. Không cần migration SQL.
- `/watch-account`: giữ tương thích tài khoản và quyền xem cũ. Người xem mới không phải dùng luồng này.
- Studio: nhãn SRT chờ hình và LIVE LAN riêng; kiểm tra videoWidth, readyState và thời gian phát tiến triển; timeout, thử lại và lỗi codec có thông báo. Một nguồn được hiển thị lớn hơn; nút Trang người xem mở `/watch`. Không xác nhận hoàn tất ghép nối khi chỉ có SRT nhưng chưa có hình.
- Xem ngoài mạng nội bộ cần Cloudflare Stream đã cấu hình, camera có Live Input riêng tư, Agent thực sự gửi nguồn SRT (không phải mẫu) và sự kiện active. Không thay đổi cơ chế độ trễ / signed token. Thử nội bộ không cần cloud. Chưa kiểm thử điện thoại/Windows và Render thật ở V4.2; xem báo cáo. Quyền cấp camera áp dụng **toàn bộ khung hình**, zoom không che thông tin. Không phát trẻ em thật nếu chưa có sự đồng ý phù hợp.

## 0. Quy trình Studio V4.x (tương thích)

Đọc **[HUONG-DAN-GHI-DE.md](HUONG-DAN-GHI-DE.md)**. Mở `CVSG-LIVE-STUDIO.vbs` → Studio nội bộ → **Thêm CAM → quét QR → mở Larix, bấm phát → xem video**. Không cần Internet, Render, Supabase hay khóa Agent để thử LAN. Chỉ chọn Kết nối giải đấu khi cần đồng bộ online: đăng nhập Admin, chọn sự kiện, quyền Agent được cấp tự động. Hồ sơ nội bộ và giải đấu lưu riêng ngoài repo. Web Admin rút gọn thành bốn khu vực chính và Cài đặt nâng cao; tạo tài khoản phụ huynh/kỹ thuật viên ngay tại mục Tài khoản. Không chạy lại SQL. Những mục phía dưới là tài liệu kỹ thuật và quy trình cũ tương thích, không phải các bước bắt buộc để thử camera V4.1. Không mở Agent thủ công đồng thời với Studio.

## 1. Chạy nhanh trên Windows

1. Giải nén ZIP. Cài [Node.js 22 LTS](https://nodejs.org/) nếu chưa có. Chạy `START-WEB-DEMO.bat`.
2. Mở địa chỉ hiển thị (`http://127.0.0.1:10000` mặc định). Đăng nhập `admin@example.test` với mật khẩu ngẫu nhiên in trong terminal. Dữ liệu demo chỉ trong RAM, đóng chương trình sẽ mất. Không cần Supabase hay Cloudflare để xem UI.
3. Menu **Camera & ghép nối** > Thêm camera / Thêm hàng loạt. Ví dụ thêm CAM 5–16, chọn bố cục 9 hoặc 16; vào Gán bàn đấu để nhập các bàn phù hợp. Không gán trùng. Camera được thêm là vị trí logic, chưa phải tín hiệu thật.
4. Mở cửa sổ ẩn danh, đăng nhập `parent@example.test` với cùng mật khẩu. Kỳ thủ mẫu A ở bàn 12/CAM 03 vòng 3. Trong Admin > Vòng đấu & xếp cặp, chuyển vòng 4; web tự cập nhật bàn 14/CAM 04 sau khoảng 6 giây. Để xem video cần xác nhận kỳ thủ đã vào bàn, sự kiện active và camera đang phát.
5. `operator@example.test` là tài khoản kỹ thuật mẫu, không có quyền tạo khóa Agent hoặc bắt đầu Cloudflare; không có dữ liệu thật. Demo chỉ bind localhost và bị cấm chạy trong production/Render.

## 2. Test video thật trên LAN (không tốn phí Cloudflare)

Cài FFmpeg bản có `libsrt`, `libx264`, AAC và RTMPS (full build), thêm thư mục `bin` vào PATH. Link: https://ffmpeg.org/download.html. Chạy `CHECK-MAY.bat` để kiểm tra. Cần Node 22.

**Chỉ dùng mạng kỹ thuật riêng**. Điện thoại và laptop cùng Wi-Fi 5 GHz. Không cho khách hoặc phụ huynh tham dự vào mạng camera; không bật AP isolation trên mạng kỹ thuật. Nếu có thể cắm một dây LAN ngắn từ router sang laptop, còn điện thoại vẫn hoàn toàn không dây. Không mở port trên Internet.

- Chạy `START-LAN.bat` cho bản độc lập. Chọn adapter Wi-Fi thực tế (0 chỉ test trên chính máy). Chọn số cổng camera 1–16, mặc định 4. LAN URL, mã kỹ thuật và mã xem mẫu được in trong cửa sổ. Mở URL bằng Chrome/Edge, đăng nhập mã kỹ thuật. Bấm Video thử trước. Link Monitor xem các camera liên tục trong LAN.
- Khi dùng điện thoại, bấm Ghép nối QR, quét QR bằng điện thoại cùng Wi-Fi, nhận cấu hình và mở [Larix Broadcaster](https://softvelum.com/larix/). Cho phép camera, chọn đúng camera sau, ngang 16:9, H.264, tắt micro, sau đó Start. QR dùng một lần trong 5 phút; nếu không mở Larix tự động, nhập URL SRT và thông số thủ công từ trang ghép nối. Larix là app bên thứ ba, có thể có giới hạn/gói phí. Cấu hình SRT caller, latency 500 ms, passphrase và pbkeylen 16 theo QR. Không chia sẻ URL chứa khóa.
- Khi Windows Firewall hỏi, chỉ cho phép mạng Private. Nếu cần, cấu hình inbound TCP 8787 và dải UDP 9000 + ID camera trên profile Private, giới hạn subnet kỹ thuật; không tắt toàn bộ firewall. IP Agent đổi sau khi đổi router thì tạo lại QR.
- LAN dùng dữ liệu bảng kỳ thủ mẫu riêng; dữ liệu sự kiện chính nằm trên web. Màn hình LAN cho kỹ thuật viên xem trực tiếp, kể cả khi mất Internet; không dùng mã người xem mẫu cho người thật.

### Cấu hình camera

| Mục | LAN thử nghiệm | Internet qua Cloudflare |
|---|---|---|
| Video | H.264, 720p/25 fps | H.264, 1080p/25 fps hoặc 720p |
| Bitrate | 1,5–2 Mbps | 2,2–4 Mbps, CBR |
| GOP | 2 giây | 2–4 giây, closed GOP; 4 giây cho HLS tiêu chuẩn |
| Micro | Tắt | Tắt, Agent thêm AAC im lặng |
| SRT latency | 500 ms | 500 ms trên LAN |

Cloudflare công bố input bitrate tổng 2–14 Mbps, GOP 2–10 giây, H.264/AAC. Agent không mã hóa lại video: cần cấu hình điện thoại đúng ngay từ đầu. Video thử tạo nguồn 640×360 ở 2,2 Mbps, 25fps, GOP 2 giây; không phải bài đo tải Full HD.

## 3. Deploy website Render + Supabase

### A. Supabase

1. Tạo project riêng `cvsg-live` tại https://supabase.com/dashboard. Không dùng database web lớp học đang chạy.
2. **Nếu project mới:** SQL Editor > New query, chạy toàn bộ `supabase/01-schema.sql`. Nếu đã có schema V2.2, dừng Agent, sao lưu database rồi chạy `supabase/03-upgrade-v22.sql` thay cho 01. Đây là script nâng cấp constraint/slot, chưa chạy trên Supabase thật; kiểm thử trên bản sao trước. Không chạy migration vào database của ứng dụng khác.
3. Authentication > Users: tạo user của bạn, xác nhận email. Tắt public signup nếu không dùng tự đăng ký. Mở `supabase/02-bootstrap-example.sql`, thay email mẫu, chạy phần tạo Admin. Tạo tài khoản parent/operator tương tự, gán role, sau đó Admin > Quyền xem để cấp quyền học viên/sự kiện.
4. Project Settings > API keys: lấy Project URL, publishable/anon key và secret/service_role key. Không chia sẻ secret key, không đưa vào GitHub. Các bảng `cvsg_` bật RLS mặc định từ chối người dùng trực tiếp; chỉ server API đọc/ghi với quyền được kiểm tra. Không bật policy public để chữa lỗi kết nối.

### B. GitHub

Tạo repo Private `cvsg-live` riêng; đẩy **nội dung bên trong** thư mục CVSG-Live-V3 vào root repo. `package.json`, `package-lock.json`, `render.yaml`, `web/`, `public/`, `supabase/`, `lan-pilot/` phải ở root. Không đẩy file ZIP, `.env` thật, token, video ghi hình. Nếu nâng cấp từ V2.2, tạo nhánh riêng và backup trước khi merge. Không đụng repo lớp học khác.

### C. Render

New > Web Service (hoặc Blueprint từ render.yaml), chọn repo.

| Cấu hình | Giá trị |
|---|---|
| Name | cvsg-live |
| Runtime | Node |
| Region | Singapore nếu khả dụng |
| Branch | main (hoặc nhánh thử nghiệm) |
| Root Directory | để trống khi package.json ở root |
| Build Command | `npm ci && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |
| Instance | Free để test; dùng instance luôn chạy khi tổ chức sự kiện |

Environment (chỉ nhập trong Render):

```
SUPABASE_URL=https://YOUR-PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_SERVER_KEY=...
APP_ORIGIN=https://YOUR-SERVICE.onrender.com
NODE_VERSION=22.16.0
```

`APP_ORIGIN` phải là URL HTTPS thật, không có slash cuối, không được chứa path. Sau khi gắn tên miền `live.covuasaigon.edu.vn`, đổi APP_ORIGIN sang tên miền này rồi redeploy, đồng thời sửa Cloudflare allowedOrigins nếu dùng. Không tự khai port sai: Render cấp PORT. `GET /api/health` trả version 4.1.0 và mode supabase khi web đã khởi động; đây là kiểm tra process, không chứng minh Supabase đã kết nối. Thử đăng nhập và tạo sự kiện để xác nhận DB thật. Render Free có thể ngủ; dùng một instance trong bản pilot vì ảnh tạm và khóa tuần tự cấu hình stream nằm trong RAM. Không bật nhiều replica khi chưa nâng kiến trúc.

## 4. Kết nối Agent với web Admin

1. Trên web, tạo/chọn sự kiện. Vào Camera & ghép nối để tạo vị trí cần dùng. Vào Máy chủ Agent, tạo khóa cho đúng cụm. Giữ bí mật token; thay khóa sẽ vô hiệu Agent cũ của cụm, không ảnh hưởng khóa cụm khác.
2. Trên laptop tại sự kiện, chạy `START-CLOUD-AGENT.bat`. Nhập Server URL (HTTPS web), Event ID, Agent token, số cụm 1–8 và số cổng 1–16, sau đó chọn Wi-Fi. Chờ dòng `Cloud Agent connected` và thẻ Online trong Admin. Nếu thử web demo cùng laptop, dùng `http://127.0.0.1:10000`; không truy cập demo từ Internet.
3. CAM 1–16 thuộc cụm 1; CAM 17–32 cụm 2; CAM 33–48 cụm 3; ...; CAM 113–128 cụm 8. Khi chọn số cổng, Agent mở các vị trí đầu của cụm. Ví dụ cụm 2 số cổng 4 sẽ mở 17–20. Muốn CAM 32 thì chọn 16. Cổng mặc định UDP = 9000 + ID. Một laptop/instance Agent cho mỗi cụm; không chạy nhiều listener cùng cổng trên cùng máy.
4. Trong Admin chọn Video thử trên camera đã có cổng, xem bitrate và trạng thái. Bật **Cài đặt > Cho phép gửi ảnh kiểm tra** để xem ảnh JPEG luân phiên trên web. Ảnh tối đa 4 nguồn mỗi đợt, hết hạn 45 giây; không phải video liên tục. Studio LAN/Monitor xem video thật tất cả camera đang nhận. QR từ Admin chỉ quét được khi điện thoại cùng mạng LAN của Agent. Có thể mở QR ngay trên web nhưng URL trong QR là IP nội bộ.
5. Gán bàn theo camera; hiệu chỉnh vùng zoom bằng tọa độ %. Nhập CSV học viên và xếp cặp (mẫu kèm theo). Xác nhận vào bàn, bắt đầu vòng. Đổi vòng tự ánh xạ theo dữ liệu. Nếu camera bị di chuyển, hiệu chỉnh lại vùng; zoom là phóng to số, không zoom quang học.
6. Ghi hình tại Admin > Ghi hình. Agent lưu MP4 theo `lan-pilot/recordings/<event-id>/agent-<slot>/`, file chia đoạn ~512 MiB và khi mất nguồn. Video cục bộ không upload lên Render/Supabase; muốn lấy file, vào laptop đúng cụm. Dừng ghi trước khi copy. Ổ đĩa còn dưới 1 GiB sẽ dừng ghi. Chưa có tải video từ xa, tự xóa file hay thống kê lượt xem toàn hệ thống.

## 5. Thử phát video Internet (Cloudflare Stream, dịch vụ trả phí)

Render/Supabase chỉ xử lý web, xác thực, cấu hình và điều khiển. Agent đẩy RTMPS trực tiếp lên Cloudflare Stream; Cloudflare phân phối HLS/DASH và tự điều chỉnh chất lượng phát theo mạng người xem. Không lưu video vào database. V3 có mã tích hợp nhưng **chưa được kiểm thử với Cloudflare thật**. Hãy thử một camera vật mẫu trước khi tăng tải. Tài khoản và phí video do bạn quản lý.

1. Tạo tài khoản Cloudflare, đăng ký Stream tại https://dash.cloudflare.com/. Tạo Live Input riêng cho CAM 01. Bật recording mode **automatic** (bắt buộc cho HLS/DASH, sẽ tạo bản ghi trên Cloud), **requireSignedURLs=true**, allowedOrigins chỉ gồm hostname web của bạn (ví dụ `cvsg-live.onrender.com`, không có `https://` hoặc slash). Không đặt `*`. Đặt thời hạn xóa bản ghi phù hợp (Cloudflare có giới hạn tối thiểu; nếu cần ngắn hơn thì xóa thủ công). Nếu không thấy các cài đặt trên Dashboard, dùng API theo tài liệu chính thức hoặc cấu hình với kỹ thuật viên. Không dùng Live Input công khai. Tắt low latency để dùng HLS tiêu chuẩn ban đầu.
2. Tạo API token Cloudflare giới hạn Account/Stream (quyền đọc cấu hình, ký URL nếu dùng token endpoint). Thêm vào Render Environment:

```
CF_ACCOUNT_ID=<32-hex account id>
CF_STREAM_API_TOKEN=<private API token>
CF_STREAM_HOST=customer-<code>.cloudflarestream.com
```

Host lấy từ embed URL của chính tài khoản; không nhập scheme/path. `APP_ORIGIN` bắt buộc đúng URL HTTPS. Khuyến nghị tạo Stream signing key qua tài liệu chính thức, thêm `CF_STREAM_SIGNING_KEY_ID` và `CF_STREAM_SIGNING_PEM_B64` (PEM base64 đúng dạng Cloudflare trả về) để ký JWT tại máy chủ. Nếu không có key này, app dùng endpoint `/token` với hạn 5 phút, chỉ thích hợp thử ít người. Không dán key hoặc token vào GitHub, frontend, log hay chat. Redeploy.
3. Admin > Điều hành phát sóng: bắt đầu vòng, cấu hình Live Input UID (32 ký tự hex, **không phải Stream Key**) cho từng camera. Agent online và cổng tương ứng phải tồn tại. Bấm Bắt đầu, xác nhận. Có thể bật/dừng một cụm hoặc tất cả vị trí đã cấu hình; kết quả lệnh là yêu cầu đã lưu, không đồng nghĩa Cloud đã nhận video. Cloud API xác minh signed URL, automatic recording và allowedOrigins trước khi cấp khóa RTMPS cho Agent. Live Input không được gán trùng trong một instance web.
4. Trong Admin xem trạng thái `buffering` (đang tích lũy độ trễ), `sending` (Agent đang chuyển dữ liệu sang FFmpeg, chưa phải xác nhận Cloudflare đã phát), `error` (đường truyền/FFmpeg/bộ đệm). Mở Stream Dashboard để xác nhận live. Bấm Xem live khi sẵn sàng. Phụ huynh được cấp quyền vào web, tìm kỳ thủ, nhấn Xem trực tiếp. Token ngắn hạn 5 phút. Đổi vòng/mapping sẽ cập nhật sau khoảng 6 giây; trình duyệt có thể phải nạp lại player khi đổi nguồn hoặc làm mới token.
5. Dừng phát từng camera hoặc kết thúc sự kiện. Agent nhận trạng thái qua HTTPS; lease 45 giây dừng phát nếu mất kết nối điều khiển, nhưng không thay thế việc thu hồi stream key hoặc disable Live Input trong Cloudflare. Kiểm tra Cloudflare đã ngừng nhận video. Khi thay Agent cũ/khóa hoặc mất thiết bị, rotate stream keys tại Cloudflare nếu cần. Video ghi trên cloud được quản lý tại Dashboard, không tự đồng bộ bản ghi cloud về Admin.

Tài liệu chính thức:
- https://developers.cloudflare.com/stream/stream-live/start-stream-live/
- https://developers.cloudflare.com/stream/stream-live/watch-live-stream/
- https://developers.cloudflare.com/stream/viewing-videos/securing-your-stream/

## 6. Băng thông, giới hạn và độ trễ

- V3 lưu tối đa 128 vị trí camera / sự kiện, 8 cụm × tối đa 16 listener. Đây là giới hạn cấu hình, không phải chứng nhận tải 128 camera. Đã kiểm thử **4 luồng SRT đồng thời** trên 2 tiến trình Agent cùng host, 640×360. Chưa kiểm thử 16 Full HD trên một laptop, 128 luồng, hội trường đông người hoặc số lượng phụ huynh lớn.
- 4 camera × 3 Mbps = 12 Mbps video; upload dự phòng đề xuất 24–30 Mbps; 16 camera = 48 Mbps, nên có khoảng 96–120 Mbps upload thực tế; 128 camera = 384 Mbps, cần nhiều cụm + uplink đủ mạnh. Đây là ước tính, chưa tính tất cả overhead, truyền lại, âm thanh im lặng. Số phụ huynh xem không làm tăng upload tại hội trường theo số người nhưng tăng lưu lượng và chi phí dịch vụ cloud.
- Agent giữ fragment video ít nhất `delaySeconds` trước khi gửi, mặc định 60 giây; Cloud còn độ trễ riêng. Thay đổi delay hoặc nguồn khởi động lại sẽ bỏ dữ liệu chờ và bắt đầu đệm lại; không hạ delay để cứu mạng. Giới hạn RAM đệm 64 MiB/camera, 256 MiB/Agent và tối đa 1.200 fragment/camera. Ước tính RAM MB = số camera × Mbps × giây / 8 (chưa tính overhead). 4 × 3 × 60/8 ≈ 90 MB; 16 × 3 × 60/8 ≈ 360 MB vượt giới hạn hiện tại, vì vậy giảm số camera trên mỗi Agent hoặc giảm bitrate nếu quy định cho phép. Không tự giảm độ trễ chống gian lận; chia cụm nhỏ hơn nếu cần. Không bảo đảm phát trễ chính xác ở trình duyệt khi đổi vòng; dữ liệu xếp bàn theo thời gian hiện tại, hình ảnh là video trễ.
- SRT có tự thử kết nối lại; Cloud relay tự thử khi lỗi sau 5 giây và tích lại đệm. HLS ABR là tại Cloudflare. Chưa có tự giảm bitrate đầu phát, bonding tự động, đo RSSI/packet loss chính xác, đo WAN upload tự động. Cần đo mạng trước, test 60 phút, thử mất Wi-Fi và Internet. Agent chỉ báo bitrate nhận, tuổi đoạn video và trạng thái gửi; không đánh đồng với tốc độ WAN.
- Nếu laptop mất Internet: LAN vẫn nhận và ghi hình nếu nguồn và mạng LAN còn; Admin từ xa mất trạng thái; phụ huynh xa không xem được. Web chỉ đồng bộ lại khi Internet khôi phục. Không tự ghi kết quả xếp bàn cloud offline.

## 7. Bảo mật / điều kiện sử dụng

Chỉ thử bằng vật mẫu. Chưa kiểm thử end-to-end trên Supabase/Render/Cloudflare thật, chưa audit độc lập, chưa xác nhận chống gian lận hoặc tuân thủ pháp lý. Phụ huynh chỉ tra cứu kỳ thủ được cấp quyền; một camera vẫn quay nhiều người, cần sự đồng ý phù hợp của tất cả người xuất hiện và giới hạn khu vực quay. Zoom phía người xem không che các bàn khác khỏi luồng gốc. Token đã cấp có thể còn hiệu lực tới 5 phút sau thu hồi; không coi đó là thu hồi tức thì. Phiên web khoảng một giờ, cần đăng nhập lại khi hết hạn. Không đưa ảnh hoặc dữ liệu trẻ em thật vào bản pilot. Tách mạng kỹ thuật, bảo mật máy laptop, không công khai URL LAN, token/khóa ingest. Lưu ý V3 chỉ hỗ trợ nguồn gửi SRT H.264 trực tiếp (iOS/Android qua app phù hợp), chưa hỗ trợ tự dò/nhập RTSP camera IP hoặc CVSG Camera App riêng.

## 8. Kiểm thử và cấu trúc

```
npm ci
npm run build
npm test
# Có FFmpeg + ffprobe hỗ trợ SRT và libx264:
node tests/integration.mjs
node tests/multi-agent-media.mjs
node tests/relay-media.mjs
```

`tests/browser-offline.py` cần Python Playwright + Chromium; dùng API fixture để kiểm thử UI. `tests/browser.py` là smoke test tùy chọn với server thật, chưa chạy thành công trong môi trường trình duyệt bị hạn chế localhost ở các bản trước. Kết quả test V3 xem trong `TEST-RESULTS.md`; bản ZIP đầy đủ không kèm log cũ. `TEST-RESULTS.md` mô tả rõ mức kiểm chứng. Mã nguồn không cần npm package bên ngoài; QR vendor có license kèm. V3 kế thừa V2.2, thay giới hạn camera, kiến trúc nhiều Agent, cloud relay và giao diện. Không có server Cloud/điện thoại thật được tạo hoặc deploy thay cho bạn.


## Cập nhật V3.1

Nếu dùng bản ZIP đầy đủ, xem [HUONG-DAN-GHI-DE.md](HUONG-DAN-GHI-DE.md). Xem [V3.1-UPDATE.md](V3.1-UPDATE.md) để nâng cấp, ghép nối QR tự động và kiểm thử. Chạy cục bộ với Supabase bằng `npm run start:local` (đọc `.env`). Giữ nguyên cấu hình Render, dữ liệu và khóa.

## Cập nhật V3.2 — Kiểm thử live Internet

Xem [HUONG-DAN-GHI-DE.md](HUONG-DAN-GHI-DE.md) và [V3.2-TEST-RESULTS.md](V3.2-TEST-RESULTS.md). Bản này bổ sung phiên kiểm thử video H.264/fMP4 qua Render riêng cho Admin, 1 camera/instance, tối đa 2 phút, chỉ sự kiện đang chuẩn bị và vật mẫu, không lưu video. Không thay đổi database hoặc luồng phát Cloudflare cho phụ huynh. Cần Web và Agent V3.2 trở lên (V4 tương thích). Phân biệt video mẫu FFmpeg và nguồn SRT ngoài. Không dùng chức năng kiểm thử để quay người hay phát giải đấu.
