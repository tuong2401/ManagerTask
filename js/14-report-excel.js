/* =====================================================================
   14-report-excel.js — Dựng file Excel cho report tiến độ
   Nhận dữ liệu đã tính sẵn từ 14-report.js, chỉ lo phần trình bày.
   ===================================================================== */

// ExcelJS dựng sheet, JSZip dùng để thêm biểu đồ (ExcelJS không hỗ trợ). Chỉ nạp khi xuất report lần đầu.
const REPORT_LIBRARIES = { ExcelJS: "js/vendor/exceljs.min.js", JSZip: "js/vendor/jszip.min.js" };

const REPORT_COLORS = {
  ink: "0B2A4A", brand: "1075BD", tint: "EAF2F9", band: "D5E5F3", line: "CFDAE5", dim: "56677A", white: "FFFFFF",
  done: "2E8B57", doing: "1075BD", todo: "A3AFBC", pending: "D08A1D", late: "C0392B", quote: "6A4C93", empty: "7A8794",
};
const REPORT_FONT = "Arial";
const REPORT_DATE = "dd/mm/yyyy";
const REPORT_DATE_ESTIMATED = 'dd/mm/yyyy"*"';
// Excel giới hạn số tham số và độ dài công thức; vượt quá thì ghi thẳng giá trị.
const REPORT_MAX_REFS = 250;
const REPORT_MAX_FORMULA = 8000;

function loadReportLibraries() {
  return Promise.all(Object.entries(REPORT_LIBRARIES).map(([name, src]) => window[name] || new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = () => { script.remove(); reject(new Error("Không nạp được " + src)); };
    document.head.append(script);
  })));
}

/* ===================== HÀM GHI Ô ===================== */
const reportFill = (color) => ({ type: "pattern", pattern: "solid", fgColor: { argb: "FF" + color } });
const reportFont = (options = {}) => ({ name: REPORT_FONT, size: 10, ...options, color: { argb: "FF" + (options.color || REPORT_COLORS.ink) } });
const reportLine = (color = REPORT_COLORS.line, style = "thin") => ({ style, color: { argb: "FF" + color } });

// Bỏ ký tự điều khiển (không hợp lệ trong XML) và cắt theo giới hạn 32767 ký tự của một ô.
function reportText(value) {
  return String(value ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").slice(0, 32000);
}

// ExcelJS ghi ngày theo UTC.
const reportDate = (value) => value ? new Date(value + "T00:00:00Z") : null;

function reportFormula(formula, result) {
  return formula.length > REPORT_MAX_FORMULA ? result : { formula, result };
}

function reportSum(refs, result) {
  return !refs.length || refs.length > REPORT_MAX_REFS ? result : reportFormula(`SUM(${refs.join(",")})`, result);
}

function reportAverage(refs, result) {
  if (!refs.length || refs.length > REPORT_MAX_REFS) return result;
  const list = refs.join(",");
  // Làm tròn xuống như số % hiển thị trong app.
  return reportFormula(`IFERROR(ROUNDDOWN(ROUND(SUM(${list})/COUNT(${list}),6),2),0)`, result);
}

function reportCell(sheet, address, value, { font, fill, format, align, indent, wrap, border, valign = "middle" } = {}) {
  const cell = sheet.getCell(address);
  if (value !== undefined) cell.value = typeof value === "string" ? reportText(value) : value;
  cell.font = reportFont(font);
  if (fill) cell.fill = reportFill(fill);
  if (format) cell.numFmt = format;
  cell.alignment = { vertical: valign, horizontal: align, indent, wrapText: wrap };
  if (border) cell.border = border;
  return cell;
}

const reportSheetRef = (name) => `'${name.replaceAll("'", "''")}'!`;

// Ước lượng chiều cao dòng theo số dòng chữ sau khi xuống dòng, vì Excel không tự giãn dòng khi mở file.
function reportRowHeight(texts) {
  const lines = texts.map(([text, width]) => reportText(text).split("\n")
    .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / (width * 1.05))), 0));
  return Math.min(400, Math.max(21, Math.max(...lines) * 13.5 + 8));
}

function addReportSheet(workbook, name, widths, tab) {
  const sheet = workbook.addWorksheet(name, {
    properties: { tabColor: { argb: "FF" + tab }, defaultRowHeight: 18 },
    views: [{ showGridLines: false, zoomScale: 90 }],
    pageSetup: {
      paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true,
      margins: { left: 0.4, right: 0.4, top: 0.45, bottom: 0.55, header: 0.2, footer: 0.25 },
    },
    headerFooter: { oddFooter: `&L&8 ${reportText(name).replaceAll("&", "&&")}&R&8&P / &N` },
  });
  sheet.columns = [2, ...widths].map((width) => ({ width }));
  return sheet;
}

// Đầu trang: logo, tên report, bộ phận và ngày report. Trả về dòng trống kế tiếp.
function addReportHeader(sheet, lastColumn, logo, title, subtitle, reportedAt) {
  const { ink, brand, dim } = REPORT_COLORS;
  sheet.getRow(1).height = 8;
  sheet.getRow(2).height = 27;
  sheet.getRow(3).height = 19;
  sheet.getRow(4).height = 7;
  sheet.addImage(logo, { tl: { col: 1.05, row: 1.25 }, ext: { width: 141, height: 35 } });
  const from = lastColumn.from;
  sheet.mergeCells(`${from}2:${lastColumn.title}2`);
  sheet.mergeCells(`${from}3:${lastColumn.title}3`);
  sheet.mergeCells(`${lastColumn.date}2:${lastColumn.end}2`);
  sheet.mergeCells(`${lastColumn.date}3:${lastColumn.end}3`);
  // Ở sheet máy, cột C rộng nên chữ thụt vào để tránh logo.
  const indent = lastColumn.indent;
  reportCell(sheet, from + "2", title, { font: { size: title.length > 60 ? 13 : 17, bold: true, color: ink }, align: "left", indent });
  reportCell(sheet, from + "3", subtitle, { font: { color: dim }, align: "left", indent });
  reportCell(sheet, `${lastColumn.date}2`, reportDate(reportedAt.date),
    { font: { size: 13, bold: true, color: brand }, align: "right", format: `"${machineText("Ngày report", "Report date")}: "${REPORT_DATE}` });
  reportCell(sheet, `${lastColumn.date}3`, `${machineText("Lập lúc", "Created at")} ${reportedAt.time}`, { font: { size: 9, color: dim }, align: "right" });
  for (let column = 2; column <= sheet.getColumn(lastColumn.end).number; column++) {
    sheet.getCell(4, column).border = { bottom: reportLine(brand, "medium") };
  }
  return 6;
}

// Dãy ô số liệu: số lớn ở trên, nhãn ở dưới. spans là các cặp cột [đầu, cuối].
function addReportFigures(sheet, row, spans, figures) {
  sheet.getRow(row).height = 32;
  sheet.getRow(row + 1).height = 18;
  figures.forEach(({ label, value, format, color = REPORT_COLORS.ink }, index) => {
    const [from, to] = spans[index];
    for (const line of [row, row + 1]) {
      if (from !== to) sheet.mergeCells(`${from}${line}:${to}${line}`);
      for (let column = sheet.getColumn(from).number; column <= sheet.getColumn(to).number; column++) {
        sheet.getCell(line, column).fill = reportFill(REPORT_COLORS.tint);
      }
    }
    const left = { left: reportLine(REPORT_COLORS.white, "thick") };
    reportCell(sheet, from + row, value, { font: { size: 20, bold: true, color }, fill: REPORT_COLORS.tint, format, align: "left", indent: 1, border: left });
    reportCell(sheet, from + (row + 1), label, { font: { size: 9, color: REPORT_COLORS.dim }, fill: REPORT_COLORS.tint, align: "left", indent: 1, valign: "top", border: left });
  });
}

function addReportSection(sheet, row, title) {
  sheet.getRow(row).height = 24;
  reportCell(sheet, "B" + row, title, { font: { size: 12, bold: true, color: REPORT_COLORS.brand } });
}

function addReportTableHead(sheet, row, columns) {
  sheet.getRow(row).height = 30;
  columns.forEach(({ label, align }, index) => reportCell(sheet, sheet.getColumn(index + 2).letter + row, label, {
    font: { bold: true, color: REPORT_COLORS.white }, fill: REPORT_COLORS.ink, align: align || "left", wrap: true,
    indent: align ? 0 : 1,
  }));
}

function addReportProgressBars(sheet, ref) {
  sheet.addConditionalFormatting({ ref, rules: [{
    type: "dataBar", priority: 1, gradient: false, minLength: 0, maxLength: 100, border: false,
    cfvo: [{ type: "num", value: 0 }, { type: "num", value: 1 }], color: { argb: "FF9CCBEC" },
  }] });
}

/* ===================== SHEET CỦA TỪNG MÁY ===================== */
const REPORT_MACHINE_WIDTHS = [6, 42, 27, 25, 13, 13, 13, 16, 22, 16, 44];
const REPORT_MACHINE_SPANS = [["B", "C"], ["D", "D"], ["E", "E"], ["F", "H"], ["I", "J"], ["K", "L"]];

// Trả về địa chỉ các ô để sheet Overview lấy số liệu bằng công thức.
function addReportMachineSheet(workbook, report, machine, logo, hasOverview) {
  const { ink, brand, dim, band, tint, line, late } = REPORT_COLORS;
  const sheet = addReportSheet(workbook, machine.sheetName, REPORT_MACHINE_WIDTHS, machine.status.color);
  // Máy chưa có mã nào thì tên máy ở tiêu đề đã đủ để nhận biết.
  const order = machine.tazmo || machine.facility;
  let row = addReportHeader(sheet, { from: "C", indent: 12, title: "J", date: "K", end: "L" }, logo, machine.name,
    order ? `${machineText("Báo cáo tiến độ đơn hàng", "Progress report for order")} ${order} (${report.scope})`
      : `${machineText("Báo cáo tiến độ", "Progress report")} ${report.scope}`, report.reportedAt);
  if (hasOverview) {
    sheet.getRow(5).height = 18;
    const link = reportCell(sheet, "B5", { text: machineText("Về Overview", "Back to Overview"), hyperlink: `'${REPORT_OVERVIEW_NAME}'!A1` },
      { font: { size: 9, color: brand, underline: true } });
    link.alignment = { vertical: "middle", horizontal: "left" };
  } else sheet.getRow(5).height = 6;

  for (let index = 0; index < machine.info.length; index += REPORT_MACHINE_SPANS.length) {
    const fields = machine.info.slice(index, index + REPORT_MACHINE_SPANS.length);
    sheet.getRow(row).height = 15;
    sheet.getRow(row + 1).height = reportRowHeight(fields.map(({ value }, column) => [value instanceof Date ? "" : value, [46, 26, 24, 37, 36, 58][column]]));
    fields.forEach(({ label, value, format, color }, column) => {
      const [from, to] = REPORT_MACHINE_SPANS[column];
      if (from !== to) { sheet.mergeCells(`${from}${row}:${to}${row}`); sheet.mergeCells(`${from}${row + 1}:${to}${row + 1}`); }
      reportCell(sheet, from + row, label, { font: { size: 9, color: dim }, align: "left", indent: 1 });
      reportCell(sheet, from + (row + 1), value || "—", { font: { size: 11, bold: true, color: color || ink }, format, align: "left", indent: 1, wrap: true, valign: "top" });
    });
    row += 2;
  }
  sheet.getRow(row++).height = 8;

  const figuresRow = row;
  row += 2;
  sheet.getRow(row++).height = 8;
  addReportSection(sheet, row++, `${machineText("Chi tiết công việc", "Task details")} (${machine.stats.total})`);
  const headRow = row++;
  addReportTableHead(sheet, headRow, [
    { label: machineText("STT", "No."), align: "center" }, { label: t("col_task") }, { label: machineText("Bộ phận phụ trách", "Department in charge") }, { label: machineText("Người phụ trách", "Person in charge") },
    { label: machineText("Bắt đầu", "Start"), align: "center" }, { label: machineText("Kết thúc", "End"), align: "center" }, { label: "Deadline", align: "center" },
    { label: machineText("Tiến độ", "Progress"), align: "center" }, { label: t("col_status") }, { label: machineText("Thời hạn", "Time left"), align: "center" }, { label: t("col_notes") },
  ]);
  sheet.pageSetup.printTitlesRow = `${headRow}:${headRow}`;

  const refs = { departments: new Map(), categories: [], progress: `B${figuresRow}` };
  const allRanges = [];
  const daysFormat = machineText('"Còn "0" ngày";"Trễ "0" ngày";"Hôm nay"', '0" days left";0" days late";"Today"');
  const addBand = (label, level, stats) => {
    const isDepartment = level === "department";
    const color = isDepartment ? REPORT_COLORS.white : ink;
    const fill = isDepartment ? brand : band;
    sheet.getRow(row).height = isDepartment ? 25 : 22;
    for (const column of "BCDEFGHIJKL") reportCell(sheet, column + row, undefined, { fill, font: { bold: true, color } });
    sheet.mergeCells(`B${row}:H${row}`);
    reportCell(sheet, "B" + row, label, { font: { bold: true, size: isDepartment ? 11 : 10, color }, fill, align: "left", indent: 1 });
    reportCell(sheet, "J" + row, undefined, { font: { bold: true, color }, fill, align: "left", indent: 1, format: `0"/${stats.total} ${machineText("việc xong", "done")}"` });
    reportCell(sheet, "K" + row, undefined, { font: { bold: true, color: isDepartment ? color : late }, fill, align: "center",
      format: `0" ${machineText("việc trễ", "late")}";;` });
    return row++;
  };
  const setBandValues = (bandRow, ranges, bandRefs, stats, isDepartment) => {
    reportCell(sheet, "I" + bandRow, reportAverage(ranges, stats.percent / 100), {
      font: { bold: true, color: isDepartment ? REPORT_COLORS.white : ink }, fill: isDepartment ? brand : band, format: "0%", align: "center" });
    sheet.getCell("J" + bandRow).value = isDepartment ? reportSum(bandRefs.map((item) => "J" + item), stats.done)
      : reportFormula(reportStatusCount(report, ["done"], `J${bandRow + 1}:J${bandRow + stats.total}`), stats.done);
    sheet.getCell("K" + bandRow).value = isDepartment ? reportSum(bandRefs.map((item) => "K" + item), stats.late)
      : { formula: `COUNTIF(K${bandRow + 1}:K${bandRow + stats.total},"<0")`, result: stats.late };
  };

  const firstRow = row;
  const categoryRows = [];
  for (const department of machine.departments) {
    if (!department.categories.length) continue;
    const showDepartment = report.departments.length > 1;
    const departmentRow = showDepartment ? addBand(department.label, "department", department.stats) : 0;
    const ranges = [];
    const bandRows = [];
    for (const category of department.categories) {
      const bandRow = addBand(category.label, "category", category.stats);
      category.tasks.forEach((task, index) => {
        const border = { bottom: reportLine(line) };
        const style = { border, align: "center" };
        const text = { border, align: "left", indent: 1, wrap: true };
        sheet.getRow(row).height = reportRowHeight([[task.title, 40], [task.pic, 22], [task.status, 19], [task.notes, 42]]);
        reportCell(sheet, "B" + row, index + 1, { ...style, font: { color: dim } });
        reportCell(sheet, "C" + row, task.title, text);
        reportCell(sheet, "D" + row, department.owner, text);
        reportCell(sheet, "E" + row, task.pic, { ...text, font: { color: task.assigned ? ink : dim, italic: !task.assigned } });
        reportCell(sheet, "F" + row, reportDate(task.start), { ...style, format: REPORT_DATE });
        reportCell(sheet, "G" + row, reportDate(task.end), { ...style, format: REPORT_DATE });
        reportCell(sheet, "H" + row, reportDate(task.deadline), { ...style, format: REPORT_DATE, font: { color: task.days < 0 ? late : ink } });
        reportCell(sheet, "I" + row, task.percent / 100, { ...style, format: "0%" });
        reportCell(sheet, "J" + row, task.status, { ...text, font: { bold: true, color: task.color } });
        reportCell(sheet, "K" + row, task.days, { ...style, format: daysFormat, font: { bold: task.days < 0, color: task.days < 0 ? late : dim } });
        reportCell(sheet, "L" + row, task.notes, { ...text, font: { size: 9 } });
        row++;
      });
      const range = `I${bandRow + 1}:I${row - 1}`;
      ranges.push(range);
      bandRows.push(bandRow);
      setBandValues(bandRow, [range], [], category.stats, false);
      refs.categories.push({ key: department.key + ":" + category.key, range, done: "J" + bandRow, late: "K" + bandRow });
    }
    if (showDepartment) {
      setBandValues(departmentRow, ranges, bandRows, department.stats, true);
      refs.departments.set(department.key, "I" + departmentRow);
    }
    categoryRows.push(...bandRows);
    allRanges.push(...ranges);
  }
  if (machine.stats.total) {
    for (const range of allRanges) addReportProgressBars(sheet, range);
  } else {
    sheet.mergeCells(`B${row}:L${row}`);
    sheet.getRow(row).height = 30;
    reportCell(sheet, "B" + row, machineText("Máy này chưa có công việc để report.", "This machine has no tasks to report yet."),
      { font: { color: dim, italic: true }, align: "center", fill: tint });
    row++;
  }

  const statusColumn = `J${firstRow}:J${row - 1}`;
  const count = (key, color) => ({ value: machine.stats.total ? reportFormula(reportStatusCount(report, [key], statusColumn), machine.stats[key]) : 0, color });
  addReportFigures(sheet, figuresRow, REPORT_MACHINE_SPANS, [
    { label: machineText("Tiến độ tổng thể", "Overall progress"), value: reportAverage(allRanges, machine.stats.percent / 100), format: "0%", color: brand },
    { label: machineText("Hoàn thành", "Done"), ...count("done", REPORT_COLORS.done) },
    { label: machineText("Đang làm", "In progress"), ...count("doing", REPORT_COLORS.doing) },
    { label: machineText("Chưa làm", "Not started"), ...count("todo") },
    { label: machineText("Đang chờ", "Pending"), ...count("pending", REPORT_COLORS.pending) },
    { label: machineText("Quá hạn, chưa xong", "Overdue and unfinished"), color: machine.stats.late ? late : ink,
      value: categoryRows.length ? reportSum(categoryRows.map((item) => "K" + item), machine.stats.late) : 0 },
  ]);
  Object.assign(refs, { done: `D${figuresRow}`, doing: `E${figuresRow}`, todo: `F${figuresRow}`, pending: `I${figuresRow}`, late: `K${figuresRow}` });
  addReportNotes(sheet, row + 1, "L", report.notes.machine(machine));
  return refs;
}

// Đếm theo nhãn trạng thái: một trạng thái có thể có nhiều nhãn, ví dụ "Hoàn thành" và "Đã nhận hàng".
function reportStatusCount(report, keys, range) {
  const labels = keys.flatMap((key) => report.statusLabels[key]).map((label) => `"${label.replaceAll('"', '""')}"`);
  return `SUM(COUNTIF(${range},{${labels.join(",")}}))`;
}

function addReportNotes(sheet, row, lastColumn, notes) {
  notes.forEach((note, index) => {
    sheet.mergeCells(`B${row + index}:${lastColumn}${row + index}`);
    reportCell(sheet, "B" + (row + index), note, { font: { size: 9, color: REPORT_COLORS.dim }, align: "left" });
    sheet.getRow(row + index).height = 15;
  });
}

/* ===================== SHEET OVERVIEW ===================== */
const REPORT_OVERVIEW_NAME = "Overview";
// Màu cột theo thứ tự bộ phận trong report.
const REPORT_DEPARTMENT_COLORS = [REPORT_COLORS.brand, "5B7083"];

function addReportOverviewSheet(workbook, report, logo) {
  const { ink, brand, dim, tint, line, late, done } = REPORT_COLORS;
  const combined = report.departments.length > 1;
  const columns = [
    { key: "number", label: machineText("STT", "No."), width: 6, align: "center" },
    { key: "tazmo", label: machineText("Mã Tazmo", "Tazmo code"), width: 17 },
    { key: "facility", label: machineText("Mã Facility", "Facility code"), width: 17 },
    { key: "name", label: machineText("Tên máy", "Machine"), width: 36 },
    { key: "customer", label: machineText("Khách hàng", "Customer"), width: 19 },
    { key: "progress", label: combined ? machineText("Tiến độ chung", "Overall progress") : machineText("Tiến độ", "Progress"), width: 17, align: "center" },
    ...(combined ? report.departments.map((item) => ({ key: "dept:" + item.key, label: item.label, width: 14, align: "center" })) : []),
    { key: "done", label: machineText("Việc xong", "Tasks done"), width: 10, align: "center" },
    { key: "total", label: machineText("Tổng việc", "Total tasks"), width: 10, align: "center" },
    { key: "late", label: machineText("Việc quá hạn", "Overdue tasks"), width: 10, align: "center" },
    { key: "tachiai", label: "Tachiai", width: 14, align: "center" },
    { key: "delivery", label: machineText("Ngày giao", "Delivery"), width: 13, align: "center" },
    { key: "days", label: machineText("Tới ngày giao", "Until delivery"), width: 15, align: "center" },
    { key: "status", label: machineText("Trạng thái", "Status"), width: 20 },
  ];
  const sheet = addReportSheet(workbook, REPORT_OVERVIEW_NAME, columns.map(({ width }) => width), brand);
  const letter = Object.fromEntries(columns.map(({ key }, index) => [key, sheet.getColumn(index + 2).letter]));
  const start = addReportHeader(sheet, { from: "D", indent: 1, title: letter.total, date: letter.late, end: letter.status }, logo,
    machineText("Báo cáo tiến độ thiết kế", "Design progress report"),
    `${report.scope}, ${report.machines.length} ${machineText("máy", report.machines.length === 1 ? "machine" : "machines")}`, report.reportedAt);
  sheet.getRow(5).height = 6;

  const chartRow = start + 3;
  const chartRows = Math.max(12, Math.ceil(report.categories.length * 1.15) + 2);
  const tableTitle = chartRow + chartRows + 1;
  const headRow = tableTitle + 1;
  const first = headRow + 1;
  const last = headRow + report.machines.length;
  const categoryTitle = last + 2;
  const categoryHead = categoryTitle + 1;
  const categoryFirst = categoryHead + 1;
  const categoryLast = categoryHead + report.categories.length;
  const column = (key) => `${letter[key]}${first}:${letter[key]}${last}`;
  return {
    // Ghi nội dung sau khi có các sheet máy, vì công thức trỏ tới các ô của sheet máy.
    fill(sheetRefs) {
      const machineRefs = (key) => report.machines.map((machine, index) => reportSheetRef(machine.sheetName) + sheetRefs[index][key]);
      const spans = combined
        ? [["B", "D"], ["E", "E"], ["F", "G"], ["H", "I"], ["J", "L"], ["M", "N"], ["O", "P"]]
        : [["B", "D"], ["E", "E"], ["F", "G"], ["H", "J"], ["K", "L"], ["M", "N"]];
      const statusCount = (key) => ({ formula: `COUNTIF(${column("status")},"${machineText(...MACHINE_SCHEDULE_STATUSES[key].label)}")`,
        result: report.machines.filter((machine) => machine.status.key === key).length });
      const lateMachines = statusCount("late");
      const { stats } = report;
      const weighted = stats.total ? Math.floor(report.machines.reduce((sum, item) => sum + item.stats.percent * item.stats.total, 0) / stats.total) : 0;
      const figures = [
        { label: machineText("Máy trong report", "Machines in this report"), value: { formula: `ROWS(${column("number")})`, result: report.machines.length } },
        { label: machineText("Tiến độ chung", "Overall progress"), format: "0%", color: brand, value: { result: weighted / 100,
          formula: `IFERROR(ROUNDDOWN(ROUND(SUMPRODUCT(${column("progress")},${column("total")})/SUM(${column("total")}),6),2),0)` } },
        { label: machineText("Máy đang thực hiện", "Machines in progress"), value: statusCount("doing") },
        { label: machineText("Máy trễ tiến độ", "Machines behind schedule"), value: lateMachines, color: lateMachines.result ? late : ink },
        { label: machineText("Máy hoàn thành", "Machines complete"), value: statusCount("done"), color: done },
        { label: machineText("Việc quá hạn", "Overdue tasks"), value: { formula: `SUM(${column("late")})`, result: stats.late }, color: stats.late ? late : ink },
      ];
      if (combined) figures.splice(5, 0, { label: machineText("Việc đã xong", "Tasks done"), value: { formula: `SUM(${column("done")})`, result: stats.done } });
      addReportFigures(sheet, start, spans, figures);

      // Bảng số công việc theo trạng thái, đồng thời là dữ liệu và chú thích của biểu đồ tròn.
      sheet.getRow(start + 2).height = 10;
      for (let index = 0; index < chartRows; index++) sheet.getRow(chartRow + index).height = 19;
      addReportSection(sheet, chartRow, machineText("Công việc theo trạng thái", "Tasks by status"));
      reportCell(sheet, "F" + chartRow, machineText("Tiến độ theo hạng mục", "Progress by category"), { font: { size: 12, bold: true, color: brand } });
      if (combined) {
        // Chú thích màu của hai bộ phận trên biểu đồ cột.
        sheet.getCell("F" + chartRow).value = { richText: [
          { font: reportFont({ size: 12, bold: true, color: brand }), text: machineText("Tiến độ theo hạng mục", "Progress by category") },
          ...report.departments.flatMap((department, index) => [
            { font: reportFont({ size: 12, color: REPORT_DEPARTMENT_COLORS[index] }), text: "     ■ " },
            { font: reportFont({ size: 9 }), text: department.label },
          ]),
        ] };
      }
      const statuses = [["done", machineText("Hoàn thành", "Done")], ["doing", machineText("Đang làm", "In progress")],
        ["todo", machineText("Chưa làm", "Not started")], ["pending", machineText("Đang chờ", "Pending")]];
      statuses.forEach(([key, label], index) => {
        const row = chartRow + 2 + index * 2;
        const border = { bottom: reportLine(line) };
        reportCell(sheet, "B" + row, "■", { font: { size: 14, color: REPORT_COLORS[key] }, align: "center", border });
        reportCell(sheet, "C" + row, label, { border });
        reportCell(sheet, "D" + row, reportSum(machineRefs(key), stats[key]), { font: { bold: true, size: 12 }, align: "right", indent: 1, border });
      });

      addReportSection(sheet, tableTitle, machineText("Tiến độ từng máy", "Progress by machine"));
      addReportTableHead(sheet, headRow, columns);
      report.machines.forEach((machine, index) => {
        const row = first + index;
        const refs = sheetRefs[index];
        const ref = (address) => reportSheetRef(machine.sheetName) + address;
        const border = { bottom: reportLine(line) };
        const center = { border, align: "center" };
        const text = { border, align: "left", indent: 1, wrap: true };
        sheet.getRow(row).height = reportRowHeight([[machine.tazmo, 15], [machine.facility, 15], [machine.name, 34], [machine.customer, 17]]);
        const set = (key, value, style) => reportCell(sheet, letter[key] + row, value, style);
        // Mã Tazmo là link mở sheet của máy; máy chưa có mã thì dùng tên sheet.
        set("number", index + 1, { ...center, font: { color: dim } });
        set("tazmo", { text: reportText(machine.tazmo || machineText("Chưa có mã", "No code")), hyperlink: `${reportSheetRef(machine.sheetName)}A1`, tooltip: machineText("Mở sheet của máy", "Open the machine sheet") },
          { ...text, font: { bold: true, color: brand, underline: true } });
        set("facility", machine.facility || "—", text);
        set("name", machine.name, { ...text, font: { bold: true } });
        set("customer", machine.customer || "—", text);
        set("progress", { formula: ref(refs.progress), result: machine.stats.percent / 100 }, { ...center, format: "0%", font: { bold: true } });
        for (const department of combined ? machine.departments : []) {
          const address = refs.departments.get(department.key);
          set("dept:" + department.key, address ? { formula: ref(address), result: department.stats.percent / 100 } : "—",
            { ...center, format: "0%", font: { color: address ? ink : dim } });
        }
        set("done", { formula: ref(refs.done), result: machine.stats.done }, center);
        set("total", { formula: `SUM(${["done", "doing", "todo", "pending"].map((key) => ref(refs[key])).join(",")})`, result: machine.stats.total }, center);
        set("late", { formula: ref(refs.late), result: machine.stats.late }, { ...center, format: '0;;"–"', font: { bold: true, color: machine.stats.late ? late : dim } });
        set("tachiai", reportDate(machine.tachiai.date) || "—", { ...center, format: machine.tachiai.estimated ? REPORT_DATE_ESTIMATED : REPORT_DATE });
        set("delivery", reportDate(machine.delivery) || "—", { ...center, format: REPORT_DATE });
        set("days", machine.deliveryDays ?? "—", { ...center, font: { color: machine.deliveryDays < 0 ? late : dim },
          format: machineText('"Còn "0" ngày";"Quá "0" ngày";"Hôm nay"', '0" days left";0" days late";"Today"') });
        set("status", machine.status.label, { ...text, font: { bold: true, color: machine.status.color } });
      });
      sheet.autoFilter = `B${headRow}:${letter.status}${last}`;
      addReportProgressBars(sheet, column("progress"));
      if (combined) report.departments.forEach((item) => addReportProgressBars(sheet, column("dept:" + item.key)));
      sheet.pageSetup.printTitlesRow = `${headRow}:${headRow}`;

      if (report.categories.length) {
        addReportSection(sheet, categoryTitle, machineText("Tổng hợp theo hạng mục", "Summary by category"));
        const heads = { B: machineText("STT", "No."), C: combined ? machineText("Bộ phận", "Department") : machineText("Hạng mục", "Category"), D: "",
          E: combined ? machineText("Hạng mục", "Category") : "", F: "", G: machineText("Tiến độ", "Progress") };
        sheet.getRow(categoryHead).height = 22;
        const headStyle = (address, label, align) => reportCell(sheet, address + categoryHead, label,
          { font: { bold: true, color: REPORT_COLORS.white }, fill: ink, align: align || "left", indent: align ? 0 : 1 });
        for (const [address, label] of Object.entries(heads)) headStyle(address, label, "BG".includes(address) ? "center" : "");
        const numberColumns = ["H", "I", "J"];
        [machineText("Việc xong", "Done"), machineText("Tổng việc", "Total"), machineText("Quá hạn", "Overdue")]
          .forEach((label, index) => headStyle(numberColumns[index], label, "center"));
        report.categories.forEach((category, index) => {
          const row = categoryFirst + index;
          const border = { bottom: reportLine(line) };
          const center = { border, align: "center" };
          const sources = sheetRefs.flatMap((refs, machineIndex) => refs.categories.filter((item) => item.key === category.key)
            .map((item) => ({ item, prefix: reportSheetRef(report.machines[machineIndex].sheetName) })));
          const from = (key) => sources.map(({ item, prefix }) => prefix + item[key]);
          sheet.getRow(row).height = 20;
          for (const address of ["D", "F"]) reportCell(sheet, address + row, undefined, { border });
          reportCell(sheet, "B" + row, index + 1, { ...center, font: { color: dim } });
          reportCell(sheet, "C" + row, combined ? category.department : category.label, { border, align: "left", indent: 1 });
          reportCell(sheet, "E" + row, combined ? category.label : undefined, { border, align: "left", indent: 1 });
          reportCell(sheet, "G" + row, reportAverage(from("range"), category.stats.percent / 100), { ...center, format: "0%", font: { bold: true } });
          reportCell(sheet, "H" + row, reportSum(from("done"), category.stats.done), center);
          reportCell(sheet, "I" + row, from("range").length > REPORT_MAX_REFS ? category.stats.total
            : reportFormula(`COUNT(${from("range").join(",")})`, category.stats.total), center);
          reportCell(sheet, "J" + row, reportSum(from("late"), category.stats.late), { ...center, format: '0;;"–"', font: { bold: true, color: category.stats.late ? late : dim } });
        });
        addReportProgressBars(sheet, `G${categoryFirst}:G${categoryLast}`);
      }
      addReportNotes(sheet, (report.categories.length ? categoryLast : last) + 2, letter.status, report.notes.overview);

      const charts = [];
      if (stats.total) {
        charts.push({
          type: "doughnut", name: machineText("Công việc theo trạng thái", "Tasks by status"),
          from: [4, chartRow], to: [5, chartRow + chartRows - 1],
          labels: statuses.map(([, label]) => label), values: statuses.map(([key]) => stats[key]), colors: statuses.map(([key]) => REPORT_COLORS[key]),
          // Bốn trạng thái nằm cách dòng nên liệt kê từng ô.
          labelRef: `(${statuses.map((_, index) => `${REPORT_OVERVIEW_NAME}!$C$${chartRow + 2 + index * 2}`).join(",")})`,
          valueRef: `(${statuses.map((_, index) => `${REPORT_OVERVIEW_NAME}!$D$${chartRow + 2 + index * 2}`).join(",")})`,
        }, {
          type: "bar", name: machineText("Tiến độ theo hạng mục", "Progress by category"),
          from: [5, chartRow], to: [columns.length + 1, chartRow + chartRows - 1],
          labels: report.categories.map((item) => item.label), values: report.categories.map((item) => item.stats.percent / 100),
          colors: report.categories.map((item) => REPORT_DEPARTMENT_COLORS[report.departments.findIndex((dept) => dept.key === item.departmentKey)]),
          labelRef: combined ? `${REPORT_OVERVIEW_NAME}!$E$${categoryFirst}:$E$${categoryLast}` : `${REPORT_OVERVIEW_NAME}!$C$${categoryFirst}:$C$${categoryLast}`,
          valueRef: `${REPORT_OVERVIEW_NAME}!$G$${categoryFirst}:$G$${categoryLast}`,
        });
      }
      return charts;
    },
  };
}

/* ===================== BIỂU ĐỒ ===================== */
const reportXml = (value) => reportText(value).replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[char]));

function reportChartXml(chart) {
  const solid = (color) => `<a:solidFill><a:srgbClr val="${color}"/></a:solidFill>`;
  const textStyle = (size, color, bold = 0) => `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${size}" b="${bold}">${solid(color)}<a:latin typeface="${REPORT_FONT}"/></a:defRPr></a:pPr><a:endParaRPr lang="en-US"/></a:p></c:txPr>`;
  const points = (values) => `<c:ptCount val="${values.length}"/>${values.map((value, index) => `<c:pt idx="${index}"><c:v>${reportXml(value)}</c:v></c:pt>`).join("")}`;
  const bar = chart.type === "bar";
  const colors = chart.colors.map((color, index) => `<c:dPt><c:idx val="${index}"/>${bar ? '<c:invertIfNegative val="0"/>' : ""}<c:bubble3D val="0"/><c:spPr>${solid(color)}${bar ? "" : `<a:ln w="19050">${solid("FFFFFF")}</a:ln>`}</c:spPr></c:dPt>`).join("");
  const labelFlags = (percent) => `<c:showLegendKey val="0"/><c:showVal val="${percent ? 0 : 1}"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="${percent ? 1 : 0}"/><c:showBubbleSize val="0"/>`;
  // Lát bằng 0 không ghi nhãn, tránh "0%" đè lên các lát khác.
  const labels = bar
    ? `<c:dLbls><c:numFmt formatCode="0%" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${textStyle(900, REPORT_COLORS.ink, 1)}<c:dLblPos val="outEnd"/>${labelFlags(false)}</c:dLbls>`
    : `<c:dLbls>${chart.values.map((value, index) => value ? "" : `<c:dLbl><c:idx val="${index}"/><c:delete val="1"/></c:dLbl>`).join("")}<c:numFmt formatCode="0%" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${textStyle(900, "FFFFFF", 1)}${labelFlags(true)}<c:showLeaderLines val="0"/></c:dLbls>`;
  const series = `<c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:v>${reportXml(chart.name)}</c:v></c:tx>${bar ? '<c:invertIfNegative val="0"/>' : ""}${colors}${labels}
    <c:cat><c:strRef><c:f>${reportXml(chart.labelRef)}</c:f><c:strCache>${points(chart.labels)}</c:strCache></c:strRef></c:cat>
    <c:val><c:numRef><c:f>${reportXml(chart.valueRef)}</c:f><c:numCache><c:formatCode>General</c:formatCode>${points(chart.values)}</c:numCache></c:numRef></c:val></c:ser>`;
  const plot = bar
    ? `<c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="0"/>${series}<c:gapWidth val="45"/><c:axId val="111"/><c:axId val="112"/></c:barChart>
      <c:catAx><c:axId val="111"/><c:scaling><c:orientation val="maxMin"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:spPr><a:ln w="9525">${solid(REPORT_COLORS.line)}</a:ln></c:spPr>${textStyle(900, REPORT_COLORS.ink)}<c:crossAx val="112"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:tickLblSkip val="1"/><c:noMultiLvlLbl val="1"/></c:catAx>
      <c:valAx><c:axId val="112"/><c:scaling><c:orientation val="minMax"/><c:max val="1"/><c:min val="0"/></c:scaling><c:delete val="1"/><c:axPos val="t"/><c:numFmt formatCode="0%" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="111"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>`
    : `<c:doughnutChart><c:varyColors val="1"/>${series}<c:firstSliceAng val="0"/><c:holeSize val="58"/></c:doughnutChart>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:roundedCorners val="0"/><c:chart><c:autoTitleDeleted val="1"/><c:plotArea><c:layout/>${plot}</c:plotArea><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr></c:chartSpace>`;
}

// Thêm biểu đồ vào Overview (luôn là sheet đầu tiên) và đổi link giữa các sheet thành link nội bộ của Excel.
async function finishReportFile(buffer, charts) {
  const zip = await JSZip.loadAsync(buffer);
  const write = (path, xml) => zip.file(path, xml, { createFolders: false });
  for (const path of Object.keys(zip.files).filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name))) {
    const relsPath = path.replace("worksheets/", "worksheets/_rels/") + ".rels";
    if (!zip.file(relsPath)) continue;
    const xml = await zip.file(path).async("string");
    const rels = await zip.file(relsPath).async("string");
    write(path, xml.replace(/<hyperlink [^>]*>/g, (tag) => tag.replace(/ r:id="[^"]*"/, "")));
    write(relsPath, rels.replace(/<Relationship [^>]*relationships\/hyperlink"[^>]*\/>/g, ""));
  }
  if (charts.length) {
    const sheetRels = await zip.file("xl/worksheets/_rels/sheet1.xml.rels").async("string");
    const drawing = sheetRels.match(/drawings\/(drawing\d+)\.xml/)[1];
    const drawingPath = `xl/drawings/${drawing}.xml`;
    const drawingRelsPath = `xl/drawings/_rels/${drawing}.xml.rels`;
    const marker = (name, [column, row]) => `<xdr:${name}><xdr:col>${column}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:${name}>`;
    const anchors = charts.map((chart, index) => `<xdr:twoCellAnchor>${marker("from", chart.from)}${marker("to", chart.to)}<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${100 + index}" name="${reportXml(chart.name)}" descr="${reportXml(chart.name)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rIdChart${index + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`).join("");
    const edit = async (path, end, extra) => {
      const xml = await zip.file(path).async("string");
      write(path, xml.replace(end, () => extra + end));
    };
    await edit(drawingPath, "</xdr:wsDr>", anchors.replaceAll(' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"', "")
      .replaceAll("<xdr:graphicFrame ", '<xdr:graphicFrame xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '));
    await edit(drawingRelsPath, "</Relationships>", charts.map((_, index) =>
      `<Relationship Id="rIdChart${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${index + 1}.xml"/>`).join(""));
    await edit("[Content_Types].xml", "</Types>", charts.map((_, index) =>
      `<Override PartName="/xl/charts/chart${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`).join(""));
    charts.forEach((chart, index) => write(`xl/charts/chart${index + 1}.xml`, reportChartXml(chart)));
  }
  return zip.generateAsync({ type: "blob", compression: "DEFLATE",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

async function buildReportFile(report) {
  await loadReportLibraries();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Task Working Tazmo Việt Nam";
  workbook.created = new Date();
  // Excel tính lại công thức khi mở file.
  workbook.calcProperties.fullCalcOnLoad = true;
  const logo = workbook.addImage({ base64: REPORT_LOGO.base64, extension: "png" });
  const overview = report.withOverview ? addReportOverviewSheet(workbook, report, logo) : null;
  const refs = report.machines.map((machine) => addReportMachineSheet(workbook, report, machine, logo, Boolean(overview)));
  const charts = overview ? overview.fill(refs) : [];
  return finishReportFile(await workbook.xlsx.writeBuffer(), charts);
}
