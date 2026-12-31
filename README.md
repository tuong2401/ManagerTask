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
│   ├── date-field.css      ← CSS ô nhập ngày và lịch chọn ngày của công việc
│   ├── electrical-calc.css ← CSS tab Tính toán điện của từng máy
│   ├── machine-settings.css ← CSS tab Setting của từng máy
│   └── transitions.css     ← CSS hiệu ứng chuyển trang, chuyển tab
└── js/
    ├── 01-config.js            Cấu hình Firebase + bộ icon SVG
    ├── 02-data.js               Hằng số + dữ liệu mẫu (seed data)
    ├── 03-state.js              Biến trạng thái toàn cục (state) của app
    ├── 04-utils.js              Hàm tiện ích dùng chung (ngày tháng, escape HTML...)
    ├── 05-storage.js            Đồng bộ Firebase Firestore / chế độ xem thử
    ├── 05-electrical-storage.js Lưu số liệu tab Tính toán điện
    ├── 06-auth.js               Đăng nhập / đăng xuất
    ├── 07-navigation.js         Điều hướng Trang chủ ↔ Bộ phận
    ├── 08-actions-department.js Thao tác thêm bộ phận
    ├── 09-actions-employee.js   Thao tác nhân viên
    ├── 10-actions-leave.js      Thao tác đơn nghỉ phép
    ├── 11-calendar.js           Lịch đi làm
    ├── 11-date-field.js         Ô nhập ngày/tháng/năm của công việc + lịch chọn ngày
    ├── 12-actions-task.js       Thao tác công việc (CRUD) + modal chi tiết
    ├── 13-actions-machine.js    Thao tác máy
    ├── 14-data-tools.js         Khôi phục dữ liệu mẫu & Xuất Excel
    ├── 14-report.js            Report tiến độ: ghép công việc vào dòng của mẫu, nút xuất, hộp thoại chọn máy
    ├── 14-report-excel.js      Điền số liệu vào file mẫu của khách (templates/report-template.js)
    ├── 14-electrical-excel.js  Xuất tab Tính toán điện ra template điện JP-VN
    ├── 15-donut.js              Hàm dựng biểu đồ donut (SVG)
    ├── 15-gears.js             Bánh răng quay ở tiêu đề trang Thiết kế cơ khí
    ├── 16-dashboard.js          Khối Dashboard dùng chung (Tổng quan + Bộ phận)
    ├── 17-page-overview.js      TRANG CHỦ (chọn bộ phận)
    ├── 17-electrical-calc.js   Công thức của tab Tính toán điện
    ├── 18-machine-electrical.js Giao diện tab Tính toán điện
    ├── 18-machine-settings.js  Tab Setting: ẩn hoặc hiện tab của từng máy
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

Mỗi bộ phận có lịch sử riêng. Mỗi lần lưu có thay đổi sẽ ghi một document `tcc/history-…` cho từng bộ phận có thay đổi, gồm `createdAt`, `departmentId` và `entries`, trong cùng transaction với dữ liệu. Lịch sử cũ trong trường `changeHistory` của `tcc/data` được chuyển sang document `tcc/history-…` ở lần lưu đầu tiên.

Công việc, nhân viên và đơn nghỉ thuộc lịch sử của bộ phận quản lý mục đó. Với máy dùng chung, trường riêng của một bộ phận (spec, folder bản vẽ, hàng thiếu…) thuộc bộ phận đó; trường dùng chung (tên, ngày giao, Số PO…) thuộc bộ phận đã sửa. Bản ghi cũ không ghi bộ phận đã sửa, nên thay đổi trường dùng chung trước đây chỉ hiện ở Thiết kế điện. Khi thêm trường hoặc folder riêng cho một bộ phận, khai báo ở `MACHINE_HISTORY_FIELDS` hoặc `MACHINE_HISTORY_FOLDERS` trong `js/05-storage.js`.

Security Rules cần cho đọc và ghi mọi document trong collection `tcc`. Nếu Rules chỉ cho phép `tcc/data`, ứng dụng vẫn lưu được nhưng tiếp tục ghi lịch sử vào trường `changeHistory` như trước.

# Lưu dữ liệu

Khi lưu, ứng dụng chỉ áp dụng phần vừa sửa lên dữ liệu mới nhất trên server, nên hai người sửa hai chỗ khác nhau không ghi đè nhau. Nếu cùng sửa một trường của cùng một mục, lần lưu sau được giữ. Trường `revision` của `tcc/data` tăng sau mỗi lần lưu để bỏ qua dữ liệu đồng bộ tới trễ.

Nút **Xóa lịch sử bộ phận này** chỉ xóa lịch sử của bộ phận đang mở sau khi xác nhận. Document cũ chứa thay đổi của cả hai bộ phận thì chỉ bỏ phần của bộ phận đó. Các bản ghi trong collection con từ phiên bản cũ không tự chuyển sang trường mới.

# Mở folder và file trên máy

Các nút mở folder và chữ **Master List** dùng link `managertask-folder://` để mở File Explorer hoặc mở file, nên mỗi user Windows phải chạy `Grant-Folder-Access.bat` một lần (không cần quyền Administrator). File này chép `Open-MachineFolder.ps1` vào `%LOCALAPPDATA%\ManagerTask` và đăng ký link.

Trình duyệt không cho trang web tự chạy file hay kiểm tra link đã đăng ký chưa. Vì vậy lần đầu bấm một nút mở folder bất kỳ, trang hiện hộp thoại hướng dẫn tải và chạy file; khi người dùng xác nhận đã chạy xong, trình duyệt đó ghi nhớ cho mọi nút và lần sau mở thẳng folder. Nếu folder không mở, bấm lại nút trong vòng 15 giây để hiện lại hộp thoại.

`Grant-Folder-Access.bat` chứa sẵn nội dung `Open-MachineFolder.ps1` ở cuối file, và `templates/folder-setup.js` là bản sao của file `.bat` để tải được khi mở web bằng `file://`. Khi sửa `Open-MachineFolder.ps1` thì cập nhật cả hai file đó.

Với đường dẫn tới file, script chỉ mở thẳng các loại trong `$documentTypes` (Excel, CSV, PDF, Word). Loại file khác, kể cả `.exe` và `.bat`, chỉ được chọn sẵn trong File Explorer, không chạy. Máy đã chạy `Grant-Folder-Access.bat` bản cũ chỉ mở được folder, nên cần chạy lại bản mới một lần; trang tự hiện hướng dẫn khi bấm vào link mở file lần đầu.

Chữ **Master List** mở File Explorer ở `MASTER_LIST_FOLDER` (khai báo trong `js/18-machine-workspace.js`) với từ khóa là mã Facility, ví dụ `*FT-48447`. Link này dùng giao thức `search-ms:` có sẵn của Windows nên không cần `Grant-Folder-Access.bat`. Máy chưa có mã Facility thì mở folder chung. Máy có nhập đường dẫn riêng ở phần **Master List** trong tab Hàng mua (trường `masterListPath`, dùng chung cho hai bộ phận) thì mở đường dẫn đó.

Trong tab Hàng mua, cột **Đường dẫn thư mục** lưu đường dẫn của từng công việc: công việc có sẵn lưu ở `folderLinks` của máy, công việc khác lưu ở `folderLink` của công việc. Bốn việc cố định của hai bộ phận dùng đường dẫn cố định (`sharedFolder`): hàng gia công mở `MACHINING_SCHEDULE_FOLDER`, hàng mua mở `PURCHASE_SCHEDULE_FOLDER`. Đường dẫn cố định không sửa ở từng máy; máy đã nhập đường dẫn riêng từ trước thì vẫn dùng đường dẫn đó, xóa trống là về đường dẫn cố định.

Đơn hàng mới có sẵn hai việc cố định trong tab Hàng mua của mỗi bộ phận. Thiết kế cơ khí: **Hàng gia công cơ khí**, **Hàng mua cơ khí**. Thiết kế điện: **Hàng gia công điện (Cơ khí điện)**, **Hàng mua điện (Cơ khí điện)**. Dòng chữ dưới ô tiến độ khai báo ở `progressScope`. Đơn hàng cũ của Thiết kế điện được đổi tên **Hàng mua điện** (`alias`) và thêm Hàng gia công điện khi mở đơn hàng. Đơn hàng nào thiếu một trong bốn việc này (`fixed`) thì được thêm khi mở ở bộ phận đó, kể cả đơn đã xong hoặc việc từng bị xóa; riêng đơn báo giá chưa có tab này. Việc thêm vào đơn đã xong (`addedAfterFinish`) chưa tính vào tiến độ và report cho tới khi có người nhập. Đơn hàng có cả Hàng mua điện và **Thiết bị điện mua ngoài** (tên cũ của cùng một việc) thì bản tên cũ chưa nhập gì được loại ra khi tải dữ liệu, bản đã có dữ liệu thì giữ lại và xóa được.

# Hai bộ phận thiết kế

Trang chủ mở trang **Thiết kế điện** (`#thiet-ke-dien`) hoặc **Thiết kế cơ khí** (`#thiet-ke-co-khi`). Mỗi lần mở hoặc tải lại web đều bắt đầu từ Trang chủ.

Hai bộ phận dùng chung danh sách máy: thêm, sửa hoặc xóa máy ở một trang thì trang kia cũng thay đổi. Máy lưu với `departmentId` của Thiết kế điện. Công việc, nhân viên và đơn nghỉ lưu với `departmentId` của từng bộ phận nên tách riêng. Spec cũng tách riêng: `specs` của Thiết kế điện, `mechanicalSpecs` của Thiết kế cơ khí.

Trang **Danh sách đơn hàng** có hai tab: đơn hàng đang thực hiện và đơn hàng đã xong. Nút **Lưu trữ** đặt `completed: true` cho máy, nút **Khôi phục** đặt lại `false`. Máy đã lưu trữ được tính là hoàn thành ở cả hai bộ phận.

**Quản lý chính** chọn từ các nhân viên có chức vụ "Trưởng phòng" của hai bộ phận (hàm `departmentHeads`); bộ phận chưa có ai thì lấy người có quyền Quản lý bộ phận. Máy lưu tên người đó ở trường `manager`.

Mã quản lý Tazmo (`FA#…`) lưu ở trường `po`, mã quản lý Facility (`FT-…`) lưu ở trường `projectCode`, Số PO của khách lưu ở trường `poNumber`.

Bộ tab của từng máy khai báo ở `MACHINE_GROUPS` (Thiết kế điện) và `MECHANICAL_DEPT_GROUPS` (Thiết kế cơ khí) trong `js/18-machine-workspace.js`; công việc có sẵn ở `MACHINE_DEFAULT_TASKS` và `MECHANICAL_DEPT_DEFAULT_TASKS`, được thêm khi tạo máy hoặc khi mở máy lần đầu ở bộ phận đó. Công việc lưu trước khi đổi bộ tab giữ nguyên dữ liệu, `machineTaskTab` đưa vào tab mới khi hiển thị: LR Cơ khí của Thiết kế điện vào tab Lắp ráp điện, List điện cũ vào tab List điện, nhóm không còn tab vào Công việc khác. Thiết kế cơ khí chỉ hiện tab Spec khi máy đã có spec cơ khí.

Công việc có sẵn là nguồn của file report nên không xóa được: nút xóa hiện hộp thoại nêu mục report tương ứng (`isLockedDefaultTask` trong `js/12-actions-task.js`). Bốn việc cố định của tab Hàng mua (`fixed`) thì ẩn luôn nút xóa. Công việc mẫu cũ trong `MACHINE_OLD_DEFAULT_TASKS` và công việc tự thêm thì xóa được.

Tab **Danh sách hàng thiếu** của mỗi bộ phận là một bảng, lưu ở `electricalShortages` hoặc `mechanicalShortages` của máy; mỗi dòng gồm `id`, `title`, `status` (`missing`, `enough`), `folder`, `notes`. Dữ liệu nhập trước khi có bảng (`electricalShortageStatus`, `mechanicalShortageStatus` và đường dẫn trong `folderLinks`) hiện thành dòng đầu tiên. Tab Tổng quan hiện tỷ lệ mục đã đủ hàng trong Tiến độ theo hạng mục (bảng trống là không thiếu hàng, dòng chưa đổi trạng thái là thiếu hàng), không tính vào tiến độ tổng thể và không vào report.

# Ẩn hoặc hiện tab của máy

Tab **Setting** ở cuối thanh tab của từng máy bật hoặc tắt từng tab. Tab **Tổng quan** và **Setting** luôn hiện. Cài đặt lưu riêng cho từng máy và từng bộ phận, ở trường `electricalHiddenTabs` hoặc `mechanicalHiddenTabs` của máy, dạng `{ khóa tab: true }` với các tab đang ẩn, nên mọi người thấy như nhau và thay đổi có trong Lịch sử thay đổi.

Tab ẩn là phần máy không dùng: dữ liệu giữ nguyên nhưng công việc trong đó không tính vào tiến độ, số việc trễ và cảnh báo của máy (hàm `isMachineProgressTask`), và không có trong Tổng quan. Danh sách công việc, Dashboard, Trang chủ, số việc của từng nhân viên và file Excel công việc cũng bỏ qua (hàm `deptUsedTasks`). Trong report, dòng của tab ẩn để trống và không tô đỏ, trừ khi dòng đó còn tab khác đang hiện hoặc có ngày của máy (hàm `reportUnusedRows`). Dòng lịch sử và ô tìm kiếm ở Trang chủ vẫn mở được tab đang ẩn; nút tab hiện tạm với chữ "(đang ẩn)" cho tới khi chuyển sang tab khác.

# Tính toán điện

Tab **Tính toán điện** của từng máy chỉ có ở Thiết kế điện, gồm Công suất, Nhiệt trong tủ, Dòng rò và Điện trở đất. Công thức và ngưỡng ở `js/17-electrical-calc.js`, theo template điện JP-VN của công ty. Ô tiêu chí để trống thì dùng giá trị mặc định hiện mờ trong ô (`CALC_DEFAULTS`).

- Số liệu mỗi máy lưu ở document `tcc/elec-<id máy>`, không nằm trong `tcc/data`, và chỉ tải khi mở tab. Nếu Security Rules chỉ cho ghi `tcc/data` thì số liệu lưu tạm ở trường `electricalCalc` của máy, và tự chuyển sang document riêng ở lần sửa đầu tiên sau khi Rules cho phép.
- Dòng rò chỉ kết luận theo số đo cả máy; số tính từ catalog để tham khảo khi thiết kế. Điện trở đất chỉ đo ở xưởng thì kết luận là Chú ý, vì phải đo lại tại nơi lắp đặt. Thông mạch PE cần nhập giới hạn mΩ thì mới kết luận.
- **Xuất Excel** điền vào `templates/electrical-template.js` và thêm sheet `計算まとめ_TongHop` cho phần template không có chỗ (kVA, dòng rò từ catalog, thông mạch PE, điện trở cọc đất). Mỗi tủ một sheet nhiệt. Đổi template thì phải kiểm lại vị trí ô trong `js/14-electrical-excel.js`.

# Danh sách công việc

Bấm tiêu đề cột **Mã quản lý Tazmo**, **Mã quản lý Facility**, **Model** hoặc **Deadline** để sắp xếp, bấm lại để đảo chiều (hàm `sortTasks` trong `js/18-page-department.js`). Mặc định xếp theo deadline gần nhất: việc chưa xong có hạn, việc chưa có hạn, rồi việc đã xong. Việc chưa nhập deadline thì tính theo ngày kết thúc. Mỗi lần mở lại trang bộ phận thì về mặc định.

Ô tìm kiếm ở cột bên trái lọc theo mã Tazmo, mã Facility và Model (hàm `searchTasks`), dùng cùng lúc được với bộ lọc máy và nhân viên.

Mọi ô ngày của công việc dùng hàm `dateField` (`js/11-date-field.js`): hiện và nhập theo ngày/tháng/năm, dữ liệu vẫn lưu dạng `YYYY-MM-DD`. Gõ thiếu năm hoặc thiếu tháng thì lấy ngày gần hôm nay nhất. Trong lịch, dải màu là khoảng từ ngày bắt đầu tới deadline của công việc đó.

# Report tiến độ (Excel)

Nút **Report** có ở Trang chủ, ở **Danh sách đơn hàng** của mỗi bộ phận và ở tab Tổng quan của từng máy. File theo mẫu của khách (dp-02-0013) và luôn gồm tiến độ của cả Thiết kế điện và Thiết kế cơ khí.

- Hộp thoại chọn máy gom máy theo **Tên nhóm** của đơn hàng (hàm `groupMachines`): chọn dòng tên nhóm là chọn các máy của nhóm trong mục đang mở (Đang thực hiện, Đã xong, Tất cả), kể cả khi nhóm đang thu gọn. Nhóm thu gọn khi mở hộp thoại và tự sổ xuống khi tìm kiếm. Ô tìm kiếm nhận mã Tazmo, mã Facility và tên nhóm.
- Chọn một nhóm, hoặc nhiều máy trong cùng một nhóm: `Report_<tên nhóm>_YYYYMMDD.xlsx`. Chọn riêng một máy: tên file là tên đơn hàng. Máy thuộc nhiều nhóm hoặc chưa có nhóm: `Report_All_YYYYMMDD.xlsx`.
- Mỗi máy hai sheet: `<Số PO>` và `<Số PO>工程表`. Máy chưa có Số PO dùng mã Tazmo, rồi mã Facility, rồi tên máy. Tên trùng được thêm (2), (3).
- Dòng thiếu ngày bắt đầu, ngày kết thúc, hoặc đã tới hạn mà thiếu % được tô chữ đỏ, và tự về màu đen khi nhập đủ. Hạng mục không áp dụng thì nhập `-` vào ô ngày.
- Cột 問題点 lấy ô Ghi chú của các công việc trong dòng đó. Dòng có nhiều công việc thì ghi tên công việc trước từng ghi chú. Ghi chú dài được xuống dòng, dòng tự cao thêm và sheet vẫn in trên một trang.
- Lịch 工程表 bắt đầu từ tháng có ngày sớm nhất của máy.

Dòng của mẫu ← công việc trên web. Tab có một mục khai báo ở `REPORT_TAB_ROWS` (`js/14-report.js`): mọi công việc trong tab vào cùng dòng. Tab có nhiều mục dùng `reportRow` của công việc có sẵn, nhận theo id nên đổi tên vẫn đúng dòng.

| Dòng | Công việc |
| --- | --- |
| 全体配置図, 各部位組立図, 部品図 | Cơ khí: tab Bản vẽ layout, Bản vẽ lắp ráp, Bản vẽ chi tiết gia công |
| ﾀｲﾑﾁｬｰﾄ, 配管系統図, ﾕｰﾃｨﾘﾃｨｰ使用量 | Cơ khí: tab Time chart, Sơ đồ hệ thống đường ống, Bảng nhu cầu sử dụng Utility |
| 図面検討会 | Tab Họp & trao đổi của cả hai bộ phận (% là tỉ lệ cuộc họp đã hoàn thành) |
| 電気回路図面, 盤装図, 電気購入部品ﾘｽﾄ | Điện: tab Bản vẽ điện, Bản vẽ cơ khí (box điện), List điện |
| 電気ｿﾌﾄ図面 | Điện: Tài liệu thiết kế phần mềm điều khiển |
| 機械加工部品 | Cơ khí: Hàng gia công cơ khí. Điện: Hàng gia công điện (Cơ khí điện). % là trung bình của hai bộ phận |
| 機械購入品 | Cơ khí: Hàng mua cơ khí |
| 電気購入品 | Điện: Hàng mua điện (Cơ khí điện) |
| 操作盤組込・製作, 2次側配線 | Điện: Lắp ráp và chế tạo tủ điều khiển, Đấu nối dây điện thứ cấp |
| 機械組立, メカ調整 | Cơ khí: Lắp ráp cơ khí, Căn chỉnh cơ khí |
| 通電、I/Oチェック, 手動デバッグ, 試運転調整, 立会検査 | Điện: bốn công việc có sẵn của tab Test máy (Tachiai chưa nhập ngày thì lấy ngày Tachiai của máy) |
| 出荷・輸送 | Ngày giao hàng của máy |
| 完成図書 | Tab Hồ sơ xuất máy của cả hai bộ phận |

Các dòng khác để trống và tô đỏ để nhập tay, riêng dòng của tab đang ẩn thì để trống và không tô đỏ. Công việc tự thêm trong tab có nhiều mục, và tab Công việc khác không vào report. Công việc mẫu cũ của Thiết kế điện (`MACHINE_OLD_DEFAULT_TASKS`) vẫn vào đúng dòng, và được bỏ qua khi chưa ai nhập gì mà dòng đó có công việc khác.

`templates/report-template.js` chứa file mẫu đã bỏ số liệu cũ. `js/vendor/` chứa JSZip 3.10.1 (giấy phép MIT), chỉ được nạp khi xuất report lần đầu.

# Password thêm đơn hàng

Nút **Thêm đơn hàng** và mục **Thêm đơn hàng mới** trong tab **Đơn hàng** ở Trang chủ hỏi password mỗi lần mở form. Lần bấm đầu tiên sẽ cho đặt password; đổi password bằng nút **Đổi password** trong hộp thoại. `tcc/data.orderPassword` chỉ lưu salt và mã băm PBKDF2.

Thêm từ Trang chủ thì form mở ngay tại Trang chủ. Chỉ khi dữ liệu đã được ghi mới báo **Thêm đơn hàng mới thành công**; lưu lỗi thì form vẫn mở với phần đã nhập để bấm lại.

Quên password: xóa trường `orderPassword` trong Firebase Console rồi bấm **Thêm đơn hàng** để đặt lại.

Password được kiểm tra trong trình duyệt nên chỉ chặn thao tác trên giao diện. Người biết lập trình vẫn ghi thẳng vào Firestore được nếu Security Rules cho phép.
