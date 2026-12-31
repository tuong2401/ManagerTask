/* =====================================================================
   18-machine-settings.js — Tab Setting của từng máy: chọn tab nào hiện, tab nào ẩn

   Lưu riêng cho từng máy và từng bộ phận, dạng { khóa tab: true } với các tab đang ẩn.
   Tab ẩn là phần máy không dùng: dữ liệu giữ nguyên nhưng công việc trong đó không tính vào tiến độ của máy,
   không có trong thống kê của bộ phận và không điền vào report.
   ===================================================================== */

// Tổng quan và Setting luôn hiện để máy nào cũng có tab mở đầu và có chỗ bật lại tab.
const MACHINE_FIXED_TABS = ["overview", MACHINE_SETTINGS_KEY];

function machineHiddenTabsField(deptId = activeDeptId) {
  return isMechanicalDept(deptId) ? "mechanicalHiddenTabs" : "electricalHiddenTabs";
}

function isMachineTabHidden(machine, key, deptId = activeDeptId) {
  return !MACHINE_FIXED_TABS.includes(key) && machine[machineHiddenTabsField(deptId)]?.[key] === true;
}

// Công việc nằm trong tab đang ẩn của bộ phận làm công việc đó.
function isHiddenTabTask(machine, task) {
  return Boolean(machine) && isMachineTabHidden(machine, machineTaskTab(task), task.departmentId);
}

// Công việc tính vào tiến độ của máy: đúng giai đoạn và không nằm trong tab đang ẩn.
// Việc cố định thêm vào đơn đã xong (addedAfterFinish) chỉ tính từ khi có người nhập.
function isMachineProgressTask(machine, task) {
  return isMachineStageTask(machine, task) && !isHiddenTabTask(machine, task) &&
    !(task.addedAfterFinish && isUntouchedTask(task));
}

// Công việc của bộ phận, trừ phần máy không dùng. Dùng cho danh sách công việc và mọi thống kê của bộ phận.
function deptUsedTasks(deptId) {
  const machinesById = new Map(machines.map((machine) => [machine.id, machine]));
  return deptTasks(deptId).filter((task) => !isHiddenTabTask(machinesById.get(task.machineId), task));
}

// Tab đang ẩn vẫn mở được từ danh sách công việc hoặc lịch sử; nút tab chỉ hiện trong lúc đang mở.
function machineShownTabs(machine) {
  return Object.keys(machineDetailTabs(machine)).filter((key) => key === selectedMachineGroup || !isMachineTabHidden(machine, key));
}

// hiddenTabs: các tab sẽ ẩn. Giữ object rỗng thay vì xóa trường để gộp đúng khi hai người cùng sửa một máy.
async function saveMachineHiddenTabs(machine, hiddenTabs) {
  machine[machineHiddenTabsField()] = hiddenTabs;
  render();
  await saveData();
}

function editableSettingsMachine() {
  const machine = machineById(selectedMachineId);
  return isDeptMachine(machine) && selectedMachineGroup === MACHINE_SETTINGS_KEY &&
    hasPermission("machine:toggle", activeDeptId) ? machine : null;
}

function toggleMachineTab(key) {
  const machine = editableSettingsMachine();
  if (!machine || MACHINE_FIXED_TABS.includes(key) || !Object.hasOwn(machineDetailTabs(machine), key)) return;
  const hiddenTabs = { ...machine[machineHiddenTabsField()] };
  if (hiddenTabs[key]) delete hiddenTabs[key];
  else hiddenTabs[key] = true;
  const saving = saveMachineHiddenTabs(machine, hiddenTabs);
  const control = document.getElementById("machine-tab-switch-" + key);
  control?.classList.add("flipped");
  control?.focus({ preventScroll: true });
  return saving;
}

function showAllMachineTabs() {
  const machine = editableSettingsMachine();
  if (!machine) return;
  const saving = saveMachineHiddenTabs(machine, {});
  document.querySelector(".tab-switch")?.focus({ preventScroll: true });
  return saving;
}

// Tóm tắt những gì đang có trong tab, để biết trước khi ẩn.
function machineTabContents(machine, key, tasks) {
  if (key === SHORTAGE_LIST_KEY) {
    const { total, enough } = shortageProgress(machineShortages(machine));
    return { text: total ? machineText(`Đủ hàng ${enough}/${total} mục`, `${enough}/${total} items in stock`)
      : machineText("Chưa có mục nào", "No items") };
  }
  if (key === ELECTRICAL_CALC_KEY) return { text: machineText("Công suất, nhiệt tủ, dòng rò, điện trở đất", "Power, cabinet heat, leakage, earth resistance") };
  if (key === "masterList") return { text: machineText("Đường dẫn Master List", "Master List path") };
  if (key === "spec" && !tasks.length) {
    const count = getMachineSpecs(machine).length;
    return { text: count ? machineText(`${count} mục spec`, `${count} specs`) : machineText("Chưa có spec", "No specs") };
  }
  if (!tasks.length) return { text: machineText("Chưa có công việc", "No tasks") };
  const done = tasks.filter(isTaskFinished).length;
  const late = machine.completed || isMachineTabHidden(machine, key) ? 0 : tasks.filter(isOverdue).length;
  return { text: machineText(`Xong ${done}/${tasks.length} công việc`, `${done}/${tasks.length} tasks done`),
    late: late ? machineText(`${late} việc trễ hạn`, `${late} overdue`) : "" };
}

function renderMachineTabSwitch(machine, key, tasks, canEdit) {
  const shown = !isMachineTabHidden(machine, key);
  const { text, late = "" } = machineTabContents(machine, key, tasks);
  return `<li><button type="button" class="tab-switch" id="machine-tab-switch-${key}" role="switch" aria-checked="${shown}"
      data-group="${key}" onclick="toggleMachineTab(this.dataset.group)" ${canEdit ? "" : "disabled"}>
    <span class="tab-switch-rocker" aria-hidden="true"><i></i><i></i></span>
    <span class="tab-switch-name"><b>${machineGroupLabel(key)}</b><small>${text}${late ? ` <em>${late}</em>` : ""}</small></span>
    <span class="tab-switch-state" aria-hidden="true">${shown ? machineText("Hiện", "Shown") : machineText("Ẩn", "Hidden")}</span>
  </button></li>`;
}

function renderMachineSettings(machine, groupItems, canEdit) {
  const keys = Object.keys(machineDetailTabs(machine)).filter((key) => !MACHINE_FIXED_TABS.includes(key));
  const hiddenCount = keys.filter((key) => isMachineTabHidden(machine, key)).length;
  return `<section class="machine-card machine-settings">
    <div class="machine-settings-head">
      <h3>${ic("cog")} ${machineText("Ẩn hoặc hiện tab", "Show or hide tabs")}</h3>
      <span role="status">${hiddenCount ? machineText(`Đang ẩn ${hiddenCount}/${keys.length} tab`, `${hiddenCount} of ${keys.length} tabs hidden`)
        : machineText("Đang hiện tất cả tab", "All tabs are shown")}</span>
      ${canEdit ? `<button type="button" class="small-btn" onclick="showAllMachineTabs()" ${hiddenCount ? "" : "disabled"}>${machineText("Hiện tất cả", "Show all")}</button>` : ""}
    </div>
    <p>${machineText(`Chỉ áp dụng cho máy này ở trang ${escapeHtml(departmentById(activeDeptId)?.name || "")}. Công việc trong tab bị ẩn không tính vào tiến độ và thống kê, không điền vào report. Dữ liệu vẫn giữ nguyên, hiện lại tab là tính lại như cũ.`,
      `Applies only to this machine on the ${escapeHtml(departmentById(activeDeptId)?.name || "")} page. Tasks in hidden tabs are left out of progress, statistics and reports. Their data is kept, and they count again once the tab is shown.`)}</p>
    <ul class="tab-switches">${keys.map((key) => renderMachineTabSwitch(machine, key, groupItems(key), canEdit)).join("")}</ul>
  </section>`;
}
