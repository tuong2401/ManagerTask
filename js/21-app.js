/* =====================================================================
   21-app.js — Điểm khởi động app (render root + gọi initStorage())
   File này PHẢI được nạp SAU CÙNG vì nó gọi initStorage() để khởi động toàn bộ app.
   ===================================================================== */

/* ===================== RENDER ROOT ===================== */
function renderSyncBar() {
  const el = document.getElementById("sync-bar");
  if (!el) return;
  if (!IS_CONFIGURED) {
    el.innerHTML = `<div class="demo-banner">${ic("alert")} ${t("view_mode_demo")}</div>`;
    return;
  }
  el.innerHTML = syncError
    ? `<span class="sync-error" role="alert">${escapeHtml(syncError)}</span>`
    : "";
}

// Vẽ lại do dữ liệu nền (đồng bộ, lưu ghi chú/tiến độ): chờ tới khi không làm gián đoạn thao tác đang làm.
let renderTimer = null;
let pointerPressed = false;
document.addEventListener("pointerdown", (event) => { pointerPressed = !event.target.closest("select"); }, true);
document.addEventListener("pointermove", (event) => { if (!event.buttons) pointerPressed = false; }, true);
for (const type of ["pointerup", "pointercancel"]) {
  document.addEventListener(type, () => setTimeout(() => { pointerPressed = false; }), true);
}
// Ô trong bảng công việc được lưu ngay khi rời ô, nên không còn là chữ chưa lưu.
document.addEventListener("change", ({ target }) => {
  if (target.closest("tr[data-task], tr[data-task-id]") && "defaultValue" in target) target.defaultValue = target.value;
});

function hasUncommittedInput(control) {
  if (control.matches("select")) {
    const options = [...control.options];
    const initial = options.findLastIndex((option) => option.defaultSelected);
    return control.selectedIndex !== Math.max(initial, options.length ? 0 : -1);
  }
  if (["checkbox", "radio"].includes(control.type)) return control.checked !== control.defaultChecked;
  return control.value !== control.defaultValue;
}

function isUserBusy() {
  const app = document.getElementById("app");
  const active = document.activeElement;
  if (pointerPressed || document.body.classList.contains("reorder-active")) return true;
  if (app.contains(active) && active.matches("input, textarea, select") && hasUncommittedInput(active)) return true;
  // Danh sách chọn hoặc lịch đang mở (trình duyệt cũ không hỗ trợ :open thì bỏ qua).
  if (CSS.supports("selector(:open)") && app.querySelector("select:open, input:open")) return true;
  return [...app.querySelectorAll("form, .form, .task-form, .modal")].some((form) =>
    [...form.querySelectorAll("input, textarea, select")].some(hasUncommittedInput));
}

function renderWhenIdle() {
  if (renderTimer) return;
  const attempt = () => {
    if (isUserBusy()) renderTimer = setTimeout(attempt, 300);
    else render();
  };
  renderTimer = setTimeout(attempt);
}

// Vị trí ô đang được chọn, để chọn lại sau khi vẽ lại trang.
function focusedControl(app) {
  const control = document.activeElement;
  if (!app.contains(control) || !control.matches("input, textarea, select")) return null;
  const controls = "input, textarea, select";
  const row = control.closest("tr[data-task], tr[data-task-id]");
  const rowSelector = row && (row.dataset.task
    ? `tr[data-task="${CSS.escape(row.dataset.task)}"]` : `tr[data-task-id="${CSS.escape(row.dataset.taskId)}"]`);
  if (!control.id && !row) return null;
  const index = row ? [...row.querySelectorAll(controls)].indexOf(control) : -1;
  const { selectionStart, selectionEnd, selectionDirection, scrollTop } = control;
  return () => {
    const nextRow = row && !control.id ? app.querySelector(rowSelector) : null;
    if (nextRow?.matches(".task-list-row")) fillTaskRow(nextRow);
    const next = control.id ? document.getElementById(control.id)
      : nextRow?.querySelectorAll(controls)[index];
    if (!next || next.type !== control.type || next.disabled) return;
    next.focus({ preventScroll: true });
    if (typeof selectionStart === "number") next.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
    next.scrollTop = scrollTop;
  };
}

function render() {
  if (!loaded) return;
  clearTimeout(renderTimer);
  renderTimer = null;
  updateHistoryListener();
  if (view === "login" && (currentUser || !LOGIN_ENABLED)) showRoute();
  // Bộ phận đang mở không còn (ví dụ đã đổi tên): về trang chủ.
  if (view === "department" && !designDepartments().some((item) => item.id === activeDeptId)) showHome();
  const dept = view === "department" ? departmentById(activeDeptId) : null;
  if (!LOGIN_ENABLED) {
    const workspace = dept || electricalDepartment();
    currentUser = {
      id: isMechanicalDept(workspace?.id) ? "local-mechanical-workspace" : "local-electrical-workspace",
      name: workspace?.name || "Thiết kế Điện",
      accessLevel: SYSTEM_ROLES.DEPT_MANAGER,
      departmentId: workspace?.id
    };
  }
  const app = document.getElementById("app");
  let html = "";
  if (!currentUser) {
    view = "login";
    html = renderLoginPage();
  } else if (dept) {
    html = renderDepartment();
  } else if (electricalDepartment()) {
    html = renderOverviewPage();
  } else {
    html = `<div class="sync-bar" id="sync-bar"></div>
      <div class="empty-table">${currentLang === "en" ? "Electrical Design department is unavailable." : "Hiện không tìm thấy phòng Thiết kế Điện."}</div>`;
  }
  if (taskModalId) html += renderTaskModal();
  const previousTaskList = document.getElementById("task-list-scroll");
  const taskScrollTop = previousTaskList?.scrollTop ?? 0;
  const taskScrollLeft = previousTaskList?.scrollLeft ?? 0;
  const previousMachineTab = document.getElementById("machine-tab-scroll");
  const machineTabScrollTop = previousMachineTab?.scrollTop ?? 0;
  const previousMachines = document.getElementById("machine-search-results");
  const machinesTop = previousMachines?.scrollTop ?? 0;
  const employeeSections = Array.from(app.querySelectorAll(".employee-section-scroll"), section => ({
    top: section.scrollTop,
    hasForm: !!section.querySelector(".form")
  }));
  app.classList.toggle("app-full-width", Boolean(currentUser && dept));
  app.classList.toggle("app-home", Boolean(currentUser && !dept && electricalDepartment()));
  app.classList.toggle("app-task-list", Boolean(currentUser && dept && deptTab === "tasks"));
  const restoreFocus = focusedControl(app);
  app.innerHTML = html;
  const machinesList = document.getElementById("machine-search-results");
  if (machinesList && machinesList.dataset.editing === previousMachines?.dataset.editing) {
    machinesList.scrollTop = machinesTop;
  }
  app.querySelectorAll(".employee-section-scroll").forEach((section, index) => {
    const previous = employeeSections[index];
    const form = section.querySelector(".form");
    if (form && !previous?.hasForm) {
      section.scrollTop = form.getBoundingClientRect().top - section.getBoundingClientRect().top;
    } else if (previous) {
      section.scrollTop = previous.top;
    }
  });
  renderSyncBar();
  const taskList = document.getElementById("task-list-scroll");
  if (taskList) {
    taskList.scrollTop = taskScrollTop;
    taskList.scrollLeft = taskScrollLeft;
  }
  setupTaskRows();
  const machineTab = document.getElementById("machine-tab-scroll");
  if (machineTab && previousMachineTab?.dataset.machine === machineTab.dataset.machine &&
      previousMachineTab.dataset.group === machineTab.dataset.group) {
    machineTab.scrollTop = machineTabScrollTop;
  }
  restoreFocus?.();
}

/* ===================== INIT ===================== */
initStorage();
