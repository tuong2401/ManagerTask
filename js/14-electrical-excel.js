/* =====================================================================
   14-electrical-excel.js — Xuất tab Tính toán điện ra template điện JP-VN của công ty
   Chỉ ghi ô nhập và kết quả lưu sẵn của ô công thức (Excel ở Protected View chưa tính lại), giữ nguyên
   công thức và định dạng. Thêm một sheet 計算まとめ_TongHop cho phần template không có chỗ: kVA, dòng rò
   tính từ catalog, số đo thông mạch PE và điện trở cọc đất.
   ===================================================================== */

const CALC_SHEETS = { info: 2, leak: 3, log: 4, heat: 5, ac: 7, check: 10 }; // số của file sheetN.xml trong template
const CALC_SUMMARY_SHEET = "計算まとめ_TongHop";
const CALC_HEAT_SHEET = "盤内発熱_NhietTu";
const CALC_EXCEL_SYSTEMS = { "1P": "単相 / 1P", "3P3W": "3相3線 / 3P3W", "3P4W": "3相4線 / 3P4W" };
const CALC_EXCEL_GROUNDINGS = { Y: "Y結線(中性点接地) / Y nối đất trung tính", delta1: "デルタ(1相接地) / Delta nối đất 1 pha",
  delta0: "デルタ(非接地) / Delta không nối đất", unknown: "不明 / Chưa rõ" };
const CALC_EXCEL_TRIPS = { yes: "動作 / Nhảy", no: "動作せず / Không nhảy" };
const CALC_EXCEL_PLACES = { shop: "工場 / Xưởng", site: "据付先 / Nơi lắp đặt" };
const CALC_EXCEL_METHODS = { three: "3極法 / 3 cực", clamp: "クランプ式 / Kẹp đo vòng", two: "2極法 / 2 cực" };
const CALC_EXCEL_NONE = "未入力 / Chưa nhập";
const CALC_EXCEL_MISSING = "未入力あり / Thiếu dữ liệu";
const CALC_EXCEL_UNMEASURED = "未測定 / Chưa đo";

const calcExcelName = (name) => name || "(名称未入力 / Chưa đặt tên)";
const calcExcelNote = (...parts) => parts.filter(Boolean).join(" ") || undefined;

/* ===================== CÁC SHEET CỦA TEMPLATE ===================== */
// Mỗi hàm trả về { ô: giá trị }. Ô có công thức chỉ được thay kết quả lưu sẵn.
function calcInfoCells(machine, { common }, today) {
  const codes = [machineFaCode(machine), machineFtCode(machine)].filter(Boolean).join(" / ");
  return { B4: codes || machine.name, B5: machine.name, B6: common.designer, B7: reportSerial(today), B8: common.voltage, B9: CALC_EXCEL_SYSTEMS[common.system],
    B10: CALC_EXCEL_GROUNDINGS[common.grounding], B11: common.groundPoint, B12: common.frequency, B13: common.measuredVoltage, B14: groundVoltage(common) ?? 0,
    B15: common.elbMa, B16: common.elbA, B17: calcDefault(common, "leakTarget") / 100, B18: calcDefault(common, "leakLimit") / 100, B19: calcDefault(common, "earthLimit") };
}

function calcAcCells({ common }, power) {
  const cells = {};
  power.rows.forEach(({ row, amps, total, complete }, index) => {
    const line = 5 + index;
    Object.assign(cells, { ["B" + line]: calcExcelName(row.name), ["C" + line]: row.model, ["D" + line]: quantityOf(row), ["E" + line]: row.phase ? row.phase === "3P" ? 3 : 1 : undefined,
      ["F" + line]: loadVoltage(row, common), ["G" + line]: row.watts, ["H" + line]: row.pf, ["I" + line]: row.amps, ["J" + line]: amps ?? "", ["K" + line]: row.phase,
      ["L" + line]: usageOf(row), ["M" + line]: total ?? "", ["N" + line]: calcExcelNote(row.notes, !complete && "データ不足 / Chưa đủ số liệu") });
  });
  Object.values(power.phases).forEach((value, index) => { cells["F" + (37 + index)] = value; });
  Object.values(power.lines).forEach((value, index) => { cells["F" + (42 + index)] = value; });
  return Object.assign(cells, { F45: power.max, F46: calcDefault(common, "cbFactor"), F47: power.required, F49: power.watts, F50: power.max ? power.imbalance : "",
    F48: power.required ? power.recommended ?? "範囲外 / Ngoài dải" : "" });
}

function calcHeatVerdict(item) {
  if (!item.hasInputs || !item.devices.length) return CALC_EXCEL_NONE;
  if (item.missing.length) return CALC_EXCEL_MISSING;
  if (item.delta <= 0) return "NG 条件見直し / Xem lại điều kiện";
  return item.excess ? "注意 ファン必要 / Cần quạt" : "OK 自然放熱で可 / Tự làm mát đủ";
}

function calcHeatCells(item) {
  const { box, faces, factors, devices, fans } = item;
  const verdict = calcHeatVerdict(item);
  const cells = { A1: "制御盤 発熱・冷却ファン計算 / Tính nhiệt tủ điều khiển & chọn quạt tản nhiệt : " + calcExcelName(box.name),
    B6: box.w, B7: box.h, B8: box.d, B9: box.ta, B10: box.ti, B11: calcDefault(box, "k"), B14: calcDefault(box, "safety"), B15: calcDefault(box, "fanFactor"),
    B16: (box.ti ?? 0) - (box.ta ?? 0), D24: item.area, I58: item.heat, B63: item.heat, B64: item.design, B65: item.natural, B66: item.excess,
    B67: item.passive ?? "", B68: item.airflow ?? "", B69: item.ratedFlow === null ? "" : item.ratedFlow * 60, B70: item.ratedFlow ?? "", B71: verdict };
  faces.forEach((face, index) => Object.assign(cells, { ["B" + (20 + index)]: face, ["C" + (20 + index)]: factors[index], ["D" + (20 + index)]: face * factors[index] }));
  devices.forEach(({ row, heat, total }, index) => {
    const line = 28 + index;
    const supply = row.method === "supply";
    const estimated = isEstimatedHeat(row.method);
    Object.assign(cells, { ["A" + line]: calcExcelName(row.name), ["B" + line]: row.model, ["C" + line]: quantityOf(row), ["D" + line]: supply ? undefined : heat ?? undefined,
      ["E" + line]: supply ? row.value : undefined, ["F" + line]: supply && isNumber(row.extra) ? row.extra / 100 : undefined, ["G" + line]: usageOf(row),
      ["H" + line]: heat ?? "", ["I" + line]: total ?? "",
      ["J" + line]: calcExcelNote(row.notes, estimated && heat !== null && "推定値 / Ước tính theo bảng OHM", heat === null && "発熱データなし / Chưa có số liệu nhiệt") });
  });
  fans.forEach(({ row, flow, effective, temperature }, index) => {
    const line = 75 + index;
    Object.assign(cells, { ["A" + line]: calcExcelName(row.model), ["B" + line]: row.flow, ["C" + line]: quantityOf(row), ["D" + line]: flow ?? "", ["E" + line]: effective ?? "", ["F" + line]: temperature ?? "",
      ["G" + line]: temperature === null ? "" : verdict.startsWith("未入力") ? verdict : temperature <= box.ti ? "OK" : "NG", ["H" + line]: row.notes });
  });
  return cells;
}

function calcLeakVerdict({ measured, elb, target, limit }) {
  if (measured === null || !elb) return CALC_EXCEL_UNMEASURED;
  return measured <= target ? "OK / Đạt" : measured < limit ? "注意 / Chú ý" : "NG / Không đạt";
}

function calcLeakCells(machine, { common, leak }, result) {
  const { measured, elb, trips } = result;
  const phase = common.system === "1P" ? undefined : "3P";
  return { A5: 1, B5: machine.name, C5: machine.model, D5: phase, E5: 1, F5: common.voltage, G5: measured ?? undefined, H5: leak.meter, H6: leak.meter2,
    J5: calcExcelNote(leak.notes, trips.length && "ELB動作あり / ELB đã nhảy khi đo: " + calcList(trips, "setup")),
    F9: measured ?? 0, F10: common.elbMa ?? 0, F11: elb ? (measured ?? 0) / elb : "", F12: result.target ?? 0, F13: result.limit ?? 0, F14: calcLeakVerdict(result) };
}

function calcLogCells({ log, elb }) {
  return Object.assign({}, ...log.map((row, index) => {
    const line = 5 + index;
    return { ["A" + line]: String.fromCharCode(65 + index), ["B" + line]: row.setup, ["C" + line]: row.condition, ["D" + line]: row.point, ["E" + line]: row.meter, ["F" + line]: row.ma,
      ["G" + line]: elb && isNumber(row.ma) ? row.ma / elb : "", ["H" + line]: CALC_EXCEL_TRIPS[row.tripped], ["I" + line]: row.date && reportSerial(row.date), ["J" + line]: row.notes };
  }));
}

// Mục 5 điện trở đất, 6 thông mạch PE, 9 dòng rò trước ELB. Chưa đủ căn cứ thì ghi 未確認.
function calcCheckCells({ common, bond }, { leak, ground, heat }) {
  const { earth, bonding } = ground;
  const verdict = { ok: "OK", ng: "NG" };
  const lastDate = earth.records.map(({ row }) => row.date).filter(Boolean).sort().at(-1);
  const cells = { E9: `≤ ${calcDefault(common, "earthLimit")} Ω`, E12: "≥ 1 MΩ", E13: `≤ ${(leak.target ?? 0).toFixed(1)} mA`, E17: `≤ ${heat.boxes[0]?.box.ti ?? ""} °C`, E19: "≤ 2.0%" };
  if (earth.records.length) {
    Object.assign(cells, { F9: earth.records.map(({ row }) => `${row.ohm ?? "?"} Ω (${(CALC_EXCEL_PLACES[row.place] || "?").split(" / ").at(-1)})`).join(", "),
      G9: verdict[earth.status] || "未確認", H9: lastDate && reportSerial(lastDate),
      I9: earth.status === "ng" || earth.siteMeasured ? undefined : "据付先で再測定 / Đo lại tại nơi lắp đặt" });
  }
  if (bonding.points.length) {
    Object.assign(cells, { F10: bonding.max === null ? undefined : `最大 / Lớn nhất ${bonding.max} mΩ`, G10: verdict[bonding.status] || "未確認", H10: bond.date && reportSerial(bond.date),
      I10: calcExcelNote(bond.person, bonding.limit === null && "判定基準なし / Chưa có giới hạn") });
  }
  if (leak.measured !== null) {
    Object.assign(cells, { F13: `${leak.measured} mA`, G13: verdict[leak.status] || "未確認", I13: leak.trips.length ? "ELB動作あり / ELB đã nhảy khi đo" : leak.status === "warn" ? "注意 / Vượt mục tiêu thiết kế" : undefined });
  }
  return cells;
}

/* ===================== SHEET TỔNG HỢP ===================== */
// Chỉ số định dạng có sẵn trong styles.xml của template.
const CALC_STYLE = { title: 1, note: 2, band: 3, header: 12, label: 6, input: 5, inputNumber: 18, inputPercent: 35, inputDate: 29, number: 21, verdict: 38 };

function calcSummarySheet(machine, data, result, heatNames) {
  const { power, heat, leak, ground } = result;
  const { bonding, earth } = ground;
  const rows = [];
  // cells: [giá trị, định dạng, công thức]; bỏ trống thì không có ô.
  const add = (cells = [], height) => { rows.push({ cells, height }); return rows.length; };
  const heading = (text) => { add(); return add(Array.from({ length: 9 }, (_, index) => [index ? "" : text, CALC_STYLE.band])); };
  const header = (labels) => add(labels.map((label) => [label, CALC_STYLE.header]), 32);
  const S = CALC_STYLE;

  add([["計算まとめ / Tổng hợp tính toán và số đo", S.title]], 18);
  add([["テンプレートに欄がない項目を追加したシート。黄色セル=入力。/ Sheet bổ sung cho phần template không có chỗ. Ô vàng = nhập liệu.", S.note]]);
  add([[`装置名 / Tên máy: ${machine.name}`, S.note]]);
  heading("1. 結果 / Kết quả");
  header(["項目\nHạng mục", "値\nGiá trị", "単位\nĐơn vị", "判定\nKết luận", "備考\nGhi chú"]);
  const summaryStart = rows.length;

  // Vị trí các bảng phía dưới phải biết trước để viết công thức của phần kết quả.
  const summaryCount = 6 + heat.boxes.length;
  const leakFirst = summaryStart + summaryCount + 4;
  const leakLast = leakFirst + Math.max(leak.rows.length, 1) - 1;
  const peLimitRow = leakLast + 3;
  const peFirst = peLimitRow + 2;
  const peLast = peFirst + Math.max(bonding.points.length, 1) - 1;
  const earthLimitRow = peLast + 3;
  const earthFirst = earthLimitRow + 2;
  const earthLast = earthFirst + Math.max(earth.records.length, 1) - 1;
  const range = (column, first, last) => `$${column}$${first}:$${column}$${last}`;
  const AC = "AC電源_NguonAC!";
  const INFO = "基本情報_ThongTin!";
  const item = (label, value, unit, verdict, note, formula, verdictFormula) =>
    add([[label, S.label], [value, S.number, formula], [unit, S.label], [verdict, S.verdict, verdictFormula], [note, S.label]], 32);

  const acMissing = `SUMPRODUCT((${AC}$B$5:$B$34<>"")*(${AC}$M$5:$M$34=""))+SUMPRODUCT((${AC}$B$5:$B$34<>"")*(${AC}$K$5:$K$34=""))`;
  item("総消費電力 (機器ごとの kVA 合計)\nTổng công suất (cộng kVA từng thiết bị)", power.kva, "kVA", "", "図面1ページ目に記入 / Ghi vào trang 1 bản vẽ",
    `SUMPRODUCT(${AC}$M$5:$M$34,${AC}$F$5:$F$34,1+(${AC}$E$5:$E$34=3)*(SQRT(3)-1))/1000`);
  const powerVerdicts = { none: CALC_EXCEL_NONE, missing: power.missing.length ? CALC_EXCEL_MISSING : CALC_EXCEL_NONE, ok: "OK / Đạt", warn: "注意 / Dưới hệ số an toàn", ng: "NG / Không đạt" };
  item("最大線電流\nDòng dây lớn nhất", power.max, "A", powerVerdicts[power.status],
    `ELB ${data.common.elbA ?? "?"} A, 必要 / cần ≥ ${calcNumber(power.required, 1)} A. 単相負荷の算術和 / Cộng số học tải 1 pha (xấu nhất)`, `${AC}F45`,
    `IF(COUNTA(${AC}$B$5:$B$34)=0,"${CALC_EXCEL_NONE}",IF(${acMissing}>0,"${CALC_EXCEL_MISSING}",IF(${INFO}B16="","${CALC_EXCEL_NONE}",IF(${AC}F45>${INFO}B16,"${powerVerdicts.ng}",IF(${AC}F47>${INFO}B16,"${powerVerdicts.warn}","${powerVerdicts.ok}")))))`);
  heat.boxes.forEach((entry, index) => {
    const sheet = `'${heatNames[index]}'!`;
    const fanVerdict = { ok: "OK ファン使用 / Đạt khi dùng quạt", ng: "NG ファン不足 / Quạt chưa đủ" };
    const base = calcHeatVerdict(entry);
    const withFan = base.startsWith("注意") && entry.fans.some((fan) => fan.status !== "missing");
    item(`盤内発熱 / Nhiệt trong tủ: ${calcExcelName(entry.box.name)}`, entry.heat, "W", withFan ? fanVerdict[entry.status] : base,
      calcExcelNote(entry.passive === null ? "" : `ファンなし / Không quạt ${calcNumber(entry.passive, 1)} °C, 許容 / cho phép ${entry.box.ti} °C.`,
        entry.cooling !== null && `盤用クーラー / Điều hòa tủ ≈ ${calcNumber(entry.cooling, 0)} W`) || "", `${sheet}I58`,
      `IF(LEFT(${sheet}B71,2)<>"注意",${sheet}B71,IF(COUNTIF(${sheet}$G$75:$G$79,"OK")>0,"${fanVerdict.ok}",IF(COUNTIF(${sheet}$G$75:$G$79,"NG")>0,"${fanVerdict.ng}",${sheet}B71)))`);
  });
  const elb = INFO + "B15";
  item("漏れ電流 計算値 (カタログ値の換算合計)\nDòng rò tính từ catalog (đã quy đổi)", leak.computed ?? 0, "mA", "設計参考 / Tham khảo thiết kế",
    leak.elb && leak.computed !== null ? `IΔn ${leak.elb} mA の ${calcNumber(leak.computed / leak.elb * 100, 1)}% / bằng ${calcNumber(leak.computed / leak.elb * 100, 1)}% IΔn` : "", `SUM(${range("G", leakFirst, leakLast)})`);
  item("漏れ電流 実測値\nDòng rò đo cả máy", leak.measured ?? "", "mA", leak.trips.length ? "NG ELB動作 / ELB đã nhảy" : calcLeakVerdict(leak),
    leak.elb ? `目安 / Mục tiêu ≤ ${calcNumber(leak.target, 1)} mA, 限度 / giới hạn < ${calcNumber(leak.limit, 1)} mA` : "", 'IF(漏れ電流_DongRo!G5="","",漏れ電流_DongRo!F9)',
    'IF(COUNTIF(測定記録_GhiDo!$H$5:$H$30,"動作 /*")>0,"NG ELB動作 / ELB đã nhảy",漏れ電流_DongRo!F14)');
  const peVerdicts = { none: CALC_EXCEL_UNMEASURED, missing: "未測定あり / Còn điểm chưa đo", ok: "OK / Đạt", ng: "NG / Không đạt" };
  const noLimit = "基準なし / Chưa có giới hạn";
  const peStatus = bonding.max === null ? "none" : bonding.limit === null ? null : bonding.status;
  item("保護接地の導通 最大値\nThông mạch PE lớn nhất", bonding.max ?? "", "mΩ", peStatus ? peVerdicts[peStatus] : noLimit, "工場で測定、電源OFF / Đo tại xưởng, đã cắt điện",
    `IF(COUNT(${range("E", peFirst, peLast)})=0,"",MAX(${range("E", peFirst, peLast)}))`,
    `IF(COUNT(${range("E", peFirst, peLast)})=0,"${peVerdicts.none}",IF($B$${peLimitRow}="","${noLimit}",IF(MAX(${range("E", peFirst, peLast)})>$B$${peLimitRow},"${peVerdicts.ng}",IF(COUNTA(${range("A", peFirst, peLast)})>COUNT(${range("E", peFirst, peLast)}),"${peVerdicts.missing}","${peVerdicts.ok}"))))`);
  const earthVerdicts = { ...peVerdicts, warn: "注意 据付先で再測定 / Đo lại tại nơi lắp" };
  const earthStatus = earth.max === null ? "none" : earth.status;
  item("接地抵抗 最大値\nĐiện trở cọc đất lớn nhất", earth.max ?? "", "Ω", earthVerdicts[earthStatus], "工場の値は据付先の証明にならない / Số đo ở xưởng không thay cho nơi lắp đặt",
    `IF(COUNT(${range("D", earthFirst, earthLast)})=0,"",MAX(${range("D", earthFirst, earthLast)}))`,
    `IF(COUNT(${range("D", earthFirst, earthLast)})=0,"${earthVerdicts.none}",IF(MAX(${range("D", earthFirst, earthLast)})>$B$${earthLimitRow},"${earthVerdicts.ng}",IF(OR(COUNTA(${range("A", earthFirst, earthLast)})>COUNT(${range("D", earthFirst, earthLast)}),COUNTA(${range("A", earthFirst, earthLast)})>COUNTA(${range("B", earthFirst, earthLast)})),"${earthVerdicts.missing}",IF(COUNTIF(${range("B", earthFirst, earthLast)},"据付先*")=0,"${earthVerdicts.warn}","${earthVerdicts.ok}"))))`);

  heading("2. 漏れ電流の計算 / Tính dòng rò từ catalog");
  header(["機器名\nTên thiết bị", "台数\nSố lượng", "漏れ電流 (mA/台)\nDòng rò", "試験電圧 (V)\nÁp thử", "試験周波数 (Hz)\nTần số thử", "換算係数\nHệ số quy đổi", "合計 (mA)\nTổng", "出典・備考\nNguồn / Ghi chú"]);
  for (const entry of leak.rows.length ? leak.rows : [null]) {
    const line = rows.length + 1;
    const row = entry?.row || {};
    add([[entry ? calcExcelName(row.name) : "", S.input], [entry ? quantityOf(row) : "", S.inputNumber], [row.ma ?? "", S.inputNumber], [row.testV ?? "", S.inputNumber], [row.testF ?? "", S.inputNumber],
      [entry?.factor ?? 1, S.number, `IF(OR(D${line}="",${INFO}B14=0),1,${INFO}B14/D${line})*IF(OR(E${line}="",${INFO}B12=""),1,${INFO}B12/E${line})`],
      [entry?.total ?? "", S.number, `IF(OR(B${line}="",C${line}=""),"",B${line}*C${line}*F${line})`], [row.notes ?? "", S.input]]);
  }
  heading("3. 保護接地の導通 / Thông mạch PE");
  add([["判定基準 / Giới hạn (mΩ)", S.label], [bonding.limit ?? "", S.inputNumber], [`試験電流 / Dòng thử: ${data.bond.current ?? "—"} A`, S.note], ["", S.note],
    [`測定器 / Thiết bị đo: ${data.bond.meter || "—"}`, S.note], ["", S.note], [`測定者 / Người đo: ${data.bond.person || "—"}, ${data.bond.date ? dateFieldText(data.bond.date) : "—"}`, S.note]]);
  header(["測定点 (主PE端子から)\nĐiểm đo (từ cực PE nguồn)", "長さ (m)\nDài", "断面積 (mm²)\nTiết diện", "理論値 (mΩ)\nLý thuyết", "測定値 (mΩ)\nSố đo", "判定\nKết luận", "備考\nGhi chú"]);
  for (const entry of bonding.points.length ? bonding.points : [null]) {
    const line = rows.length + 1;
    const row = entry?.row || {};
    const verdict = !isNumber(row.mohm) ? CALC_EXCEL_UNMEASURED : bonding.limit === null ? noLimit : row.mohm <= bonding.limit ? "OK" : "NG";
    add([[entry ? calcExcelName(row.point) : "", S.input], [row.length ?? "", S.inputNumber], [row.area ?? "", S.inputNumber],
      [entry?.theory ?? "", S.number, `IF(OR(B${line}="",C${line}=""),"",17.9*B${line}/C${line})`], [row.mohm ?? "", S.inputNumber],
      [verdict, S.verdict, `IF(E${line}="","${CALC_EXCEL_UNMEASURED}",IF($B$${peLimitRow}="","${noLimit}",IF(E${line}<=$B$${peLimitRow},"OK","NG")))`], [row.notes ?? "", S.input]]);
  }
  heading("4. 接地抵抗 / Điện trở cọc đất");
  const touch = calcDefault(data.common, "touchVoltage");
  add([["上限 / Giới hạn (Ω)", S.label], [earth.limit, S.number, `MIN(${INFO}B19,IF(${elb}="",${INFO}B19,${touch}/${elb}*1000))`],
    [`接地種別の上限と ${touch} V ÷ IΔn の小さい方 / Số nhỏ hơn giữa giới hạn loại đất và ${touch} V ÷ IΔn`, S.note]]);
  header(["接地極・位置\nCọc đất, vị trí", "測定場所\nNơi đo", "測定方法\nPhương pháp", "測定値 (Ω)\nSố đo", "判定\nKết luận", "測定器\nThiết bị đo", "日付\nNgày", "備考\nGhi chú"]);
  for (const entry of earth.records.length ? earth.records : [null]) {
    const line = rows.length + 1;
    const row = entry?.row || {};
    add([[entry ? calcExcelName(row.electrode) : "", S.input], [CALC_EXCEL_PLACES[row.place] ?? "", S.input], [CALC_EXCEL_METHODS[row.method] ?? "", S.input], [row.ohm ?? "", S.inputNumber],
      [!isNumber(row.ohm) ? CALC_EXCEL_UNMEASURED : row.ohm <= earth.limit ? "OK" : "NG", S.verdict, `IF(D${line}="","${CALC_EXCEL_UNMEASURED}",IF(D${line}<=$B$${earthLimitRow},"OK","NG"))`],
      [row.meter ?? "", S.input], [row.date ? reportSerial(row.date) : "", S.inputDate], [row.notes ?? "", S.input]]);
  }
  if (rows.length !== earthLast) throw new Error("Sai vị trí bảng trong sheet tổng hợp"); // công thức ở phần kết quả trỏ tới các dòng này

  const xml = rows.map(({ cells, height }, index) => `<row r="${index + 1}"${height ? ` ht="${height}" customHeight="1"` : ""}>${cells.map(([value, style, formula], column) => {
    const [type, inner] = value === "" && !formula ? ["", ""] : reportValueXml(value, formula ? `<f>${reportXml(formula)}</f>` : "");
    return `<c r="${String.fromCharCode(65 + column)}${index + 1}" s="${style}"${type}>${inner}</c>`;
  }).join("")}</row>`).join("");
  const verdictCells = [`D${summaryStart + 1}:D${summaryStart + summaryCount}`, `F${peFirst}:F${peLast}`, `E${earthFirst}:E${earthLast}`];
  const conditions = verdictCells.map((cells, index) => `<conditionalFormatting sqref="${cells}">${[["OK", 2], ["NG", 1], ["注意", 0]].map(([text, format], order) =>
    `<cfRule type="expression" priority="${index * 3 + order + 1}" dxfId="${format}"><formula>LEFT(${cells.split(":")[0]},2)="${text}"</formula></cfRule>`).join("")}</conditionalFormatting>`).join("");
  return `${REPORT_XML}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" tabSelected="1" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${
    [46, 20, 22, 38, 52, 26, 24, 36].map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join("")}</cols><sheetData>${xml}</sheetData>${conditions}<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`;
}

/* ===================== ĐÓNG GÓI FILE ===================== */
let electricalTemplate = null;

async function loadElectricalTemplate() {
  if (electricalTemplate) return;
  const sources = ["templates/electrical-template.js"];
  if (typeof JSZip === "undefined") sources.push("js/vendor/jszip.min.js");
  await Promise.all(sources.map(loadReportScript));
  electricalTemplate = ELECTRICAL_TEMPLATE;
}

async function buildElectricalFile(machine, data, today) {
  const result = calcElectrical(data);
  const zip = await JSZip.loadAsync(electricalTemplate, { base64: true });
  const sheetPath = (number) => `xl/worksheets/sheet${number}.xml`;
  const read = (path) => zip.file(path).async("string");
  // Ô nhập để trống: giữ ô trống của template.
  const fill = (xml, cells) => fillReportCells(xml, (column, row) => cells[column + row]);
  const write = async (key, cells) => zip.file(sheetPath(CALC_SHEETS[key]), fill(await read(sheetPath(CALC_SHEETS[key])), cells));

  await write("info", calcInfoCells(machine, data, today));
  await write("leak", calcLeakCells(machine, data, result.leak));
  await write("log", calcLogCells(result.leak));
  await write("ac", calcAcCells(data, result.power));
  await write("check", calcCheckCells(data, result));

  // Mỗi tủ một sheet nhiệt; tủ đầu tiên dùng sheet có sẵn.
  const { boxes } = result.heat;
  const heatTemplate = await read(sheetPath(CALC_SHEETS.heat));
  const heatNames = boxes.map((_, index) => index ? `${CALC_HEAT_SHEET}_${index + 1}` : CALC_HEAT_SHEET);
  const extraSheets = [];
  boxes.forEach((item, index) => {
    const number = index ? 10 + index : CALC_SHEETS.heat;
    zip.file(sheetPath(number), fill(heatTemplate, calcHeatCells(item)));
    if (index) extraSheets.push({ number, name: heatNames[index] });
  });
  const summary = 10 + Math.max(boxes.length, 1);
  zip.file(sheetPath(summary), calcSummarySheet(machine, data, result, heatNames));

  const sheetTag = (number, name) => `<sheet xmlns:r="${REPORT_REL}" name="${reportXml(name)}" sheetId="${number}" state="visible" r:id="rIdCalc${number}"/>`;
  let workbook = await read("xl/workbook.xml");
  // Sheet tổng hợp đứng sau sheet hướng dẫn và mở sẵn, nên vị trí của sheet 絶縁抵抗 (định danh Print_Titles) dịch theo.
  workbook = workbook.replace(/(<sheet [^>]*name="使い方_HuongDan"[^>]*\/>)/, (tag) => tag + sheetTag(summary, CALC_SUMMARY_SHEET))
    .replace(new RegExp(`(<sheet [^>]*name="${CALC_HEAT_SHEET}"[^>]*/>)`), (tag) => tag + extraSheets.map(({ number, name }) => sheetTag(number, name)).join(""))
    .replace(/localSheetId="(\d+)"/, (_, id) => `localSheetId="${Number(id) + 1 + extraSheets.length}"`)
    .replace(/firstSheet="\d+"/, 'firstSheet="0"').replace(/activeTab="\d+"/, 'activeTab="1"');
  zip.file("xl/workbook.xml", workbook);
  const added = [...extraSheets.map(({ number }) => number), summary];
  zip.file("xl/_rels/workbook.xml.rels", (await read("xl/_rels/workbook.xml.rels")).replace("</Relationships>", added.map((number) =>
    `<Relationship Type="${REPORT_REL}/worksheet" Target="/${sheetPath(number)}" Id="rIdCalc${number}"/>`).join("") + "</Relationships>"));
  zip.file("[Content_Types].xml", (await read("[Content_Types].xml")).replace("</Types>", added.map((number) =>
    `<Override PartName="/${sheetPath(number)}" ContentType="${REPORT_TYPE}spreadsheetml.worksheet+xml"/>`).join("") + "</Types>"));
  return zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 }, mimeType: REPORT_TYPE + "spreadsheetml.sheet" });
}

let electricalExportBusy = false;
async function exportElectricalExcel(machineId, button) {
  const machine = machineById(machineId);
  if (electricalExportBusy || !machine) return;
  if (!hasPermission("data:export")) return alert(t("err_perm_export"));
  electricalExportBusy = true;
  button.disabled = true;
  try {
    await loadElectricalTemplate();
    const blob = await buildElectricalFile(machine, structuredClone(calcRecord(machineId).data), leaveToday());
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = reportFileName({ machines: [{ name: machine.name + "_電気設計", sheetName: "電気設計" }], today: "" });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  } catch (error) {
    console.error(error);
    alert(machineText("Chưa tạo được file Excel. Tải lại trang rồi thử lại.", "The Excel file could not be created. Reload the page and try again."));
  } finally {
    electricalExportBusy = false;
    button.disabled = false;
  }
}
