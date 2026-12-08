# DESIGN.md — Hệ thống Thiết kế & Kiến trúc UX (Phượng Các × Papaxốt Garden)

Tài liệu khóa toàn bộ **màu sắc, font chữ, bố cục, chuyển động và tech stack** sau Pha 1 để Pha 2 (build) và Pha 3 (polish) chạy đồng bộ, tuyệt đối không bị mùi template AI.

---

## 1. Định hướng thẩm mỹ: High-Contrast Botanical Mist + Luminous Lime

- **Loại trang (`design-taste-frontend`):** `place` (Địa điểm thực tế đón khách tại chỗ; ngoại lệ cho phép hiển thị đúng địa chỉ thật `213A Nam Kỳ Khởi Nghĩa` và link chỉ đường thật theo yêu cầu quán đang vận hành).
- **Tinh thần chủ đạo:** Không chạy nền đen kịt `#000` phát sáng neon kiểu AI gaming/crypto. Hệ màu lấy trực tiếp từ **mực xanh rêu `#2D585E` trên logo Phượng Các**, đối lập với **nền xanh lá sương mờ (Celadon / Botanical Mist)** và đánh điểm nhấn bằng **xanh lá sáng mờ kiểu neon thực vật (Soft Matcha-Lime `#C2F274`)** phẳng, sắc nét, có kiểm soát tương phản.

### Bảng màu khóa cứng (CSS Custom Properties)

| Token | Mã HEX | Vai trò & Luật tương phản (WCAG) |
| :--- | :--- | :--- |
| `--bg-ground` | `#F4F7F2` | Nền trang chính (trắng khoáng ánh rêu nhẹ). |
| `--bg-sage-soft` | `#E3EFE0` | Nền xanh lá nhạt mờ cho các vùng chuyển nhịp & khung tìm món. |
| `--bg-sage-mid` | `#CEE2C8` | Nền phụ xanh lá mờ đậm hơn cho chip, đường viền phân khối, tab không chọn. |
| `--surface-deep` | `#103531` | Mảng xanh rêu sâu (trích xuất & hạ tối từ mực logo `#2D585E`) dùng cho dải trạng thái, khối Chỉ đường và chân trang. |
| `--ink-primary` | `#123B37` | Màu chữ chính trên nền sáng `#F4F7F2` và `#E3EFE0` (tương phản > 10:1). |
| `--ink-secondary` | `#385C57` | Màu chữ phụ / mô tả ngắn / đơn vị giờ mở cửa (tương phản > 6.5:1). |
| `--accent-luminous` | `#C2F274` | **Xanh lá neon mờ chủ đạo:** chỉ đặt làm nền nút/pill đi với chữ `#123B37`, hoặc làm chữ/chấm trạng thái đi trên nền `#103531`. Cấm đặt chữ `#C2F274` lên nền sáng `#F4F7F2`. |
| `--accent-luminous-hover` | `#D2F794` | Trạng thái hover cho nút nhấn xanh lá sáng. |
| `--accent-skillet` | `#B85228` | Nhấn phụ rất tiết chế (chỉ dùng cho tag nhỏ món chảo nóng Papaxốt). |
| `--border-hairline` | `rgba(18, 59, 55, 0.14)` | Đường kẻ mảnh phân tách dòng menu và khung ảnh sắc cạnh (`rounded-sm` / `2px–4px`). |

**Cấm tuyệt đối:** Không dùng `box-shadow` phát sáng neon (`glow`), không gradient cầu vồng/tím-xanh, không bo góc viên thuốc khổng lồ cho ảnh chụp.

---

## 2. Hệ chữ (Typography — Đã kiểm chứng bộ dấu tiếng Việt)

Cả hai font đã kiểm chứng có sẵn `/* vietnamese */` subset trên Google Fonts, hiển thị tròn dấu `ă, â, đ, ê, ô, ơ, ư` + 5 thanh:

- **Tiêu đề biên tập (`--font-display`):** `'Fraunces', Georgia, serif` (variable optical size `9..144`, weight `500–600`) — giữ nét mềm hữu cơ gợi nhớ Sài Gòn 1989 mà vẫn hiện đại.
- **Thân bài, UI & Bảng giá (`--font-sans`):** `'Be Vietnam Pro', system-ui, sans-serif` (weight `400, 500, 600, 700`) — thiết kế chuyên cho dấu tiếng Việt; bắt buộc bật `font-variant-numeric: tabular-nums` trên toàn bộ giá tiền (`47.000đ`, `105.000đ`) và giờ mở cửa (`07:00 – 22:30`).

**Quy chuẩn câu chữ (`.agents/rules/vietnamese-copy.md`):**
- Dùng **sentence case** cho mọi tiêu đề tiếng Việt (*"Sân vườn và thực đơn tại 213A Nam Kỳ Khởi Nghĩa"*).
- Không dùng emoji làm icon; toàn bộ icon dùng vector SVG nét mảnh đồng nhất (`1.5px`).
- Không bịa đánh giá khách hàng, không bịa số lượng ly bán ra; toàn bộ dữ liệu bám sát [data/venue.json](file:///d:/PhuongCac_COFFE/data/venue.json) và [data/menu.json](file:///d:/PhuongCac_COFFE/data/menu.json).

---

## 3. Luồng UX 4 chặng tinh gọn (Tham khảo benchmark Café quốc tế)

Loại bỏ hoàn toàn đặt bàn, giỏ hàng và trang con rườm rà. Khách vào trang đi qua đúng 4 chặng:

1. **Thanh điều hướng dính (`Sticky Header`):**
   - Trái: Logo tách nền trong suốt nét căng `1200×422` (`logo-phuong-cac-dark.png`, không dùng bản mờ cũ).
   - Giữa: 3 neo ngắn gọn `Không gian` · `Thực đơn` · `Chỉ đường` (EN: `Space` · `Menu` · `Directions`).
   - Phải: Bộ gạt ngôn ngữ **`VI | EN`** + 1 nút chính duy nhất **`Chỉ đường`**.
   - Mobile (`390px`): thanh gọn, chạm ngón cái tối thiểu `44×44px`.

2. **Chặng 1 — Hero bất đối xứng (Màn hình đầu tiên):**
   - Bố cục chia lệch biên tập (trái: chữ & giờ mở cửa trực tiếp theo múi giờ `Asia/Ho_Chi_Minh`; phải: khung ảnh sân vườn hồ cá Koi `koi-pond-deck.jpg` tỷ lệ 4:3, không đè chữ căn giữa lên ảnh tối).
   - **Live Complex Status Bar:** hiển thị trạng thái thực tế của cả 2 bếp:
     - `Phượng Các: Đang mở · 07:00 – 22:30`
     - `Papaxốt Garden: Đang mở · 09:00 – 21:30`
   - 2 hành động rõ ràng: **`Xem thực đơn`** (cuộn tới bảng giá) và **`Chỉ đường Google Maps`** (1 chạm mở bản đồ).

3. **Chặng 2 — Không gian Tổ hợp (`The Courtyard Complex`):**
   - Giới thiệu rõ cơ chế **1 khuôn viên – 2 thương hiệu – gọi chung 1 bàn** tại 213A Nam Kỳ Khởi Nghĩa.
   - Bố cục bất đối xứng (khung chính + lưới nhịp lệch 4 khu vực thực tế từ `venue.json`, tuyệt đối không dùng 3 cột card đều tăm tắp):
     1. Sân vườn tán cây (`garden-seating.jpg`)
     2. Hồ cá Koi & sàn gỗ (`koi-pond-deck.jpg`)
     3. Phòng máy lạnh yên tĩnh (`indoor-ac-room.jpg`)
     4. Khu dùng bữa Papaxốt Garden (`papaxot-courtyard.jpg` + `entrance-courtyard.jpg`)

4. **Chặng 3 — Thực đơn Rõ Giá & Ảnh/Poster Sắc Nét (`Dual-Brand Visual & Ledger Menu`):**
   - **Bộ chuyển thương hiệu:** `Phượng Các 1989 (Đồ uống & FOOD '54)` | `Papaxốt Garden (Chảo nóng & Lẩu thố)` | `Poster & Bảng món`.
   - **Trình diễn ảnh không mờ (`>= 720px–1600px`):**
     - Mỗi nhóm món có **ảnh đại diện sắc nét** (`drinks/pc-latte-croissant.jpg`, `drinks/pc-salted-cream-coffee.jpg`, `drinks/pc-berry-cream-tea.jpg`, `food54/pc-bun-rieu.jpg`, `dishes/px-com-xeo-bo-dac-biet.jpg`, `dishes/px-ramen-bo-nuong.jpg`, `posters/papaxot-poster-lau-tho.jpg`, `posters/papaxot-studio-ga-zon.jpg`...) hiển thị ở khung ảnh biên tập đúng tỷ lệ gốc (không phóng vượt kích thước gốc, không mờ nhòe).
     - Khi chuyển sang **Papaxốt Garden** hoặc mục **Poster chính thức**, khách có thể lướt bộ **poster quảng cáo độ phân giải 1400px** (`papaxot-poster-lau-tho.jpg`, `papaxot-poster-bo-nuong-chao.jpg`, `papaxot-poster-mi-xot-xeo.jpg`, `papaxot-poster-combo-bo.jpg`, `papaxot-poster-combo-xeo.jpg`, `papaxot-poster-beverages.jpg`...) và **bấm phóng to (lightbox)** để đọc rõ từng món, sốt và combo.
   - **Lọc nhanh & Tìm kiếm:** Dải tab danh mục cuộn ngang mượt trên mobile + ô tìm nhanh không phân biệt dấu tiếng Việt.
   - **Bảng giá kiểu sổ cái (Ledger):** 2 cột trên desktop, 1 cột trên mobile; đường kẻ mảnh `--border-hairline` nối tên món với giá căn thẳng cột phải (`tabular-nums`), kèm ảnh thumbnail sắc nét cho các món nổi bật, tuyệt đối không có nút giỏ hàng.

5. **Chặng 4 — Chỉ đường & Ghé quán (`Visit & Directions`):**
   - Đặt trên mảng nền sâu `--surface-deep` (`#103531`) tương phản mạnh với chữ trắng ngà `#F4F7F2` và nút nhấn xanh neon mờ `#C2F274`.
   - Hiển thị đầy đủ: Địa chỉ `213A Nam Kỳ Khởi Nghĩa, P. Xuân Hòa, TP.HCM 700000` (kèm ghi chú cũ `P. Võ Thị Sáu, Q.3 / 213Bis`), thông tin bãi xe máy miễn phí / ô tô ~3 chỗ, SĐT bấm gọi trực tiếp (`028 3932 7484` & `1900 299 298`), nút **Google Maps** & **Apple Maps**, bản đồ nhúng Google Maps và liên kết Facebook / TikTok / Instagram xác thực.
   - Chân trang dùng logo phiên bản sáng sắc nét `logo-phuong-cac-light.png` (`1200×422`).

---

## 4. Quy chuẩn chuyển động & Kiểm chứng (`emil-design-eng` + `impeccable`)

- **Hero entrance:** Xuất hiện nhẹ nhàng 1 lần khi tải trang (`opacity` + `translateY(10px)`). Không gắn scroll-reveal đồng loạt cho mọi section.
- **Tương tác có chủ đích:** Chuyển tab thương hiệu/danh mục, mở lightbox poster và đổi ngôn ngữ `VI/EN` mượt mà (`200ms cubic-bezier(0.22, 1, 0.36, 1)`), ảnh phóng nhẹ `scale(1.025)` khi hover trong khung `overflow-hidden`, nút bấm có phản hồi nhấn `active:scale-[0.98]`. Hỗ trợ `prefers-reduced-motion: reduce`.
- **Kiểm chứng Pha 3:** Chạy `design-taste-frontend` checker + trình duyệt thật ở `1440×900`, `1024×768`, `768×1024`, `390×844` để rà tràn ngang, kích thước chạm ngón tay và kiểm tra độ nét toàn bộ ảnh/logo.

---

## 5. Tech Stack Pha 2

- **Framework:** `Vite + React 19 + TypeScript + Tailwind CSS v4` (build tĩnh tối ưu tốc độ tải 4G, deploy trực tiếp lên Cloudflare Pages hoặc Vercel).
- **Nguồn dữ liệu tách biệt:** Import trực tiếp [data/venue.json](file:///d:/PhuongCac_COFFE/data/venue.json) và [data/menu.json](file:///d:/PhuongCac_COFFE/data/menu.json) — cập nhật giá/món chỉ cần sửa JSON không cần chỉnh giao diện.
