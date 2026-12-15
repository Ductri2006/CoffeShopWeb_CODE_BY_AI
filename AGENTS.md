# Phượng Các Coffee — Workspace Agent Guidelines

Dự án website cho **Phượng Các Coffee** (213 – 213Bis Nam Kỳ Khởi Nghĩa, Quận 3, TP.HCM).

## Thứ tự phối hợp 4 Skill cốt lõi (`.agents/skills/`)

Chạy đúng vai trò từng pha để các skill không giẫm chân nhau:

1. **`ui-ux-pro-max`** *(Pha 1 — Chốt hệ thiết kế & UX ngành F&B)*
   - Tra cứu bảng màu, cặp font và nguyên tắc UX phù hợp với từng phương án thiết kế.
   - **Lưu ý môi trường Windows:** Máy này không có `python`/`python3` trong PATH; luôn chạy script tìm kiếm bằng `py -3`:
     ```powershell
     py -3 .agents/skills/ui-ux-pro-max/scripts/search.py "<query>" --domain <domain>
     ```
2. **`design-taste-frontend`** *(Pha 2 — Art Direction & dựng bản đầu)*
   - Chịu trách nhiệm bố cục bất đối xứng, anti-slop UI, tránh template 3 cột card và hero chữ căn giữa đè ảnh tối.
   - Ưu tiên quy chuẩn tại `.agents/rules/vietnamese-copy.md` hơn mọi mặc định tiếng Anh chung của skill.
3. **`impeccable`** *(Pha 3 — Audit, critique & polish desktop + mobile)*
   - Dùng để rà lỗi tương phản, spacing lệch nhịp, tap-target mobile, card lồng card sau khi dựng xong giao diện.
   - Trên Windows PowerShell, gọi CLI hỗ trợ (khi cần) qua `.agents/skills/impeccable/scripts/impeccable.cmd`.
4. **`emil-design-eng`** *(Pha 3b — Tinh chỉnh chuyển động & tương tác)*
   - Chỉ áp dụng cho micro-interaction có chủ đích (chuyển tab menu, mở ngăn đặt bàn, hover ảnh). Không dùng hiệu ứng scroll fade-up đồng loạt cho mọi section.

## Quy tắc bắt buộc đi kèm

- Lấy tên, giá và ảnh từng món từ `data/menu.json` theo đúng thương hiệu và nhóm món. Không ghép theo tên món riêng lẻ vì hai bếp có thể bán cùng tên với giá khác nhau. Giữ nguyên món thiếu ảnh, không tự lấy ảnh món khác thay thế.

- Luôn tuân thủ [`.agents/rules/vietnamese-copy.md`](.agents/rules/vietnamese-copy.md) cho toàn bộ câu chữ và typography tiếng Việt.
- Kiểm tra hiển thị thực tế trên cả desktop và mobile bằng browser tools trước khi kết thúc mỗi chặng build.
