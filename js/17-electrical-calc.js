/* =====================================================================
   17-electrical-calc.js — Công thức của tab Tính toán điện
   Chỉ tính toán, không đụng tới giao diện hay Firestore. Công thức và ngưỡng theo template điện JP-VN
   của công ty (templates/electrical-template.js), nên số trên web và trong file Excel phải bằng nhau.
   ===================================================================== */

// Tiêu chí mặc định của template. Ô để trống trên web nghĩa là dùng các giá trị này.
const CALC_DEFAULTS = {
  cbFactor: 1.25,        // hệ số an toàn aptomat
  leakTarget: 33,        // % IΔn, mục tiêu thiết kế
  leakLimit: 50,         // % IΔn, từ mức này ELB được phép tác động
  earthLimit: 100,       // Ω, tiếp địa loại D
  touchVoltage: 25,      // V, điện áp tiếp xúc cho phép
  k: 5.5,                // W/m²·°C, tủ thép sơn
  safety: 1.2,           // hệ số an toàn nhiệt
  fanFactor: 0.6,        // hệ số hiệu dụng quạt
};
// Dãy định mức chuẩn ở cột P của sheet AC電源_NguonAC.
const BREAKER_RATINGS = [5, 10, 15, 20, 30, 40, 50, 60, 75, 100, 125, 150, 175, 200, 225, 250];
const AIR_HEAT = 1.2 * 1006; // ρ·cp, J/m³·°C

// Hệ số mặt tủ (trên, trước, sau, hai bên) theo vị trí đặt.
const BOX_PLACEMENTS = {
  open: { label: ["Các mặt hở", "All sides open"], factors: [1.4, .9, .9, .9] },
  back: { label: ["Lưng áp tường", "Back to wall"], factors: [1.4, .9, .5, .9] },
  backSide: { label: ["Lưng áp tường, sát tủ 1 bên", "Back to wall, one side covered"], factors: [1.4, .9, .5, .7] },
  backSides: { label: ["Lưng áp tường, sát tủ 2 bên", "Back to wall, both sides covered"], factors: [1.4, .9, .5, .5] },
  sides: { label: ["Sát tủ 2 bên", "Both sides covered"], factors: [1.4, .9, .9, .5] },
};

/* ---- Tổn hao nhiệt ước tính (bảng OHM Electric), chỉ dùng khi catalog không có ----
   Giữa hai mức thì lấy phía cho nhiệt cao hơn. Trả về null khi ngoài bảng. */
const LOSS_BREAKER = [[20, 5], [50, 10], [100, 15], [225, 35], [400, 85]];
const LOSS_CONTACTOR = [[4, 7], [11, 15], [22, 30], [37, 50]];
const LOSS_SERVO = [[.1, .4], [.5, .1], [1, .08], [3, .05], [5, .04], [11, .035], [22, .03]];
const LOSS_INVERTER = [[.4, .125], [.75, .11], [1.5, .08], [2.2, .07], [3.7, .06], [7.5, .06], [11, .05], [22, .045]];
const LOSS_TRANSFORMER = [[100, .15], [300, .1], [500, .08], [1000, .07], [3000, .05], [5000, .04], [10000, .03]];
const lossAbove = (table, rating) => table.find(([limit]) => rating <= limit)?.[1] ?? null;
const lossBelow = (table, rating) => rating > table.at(-1)[0] ? null
  : (table.findLast(([limit]) => rating >= limit) || table[0])[1];

// unit: đơn vị của ô "Số liệu". extra: ý nghĩa của ô kế bên, "eta" là hiệu suất %, "load" là mức tải %.
// loss(định mức, mức tải 0..1): W mỗi cái.
const HEAT_METHODS = {
  watts: { label: ["Nhập W tỏa ra", "Enter heat (W)"], unit: "W", loss: (value) => value },
  supply: { label: ["Nguồn: W ra và η", "Supply: output W and η"], unit: "W", extra: "eta" },
  servo: { label: ["Ước tính: servo amp", "Estimate: servo amp"], unit: "kVA", extra: "load",
    loss: (value, load) => lossBelow(LOSS_SERVO, value) * value * 1000 * load, max: 22 },
  inverter: { label: ["Ước tính: biến tần", "Estimate: inverter"], unit: "kW", extra: "load",
    loss: (value, load) => lossBelow(LOSS_INVERTER, value) * value * 1000 * load, max: 22 },
  supplyEstimate: { label: ["Ước tính: nguồn DC", "Estimate: DC supply"], unit: "W", extra: "load", loss: (value, load) => .3 * value * load },
  transformer: { label: ["Ước tính: biến áp", "Estimate: transformer"], unit: "VA", extra: "load",
    loss: (value, load) => lossAbove(LOSS_TRANSFORMER, value) * value * load, max: 10000 },
  mccb: { label: ["Ước tính: MCCB", "Estimate: MCCB"], unit: "A", extra: "load", loss: (value, load) => lossAbove(LOSS_BREAKER, value) * load ** 2, max: 400 },
  elcb: { label: ["Ước tính: ELCB", "Estimate: ELCB"], unit: "A", extra: "load",
    loss: (value, load) => lossAbove(LOSS_BREAKER, value) * load ** 2 + (value <= 225 ? 5 : 10), max: 400 },
  contactor: { label: ["Ước tính: contactor", "Estimate: contactor"], unit: "kW", extra: "load",
    loss: (value, load) => lossAbove(LOSS_CONTACTOR, value) * load ** 2, max: 37 },
  plc: { label: ["Ước tính: PLC", "Estimate: PLC"], unit: "khe", loss: (value) => 6 * value },
  relay: { label: ["Ước tính: rơ le", "Estimate: relay"], unit: "", extra: "load", loss: (_, load) => 3 * load },
};
const isEstimatedHeat = (method) => !["watts", "supply"].includes(method || "watts");

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const calcDefault = (source, key) => isNumber(source?.[key]) ? source[key] : CALC_DEFAULTS[key];
const quantityOf = (row) => isNumber(row.qty) ? row.qty : 1;
const usageOf = (row) => isNumber(row.usage) ? row.usage / 100 : 1;
// Dòng vừa thêm mà chưa nhập gì thì không tính và không xuất ra file.
const isFilledRow = (row) => Object.entries(row).some(([key, value]) => !["id", "method", "phase"].includes(key) && value !== "" && value != null);
const filledRows = (rows) => rows.filter(isFilledRow);
const sumOf = (values) => values.reduce((total, value) => total + value, 0);

/* Kết quả của mỗi phần có status:
   none chưa nhập gì, missing thiếu dữ liệu nên chưa kết luận, ok, warn, ng. */
const CALC_SEVERITY = ["ok", "missing", "warn", "ng"];
function worstStatus(statuses) {
  if (statuses.every((status) => status === "none")) return "none";
  return CALC_SEVERITY[Math.max(...statuses.map((status) => CALC_SEVERITY.indexOf(status === "none" ? "missing" : status)))];
}

/* ===================== 1. CÔNG SUẤT ===================== */
function loadVoltage(row, common) { return isNumber(row.voltage) ? row.voltage : common.voltage; }

// Dòng của một thiết bị (A/cái): dòng định mức nếu có, không thì tính từ W và cosφ.
function loadCurrent(row, common) {
  if (isNumber(row.amps)) return row.amps;
  const voltage = loadVoltage(row, common);
  if (!isNumber(row.watts) || !(row.pf > 0) || !(voltage > 0) || !row.phase) return null;
  return row.watts / (voltage * row.pf * (row.phase === "3P" ? Math.sqrt(3) : 1));
}

function calcPower(data) {
  const { common } = data;
  const rows = filledRows(data.loads).map((row) => {
    const amps = loadCurrent(row, common);
    const voltage = loadVoltage(row, common);
    const complete = amps !== null && Boolean(row.phase) && voltage > 0 && !(row.phase === "3P" && common.system === "1P");
    const total = amps === null ? null : amps * quantityOf(row) * usageOf(row);
    return { row, amps, total, complete, kva: complete ? total * voltage * (row.phase === "3P" ? Math.sqrt(3) : 1) / 1000 : 0 };
  });
  const phase = (key) => sumOf(rows.filter((item) => item.row.phase === key && item.total !== null).map((item) => item.total));
  const [rs, st, rt, three] = ["R-S", "S-T", "R-T", "3P"].map(phase);
  const lines = { R: rs + rt + three, S: rs + st + three, T: st + rt + three };
  const max = Math.max(...Object.values(lines));
  const required = max * calcDefault(common, "cbFactor");
  const missing = rows.filter((item) => !item.complete).map((item) => item.row);
  const result = { rows, phases: { "R-S": rs, "S-T": st, "R-T": rt, "3P": three }, lines, max, required, missing,
    kva: sumOf(rows.map((item) => item.kva)),
    maxKva: common.voltage > 0 ? max * common.voltage * (common.system === "1P" ? 1 : Math.sqrt(3)) / 1000 : null,
    watts: sumOf(rows.map(({ row }) => isNumber(row.watts) ? row.watts * quantityOf(row) * usageOf(row) : 0)) / 1000,
    imbalance: max ? (max - Math.min(...Object.values(lines))) / max : 0,
    recommended: required ? BREAKER_RATINGS.find((rating) => rating >= required) ?? null : null };
  let status = "ok";
  if (!rows.length) status = "none";
  else if (missing.length || !(common.elbA > 0)) status = "missing";
  else if (max > common.elbA) status = "ng";
  else if (required > common.elbA) status = "warn";
  return { ...result, status };
}

/* ===================== 2. NHIỆT TRONG TỦ ===================== */
// W tỏa ra của một cái, null khi thiếu số liệu hoặc định mức ngoài bảng ước tính.
function deviceHeat(row) {
  const key = row.method || "watts";
  const method = HEAT_METHODS[key];
  const extra = isNumber(row.extra) ? row.extra / 100 : null;
  if (key === "supply") return isNumber(row.value) && extra > 0 && extra <= 1 ? row.value * (1 / extra - 1) : null;
  if (key !== "relay" && (!isNumber(row.value) || isEstimatedHeat(key) && !(row.value > 0) || row.value > method.max)) return null;
  return method.loss(row.value, method.extra ? extra ?? 1 : 1);
}

function calcBox(box) {
  const [width, height, depth] = [box.w, box.h, box.d].map((value) => isNumber(value) ? value / 1000 : 0);
  const { factors } = BOX_PLACEMENTS[box.placement] || BOX_PLACEMENTS.open;
  const faces = [width * depth, width * height, width * height, 2 * depth * height];
  const area = sumOf(faces.map((face, index) => face * factors[index]));
  const k = calcDefault(box, "k");
  const devices = filledRows(box.devices).map((row) => {
    const heat = deviceHeat(row);
    return { row, heat, total: heat === null ? null : heat * quantityOf(row) * usageOf(row) };
  });
  const heat = sumOf(devices.map((item) => item.total ?? 0));
  const design = heat * calcDefault(box, "safety");
  const hasSize = width > 0 && height > 0 && depth > 0;
  const hasInputs = hasSize && isNumber(box.ta) && isNumber(box.ti);
  const delta = hasInputs ? box.ti - box.ta : null;
  const natural = delta > 0 ? k * area * delta : 0;
  const excess = Math.max(0, design - natural);
  const passive = hasInputs ? box.ta + design / (k * area) : null;
  const airflow = delta > 0 ? excess / (AIR_HEAT * delta) * 3600 : null; // m³/h, lưu lượng hiệu dụng
  const factor = calcDefault(box, "fanFactor");
  const missing = devices.filter((item) => item.heat === null).map((item) => item.row);
  const complete = hasInputs && devices.length > 0 && !missing.length;
  const fans = filledRows(box.fans).map((row) => {
    const flow = isNumber(row.flow) ? row.flow * quantityOf(row) * 60 : null;
    const temperature = flow === null || !hasInputs ? null : box.ta + design / (AIR_HEAT * flow * factor / 3600 + k * area);
    return { row, flow, effective: flow === null ? null : flow * factor, temperature,
      status: temperature === null || !complete ? "missing" : temperature <= box.ti ? "ok" : "ng" };
  });
  const result = { box, faces, factors, area, devices, heat, design, delta, natural, excess, passive, airflow, fans, missing, hasInputs,
    ratedFlow: airflow === null ? null : airflow / factor / 60, // m³/min, so với catalog
    // Môi trường nóng hơn mức cho phép trong tủ: quạt không giúp được, phải làm lạnh.
    cooling: delta !== null && delta <= 0 ? design + k * sumOf(faces) * -delta : null };
  let status = "ok";
  if (!devices.length && !hasSize) status = "none";
  else if (!complete) status = "missing";
  else if (delta <= 0) status = "ng";
  else if (excess > 0) status = fans.some((fan) => fan.status === "ok") ? "ok" : fans.some((fan) => fan.status === "ng") ? "ng" : "warn";
  return { ...result, status };
}

function calcHeat(data) {
  const boxes = data.boxes.map(calcBox);
  return { boxes, total: sumOf(boxes.map((item) => item.heat)),
    status: boxes.length ? worstStatus(boxes.map((item) => item.status)) : "none" };
}

/* ===================== 3. DÒNG RÒ ===================== */
// Ưu tiên số đo. Lưới Y: điện áp dây / √3, còn lại lấy điện áp dây (trường hợp xấu nhất).
function groundVoltage(common) {
  if (isNumber(common.measuredVoltage)) return common.measuredVoltage;
  return isNumber(common.voltage) ? common.grounding === "Y" ? common.voltage / Math.sqrt(3) : common.voltage : null;
}

function calcLeak(data) {
  const { common, leak } = data;
  const voltage = groundVoltage(common);
  const rows = filledRows(data.leaks).map((row) => {
    const factor = (row.testV > 0 && voltage ? voltage / row.testV : 1) * (row.testF > 0 && common.frequency ? common.frequency / row.testF : 1);
    return { row, factor, total: isNumber(row.ma) ? row.ma * quantityOf(row) * factor : null };
  });
  const elb = common.elbMa > 0 ? common.elbMa : null;
  const target = elb && elb * calcDefault(common, "leakTarget") / 100;
  const limit = elb && elb * calcDefault(common, "leakLimit") / 100;
  const judge = (value) => !elb ? "missing" : value <= target ? "ok" : value < limit ? "warn" : "ng";
  const missing = rows.filter((item) => item.total === null).map((item) => item.row);
  const computed = rows.length ? sumOf(rows.map((item) => item.total ?? 0)) : null;
  const measured = isNumber(leak.ma) ? leak.ma : null;
  const trips = data.leakLog.filter((item) => item.tripped === "yes");
  const log = filledRows(data.leakLog);
  // Chỉ kết luận theo số đo. Số tính từ datasheet chỉ để chọn ELB khi thiết kế.
  let status = "none";
  if (trips.length) status = "ng";
  else if (measured !== null) status = judge(measured);
  else if (rows.length || log.length) status = "missing";
  return { rows, voltage, elb, target, limit, missing, computed, measured, trips, log, status,
    computedStatus: computed === null ? "none" : missing.length ? "missing" : judge(computed) };
}

/* ===================== 4. TIẾP ĐỊA ===================== */
// Điện trở lý thuyết của dây đồng, mΩ: 17.9 × L (m) / S (mm²).
function wireResistance(row) { return row.length > 0 && row.area > 0 ? 17.9 * row.length / row.area : null; }

function calcGround(data) {
  const { common, bond } = data;
  const limit = isNumber(bond.limit) ? bond.limit : null;
  const points = filledRows(data.bonding).map((row) => ({ row, theory: wireResistance(row),
    status: !isNumber(row.mohm) || limit === null ? "missing" : row.mohm <= limit ? "ok" : "ng" }));
  const bonding = { points, limit, max: maxOf(points.map((item) => item.row.mohm)),
    status: points.length ? worstStatus(points.map((item) => item.status)) : "none" };

  const classLimit = calcDefault(common, "earthLimit");
  const touchLimit = common.elbMa > 0 ? calcDefault(common, "touchVoltage") / common.elbMa * 1000 : null;
  const earthLimit = Math.min(classLimit, touchLimit ?? Infinity);
  const records = filledRows(data.earth).map((row) => ({ row,
    status: !isNumber(row.ohm) || !row.place ? "missing" : row.ohm <= earthLimit ? "ok" : "ng" }));
  let status = records.length ? worstStatus(records.map((item) => item.status)) : "none";
  // Đo ở xưởng không chứng minh được gì cho nơi lắp máy.
  const siteMeasured = records.some((item) => item.row.place === "site" && item.status === "ok");
  if (status === "ok" && !siteMeasured) status = "warn";
  const earth = { records, classLimit, touchLimit, limit: earthLimit, siteMeasured, max: maxOf(records.map((item) => item.row.ohm)), status };
  return { bonding, earth, status: worstStatus([bonding.status, earth.status]) };
}

function maxOf(values) {
  const numbers = values.filter(isNumber);
  return numbers.length ? Math.max(...numbers) : null;
}

function calcElectrical(data) {
  return { power: calcPower(data), heat: calcHeat(data), leak: calcLeak(data), ground: calcGround(data) };
}
