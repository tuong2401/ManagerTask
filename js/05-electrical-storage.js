/* =====================================================================
   05-electrical-storage.js — Lưu số liệu tab Tính toán điện của từng máy
   Mỗi máy một document "elec-<id máy>" trong collection "tcc", để document "data" (giới hạn 1 MiB) không phình to.
   Document không có createdAt nên không lẫn vào lịch sử thay đổi. Chỉ tải khi mở tab.
   ===================================================================== */

const CALC_SAVE_DELAY = 800;
const CALC_LISTS = ["loads", "boxes", "leaks", "leakLog", "bonding", "earth"];
const CALC_OBJECTS = ["common", "leak", "bond"];

// id máy -> { data, base, revision, ready, saving, savedAt, error, inMachine, timer }
// base: bản trên server ở lần đồng bộ gần nhất. inMachine: Security Rules không cho ghi document riêng, lưu tạm trong máy.
const calcRecords = new Map();
let calcListener = null; // { machineId, stop }

function normalizeCalcData(raw) {
  const data = structuredClone(raw || {});
  for (const key of CALC_LISTS) data[key] = Array.isArray(data[key]) ? data[key] : [];
  for (const key of CALC_OBJECTS) data[key] = data[key] || {};
  for (const box of data.boxes) {
    box.devices = box.devices || [];
    box.fans = box.fans || [];
  }
  return data;
}

function calcRecord(machineId) {
  if (!calcRecords.has(machineId)) {
    const data = normalizeCalcData(machineById(machineId)?.electricalCalc);
    calcRecords.set(machineId, { data, base: normalizeCalcData(), revision: 0, ready: !IS_CONFIGURED, error: "" });
  }
  return calcRecords.get(machineId);
}

function calcDocument(machineId) { return db.collection("tcc").doc("elec-" + machineId); }

function applyCalcSnapshot(machineId, raw) {
  const record = calcRecord(machineId);
  if (record.ready && (raw?.revision || 0) < record.revision) return;
  const remote = normalizeCalcData(raw?.calc);
  const before = historyComparable(record.data);
  record.data = mergeChanges(record.base, record.data, remote);
  record.base = structuredClone(remote);
  record.revision = raw?.revision || 0;
  const firstLoad = !record.ready;
  record.ready = true;
  record.inMachine = false;
  if (firstLoad) render();
  else if (before !== historyComparable(record.data)) renderWhenIdle();
}

// Gọi mỗi lần vẽ trang: nghe đúng document của máy đang mở tab, rời tab thì ngừng nghe và lưu nốt.
function updateCalcListener() {
  const machineId = view === "department" && deptTab === "machines" && selectedMachineGroup === ELECTRICAL_CALC_KEY && !isMechanicalDept()
    ? selectedMachineId : null;
  if ((calcListener?.machineId ?? null) === machineId) return;
  if (calcListener) {
    calcListener.stop();
    flushCalc(calcListener.machineId);
    calcListener = null;
  }
  if (!machineId || !IS_CONFIGURED) return;
  const opened = calcRecord(machineId);
  if (opened.inMachine && !isCalcDirty(opened)) opened.data = normalizeCalcData(machineById(machineId)?.electricalCalc);
  const listener = { machineId, stop() {} };
  calcListener = listener;
  listener.stop = calcDocument(machineId).onSnapshot((snap) => {
    // Mất mạng lúc mở tab cũng báo "không có dữ liệu": chờ server xác nhận.
    if (!snap.exists && snap.metadata.fromCache) return;
    const record = calcRecord(machineId);
    if (record.saving) record.held = snap.data(); // lưu xong mới xử lý
    else applyCalcSnapshot(machineId, snap.data());
  }, (error) => {
    const record = calcRecord(machineId);
    if (error.code === "permission-denied") useMachineCalcStorage(machineId, record);
    else record.error = "load";
    record.ready = record.ready || error.code === "permission-denied";
    render();
  });
}

function useMachineCalcStorage(machineId, record) {
  console.warn("Security Rules chưa cho ghi document elec-… trong collection tcc: số liệu Tính toán điện lưu tạm trong document data.");
  record.inMachine = true;
  record.base = normalizeCalcData(machineById(machineId)?.electricalCalc);
}

function scheduleCalcSave(machineId) {
  const record = calcRecord(machineId);
  clearTimeout(record.timer);
  record.timer = setTimeout(() => flushCalc(machineId), CALC_SAVE_DELAY);
  showCalcSaveState();
}

const isCalcDirty = (record) => historyComparable(record.data) !== historyComparable(record.base);

// Mỗi máy chỉ có một lần lưu chạy; sửa tiếp trong khi lưu thì lưu thêm một lần nữa.
async function flushCalc(machineId) {
  const record = calcRecord(machineId);
  clearTimeout(record.timer);
  record.timer = null;
  const machine = machineById(machineId);
  if (record.saving || !record.ready || !machine || !isCalcDirty(record)) return showCalcSaveState();
  record.saving = true;
  showCalcSaveState();
  let local = structuredClone(record.data);
  const base = record.base;
  let saved = null;
  try {
    if (IS_CONFIGURED && !record.inMachine) {
      try {
        saved = await commitCalc(machine, base, local);
      } catch (error) {
        if (error.code !== "permission-denied") throw error;
        useMachineCalcStorage(machineId, record);
      }
    }
    if (!saved) {
      // Giữ phần người khác vừa sửa trong cùng máy.
      if (record.inMachine) local = structuredClone(mergeChanges(record.base, local, normalizeCalcData(machine.electricalCalc)));
      machine.electricalCalc = local;
      if (await saveData(electricalDepartment()?.id) === false) throw new Error("save failed");
      saved = { data: local, revision: record.revision };
    } else if (machine.electricalCalc) {
      delete machine.electricalCalc;
      saveData(electricalDepartment()?.id);
    }
    record.data = mergeChanges(local, record.data, saved.data);
    record.base = structuredClone(saved.data);
    record.revision = saved.revision;
    record.savedAt = new Date();
    record.error = "";
  } catch (error) {
    console.error(error);
    record.error = "save";
  }
  record.saving = false;
  if (!record.error && historyComparable(record.data) !== historyComparable(local)) renderWhenIdle();
  const { held } = record;
  record.held = null;
  if (held) applyCalcSnapshot(machineId, held);
  if (!record.error && isCalcDirty(record)) scheduleCalcSave(machineId);
  showCalcSaveState();
}

function commitCalc(machine, base, local) {
  const ref = calcDocument(machine.id);
  const createdAt = Date.now();
  const departmentId = electricalDepartment()?.id || "";
  return db.runTransaction(async (transaction) => {
    const raw = (await transaction.get(ref)).data() || {};
    const remote = normalizeCalcData(raw.calc);
    const data = structuredClone(mergeChanges(base, local, remote));
    const revision = (raw.revision || 0) + 1;
    transaction.set(ref, { machineId: machine.id, calc: data, revision, updatedAt: createdAt });
    const details = calcHistoryDetails(remote, data);
    if (details.length) {
      const change = { type: "machines", action: "update", itemId: machine.id, departmentId, label: machine.name || "", details };
      transaction.set(db.collection("tcc").doc("history-" + db.collection("tcc").doc().id), { createdAt, departmentId,
        entries: [{ actor: LOGIN_ENABLED ? currentUser?.name || "" : "", changes: [change], createdAt }] });
    }
    return { data, revision };
  });
}

// Xóa máy thì xóa luôn số liệu tính toán của máy đó.
function deleteCalc(machineId) {
  if (calcListener?.machineId === machineId) { calcListener.stop(); calcListener = null; }
  clearTimeout(calcRecords.get(machineId)?.timer);
  calcRecords.delete(machineId);
  if (IS_CONFIGURED) calcDocument(machineId).delete().catch((error) => console.warn("Chưa xóa được số liệu tính toán điện của máy", error));
}

/* ---- Lịch sử thay đổi ----
   Mỗi ô đã sửa một dòng: "electricalCalc · Công suất · <tên thiết bị> · Dòng (A)". Xóa dòng chỉ ghi tên của dòng. */
function calcHistoryDetails(before, after) {
  const details = [];
  const add = (path, oldValue, newValue) => details.push({ field: ["electricalCalc", ...path].join(" · "), before: oldValue ?? null, after: newValue ?? null });
  const compareFields = (path, fields, oldItem, newItem) => {
    for (const field of fields) {
      if ((oldItem[field.key] ?? "") !== (newItem[field.key] ?? "")) {
        add([...path, field.label[0]], calcHistoryValue(field, oldItem[field.key]), calcHistoryValue(field, newItem[field.key]));
      }
    }
  };
  const compareList = (path, fields, oldRows, newRows, nested) => {
    const previous = new Map((oldRows || []).map((row) => [row.id, row]));
    const nameOf = (row) => row[fields[0].key] || machineText("(chưa đặt tên)", "(unnamed)");
    for (const row of newRows || []) {
      const old = previous.get(row.id) || {};
      previous.delete(row.id);
      compareFields([...path, nameOf(row)], fields, old, row);
      nested?.([...path, nameOf(row)], old, row);
    }
    for (const row of previous.values()) if (isFilledRow(row)) add(path, nameOf(row), null);
  };
  for (const key of CALC_OBJECTS) compareFields([CALC_PART_LABELS[key][0]], CALC_FIELDS[key], before[key] || {}, after[key] || {});
  for (const key of CALC_LISTS) {
    compareList([CALC_PART_LABELS[key][0]], CALC_FIELDS[key], before[key], after[key], key !== "boxes" ? null : (path, old, box) => {
      compareList([...path, CALC_PART_LABELS.devices[0]], CALC_FIELDS.devices, old.devices, box.devices);
      compareList([...path, CALC_PART_LABELS.fans[0]], CALC_FIELDS.fans, old.fans, box.fans);
    });
  }
  return details;
}

function calcHistoryValue(field, value) {
  if (value == null || value === "") return null;
  return field.options?.[value]?.[0] ?? (field.type === "date" ? dateFieldText(value) : value);
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) for (const [id, record] of calcRecords) if (record.timer) flushCalc(id);
});
window.addEventListener("online", () => { for (const id of calcRecords.keys()) flushCalc(id); });
window.addEventListener("beforeunload", (event) => {
  if ([...calcRecords.values()].some((record) => record.ready && (record.timer || record.saving || record.error === "save"))) event.preventDefault();
});
