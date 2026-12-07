# AOC Dashboard

**Bản chạy thử (GitHub Pages):** https://quanminhnguyen199.github.io/DBAC/

Prototype Dashboard quản lý trợ lý, dựng theo `DASHBOARD-DESIGN.md` 2.6 (phạm vi P1 + P2). React 18 + Mantine 8.3 (thư viện component chính) + Tailwind CSS v4 + Vite. Dữ liệu minh họa, chưa kết nối API; bước nào cần backend có nút “Mô phỏng” riêng, không tự báo thành công.

Bố cục theo hướng nhìn của mẫu Grovia (video `víd/grovia.mp4` người dùng gửi ngày 04/12/2026): không sidebar, điều hướng dạng viên trên thanh trên, lưới bento với thẻ bo lớn. Theo lần review màu mới nhất: phương án A 60% trắng, 30% xanh trời rất nhạt, 10% cobalt cho hành động; bỏ gradient và thẻ tối lớn. Chỉ lấy hướng nhìn; không dùng mã nguồn hay tài nguyên của mẫu.

```powershell
npm install       # lần đầu
npm run dev       # http://localhost:5173
npm run build     # xuất ra dist/
npm run preview   # xem bản build
```

## Mô hình tenant (theo `doc/thiet-ke-ha-tang-multi-tenant-cho-aoc.md`)

- Mỗi bản triển khai aoc-ui phục vụ **một tenant** (cấu hình `AOC_TENANT`); không có bộ lọc tenant. Hồ sơ tenant nằm ở một chỗ: `src/tenant.js` (tenant, namespace `aoc-<tenant>`, nhánh Agent `dev_<tenant>`, Temporal, Matrix `server_name`, domain). Prototype dùng tenant `ai` (tài liệu đề xuất thí điểm tenant này); dữ liệu mẫu đổi đuôi tài khoản về `.ai`.
- Thanh trên hiện tenant cạnh logo; Cài đặt có khối Tenant; Trạng thái hệ thống có thêm Synapse, Temporal, Keycloak của tenant; Thông tin kỹ thuật của bot có namespace.
- Lưu Agent qua **merge request** vào nhánh `dev_<tenant>` (Agent là thư mục `agents/<mã>/` trong kho `geoagent`); build chạy sau khi MR được merge, Upgrade vẫn là bước riêng.
- Đã bỏ cơ chế “Báo DevOps” (panel chuẩn bị nội dung gửi DevOps).
- Mục còn chờ chốt theo tài liệu: tên nhánh (câu 1), Temporal (câu 4), `server_name` Matrix, danh sách tenant và domain (câu 7), HKD thuộc tenant nào.

## Điều hướng

Thanh trên: **Giám sát · Agent · Trợ lý · Cấu hình & Upgrade**, và mục **Thêm** chứa Playground, MCP, Khóa riêng, HKD (người dùng chọn ngày 04/12/2026). Bốn tab giám sát (Tổng quan, Agent, Bộ nhớ dài hạn, Hoạt động) là tab trong trang Giám sát.

| Màn | Route | Nội dung |
|---|---|---|
| D01–D04 Giám sát | `#/overview`, `#/agents` (tab Danh sách trợ lý: tên trợ lý và tài khoản liên kết), `#/memory`, `#/activity` | Không có tiêu đề lớn (trùng mục điều hướng); thời điểm dữ liệu và nút làm mới nằm cùng hàng tab; thao tác mới trong Hoạt động được tô sáng ngắn khi bấm “Có N thao tác mới” |
| A01 Danh sách Agent | `#/agent` | Chip trạng thái, bảng Agent, phân bố trợ lý theo phiên bản |
| A02 Tạo Agent | `#/agent/new` | Trống hoặc nhân bản; kiểm mã `a-z0-9-`, trùng mã; lỗi đầu tiên nhận focus |
| A03 Chi tiết Agent | `#/agent/<mã>` | Thông báo base image, chip phiên bản, tab Tổng quan / Cấu hình / Build / Trợ lý |
| A04 Sửa Agent | `#/agent/<mã>/edit` | Persona (có xem trước), MCP & model, `openclaw.json` đồng bộ hai chiều, skills, danh sách thay đổi; Kiểm tra → Xem lại → Gửi merge request vào nhánh `dev_<tenant>`; mô phỏng xung đột 409; hỏi trước khi rời trang khi còn thay đổi |
| A05 Build | `#/agent/<mã>/builds` | MR chờ duyệt → đã merge, chờ build → đang build → chờ image → sẵn sàng (mô phỏng: duyệt/đóng MR, từng bước pipeline, lỗi), lịch sử |
| T01 Trợ lý | `#/assistants`, `#/assistant/<key>` | Danh sách chọn nhiều để Upgrade; chi tiết với tab Tổng quan / Trí nhớ / Khóa riêng / Hoạt động |
| R01 Trí nhớ | `#/assistant/<key>/memory` | Xem, sửa, lịch sử, xóa có xác nhận, khôi phục; xung đột 409 giữ nội dung đang sửa; file quá 1 MB không mở |
| T02 Onboard | `#/onboard` | Tìm cán bộ, kiểm đã có/đang chờ, chọn Agent/phiên bản, xem lại, gửi |
| T03 Upgrade | `#/upgrade?agent=&version=`, `#/upgrade?mode=<lô>` | 3 bước: đích → chọn trợ lý (bấm cả dòng để chọn; lọc không đổi tập đã chọn) → xem lại có xác nhận. Khi đã chọn, thanh dính đáy màn hình hiện số trợ lý, đích và nút “Xem lại và Upgrade” (chưa có đích thì “Chọn phiên bản đích”). Theo dõi lô với kết quả từng trợ lý |
| P01 Playground | `#/playground` | Sandbox theo phiên bản, đổi phiên bản có xác nhận, cảnh báo MCP thật, chat minh họa, sang Upgrade |
| M01 MCP | `#/mcp` | Chỉ xem: kết quả probe, tool thay đổi, phạm vi ảnh hưởng theo phiên bản đang chạy |
| K01 Khóa riêng | `#/keys` | Ma trận có/thiếu/không kiểm được, không hiện giá trị; xuất CSV cho quản trị viên |
| H01 HKD | `#/hkd`, `#/hkd?mode=slots` | Pod và sổ chỗ; Upgrade pod có xác nhận số hộ online; gỡ hộ chỉ cho quản trị viên |

Panel chi tiết dùng `&panel=<loại>:<id>`. Đổi trang và mở panel thêm mục lịch sử; bộ lọc thay mục hiện tại. Mục “Cài đặt” trong menu ảnh đại diện (góc trên phải) mở panel chế độ demo (trạng thái dữ liệu, vai trò) và trạng thái nguồn.

## Website Design System riêng

**Địa chỉ:** https://quanminhnguyen199.github.io/DBAC/design-system/index.html

Design System là website tài liệu độc lập, có HTML entry và thanh điều hướng riêng, không nằm trong menu hay router của dashboard. Liên kết “Về ứng dụng” trở lại dashboard. Cách tổ chức tương tự website tham chiếu GeoAgent Icons (`MobileS1/geoagent-icons/index.html`).

Bốn nhóm nội dung: Màu & thương hiệu, Typography & kích thước, Component, Trạng thái. Trang dùng chung CSS/token, theme Mantine và component với ứng dụng, đọc giá trị đang áp dụng trực tiếp từ CSS. Các tương tác mẫu chạy tại chỗ. Chế độ sáng/tối được lưu riêng bằng `aoc-design-system-theme`, không thay đổi lựa chọn của dashboard. SVG được đóng gói qua Vite để tải được ở đường dẫn con.

Vite build hai entry: `index.html` cho dashboard và `design-system/index.html` cho tài liệu. Cả hai được deploy bằng workflow GitHub Pages hiện có; tài liệu không cần tải AppProvider, fixture hay khung vận hành của dashboard.

Kiểm bản build ngày 07/12/2026: bốn tab × hai theme × hai chiều rộng 1440/375px (16 lượt), không cuộn ngang toàn trang hay lỗi JavaScript/console. Token và tương phản hiển thị đủ sau minify; đã kiểm form lỗi/focus/đặt lại, trạng thái trống/lỗi/thử lại, SVG, reload HTML trực tiếp, liên kết về dashboard, theme lưu riêng và menu dashboard đã gỡ Design System. Báo cáo: `.qa/standalone-design-system-review.json`; chưa thử Firefox/Safari hay công nghệ hỗ trợ thật.

## Cấu trúc `src/`

| File | Vai trò |
|---|---|
| `data.js` | Fixture giám sát: 30 trợ lý, thao tác, lịch sử 24 giờ |
| `fixtures.js` | Fixture Agent/phiên bản, MCP, khóa, HKD, trí nhớ, danh bạ cán bộ |
| `store.jsx` | State qua Context, dữ liệu theo chế độ demo, route/lịch sử, panel, hành động mô phỏng, quyền theo vai trò |
| `lib.js` | Nhãn trạng thái, vai trò, mức bộ nhớ, định dạng, tìm tiếng Việt |
| `theme.js` | Theme Mantine: font, cỡ chữ, bo góc, màu trỏ về token CSS (`--color-*`) để vùng tối `.theme-dark` tự đổi màu |
| `index.css` | Token màu (phương án A: Trắng · Xanh trời nhạt · Cobalt), thứ tự layer Tailwind/Mantine, thẻ bấm được, bento, bảng hai tầng |
| `components/` | `ui.jsx` (wrapper dùng chung trên Mantine), `Shell.jsx` (thanh trên, Thêm, tìm kiếm, tiêu đề trang), `DataTable.jsx`, `Panel.jsx` (Mantine Drawer) |
| `design-system/` | Entry React và nội dung website tài liệu độc lập |
| `screens/` | `Overview`, `Agents`, `Activity`, `AgentWs`, `AssistantWs`, `Upgrade`, `Playground`, `Mcp`, `Keys`, `Hkd` |

## Quy ước

- Bảng màu hiện hành: phương án A tươi sáng (07/12/2026), logo được chỉnh xanh sáng tương ứng, giữ tỷ lệ 60/30/10. Trắng cho vùng làm việc, nền xanh trời rất nhạt cho canvas, cobalt cho hành động. Hồng tím trong gradient logo chỉ thuộc về logo, không dùng cho trạng thái hay nút.

  | Vai trò | Màu | Ghi chú |
  |---|---|---|
  | 30% nền phụ | `#F3F7FF` | Xanh trời rất nhạt, phẳng, không gradient |
  | 60% bề mặt | `#FFFFFF` | Bảng, card, form, dropdown và điều hướng |
  | Chữ | `#1F2937`, phụ `#526071` | Chữ phụ 5.98:1 trên nền phụ |
  | 10% hành động | `#1D4ED8`, hover `#1E40AF` | Cobalt đồng bộ với logo đã chỉnh; hover đậm hơn; chữ/icon trắng 6.70:1 |
  | Chọn / hover | `#E3EBFD` / `#F0F2F5` | Chọn chữ cobalt; hover xám trung tính, giữ nguyên chữ |
  | Thanh đo / cột biểu đồ | `#3568E0` | Cobalt sáng hơn nút một bậc, không dùng xám; rãnh `#DFE7FA` (4.03:1); cột hiện tại dùng màu hành động |
  | Logo | `brand/aoc-mark.svg`, `brand/aoc-logo.svg` | Gradient `#2563EB` → `#1D4ED8` (8%) → `#C40D62`, chữ `#1D4ED8`; favicon `public/favicon.svg` |

  Viền ô nhập/checkbox `#7B8798` đạt 3.65:1 trên trắng, không dùng viền card mờ thay cho ranh giới control. Cần xử lý dùng card trắng, cao theo nội dung. Lỗi đỏ, cảnh báo hổ phách; thao tác đang chạy trung tính kèm đồng hồ. Hover của nút lấy từ resolver Mantine, không có class ép nền `!important`; dòng bảng có hover/focus đồng bộ và màu riêng khi đã chọn.
- Chế độ màu: Cài đặt → Giao diện có Sáng / Tối / Theo hệ thống, lưu trong `localStorage` (`aoc-theme`) và đặt `<html data-theme>` trước khi vẽ để không nháy. Token tối nằm ở `:root[data-theme="dark"]` trong `index.css`: nút chính xanh sáng + chữ tối (9:1), chữ phụ 7.5:1 trên bề mặt. Ô nhập, dropdown, checkbox, nút disabled của Mantine lấy nền từ token thay vì trắng cứng.
- Typography: Lexend (`@fontsource-variable/lexend`), có đủ dấu tiếng Việt, độ rộng chữ thoáng để dễ đọc. Thân 15px, line-height 1.6; chữ phụ tối thiểu 14px; không dùng weight 300. Mã, phiên bản, đường dẫn dùng monospace.
- Component: Mantine 8.3.18, bản mới nhất còn hỗ trợ React 18 (Mantine 9 cần React 19, không tự nâng). Màn hình gọi wrapper trong `ui.jsx` (Button, IconButton, Chip, Select, Tabs, Meter…). Ô chọn dùng Mantine `Select` (danh sách tự vẽ, bo góc theo theme), không dùng menu gốc của hệ điều hành, không gọi Mantine rải rác. CSS Mantine nằm trong layer `mantine`, giữa preflight và utility của Tailwind.
- Trạng thái và hành động: icon thay chữ khi nghĩa rõ, kể cả Repair (cờ lê, nền cobalt) và Tiến trình (đồng hồ); luôn có tên truy cập và tooltip. Trạng thái bất thường có màu + icon + chữ. Không badge, không số đếm cạnh tên tab, bộ lọc hay mục cấu hình.
- Thẻ và dòng bấm được cả vùng: đích chính mang class `card-link`, `::after` phủ cả thẻ/dòng (guide card, stretched link); nút khác trong thẻ vẫn bấm riêng.
- Thanh tiến độ (`Meter`, Mantine Progress): số liệu đặt ngoài thanh; phần đầy dùng cobalt sáng `#3568E0` (hoặc màu cảnh báo/lỗi), rãnh nhạt cùng sắc, pha bằng `color-mix(in oklab, var(--color-meter) 16%, var(--color-surface))`.
- Chuyển động: một chế độ thống nhất theo `CLAUDE.md` (không nhánh reduced motion), chỉ animate transform/opacity. Chỉ báo đang chọn trượt ngang 260ms ở ba chỗ: nhóm bộ lọc (Mantine SegmentedControl, `Segments`), gạch chân tab (`SlideLine`: translate + scaleX, chạy hoàn toàn trên compositor) và nền viên của điều hướng trên cùng (Mantine FloatingIndicator). Chỉ báo đổi ngay khi bấm; phần nội dung vẽ lại trong `startTransition` để không chặn khung hình. Nội dung trang, tab và panel mới hiện lên 180ms (opacity + dịch 4px), không trượt ngang. Hàng cuộn ngang tự cuộn để mục đang chọn luôn trong vùng nhìn. `scrollbar-gutter: stable` giữ thanh trên không xê dịch. Panel là Drawer trượt từ phải.
- Tên trợ lý thống nhất trên mọi màn theo cấu trúc `openclaw-<username>` (username là tài khoản cán bộ viết theo quy tắc tên Kubernetes, vd. `ndlong.ai` → `openclaw-ndlong-ai`; pod HKD dùng chung: `openclaw-hkd-pod-01`), không hiện tên người; dòng phụ là tài khoản. Tên pod đầy đủ (`openclaw-agent-ndlong-ai-0`) chỉ ở Thông tin kỹ thuật. API trả trường `assistant` thì dùng tên đó. Riêng màn Onboard vẫn hiện tên cán bộ vì đó là bước chọn người được cấp trợ lý.
- Tiêu đề trang: trang danh sách trùng tên mục điều hướng (Giám sát, Agent, Trợ lý, Cấu hình & Upgrade, Playground, MCP, Khóa riêng, HKD) không lặp tiêu đề lớn, chỉ giữ h1 cho trình đọc màn hình; nút hành động chính nằm cùng hàng bộ lọc. Trang chi tiết và trang tạo/sửa giữ tiêu đề 28–32px.
- Bo góc: thẻ và panel 24px, dòng bên trong 14px, nút/ô nhập/chip dạng viên.
- Breakpoint: `md` 768, `lg` 1200. Bảng dưới 640px (container query) chuyển thành dòng hai tầng.
- Tailwind chỉ quét `src/`.

## Kiểm chứng đã chạy (04/12/2026, sau khi chuyển sang Mantine)

Chrome headless trên bản build:

- 22 route ở 1440, 768, 720 (tương đương zoom 200% trên 1440) và 375px: không lỗi console, không cuộn ngang toàn trang.
- 36 kiểm tra luồng đạt: các luồng cũ (tab giám sát bằng chuột/phím, Back, mục Thêm và Esc, tạo Agent → build, hỏi trước khi rời editor, Upgrade lô, xung đột 409 trí nhớ, CSV khóa, Upgrade pod, vai trò Chỉ xem) cộng thêm: Repair là nút icon có tên, bấm vào thân thẻ Tỷ lệ hoạt động mở danh sách, bấm vào giữa dòng bảng mở panel, thanh trên không đổi kích thước giữa trang dài và ngắn, bộ lọc đứng yên khi đổi tab, không còn số đếm trong tab/bộ lọc.
- Đo vị trí chỉ báo sau 30, 60, 120 và 320ms khi đổi bộ lọc, tab và mục điều hướng: chỉ báo đi qua các vị trí trung gian tới đích. Ở 375px, mục đang chọn của mọi hàng cuộn ngang nằm trong vùng nhìn.

Chưa thử: Firefox, Safari, thiết bị cảm ứng thật, trình đọc màn hình thật, người dùng thật.

## Kiểm chứng lần chỉnh màu và hover

Chrome headless trên dev server, 04/12/2026:

- 17 route ở 1440, 768, 720 và 375px, tổng 68 lượt: không lỗi JavaScript, không cuộn ngang toàn trang.
- 11 kiểm tra tương tác đạt: hover nút Cài đặt, nút chính và Repair; hover dòng giữ màu lỗi; selected + hover; tìm kiếm và focus bàn phím; hover option Select; dấu đếm lỗi; đóng Repair bằng Escape; trạng thái lỗi/rỗng/loading; disabled không nhận hover như nút đang khả dụng.
- Nhãn trạng thái Agent trên mobile xuống dòng, không bị cắt trong vùng trạng thái; chữ/icon ở các mẫu hover đã đo có tương phản tối thiểu 4.5:1. Đây là kiểm tra có phạm vi, không phải chứng nhận accessibility toàn ứng dụng.
- Sửa thêm lỗi đóng hộp xác nhận Repair làm đọc `drawer.length` khi drawer đã đóng trong lúc transition.
- `npm run build` thành công. Vite vẫn có cảnh báo chunk JS lớn hơn 500 KB; chưa chia bundle trong nhiệm vụ chỉnh màu.
- Ảnh và kết quả: `.qa/color-review/`, script `.qa/color-check.cjs`. Chạy script với URL dev server, ví dụ `node .qa/color-check.cjs http://127.0.0.1:4174`.

Chưa kiểm lại Firefox, Safari, thiết bị cảm ứng thật hoặc trình đọc màn hình thật trong lần chỉnh này. Dữ liệu và tác vụ vẫn là prototype minh họa.
# DBAC

## Kiểm chứng phương án A 60/30/10 trước khi chuẩn hóa theo logo

Bản 2.4 trước đây, kiểm trên Chrome headless ngày 04/12/2026; các tỷ lệ màu bên dưới là kết quả của palette cũ:

- 68 lượt qua 17 route ở 1440, 768, 720 và 375px: không lỗi JavaScript, không cuộn ngang toàn trang.
- 14 kiểm tra đạt, gồm các kiểm hover/focus trước đó, màu phương án A, viền ô nhập/checkbox và dấu hiệu chọn khi mô phỏng Windows High Contrast.
- Đo trên màu hiện hành: chữ phụ trên pastel 5.98:1; chữ trắng trên nút chính 6.70:1, khi hover 8.72:1; chữ chọn 5.87:1; viền control trên trắng 3.65:1; focus trên pastel 6.24:1.
- `npm run build` thành công. Báo cáo và ảnh hiện hành ở `.qa/color-review/`; đây là kiểm chứng có phạm vi, không xác nhận toàn ứng dụng đạt WCAG hoặc tỷ lệ pixel đúng 60/30/10.

Chưa kiểm lại Firefox/Safari hoặc thiết bị hỗ trợ thật. BA vẫn giữ mức tổng quan nghiệp vụ và dẫn tới thiết kế cho quyết định giao diện.

## Kiểm chứng bản 2.5 trước khi khôi phục cobalt (07/12/2026)

- Đặc tả tại thời điểm kiểm: `DASHBOARD-DESIGN.md` 2.5, phần 14. Màu hành động/focus `#1D3E96` lấy từ stop 8% của biểu tượng; hover `#0F228C` trùng màu chữ AOC. Các màu hỗ trợ được ghi riêng.
- Chrome headless trên màn Danh sách trợ lý ở 1440px và 375px: màu nút thực tế và hover khớp mã trên, focus có outline xanh, không cuộn ngang toàn trang và không có lỗi JavaScript. Ảnh: `.qa/brand-logo-1440.png`, `.qa/brand-logo-375.png`.
- Tính lại tương phản sRGB: chữ trắng trên nút 9.63:1; trên hover 12.90:1; chữ chọn 7.95:1; focus trên canvas 8.91:1. Bảng đầy đủ ở phần 14 của đặc tả.
- `npm run build` thành công, còn cảnh báo kích thước chunk JS trên 500 KB. Detector Impeccable trên các component Logo, ui và Shell không báo phát hiện.

Phạm vi kiểm lần này là màu thương hiệu trên màn đại diện; chưa chạy lại toàn bộ luồng, Firefox/Safari, thiết bị hỗ trợ hoặc thử nghiệm người dùng. Logo SVG hiện có được dựng lại từ ảnh; chưa đối chiếu với brand guideline hay vector gốc.

## Kiểm chứng khôi phục cobalt và làm sáng logo (07/12/2026)

- Đặc tả hiện hành: `DASHBOARD-DESIGN.md` 2.6. Khôi phục nền `#F3F7FF`, hành động/focus `#1D4ED8`, hover `#1E40AF` và dữ liệu slate `#526277`.
- Logo component, hai SVG trong `brand/` và favicon cùng dùng gradient `#2563EB` → `#1D4ED8` (8%) → `#C40D62`; chữ AOC dùng `#1D4ED8`. Hình dáng và phần hồng tím được giữ.
- Chrome headless: Tổng quan và Danh sách trợ lý ở 1440px/375px (4 lượt) không lỗi JavaScript, không cuộn ngang toàn trang. Màu nền, chữ logo và các stop gradient khớp đặc tả; nút chính có đúng màu mặc định/hover và outline focus. Kết quả: `.qa/cobalt-review.json`; ảnh: `.qa/cobalt-<route>-<width>.png`.
- Tương phản tính toán: chữ trắng trên nút 6.70:1, trên hover 8.72:1; chữ chọn 5.61:1; focus trên canvas 6.24:1. `npm run build` thành công, còn cảnh báo chunk JS trên 500 KB; detector trên Logo, ui và Shell không báo phát hiện.

Chưa kiểm lại toàn bộ luồng, Firefox/Safari, công nghệ hỗ trợ hoặc thử nghiệm với người dùng/cấp trên. Bản logo chỉnh màu này cần được đánh giá về cảm nhận tươi sáng trong lần review tiếp theo; mã màu triển khai đã thống nhất.
