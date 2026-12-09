# CVSG Live Studio 4.2 | Camera preview & người xem không cần đăng nhập

Bản pilot. Giữ nguyên Supabase, Render, dữ liệu và hồ sơ Studio 4.1 trên Windows. Không chạy SQL mới. Không dùng dữ liệu hay hình ảnh trẻ em thật để thử.

## 1. Cập nhật

Dừng Studio cũ bằng nút Thoát; dừng Agent chạy thủ công nếu còn. Sao lưu thư mục `D:\CVSG-Live-V3`, lưu an toàn `.env`. Không xóa `.git`, `.env` hoặc thư mục ghi hình. Kiểm tra Git status; tạo nhánh riêng để giữ bản trước. Có thể tạo nhánh trước hoặc sau khi giải nén, miễn không ghi đè thay đổi chưa sao lưu.

```powershell
cd D:\CVSG-Live-V3
git status --short
git switch -c feature/v4.2-watch
```

Nếu nhánh đã tồn tại, kiểm tra đang ở nhánh nào và dùng `git switch feature/v4.2-watch` khi không mất thay đổi. Giải nén ZIP FULL trực tiếp vào thư mục dự án, chọn ghi đè. ZIP không chứa `.env`, `.git`, hồ sơ riêng, video, node_modules. Di chuyển ZIP ra ngoài dự án. Mở PowerShell:

```powershell
npm pkg get version
npm ci
npm run build
npm test
```

Mong đợi phiên bản 4.2.0, build OK, 18/18 nhóm test. Không push nếu test lỗi.

## 2. Thử camera tại máy, không cần cloud

Nhấp đúp `CVSG-LIVE-STUDIO.vbs` (hoặc `START-STUDIO.bat`); mở Chrome/Edge tại http://127.0.0.1:8790. Nếu cần, Cài đặt > Sử dụng Studio nội bộ. Bấm Thêm CAM, quét QR trên điện thoại cùng Wi-Fi, nhận cấu hình, mở Larix và bấm phát. Dùng H.264, 720p/25fps, 1.5–2 Mbps, keyframe 1–2 giây, tắt mic. Chỉ quay bàn cờ/vật mẫu. Nếu đã lưu đúng IP và khóa từ V4.1, dùng lại cấu hình Larix.

- Chờ nguồn: chưa nhận được video.
- SRT · Chờ hình: đã nhận dữ liệu nhưng trình phát chưa tiến triển. Cửa sổ QR không tự đóng ở trạng thái này.
- SRT · LIVE LAN: video có kích thước khung hình, đủ dữ liệu và thời gian phát đã tiến triển. Xem hình thực tế để xác nhận. Video mẫu ghi nhãn riêng.
- Nếu không có hình: đọc thông báo trên camera; bấm Thử lại hình. Dùng Chrome/Edge hỗ trợ H.264 MSE; kiểm tra Larix dùng H.264 chứ không HEVC, keyframe 1–2 giây. Nếu vẫn lỗi, gửi ảnh giao diện đã che mã QR/khóa; kết quả lệnh chỉ đọc dưới đây.

```powershell
(Invoke-RestMethod http://127.0.0.1:8790/api/state).cameras | Select-Object id,active,source,codec,kbps,fragments,detail | Format-Table -AutoSize
```

Nút Trang người xem mở trang `/watch` trực tuyến, không phải bản video LAN. Chưa cần tạo tài khoản hoặc khóa Agent để thử offline.

## 3. Push GitHub và deploy web V4.2

Khi kiểm thử nội bộ ổn, kiểm tra nhánh và các file chuẩn bị commit. Không commit `.env`, khóa, video, hồ sơ hoặc file `tests/cdp.mjs` chưa kiểm tra.

```powershell
git branch --show-current
git check-ignore .env
git ls-files -- .env
git add -A -- . ':!tests/cdp.mjs'
git diff --cached --name-only
git diff --cached --stat
```

Lệnh `git check-ignore .env` phải in `.env`, `git ls-files -- .env` phải trống. Kiểm tra tất cả file staged trước khi commit.

```powershell
git commit -m "Release CVSG Live V4.2 - Watch without login"
git push -u origin feature/v4.2-watch
```

Render > cvsg-live > Settings > Build & Deploy > Branch: `feature/v4.2-watch`. Giữ biến môi trường, Node 22.16.0, build `npm ci && npm run build`, start `npm start`, health `/api/health`. Deploy latest commit. Kiểm tra https://cvsg-live.onrender.com/api/health trả version 4.2.0 và mode supabase. Dừng, mở lại Studio. Không cần merge main. Nếu lỗi, chuyển Render về nhánh trước (lưu ý phiên bản cũ không hiểu chính sách V4.2 và có thể làm mất chính sách khi cập nhật event, nên không ghi dữ liệu sự kiện từ bản cũ sau khi đã cấu hình quyền xem V4.2; kiểm thử trên sự kiện mẫu trước).

## 4. Chia sẻ livestream cho người xem

Trang người xem: https://cvsg-live.onrender.com/watch. Không bắt đăng nhập. Trang Admin: `/admin` vẫn yêu cầu tài khoản. Chỉ Admin mới mở được cấu hình `/view-access`.

1. Admin chọn sự kiện → nút **Chia sẻ livestream** hoặc Tài khoản → Chia sẻ livestream. Chọn camera đã gán bàn, chế độ Không chia sẻ / Chỉ link riêng / Công khai. Mặc định tắt. Xác nhận đã có quyền chia sẻ toàn bộ khung hình (bao gồm mọi bàn được quay và các vòng tiếp theo); nếu đổi bàn gán, hệ thống tự xóa quyền camera. Nếu thay đổi góc quay/người xuất hiện, phải rà soát lại trước khi phát.
2. Công khai: gửi link `/watch?event=<ID>`. Chỉ giải active và camera công khai xuất hiện. Bàn phải có cặp đã xác nhận ở vòng hiện tại. Không công khai tên mặc định; tùy chọn từng kỳ thủ ở mục 3 trên trang chia sẻ sau khi có sự đồng ý. Khách tìm bàn hoặc tên đã được phép công khai. Không hiển thị danh sách tất cả học viên.
3. Riêng tư: chọn kỳ thủ, thời hạn 24 giờ/3 ngày/7 ngày, xác nhận quyền chia sẻ, bấm Tạo link riêng rồi sao chép. Link có mã bí mật sau dấu `#`; đừng cắt mất phần này. Chỉ truy cập kỳ thủ được cấp quyền, tự theo bàn của kỳ thủ khi đổi vòng (nếu camera mới được chia sẻ và đã xác nhận trận). Link xuất hiện một lần, không thể lấy lại mã cũ; có thể thu hồi và tạo link mới. Ai có link đều xem được phạm vi đó, không dùng để xác minh danh tính. Admin có thể thu hồi link. Thu hồi/hết hạn chặn yêu cầu mới, trang đang mở kiểm tra lại khoảng 10 giây; token Cloudflare cấp trước đó có thể còn hiệu lực tối đa 5 phút. Video toàn khung có thể thấy nhiều bàn khác; zoom không phải biện pháp bảo mật. Không chia sẻ rộng link riêng hoặc đăng ảnh mã.
4. Tài khoản phụ huynh cũ vẫn dùng `/watch-account`, không tự chuyển quyền cũ thành công khai.

## 5. Điều kiện để xem qua Internet

Cần Studio đã kết nối giải đấu (đăng nhập Admin và chọn sự kiện, không nhập khóa), sự kiện active, xác nhận bàn, camera có Cloudflare Live Input đúng cấu hình signed URLs/allowed origin, đã bắt đầu phát Internet và nhận tín hiệu SRT ngoài (không video mẫu). Cloudflare Stream là dịch vụ riêng, có thể phát sinh phí. Cấu hình theo README. Hiện bản V4.2 chưa được deploy và chưa kiểm thử Cloudflare thật, không coi player mô phỏng là livestream thực tế. Render Free và tải nhiều người xem chưa được đánh giá đủ cho giải thật. Không mở cổng laptop ra Internet. Không tắt Firewall; chỉ cho phép cổng LAN cần thiết trong mạng kỹ thuật riêng.

Khi chưa có Cloudflare, `/watch` vẫn mở được nhưng thông báo chưa có luồng được phép xem. Studio LAN vẫn xem và ghi hình như bình thường. Không dùng chế độ live-test Admin để phát cho phụ huynh.
