// Coordinates are PDF points from Excel's A4 export of BM-NS-DX-001_V4.
// The blank artwork is a 720 dpi crop starting at the page origin.
const LEAVE_FORM_HTML = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <title>BM-NS-DX-001_V4 - Đơn xin nghỉ phép</title>
  <link rel="stylesheet" href="templates/leave-form.css">
</head>
<body>
<main id="leave-form">
  <img src="templates/leave-form.png" alt="BM-NS-DX-001_V4">
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 267">
    <g stroke="black" stroke-width=".7">
      <path data-type="annual" d="M72 43h44.2"/>
      <path data-type="unpaid" d="M118.63 43h65.17"/>
      <path data-type="compensatory" d="M186.21 43h36.19"/>
      <path data-type="special" d="M224.8 43h40.1"/>
    </g>
    <g text-anchor="end">
      <text x="124.28" y="52.45" data-field="submittedYear"/>
      <text x="151.04" y="52.45" data-field="submittedMonth"/>
      <text x="177.8" y="52.45" data-field="submittedDay"/>
    </g>
    <text x="20.28" y="74" data-width="103">社員№: <tspan data-field="employeeCode"/></text>
    <text x="127.34" y="74" data-width="163">氏名: <tspan data-field="employeeName"/></text>
    <text x="20.28" y="96.2" data-width="103">部門: <tspan data-field="departmentName"/></text>
    <text x="127.34" y="96.2" data-width="163">グループ: <tspan data-field="team"/></text>
    <text x="47.04" y="119.6">自.</text>
    <text x="47.04" y="142.4">至.</text>
    <g text-anchor="end">
      <text x="97.52" y="119.6" data-field="fromYear"/>
      <text x="124.28" y="119.6" data-field="fromMonth"/>
      <text x="151.04" y="119.6" data-field="fromDay"/>
      <text x="97.52" y="142.4" data-field="toYear"/>
      <text x="124.28" y="142.4" data-field="toMonth"/>
      <text x="151.04" y="142.4" data-field="toDay"/>
      <g font-size="7.92">
        <text x="289.72" y="119.6">Số ngày nghỉ / 日間: <tspan data-field="dayCount"/></text>
        <text x="289.72" y="131">(Từ / 自: <tspan data-field="fromTime"/>)</text>
        <text x="289.72" y="142.4">(Đến / 至: <tspan data-field="toTime"/>)</text>
        <text x="289.72" y="153.8">Cơm trưa / 昼食: <tspan data-field="lunch"/></text>
      </g>
    </g>
    <text x="20.28" y="165.2" data-width="269">Lí do / 理由: <tspan data-field="reason"/></text>
  </svg>
</main>
</body>
</html>`;
