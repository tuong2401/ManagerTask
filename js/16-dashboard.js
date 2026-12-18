/* Dashboard tiến độ của bộ phận. */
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
    <h2 class="dash-card-head"><button type="button" class="dashboard-due-today-heading">
      ${ic("calendar")} ${machineText("Công việc cần hoàn thành hôm nay", "Tasks due today")} · ${dueToday.length}
    </button></h2>
    <div class="dashboard-due-today-list">
      ${dueToday.map((task) => `
        <button type="button" class="dashboard-due-today-item">
          <span><strong>${escapeHtml(task.title)}</strong>
            <span class="machine-meta">${escapeHtml(employeeById(task.assigneeId)?.name || t("unassigned"))}</span>
          </span>
          <span class="badge mono">${statusInfo(task.status).label}</span>
        </button>`).join("") || `<div class="empty-dash">${machineText("Không có công việc cần hoàn thành hôm nay.", "No tasks due today.")}</div>`}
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
    <h2 class="dash-card-head">
      ${ic("calendar")} ${machineText("Lịch nghỉ hôm nay", "Today's leave")} · ${fmtDate(today)} · ${employeesOnLeave.length}
    </h2>
    ${employeesOnLeave.length ? `<ul class="dashboard-leave-list">
      ${employeesOnLeave.map((employee) => `<li>
        <strong>${escapeHtml(employee.name)}</strong>
        <span class="badge mono">${machineText("Nghỉ phép", "On leave")}</span>
      </li>`).join("")}
    </ul>` : `<div class="empty-dash">${machineText("Không có nhân viên nghỉ hôm nay.", "No employees are on leave today.")}</div>`}
  </section>`;
}

function renderDashboardMachineCounts(machines, tasks) {
  const rows = machines.map((machine) => {
    const progress = machineDeliveryProgress(machine, tasks.filter((task) => task.machineId === machine.id));
    return { machine, progress, status: progress.status };
  });
  const segments = Object.entries(MACHINE_SCHEDULE_STATUSES).map(([key, definition]) => ({
    label: machineText(...definition.label),
    color: definition.color,
    value: rows.filter((row) => row.status === key).length,
  }));
  return `<div class="machine-card machine-overall-progress">
    <h3>${machineText("Tất cả máy", "All machines")}</h3>
    <div class="dashboard-chart-layout">
    <div class="machine-overall-chart department-task-counts">
      ${buildDonut(segments, { size: 220, thickness: 26, centerLabel: String(rows.length),
        centerSub: machineText("máy", "machines"), total: rows.length })}
    </div>
    <div class="dashboard-chart-details">
    <div class="dashboard-machine-list" tabindex="0" role="region"
      aria-label="${machineText("Tiến độ từng máy", "Progress by machine")}">
      ${rows.map(({ machine, progress, status }) => `
        <button type="button" class="dashboard-machine-mini" data-machine="${escapeAttr(machine.id)}"
          title="${machineText(...MACHINE_SCHEDULE_STATUSES[status].label)}"
          onclick="deptTab='machines';selectWorkspaceMachine(this.dataset.machine)">
          <strong>${escapeHtml(machine.name)}</strong>
          ${renderMachineDeliveryDonut(progress, 84, 9)}
          ${renderMachineScheduleBadge(status)}
        </button>`).join("") || `<div class="empty-dash">${machineText("Chưa có máy.", "No machines yet.")}</div>`}
    </div>
    </div>
    </div>
  </div>`;
}

function renderDashboardBlock(dept) {
  const departmentTasks = deptTasks(dept.id);
  const machinesInDept = deptMachines(dept.id);
  return `<div class="dash-grid department-progress-dashboard">
    <div class="department-task-dashboard-column">
    <section class="dash-card">
      <h2 class="dash-card-head">${ic("clipboard")} ${machineText("Tiến độ tất cả công việc", "Overall task progress")}</h2>
      <section class="machine-card machine-overall-progress">
        <h3>${machineText("Tất cả công việc", "All tasks")}</h3>
        <div class="dashboard-chart-layout">
        ${renderDepartmentTaskCounts(departmentTasks)}
        <div class="stats dashboard-task-stats dashboard-chart-details">
          ${Object.entries(TASK_SUMMARY_FILTERS).filter(([key]) => key !== "dueToday").map(([key, filter]) => `
            <button type="button" class="stat task-summary-button" data-filter="${key}"
              onclick="openTaskSummary(this.dataset.filter)">
              <span class="stat-label">${t(filter.label)}</span>
              <span class="stat-value mono">${departmentTasks.filter(filter.matches).length}</span>
            </button>`).join("")}
        </div>
        </div>
      </section>
    </section>
    ${renderTasksDueToday(departmentTasks)}
    ${renderLeaveToday(dept.id)}
    </div>
    <section class="dash-card">
      <h2 class="dash-card-head">${ic("wrench")} ${machineText("Tiến độ các máy", "Machine progress")}</h2>
      ${renderDashboardMachineCounts(machinesInDept, departmentTasks)}
    </section>
  </div>`;
}
