# Task Working Tazmo Việt Nam — Cấu trúc source code

App đã được tách từ 1 file HTML duy nhất thành nhiều file nhỏ theo chức năng để
dễ quản lý và chỉnh sửa. Đây **không phải ES module** — tất cả file JS dùng
chung 1 global scope (giống hệt code gốc), nên khi mở `index.html` bằng cách
double-click (file://) vẫn chạy bình thường, không cần server.

## Cấu trúc thư mục

```
├── index.html              ← file khởi động, chỉ chứa khung HTML + load CSS/JS
├── css/
│   ├── style.css           ← CSS dùng chung
│   ├── home.css            ← CSS trang chủ
│   ├── machine-list.css    ← CSS trang danh sách máy (dạng List và Detail)
│   ├── mechanical.css      ← CSS riêng của trang Thiết kế cơ khí
│   ├── report.css          ← CSS nút xuất report và hộp thoại chọn máy
│   └── transitions.css     ← CSS hiệu ứng chuyển trang, chuyển tab
└── js/
    ├── 01-config.js            Cấu hình Firebase + bộ icon SVG
    ├── 02-data.js               Hằng số + dữ liệu mẫu (seed data)
    ├── 03-state.js              Biến trạng thái toàn cục (state) của app
    ├── 04-utils.js              Hàm tiện ích dùng chung (ngày tháng, escape HTML...)
    ├── 05-storage.js            Đồng bộ Firebase Firestore / chế độ xem thử
    ├── 06-auth.js               Đăng nhập / đăng xuất
    ├── 07-navigation.js         Điều hướng Trang chủ ↔ Bộ phận
    ├── 08-actions-department.js Thao tác thêm bộ phận
    ├── 09-actions-employee.js   Thao tác nhân viên
    ├── 10-actions-leave.js      Thao tác đơn nghỉ phép
    ├── 11-calendar.js           Lịch đi làm
    ├── 12-actions-task.js       Thao tác công việc (CRUD) + modal chi tiết
    ├── 13-actions-machine.js    Thao tác máy
    ├── 14-data-tools.js         Khôi phục dữ liệu mẫu & Xuất Excel
    ├── 14-report.js            Report tiến độ: gom dữ liệu, nút xuất, hộp thoại chọn máy
    ├── 14-report-excel.js      Dựng file Excel của report (sheet, công thức, biểu đồ)
    ├── 15-donut.js              Hàm dựng biểu đồ donut (SVG)
    ├── 15-gears.js             Bánh răng quay ở tiêu đề trang Thiết kế cơ khí
    ├── 16-dashboard.js          Khối Dashboard dùng chung (Tổng quan + Bộ phận)
    ├── 17-page-overview.js      TRANG CHỦ (chọn bộ phận)
    ├── 18-page-department.js    Trang BỘ PHẬN (Dashboard/Nhân viên/Task/Máy)
    ├── 19-modal-task.js         Modal xem/sửa 1 công việc
    ├── 20-page-login.js         Trang ĐĂNG NHẬP
    ├── 20-transitions.js        Hiệu ứng chuyển trang, chuyển tab
    └── 21-app.js                Điểm khởi động app — PHẢI nạp SAU CÙNG
```

## Nguyên tắc khi sửa code

- **Thứ tự nạp file trong `index.html` rất quan trọng** — không đảo thứ tự,
  vì file sau dùng biến/hàm khai báo ở file trước (state, data, utils phải
  nạp trước; `21-app.js` gọi `initStorage()` nên luôn nạp cuối cùng).
- **Sửa dữ liệu mẫu / cấu hình Firebase**: `js/01-config.js` (Firebase),
  `js/02-data.js` (dữ liệu mẫu departments/employees/tasks...).
- **Sửa giao diện / màu sắc / kích thước**: `css/style.css`. Đầu file có ghi
  chú giải thích cách đổi font chữ toàn app hoặc từng chỗ cụ thể (tìm các
  comment `/* FONT: ... */` cạnh mỗi chỗ set `font-family` riêng).
- **Sửa 1 trang cụ thể**: vào đúng file `js/1x-page-....js` tương ứng
  (trang Tổng quan, trang Bộ phận, trang Đăng nhập...).
- **Sửa 1 hành động cụ thể** (thêm/xoá/sửa task, nhân viên, máy, đơn nghỉ...):
  vào đúng file `js/0x-actions-....js` hoặc `js/1x-actions-....js` tương ứng.

## Chạy thử

Chỉ cần mở `index.html` bằng trình duyệt (double-click hoặc kéo thả vào
trình duyệt) — không cần cài đặt gì thêm. Khi chưa cấu hình Firebase
(`js/01-config.js`), app tự chạy "chế độ xem thử" với dữ liệu mẫu.
# Lịch sử thay đổi

Mỗi lần lưu có thay đổi sẽ ghi một document `tcc/history-…` gồm `createdAt` và `entries`, trong cùng transaction với dữ liệu. Lịch sử cũ trong trường `changeHistory` của `tcc/data` được chuyển sang document `tcc/history-…` ở lần lưu đầu tiên.

Security Rules cần cho đọc và ghi mọi document trong collection `tcc`. Nếu Rules chỉ cho phép `tcc/data`, ứng dụng vẫn lưu được nhưng tiếp tục ghi lịch sử vào trường `changeHistory` như trước.

# Lưu dữ liệu

Khi lưu, ứng dụng chỉ áp dụng phần vừa sửa lên dữ liệu mới nhất trên server, nên hai người sửa hai chỗ khác nhau không ghi đè nhau. Nếu cùng sửa một trường của cùng một mục, lần lưu sau được giữ. Trường `revision` của `tcc/data` tăng sau mỗi lần lưu để bỏ qua dữ liệu đồng bộ tới trễ.

Nút **Xóa toàn bộ lịch sử** xóa các document `tcc/history-…` và đặt trường `changeHistory` về danh sách rỗng sau khi xác nhận. Các bản ghi trong collection con từ phiên bản cũ không tự chuyển sang trường mới.

# Mở folder và file trên máy

Các nút mở folder và chữ **Master List** dùng link `managertask-folder://` để mở File Explorer hoặc mở file, nên mỗi user Windows phải chạy `Grant-Folder-Access.bat` một lần (không cần quyền Administrator). File này chép `Open-MachineFolder.ps1` vào `%LOCALAPPDATA%\ManagerTask` và đăng ký link.

Trình duyệt không cho trang web tự chạy file hay kiểm tra link đã đăng ký chưa. Vì vậy lần đầu bấm một nút mở folder bất kỳ, trang hiện hộp thoại hướng dẫn tải và chạy file; khi người dùng xác nhận đã chạy xong, trình duyệt đó ghi nhớ cho mọi nút và lần sau mở thẳng folder. Nếu folder không mở, bấm lại nút trong vòng 15 giây để hiện lại hộp thoại.

`Grant-Folder-Access.bat` chứa sẵn nội dung `Open-MachineFolder.ps1` ở cuối file, và `templates/folder-setup.js` là bản sao của file `.bat` để tải được khi mở web bằng `file://`. Khi sửa `Open-MachineFolder.ps1` thì cập nhật cả hai file đó.

Với đường dẫn tới file, script chỉ mở thẳng các loại trong `$documentTypes` (Excel, CSV, PDF, Word). Loại file khác, kể cả `.exe` và `.bat`, chỉ được chọn sẵn trong File Explorer, không chạy. Máy đã chạy `Grant-Folder-Access.bat` bản cũ chỉ mở được folder, nên cần chạy lại bản mới một lần; trang tự hiện hướng dẫn khi bấm vào link mở file lần đầu.

Chữ **Master List** mở File Explorer ở `MASTER_LIST_FOLDER` (khai báo trong `js/18-machine-workspace.js`) với từ khóa là mã Facility, ví dụ `*FT-48447`. Link này dùng giao thức `search-ms:` có sẵn của Windows nên không cần `Grant-Folder-Access.bat`. Máy chưa có mã Facility thì mở folder chung. Máy có nhập đường dẫn riêng ở tab **Master List** (trường `masterListPath`, dùng chung cho hai bộ phận) thì mở đường dẫn đó.

# Hai bộ phận thiết kế

Trang chủ mở trang **Thiết kế điện** (`#thiet-ke-dien`) hoặc **Thiết kế cơ khí** (`#thiet-ke-co-khi`). Mỗi lần mở hoặc tải lại web đều bắt đầu từ Trang chủ.

Hai bộ phận dùng chung danh sách máy: thêm, sửa hoặc xóa máy ở một trang thì trang kia cũng thay đổi. Máy lưu với `departmentId` của Thiết kế điện. Công việc, nhân viên và đơn nghỉ lưu với `departmentId` của từng bộ phận nên tách riêng. Spec cũng tách riêng: `specs` của Thiết kế điện, `mechanicalSpecs` của Thiết kế cơ khí.

Trang **Danh sách đơn hàng** có hai tab: dự án đang thực hiện và dự án đã xong. Nút **Lưu trữ** đặt `completed: true` cho máy, nút **Khôi phục** đặt lại `false`. Máy đã lưu trữ được tính là hoàn thành ở cả hai bộ phận.

Mã quản lý Tazmo (`FA#…`) lưu ở trường `po`, mã quản lý Facility (`FT-…`) lưu ở trường `projectCode`.

Các tab công việc của Thiết kế cơ khí khai báo ở `MECHANICAL_DEPT_GROUPS` trong `js/18-machine-workspace.js`. Trang này không tạo sẵn công việc.

# Report tiến độ (Excel)

- **Danh sách đơn hàng** của mỗi bộ phận: nút **Report** mở hộp thoại chọn máy, file chỉ gồm công việc của bộ phận đó.
- **Trang của một máy**, tab Tổng quan: nút **Report** ở cuối thanh số liệu tạo file một sheet cho máy đó, chỉ gồm công việc của bộ phận đang mở.
- **Trang chủ**: nút **Report** mở hộp thoại chọn máy, file gồm công việc của cả hai bộ phận.

Tên file (ngày dạng `YYYYMMDD`):

| Nơi xuất | Một máy | Tất cả máy | Chọn vài máy |
| --- | --- | --- | --- |
| Trang chủ | `Report_FA#2601_20261230.xlsx` | `Report_AllOrder_20261230.xlsx` | `Report_3Orders_20261230.xlsx` |
| Bộ phận | `Report_ThietKeDien_FA#2601_20261230.xlsx` | `Report_ThietKeDien_AllOrder_20261230.xlsx` | `Report_ThietKeDien_3Orders_20261230.xlsx` |

Mỗi máy một sheet, tên sheet là mã Tazmo; máy chưa có mã dùng mã Facility, rồi tới tên máy. Các nhóm không đưa vào report khai báo ở `REPORT_EXCLUDED_GROUPS` trong `js/14-report.js`.

Sheet máy và Overview nối với nhau bằng công thức. `js/vendor/` chứa ExcelJS 4.4.0 và JSZip 3.10.1 (giấy phép MIT), chỉ được nạp khi xuất report lần đầu.

# Password Đơn hàng

Nút **Đơn hàng** (thêm máy) hỏi password mỗi lần mở form. Lần bấm đầu tiên sẽ cho đặt password; đổi password bằng nút **Đổi password** trong hộp thoại. `tcc/data.orderPassword` chỉ lưu salt và mã băm PBKDF2.

Quên password: xóa trường `orderPassword` trong Firebase Console rồi bấm **Đơn hàng** để đặt lại.

Password được kiểm tra trong trình duyệt nên chỉ chặn thao tác trên giao diện. Người biết lập trình vẫn ghi thẳng vào Firestore được nếu Security Rules cho phép.
