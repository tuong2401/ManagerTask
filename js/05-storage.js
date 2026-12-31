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

// Chỉ xóa lịch sử của bộ phận đang mở, lịch sử của bộ phận kia giữ nguyên.
async function clearChangeHistory() {
  const dept = departmentById(activeDeptId);
  if (!dept || !canClearChangeHistory() || clearingChangeHistory ||
      !confirm(machineText(`Xóa toàn bộ lịch sử thay đổi của bộ phận ${dept.name}? Lịch sử của bộ phận khác được giữ nguyên.`,
        `Delete all change history of ${dept.name}? The history of other departments is kept.`))) return;
  clearingChangeHistory = true;
  render();
  try {
    if (IS_CONFIGURED) {
      try {
        await deleteCollectionHistory(dept.id);
      } catch (e) {
        if (e.code !== "permission-denied" || !(historyInDocument || historyError)) throw e;
      }
      const docRef = db.collection("tcc").doc("data");
      await db.runTransaction(async (transaction) => {
        const entries = (await transaction.get(docRef)).data()?.changeHistory || [];
        const kept = historyWithoutDept(entries, dept.id);
        if (historyComparable(kept) !== historyComparable(entries)) transaction.update(docRef, { changeHistory: kept });
      });
    }
    documentHistory = historyWithoutDept(documentHistory, dept.id);
    collectionHistory = historyWithoutDept(collectionHistory, dept.id);
    changeHistory = historyWithoutDept(changeHistory, dept.id);
  } catch {
    alert(machineText("Chưa xóa được toàn bộ lịch sử của bộ phận. Vui lòng thử lại.", "Could not delete all change history of the department. Try again."));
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
const SHORTAGE_HISTORY_LABELS = { electricalShortages: "Hàng thiếu", mechanicalShortages: "Hàng thiếu cơ khí" };
// Danh sách trên máy được ghi lịch sử theo từng mục, thay vì cả danh sách.
const LIST_HISTORY_LABELS = { ...SPEC_HISTORY_LABELS, ...SHORTAGE_HISTORY_LABELS };

function historyFields(before, after, path = "") {
  const details = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const oldValue = before[key];
    const newValue = after[key];
    if (historyComparable(oldValue) === historyComparable(newValue)) continue;
    const field = path + key;
    if (key === "electricalCalc") {
      details.push(...calcHistoryDetails(oldValue || {}, newValue || {}));
    } else if (/password|secret|token|^pin$|^reason$|^signatureId$|^employeeCode$|^code$/i.test(key)) {
      details.push({ field, hidden: true });
    } else if (Object.hasOwn(LIST_HISTORY_LABELS, key) && (Array.isArray(oldValue) || Array.isArray(newValue))) {
      const previous = new Map((oldValue || []).map((spec) => [spec.id, spec]));
      const current = new Map((newValue || []).map((spec) => [spec.id, spec]));
      for (const id of new Set([...previous.keys(), ...current.keys()])) {
        const oldSpec = previous.get(id);
        const newSpec = current.get(id);
        details.push(...historyFields(oldSpec || {}, newSpec || {}, `${LIST_HISTORY_LABELS[key]} · ${newSpec?.title || oldSpec?.title} · `));
      }
    } else if (typeof (oldValue ?? newValue) === "object" && (oldValue || newValue)) {
      details.push(...historyFields(oldValue || {}, newValue || {}, field + " · "));
    } else if (key !== "id" && key !== "machineNo") {
      details.push({ field, before: oldValue ?? null, after: newValue ?? null });
    }
  }
  return details;
}

/* ---- Lịch sử của từng bộ phận ----
   Máy dùng chung hai bộ phận nhưng mỗi thay đổi chỉ thuộc lịch sử của một bộ phận:
   - Trường riêng của một bộ phận (spec, folder bản vẽ, hàng thiếu...) thuộc bộ phận đó.
   - Trường dùng chung (tên, ngày giao, Số PO...) thuộc bộ phận đã sửa, lưu ở departmentId của thay đổi.
   Bản ghi cũ luôn lưu departmentId của Thiết kế điện cho máy, nên trường dùng chung sửa trước đây nằm ở Thiết kế điện. */
const MACHINE_HISTORY_FIELDS = {
  electrical: ["specs", "Spec", "spec", "specTitle", "electricalShortageStatus", "electricalShortages", "Hàng thiếu", "defaultTasksCreated", "quoteTasksCreated", "reportTasksCreated", "electricalPurchaseTasksCreated",
    "testingTasksCreated", "purchasingTasksCreated", "mechanicalDefaultsCreated", "electricalDefaultsCreated", "mechanicalTasksOrdered", "electricalCalc", "electricalHiddenTabs"],
  mechanical: ["mechanicalSpecs", "Spec cơ khí", "mechanicalShortageStatus", "mechanicalShortages", "Hàng thiếu cơ khí", "mechanicalDeptTasksCreated", "mechanicalHiddenTabs"],
};
// Khóa trong folderLinks của máy. mechanical3d không có ở đây vì hai bộ phận dùng chung.
const MACHINE_HISTORY_FOLDERS = {
  electrical: ["spec", "electrical", "mechanical", "mechanical2d", "purchaseElectrical", "shortageElectrical"],
  mechanical: ["mechanicalLayout", "mechanicalDetail", "mechanicalTimeChart", "mechanicalPiping", "mechanicalUtility",
    "purchaseMachining", "purchaseMechanical", "shortageMechanical"],
};

// Id bộ phận sở hữu trường của máy, rỗng khi là trường dùng chung.
function machineFieldDeptId(field) {
  const [name, key] = field.split(" · ");
  const [owners, value] = name === "folderLinks" ? [MACHINE_HISTORY_FOLDERS, key] : [MACHINE_HISTORY_FIELDS, name];
  const dept = owners.electrical.includes(value) ? electricalDepartment()
    : owners.mechanical.includes(value) ? mechanicalDepartment() : null;
  return dept?.id || "";
}

// Tách một thay đổi thành các phần theo bộ phận. Dùng cả khi ghi và khi đọc nên bản ghi cũ cũng về đúng bộ phận.
function splitHistoryChange(change) {
  if (change.type !== "machines" || !change.details) return [change];
  const details = new Map();
  for (const detail of change.details) {
    const deptId = machineFieldDeptId(detail.field) || change.departmentId;
    details.set(deptId, [...(details.get(deptId) || []), detail]);
  }
  return [...details].map(([departmentId, items]) => ({ ...change, departmentId, details: items }));
}

// Mỗi bộ phận có thay đổi được một bản ghi riêng.
function historyEntries(changes, actor, createdAt) {
  const groups = new Map();
  for (const change of changes.flatMap(splitHistoryChange)) {
    groups.set(change.departmentId, [...(groups.get(change.departmentId) || []), change]);
  }
  return [...groups.values()].map((items) => ({ actor, changes: items, createdAt }));
}

function historyWithoutDept(entries, deptId) {
  return entries.flatMap((entry) => {
    const changes = entry.changes.flatMap(splitHistoryChange).filter((change) => change.departmentId !== deptId);
    return changes.length ? [{ ...entry, changes }] : [];
  });
}

// deptId: bộ phận đang sửa, dùng cho thay đổi của máy vì máy luôn lưu với departmentId của Thiết kế điện.
function collectChanges(before, after, deptId) {
  const historyChange = (type, item, action) => ({
    type, action, itemId: item.id,
    departmentId: type === "departments" ? item.id
      : type === "machines" && isDeptMachine(item, deptId) ? deptId : item.departmentId || "",
    label: type === "leaveRequests" ? "" : item.name || item.title || "",
  });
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

function currentStorageData() {
  return { departments, employees, tasks, leaveRequests, machines };
}

// Dữ liệu trên server đã chuẩn hóa ở lần đồng bộ gần nhất. So với bản này để biết phần nào người dùng vừa sửa.
let serverData = null;
let serverRevision = 0;
let machinesNumbered = false;  // false khi dữ liệu trên server chưa được đánh số máy lần nào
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

/* ---- Số thứ tự máy (machineNo) ----
   Số chỉ được cấp trong transaction khi lưu nên hai người cùng thêm máy không bị trùng số. Số đã cấp không đổi
   và không cấp lại khi máy bị xóa: số lớn nhất đã cấp lưu ở trường lastMachineNo của document "data".
   Máy vừa được cấp số được đưa lên đầu danh sách, nên thứ tự lưu mặc định là máy mới nhất trước. */
function unnumberedMachines(data) {
  const dept = electricalDepartment(data.departments);
  return data.machines.filter((machine) => machine.departmentId === dept?.id && !machine.machineNo);
}

// addedAt: thời điểm nhập theo lịch sử, chỉ dùng ở lần đánh số đầu tiên. Máy không còn trong lịch sử được coi là nhập trước.
function numberMachines(data, lastNo, addedAt, storedIds) {
  const time = (machine) => addedAt?.get(machine.id) ?? addedAt?.get(machine.name) ?? (storedIds.has(machine.id) ? 0 : Infinity);
  const added = unnumberedMachines(data).map((machine) => ({ machine, time: time(machine) }))
    .sort((a, b) => a.time === b.time ? 0 : a.time - b.time).map(({ machine }) => machine);
  for (const machine of added) machine.machineNo = ++lastNo;
  if (added.length) data.machines = [...added.reverse(), ...data.machines.filter((machine) => !added.includes(machine))];
  return lastNo;
}

// Bản ghi lịch sử cũ không có itemId, chỉ có tên máy.
async function machineAddedTimes() {
  const entries = [...documentHistory];
  try {
    for (let last = null; ;) {
      const query = historyQuery().limit(400);
      const page = await (last ? query.startAfter(last) : query).get();
      if (page.empty) break;
      last = page.docs.at(-1);
      entries.push(...page.docs.flatMap((doc) => doc.data().entries || []));
    }
  } catch (e) {
    if (e.code !== "permission-denied") throw e;
  }
  const times = new Map();
  for (const { changes, createdAt } of entries) {
    for (const change of changes) {
      if (change.type !== "machines" || change.action !== "add") continue;
      const key = change.itemId || change.label;
      times.set(key, Math.min(createdAt, times.get(key) ?? Infinity));
    }
  }
  return times;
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
    tasks: (raw.tasks || []).filter((task, index, all) => !isUnusedRetiredTask(task) && !isUnusedOldDuplicate(task, all)),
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
  machinesNumbered = raw.lastMachineNo !== undefined;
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
  // Lần đầu dùng bản có số thứ tự cố định, hoặc máy được thêm từ trang chưa tải lại bản mới.
  if (!machinesNumbered || unnumberedMachines(remote).length) saveData();
}

function initStorage() {
  if (!IS_CONFIGURED) {
    setSyncedData({ ...seedStorageData(), leaveSignatures: [] });
    numberDemoMachines();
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
// Mỗi lần lưu ghi document riêng trong collection "tcc", mỗi bộ phận có thay đổi một document, để document "data" không phình to.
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

// Document cũ có thể chứa thay đổi của cả hai bộ phận: chỉ bỏ phần của bộ phận cần xóa.
async function deleteCollectionHistory(deptId) {
  let last = null;
  for (;;) {
    const query = historyQuery().limit(400);
    const page = await (last ? query.startAfter(last) : query).get({ source: "server" });
    if (page.empty) return;
    last = page.docs.at(-1);
    const batch = db.batch();
    for (const doc of page.docs) {
      const entries = doc.data().entries || [];
      const kept = historyWithoutDept(entries, deptId);
      if (!kept.length) batch.delete(doc.ref);
      else if (historyComparable(kept) !== historyComparable(entries)) batch.update(doc.ref, { entries: kept });
    }
    await batch.commit();
  }
}

window.addEventListener("online", () => { if (hasUnsavedChanges()) saveData(historyDeptId); });

/* ===================== LƯU DỮ LIỆU ===================== */
// Mỗi lúc chỉ có một lần lưu chạy. Sửa tiếp trong khi đang lưu thì gom vào một lần lưu kế tiếp.
// historyDeptId: bộ phận vừa sửa. Lưu lại sau khi mất mạng vẫn ghi đúng bộ phận dù người dùng đã chuyển trang.
let historyDeptId = null;
function saveData(deptId = activeDeptId) {
  historyDeptId = deptId || historyDeptId;
  if (!IS_CONFIGURED) return saveDemoData();
  if (!runningSave) {
    runningSave = writeChanges().finally(() => { runningSave = null; });
    return runningSave;
  }
  queuedSave ??= runningSave.then(() => {
    queuedSave = null;
    return saveData(historyDeptId);
  });
  return queuedSave;
}

let demoLastMachineNo = 0;
function numberDemoMachines() {
  const data = { departments, machines };
  demoLastMachineNo = numberMachines(data, demoLastMachineNo, null, new Set());
  machines = data.machines;
}

async function saveDemoData() {
  if (unnumberedMachines({ departments, machines }).length) {
    numberDemoMachines();
    render();
  }
  const data = structuredClone(currentStorageData());
  const changes = collectChanges(demoHistoryBaseline || {}, data, historyDeptId);
  demoHistoryBaseline = data;
  if (changes.length) {
    changeHistory.push(...historyEntries(changes, LOGIN_ENABLED ? currentUser?.name || "" : "", Date.now()));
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
  const deptId = historyDeptId;
  syncing = true;
  let saved = null;
  try {
    try {
      saved = await commitChanges(base, local, deptId);
    } catch (e) {
      if (e.code !== "permission-denied" || historyInDocument) throw e;
      historyInDocument = true;
      try {
        saved = await commitChanges(base, local, deptId);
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

async function commitChanges(base, local, deptId) {
  const docRef = db.collection("tcc").doc("data");
  const createdAt = Date.now();
  const actor = LOGIN_ENABLED ? currentUser?.name || "" : "";
  const addedAt = machinesNumbered ? null : await machineAddedTimes();
  return db.runTransaction(async (transaction) => {
    const raw = (await transaction.get(docRef)).data() || {};
    const data = structuredClone(mergeChanges(base, local, normalizeStorageData(raw)));
    const storedIds = new Set((raw.machines || []).map((machine) => machine.id));
    const lastMachineNo = numberMachines(data, raw.lastMachineNo || 0, addedAt, storedIds);
    const usedSignatures = new Set(data.leaveRequests.map((leave) => leave.signatureId));
    data.leaveSignatures = data.leaveSignatures.filter((signature) => usedSignatures.has(signature.id));
    const { leaveSignatures: signatures, ...records } = data;
    const entries = historyEntries(collectChanges(raw, records, deptId), actor, createdAt);
    // Chỉ ghi những danh sách thực sự thay đổi, kể cả khi chỉ đổi thứ tự.
    const update = Object.fromEntries(Object.entries(data)
      .filter(([key, value]) => historyComparable(raw[key]) !== historyComparable(value)));
    if (raw.lastMachineNo !== lastMachineNo) update.lastMachineNo = lastMachineNo;
    if (raw.electricalRosterApplied !== 2) update.electricalRosterApplied = 2;
    const oldHistory = raw.changeHistory || [];
    if (historyInDocument) {
      if (entries.length) update.changeHistory = [...oldHistory, ...entries];
    } else {
      const newHistoryRef = () => db.collection("tcc").doc("history-" + db.collection("tcc").doc().id);
      // Chuyển lịch sử cũ ra khỏi document "data" trong cùng transaction nên không bị mất giữa chừng.
      if (oldHistory.length) {
        transaction.set(newHistoryRef(), { createdAt: oldHistory.at(-1).createdAt || createdAt, entries: oldHistory });
        update.changeHistory = [];
      }
      for (const entry of entries) {
        transaction.set(newHistoryRef(), { createdAt, departmentId: entry.changes[0].departmentId, entries: [entry] });
      }
    }
    let revision = raw.revision || 0;
    if (Object.keys(update).length) {
      revision += 1;
      transaction.set(docRef, { ...update, revision }, { merge: true });
    }
    return { data, revision };
  });
}
