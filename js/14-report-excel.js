/* =====================================================================
   14-report-excel.js — Điền số liệu vào file mẫu báo cáo tiến độ của khách
   File mẫu nằm ở templates/report-template.js. Chỉ sửa XML của ô nên giữ nguyên định dạng, công thức và khung ký duyệt.
   ===================================================================== */

// Đường dẫn tương đối nên chạy được cả khi mở index.html trực tiếp từ máy. Chỉ nạp khi xuất report lần đầu.
const REPORT_GANTT_SUFFIX = "工程表";
const REPORT_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REPORT_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const REPORT_TYPE = "application/vnd.openxmlformats-officedocument.";

// Sheet 工程表: dòng kế hoạch (dòng thực tế nằm ngay dưới) → các dòng của sheet báo cáo. Ngày lấy theo dòng đầu, % là trung bình của các dòng.
const REPORT_GANTT_ROWS = {
  6: [11, 12, 13, 14, 15, 16, 17], 10: [19, 20, 21, 22], 14: [25], 16: [26], 18: [24], 20: [29], 26: [30],
  32: [33], 34: [34], 38: [35], 40: [39], 42: [43], 44: [43], 46: [49], 48: [51],
};
// File mẫu ẩn 61 cột đầu của lịch, cột đầu tiên nhìn thấy là ngày 1 của một tháng.
const REPORT_GANTT_HIDDEN_DAYS = 61;
const REPORT_GANTT_FIRST_COLUMN = 6;

let reportTemplate = null;

function loadReportScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = () => { script.remove(); reject(new Error("Không nạp được " + src)); };
    document.head.append(script);
  });
}

async function loadReportLibraries() {
  if (reportTemplate) return;
  await Promise.all(["js/vendor/jszip.min.js", "templates/report-template.js"].map(loadReportScript));
  const zip = await JSZip.loadAsync(REPORT_TEMPLATE, { base64: true });
  const names = ["main", "gantt", "drawing", "styles", "theme"];
  const files = await Promise.all(names.map((name) => zip.file(name + ".xml").async("string")));
  const template = Object.fromEntries(names.map((name, index) => [name, files[index]]));
  const { xml, wrapOffset } = addReportWrapStyles(template.styles);
  reportTemplate = { ...template, styles: xml, wrapOffset };
}

/* ===================== GHI Ô ===================== */
// Bỏ ký tự điều khiển (không hợp lệ trong XML) và cắt theo giới hạn 32767 ký tự của một ô.
function reportText(value) {
  return String(value ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").slice(0, 32000);
}
const reportXml = (value) => reportText(value).replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[char]));

// Excel lưu ngày bằng số ngày tính từ 1899-12-30.
const reportSerial = (date) => Date.parse(date + "T00:00:00Z") / 86400000 + 25569;
const reportColumn = (letters) => [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0);

function reportValueXml(value, formula = "") {
  if (typeof value === "number") return ["", `${formula}<v>${value}</v>`];
  return formula ? [' t="str"', `${formula}<v>${reportXml(value)}</v>`] : [' t="inlineStr"', `<is><t xml:space="preserve">${reportXml(value)}</t></is>`];
}

// valueOf(cột, dòng) trả về undefined thì giữ nguyên ô. Ô có công thức giữ công thức, chỉ thay kết quả lưu sẵn (Excel ở Protected View chưa tính lại).
function fillReportCells(xml, valueOf) {
  return xml.replace(/<c r="([A-Z]+)(\d+)"( s="\d+")?[^>]*?(?:\/>|>(.*?)<\/c>)/g, (cell, column, row, style = "", content = "") => {
    const value = valueOf(column, Number(row));
    if (value === undefined) return cell;
    const formula = content.match(/<f[^>]*\/>|<f.*?<\/f>/)?.[0] || "";
    const [type, inner] = reportValueXml(value, formula);
    return `<c r="${column}${row}"${style}${type}>${inner}</c>`;
  });
}

/* ---- Cột 問題点 (ô gộp G:J) ----
   Excel không tự giãn dòng của ô gộp, nên tự ước lượng số dòng chữ rồi đặt chiều cao. */
const REPORT_NOTE_WIDTH = 38;        // số ký tự nửa góc vừa một dòng của G:J
const REPORT_NOTE_LINE_HEIGHT = 13.5; // point, cho chữ cỡ 11
const REPORT_MAX_ROW_HEIGHT = 409;   // giới hạn của Excel
const reportTextWidth = (text) => [...text].reduce((sum, char) => sum + (/[\u1100-\u11ff\u2e80-\ud7af\uf900-\ufaff\uff00-\uff60\uffe0-\uffe6]/.test(char) ? 2 : 1), 0);

function reportLineCount(text) {
  return text.split("\n").reduce((total, line) => {
    let lines = 1;
    let used = 0;
    for (const word of line.split(/(?<=\s)/)) {
      const width = reportTextWidth(word);
      if (used && used + width > REPORT_NOTE_WIDTH) { lines += 1; used = 0; }
      used += width;
      if (used > REPORT_NOTE_WIDTH) { lines += Math.ceil(used / REPORT_NOTE_WIDTH) - 1; used = used % REPORT_NOTE_WIDTH || REPORT_NOTE_WIDTH; }
    }
    return total + lines;
  }, 0);
}

// Thêm vào styles.xml bản xuống dòng của mọi định dạng ô: định dạng số n có bản xuống dòng là n + wrapOffset.
function addReportWrapStyles(styles) {
  let wrapOffset = 0;
  const xml = styles.replace(/<cellXfs count="\d+">(.*?)<\/cellXfs>/s, (_, list) => {
    const formats = list.match(/<xf [^>]*?\/>|<xf .*?<\/xf>/gs);
    wrapOffset = formats.length;
    const wrapped = formats.map((format) => {
      const [, attributes, inner = ""] = format.match(/^<xf ([^>]*?)(?:\/>|>(.*)<\/xf>)$/s);
      const alignment = (inner.match(/<alignment([^>]*?)\/>/)?.[1] || "").replace(/ (?:wrapText|vertical|shrinkToFit)="[^"]*"/g, "");
      return `<xf ${attributes.replace(/ ?applyAlignment="[^"]*"/, "")} applyAlignment="1"><alignment${alignment} vertical="center" wrapText="1"/>${
        inner.replace(/<alignment[^>]*?\/>/, "")}</xf>`;
    });
    return `<cellXfs count="${formats.length * 2}">${formats.join("")}${wrapped.join("")}</cellXfs>`;
  });
  return { xml, wrapOffset };
}

function fitReportNotes(xml, rows) {
  let grown = false;
  for (const [row, { notes }] of Object.entries(rows)) {
    if (!notes) continue;
    xml = xml.replace(new RegExp(`(<c r="G${row}" s=")(\\d+)"`), (_, start, style) => `${start}${Number(style) + reportTemplate.wrapOffset}"`);
    const needed = Math.min(REPORT_MAX_ROW_HEIGHT, reportLineCount(notes) * REPORT_NOTE_LINE_HEIGHT + 2);
    xml = xml.replace(new RegExp(`<row r="${row}"[^>]*>`), (tag) => {
      if (Number(tag.match(/ ht="([^"]*)"/)?.[1] || 0) >= needed) return tag;
      grown = true;
      return tag.replace(/ (?:ht|customHeight)="[^"]*"/g, "").replace(">", ` ht="${needed}" customHeight="1">`);
    });
  }
  // Dòng cao thêm thì thu nhỏ khi in để sheet vẫn nằm trên một trang.
  if (!grown) return xml;
  return xml.replace(/<sheetPr>/, '<sheetPr><pageSetUpPr fitToPage="1"/>').replace(/(<worksheet[^>]*>)(?!<sheetPr)/, '$1<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>')
    .replace(/(<pageSetup [^>]*?) scale="\d+"/, '$1 fitToWidth="1" fitToHeight="1"');
}

// Dòng không dùng được loại khỏi định dạng có điều kiện tô đỏ dòng thiếu ngày của file mẫu.
function skipReportWarnings(xml, rows) {
  if (!rows.length) return xml;
  return xml.replace(/<formula>(OR\(\$C11="".*?)<\/formula>/, (_, formula) =>
    `<formula>AND(${rows.map((row) => `ROW()&lt;&gt;${row}`).join(",")},${formula})</formula>`);
}

/* ===================== HAI SHEET CỦA MỘT MÁY ===================== */
function reportMainSheet(machine, today) {
  const [year, month, day] = today.split("-");
  const cells = {
    A2: "設備名： " + machine.name,
    // Còn "FT-" hoặc còn "/" trống thì định dạng có điều kiện của file mẫu tô đỏ để người dùng nhập.
    A4: machine.facility || "FT-",
    G5: `管理週　　WW　　'${year.slice(2)}年　　/　　～　　/　`,
    M5: `報告日　'${year.slice(2)}年 ${Number(month)}月${Number(day)}日`,
  };
  for (const [row, item] of Object.entries(machine.rows)) {
    if (item.start) cells["C" + row] = reportSerial(item.start);
    if (item.end) cells["D" + row] = reportSerial(item.end);
    if (item.symbol) cells["E" + row] = item.symbol;
    if (item.percent !== null) cells["F" + row] = item.percent / 100;
    if (item.notes) cells["G" + row] = item.notes;
  }
  const sheet = fillReportCells(reportTemplate.main.replace("{{TODAY}}", reportSerial(today)), (column, row) => cells[column + row]);
  return fitReportNotes(skipReportWarnings(sheet, machine.unusedRows), machine.rows);
}

function reportGanttSheet(machine, today) {
  const dates = Object.values(machine.rows).flatMap((item) => [item.start, item.end]).filter(Boolean).sort();
  const first = reportSerial((dates[0] || today).slice(0, 8) + "01") - REPORT_GANTT_HIDDEN_DAYS;
  const now = reportSerial(today);
  const month = (serial) => new Date((serial - 25569) * 86400000).getUTCMonth() + 1 + "月";
  const cells = { B3: machine.name };
  for (const [key, sources] of Object.entries(REPORT_GANTT_ROWS)) {
    const row = Number(key);
    const plan = machine.rows[sources[0]] || {};
    const start = plan.start ? reportSerial(plan.start) : 0;
    const end = plan.end ? reportSerial(plan.end) : 0;
    const percents = sources.map((source) => machine.rows[source]?.percent ?? null).filter((percent) => percent !== null);
    const percent = percents.length ? Math.floor(percents.reduce((sum, value) => sum + value, 0) / percents.length) : null;
    cells["C" + row] = start;
    cells["D" + row] = end;
    cells["E" + row] = percent === null ? "" : percent / 100;
    cells["C" + (row + 1)] = start;
    // Web không lưu ngày hoàn thành thực tế: việc xong lấy ngày kế hoạch (không quá ngày báo cáo), việc đang làm lấy ngày báo cáo, chưa làm thì để trống.
    if (percent) cells["D" + (row + 1)] = percent === 100 && end ? Math.min(end, now) : now;
  }
  return fillReportCells(reportTemplate.gantt.replaceAll("{{SHEET}}", reportXml(machine.sheetName)), (column, row) => {
    if (row < 3 || row > 5 || column.length === 1 && column < "F") return cells[column + row];
    const serial = first + reportColumn(column) - REPORT_GANTT_FIRST_COLUMN;
    if (row > 3) return serial;
    return column === "F" || month(serial) !== month(serial - 1) ? month(serial) : "";
  });
}

/* ===================== ĐÓNG GÓI FILE XLSX ===================== */
// machines: [{ name, facility, sheetName, rows, unusedRows }]. Mỗi máy hai sheet: <Số PO> và <Số PO>工程表.
async function buildReportFile({ machines, today }) {
  const zip = new JSZip();
  const sheets = machines.flatMap((machine) => [machine.sheetName, machine.sheetName + REPORT_GANTT_SUFFIX]);
  const relationships = (list) => `${REPORT_XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${
    list.map(([type, target], index) => `<Relationship Id="rId${index + 1}" Type="${type}" Target="${target}"/>`).join("")}</Relationships>`;
  const names = [];
  machines.forEach((machine, index) => {
    const main = index * 2 + 1;
    const quoted = `'${reportXml(machine.sheetName)}'!`;
    names.push(`<definedName name="_xlnm._FilterDatabase" localSheetId="${main}" hidden="1">'${reportXml(machine.sheetName + REPORT_GANTT_SUFFIX)}'!$B$5:$B$49</definedName>`,
      `<definedName name="_xlnm.Print_Area" localSheetId="${main - 1}">${quoted}$A$1:$S$54</definedName>`);
    const sheet = reportMainSheet(machine, today);
    zip.file(`xl/worksheets/sheet${main}.xml`, index ? sheet : sheet.replace("<sheetView ", '<sheetView tabSelected="1" '));
    zip.file(`xl/worksheets/_rels/sheet${main}.xml.rels`, relationships([[REPORT_REL + "/drawing", `../drawings/drawing${index + 1}.xml`]]));
    zip.file(`xl/worksheets/sheet${main + 1}.xml`, reportGanttSheet(machine, today));
    zip.file(`xl/drawings/drawing${index + 1}.xml`, reportTemplate.drawing);
  });
  zip.file("xl/styles.xml", reportTemplate.styles);
  zip.file("xl/theme/theme1.xml", reportTemplate.theme);
  zip.file("xl/workbook.xml", `${REPORT_XML}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REPORT_REL}"><fileVersion appName="xl" lastEdited="7" lowestEdited="5" rupBuild="29127"/><bookViews><workbookView tabRatio="699"/></bookViews><sheets>${
    sheets.map((name, index) => `<sheet name="${reportXml(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join("")
  }</sheets><definedNames>${names.join("")}</definedNames><calcPr calcId="181029" fullCalcOnLoad="1"/></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", relationships([...sheets.map((_, index) => [REPORT_REL + "/worksheet", `worksheets/sheet${index + 1}.xml`]),
    [REPORT_REL + "/styles", "styles.xml"], [REPORT_REL + "/theme", "theme/theme1.xml"]]));
  zip.file("_rels/.rels", relationships([[REPORT_REL + "/officeDocument", "xl/workbook.xml"]]));
  const parts = [["/xl/workbook.xml", REPORT_TYPE + "spreadsheetml.sheet.main+xml"], ["/xl/styles.xml", REPORT_TYPE + "spreadsheetml.styles+xml"],
    ["/xl/theme/theme1.xml", REPORT_TYPE + "theme+xml"],
    ...sheets.map((_, index) => [`/xl/worksheets/sheet${index + 1}.xml`, REPORT_TYPE + "spreadsheetml.worksheet+xml"]),
    ...machines.map((_, index) => [`/xl/drawings/drawing${index + 1}.xml`, REPORT_TYPE + "drawing+xml"])];
  zip.file("[Content_Types].xml", `${REPORT_XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${
    parts.map(([name, type]) => `<Override PartName="${name}" ContentType="${type}"/>`).join("")}</Types>`);
  return zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 },
    mimeType: REPORT_TYPE + "spreadsheetml.sheet" });
}
