const LEAVE_FORM_HTML = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <title>BM-NS-DX-001_V4 - Đơn xin nghỉ phép</title>
  <link rel="stylesheet" href="templates/leave-form.css">
</head>
<body>
<main id="leave-form">
  <header>
    <strong>TAZMO VIET NAM CO., LTD.</strong><span>BM-NS-DX-001_V4</span>
    <i>Phòng Tổng vụ</i><span>Ngày sửa đổi: 15/06/2023</span>
  </header>
  <h1 lang="ja">有給／欠勤／振替休日／特休.届</h1>
  <div class="types">NGHỈ: <span data-type="annual">PHÉP NĂM</span>/<span data-type="unpaid">KHÔNG LƯƠNG</span>/<span data-type="compensatory">NGHỈ BÙ</span>/<span data-type="special">ĐẶC BIỆT</span></div>
  <div class="submitted"><span data-field="submitted"></span>届<br>Ngày nộp đơn (năm/tháng/ngày)</div>
  <section class="identity">
    <div>社員№: <span data-field="employeeCode"></span><br>MSNV</div>
    <div>氏名: <span data-field="employeeName"></span><br>Họ tên</div>
    <div>部門: <span data-field="departmentName"></span><br>Bộ phận</div>
    <div>グループ: <span data-field="team"></span><br>Tổ/nhóm</div>
  </section>
  <section class="period">
    <div>期　間 <span>自.　<b data-field="from"></b></span></div>
    <div>Số ngày nghỉ / 日間: <b data-field="dayCount"></b></div>
    <div>Thời gian nghỉ từ <span>năm　 tháng　 ngày</span></div>
    <div>(Từ / 自: <b data-field="fromTime"></b>)</div>
    <div><span>至.　<b data-field="to"></b></span></div>
    <div>(Đến / 至: <b data-field="toTime"></b>)</div>
    <div>đến <span>năm　 tháng　 ngày</span></div>
    <div>Cơm trưa / 昼食: <b data-field="lunch"></b></div>
  </section>
  <div class="reason">Lí do / 理由: <span data-field="reason"></span></div>
  <section class="signatures">
    <table>
      <thead><tr>
        <th>(1) Người viết đơn<br>申請者</th>
        <th>(2) Xác nhận<br>確認</th>
        <th>(3) Xác nhận<br>確認</th>
        <th>(4) Phê duyệt<br>承認</th>
      </tr></thead>
      <tbody><tr><td>……/……/……</td><td>……/……/……</td><td>……/……/……</td><td>……/……/……</td></tr></tbody>
    </table>
    <table>
      <thead><tr><th>(5) Tiếp nhận (TV)<br>受け取る (総務)</th></tr></thead>
      <tbody><tr><td>……/……/……</td></tr></tbody>
    </table>
  </section>
  <footer>
    * (2) Tổ trưởng/phó, (3) Trưởng/phó BP, (4) Quản lý cấp cao/Ban giám đốc<br>
    * Ban giám đốc duyệt từ Quản lý cấp cao, Cố vấn trở lên<br>
    * Trình tự ký tên: (1)→(2)→(3)→(4). Ghi rõ tên người ký và ngày ký
  </footer>
</main>
</body>
</html>`;
