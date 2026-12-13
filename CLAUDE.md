# CLAUDE.md — Kaleido landing page

Hướng dẫn cho Claude (Claude Code) khi làm việc trên dự án này ở bất kỳ máy nào.

## Tổng quan

- Landing page responsive, dựng từ Figma "KALEIDO – Web Design" (fileKey `ALTM7apbXwwbgy9iDRIfz7`, trang Design `358:588`).
  Nếu máy này có kết nối Figma MCP thì dùng để đối chiếu; **không bao giờ sửa các frame 1920 trong Figma**.
- Stack: Vite 6, JavaScript thuần (ES modules), GSAP 3.13 + ScrollTrigger/Draggable/Inertia, Lenis, three.js 0.172.
- Người dùng nói tiếng Việt: trả lời bằng tiếng Việt.

## Lệnh

```bash
npm install
npm run dev     # port 5173
npm run build   # luôn chạy sau khi sửa để chắc build qua
```

Trong Claude desktop app có sẵn cấu hình preview `kaleido-dev` (`.claude/launch.json`): dùng preview_start, không chạy dev server bằng Bash.

## Thang đo và breakpoint

- `1rem = 10px thiết kế`. Cỡ chữ gốc = `innerWidth / (w >= 1024 ? 144 : w >= 600 ? 76.8 : 36)`, nên mọi thứ co giãn theo bề ngang.
- 3 breakpoint: desktop ≥ 1024, tablet 600–1023.98, mobile < 600. Mỗi section có 3 khối CSS tương ứng trong `src/styles/sections/<tên>.css`.
- Phần tử trong `.stage` được đặt tuyệt đối theo rem (lớp `.n` + lớp `kNN`). Một số phần tử có bản riêng cho từng breakpoint (bản khác bị ẩn) — khi đếm/kiểm tra, lọc theo `offsetWidth > 0`.

## Thứ tự khởi tạo (src/main.js) — quan trọng

ScrollTrigger tính vị trí theo thứ tự tạo, nên section có pin phải được tạo trước các trigger nằm dưới nó:
`initIntro → initNav → back-to-top → initWywdIntro → initWhatYouWillDo → initGetCards → initSectionTones → initFooterReveal → initDashLine → initWywdMotion → initFaq → (sticky-notes, tải động) → initBoil → initPinSway → initGrid → initScrollbar → initCursor`.
Thêm trigger mới thì đặt đúng chỗ theo vị trí section trên trang.

## Các module (src/js)

| File | Việc |
|---|---|
| `intro.js` | Hiệu ứng mở đầu ở hero: chữ trồi lên từng dòng; các hộp highlight k6/k10/k16 trồi cùng chữ; nút mở từ dưới lên (clip-path) với chữ trồi trong nút; link gạch chân tạm để từng chữ tự gạch (không hở chấm) |
| `nav.js` | Menu: link nội trang cuộn qua Lenis; menu mobile mở bằng clip-path, chữ link trồi lên như hero. Ẩn menu do `wywd-intro.js` (`is-away`) và `footer-reveal.js` (`is-hidden`) điều khiển |
| `wywd-intro.js` | Đoạn video: mở khung + phóng to là **một tiến trình liên tục** (`seq.u`), giữ toàn màn hình một đoạn ngắn; menu ẩn (`is-away`) khi video full hoặc đang phát |
| `what-you-will-do.js` | Dải 4 thẻ: desktop kéo ngang (Draggable), tablet cuộn dọc đẩy ngang (pin), mobile xếp chồng |
| `wywd-motion.js` | Thẻ treo trên dây: lắc 3D, dây vẽ live (vật lý), dây được uốn để đi qua tâm các chấm tròn |
| `get-cards.js` | Thẻ gập góc ở "What you will get" (biến `--fold`, có shadow theo độ gập) |
| `section-tones.js` | (1) Chuyển scores → beta bằng logo lục giác: một cảnh pin, logo xoay liên tục, chấm giữa là cửa sổ mở ra section beta. (2) wontdark → pricing: nền, lưới (`--gc`), chữ, nút, đường nét đứt và tiêu đề "Pricing" đổi màu theo cuộn (`top bottom` → `top 60%`) |
| `footer-reveal.js` | Footer nằm sau main, trượt lên kiểu parallax; menu ẩn từ lúc footer lộ ra đến đáy trang |
| `sticky-notes.js` | Note giấy 3D (WebGL, model `public/assets/think/sticky-note.glb`), quăn góc theo chuột; note beta vẽ mặt chữ bằng canvas. Được `import()` động để three.js không nằm trong gói chính |
| `boil.js` | Stop motion khi rê chuột: chữ viết tay (Caveat), nét vẽ, link, menu. Gạch chân khi boil được vẽ lại thành một nét SVG liền (không gãy theo từng chữ) |
| `pin-sway.js` | Ghim lắc nhẹ |
| `dash-line.js` | Đường nét đứt nối các note |
| `faq.js` | Accordion FAQ (câu đầu đóng sẵn) |
| `grid.js` | Vẽ lưới nền bằng các `<i>` khớp pixel thiết bị; section có `--gc` thì lưới đọc màu live từ biến đó |
| `scrollbar.js`, `cursor.js` | Thanh cuộn và con trỏ tuỳ biến |

## Model note 3D

Nguồn ở `tools/note/` (`sticky-note.blend` + `build_note.py`). Dựng lại bằng Blender (chạy nền):
`blender --background --factory-startup --python tools/note/build_note.py -- tools/note/out`
rồi chép `tools/note/out/sticky-note.glb` vào `public/assets/think/sticky-note.glb`. `tools/note/out/` không đưa lên git.

## Chỗ dễ sai (đã từng gặp)

- **Lưới nền**: không đóng băng màu lúc vẽ. Section có màu lưới động phải khai báo `--gc` (xem base.css).
- **Trigger kết thúc ở `end: 'max'`**: tại đáy trang ScrollTrigger coi là đã rời vùng → dùng `onEnter/onLeaveBack` thay vì `onToggle`.
- **Đối tượng bị transform** (footer parallax): đừng dùng chính nó làm trigger; dùng phần tử đứng yên (ví dụ `main`).
- **Mesh soi gương** (scale x âm) trong three.js: three.js tự đảo winding, shader không cần lật thêm.
- **Tìm asset thừa**: đừng chỉ grep tên file — `cursor.js` ghép tên lúc chạy (`${name}@2x.png`, `@3x`), xoá nhầm là mất con trỏ.
- **Ảnh**: ảnh dưới hero có `loading="lazy"`, trừ dải thẻ kéo ngang (ảnh nằm ngoài màn hình bên phải, phải tải sẵn).
- `body` và `html` dùng `overflow-x: clip` (không phải `hidden`) để không tạo scroll container, tránh hỏng pin.
- Tôn trọng `prefers-reduced-motion`: các module đều tự tắt hiệu ứng khi người dùng bật giảm chuyển động.

## Cách kiểm tra sau khi sửa

1. `npm run build` phải qua.
2. Mở preview, xem console không có lỗi.
3. Kiểm tra ít nhất các khổ: 1920×1080, 1440×900, 1280×800, 1024×768, 820×1180, 375×812, 320×568. Sau khi test xong, trả viewport về preset desktop.
4. Khi test cuộn bằng script: Lenis đang chạy thì `<html>` có lớp `lenis-scrolling` — chờ lớp này mất rồi mới đo. (`window.lenis` không phải instance.)
   Trong chế độ dev có các biến debug: `window.__logoWipe` (trigger cảnh logo), `window.__stickyNotes`.
5. Những thứ đã kiểm tra lần cuối (12/2026): không lỗi console, không cuộn ngang, link Pricing/Questions ở footer và menu tới đúng section, menu ẩn ở footer, section beta mở xong đúng vị trí — ở tất cả các khổ trên.

## Việc còn để ngỏ (nội dung, không phải lỗi)

- Một số link còn là chỗ trống: `#todo-chat` ("chat with us"), `#blog`, `#try`, các mục footer Privacy/Terms/Refunds/email/500 questions/Idea Lens chưa có đích.
- FAQ còn placeholder `[provider name]`, `[email address]`.
- Video demo `public/assets/wywd/kaleido-v6.mp4` (~25 MB, 1080p, 1.7 Mbps, `preload="metadata"`) — nên đưa lên CDN/stream khi chạy thật.
