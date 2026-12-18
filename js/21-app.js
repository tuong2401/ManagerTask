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

function render() {
  if (!loaded) return;
  const dept = electricalDepartment();
  if (!LOGIN_ENABLED) {
    currentUser = {
      id: "local-electrical-workspace",
      name: dept?.name || "Thiết kế Điện",
      accessLevel: SYSTEM_ROLES.DEPT_MANAGER,
      departmentId: dept?.id
    };
  }
  const app = document.getElementById("app");
  let html = "";
  if (!currentUser) {
    view = "login";
    html = renderLoginPage();
  } else if (dept) {
    if (activeDeptId !== dept.id) {
      activeDeptId = dept.id;
      taskMachineFilter = "";
      taskSummaryFilter = "total";
      deptTab = "dashboard";
      calEmpId = deptEmployees(dept.id)[0]?.id ?? null;
    }
    view = "department";
    html = renderDepartment();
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
  app.classList.toggle("app-task-list", Boolean(currentUser && dept && deptTab === "tasks"));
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
  const machineTab = document.getElementById("machine-tab-scroll");
  if (machineTab && previousMachineTab?.dataset.machine === machineTab.dataset.machine &&
      previousMachineTab.dataset.group === machineTab.dataset.group) {
    machineTab.scrollTop = machineTabScrollTop;
  }
}

/* ===================== INIT ===================== */
initStorage();
