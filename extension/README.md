# ERP H161 – Extension trình duyệt

Extension chứa **toàn bộ ứng dụng ERP, giống hệt bản web**. Bấm vào icon extension để mở ERP trong một tab (nếu tab ERP đã mở thì chuyển sang tab đó).

## Build

| Dạng | Lệnh | Thư mục kết quả |
|------|------|-----------------|
| Website | `npm run build` | `dist/` |
| Extension | `npm run build:extension` | `dist-extension/` |
| Cả hai | `npm run build:all` | `dist/` + `dist-extension/` |

- Trong extension, ERP gọi API của bản web đã deploy (mặc định `https://h161.lamq616.workers.dev`). Muốn đổi thì đặt biến `VITE_API_BASE` (ví dụ trong `.env.extension`) rồi build lại.
- **Máy chủ online bị lỗi / hết hạn mức?** Dùng `npm run build:extension:local`: extension sẽ gọi API trên máy tại `http://localhost:5173`, nên cần để `npm run dev` chạy song song. Khi máy chủ online ổn lại thì build lại bằng `npm run build:extension`.
- `manifest.json` được sinh tự động khi build (xem `vite.config.ts`); thư mục này chỉ chứa `background.js`.

## Cài vào Chrome / Edge / Cốc Cốc

1. Chạy `npm run build:extension`.
2. Mở `chrome://extensions` (Edge: `edge://extensions`), bật **Developer mode**.
3. Bấm **Load unpacked** và chọn thư mục `dist-extension`.
4. Ghim extension lên thanh công cụ. Khi build lại, bấm **Reload** trên thẻ extension.
