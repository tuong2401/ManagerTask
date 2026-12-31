/* =====================================================================
   18-machine-electrical.js — Tab Tính toán điện của từng máy (Thiết kế điện)
   Bốn phần: công suất, nhiệt trong tủ, dòng rò, điện trở đất. Công thức ở js/17-electrical-calc.js,
   lưu ở js/05-electrical-storage.js, xuất Excel ở js/14-electrical-excel.js.
   Đang gõ thì chỉ cập nhật phần kết quả, không vẽ lại ô nhập nên không mất con trỏ.
   ===================================================================== */

const CALC_PART_LABELS = {
  common: ["Nguồn và ELB", "Supply and ELB"], loads: ["Công suất", "Power"], boxes: ["Tủ điện", "Enclosure"], devices: ["Thiết bị trong tủ", "Devices"],
  fans: ["Quạt", "Fans"], leak: ["Dòng rò", "Leakage"], leaks: ["Dòng rò theo catalog", "Catalog leakage"], leakLog: ["Nhật ký đo dòng rò", "Leakage log"],
  bond: ["Thông mạch PE", "PE continuity"], bonding: ["Thông mạch PE", "PE continuity"], earth: ["Điện trở đất", "Earth resistance"],
};
// Giới hạn số dòng của template Excel.
const CALC_ROW_LIMITS = { loads: 30, devices: 30, fans: 5, leaks: 30, leakLog: 26, bonding: 30, earth: 30, boxes: 8 };

const CALC_PHASES = { "3P": ["3P", "3P"], "R-S": ["R-S", "R-S"], "S-T": ["S-T", "S-T"], "R-T": ["R-T", "R-T"] };
const CALC_SYSTEMS = { "3P3W": ["3 pha 3 dây", "3-phase 3-wire"], "3P4W": ["3 pha 4 dây", "3-phase 4-wire"], "1P": ["1 pha", "Single-phase"] };
const CALC_GROUNDINGS = {
  Y: ["Y, nối đất trung tính", "Y, neutral earthed"], delta1: ["Δ, nối đất 1 pha", "Δ, one phase earthed"],
  delta0: ["Δ, không nối đất", "Δ, unearthed"], unknown: ["Chưa rõ", "Unknown"],
};
const CALC_TRIPS = { no: ["Không nhảy", "No trip"], yes: ["Nhảy", "Tripped"] };
const CALC_PLACES = { shop: ["Xưởng", "Workshop"], site: ["Nơi lắp đặt", "Installation site"] };
const CALC_EARTH_METHODS = { three: ["3 cực (E-P-C)", "3-pole (E-P-C)"], clamp: ["Kẹp đo vòng", "Clamp-on loop"], two: ["2 cực (gần đúng)", "2-pole (approximate)"] };

// Mỗi trường: key, nhãn, kiểu (mặc định là số). Trường đầu tiên của danh sách là tên của dòng.
const CALC_NAME = { key: "name", label: ["Tên thiết bị", "Device"], type: "text", size: "name" };
const CALC_MODEL = { key: "model", label: ["Model", "Model"], type: "text", size: "model" };
const CALC_QTY = { key: "qty", label: ["SL", "Qty"], hint: "1", size: "tiny" };
const CALC_USAGE = { key: "usage", label: ["Đồng thời", "Usage"], unit: "%", hint: "100", size: "tiny" };
const CALC_NOTES = { key: "notes", label: ["Nguồn số liệu, ghi chú", "Source, notes"], type: "text", size: "notes" };
const CALC_FIELDS = {
  common: [
    { key: "voltage", label: ["Điện áp dây", "Line voltage"], unit: "V" },
    { key: "system", label: ["Số pha", "Phases"], type: "select", options: CALC_SYSTEMS },
    { key: "frequency", label: ["Tần số", "Frequency"], unit: "Hz" },
    { key: "grounding", label: ["Kiểu nối đất nguồn", "Supply earthing"], type: "select", options: CALC_GROUNDINGS },
    { key: "groundPoint", label: ["Pha, điểm nối đất", "Earthed point"], type: "text" },
    { key: "measuredVoltage", label: ["Áp pha-đất đo", "Measured L-PE"], unit: "V" },
    { key: "elbA", label: ["ELB dòng", "ELB rating"], unit: "A" },
    { key: "elbMa", label: ["ELB IΔn", "ELB IΔn"], unit: "mA" },
    { key: "designer", label: ["Người tính", "Prepared by"], type: "text", people: true },
    { key: "cbFactor", label: ["Hệ số an toàn aptomat", "Breaker factor"], hint: "1.25", part: "power" },
    { key: "leakTarget", label: ["Mục tiêu thiết kế", "Design target"], unit: "% IΔn", hint: "33", part: "leak" },
    { key: "leakLimit", label: ["Mức ELB có thể nhảy", "ELB may trip from"], unit: "% IΔn", hint: "50", part: "leak" },
    { key: "earthLimit", label: ["Giới hạn điện trở đất", "Earth limit"], unit: "Ω", hint: "100", part: "earth" },
    { key: "touchVoltage", label: ["Điện áp tiếp xúc cho phép", "Touch voltage"], unit: "V", hint: "25", part: "earth" },
  ],
  loads: [CALC_NAME, CALC_MODEL, CALC_QTY,
    { key: "phase", label: ["Pha đấu", "Phase"], type: "select", options: CALC_PHASES, size: "small" },
    { key: "voltage", label: ["Điện áp", "Voltage"], unit: "V", size: "tiny", hintFrom: (data) => data.common.voltage },
    { key: "amps", label: ["Dòng", "Current"], unit: "A/cái", size: "tiny" },
    { key: "watts", label: ["Công suất", "Power"], unit: "W/cái", size: "tiny" },
    { key: "pf", label: ["cosφ", "cosφ"], size: "tiny" }, CALC_USAGE,
    { key: "total", label: ["Dòng tổng", "Total"], unit: "A", type: "out" }, CALC_NOTES],
  boxes: [
    { key: "name", label: ["Tên tủ", "Enclosure name"], type: "text" },
    { key: "w", label: ["Rộng", "Width"], unit: "mm" }, { key: "h", label: ["Cao", "Height"], unit: "mm" }, { key: "d", label: ["Sâu", "Depth"], unit: "mm" },
    { key: "placement", label: ["Vị trí đặt", "Placement"], type: "select", required: true,
      options: Object.fromEntries(Object.entries(BOX_PLACEMENTS).map(([key, { label }]) => [key, label])) },
    { key: "ta", label: ["Môi trường cao nhất Ta", "Max ambient Ta"], unit: "°C" },
    { key: "ti", label: ["Cho phép trong tủ Ti", "Allowed inside Ti"], unit: "°C" },
    { key: "k", label: ["Hệ số tản nhiệt k", "Heat transfer k"], unit: "W/m²·°C", hint: "5.5", part: "criteria" },
    { key: "safety", label: ["Hệ số an toàn nhiệt", "Heat safety factor"], hint: "1.2", part: "criteria" },
    { key: "fanFactor", label: ["Hệ số hiệu dụng quạt", "Fan effective factor"], hint: "0.6", part: "criteria" },
  ],
  devices: [CALC_NAME, CALC_MODEL, CALC_QTY,
    { key: "method", label: ["Cách tính", "Method"], type: "select", required: true, redraw: true, size: "method",
      options: Object.fromEntries(Object.entries(HEAT_METHODS).map(([key, { label }]) => [key, label])) },
    { key: "value", label: ["Số liệu", "Value"], size: "small", unitFrom: (row) => HEAT_METHODS[row.method || "watts"].unit, offFrom: (row) => row.method === "relay" },
    { key: "extra", label: ["η hoặc tải", "η or load"], unit: "%", size: "tiny", offFrom: (row) => !HEAT_METHODS[row.method || "watts"].extra,
      hintFrom: (_, row) => HEAT_METHODS[row.method || "watts"].extra === "load" ? "100" : "" },
    CALC_USAGE, { key: "total", label: ["Nhiệt tổng", "Total heat"], unit: "W", type: "out" }, CALC_NOTES],
  fans: [{ ...CALC_MODEL, label: ["Model quạt", "Fan model"], size: "name" },
    { key: "flow", label: ["Lưu lượng định mức", "Rated flow"], unit: "m³/min", size: "small" }, CALC_QTY,
    { key: "total", label: ["Nhiệt độ tủ", "Inside temp."], unit: "°C", type: "out" }, CALC_NOTES],
  leak: [
    { key: "ma", label: ["Dòng rò đo cả máy", "Measured, whole machine"], unit: "mA" },
    { key: "meter", label: ["Thiết bị đo", "Meter"], type: "text" },
    { key: "meter2", label: ["Thiết bị đo đối chứng", "Second meter"], type: "text" },
    { key: "notes", label: ["Điều kiện đo", "Conditions"], type: "text" },
  ],
  leaks: [CALC_NAME, CALC_QTY,
    { key: "ma", label: ["Dòng rò", "Leakage"], unit: "mA/cái", size: "small" },
    { key: "testV", label: ["Áp thử", "Test voltage"], unit: "V", size: "small" }, { key: "testF", label: ["Tần số thử", "Test freq."], unit: "Hz", size: "small" },
    { key: "total", label: ["Quy đổi", "Converted"], unit: "mA", type: "out" }, CALC_NOTES],
  leakLog: [{ key: "setup", label: ["Cấu hình", "Setup"], type: "text", size: "name" },
    { key: "condition", label: ["Điều kiện", "Condition"], type: "text", size: "model" }, { key: "point", label: ["Vị trí đo", "Point"], type: "text", size: "model" },
    { key: "meter", label: ["Thiết bị đo", "Meter"], type: "text", size: "model" }, { key: "ma", label: ["Số đo", "Reading"], unit: "mA", size: "tiny" },
    { key: "tripped", label: ["ELB", "ELB"], type: "select", options: CALC_TRIPS, size: "small" },
    { key: "date", label: ["Ngày đo", "Date"], type: "date", size: "date" }, { ...CALC_NOTES, label: ["Ghi chú", "Notes"] }],
  bond: [
    { key: "limit", label: ["Giới hạn theo công ty, khách", "Company or customer limit"], unit: "mΩ" },
    { key: "current", label: ["Dòng thử", "Test current"], unit: "A" },
    { key: "meter", label: ["Thiết bị đo", "Meter"], type: "text" },
    { key: "person", label: ["Người đo", "Measured by"], type: "text", people: true },
    { key: "date", label: ["Ngày đo", "Date"], type: "date" },
  ],
  bonding: [{ key: "point", label: ["Từ cực PE nguồn tới", "From main PE to"], type: "text", size: "name" },
    { key: "length", label: ["Dài dây", "Length"], unit: "m", size: "small" }, { key: "area", label: ["Tiết diện", "Area"], unit: "mm²", size: "small" },
    { key: "total", label: ["Lý thuyết", "Theory"], unit: "mΩ", type: "out" }, { key: "mohm", label: ["Số đo", "Reading"], unit: "mΩ", size: "small" },
    { ...CALC_NOTES, label: ["Ghi chú", "Notes"] }],
  earth: [{ key: "electrode", label: ["Cọc đất, vị trí", "Electrode"], type: "text", size: "name" },
    { key: "place", label: ["Nơi đo", "Place"], type: "select", options: CALC_PLACES, size: "small" },
    { key: "method", label: ["Phương pháp", "Method"], type: "select", options: CALC_EARTH_METHODS, size: "method" },
    { key: "ohm", label: ["Số đo", "Reading"], unit: "Ω", size: "small" },
    { key: "meter", label: ["Thiết bị đo", "Meter"], type: "text", size: "model" },
    { key: "date", label: ["Ngày đo", "Date"], type: "date", size: "date" }, { ...CALC_NOTES, label: ["Ghi chú", "Notes"] }],
};

const CALC_STATUS = {
  none: ["Chưa nhập", "No data"], missing: ["Chưa kết luận", "Undecided"], ok: ["Đạt", "OK"], warn: ["Chú ý", "Caution"], ng: ["Không đạt", "Not OK"],
};

let calcSection = "power";
let calcBoxId = "";

/* ===================== ĐỌC, GHI DỮ LIỆU ===================== */
// path: "common", "loads", "boxes", "boxes/<id>", "boxes/<id>/devices".
function calcPath(data, path) {
  const [root, id, list] = path.split("/");
  const box = id && data[root].find((item) => item.id === id);
  return !id ? data[root] : list ? box?.[list] : box;
}
const calcListKey = (path) => path.split("/").at(-1);
const canEditCalc = () => hasPermission("machine:toggle", activeDeptId);

// Nhận cả dấu phẩy thập phân. Trả về null khi không phải số.
function parseCalcNumber(text) {
  const clean = text.normalize("NFKC").trim().replace(",", ".");
  if (!clean) return "";
  return /^-?(\d+\.?\d*|\.\d+)$/.test(clean) ? Number(clean) : null;
}

function calcTarget(input) {
  const { calcPath: path, calcRow: id, calcKey: key } = input.dataset;
  const found = calcPath(calcRecord(selectedMachineId).data, path);
  const field = CALC_FIELDS[id ? calcListKey(path) : path.startsWith("boxes/") ? "boxes" : path].find((item) => item.key === key);
  return { item: id ? found?.find((row) => row.id === id) : found, field };
}

function setCalcValue(item, key, value) {
  if (value === "" || value == null) delete item[key];
  else item[key] = value;
}

function calcNumberValid(field, value) {
  if (value === null) return false;
  if (value === "") return true;
  if (value < 0 && field.key !== "ta") return false;
  return field.key !== "pf" || value > 0 && value <= 1;
}

document.addEventListener("input", ({ target }) => {
  if (!target.dataset?.calcKey || !canEditCalc()) return;
  const { item, field } = calcTarget(target);
  if (!item) return;
  let { value } = target;
  if (!field.type) {
    const number = parseCalcNumber(value);
    const valid = calcNumberValid(field, number);
    target.toggleAttribute("aria-invalid", !valid);
    value = valid ? number : "";
  }
  setCalcValue(item, field.key, value);
  refreshCalcResults();
});

document.addEventListener("change", ({ target }) => {
  if (!target.dataset?.calcKey || !canEditCalc()) return;
  const { item, field } = calcTarget(target);
  if (!item) return;
  if (typeof item[field.key] === "string" && field.type === "text") setCalcValue(item, field.key, item[field.key].trim());
  if (field.type !== "select") target.defaultValue = target.value;
  scheduleCalcSave(selectedMachineId);
  if (field.redraw) {
    for (const key of ["value", "extra"]) delete item[key]; // đơn vị đã đổi nên số cũ không còn đúng
    render();
  }
});

// Enter: xuống cùng cột ở dòng dưới, ở dòng cuối thì thêm dòng mới.
document.addEventListener("keydown", (event) => {
  const { target } = event;
  if (event.key !== "Enter" || event.isComposing || !target.dataset?.calcRow || target.matches("select")) return;
  event.preventDefault();
  const next = target.closest("tr").nextElementSibling?.querySelector(`[data-calc-key="${target.dataset.calcKey}"]`);
  if (next) next.focus();
  else {
    target.blur();
    addCalcRow(target.dataset.calcPath);
  }
});

function setCalcDate(path, id, key, value) {
  if (!canEditCalc()) return;
  const found = calcPath(calcRecord(selectedMachineId).data, path);
  const item = id ? found?.find((row) => row.id === id) : found;
  if (!item) return;
  setCalcValue(item, key, value);
  scheduleCalcSave(selectedMachineId);
}

function addCalcRow(path) {
  const list = calcPath(calcRecord(selectedMachineId).data, path);
  const key = calcListKey(path);
  if (!canEditCalc() || !list || list.length >= CALC_ROW_LIMITS[key]) return;
  const row = { id: uid("c") };
  if (key === "boxes") {
    Object.assign(row, { name: machineText(`Tủ ${list.length + 1}`, `Enclosure ${list.length + 1}`), devices: [], fans: [] });
    calcBoxId = row.id;
  }
  list.push(row);
  scheduleCalcSave(selectedMachineId);
  render();
  document.getElementById(key === "boxes" ? `calc-boxes-${row.id}-name` : `calc-${row.id}-${CALC_FIELDS[key][0].key}`)?.focus();
}

function deleteCalcRow(path, id) {
  const list = calcPath(calcRecord(selectedMachineId).data, path);
  const index = canEditCalc() && list ? list.findIndex((row) => row.id === id) : -1;
  if (index < 0) return;
  const name = list[index][CALC_FIELDS[calcListKey(path)][0].key] || machineText("dòng chưa đặt tên", "unnamed row");
  if ((path === "boxes" || isFilledRow(list[index])) && !confirm(machineText(`Xóa “${name}”?`, `Delete “${name}”?`))) return;
  list.splice(index, 1);
  scheduleCalcSave(selectedMachineId);
  render();
}

// Thêm vào tủ đang mở những thiết bị của bảng công suất chưa có trong tủ nào. Công suất tiêu thụ không phải nhiệt nên W để trống.
function copyLoadsToBox() {
  const { data } = calcRecord(selectedMachineId);
  const box = data.boxes.find((item) => item.id === calcBoxId);
  if (!canEditCalc() || !box) return;
  const known = new Set(data.boxes.flatMap((item) => item.devices).map((row) => `${row.name}|${row.model}`));
  const added = data.loads.filter((row) => row.name && !known.has(`${row.name}|${row.model}`)).slice(0, CALC_ROW_LIMITS.devices - box.devices.length);
  if (!added.length) return alert(machineText("Mọi thiết bị trong bảng công suất đã có trong tủ.", "All loads are already listed in an enclosure."));
  box.devices.push(...added.map(({ name, model, qty }) => ({ id: uid("c"), name, ...(model && { model }), ...(qty && { qty }) })));
  scheduleCalcSave(selectedMachineId);
  render();
}

function openCalcSection(section) {
  calcSection = section;
  render();
}
function openCalcBox(id) {
  calcBoxId = id;
  render();
}

/* ===================== Ô NHẬP VÀ BẢNG ===================== */
function calcNumber(value, digits = 2) {
  if (!isNumber(value)) return "—";
  return String(Number(value.toFixed(digits)));
}

function renderCalcControl(field, item, { path, rowId = "", id, data }) {
  const disabled = canEditCalc() && !field.offFrom?.(item) ? "" : "disabled";
  const attributes = `id="${id}" data-calc-path="${escapeAttr(path)}" data-calc-row="${escapeAttr(rowId)}" data-calc-key="${field.key}" aria-label="${escapeAttr(machineText(...field.label))}"`;
  const value = item[field.key] ?? "";
  if (field.type === "date") {
    return dateField({ value, id, label: machineText(...field.label), disabled: !canEditCalc(),
      onchange: `setCalcDate('${escapeAttr(path)}','${escapeAttr(rowId)}','${field.key}',this.value)` });
  }
  if (field.type === "select") {
    return `<select ${attributes} ${disabled}>${field.required ? "" : `<option value="">${machineText("Chọn", "Select")}</option>`}${
      Object.entries(field.options).map(([key, label]) => `<option value="${key}" ${key === value ? "selected" : ""}>${escapeHtml(machineText(...label))}</option>`).join("")}</select>`;
  }
  const hint = field.hint || field.hintFrom?.(data, item) || "";
  return `<input ${attributes} type="text" value="${escapeAttr(value)}" placeholder="${escapeAttr(hint)}" autocomplete="off"
    ${field.type === "text" ? `${field.people ? 'list="calc-people"' : ""} title="${escapeAttr(value)}"` : 'inputmode="decimal" class="calc-number"'} ${disabled}>`;
}

const calcUnit = (unit) => unit ? ` <small>${escapeHtml(currentLang === "en" ? unit.replace("cái", "pc") : unit)}</small>` : "";

function renderCalcFields(path, item, fields, data) {
  const prefix = "calc-" + path.replace("/", "-");
  return `<div class="calc-fields">${fields.map((field) => `<div class="calc-field ${field.type || "number"}">
    <label for="${prefix}-${field.key}${field.type === "date" ? "-text" : ""}">${machineText(...field.label)}${calcUnit(field.unit)}</label>
    ${renderCalcControl(field, item, { path, id: `${prefix}-${field.key}`, data })}</div>`).join("")}</div>`;
}

function renderCalcTable(path, rows, data, empty) {
  const key = calcListKey(path);
  const fields = CALC_FIELDS[key];
  const canEdit = canEditCalc();
  if (!rows.length) return `<p class="calc-empty">${empty}</p>`;
  return `<div class="calc-table-wrap"><table class="calc-table calc-${key}">
    <thead><tr>${fields.map((field) => `<th scope="col" class="${field.size || field.type || ""}">${machineText(...field.label)}${calcUnit(field.unit)}</th>`).join("")}
      ${canEdit ? `<th aria-label="${t("btn_delete")}"></th>` : ""}</tr></thead>
    <tbody>${rows.map((row) => `<tr>${fields.map((field) => {
      if (field.type === "out") return `<td class="calc-out" data-calc-out="${escapeAttr(row.id)}"></td>`;
      const unit = field.unitFrom?.(row);
      return `<td ${unit ? 'class="with-unit"' : ""}>${renderCalcControl(field, row, { path, rowId: row.id, id: `calc-${row.id}-${field.key}`, data })}${
        unit ? `<small>${unit === "khe" ? machineText("khe", "slots") : unit}</small>` : ""}</td>`;
    }).join("")}
      ${canEdit ? `<td class="calc-delete"><button type="button" class="icon-btn" data-path="${escapeAttr(path)}" data-row="${escapeAttr(row.id)}" title="${t("btn_delete")}"
        aria-label="${t("btn_delete")}: ${escapeAttr(row[fields[0].key] || "")}" onclick="deleteCalcRow(this.dataset.path,this.dataset.row)">${ic("x")}</button></td>` : ""}</tr>`).join("")}</tbody>
  </table></div>`;
}

function renderCalcAdd(path, rows, label) {
  if (!canEditCalc()) return "";
  const limit = CALC_ROW_LIMITS[calcListKey(path)];
  return rows.length >= limit ? `<span class="calc-limit">${machineText(`Đủ ${limit} dòng của template Excel`, `The Excel template holds ${limit} rows`)}</span>`
    : `<button type="button" class="small-btn calc-add" data-path="${escapeAttr(path)}" onclick="addCalcRow(this.dataset.path)">${ic("plus")} ${label}</button>`;
}

function renderCalcHead(title, actions = "", hint = "") {
  return `<div class="calc-head"><h4>${title}</h4>${hint ? `<p>${hint}</p>` : ""}<div>${actions}</div></div>`;
}

function renderCalcGuide(title, steps) {
  return `<details class="calc-guide"><summary>${title}</summary><ol>${steps.map((step) => `<li>${step}</li>`).join("")}</ol></details>`;
}

/* ===================== BỐN PHẦN: Ô NHẬP ===================== */
const commonFields = (part) => CALC_FIELDS.common.filter((field) => field.part === part);

function renderPowerInputs(data) {
  return `${renderCalcHead(machineText("Danh sách tải AC", "AC loads"), renderCalcAdd("loads", data.loads, machineText("Thêm tải", "Add load")),
      machineText("Nhập dòng định mức A. Không có thì nhập W và cosφ.", "Enter the rated current, or W and cosφ."))}
    ${renderCalcTable("loads", data.loads, data, machineText("Thêm servo amp, bộ nguồn, biến tần, FFU… theo nameplate hoặc catalog.", "Add servo amps, supplies, inverters, FFUs… from nameplates or catalogs."))}
    ${renderCalcFields("common", data.common, commonFields("power"), data)}`;
}

function renderHeatInputs(data) {
  if (!data.boxes.some((box) => box.id === calcBoxId)) calcBoxId = data.boxes[0]?.id || "";
  const box = data.boxes.find((item) => item.id === calcBoxId);
  const tabs = `<div class="calc-boxes" role="group" aria-label="${machineText("Tủ điện", "Enclosures")}">${data.boxes.map((item) => `<button type="button" aria-pressed="${item.id === calcBoxId}"
      data-box="${escapeAttr(item.id)}" onclick="openCalcBox(this.dataset.box)">${escapeHtml(item.name || machineText("Tủ chưa đặt tên", "Unnamed"))}</button>`).join("")}
    ${renderCalcAdd("boxes", data.boxes, machineText("Thêm tủ", "Add enclosure"))}</div>`;
  if (!box) return `${tabs}<p class="calc-empty">${machineText("Thêm từng tủ điện, hộp remote của máy để tính nhiệt riêng.", "Add each enclosure or remote box to calculate its heat.")}</p>`;
  const path = "boxes/" + box.id;
  const copy = canEditCalc() && data.loads.length ? `<button type="button" class="small-btn" onclick="copyLoadsToBox()">${ic("copy")} ${machineText("Lấy từ bảng công suất", "Copy from loads")}</button>` : "";
  const remove = canEditCalc() ? `<button type="button" class="icon-btn danger" data-box="${escapeAttr(box.id)}" onclick="deleteCalcRow('boxes',this.dataset.box)"
    title="${machineText("Xóa tủ này", "Delete enclosure")}" aria-label="${machineText("Xóa tủ này", "Delete enclosure")}">${ic("trash")}</button>` : "";
  return `<div class="calc-box-bar">${tabs}${remove}</div>
    ${renderCalcFields(path, box, CALC_FIELDS.boxes.filter((field) => !field.part), data)}
    ${renderCalcHead(machineText("Thiết bị trong tủ", "Devices inside"), copy + renderCalcAdd(path + "/devices", box.devices, machineText("Thêm thiết bị", "Add device")),
      machineText("Nhập nhiệt tỏa ra, không phải công suất tiêu thụ.", "Enter dissipated heat, not power consumption."))}
    ${renderCalcTable(path + "/devices", box.devices, data, machineText("Chỉ thêm thiết bị nằm trong tủ, kể cả điện trở xả.", "Add only devices inside the enclosure, including brake resistors."))}
    ${renderCalcHead(machineText("Quạt dự kiến", "Planned fans"), renderCalcAdd(path + "/fans", box.fans, machineText("Thêm quạt", "Add fan")),
      machineText("Mỗi dòng là một phương án.", "Each row is one option."))}
    ${box.fans.length ? renderCalcTable(path + "/fans", box.fans, data, "") : ""}
    ${renderCalcFields(path, box, CALC_FIELDS.boxes.filter((field) => field.part), data)}`;
}

function renderLeakInputs(data) {
  return `${renderCalcHead(machineText("Số đo cả máy", "Whole-machine reading"), "", machineText("Kẹp chung R, S, T trước ELB, không kẹp dây PE. Lấy số lớn nhất.", "Clamp R, S, T together before the ELB, without PE. Use the highest reading."))}
    ${renderCalcFields("leak", data.leak, CALC_FIELDS.leak, data)}
    ${renderCalcHead(machineText("Tính từ catalog", "From catalogs"), renderCalcAdd("leaks", data.leaks, machineText("Thêm thiết bị", "Add device")),
      machineText("Quy đổi theo điện áp pha-đất và tần số của máy.", "Converted to the machine's L-PE voltage and frequency."))}
    ${renderCalcTable("leaks", data.leaks, data, machineText("Thêm noise filter, servo amp, biến tần, bộ nguồn để ước tính trước khi có máy.", "Add noise filters, servo amps, inverters and supplies to estimate before the machine exists."))}
    ${renderCalcHead(machineText("Nhật ký đo từng trường hợp", "Readings by case"), renderCalcAdd("leakLog", data.leakLog, machineText("Thêm lần đo", "Add reading")))}
    ${renderCalcTable("leakLog", data.leakLog, data, machineText("Tách từng nhánh khi dòng rò cao hoặc ELB nhảy.", "Split by branch when leakage is high or the ELB trips."))}
    ${renderCalcFields("common", data.common, commonFields("leak"), data)}
    ${renderCalcGuide(machineText("Cách đo dòng rò", "How to measure leakage"), [
      machineText("Chỉ người được giao quyền mới đo khi máy có điện.", "Only authorized people may measure a live machine."),
      machineText("Kẹp chung R, S, T (và N nếu có) ở phía trước ELB. Có thể kẹp riêng dây PE để so: hai số lệch nhiều nghĩa là có đường đất khác.", "Clamp R, S, T (and N if present) before the ELB. Clamp PE alone to compare: a large gap means another earth path."),
      machineText("Đo ba lần: chỉ đóng nguồn, servo ON đứng yên, chạy Auto đủ tải.", "Measure three times: power on, servo ON at standstill, Auto at full load."),
      machineText("Ghi cả số có lọc 50/60 Hz và số toàn dải. Toàn dải lớn hơn nhiều là do sóng mang của servo, biến tần.", "Record both the 50/60 Hz filtered and full-band values. A much higher full-band value comes from servo or inverter carriers."),
    ])}`;
}

function renderGroundInputs(data) {
  return `${renderCalcHead(machineText("Thông mạch PE của máy", "Machine PE continuity"), renderCalcAdd("bonding", data.bonding, machineText("Thêm điểm đo", "Add point")),
      machineText("Đo tại xưởng, đã cắt điện.", "Measured in the workshop, power off."))}
    ${renderCalcFields("bond", data.bond, CALC_FIELDS.bond, data)}
    ${renderCalcTable("bonding", data.bonding, data, machineText("Thêm cửa tủ, khung máy, vỏ motor, vỏ robot, bảng vận hành, máng cáp.", "Add doors, frame, motor and robot housings, operator panel, cable trays."))}
    ${renderCalcHead(machineText("Điện trở cọc đất", "Earth electrode resistance"), renderCalcAdd("earth", data.earth, machineText("Thêm lần đo", "Add reading")),
      machineText("Đất của xưởng không thay cho đất ở nhà khách, phải đo lại nơi lắp.", "Workshop earth does not stand in for the customer's site; measure again there."))}
    ${renderCalcTable("earth", data.earth, data, machineText("Thêm số đo ở xưởng và ở nơi lắp đặt.", "Add readings from the workshop and the installation site."))}
    ${renderCalcFields("common", data.common, commonFields("earth"), data)}
    ${renderCalcGuide(machineText("Cách đo thông mạch PE và điện trở đất", "How to measure PE and earth resistance"), [
      machineText("Cắt nguồn, khóa và treo thẻ, chờ tụ của servo, biến tần xả hết rồi xác nhận không còn điện áp.", "Isolate, lock and tag, wait for servo and inverter capacitors to discharge, then prove dead."),
      machineText("Thông mạch PE: đo từ cực PE nguồn vào tới từng điểm, dòng thử 0.2 đến 10 A, áp không tải tối đa 24 V, trừ điện trở dây đo. Đồng hồ vạn năng chỉ để dò đứt dây.", "PE continuity: from the incoming PE terminal to each point, 0.2 to 10 A test current, 24 V maximum open circuit, minus lead resistance. A multimeter only finds broken wires."),
      machineText("PE không đạt thì dừng, không đóng điện.", "If PE fails, stop and do not energize."),
      machineText("Điện trở cọc đất: phương pháp 3 cực, cực P cách 5 đến 10 m, cực C cách 10 đến 20 m, hoặc kẹp đo vòng khi có nhiều cọc song song.", "Earth electrode: 3-pole method with P at 5 to 10 m and C at 10 to 20 m, or clamp-on when electrodes are in parallel."),
      machineText("Tham khảo Nhật: loại D tối đa 100 Ω (thiết bị tới 300 V), loại C tối đa 10 Ω (trên 300 V). Nước khác theo quy định sở tại.", "Japan: class D up to 100 Ω (equipment up to 300 V), class C up to 10 Ω (above 300 V). Follow local rules elsewhere."),
    ])}`;
}

/* ===================== BỐN PHẦN: KẾT QUẢ ===================== */
const calcList = (rows, key) => rows.map((row) => row[key] || machineText("dòng chưa đặt tên", "unnamed row")).join(", ");

// Thang đo: mỗi hàng một thanh, vạch đứng là ngưỡng.
function renderCalcScale(rows, limits, unit, min = 0) {
  const values = [...rows.map((row) => row.value), ...limits.map((limit) => limit.value)].filter(isNumber);
  if (!rows.some((row) => isNumber(row.value))) return "";
  const max = min + (Math.max(...values) - min) * 1.12 || 1;
  const at = (value) => `${Math.min(100, Math.max(0, (value - min) / (max - min) * 100)).toFixed(2)}%`;
  return `<div class="calc-scale">${rows.filter((row) => isNumber(row.value)).map((row) => `<div class="calc-scale-row ${row.status}"><span>${escapeHtml(row.label)}</span>
      <b>${calcNumber(row.value, row.digits ?? 1)} ${unit}</b><i><em style="width:${at(row.value)}"></em>${
        limits.filter((limit) => isNumber(limit.value)).map((limit) => `<u style="left:${at(limit.value)}"></u>`).join("")}</i></div>`).join("")}
    ${limits.some((limit) => isNumber(limit.value)) ? `<p>${limits.filter((limit) => isNumber(limit.value)).map((limit) => `${limit.label} ${calcNumber(limit.value, 1)} ${unit}`).join(", ")}</p>` : ""}</div>`;
}

function renderCalcVerdict(status, reason) {
  return `<div class="calc-verdict ${status}"><strong>${machineText(...CALC_STATUS[status])}</strong><p>${reason}</p></div>`;
}

function renderCalcValues(items) {
  return `<dl class="calc-values">${items.filter(Boolean).map(([label, value, note]) => `<div><dt>${label}${note ? `<small>${note}</small>` : ""}</dt><dd>${value}</dd></div>`).join("")}</dl>`;
}

function powerReason({ status, missing, max, required, recommended }, common) {
  if (status === "none") return machineText("Thêm tải để tính dòng và công suất.", "Add loads to calculate current and power.");
  if (!(common.voltage > 0) && missing.length) return machineText("Nhập điện áp dây của máy.", "Enter the line voltage.");
  if (missing.length) return machineText("Thiếu pha đấu, dòng hoặc W và cosφ: ", "Missing phase, current, or W and cosφ: ") + escapeHtml(calcList(missing, "name"));
  if (!(common.elbA > 0)) return machineText(`Cần aptomat từ ${calcNumber(required, 1)} A. Nhập định mức ELB để kết luận.`, `Needs a breaker of ${calcNumber(required, 1)} A or more. Enter the ELB rating to decide.`);
  if (status === "ng") return machineText(`Dòng ${calcNumber(max, 1)} A vượt ELB ${common.elbA} A.`, `${calcNumber(max, 1)} A exceeds the ${common.elbA} A ELB.`);
  if (status === "warn") return machineText(`ELB ${common.elbA} A chưa đủ hệ số an toàn, cần từ ${calcNumber(required, 1)} A${recommended ? `, chọn ${recommended} A` : ""}.`, `The ${common.elbA} A ELB lacks margin; use ${calcNumber(required, 1)} A or more${recommended ? `, pick ${recommended} A` : ""}.`);
  return machineText(`ELB ${common.elbA} A đủ cho dòng cần ${calcNumber(required, 1)} A.`, `The ${common.elbA} A ELB covers the required ${calcNumber(required, 1)} A.`);
}

function renderPowerResult(result, { common }) {
  const { lines, max } = result;
  const color = (value) => !(common.elbA > 0) ? "missing" : value > common.elbA ? "ng" : value * calcDefault(common, "cbFactor") > common.elbA ? "warn" : "ok";
  return renderCalcVerdict(result.status, powerReason(result, common))
    + (result.rows.length ? renderCalcScale(Object.entries(lines).map(([label, value]) => ({ label: machineText("Dây ", "Line ") + label, value, status: color(value), digits: 2 })),
      [{ label: "ELB", value: common.elbA }], "A")
    + renderCalcValues([
      [machineText("Tổng công suất", "Total power"), `${calcNumber(result.kva)} kVA`, machineText("ghi vào trang 1 bản vẽ", "for drawing page 1")],
      [machineText("Theo dây nặng nhất", "By heaviest line"), `${calcNumber(result.maxKva)} kVA`, common.system === "1P" ? "U × Imax" : "√3 × U × Imax"],
      [machineText("Dòng dây lớn nhất", "Highest line current"), `${calcNumber(max)} A`, machineText("cộng số học, trường hợp xấu nhất", "arithmetic sum, worst case")],
      [machineText("Aptomat cần", "Breaker needed"), `${calcNumber(result.required, 1)} A`, `Imax × ${calcDefault(common, "cbFactor")}`],
      [machineText("Định mức đề xuất", "Suggested rating"), result.recommended ? `${result.recommended} A` : result.required ? machineText("Ngoài dải", "Out of range") : "—"],
      [machineText("Lệch pha", "Imbalance"), `${calcNumber(result.imbalance * 100, 0)} %`, "(Imax − Imin) / Imax"],
    ]) : "");
}

function heatReason(item) {
  if (item.status === "none") return machineText("Nhập kích thước tủ và thiết bị bên trong.", "Enter the enclosure size and its devices.");
  if (!item.hasInputs) return machineText("Nhập đủ rộng, cao, sâu, Ta và Ti.", "Enter width, height, depth, Ta and Ti.");
  if (!item.devices.length) return machineText("Thêm thiết bị tỏa nhiệt trong tủ.", "Add the heat-producing devices.");
  if (item.missing.length) return machineText("Thiếu số liệu nhiệt hoặc ngoài bảng ước tính: ", "Missing heat data or outside the estimate table: ") + escapeHtml(calcList(item.missing, "name"));
  if (item.delta <= 0) return machineText(`Môi trường nóng bằng hoặc hơn mức cho phép, quạt không giúp được. Cần điều hòa tủ khoảng ${calcNumber(item.cooling, 0)} W.`, `Ambient is at or above the limit, so fans cannot help. Use about ${calcNumber(item.cooling, 0)} W of cooling.`);
  if (!item.excess) return machineText(`Tự tản nhiệt đủ, tủ khoảng ${calcNumber(item.passive, 1)} °C.`, `Natural cooling is enough, about ${calcNumber(item.passive, 1)} °C inside.`);
  const fan = item.fans.find((entry) => entry.status === "ok");
  if (fan) return machineText(`Đạt khi dùng quạt ${escapeHtml(fan.row.model || "")}, tủ khoảng ${calcNumber(fan.temperature, 1)} °C.`, `OK with fan ${escapeHtml(fan.row.model || "")}, about ${calcNumber(fan.temperature, 1)} °C inside.`);
  return machineText(`Cần quạt định mức từ ${calcNumber(item.ratedFlow)} m³/min.`, `Needs fans rated ${calcNumber(item.ratedFlow)} m³/min or more.`)
    + (item.status === "ng" ? machineText(" Quạt đã nhập chưa đủ.", " The listed fans are not enough.") : "");
}

function renderHeatResult({ boxes }) {
  const item = boxes.find(({ box }) => box.id === calcBoxId);
  if (!item) return renderCalcVerdict("none", machineText("Thêm tủ để tính nhiệt.", "Add an enclosure to calculate heat."));
  const { box } = item;
  const estimated = item.devices.some(({ row }) => isEstimatedHeat(row.method));
  return renderCalcVerdict(item.status, heatReason(item))
    + (item.hasInputs && item.devices.length ? renderCalcScale([
      { label: machineText("Không quạt", "No fan"), value: item.passive, status: item.missing.length ? "missing" : item.passive <= box.ti ? "ok" : "ng" },
      ...item.fans.map((fan) => ({ label: fan.row.model || machineText("Quạt", "Fan"), value: fan.temperature, status: fan.status }))],
      [{ label: machineText("Cho phép", "Allowed"), value: box.ti }], "°C", Math.min(box.ta, box.ti)) : "")
    + renderCalcValues([
      [machineText("Tổng nhiệt", "Total heat"), `${calcNumber(item.heat, 1)} W`, estimated && machineText("có thiết bị ước tính theo bảng OHM", "includes estimates from the OHM table")],
      [machineText("Nhiệt thiết kế Q", "Design heat Q"), `${calcNumber(item.design, 1)} W`, `× ${calcDefault(box, "safety")}`],
      [machineText("Diện tích tản nhiệt A", "Effective area A"), `${calcNumber(item.area, 3)} m²`, machineText("theo hệ số từng mặt", "by surface factor")],
      [machineText("Tản tự nhiên", "Natural cooling"), item.delta === null ? "—" : `${calcNumber(item.natural, 1)} W`, "k × A × (Ti − Ta)"],
      [machineText("Quạt định mức cần", "Rated fan flow"), item.ratedFlow === null ? "—" : `${calcNumber(item.ratedFlow)} m³/min`, machineText(`đã chia hệ số ${calcDefault(box, "fanFactor")}`, `after dividing by ${calcDefault(box, "fanFactor")}`)],
      item.cooling !== null && [machineText("Công suất lạnh cần", "Cooling needed"), `${calcNumber(item.cooling, 0)} W`, "Q + k × S × (Ta − Ti)"],
    ]) + `<p class="calc-note">${machineText("Đây là nhiệt độ trung bình. Phía trên tủ và khe giữa các servo amp nóng hơn, cần đo khi chạy đủ tải.", "This is an average. The top of the enclosure and gaps between servo amps run hotter; measure at full load.")}</p>`;
}

function leakReason(item) {
  if (item.trips.length) return machineText("ELB đã nhảy khi đo: ", "The ELB tripped during: ") + escapeHtml(calcList(item.trips, "setup"));
  if (item.measured === null) {
    if (item.status === "none") return machineText("Nhập số đo cả máy, hoặc tính trước từ catalog.", "Enter the whole-machine reading, or estimate from catalogs.");
    if (item.missing.length) return machineText("Thiếu mA: ", "Missing mA: ") + escapeHtml(calcList(item.missing, "name"));
    return machineText("Mới có số tính hoặc số đo từng nhánh. Cần số đo cả máy để kết luận.", "Only calculated or branch values so far. A whole-machine reading is needed.");
  }
  if (!item.elb) return machineText("Nhập dòng nhạy IΔn của ELB để so sánh.", "Enter the ELB sensitivity to compare.");
  const percent = calcNumber(item.measured / item.elb * 100, 1);
  if (item.status === "ok") return machineText(`Bằng ${percent}% IΔn, trong mục tiêu ${calcNumber(item.target, 1)} mA.`, `${percent}% of IΔn, within the ${calcNumber(item.target, 1)} mA target.`);
  if (item.status === "warn") return machineText(`Bằng ${percent}% IΔn, quá mục tiêu ${calcNumber(item.target, 1)} mA. Đo từng nhánh để tìm nguồn rò.`, `${percent}% of IΔn, above the ${calcNumber(item.target, 1)} mA target. Measure by branch.`);
  return machineText(`Bằng ${percent}% IΔn, ELB được phép tác động từ ${calcNumber(item.limit, 1)} mA.`, `${percent}% of IΔn; the ELB may trip from ${calcNumber(item.limit, 1)} mA.`);
}

function renderLeakResult(item, { common }) {
  const highest = Math.max(item.measured ?? 0, item.computed ?? 0);
  return renderCalcVerdict(item.status, leakReason(item))
    + renderCalcScale([{ label: machineText("Số đo", "Measured"), value: item.measured, status: item.status, digits: 2 },
      { label: machineText("Tính từ catalog", "From catalogs"), value: item.computed, status: item.computedStatus, digits: 2 }],
    [{ label: machineText("Mục tiêu", "Target"), value: item.target }, { label: machineText("ELB có thể nhảy từ", "may trip from"), value: item.limit }], "mA")
    + renderCalcValues([
      [machineText("Điện áp pha-đất", "L-PE voltage"), item.voltage ? `${calcNumber(item.voltage, 1)} V` : "—",
        isNumber(common.measuredVoltage) ? machineText("số đo thực", "measured") : common.grounding === "Y" ? "U / √3" : machineText("lấy điện áp dây, trường hợp xấu nhất", "line voltage, worst case")],
      item.measured !== null && [machineText("Số đo / IΔn", "Measured / IΔn"), item.elb ? `${calcNumber(item.measured / item.elb * 100, 1)} %` : "—"],
      item.computed !== null && [machineText("Tính / IΔn", "Calculated / IΔn"), item.elb ? `${calcNumber(item.computed / item.elb * 100, 1)} %` : "—"],
      highest > 0 && [machineText("IΔn theo Mitsubishi", "IΔn per Mitsubishi"), `≥ ${calcNumber(highest * 10, 0)} mA`, machineText("10 lần dòng rò, chỉ tham khảo", "10 × leakage, reference only")],
    ])
    + (highest > 10 ? `<p class="calc-note">${machineText("Dòng PE thường trực trên 10 mA: IEC 60204-1 đòi biện pháp thêm cho dây PE (PE từ 10 mm² Cu, PE thứ hai, hoặc giám sát đứt PE). Đối chiếu bản tiêu chuẩn đang áp dụng.", "Continuous PE current above 10 mA: IEC 60204-1 asks for extra PE measures (10 mm² Cu or more, a second PE, or PE monitoring). Check the edition in force.")}</p>` : "");
}

function groundReasons({ bonding, earth }) {
  const pe = bonding.status === "none" ? machineText("chưa đo", "not measured")
    : bonding.limit === null ? machineText("nhập giới hạn mΩ để kết luận", "enter the mΩ limit to decide")
    : bonding.status === "missing" ? machineText("còn điểm chưa có số đo", "some points have no reading")
    : bonding.status === "ng" ? machineText("quá giới hạn ở ", "over the limit at ") + escapeHtml(calcList(bonding.points.filter((item) => item.status === "ng").map((item) => item.row), "point"))
    : machineText(`${bonding.points.length} điểm trong giới hạn`, `${bonding.points.length} points within the limit`);
  const ground = earth.status === "none" ? machineText("chưa đo", "not measured")
    : earth.status === "missing" ? machineText("còn dòng thiếu nơi đo hoặc số đo", "some rows lack a place or reading")
    : earth.status === "ng" ? machineText(`${calcNumber(earth.max)} Ω, quá giới hạn ${calcNumber(earth.limit, 0)} Ω`, `${calcNumber(earth.max)} Ω, over the ${calcNumber(earth.limit, 0)} Ω limit`)
    : !earth.siteMeasured ? machineText("mới đạt ở xưởng, cần đo lại tại nơi lắp", "OK in the workshop only; measure again on site")
    : machineText(`${calcNumber(earth.max)} Ω, trong giới hạn`, `${calcNumber(earth.max)} Ω, within the limit`);
  return [["PE: ", pe], [machineText("Cọc đất: ", "Earth: "), ground]].map((parts) => parts.join("")).join("<br>");
}

function renderGroundResult(item) {
  const { bonding, earth } = item;
  return renderCalcVerdict(item.status, groundReasons(item))
    + renderCalcScale(bonding.points.map(({ row, status }) => ({ label: row.point || "PE", value: row.mohm, status })), [{ label: machineText("Giới hạn", "Limit"), value: bonding.limit }], "mΩ")
    + renderCalcScale(earth.records.map(({ row, status }) => ({ label: row.electrode || machineText(...(CALC_PLACES[row.place] || ["Cọc đất", "Earth"])), value: row.ohm, status })),
      [{ label: machineText("Giới hạn", "Limit"), value: earth.limit }], "Ω")
    + renderCalcValues([
      [machineText("PE lớn nhất", "Highest PE"), bonding.max === null ? "—" : `${calcNumber(bonding.max, 1)} mΩ`, machineText("IEC/EN 60204-1 không cho số cố định, so với cột lý thuyết", "IEC/EN 60204-1 gives no fixed value; compare with theory")],
      [machineText("Cọc đất lớn nhất", "Highest earth"), earth.max === null ? "—" : `${calcNumber(earth.max)} Ω`],
      [machineText("Giới hạn theo loại đất", "Limit by class"), `${calcNumber(earth.classLimit)} Ω`],
      [machineText("Giới hạn theo ELB", "Limit by ELB"), earth.touchLimit === null ? "—" : `${calcNumber(earth.touchLimit, 0)} Ω`, machineText("điện áp tiếp xúc / IΔn", "touch voltage / IΔn")],
    ]);
}

/* ===================== KHUNG CỦA TAB ===================== */
// Ký hiệu nằm trên dây của sơ đồ một sợi: aptomat, tủ tỏa nhiệt, vòng ZCT, tiếp địa.
const CALC_SYMBOLS = {
  power: '<path class="cover" d="M14 14h24v16H14z"/><path d="M0 22h14m-4-4 8 8m0-8-8 8M48 22H38L18 10"/>',
  heat: '<rect class="cover" x="8" y="5" width="32" height="34" rx="2"/><path d="M17 32c-4-5 4-7 0-12s4-7 0-9M24 32c-4-5 4-7 0-12s4-7 0-9M31 32c-4-5 4-7 0-12s4-7 0-9"/>',
  leak: '<ellipse cx="24" cy="22" rx="8" ry="17"/><path d="M0 22h48"/><path d="M31 14h9v-9"/>',
  ground: '<path d="M0 22h24v7M10 29h28M15 34.5h18M20 40h8"/>',
};

function calcNodes(result, data) {
  const { power, heat, leak, ground } = result;
  const hottest = maxOf(heat.boxes.map((item) => item.fans.find((fan) => fan.status === "ok")?.temperature ?? item.passive));
  return [
    { key: "power", label: machineText("Công suất", "Power"), status: power.status, value: power.rows.length ? `${calcNumber(power.kva)} kVA` : "—",
      note: power.rows.length ? `${calcNumber(power.max, 1)} A${data.common.elbA ? ` / ELB ${data.common.elbA} A` : ""}` : "" },
    { key: "heat", label: machineText("Nhiệt trong tủ", "Enclosure heat"), status: heat.status, value: heat.total ? `${calcNumber(heat.total, 0)} W` : "—",
      note: hottest === null || !heat.total ? "" : machineText(`tủ tới ${calcNumber(hottest, 1)} °C`, `up to ${calcNumber(hottest, 1)} °C`) },
    { key: "leak", label: machineText("Dòng rò", "Leakage"), status: leak.status, value: leak.measured !== null ? `${calcNumber(leak.measured)} mA` : leak.computed !== null ? `${calcNumber(leak.computed)} mA` : "—",
      note: leak.measured !== null ? machineText("số đo", "measured") : leak.computed !== null ? machineText("tính từ catalog", "from catalogs") : "" },
    { key: "ground", label: machineText("Điện trở đất", "Earthing"), status: ground.status, value: ground.earth.max !== null ? `${calcNumber(ground.earth.max)} Ω` : ground.bonding.max !== null ? `${calcNumber(ground.bonding.max, 1)} mΩ` : "—",
      note: ground.earth.max !== null && ground.bonding.max !== null ? `PE ${calcNumber(ground.bonding.max, 1)} mΩ` : ground.bonding.max !== null ? "PE" : "" },
  ];
}

function renderCalcDiagram(result, data) {
  return calcNodes(result, data).map(({ key, label, status, value, note }) => `<button type="button" class="calc-node ${status}" data-section="${key}" aria-pressed="${calcSection === key}"
    onclick="openCalcSection(this.dataset.section)"><svg viewBox="0 0 48 44" aria-hidden="true">${CALC_SYMBOLS[key]}</svg>
    <span class="calc-node-label">${label}</span><span class="calc-chip">${machineText(...CALC_STATUS[status])}</span>
    <span class="calc-node-value"><strong>${value}</strong><small>${note}</small></span></button>`).join("");
}

const CALC_SECTIONS = {
  power: { inputs: renderPowerInputs, result: renderPowerResult },
  heat: { inputs: renderHeatInputs, result: renderHeatResult },
  leak: { inputs: renderLeakInputs, result: renderLeakResult },
  ground: { inputs: renderGroundInputs, result: renderGroundResult },
};

// Số của cột tính sẵn trong bảng, theo id dòng.
function calcRowOutputs({ power, heat, leak, ground }) {
  const outputs = new Map();
  for (const { row, total } of power.rows) outputs.set(row.id, calcNumber(total));
  for (const { devices, fans } of heat.boxes) {
    for (const { row, total } of devices) outputs.set(row.id, calcNumber(total, 1));
    for (const { row, temperature, status } of fans) outputs.set(row.id, temperature === null ? "—" : `<span class="calc-text ${status}">${calcNumber(temperature, 1)}</span>`);
  }
  for (const { row, total } of leak.rows) outputs.set(row.id, calcNumber(total));
  for (const { row, theory } of ground.bonding.points) outputs.set(row.id, calcNumber(theory, 1));
  return outputs;
}

function refreshCalcResults() {
  const { data } = calcRecord(selectedMachineId);
  const result = calcElectrical(data);
  document.getElementById("calc-diagram").innerHTML = renderCalcDiagram(result, data);
  document.getElementById("calc-result").innerHTML = CALC_SECTIONS[calcSection].result(result[calcSection], data);
  fillCalcOutputs(result);
}

function fillCalcOutputs(result) {
  const outputs = calcRowOutputs(result);
  for (const cell of document.querySelectorAll("[data-calc-out]")) cell.innerHTML = outputs.get(cell.dataset.calcOut) ?? "—";
}

function calcSaveText(record) {
  if (record.error === "save") return machineText("Chưa lưu được. Kiểm tra mạng rồi bấm Lưu lại.", "Not saved. Check the connection, then save again.");
  if (record.saving || record.timer) return machineText("Đang lưu…", "Saving…");
  return record.savedAt ? machineText(`Đã lưu lúc ${fmtTime(record.savedAt)}`, `Saved at ${fmtTime(record.savedAt)}`) : "";
}

function showCalcSaveState() {
  const element = document.getElementById("calc-save-state");
  if (!element) return;
  const record = calcRecord(selectedMachineId);
  element.classList.toggle("error", record.error === "save");
  element.innerHTML = calcSaveText(record) + (record.error === "save" ? ` <button type="button" class="small-btn" onclick="flushCalc(selectedMachineId)">${machineText("Lưu lại", "Save again")}</button>` : "");
}

function renderMachineElectrical(machine) {
  const record = calcRecord(machine.id);
  if (!record.ready) {
    return `<section class="machine-card"><p class="calc-empty" role="status">${record.error
      ? machineText("Không tải được số liệu tính toán điện. Kiểm tra mạng rồi tải lại trang.", "Could not load the calculation. Check the connection and reload the page.")
      : machineText("Đang tải số liệu…", "Loading…")}</p></section>`;
  }
  const { data } = record;
  const section = CALC_SECTIONS[calcSection];
  const inputs = section.inputs(data); // chạy trước vì có thể chọn lại tủ đang mở
  const result = calcElectrical(data);
  // Ô kết quả trong bảng được điền sau khi trang đã vẽ xong.
  queueMicrotask(() => { fillCalcOutputs(result); showCalcSaveState(); });
  return `<section class="machine-card calc">
    <div class="calc-top">
      ${renderCalcFields("common", data.common, commonFields(undefined), data)}
      <div class="calc-actions">
        ${hasPermission("data:export") ? `<button type="button" class="btn-primary" onclick="exportElectricalExcel(selectedMachineId,this)">${ic("download")} ${machineText("Xuất Excel", "Export Excel")}</button>` : ""}
        <span id="calc-save-state" role="status"></span>
      </div>
    </div>
    <div class="calc-diagram" id="calc-diagram">${renderCalcDiagram(result, data)}</div>
    <div class="calc-body">
      <div class="calc-inputs">${inputs}</div>
      <aside class="calc-result" id="calc-result" aria-label="${machineText("Kết quả", "Result")}">${section.result(result[calcSection], data)}</aside>
    </div>
    <datalist id="calc-people">${deptEmployees(activeDeptId).map((employee) => `<option value="${escapeAttr(employee.name)}">`).join("")}</datalist>
  </section>`;
}
