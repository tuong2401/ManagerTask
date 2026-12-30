/* =====================================================================
   05-storage.js — Đồng bộ dữ liệu với Firebase Firestore (hoặc chế độ xem thử)
   initStorage() nạp dữ liệu lúc khởi động, saveData() lưu mỗi khi có thay đổi.
   ===================================================================== */

/* ===================== STORAGE (Firebase Firestore) ===================== */
let changeHistory = [];
// Approval signatures: [{ id, image }], image = small data URL. Requests point to one by
// signatureId, so an image used on many requests is stored once.
let leaveSignatures = [];
let demoHistoryBaseline;
let clearingChangeHistory = false;

function canClearChangeHistory() {
  return !LOGIN_ENABLED || ["admin", "director"].includes(currentUser?.accessLevel);
}

async function clearChangeHistory() {
  if (!canClearChangeHistory() || clearingChangeHistory ||
      !confirm(machineText("Xóa toàn bộ lịch sử thay đổi của cả hai bộ phận Thiết kế điện và Thiết kế cơ khí?",
        "Delete all change history of both the Electrical and Mechanical Design departments?"))) return;
  clearingChangeHistory = true;
  render();
  try {
    if (IS_CONFIGURED) {
      try {
        await deleteCollectionHistory();
      } catch (e) {
        if (e.code !== "permission-denied" || !(historyInDocument || historyError)) throw e;
      }
      await db.collection("tcc").doc("data").update({ changeHistory: [] });
    }
    documentHistory = [];
    collectionHistory = [];
    changeHistory = [];
  } catch {
    alert(machineText("Chưa xóa được toàn bộ lịch sử. Vui lòng thử lại.", "Could not delete all change history. Try again."));
  } finally {
    clearingChangeHistory = false;
    render();
  }
}

function historyComparable(value) {
  return JSON.stringify(value, (_, item) => item && Object.getPrototypeOf(item) === Object.prototype
    ? Object.fromEntries(Object.keys(item).sort().map((key) => [key, item[key]]))
    : item);
}

// Tên trường spec trong lịch sử. Mỗi bộ phận có danh sách spec riêng trên cùng một máy.
const SPEC_HISTORY_LABELS = { specs: "Spec", mechanicalSpecs: "Spec cơ khí" };

function historyFields(before, after, path = "") {
  const details = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const oldValue = before[key];
    const newValue = after[key];
    if (historyComparable(oldValue) === historyComparable(newValue)) continue;
    const field = path + key;
    if (/password|secret|token|^pin$|^reason$|^signatureId$|^employeeCode$|^code$/i.test(key)) {
      details.push({ field, hidden: true });
    } else if (Object.hasOwn(SPEC_HISTORY_LABELS, key) && (Array.isArray(oldValue) || Array.isArray(newValue))) {
      const previous = new Map((oldValue || []).map((spec) => [spec.id, spec]));
      const current = new Map((newValue || []).map((spec) => [spec.id, spec]));
      for (const id of new Set([...previous.keys(), ...current.keys()])) {
        const oldSpec = previous.get(id);
        const newSpec = current.get(id);
        details.push(...historyFields(oldSpec || {}, newSpec || {}, `${SPEC_HISTORY_LABELS[key]} · ${newSpec?.title || oldSpec?.title} · `));
      }
    } else if (typeof (oldValue ?? newValue) === "object" && (oldValue || newValue)) {
      details.push(...historyFields(oldValue || {}, newValue || {}, field + " · "));
    } else if (key !== "id") {
      details.push({ field, before: oldValue ?? null, after: newValue ?? null });
    }
  }
  return details;
}

function collectChanges(before, after) {
  return Object.keys(after).flatMap((type) => {
    const previous = new Map((before[type] || []).map((item) => [item.id, item]));
    const changes = [];
    for (const item of after[type]) {
      const old = previous.get(item.id);
      previous.delete(item.id);
      if (!old) {
        changes.push(historyChange(type, item, "add"));
        continue;
      }
      const details = historyFields(old, item);
      if (details.length) changes.push({ ...historyChange(type, item, "update"), details });
    }
    for (const item of previous.values()) changes.push(historyChange(type, item, "delete"));
    return changes;
  });
}

function historyChange(type, item, action) {
  return {
    type, action, itemId: item.id,
    departmentId: type === "departments" ? item.id : item.departmentId || "",
    label: type === "leaveRequests" ? "" : item.name || item.title || "",
  };
}

function currentStorageData() {
  return { departments, employees, tasks, leaveRequests, machines };
}

// Dữ liệu trên server đã chuẩn hóa ở lần đồng bộ gần nhất. So với bản này để biết phần nào người dùng vừa sửa.
let serverData = null;
let serverRevision = 0;
// Snapshot tới trong lúc đang lưu được giữ lại, lưu xong mới xử lý.
let heldSnapshot = null;
let runningSave = null;
let queuedSave = null;

const uniqueIdList = (value) => Array.isArray(value) && value.every((item) => item?.id) &&
  new Set(value.map((item) => item.id)).size === value.length;
const isPlainObject = (value) => Boolean(value) && Object.getPrototypeOf(value) === Object.prototype;

// Gộp 3 bên: áp dụng những gì local đã đổi so với base lên remote, phần còn lại giữ theo remote.
function mergeChanges(base, local, remote) {
  const localJson = historyComparable(local);
  const baseJson = historyComparable(base);
  const remoteJson = historyComparable(remote);
  if (localJson === remoteJson || baseJson === remoteJson) return local;
  if (localJson === baseJson) return remote;
  if ([base, local, remote].every(isPlainObject)) {
    const merged = {};
    for (const key of new Set([...Object.keys(remote), ...Object.keys(local)])) {
      const value = mergeChanges(base[key], local[key], remote[key]);
      if (value !== undefined) merged[key] = value;
    }
    return merged;
  }
  if ([base, local, remote].every(uniqueIdList)) return mergeLists(base, local, remote);
  return local;
}

function mergeLists(base, local, remote) {
  const baseById = new Map(base.map((item) => [item.id, item]));
  const localById = new Map(local.map((item) => [item.id, item]));
  const remoteById = new Map(remote.map((item) => [item.id, item]));
  const merged = new Map();
  for (const item of remote) {
    const old = baseById.get(item.id);
    const mine = localById.get(item.id);
    if (!old) merged.set(item.id, item);
    else if (mine) merged.set(item.id, mergeChanges(old, mine, item));
  }
  // Mục đã bị người khác xóa thì không tạo lại, chỉ thêm mục mới của local.
  for (const item of local) {
    if (!baseById.has(item.id) && !remoteById.has(item.id)) merged.set(item.id, item);
  }
  const reordered = local.filter((item) => baseById.has(item.id)).map((item) => item.id).join() !==
    base.filter((item) => localById.has(item.id)).map((item) => item.id).join();
  const [first, second] = reordered ? [local, remote] : [remote, local];
  const order = first.map((item) => item.id).filter((id) => merged.has(id));
  const placed = new Set(order);
  second.forEach((item, index) => {
    if (!merged.has(item.id) || placed.has(item.id)) return;
    // Đặt ngay sau mục đứng trước nó trong danh sách gốc.
    order.splice(index ? order.indexOf(second[index - 1].id) + 1 || order.length : 0, 0, item.id);
    placed.add(item.id);
  });
  return order.map((id) => merged.get(id));
}

function applyElectricalRoster(data, dept) {
  const members = electricalEmployees(dept.id, data.employees.filter((e) => e.departmentId === dept.id));
  const memberIds = new Set(members.map((e) => e.id));
  data.employees = [...data.employees.filter((e) => e.departmentId !== dept.id), ...members];
  data.tasks = data.tasks.map((task) => task.departmentId === dept.id && task.assigneeId && !memberIds.has(task.assigneeId)
    ? { ...task, assigneeId: "" } : task);
}

function normalizeStorageData(raw) {
  const data = {
    departments: (raw.departments || seedDepartments).map((d) => ({
      ...d,
      type: d.type || ((d.name || "").toLowerCase().includes("kế toán") ? "office" : "tech"),
      hasMachine: d.hasMachine !== undefined ? d.hasMachine : !((d.name || "").toLowerCase().includes("kế toán"))
    })),
    employees: (raw.employees || []).map((e) => ({
      ...e,
      accessLevel: e.accessLevel || (e.role && e.role.toLowerCase().includes("quản lý") ? "dept_manager" : "employee")
    })),
    tasks: (raw.tasks || []).filter((task) => !isUnusedRetiredTask(task)),
    leaveRequests: raw.leaveRequests || [],
    machines: raw.machines || [],
    leaveSignatures: raw.leaveSignatures || [],
  };
  if (!mechanicalDepartment(data.departments)) {
    // Id cố định để các máy tính cùng mở app không tạo ra nhiều bộ phận trùng nhau.
    data.departments.push({ id: "mechanical-design", name: "Thiết Kế Cơ Khí", color: "teal", type: "tech", hasMachine: true });
  }
  const dept = electricalDepartment(data.departments);
  if (dept && !raw.electricalRosterApplied) applyElectricalRoster(data, dept);
  else if (dept && raw.electricalRosterApplied === true) {
    const leads = electricalEmployees(dept.id, data.employees.filter((e) => e.departmentId === dept.id)).slice(0, 2);
    data.employees = [...leads, ...data.employees.filter((employee) =>
      employee.departmentId !== dept.id || !leads.some((lead) => lead.code === String(employee.code).trim()))];
  }
  return data;
}

function seedStorageData() {
  return structuredClone({
    departments: seedDepartments, employees: seedEmployees, tasks: seedTasks,
    leaveRequests: seedLeaves, machines: seedMachines,
  });
}

function syncedData() {
  return { ...currentStorageData(), leaveSignatures };
}

function setSyncedData(data) {
  ({ departments, employees, tasks, leaveRequests, machines, leaveSignatures } = data);
}

function hasUnsavedChanges() {
  return Boolean(serverData) && historyComparable(syncedData()) !== historyComparable(serverData);
}

function applySnapshot(raw) {
  // Bản cũ hơn lần vừa lưu: bỏ qua, nếu không chữ vừa nhập sẽ mất rồi hiện lại.
  if (serverData && (raw.revision || 0) < serverRevision) return;
  const remote = normalizeStorageData(raw);
  const before = historyComparable(syncedData());
  const previousError = syncError;
  const firstLoad = !loaded || !serverData;
  setSyncedData(serverData ? mergeChanges(serverData, syncedData(), remote) : remote);
  serverData = structuredClone(remote);
  serverRevision = raw.revision || 0;
  orderPassword = raw.orderPassword || null;
  documentHistory = raw.changeHistory || [];
  updateChangeHistory();
  loaded = true;
  lastSync = new Date();
  // Còn thay đổi chưa lưu được thì giữ thông báo lỗi.
  if (!hasUnsavedChanges()) syncError = "";
  if (firstLoad) render();
  else if (before !== historyComparable(syncedData()) || deptTab === "history") renderWhenIdle();
  else if (previousError !== syncError) renderSyncBar();
}

function initStorage() {
  if (!IS_CONFIGURED) {
    setSyncedData({ ...seedStorageData(), leaveSignatures: [] });
    demoHistoryBaseline = structuredClone(currentStorageData());
    loaded = true;
    render();
    return;
  }
  const docRef = db.collection("tcc").doc("data");
  docRef.onSnapshot(
    (snap) => {
      if (!snap.exists) {
        // Mất mạng lúc mở app cũng báo "không có dữ liệu". Chỉ tạo dữ liệu mẫu khi server xác nhận chưa có.
        if (snap.metadata.fromCache) return;
        const data = { ...seedStorageData(), electricalRosterApplied: 2 };
        docRef.set(data).catch(() => {});
        serverData = null;
        applySnapshot(data);
        return;
      }
      if (runningSave) heldSnapshot = snap.data();
      else applySnapshot(snap.data());
    },
    (err) => {
      syncError = err.code === "permission-denied"
        ? "Không có quyền truy cập Firestore - kiểm tra lại Security Rules."
        : "Mất kết nối tới Firestore.";
      if (loaded) renderSyncBar();
      else { loaded = true; render(); }
    }
  );
}

/* ===================== LỊCH SỬ THAY ĐỔI ===================== */
// Mỗi lần lưu ghi một document riêng trong collection "tcc" để document "data" không phình to.
// createdAt chỉ có ở document lịch sử, nên sắp xếp theo trường này sẽ không lấy document "data".
const HISTORY_PAGE_SIZE = 300;
let historyLimit = HISTORY_PAGE_SIZE;
let documentHistory = [];     // lịch sử còn nằm trong document "data"
let collectionHistory = [];
let historyHasMore = false;
let historyLoading = false;
let historyError = false;
let stopHistoryListener = null;
// true khi Security Rules không cho ghi document lịch sử: tạm ghi vào document "data" như trước.
let historyInDocument = false;

function historyQuery() {
  return db.collection("tcc").orderBy("createdAt", "desc");
}

function updateChangeHistory() {
  changeHistory = [...documentHistory, ...collectionHistory];
}

// Chỉ tải lịch sử khi tab Lịch sử thay đổi đang mở.
function updateHistoryListener() {
  if (!IS_CONFIGURED) return;
  if (deptTab !== "history") {
    stopHistoryListener?.();
    stopHistoryListener = null;
    return;
  }
  if (stopHistoryListener) return;
  historyLoading = true;
  historyError = false;
  stopHistoryListener = historyQuery().limit(historyLimit).onSnapshot((snap) => {
    collectionHistory = snap.docs.flatMap((doc) => doc.data().entries || []);
    historyHasMore = snap.size === historyLimit;
    historyLoading = false;
    updateChangeHistory();
    renderWhenIdle();
  }, () => {
    historyLoading = false;
    historyError = true;
    renderWhenIdle();
  });
}

function showMoreHistory() {
  historyLimit += HISTORY_PAGE_SIZE;
  stopHistoryListener?.();
  stopHistoryListener = null;
  render();
}

async function deleteCollectionHistory() {
  for (;;) {
    const page = await historyQuery().limit(400).get({ source: "server" });
    if (page.empty) return;
    const batch = db.batch();
    page.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  }
}

window.addEventListener("online", () => { if (hasUnsavedChanges()) saveData(); });

/* ===================== LƯU DỮ LIỆU ===================== */
// Mỗi lúc chỉ có một lần lưu chạy. Sửa tiếp trong khi đang lưu thì gom vào một lần lưu kế tiếp.
function saveData() {
  if (!IS_CONFIGURED) return saveDemoData();
  if (!runningSave) {
    runningSave = writeChanges().finally(() => { runningSave = null; });
    return runningSave;
  }
  queuedSave ??= runningSave.then(() => {
    queuedSave = null;
    return saveData();
  });
  return queuedSave;
}

async function saveDemoData() {
  const data = structuredClone(currentStorageData());
  const changes = collectChanges(demoHistoryBaseline || {}, data);
  demoHistoryBaseline = data;
  if (changes.length) {
    changeHistory.push({ actor: LOGIN_ENABLED ? currentUser?.name || "" : "", changes, createdAt: Date.now() });
    if (deptTab === "history") render();
  }
}

async function writeChanges() {
  if (!serverData) {
    syncError = "Chưa tải được dữ liệu từ Firestore nên chưa thể lưu.";
    renderSyncBar();
    return false;
  }
  const base = serverData;
  const local = structuredClone(syncedData());
  syncing = true;
  let saved = null;
  try {
    try {
      saved = await commitChanges(base, local);
    } catch (e) {
      if (e.code !== "permission-denied" || historyInDocument) throw e;
      historyInDocument = true;
      try {
        saved = await commitChanges(base, local);
      } catch (error) {
        historyInDocument = false;
        throw error;
      }
      console.warn("Security Rules chưa cho ghi lịch sử thành document riêng trong collection tcc.");
    }
    syncError = "";
    lastSync = new Date();
  } catch (e) {
    syncError = e.code === "permission-denied"
      ? "Không có quyền ghi dữ liệu - kiểm tra lại Security Rules."
      : "Lưu dữ liệu thất bại, vui lòng thử lại.";
  }
  syncing = false;
  if (saved) {
    const before = historyComparable(syncedData());
    // Giữ những gì người dùng sửa thêm trong lúc đang lưu.
    setSyncedData(mergeChanges(local, syncedData(), saved.data));
    serverData = structuredClone(saved.data);
    serverRevision = saved.revision;
    if (before !== historyComparable(syncedData())) renderWhenIdle();
  }
  const snapshot = heldSnapshot;
  heldSnapshot = null;
  if (snapshot) applySnapshot(snapshot);
  renderSyncBar();
  return Boolean(saved);
}

function commitChanges(base, local) {
  const docRef = db.collection("tcc").doc("data");
  const createdAt = Date.now();
  const actor = LOGIN_ENABLED ? currentUser?.name || "" : "";
  return db.runTransaction(async (transaction) => {
    const raw = (await transaction.get(docRef)).data() || {};
    const data = structuredClone(mergeChanges(base, local, normalizeStorageData(raw)));
    const usedSignatures = new Set(data.leaveRequests.map((leave) => leave.signatureId));
    data.leaveSignatures = data.leaveSignatures.filter((signature) => usedSignatures.has(signature.id));
    const { leaveSignatures: signatures, ...records } = data;
    const changes = collectChanges(raw, records);
    // Chỉ ghi những danh sách thực sự thay đổi, kể cả khi chỉ đổi thứ tự.
    const update = Object.fromEntries(Object.entries(data)
      .filter(([key, value]) => historyComparable(raw[key]) !== historyComparable(value)));
    if (raw.electricalRosterApplied !== 2) update.electricalRosterApplied = 2;
    const oldHistory = raw.changeHistory || [];
    const entry = { actor, changes, createdAt };
    if (historyInDocument) {
      if (changes.length) update.changeHistory = [...oldHistory, entry];
    } else {
      const newHistoryRef = () => db.collection("tcc").doc("history-" + db.collection("tcc").doc().id);
      // Chuyển lịch sử cũ ra khỏi document "data" trong cùng transaction nên không bị mất giữa chừng.
      if (oldHistory.length) {
        transaction.set(newHistoryRef(), { createdAt: oldHistory.at(-1).createdAt || createdAt, entries: oldHistory });
        update.changeHistory = [];
      }
      if (changes.length) transaction.set(newHistoryRef(), { createdAt, entries: [entry] });
    }
    let revision = raw.revision || 0;
    if (Object.keys(update).length) {
      revision += 1;
      transaction.set(docRef, { ...update, revision }, { merge: true });
    }
    return { data, revision };
  });
}
