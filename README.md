# Kaleido — landing page

Landing page responsive cho Kaleido (IELTS Writing Task 2), dựng từ file Figma "KALEIDO – Web Design".
Vite 6 + JavaScript thuần, GSAP 3 (ScrollTrigger, Draggable, Inertia), Lenis (cuộn mượt) và three.js (note giấy 3D).

## Chạy thử

Cần Node.js 18 trở lên (đã dùng Node 22).

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # xuất bản tĩnh vào dist/
npm run preview    # xem thử bản build
```

`dist/` là site tĩnh hoàn chỉnh: đưa cả thư mục lên bất kỳ host tĩnh nào (Netlify, Vercel, Cloudflare Pages, S3…).

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `index.html` | Khung trang; ghép các section bằng `<!-- @include sections/xxx.html -->` (plugin trong `vite.config.js`) |
| `src/sections/*.html` | Mỗi section một file (hero, think, wywd, get, wontlight, scores, beta, wontdark, pricing, faq, founder, footer, nav) |
| `src/styles/base.css` | Thang đo, breakpoint, các lớp dùng chung, hiệu ứng |
| `src/styles/sections/*.css` | Vị trí/kiểu từng phần tử theo 3 breakpoint |
| `src/main.js` | Khởi tạo Lenis và gọi các module theo thứ tự |
| `src/js/*.js` | Mỗi hiệu ứng một module (xem `CLAUDE.md`) |
| `public/assets/` | Ảnh, SVG, video, font, model 3D |
| `viewer.html` | Trang xem thử nhiều khổ thiết bị cùng lúc |
| `tools/note/` | Nguồn model note giấy 3D: `sticky-note.blend` và script Blender `build_note.py` dựng lại nó |

## Hướng dẫn cho Claude

Mở thư mục này bằng Claude Code: file `CLAUDE.md` được nạp tự động và chứa các quy ước, chỗ dễ sai,
cách kiểm tra. Ai sửa tay cũng nên đọc qua.
