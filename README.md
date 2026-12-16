# Phượng Các Cafe & Food × Papaxốt Garden

Website giới thiệu không gian sân vườn, thực đơn và hướng dẫn chỉ đường cho **Phượng Các Cafe & Food × Papaxốt Garden** tại TP. Hồ Chí Minh.

- **Website chính thức:** https://phuongcac.me/
- **Đường dẫn dự phòng (Vercel):** https://phuong-cac-coffee.vercel.app/
- **Mã nguồn GitHub:** https://github.com/Ductri2006/CoffeShopWeb_CODE_BY_AI

## Thông tin khuôn viên

- **Địa chỉ hiện tại:** 213A Nam Kỳ Khởi Nghĩa, Phường Xuân Hòa, TP. Hồ Chí Minh 700000 *(trước đây thuộc Phường Võ Thị Sáu, Quận 3 · số cũ 213Bis)*.
- **Phượng Các 1989 & Bếp FOOD '54:** 07:00 – 22:30 hằng ngày · `028 3932 7484`.
- **Papaxốt Garden (Cơm xèo & Bò nướng chảo):** 09:00 – 21:30 hằng ngày · Chi nhánh: `0377 977 213` · Hotline: `1900 299 298`.
- **Gửi xe & hình thức phục vụ:** Giữ xe máy miễn phí trong khuôn viên 213A; bãi ô tô giới hạn (khoảng 3 chỗ). Khách ngồi sân vườn hoặc phòng máy lạnh gọi món chung một bàn từ cả hai bếp; website không có đặt bàn hay giỏ hàng trực tuyến.

## Tính năng chính

- **Song ngữ Việt – Anh (`VI / EN`):** Chuyển đổi trực tiếp toàn bộ nội dung giao diện, bảng món và metadata theo ngôn ngữ đang chọn.
- **Trạng thái mở cửa & gợi ý bàn ghép:** Hiển thị trạng thái phục vụ theo giờ Sài Gòn và gợi ý món dùng chung hai bếp theo 4 khung giờ trong ngày.
- **Thực đơn 143 món & 9 poster chính thức:** Gồm 70 món Phượng Các 1989 (đồ uống và bếp FOOD '54) và 73 món Papaxốt Garden (khoảng giá 26.000đ – 279.000đ); hỗ trợ tìm kiếm không dấu, lọc nhanh theo nhóm/mức giá/có ảnh và mở poster toàn màn hình (đóng bằng `Escape`, giữ focus trong hộp thoại).
- **Chỉ đường & liên hệ 1 chạm:** Liên kết trực tiếp Google Maps, Apple Maps, sao chép địa chỉ nhanh, nút gọi điện thoại trực tiếp và chuyển đổi giữa ảnh mặt tiền 213A với bản đồ nhúng.
- **Tối ưu ảnh & SEO tĩnh:** Tự động xuất bộ ảnh responsive AVIF/WebP kèm thumbnail `128px` / `256px` cho danh sách món, prerender HTML tĩnh có sẵn `<h1>` và `<main>` (`scripts/prerender.mjs`), metadata Open Graph / Schema.org / `robots.txt` / `sitemap.xml` / `llms.txt` cùng cấu hình 7 HTTP security headers trong `vercel.json`.

## Công nghệ & cấu trúc thư mục

- **Frontend:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4.
- **Script hỗ trợ:** Python 3 + Pillow (xử lý ảnh AVIF/WebP và kiểm tra build), Node.js test runner.
- **Lưu trữ & triển khai:** Vercel (`vercel.json`).

```text
├── data/            # Dữ liệu thực đơn, thông tin địa điểm và khung giờ gốc
├── public/          # Ảnh gốc, ảnh tối ưu AVIF/WebP (images/opt/), robots.txt, sitemap.xml, llms.txt
├── scripts/
│   ├── optimize_images.py  # Tạo ảnh AVIF/WebP responsive, thumbnail và src/generated/imageManifest.ts
│   ├── prerender.mjs       # Prerender HTML tĩnh & đồng bộ URL domain vào dist/
│   └── verify_site.py      # Bộ kiểm tra kỹ thuật sau khi build
├── src/
│   ├── components/  # Header, Hero, SpaceSection, PairingStrip, MenuSection, PosterLightbox, VisitSection, Footer
│   ├── generated/   # Manifest ảnh tự sinh từ optimize_images.py
│   ├── lib/         # Tiện ích định dạng tiền tệ, tìm kiếm không dấu, giờ mở cửa
│   └── styles/      # Design tokens và CSS toàn cục
├── tests/           # Unit test (node --test)
└── vercel.json      # Cấu hình build Vite, HTTP security headers và cache tĩnh
```

## Chạy cục bộ & kiểm thử

Yêu cầu Node.js (khuyến nghị bản LTS) và Python 3 (cần gói `Pillow` nếu chạy lại script tối ưu ảnh hoặc kiểm tra site).

```powershell
# Cài dependencies
npm install

# Chạy môi trường phát triển
npm run dev

# Kiểm tra TypeScript và unit test
npx tsc --noEmit
npm test

# Build bản production (kèm prerender HTML tĩnh) và xem trước tại http://127.0.0.1:4173/
npm run build
npm run preview
```

Để làm nét lại các ảnh đã có trong manifest, chạy `npm run images` với Node.js 24. Lệnh này luôn đọc JPEG gốc và chỉ ghi các bản hiển thị. Khi cập nhật ảnh mới trong `public/images/`, chạy lại pipeline tạo ảnh tối ưu và kiểm tra toàn bộ cấu trúc build bằng Python:

```powershell
py -3 scripts/optimize_images.py
npm run images
npm run build
py -3 scripts/verify_site.py
```

## Triển khai trên Vercel

- Cấu hình build và security headers nằm tại `vercel.json` (`framework: "vite"`, `buildCommand: "npm run build"`, `outputDirectory: "dist"`).
- Biến môi trường production `VITE_SITE_URL=https://phuongcac.me` được dùng trong `scripts/prerender.mjs` để gắn đúng URL chính thức vào thẻ `canonical`, Open Graph, Schema.org, `robots.txt` và `sitemap.xml`.
