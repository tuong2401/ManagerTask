/* Dashboard tiến độ của bộ phận. */
let dashboardMachineFilter = "";

function openDashboardCalendar() {
  calMonth = new Date();
  setDeptTab("employees");
  document.querySelector(".cal-nav-btn")?.closest(".dash-card")?.scrollIntoView({ block: "start" });
}

function dashboardEmpty(icon, message) {
  return `<div class="dashboard-empty"><span>${ic(icon)}${ic("check")}</span>${message}</div>`;
}

function renderDepartmentTaskCounts(tasks) {
  const colors = { todo: "border-strong", pending: "amber", doing: "blue", done: "green", closed: "task-closed-gray", overdue: "red" };
  const counts = new Map();
  for (const task of tasks) {
    const key = isOverdue(task) ? "overdue" : statusInfo(task.status).key;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const segments = STATUS_OPTS.map((status) => ({
    label: status.label,
    color: colors[status.key],
    value: counts.get(status.key) || 0,
  }));
  segments.push({ label: t("overdue"), color: colors.overdue, value: counts.get("overdue") || 0 });
  return `<div class="machine-overall-chart department-task-counts">
      ${buildDonut(segments, {
        size: 220, thickness: 26, centerLabel: String(tasks.length),
        centerSub: machineText("công việc", "tasks"), total: tasks.length,
      })}
  </div>`;
}

function renderTasksDueToday(tasks) {
  const dueToday = tasks.filter(isTaskDueToday);
  return `<section class="dash-card dashboard-due-today-card" onclick="openTaskSummary('dueToday')">
    <header class="summary-heading">${ic("clipboard")}
      <h2>${machineText("Công việc cần hoàn thành hôm nay", "Tasks due today")} · ${dueToday.length}</h2>
      <button type="button">${machineText("Xem tất cả", "View all")} →</button>
    </header>
    <div class="dashboard-due-today-list">
      ${dueToday.map((task) => `
        <button type="button" class="dashboard-due-today-item">
          <span><strong>${escapeHtml(task.title)}</strong>
            <span class="machine-meta">${escapeHtml(taskPicName(task))}</span>
          </span>
          <span class="badge mono">${statusInfo(task.status).label}</span>
        </button>`).join("") || dashboardEmpty("clipboard", machineText("Không có công việc cần hoàn thành hôm nay.", "No tasks due today."))}
    </div>
  </section>`;
}

function renderLeaveToday(deptId) {
  const now = new Date();
  const today = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const onLeaveIds = new Set(deptLeaves(deptId)
    .filter((request) => request.status === "approved" && request.fromDate && request.toDate &&
      request.fromDate <= today && today <= request.toDate)
    .map((request) => request.employeeId));
  const employeesOnLeave = deptEmployees(deptId).filter((employee) => onLeaveIds.has(employee.id));

  return `<section class="dash-card dashboard-leave-today">
    <header class="summary-heading">${ic("calendar")}
      <h2>${machineText("Lịch nghỉ hôm nay", "Today's leave")} · ${fmtDate(today)} · ${employeesOnLeave.length}</h2>
      <button type="button" onclick="openDashboardCalendar()">${machineText("Xem lịch", "Calendar")} →</button>
    </header>
    ${employeesOnLeave.length ? `<ul class="dashboard-leave-list">
      ${employeesOnLeave.map((employee) => `<li>
        <strong>${escapeHtml(employee.name)}</strong>
        <span class="badge mono">${machineText("Nghỉ phép", "On leave")}</span>
      </li>`).join("")}
    </ul>` : dashboardEmpty("calendar", machineText("Không có nhân viên nghỉ hôm nay.", "No employees are on leave today."))}
  </section>`;
}

function renderDashboardMachineCounts(machines, tasks, deptId) {
  const rows = machines.map((machine) => {
    const progress = machineDeliveryProgress(machine, tasks.filter((task) => task.machineId === machine.id), deptId);
    return { machine, progress, status: progress.status };
  }).filter(row => !dashboardMachineFilter || row.status === dashboardMachineFilter);
  const segments = Object.entries(MACHINE_SCHEDULE_STATUSES).map(([key, definition]) => ({
    label: machineText(...definition.label),
    color: definition.color,
    value: rows.filter((row) => row.status === key).length,
  }));
  return `<div class="machine-card machine-overall-progress">
    <div class="dashboard-chart-layout">
    <div class="machine-overall-chart department-task-counts">
      ${buildDonut(segments, { size: 220, thickness: 26, centerLabel: String(rows.length),
        centerSub: machineText("đơn hàng", "orders"), total: rows.length })}
    </div>
    <div class="dashboard-chart-details">
    <div class="dashboard-machine-list" tabindex="0" role="region"
      aria-label="${machineText("Tiến độ từng đơn hàng", "Progress by order")}">
      ${rows.map(({ machine, progress, status }) => `
        <button type="button" class="dashboard-machine-mini" data-machine="${escapeAttr(machine.id)}"
          title="${machineText(...MACHINE_SCHEDULE_STATUSES[status].label)}"
          onclick="deptTab='machines';selectWorkspaceMachine(this.dataset.machine)">
          <strong>${ic("cog")}${escapeHtml(machine.name)}</strong>
          ${renderMachineDeliveryDonut(progress, 62, 7)}
          ${renderMachineScheduleBadge(status)}
        </button>`).join("") || `<div class="empty-dash">${machineText("Chưa có đơn hàng.", "No orders yet.")}</div>`}
    </div>
    </div>
    </div>
  </div>`;
}

function renderDashboardBlock(dept) {
  const departmentTasks = deptUsedTasks(dept.id);
  const machinesInDept = deptMachines(dept.id);
  const icons = { total: "list", doing: "cog", done: "check", closed: "lock", overdue: "alert" };
  return `<div class="dash-grid department-progress-dashboard ${isMechanicalDept(dept.id) ? "mechanical-dashboard" : ""}">
    <section class="dash-card summary-tasks">
      <header class="summary-heading">${ic("grid")}
        <div><h2>${machineText("Tiến độ tất cả công việc", "Overall task progress")}</h2>
        <small>${isMechanicalDept(dept.id)
          ? machineText("Tổng quan tình trạng công việc của nhóm thiết kế cơ khí","Mechanical design team task overview")
          : machineText("Tổng quan tình trạng công việc của nhóm thiết kế điện","Electrical design team task overview")}</small></div>
      </header>
      <section class="machine-card machine-overall-progress">
        <div class="dashboard-chart-layout">
        ${renderDepartmentTaskCounts(departmentTasks)}
        <div class="stats dashboard-task-stats dashboard-chart-details">
          ${Object.entries(TASK_SUMMARY_FILTERS).filter(([key]) => key !== "dueToday").map(([key, filter]) => `
            <button type="button" class="stat task-summary-button" data-filter="${key}"
              onclick="openTaskSummary(this.dataset.filter)">
              ${ic(icons[key])}
              <span class="stat-label">${t(filter.label)}</span>
              <span class="stat-value mono">${departmentTasks.filter(filter.matches).length}</span>
            </button>`).join("")}
        </div>
        </div>
      </section>
    </section>
    <section class="dash-card summary-machines">
      <header class="summary-heading">${ic("cog")}
        <div><h2>${machineText("Tiến độ các đơn hàng", "Order progress")}</h2>
        <small>${machineText("Tình trạng và tiến độ thiết kế của từng đơn hàng","Design progress by order")}</small></div>
        <select aria-label="${machineText("Trạng thái đơn hàng","Order status")}" onchange="dashboardMachineFilter=this.value;render()">
          <option value="">${machineText("Tất cả đơn hàng","All orders")}</option>
          ${Object.entries(MACHINE_SCHEDULE_STATUSES).map(([key, status]) => `<option value="${key}" ${dashboardMachineFilter === key ? "selected" : ""}>${machineText(...status.label)}</option>`).join("")}
        </select>
      </header>
      ${renderDashboardMachineCounts(machinesInDept, departmentTasks, dept.id)}
    </section>
    ${renderTasksDueToday(departmentTasks)}
    ${renderLeaveToday(dept.id)}
  </div>`;
}
