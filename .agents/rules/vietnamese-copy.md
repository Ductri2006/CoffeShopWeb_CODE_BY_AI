---
description: Quy tắc chống văn phong AI sáo rỗng (AI slop) cho toàn bộ nội dung tiếng Việt và song ngữ trên web Phượng Các Coffee.
trigger: always_on
---

# Quy tắc Copywriting & Tiếng Việt Chuẩn (Phượng Các Coffee)

Áp dụng cho toàn bộ tiêu đề, mô tả không gian, thực đơn, nút bấm (CTA), alt text và metadata trên website.

## 1. Cụm từ AI tiếng Việt bị cấm tuyệt đối (Banned Clichés)

Không dùng các sáo ngữ văn mẫu quảng cáo do AI hay sinh ra dưới đây (kể cả biến thể gần nghĩa):

- "Nâng tầm trải nghiệm" / "Nâng niu từng khoảnh khắc"
- "Hành trình vị giác" / "Bản giao hưởng hương vị" / "Đánh thức mọi giác quan"
- "Đắm chìm trong không gian..." / "Lạc bước vào..."
- "Tọa lạc tại trái tim..." / "Nằm ẩn mình giữa lòng Sài Gòn..."
- "Chốn dừng chân lý tưởng" / "Thiên đường cho những tâm hồn..."
- "Hội tụ tinh hoa" / "Đậm đà bản sắc" / "Giao thoa truyền thống và hiện đại"
- "Không gian ấm cúng, sang trọng" / "Thiết kế tinh tế, đẳng cấp"
- "Phục vụ tận tâm, chuyên nghiệp" / "Đội ngũ nhân viên nhiệt tình"
- "Mang đến cho quý khách..." / "Hứa hẹn mang lại..."
- "Khám phá ngay hôm nay!" / "Đừng bỏ lỡ!"

**Hướng viết thay thế:** Viết bằng chi tiết cụ thể, mộc mạc của Sài Gòn và không gian sân vườn Nam Kỳ Khởi Nghĩa (nắng sáng qua tán cây, tiếng nước hồ cá, nhịp cà phê phin nhỏ giọt, tên món rõ ràng, giá minh bạch, giờ mở cửa thực tế).

## 2. Cấm bịa dữ liệu & bằng chứng xã hội giả (Zero Fabricated Proof)

- Tuyệt đối không tự bịa số liệu thống kê (`50.000+ khách hàng`, `99% hài lòng`, `10.000 ly mỗi tháng`).
- Tuyệt đối không tự bịa đánh giá/trích dẫn của khách hàng giả (`Nguyễn Văn A — Doanh nhân`, `Trần Thị B — Kiến trúc sư`).
- Không bịa giải thưởng, chứng nhận, số điện thoại, giá món, hay giờ mở cửa chưa được chủ quán xác nhận.
- Khi chưa có dữ liệu thật (SĐT, link đặt bàn, giá từng món, ảnh thật), đánh dấu rõ bằng comment `<!-- TODO: thay dữ liệu thật -->` hoặc `{/* TODO: thay dữ liệu thật */}` thay vì bịa số cho đẹp giao diện.

## 3. Nhịp câu & cấu trúc tự nhiên (Anti-Slop Rhythm)

- Tránh liệt kê khẩu hiệu 3 vế song song sáo rỗng kiểu: *"Hương vị đậm đà — Không gian xanh mát — Phục vụ chu đáo"*.
- Tránh mở đầu mọi tiêu đề section bằng động từ kêu gọi rập khuôn (*"Khám phá..."*, *"Trải nghiệm..."*, *"Cảm nhận..."*, *"Tận hưởng..."*).
- Tuyệt đối không dùng emoji (`☕`, `✨`, `🌿`, `🔥`, `📍`) làm icon giao diện hoặc đầu dòng danh sách; dùng icon vector (SVG) nhất quán hoặc không dùng icon.
- Hạn chế lạm dụng dấu gạch ngang dài (`—`) để chẻ câu liên tục. Ưu tiên câu ngắn, rõ ý, có nhịp nghỉ tự nhiên.

## 4. Chuẩn tiếng Việt trên giao diện (Typography & Formatting)

- **Kiểm tra bộ dấu đầy đủ:** Mọi font Display, Serif và Sans được chọn bắt buộc phải hiển thị tròn trịa toàn bộ ký tự tiếng Việt (`ă, â, đ, ê, ô, ơ, ư` và đủ 5 thanh sắc/huyền/hỏi/ngã/nặng, cả chữ hoa lẫn chữ thường), không để trình duyệt rơi vào font fallback gây lệch nét.
- **Định dạng tiền tệ thống nhất:** Dùng một kiểu duy nhất trên toàn site (`45.000đ` hoặc `45k`), không trộn lẫn `$`, `VND`, `₫`, `đ`.
- **Viết hoa đúng chuẩn tiếng Việt:** Dùng sentence case cho tiêu đề và nhãn nút (*"Cà phê sân vườn Nam Kỳ Khởi Nghĩa"*, *"Xem thực đơn"*), không viết hoa từng chữ cái đầu theo thói quen tiếng Anh (*"Cà Phê Sân Vườn Đẳng Cấp"*).

## 5. Quy tắc song ngữ (nếu triển khai Việt – Anh)

- Phải viết bản tiếng Việt tự nhiên trước, sau đó biên tập bản tiếng Anh tương đương về ngữ khí; cấm viết tiếng Anh trước rồi dịch word-by-word sang tiếng Việt (tránh kiểu *"Được chế tác với niềm đam mê"* từ *"Crafted with passion"*).
