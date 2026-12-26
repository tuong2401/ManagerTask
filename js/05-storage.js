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
      !confirm(machineText("Xóa toàn bộ lịch sử thay đổi?", "Delete all change history?"))) return;
  clearingChangeHistory = true;
  render();
  try {
    if (IS_CONFIGURED) {
      await db.collection("tcc").doc("data").update({ changeHistory: [] });
    }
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

function historyFields(before, after, path = "") {
  const details = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const oldValue = before[key];
    const newValue = after[key];
    if (historyComparable(oldValue) === historyComparable(newValue)) continue;
    const field = path + key;
    if (/password|secret|token|^pin$|^reason$|^signatureId$|^employeeCode$|^code$/i.test(key)) {
      details.push({ field, hidden: true });
    } else if (key === "specs" && (Array.isArray(oldValue) || Array.isArray(newValue))) {
      const previous = new Map((oldValue || []).map((spec) => [spec.id, spec]));
      const current = new Map((newValue || []).map((spec) => [spec.id, spec]));
      for (const id of new Set([...previous.keys(), ...current.keys()])) {
        const oldSpec = previous.get(id);
        const newSpec = current.get(id);
        details.push(...historyFields(oldSpec || {}, newSpec || {}, `Spec · ${newSpec?.title || oldSpec?.title} · `));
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

function applyElectricalRoster(dept) {
  const members = electricalEmployees(dept.id, employees.filter((e) => e.departmentId === dept.id));
  employees = [...employees.filter((e) => e.departmentId !== dept.id), ...members];
  const memberIds = new Set(members.map((e) => e.id));
  tasks = tasks.map((task) => task.departmentId === dept.id && task.assigneeId && !memberIds.has(task.assigneeId)
    ? { ...task, assigneeId: "" } : task);
}

function initStorage() {
  if (!IS_CONFIGURED) {
    departments = seedDepartments.slice();
    employees = seedEmployees.slice();
    tasks = seedTasks.slice();
    leaveRequests = seedLeaves.slice();
    machines = seedMachines.slice();
    demoHistoryBaseline = structuredClone(currentStorageData());
    loaded = true;
    render();
    return;
  }
  const docRef = db.collection("tcc").doc("data");
  docRef.onSnapshot(
    (snap) => {
      if (snap.exists) {
        const data = snap.data();
        departments = (data.departments || seedDepartments.slice()).map((d) => ({
          ...d,
          type: d.type || ((d.name || "").toLowerCase().includes("kế toán") ? "office" : "tech"),
          hasMachine: d.hasMachine !== undefined ? d.hasMachine : !((d.name || "").toLowerCase().includes("kế toán"))
        }));
        employees = (data.employees || []).map((e) => ({
          ...e,
          accessLevel: e.accessLevel || (e.role && e.role.toLowerCase().includes("quản lý") ? "dept_manager" : "employee")
        }));

        tasks = (data.tasks || []).filter((task) => !isUnusedRetiredTask(task));
        leaveRequests = data.leaveRequests || [];
        machines = data.machines || [];
        changeHistory = data.changeHistory || [];
        leaveSignatures = data.leaveSignatures || [];
        const dept = electricalDepartment();
        if (dept && !data.electricalRosterApplied) applyElectricalRoster(dept);
        else if (dept && data.electricalRosterApplied === true) {
          const leads = electricalEmployees(dept.id, deptEmployees(dept.id)).slice(0, 2);
          employees = [...leads, ...employees.filter((employee) =>
            employee.departmentId !== dept.id || !leads.some((lead) => lead.code === String(employee.code).trim()))];
        }
      } else {
        changeHistory = [];
        leaveSignatures = [];
        departments = seedDepartments.slice();
        employees = seedEmployees.slice();
        tasks = seedTasks.slice();
        leaveRequests = seedLeaves.slice();
        machines = seedMachines.slice();
        docRef.set({ departments, employees, tasks, leaveRequests, machines, electricalRosterApplied: 2 }).catch(() => {});
      }
      loaded = true; syncing = false; syncError = ""; lastSync = new Date();
      render();
    },
    (err) => {
      syncError = err.code === "permission-denied"
        ? "Không có quyền truy cập Firestore - kiểm tra lại Security Rules."
        : "Mất kết nối tới Firestore.";
      loaded = true; syncing = false; render();
    }
  );
}
async function saveData() {
  const data = structuredClone(currentStorageData());
  const usedSignatures = new Set(data.leaveRequests.map((leave) => leave.signatureId));
  const signatures = leaveSignatures.filter((signature) => usedSignatures.has(signature.id));
  const createdAt = new Date();
  const actor = LOGIN_ENABLED ? currentUser?.name || "" : "";
  if (!IS_CONFIGURED) {
    const changes = collectChanges(demoHistoryBaseline || {}, data);
    demoHistoryBaseline = data;
    if (changes.length) {
      changeHistory.push({ actor, changes, createdAt: +createdAt });
      if (deptTab === "history") render();
    }
    return;
  }
  syncing = true; syncError = "";
  renderSyncBar();
  try {
    const docRef = db.collection("tcc").doc("data");
    await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(docRef);
      const previous = snapshot.data() || {};
      const changes = collectChanges(previous, data);
      if (changes.length) {
        transaction.set(docRef, {
          ...data, leaveSignatures: signatures, electricalRosterApplied: 2,
          changeHistory: [...(previous.changeHistory || []), { actor, changes, createdAt: +createdAt }],
        }, { merge: true });
      } else if (previous.electricalRosterApplied !== 2 || Object.keys(data).some((key) => historyComparable(previous[key]) !== historyComparable(data[key]))) {
        // Reordering rows changes the saved list without editing individual fields.
        transaction.set(docRef, { ...data, leaveSignatures: signatures, electricalRosterApplied: 2 }, { merge: true });
      }
    });
    lastSync = new Date();
  } catch (e) {
    syncError = e.code === "permission-denied"
      ? "Không có quyền ghi dữ liệu - kiểm tra lại Security Rules."
      : "Lưu dữ liệu thất bại, vui lòng thử lại.";
  }
  syncing = false;
  renderSyncBar();
  return !syncError;
}
