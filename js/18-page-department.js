/* =====================================================================
   18-page-department.js — Trang BỘ PHẬN (Dashboard / Nhân viên / Task / Máy)
   
   ===================================================================== */

/* ===================== DEPARTMENT PAGE ===================== */
const TASK_SUMMARY_FILTERS = {
  total: { label: "stat_team_total", matches: () => true },
  doing: { label: "stat_in_progress", matches: (task) => task.status === "doing" },
  done: { label: "stat_completed", matches: (task) => task.status === "done" },
  closed: { label: "status_closed", matches: (task) => task.status === "closed" },
  overdue: { label: "stat_overdue", matches: isOverdue },
  dueToday: { label: "filter_due_today", matches: isTaskDueToday },
};

function openTaskSummary(filter) {
  if (!Object.hasOwn(TASK_SUMMARY_FILTERS, filter)) return;
  taskSummaryFilter = filter;
  filterId = null;
  taskMachineFilter = "";
  taskSearchQuery = "";
  setDeptTab("tasks");
  const list = document.getElementById("task-list-scroll");
  if (list) list.scrollTop = 0;
}

function renderDepartment() {
  const dept = departmentById(activeDeptId);
  if (!dept) return "";
  let body = "";
  if (deptTab === "dashboard")
    body = renderDashboardBlock(dept);
  else if (deptTab === "employees") body = renderDeptEmployeesTab(dept);
  else if (deptTab === "tasks") body = renderDeptTasksTab(dept);
  else if (deptTab === "history") body = renderChangeHistory(dept);
  else body = renderDeptMachinesTab(dept);

  return `
    <main class="department-workspace" aria-label="${escapeAttr(dept.name)}">
    <div class="header workspace-header">
      ${isMechanicalDept(dept.id) ? renderMechanicalTitle(dept)
        : `<h1 class="title workspace-title">${escapeHtml(dept.name)}</h1>`}
      ${LOGIN_ENABLED ? `<button class="logout-btn" onclick="logout()">${ic("logout")} ${t("logout")}</button>` : ""}
    </div>
    <div class="sync-bar" id="sync-bar"></div>
    ${
      isDeptReadOnly(dept.id)
        ? `<div style="background:var(--blue-soft);border:1px solid var(--blue);color:var(--blue);border-radius:8px;padding:8px 12px;font-size:12.5px;margin-bottom:12px;display:flex;align-items:center;gap:8px;">
            ${ic("alert")} <span>${t("dept_view_only_banner")}</span>
           </div>`
        : ""
    }

    <div class="toolbar">
      <div class="view-tabs">
        <button class="view-tab" onclick="backToOverview()">${ic("home")} ${machineText("Trang chủ", "Home")}</button>
        <button class="view-tab ${deptTab === "dashboard" ? "active" : ""}" onclick="setDeptTab('dashboard')">${ic("grid")} ${t("tab_dashboard")}</button>
        <button class="view-tab ${deptTab === "employees" ? "active" : ""}" onclick="setDeptTab('employees')">${ic("users")} ${t("tab_employees")}</button>
        <button class="view-tab ${deptTab === "tasks" ? "active" : ""}" onclick="setDeptTab('tasks')">${ic("clipboard")} ${t("tab_tasks")}</button>
        <button class="view-tab ${deptTab === "machines" ? "active" : ""}" onclick="setDeptTab('machines')">${isOfficeDept(dept) ? ic("folder") : ic("wrench")} ${isOfficeDept(dept) ? t("tab_machines_office") : t("tab_machines_tech")}</button>
        <button class="view-tab ${deptTab === "history" ? "active" : ""}" onclick="setDeptTab('history')">${ic("clipboard")} ${machineText("Lịch sử thay đổi", "Change history")}</button>
      </div>
    </div>
    ${body}
    <div class="workspace-language">${renderLangSwitcher()}</div>
    </main>
  `;
}

function historyFieldLabel(field) {
  const labels = {
    name: ["Tên", "Name"], title: ["Tiêu đề", "Title"], progress: ["Tiến độ", "Progress"],
    status: ["Trạng thái", "Status"], priority: ["Ưu tiên", "Priority"], notes: ["Ghi chú", "Notes"],
    startDate: ["Ngày bắt đầu", "Start date"], endDate: ["Ngày kết thúc", "End date"],
    deadline: ["Deadline", "Deadline"], assigneeId: ["PIC", "PIC"], machineId: ["Máy", "Machine"],
    machineGroup: ["Nhóm công việc", "Task group"], assembly: ["Cụm", "Assembly"], groupName: ["Tên nhóm", "Group name"],
    designFixedDate: ["Ngày chốt thiết kế", "Design finalized date"], drawingIssueDate: ["Ngày xuất bản vẽ", "Drawing issue date"],
    machineTestDate: ["Ngày Tachiai", "Tachiai date"], defaultTasksCreated: ["Tạo công việc có sẵn", "Default tasks added"],
    testingTasksCreated: ["Tạo công việc test máy có sẵn", "Default testing tasks added"], purchasingTasksCreated: ["Tạo công việc hàng mua có sẵn", "Default purchasing tasks added"],
    electricalPurchaseTasksCreated: ["Cập nhật việc hàng mua, gia công điện có sẵn", "Default electrical purchasing tasks updated"],
    reportTasksCreated: ["Tạo công việc có sẵn theo report", "Default report tasks added"], mechanicalDeptTasksCreated: ["Tạo công việc cơ khí có sẵn", "Default mechanical tasks added"],
    mechanicalTasksOrdered: ["Tự sắp xếp công việc bản vẽ cơ khí", "Mechanical tasks ordered manually"],
    quoteDate: ["Ngày thiết kế báo giá", "Quotation design date"], quoteTasksCreated: ["Tạo công việc báo giá có sẵn", "Default quotation tasks added"],
    deliveryDate: ["Ngày giao hàng", "Delivery date"], quantity: ["Số lượng", "Quantity"],
    manager: ["Quản lý chính", "Main manager"], masterListPath: ["Đường dẫn Master List", "Master List path"],
    customer: ["Khách hàng", "Customer"], hasConveyor: ["Băng tải", "Conveyor"],
    orderReceivedDate: ["Ngày nhận đơn", "Order date"], po: ["Mã quản lý Tazmo", "Tazmo management code"], projectCode: ["Mã quản lý Facility", "Facility management code"], poNumber: ["Số PO", "PO number"],
    faCode: ["Mã quản lý Tazmo", "Tazmo management code"], ftCode: ["Mã quản lý Facility", "Facility management code"],
    model: ["Model", "Model"], completed: ["Lưu trữ (đơn hàng đã xong)", "Archived (finished order)"],
    role: ["Chức vụ", "Role"], password: ["Mật khẩu", "Password"], code: ["MSNV", "Employee ID"],
    signatureId: ["Chữ ký", "Signature"],
    fromDate: ["Nghỉ từ", "From"], toDate: ["Nghỉ đến", "To"], reason: ["Lý do", "Reason"],
    formDetails: ["Đơn nghỉ", "Leave"], dayCount: ["Số ngày", "Days"], team: ["Tổ", "Team"],
    fromTime: ["Từ giờ", "Start time"], toTime: ["Đến giờ", "End time"],
    folder: ["Thư mục", "Folder"], folderLink: ["Đường dẫn thư mục", "Folder path"], folderLinks: ["Đường dẫn thư mục", "Folder path"],
    purchaseElectrical: ["Hàng mua điện", "Electrical purchases"], purchaseMachining: ["Hàng gia công cơ khí", "Machined parts"], purchaseMechanical: ["Hàng mua cơ khí", "Mechanical purchases"],
    electricalCalc: ELECTRICAL_CALC_LABEL,
    "Hàng thiếu": ["Hàng thiếu", "Missing parts"], "Hàng thiếu cơ khí": ["Hàng thiếu", "Missing parts"],
    shortageElectrical: SHORTAGE_LIST_LABEL, shortageMechanical: SHORTAGE_LIST_LABEL,
    electricalShortageStatus: ["Trạng thái hàng thiếu (điện)", "Missing parts status (electrical)"], mechanicalShortageStatus: ["Trạng thái hàng thiếu (cơ khí)", "Missing parts status (mechanical)"],
    description: ["Mô tả", "Description"],
  };
  const [name, tab] = field.split(" · ");
  if (name.endsWith("HiddenTabs")) return `Tab · ${machineGroupLabel(tab)}`;
  return field.split(" · ").map((key) => Object.hasOwn(labels, key) ? machineText(...labels[key]) : key).join(" · ");
}

function historyValue(change, detail, side) {
  if (detail.hidden) return machineText("Đã ẩn", "Hidden");
  const value = detail[side];
  if (change.type === "machines" && detail.field.includes("HiddenTabs · ")) return value ? machineText("Ẩn", "Hidden") : machineText("Hiện", "Shown");
  if (change.type === "machines" && detail.field === "priority") return machinePriorityLabel(value);
  if (value == null || value === "") return "—";
  if (typeof value === "boolean") return value ? machineText("Có", "Yes") : machineText("Không", "No");
  if (Object.values(SHORTAGE_HISTORY_LABELS).includes(detail.field.split(" · ")[0]) && detail.field.endsWith(" · status") && Object.hasOwn(SHORTAGE_STATUSES, value)) {
    return machineText(...SHORTAGE_STATUSES[value].label);
  }
  switch (detail.field) {
    case "progress": return value + "%";
    case "priority": return priorityInfo(value).label;
    case "status": return change.type === "leaveRequests" ? t("leave_status_" + value) : statusInfo(value).label;
    case "assigneeId": return employeeById(value)?.name || value;
    case "machineId": return machineById(value)?.name || value;
    case "machineGroup": return machineGroupLabel(value);
    case "electricalShortageStatus":
    case "mechanicalShortageStatus": return Object.hasOwn(SHORTAGE_STATUSES, value) ? machineText(...SHORTAGE_STATUSES[value].label) : value;
  }
  return /(?:Date|deadline)$/.test(detail.field) && /^\d{4}-\d{2}-\d{2}$/.test(value) ? fmtDate(value) : String(value);
}

function historyTargets(dept) {
  const records = {
    departments: [dept],
    tasks: deptTasks(dept.id),
    machines: deptMachines(dept.id),
    employees: deptEmployees(dept.id),
    leaveRequests: deptLeaves(dept.id).filter((leave) =>
      leave.employeeId === currentUser.id || hasPermission("leave:approve")),
  };
  const ids = new Set();
  const labels = new Map();
  for (const [type, items] of Object.entries(records)) {
    for (const item of items) {
      ids.add(type + ":" + item.id);
      const label = item.name || item.title;
      if (!label) continue;
      const key = type + ":" + label;
      labels.set(key, labels.has(key) ? null : item.id);
    }
  }
  return (change) => {
    if (change.action === "delete") return null;
    // Legacy entries have only a label. Avoid guessing between duplicate names.
    if (!change.itemId) return labels.get(change.type + ":" + change.label);
    return ids.has(change.type + ":" + change.itemId) ? change.itemId : null;
  };
}

// Công việc có hiển thị trong một tab của máy hay không.
function hasMachineTab(task) {
  const machine = machineById(task.machineId);
  return isDeptMachine(machine) && isMachineStageTask(machine, task);
}

// Danh sách công việc: mở tab của máy; công việc không nằm trong tab nào thì mở cửa sổ chi tiết.
function openTaskFromList(id) {
  const task = taskById(id);
  if (task && hasMachineTab(task)) openTaskLocation(id);
  else openTaskModal(id);
}

// Mở tab chứa công việc và đánh dấu dòng của công việc đó.
function openTaskLocation(id) {
  const task = taskById(id);
  if (task?.departmentId !== activeDeptId) return;
  let target;
  if (hasMachineTab(task)) {
    const machine = machineById(task.machineId);
    deptTab = "machines";
    selectWorkspaceMachine(task.machineId);
    setMachineDetailTab(machineTaskTab(task));
    target = document.getElementById("machine-task-" + id);
  } else {
    openTaskSummary("total");
    target = document.querySelector('.task-list-row[data-task-id="' + CSS.escape(id) + '"]');
  }
  if (target) {
    target.tabIndex = -1;
    target.classList.add("history-destination");
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "center" });
  }
}

function openHistoryTarget(row) {
  const { type, id, field } = row.dataset;
  if (type === "tasks") {
    openTaskLocation(id);
    return;
  }
  if (type === "machines") {
    if (!isDeptMachine(machineById(id))) return;
    deptTab = "machines";
    selectWorkspaceMachine(id);
    if (field.startsWith(SPEC_HISTORY_LABELS[machineSpecsField()] + " · ") ||
        (!isMechanicalDept() && (field.startsWith("spec") || field === "folderLinks · spec"))) setMachineDetailTab("spec");
    else {
      const tabs = Object.keys(machineDetailTabs(machineById(id)));
      const folderKey = field.startsWith("folderLinks · ") ? field.split(" · ")[1] : "";
      const tab = field.includes("HiddenTabs") ? MACHINE_SETTINGS_KEY
        : field.startsWith(ELECTRICAL_CALC_KEY) ? tabs.find((key) => key === ELECTRICAL_CALC_KEY)
        : field === "masterListPath" ? tabs.find((key) => ["masterList", "purchasing"].includes(key))
        : folderKey.startsWith("shortage") || field.endsWith("ShortageStatus") || Object.values(SHORTAGE_HISTORY_LABELS).includes(field.split(" · ")[0]) ? tabs.find((key) => key === SHORTAGE_LIST_KEY)
        : folderKey.startsWith("purchase") ? "purchasing"
        : folderKey && tabs.find((key) => DRAWING_FOLDER_TYPES[key]?.some((type) => type.key === folderKey));
      if (tab) setMachineDetailTab(tab);
    }
    return;
  }
  if (type === "departments") return setDeptTab("dashboard");
  setDeptTab("employees");
  const target = document.getElementById(type + "-" + id);
  if (target) {
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "center" });
  }
}

function renderChangeHistory(dept) {
  const findTarget = historyTargets(dept);
  const types = {
    departments: ["Bộ phận", "Department"],
    employees: ["Nhân viên", "Employee"],
    tasks: ["Công việc", "Task"],
    leaveRequests: ["Đơn nghỉ phép", "Leave request"],
    machines: ["Máy", "Machine"],
  };
  const actions = {
    add: ["Thêm", "Added"],
    update: ["Cập nhật", "Updated"],
    delete: ["Xóa", "Deleted"],
  };
  const dateTime = new Intl.DateTimeFormat(machineText("vi-VN", "en-GB"), {
    dateStyle: "short", timeStyle: "medium",
  });
  const rows = changeHistory.slice()
    .sort((a, b) => b.createdAt - a.createdAt)
    .flatMap((entry) => entry.changes.flatMap(splitHistoryChange).filter((change) => change.departmentId === dept.id)
      .flatMap((change) => {
        const details = change.details || [{
          field: "", before: change.action === "delete" ? change.label : "",
          after: change.action === "add" ? change.label : "",
        }];
        const id = findTarget(change);
        const label = machineText(...types[change.type]) + (change.label ? " · " + escapeHtml(change.label) : "");
        return details.map((detail) => `<tr ${id ? `data-type="${escapeAttr(change.type)}" data-id="${escapeAttr(id)}"
          data-field="${escapeAttr(detail.field)}" onclick="openHistoryTarget(this)"` : 'class="history-unlinked"'}>
        <td>${dateTime.format(entry.createdAt)}</td>
        <td>${machineText(...actions[change.action])}</td>
        <td>${id ? `<button type="button" class="task-title-btn">${label}</button>` : label}</td>
        <td>${escapeHtml(historyFieldLabel(detail.field) || "—")}</td>
        <td class="history-value">${escapeHtml(historyValue(change, detail, "before"))}</td>
        <td class="history-value">${escapeHtml(historyValue(change, detail, "after"))}</td>
        <td>${escapeHtml(entry.actor || "—")}</td>
      </tr>`);
      }));
  return `<section class="machine-card history-panel">
    <div class="summary-heading">
      ${ic("clipboard")}
      <h2>${machineText("Lịch sử thay đổi", "Change history")}</h2>
      ${canClearChangeHistory() ? `<button type="button" class="machine-late" onclick="clearChangeHistory()" ${clearingChangeHistory ? "disabled" : ""}>${machineText("Xóa lịch sử bộ phận này", "Clear this department's history")}</button>` : ""}
    </div>
    ${historyError ? `<div class="sync-error" role="alert">${machineText("Không tải được lịch sử thay đổi. Kiểm tra kết nối và Security Rules.", "Could not load the change history. Check the connection and Security Rules.")}</div>` : ""}
    ${rows.length ? `<div class="table-wrap history-scroll" tabindex="0" role="region"
      aria-label="${machineText("Lịch sử thay đổi", "Change history")}"><table class="machine-task-rows">
      <thead><tr>${[["Thời gian", "Time"], ["Thao tác", "Action"], ["Nội dung", "Item"], ["Trường", "Field"],
        ["Trước", "Before"], ["Sau", "After"], ["Người thực hiện", "Changed by"]]
        .map(([vi, en]) => `<th scope="col">${machineText(vi, en)}</th>`).join("")}</tr></thead>
      <tbody>${rows.join("")}</tbody>
    </table></div>` : historyError ? "" : `<div class="empty-table">${historyLoading
      ? machineText("Đang tải lịch sử...", "Loading history...")
      : historyHasMore ? machineText("Các lần lưu gần đây không có thay đổi của bộ phận này.", "Recent saves have no changes from this department.")
      : machineText("Chưa có lịch sử thay đổi.", "No change history yet.")}</div>`}
    ${historyHasMore ? `<button type="button" onclick="showMoreHistory()">${machineText("Xem lịch sử cũ hơn", "Show older history")}</button>` : ""}
  </section>`;
}

/* ---- Tab: Nhân viên (nhân viên / đơn nghỉ / lịch đi làm) ---- */
function employeeRoleClass(role) {
  if (/trưởng phòng/i.test(role)) return "emp-manager";
  if (/\bleader\b/i.test(role)) return "emp-leader";
  return "";
}

function renderEmployeeEditForm(employee) {
  const levels = ["employee", "dept_manager"];
  if (["admin", "director"].includes(currentUser?.accessLevel)) levels.push("director");
  if (!levels.includes(employee.accessLevel)) levels.push(employee.accessLevel);
  return `
    <form class="form emp-edit-form" id="employees-${escapeAttr(employee.id)}" tabindex="-1" autocomplete="off" onsubmit="saveEmployeeEdit(event)">
      <label><span class="field-label">${t("excel_col_emp_code")}</span><input id="f-edit-ecode" value="${escapeAttr(employee.code)}" /></label>
      <label><span class="field-label">${t("f_emp_name_ph")}</span><input id="f-edit-ename" value="${escapeAttr(employee.name)}" /></label>
      <label><span class="field-label">${t("f_emp_role_ph")}</span><input id="f-edit-erole" value="${escapeAttr(employee.role || "")}" /></label>
      <label><span class="field-label">${t("f_emp_access_level")}</span><select id="f-edit-eaccess">
        ${levels.map((level) => `<option value="${escapeAttr(level)}" ${level === employee.accessLevel ? "selected" : ""}>${
          { employee: t("role_employee"), dept_manager: t("role_dept_manager"), director: t("role_director") }[level] || escapeHtml(level)}</option>`).join("")}
      </select></label>
      <label><span class="field-label">${machineText("Mật khẩu mới", "New password")}</span><input id="f-edit-epass" placeholder="${machineText("Để trống nếu không đổi", "Leave blank to keep the current one")}" /></label>
      <div id="f-edit-emp-error" class="form-error" role="alert"></div>
      <div class="form-actions">
        <button type="submit" class="btn-primary">${t("btn_save")}</button>
        <button type="button" onclick="closeEmployeeEdit()">${t("btn_cancel")}</button>
      </div>
    </form>`;
}

function renderDeptEmployeesTab(dept) {
  const emps = deptEmployees(dept.id);
  const leaves = deptLeaves(dept.id)
    .slice()
    .sort((a, b) => (b.fromDate || "").localeCompare(a.fromDate || ""));

  const empRows = emps.length
    ? emps
        .map(
          (e) => e.id === editingEmpId && hasPermission("employee:edit") ? renderEmployeeEditForm(e) : `
    <div class="emp-row history-destination ${employeeRoleClass(e.role)}" id="employees-${escapeAttr(e.id)}" tabindex="-1">
      <span class="dot" style="background:var(--role-dot, var(--${e.color}))"></span>
      <div class="emp-info">
        <div class="emp-name">${escapeHtml(e.name)} <span class="emp-code">· ${escapeHtml(e.code)}</span></div>
        <div class="emp-role">${escapeHtml(e.role)}</div>
      </div>
      <span class="emp-count mono">${taskCountFor(e.id)}</span>
      ${hasPermission("employee:edit") ? `<button class="icon-btn" style="margin-left:4px" data-employee="${escapeAttr(e.id)}" onclick="openEmployeeEdit(this.dataset.employee)" title="${t("btn_edit_emp")}" aria-label="${t("btn_edit_emp")}: ${escapeAttr(e.name)}">${ic("pencil")}</button>` : ""}
      ${hasPermission("employee:delete") && (!currentUser || currentUser.id !== e.id) ? `<button class="icon-btn danger" style="margin-left:4px" onclick="deleteEmployee('${e.id}')" aria-label="${t("btn_delete")}">${ic("trash")}</button>` : ""}
    </div>
  `,
        )
        .join("")
    : `<div class="empty-table" style="padding:16px">${t("empty_dept_employees")}</div>`;

  const editingLeave = showLeaveForm ? leaves.find((leave) => leave.id === editingLeaveId) : null;
  const leaveDetails = editingLeave?.formDetails;
  const leaveEmpOptions = emps
    .map(
      (e) =>
        `<option value="${escapeAttr(e.id)}" ${e.id === editingLeave?.employeeId ? "selected" : ""}>${escapeHtml(e.name)} (${escapeHtml(e.code)})</option>`,
    )
    .join("");
  let visibleLeaves = leaves;
  if (!hasPermission("leave:approve")) {
    visibleLeaves = leaves.filter((l) => l.employeeId == currentUser.id);
  }
  const leaveList = visibleLeaves.length
    ? visibleLeaves
        .map((l) => {
          const emp = employeeById(l.employeeId);
          const stColor =
            l.status === "approved"
              ? "green"
              : l.status === "rejected"
                ? "red"
                : l.status === "pending_director"
                  ? "purple"
                  : "amber";
          const stLabel =
            l.status === "approved" ? t("leave_status_approved")
            : l.status === "rejected" ? t("leave_status_rejected")
            : l.status === "pending_director" ? t("leave_status_pending_director")
            : t("leave_status_pending");

          // Chỉ được duyệt nếu: có quyền approve + KHÔNG phải đơn của mình
          // + nếu status pending_director thì chỉ admin/director mới được
          const isHighRole = currentUser && (currentUser.accessLevel === 'admin' || currentUser.accessLevel === 'director');
          const canApproveThis = hasPermission("leave:approve")
            && l.employeeId !== currentUser.id
            && (l.status !== "pending_director" || isHighRole);

          return `
      <div class="leave-item history-destination" id="leaveRequests-${escapeAttr(l.id)}" tabindex="-1">
        <div class="item-info">
          <div class="item-title">${emp ? escapeHtml(emp.name) : t("deleted_user")} <span class="item-sub">(${fmtDate(l.fromDate)} → ${fmtDate(l.toDate)})</span></div>
          ${l.reason ? `<div class="item-sub">${escapeHtml(l.reason)}</div>` : ""}
          ${l.formDetails ? `<div class="item-sub">${machineText(...(LEAVE_TYPES[l.formDetails.leaveType] || LEAVE_TYPES.annual))}
            · ${escapeHtml(l.formDetails.dayCount)} ${machineText("ngày", "days")}</div>` : ""}
        </div>
        <div class="leave-actions">
          ${canEditLeave(l) ? `<button type="button" data-leave="${escapeAttr(l.id)}" onclick="previewLeave(this.dataset.leave)">${machineText("Xem đơn", "Preview")}</button>` : ""}
          ${canEditLeave(l) ? `<button type="button" data-leave="${escapeAttr(l.id)}" onclick="openLeaveForm(this.dataset.leave)">${machineText("Sửa đơn", "Edit request")}</button>` : ""}
          ${
            canApproveThis
              ? `
                    <select class="status-select" style="color:var(--${stColor});border-color:var(--${stColor})" onchange="setLeaveStatus('${l.id}',this.value)">
                      <option value="pending" ${l.status === "pending" ? "selected" : ""}>${t("leave_status_pending")}</option>
                      ${isHighRole ? `<option value="pending_director" ${l.status === "pending_director" ? "selected" : ""}>${t("leave_status_pending_director")}</option>` : ""}
                      <option value="approved" ${l.status === "approved" ? "selected" : ""}>${t("leave_status_approved")}</option>
                      <option value="rejected" ${l.status === "rejected" ? "selected" : ""}>${t("leave_status_rejected")}</option>
                    </select>
                `
              : `
                  <span class="badge mono" style="color:var(--${stColor});border-color:var(--${stColor})">
                    ${stLabel}
                  </span>
                `
          }
          ${
            canDeleteLeave(l)
              ? `<button type="button" class="machine-late" data-leave="${escapeAttr(l.id)}" onclick="deleteLeave(this.dataset.leave)">${ic("trash")} ${machineText("Xóa đơn", "Delete request")}</button>`
              : ""
          }
        </div>
      </div>`;
        })
        .join("")
    : `<div class="empty-dash">${t("empty_leaves")}</div>`;

  return `
    <div class="dash-grid employee-dashboard">
      <div class="dash-card">
        <div class="dash-card-head">${ic("users")} ${t("card_emp_manage")}</div>
        <div class="employee-section-scroll" tabindex="0">
        ${empRows}
          ${
            hasPermission("employee:add")
              ? !showEmpForm
                ? `<button class="small-btn" onclick="showEmpForm=true;editingEmpId=null;render()">${ic("plus")} ${t("btn_add_emp")}</button>`
                : `<div class="form">
                 <input id="f-ecode" placeholder="${t("f_emp_code_ph")}" />
               <input id="f-ename" placeholder="${t("f_emp_name_ph")}" />
               <input id="f-erole" placeholder="${t("f_emp_role_ph")}" />
               <select id="f-eaccess" style="width:100%;margin-bottom:8px">
                 <option value="employee">${t("role_employee")}</option>
                 <option value="dept_manager">${t("role_dept_manager")}</option>
                 ${currentUser && (currentUser.accessLevel === 'admin' || currentUser.accessLevel === 'director') ? `<option value="director">${t("role_director")}</option>` : ""}
               </select>
               <input id="f-epass" placeholder="${t("f_emp_pass_ph")}" />
               <div id="f-emp-error" class="form-error"></div>
               <div class="form-actions">
                 <button class="btn-primary" onclick="addEmployee('${dept.id}')">${t("btn_save")}</button>
                 <button onclick="showEmpForm=false;render()">${t("btn_cancel")}</button>
               </div>
             </div>`
              : ""
          }
        </div>
      </div>

      <div class="dash-card">
        <div class="dash-card-head">${ic("calendar")} ${t("card_leave_manage")}</div>
        <div class="employee-section-scroll" tabindex="0">
        ${
          !showLeaveForm
            ? `<button class="small-btn" onclick="openLeaveForm()">${ic("plus")} ${t("btn_create_leave")}</button>`
            : `<div class="form" style="margin-top:0;border-top:none;padding-top:0">
               ${editingLeave ? `<strong>${machineText("Sửa đơn xin nghỉ phép", "Edit leave request")}</strong>` : ""}
               ${editingLeave?.status === "approved" ? `<div class="machine-meta">${machineText("Nếu thay đổi nội dung, đơn sẽ chuyển về chờ duyệt.", "Changes send this request back for approval.")}</div>` : ""}
               ${
                 hasPermission("leave:approve")
                   ? `<select id="f-lemp"><option value="">${t("select_emp")}</option>${leaveEmpOptions}</select>
                      <div style="color:var(--amber);font-size:0.82em;margin-top:4px;opacity:0.85">${t("leave_director_note")}</div>`
                   : `<input type="hidden" id="f-lemp" value="${currentUser.id}" />
                     <div style="margin-bottom: 8px; font-weight: 500;">${t("leave_applicant")}: <span style="color:var(--blue)">${escapeHtml(currentUser.name)}</span></div>
                     ${currentUser.accessLevel === 'dept_manager' ? `<div style="color:var(--amber);font-size:0.82em;margin-bottom:6px">${t("leave_director_note")}</div>` : ""}`
               }
               <div class="leave-form-fields">
                 <label>${machineText("Loại nghỉ", "Leave type")}
                   <select id="f-ltype">${Object.entries(LEAVE_TYPES).map(([key, label]) => `<option value="${key}" ${key === leaveDetails?.leaveType ? "selected" : ""}>${machineText(...label)}</option>`).join("")}</select>
                 </label>
                 <label>${machineText("Ngày nộp đơn", "Submission date")}<input id="f-lsubmitted" type="date" value="${escapeAttr(leaveDetails?.submittedDate || leaveToday())}"></label>
                 <label>${machineText("Bộ phận", "Department")}<input value="${escapeAttr(dept.name)}" readonly></label>
                 <label>${machineText("Tổ/nhóm", "Team")}<input id="f-lteam" maxlength="80" value="${escapeAttr(leaveDetails?.team || "")}"></label>
                 <label>${machineText("Nghỉ từ ngày", "Start date")}<input id="f-lfrom" type="date" value="${escapeAttr(editingLeave?.fromDate || "")}"></label>
                 <label>${machineText("Đến ngày", "End date")}<input id="f-lto" type="date" value="${escapeAttr(editingLeave?.toDate || "")}"></label>
                 <label>${machineText("Từ giờ", "Start time")}<input id="f-lfrom-time" type="time" value="${escapeAttr(leaveDetails?.fromTime || "")}"></label>
                 <label>${machineText("Đến giờ", "End time")}<input id="f-lto-time" type="time" value="${escapeAttr(leaveDetails?.toTime || "")}"></label>
                 <label>${machineText("Số ngày nghỉ", "Leave days")}<input id="f-ldays" type="number" min="0.01" step="0.01" value="${escapeAttr(leaveDetails?.dayCount ?? "")}"></label>
                 <label>${machineText("Cơm trưa", "Lunch")}
                   <select id="f-llunch"><option value="">${t("form_choose")}</option><option value="yes" ${leaveDetails?.lunch === "yes" ? "selected" : ""}>${machineText("Có", "Yes")}</option><option value="no" ${leaveDetails?.lunch === "no" ? "selected" : ""}>${machineText("Không", "No")}</option></select>
                 </label>
                 <label class="leave-form-reason">${machineText("Lý do", "Reason")}
                   <textarea id="f-lreason" rows="2" maxlength="500" placeholder="${t("leave_reason_ph")}">${escapeHtml(editingLeave?.reason || "")}</textarea>
                 </label>
               </div>
               <div id="f-leave-error" class="form-error" role="alert"></div>
               <div class="form-actions">
                 <button class="btn-primary" onclick="addLeave()">${t(editingLeave ? "btn_save" : "btn_create")}</button>
                 <button onclick="closeLeaveForm()">${t("btn_cancel")}</button>
               </div>
             </div>`
        }
        <div class="leave-list" style="margin-top:12px">${leaveList}</div>
        </div>
      </div>

      ${renderAttendanceCard(emps)}
    </div>
  `;
}

/* ---- Tab: Task công việc ---- */
function renderTaskProgressInput(task) {
  const progress = taskProgress(task);
  return `<div class="task-progress-cell">
    <input type="number" min="0" max="100" step="1" required
      aria-label="${t("col_progress")}" value="${progress}"
      style="--task-progress-fill:${progress}%" data-task="${escapeAttr(task.id)}"
      ${canUpdateTaskProgress(task) ? "" : "disabled"}
      onfocus="this.select()" onkeydown="if(event.key==='Enter') this.blur()"
      oninput="if(this.validity.valid) this.style.setProperty('--task-progress-fill', this.valueAsNumber + '%')"
      onchange="updateTaskProgress(this.dataset.task,this.value)">
    <span aria-hidden="true">%</span>
  </div>`;
}

// Tạo ô nhập cho mọi dòng cùng lúc rất chậm khi có nhiều công việc (mỗi dòng có 8 ô nhập/danh sách chọn).
// Mỗi dòng chỉ vẽ trước tên công việc, hai mã quản lý và model; các cột còn lại được vẽ khi dòng sắp cuộn tới.
// Ô chờ (.task-row-pending) vẫn chứa PIC cố định và ghi chú để tìm bằng Ctrl+F.
const TASK_ROW_PRELOAD = 1000; // px phía trên và dưới vùng đang xem
let taskRowHeight = 48;        // chiều cao dòng chưa vẽ đủ, đo lại sau mỗi lần vẽ
let taskRowObserver = null;

function renderTaskRowControls(task, emps) {
  const emp = employeeById(task.assigneeId);
  const fixedPic = machineGroupPic(task.machineGroup);
  const overdue = isOverdue(task);
  const prio = priorityInfo(task.priority);
  const st = statusInfo(task.status);
  const canEdit = canEditTask(task);
  const canDelete = canDeleteTask(task);
  const isManager = hasPermission('task:edit', task.departmentId);
  const canEditNotes = canEditTaskNotes(task);
  const isPic = currentUser && task.assigneeId === currentUser.id;
  const canChangeStatus = canChangeTaskStatus(task, task.status);
  // Quản lý được chọn tất cả trạng thái bao gồm closed. Nhân viên không có tuỳ chọn closed.
  const availableStatusOpts = isManager ? STATUS_OPTS : STATUS_OPTS.filter((s) => s.key !== 'closed');
  return `
    <td class="col-assignee">
      ${fixedPic ? escapeHtml(fixedPic) : `<select class="task-pic-select" aria-label="${t("col_pic")}" ${isManager && canEdit ? "" : "disabled"}
        onchange="updateField(this.closest('tr').dataset.taskId,'assigneeId',this.value)">
        <option value="">${t("unassigned")}</option>
        ${emps.map((member) => `<option value="${escapeAttr(member.id)}" ${member.id === emp?.id ? "selected" : ""}>${escapeHtml(member.name)}</option>`).join("")}
      </select>`}
    </td>
    <td><select class="status-select priority-select"
      aria-label="${t("col_priority")}" style="color:var(--${prio.color});border-color:var(--${prio.color})"
      data-task="${escapeAttr(task.id)}" ${canChangeTaskPriority(task) ? "" : "disabled"}
      onchange="updateField(this.dataset.task,'priority',this.value)">
      ${Object.entries(PRIORITY).map(([key, option]) => `<option value="${key}" ${option === prio ? "selected" : ""}>${option.label}</option>`).join("")}
    </select></td>
    <td>
      ${
        (isManager || (isPic && task.status !== 'closed' && !overdue))
          ? `<select class="status-select" style="color:var(--${st.color});border-color:var(--${st.color})" onchange="setStatus('${task.id}',this.value)">
              ${availableStatusOpts.map((s) => `<option value="${s.key}" ${s.key === task.status ? "selected" : ""}>${s.label}</option>`).join("")}
            </select>`
          : `<span class="badge mono" style="color:var(--${st.color});border-color:var(--${st.color})">${st.label}</span>`
      }
    </td>
    <td class="col-date">${dateField({ name: "startDate", value: task.startDate, label: t("col_start"), disabled: !isManager, cls: "date-edit", onchange: `updateField('${task.id}','startDate',this.value)` })}</td>
    <td class="col-date">${dateField({ name: "endDate", value: task.endDate, label: t("col_end"), disabled: !isManager, cls: "date-edit", onchange: `updateField('${task.id}','endDate',this.value)` })}</td>
    <td class="col-date ${overdue ? "overdue" : ""}">
      <div class="task-deadline">
        ${dateField({ name: "deadline", value: task.deadline, label: t("col_deadline"), disabled: !isManager, cls: `date-edit ${overdue ? "overdue" : ""}`, onchange: `updateField('${task.id}','deadline',this.value)` })}
        ${overdue ? `<span class="deadline-warning" role="img" aria-label="${t("overdue")}" title="${t("overdue")}">⚠</span>` : ""}
      </div>
    </td>
    <td class="col-notes"><textarea class="notes-edit" rows="1" placeholder="${t("notes_placeholder")}" ${!canEditNotes ? "disabled" : ""} title="${escapeAttr(task.notes || "")}" onchange="updateField('${task.id}','notes',this.value)">${escapeHtml(task.notes || "")}</textarea></td>
    <td>${renderTaskProgressInput(task)}</td>
    <td><div class="actions-cell">
      <span class="row-resizer" title="${t("drag_row_height")}" onmousedown="startRowResize(event,this)">${ic("grip")}</span>
      ${canDelete ? `<button class="icon-btn danger" onclick="deleteTask('${task.id}')" aria-label="${t("btn_delete")}">${ic("trash")}</button>` : ""}
    </div></td>`;
}

function fillTaskRow(row, emps = deptEmployees(activeDeptId)) {
  const pending = row.querySelector(".task-row-pending");
  const task = pending && taskById(row.dataset.taskId);
  if (task) pending.outerHTML = renderTaskRowControls(task, emps);
  taskRowObserver?.unobserve(row);
}

// Gọi sau khi vẽ trang và khôi phục vị trí cuộn: vẽ đủ các dòng đang thấy, các dòng khác chờ cuộn tới.
function setupTaskRows() {
  taskRowObserver?.disconnect();
  taskRowObserver = null;
  const list = document.getElementById("task-list-scroll");
  if (!list) return;
  const rows = [...list.querySelectorAll(".task-list-row")];
  if (!rows.length) return;
  const emps = deptEmployees(activeDeptId);
  const view = list.getBoundingClientRect();
  const visible = rows.filter((row) => {
    if (row.hidden) return false;
    const { top, bottom } = row.getBoundingClientRect();
    return bottom >= view.top && top <= view.bottom;
  });
  visible.forEach((row) => fillTaskRow(row, emps));
  const heights = visible.filter((row) => !row.style.height).map((row) => row.getBoundingClientRect().height);
  if (heights.length) {
    taskRowHeight = Math.min(...heights);
    list.querySelector("tbody").style.setProperty("--task-row-height", taskRowHeight + "px");
  }
  taskRowObserver = new IntersectionObserver((entries) => {
    const members = deptEmployees(activeDeptId);
    for (const { isIntersecting, target } of entries) if (isIntersecting) fillTaskRow(target, members);
  }, { root: list, rootMargin: TASK_ROW_PRELOAD + "px 0px" });
  rows.forEach((row) => { if (row.querySelector(".task-row-pending")) taskRowObserver.observe(row); });
}

function changeTaskSort(key) {
  taskSort = { key, desc: taskSort.key === key && !taskSort.desc };
  render();
  document.getElementById("task-list-scroll").scrollTop = 0;
  document.querySelector(`.task-sort[data-sort="${key}"]`)?.focus({ preventScroll: true });
}

// Theo deadline: việc chưa xong có hạn gần nhất ở đầu (việc quá hạn trước tiên), rồi việc chưa có hạn, cuối cùng là việc đã xong.
// Theo mã hoặc model: việc không có mã luôn nằm cuối; việc cùng mã xếp theo deadline.
// Hạn là deadline, hoặc ngày kết thúc nếu chưa nhập deadline, giống cách tính quá hạn.
function sortTasks(list, machinesById) {
  const priorities = Object.keys(PRIORITY);
  const rank = (task) => priorities.indexOf(Object.hasOwn(PRIORITY, task.priority) ? task.priority : "medium");
  const direction = taskSort.desc ? -1 : 1;
  const dateDirection = taskSort.key === "deadline" ? direction : 1;
  const byDeadline = (a, b) => {
    const [dueA, dueB] = [taskDueDate(a) || "", taskDueDate(b) || ""];
    return isTaskFinished(a) - isTaskFinished(b) || !dueA - !dueB ||
      dateDirection * dueA.localeCompare(dueB) || rank(a) - rank(b);
  };
  const readCode = MACHINE_CODE_SORTS[taskSort.key];
  if (!readCode) return list.sort(byDeadline);
  const codes = new Map([...machinesById].map(([id, machine]) => [id, readCode(machine).trim()]));
  const code = (task) => codes.get(task.machineId) || "";
  return list.sort((a, b) => !code(a) - !code(b) ||
    direction * machineCodeCollator.compare(code(a), code(b)) || byDeadline(a, b));
}

// Mỗi giá trị nằm trên một dòng riêng để từ khóa không khớp lẫn giữa hai giá trị.
function taskSearchText(machine) {
  return normalizeMachineSearch([machineFaCode(machine), machineFtCode(machine), machine?.model || ""].join("\n"));
}

// Chỉ ẩn/hiện dòng, không vẽ lại trang, để gõ tiếng Việt không bị ngắt.
function searchTasks(input) {
  taskSearchQuery = input.value;
  input.defaultValue = input.value; // không tính là chữ chưa lưu, xem isUserBusy
  const query = normalizeMachineSearch(taskSearchQuery);
  const list = document.getElementById("task-list-scroll");
  list.scrollTop = 0;
  let hasMatch = false;
  for (const row of list.querySelectorAll(".task-list-row")) {
    row.hidden = !row.dataset.searchText.includes(query);
    if (!row.hidden) hasMatch = true;
  }
  const empty = list.querySelector(".task-search-empty");
  if (empty) empty.hidden = hasMatch;
}

function renderTaskHeader(label, index) {
  const key = TASK_SORT_COLUMNS[index];
  const active = key === taskSort.key;
  return `<th scope="col" ${key && active ? `aria-sort="${taskSort.desc ? "descending" : "ascending"}"` : ""}>${key
    ? `<button type="button" class="task-sort" data-sort="${key}" onclick="changeTaskSort(this.dataset.sort)"
        title="${machineText("Bấm để sắp xếp, bấm lại để đảo chiều", "Click to sort, click again to reverse")}">${escapeHtml(label)}</button>`
    : escapeHtml(label)}${index < colWidths.length - 1 ? `<span class="col-resizer" onmousedown="startColResize(event,${index})"></span>` : ""}</th>`;
}

function renderTaskMachineCells(machine) {
  const name = machine ? `title="${escapeAttr(machine.name)}"` : "";
  return `<td ${name}>${renderMachineCode(machine)}</td>
    <td ${name}>${escapeHtml(machineFtCode(machine) || "—")}</td>
    <td ${name}>${escapeHtml(machine?.model || "—")}</td>`;
}

function renderDeptTasksTab(dept) {
  const emps = deptEmployees(dept.id);
  const allDeptTasks = deptUsedTasks(dept.id);
  const machinesForDept = deptMachines(dept.id);
  const machinesById = new Map(machinesForDept.map((machine) => [machine.id, machine]));
  const machineFilter = taskMachineFilter === "__none__" || machinesById.has(taskMachineFilter)
    ? taskMachineFilter : "";
  const visibleTasks = sortTasks(allDeptTasks.filter((task) => {
    if (!TASK_SUMMARY_FILTERS[taskSummaryFilter].matches(task)) return false;
    if (filterId && !isTaskPic(task, filterId)) return false;
    if (machineFilter === "__none__") return !machinesById.has(task.machineId);
    return !machineFilter || task.machineId === machineFilter;
  }), machinesById);
  const searchTexts = new Map(machinesForDept.map((machine) => [machine.id, taskSearchText(machine)]));
  const searchText = (task) => searchTexts.get(task.machineId) || "";
  const query = normalizeMachineSearch(taskSearchQuery);
  const filterEmp = filterId ? employeeById(filterId) : null;
  const canCreateTask = hasPermission("task:create");
  const canExportTasks = hasPermission("data:export");
  const machineOptions = machinesForDept
    .map((m) => `<option value="${m.id}">${escapeHtml(m.name)}</option>`)
    .join("");

  return `
    <div class="layout task-list-layout">
      <div class="panel task-list-filters">
        <div class="task-machine-filter">
          <label class="field-label" for="task-search">${machineText("Tìm theo mã hoặc Model", "Search by code or model")}</label>
          <input id="task-search" type="search" autocomplete="off" value="${escapeAttr(taskSearchQuery)}"
            placeholder="${machineText("Mã Tazmo, Facility, Model", "Tazmo, Facility, model")}" oninput="searchTasks(this)">
          <label class="field-label" for="task-machine-filter">${t("filter_by_machine")}</label>
          <select id="task-machine-filter" onchange="taskMachineFilter=this.value;render()">
            <option value="">${t("filter_all_machines")}</option>
            <option value="__none__" ${machineFilter === "__none__" ? "selected" : ""}>${t("filter_no_machine")}</option>
            ${machinesForDept.map((machine) => `<option value="${escapeAttr(machine.id)}" ${machineFilter === machine.id ? "selected" : ""}>${escapeHtml(machine.name)}</option>`).join("")}
          </select>
        </div>
        <div class="panel-head">${ic("users")} ${t("filter_by_emp")}</div>
        ${emps.length === 0 ? `<div class="empty-table">${t("empty_personnel")}</div>` : ""}
        ${emps
          .map(
            (emp) => `
          <div class="emp-row ${employeeRoleClass(emp.role)} ${filterId === emp.id ? "active" : ""}" onclick="toggleFilter('${emp.id}')">
            <span class="dot" style="background:var(--role-dot, var(--${emp.color}))"></span>
            <div class="emp-info"><div class="emp-name">${escapeHtml(emp.name)}</div><div class="emp-role">${escapeHtml(emp.role)}</div></div>
            <span class="emp-count mono">${taskCountFor(emp.id)}</span>
          </div>
        `,
          )
          .join("")}
      </div>

      <div class="task-list-content">
        ${taskSummaryFilter !== "total" || filterEmp ? `<div class="toolbar">
          <div class="toolbar-left">
            ${taskSummaryFilter !== "total" ? `<button type="button" class="filter-chip"
              onclick="taskSummaryFilter='total';render()">${t(TASK_SUMMARY_FILTERS[taskSummaryFilter].label)} ${ic("x")}</button>` : ""}
            ${filterEmp ? `<span class="filter-chip" onclick="toggleFilter('${filterEmp.id}')">${t("filter_filtering", { name: escapeHtml(filterEmp.name) })} ${ic("x")}</span>` : ""}
          </div>
        </div>` : ""}

        ${
          showTaskForm
            ? `
          <div class="task-form">
            <div class="task-form-row">
            <div><label class="field-label">${t("form_task_name")}</label><input id="f-title" placeholder="VD: Hiệu chỉnh cảm biến trạm AL" style="width:100%" /></div>
            <div><label class="field-label">${t("form_pic")}</label>
              <select id="f-assignee" style="width:100%"><option value="">${t("form_choose")}</option>
                ${emps.map((e) => `<option value="${e.id}">${escapeHtml(e.name)}</option>`).join("")}
              </select>
              <input id="f-fixed-pic" aria-label="${t("form_pic")}" style="width:100%" disabled hidden>
            </div>
            <div><label class="field-label">${t("form_priority")}</label>
              <select id="f-priority" style="width:100%">
                <option value="high">${t("pri_high")}</option><option value="medium" selected>${t("pri_medium")}</option><option value="low">${t("pri_low")}</option>
              </select>
            </div>
          </div>
          <div class="task-form-row3">
            <div><label class="field-label">${isOfficeDept(dept) ? t("form_project_attach") : t("form_machine_attach")}</label>
              <select id="f-machine" style="width:100%" ${isOfficeDept(dept) ? "" : `onchange="updateMachineTaskTypeSelect(this.value)"`}>
                <option value="">${isOfficeDept(dept) ? t("form_no_project") : t("form_no_machine")}</option>${machineOptions}
              </select>
            </div>
            ${isOfficeDept(dept) ? "" : `<div>
              <label class="field-label" for="f-machine-task-type">${machineText("Loại công việc của máy", "Machine task type")}</label>
              <select id="f-machine-task-type" style="width:100%" onchange="updateTaskFormPic(this.value)" disabled>${machineTaskTypeOptions()}</select>
            </div>`}
            <div><label class="field-label">${t("form_notes")}</label><textarea id="f-notes" placeholder="${t("form_notes_placeholder")}"></textarea></div>
          </div>
          <div class="task-form-row2">
            <div><label class="field-label">${t("form_start_date")}</label>${dateField({ id: "f-start", name: "startDate", label: t("form_start_date") })}</div>
            <div><label class="field-label">${t("form_end_date")}</label>${dateField({ id: "f-end", name: "endDate", label: t("form_end_date") })}</div>
            <div><label class="field-label">${t("form_deadline")}</label>${dateField({ id: "f-deadline", name: "deadline", label: t("form_deadline") })}</div>
            <div></div>
          </div>
          <div class="form-actions" style="max-width:260px">
            <button class="btn-primary" onclick="addTask()">${t("btn_save")}</button>
            <button class="btn btn-ghost" onclick="showTaskForm=false;render()">${t("btn_cancel")}</button>
            <div id="f-error" class="form-error"></div>
          </div>
        `
            : ""
        }

        <div class="table-wrap task-list-scroll" id="task-list-scroll" tabindex="0" role="region" aria-label="${t("tab_tasks")}">
          <table class="tasks">
            <colgroup>${colWidths.map((w) => `<col style="width:${w}px">`).join("")}</colgroup>
            <thead>
              <tr>
                ${getColLabels().map(renderTaskHeader).join("")}
              </tr>
            </thead>
            <tbody style="--task-row-height:${taskRowHeight}px">
              ${visibleTasks.length === 0 ? `<tr><td colspan="${colWidths.length}" class="empty-table">${t("no_tasks_table")}</td></tr>` : ""}
              ${visibleTasks.map((task) => {
                const overdue = isOverdue(task);
                return `
                <tr class="task-list-row ${overdue ? "task-row-overdue" : ""}" data-task-id="${escapeAttr(task.id)}"
                  data-search-text="${escapeAttr(searchText(task))}" ${searchText(task).includes(query) ? "" : "hidden"}
                  onclick="openTaskFromRow(event,this.dataset.taskId,openTaskFromList)"
                  style="${rowHeights[task.id] ? "height:" + rowHeights[task.id] + "px" : ""}">
                  <td class="col-title"><button class="task-title-btn" onclick="openTaskFromList('${task.id}')">${escapeHtml(task.title)}</button></td>
                  ${renderTaskMachineCells(machinesById.get(task.machineId))}
                  <td class="task-row-pending" colspan="${colWidths.length - 4}">${escapeHtml(machineGroupPic(task.machineGroup))} ${escapeHtml(task.notes || "")}</td>
                </tr>`;
              }).join("")}
              ${visibleTasks.length ? `<tr class="task-search-empty" ${visibleTasks.some((task) => searchText(task).includes(query)) ? "hidden" : ""}>
                <td colspan="${colWidths.length}" class="empty-table" role="status">${machineText("Không có công việc nào khớp với mã hoặc Model này.", "No tasks match this code or model.")}</td></tr>` : ""}
            </tbody>
          </table>
        </div>
        ${canCreateTask || canExportTasks ? `<div class="toolbar-actions task-list-actions">
          ${canExportTasks ? `<button type="button" class="export-btn" onclick="exportExcel()">${ic("download")} ${t("export_excel")}</button>` : ""}
          ${canCreateTask ? `<button type="button" class="add-task-btn"
            onclick="showTaskForm=!showTaskForm;render();document.getElementById('f-title')?.focus()">${ic("plus")} ${t("btn_add_task")}</button>` : ""}
        </div>` : ""}
      </div>
    </div>
  `;
}

/* ---- Tab: Máy đang chạy ---- */
function machineTaskGroup(title, list) {
  return `
    <div class="machine-group">
      <div class="machine-group-head"><span>${title}</span><span class="mono">${list.length}</span></div>
      ${
        list.length
          ? list
              .slice(0, 6)
              .map(
                (t) =>
                  `<div class="machine-task-item" onclick="openTaskModal('${t.id}')">${escapeHtml(t.title)}</div>`,
              )
              .join("")
          : `<div class="machine-empty">${t("machine_empty_group")}</div>`
      }
    </div>
  `;
}
function renderMachineCard(m, dept) {
  const isOffice = isOfficeDept(dept);
  const mTasks = tasks.filter((t) => t.machineId === m.id);
  const doing = mTasks.filter((t) => t.status === "doing");
  const pending = mTasks.filter((t) => t.status === "pending");
  const done = mTasks.filter((t) => t.status === "done");
  const closed = mTasks.filter((t) => t.status === "closed");
  const todo = mTasks.filter((t) => t.status === "todo");
  const highPrio = mTasks.filter(
    (t) => t.priority === "high" && t.status !== "done" && t.status !== "closed",
  );
  return `
    <div class="machine-card ${m.completed ? "completed" : ""}">
      <div class="machine-head">
        <div>
          <div class="machine-name">${escapeHtml(m.name)}</div>
          <div class="machine-meta">${ic("calendar")} ${isOffice ? t("project_delivery_date", { date: fmtDate(m.deliveryDate) }) : t("machine_delivery_date", { date: fmtDate(m.deliveryDate) })}</div>
        </div>
        <span class="badge mono" style="color:var(--${m.completed ? "green" : "teal"});border-color:var(--${m.completed ? "green" : "teal"})">${m.completed ? t("machine_status_done") : t("machine_status_running")}</span>
      </div>
      ${m.spec ? `<div class="machine-spec">${escapeHtml(m.spec)}</div>` : ""}
      <div class="machine-groups">
        ${machineTaskGroup(t("status_doing"), doing)}
        ${machineTaskGroup(t("status_pending"), pending)}
        ${machineTaskGroup(t("status_todo"), todo)}
        ${machineTaskGroup(t("status_done"), done)}
        ${machineTaskGroup(t("status_closed"), closed)}
      </div>
      ${machineTaskGroup(t("pri_high"), highPrio)}
      <div class="machine-actions">
        ${hasPermission('task:create') ? `<button onclick="deptTab='tasks';showTaskForm=true;render();document.getElementById('f-machine') && (document.getElementById('f-machine').value='${m.id}')">${ic("plus")} ${isOffice ? t("project_add_task") : t("machine_add_task")}</button>` : ""}
        ${hasPermission('machine:toggle') ? `<button class="${m.completed ? "" : "btn-primary"}" onclick="toggleMachineCompleted('${m.id}')">${m.completed ? t("machine_reopen") : t("machine_mark_completed")}</button>` : ""}
      </div>
    </div>
  `;
}
function renderDeptMachinesTab(dept) {
  const isOffice = isOfficeDept(dept);
  if (!isOffice) return renderMachineWorkspace(dept);
  const all = deptMachines(dept.id);
  const active = all.filter((m) => !m.completed);
  const completed = all.filter((m) => m.completed);
  return `
    <div class="toolbar">
      <div class="toolbar-left"><span style="font-size:12.5px;color:var(--text-faint)">${isOffice ? t("project_status_summary", { active: active.length, completed: completed.length }) : t("machine_status_summary", { active: active.length, completed: completed.length })}</span></div>
      ${hasPermission('machine:add') ? `<div class="toolbar-actions"><button class="add-task-btn" onclick="showMachineForm=!showMachineForm;render()">${ic("plus")} ${isOffice ? t("btn_add_project") : t("btn_add_machine")}</button></div>` : ""}
    </div>
    ${
      showMachineForm
        ? `
      <div class="task-form">
        <div class="task-form-row">
          <div><label class="field-label">${isOffice ? t("f_project_name") : t("f_machine_name")}</label><input id="f-mname" placeholder="${isOffice ? t("f_project_name_ph") : t("f_machine_name_ph")}" style="width:100%" /></div>
          <div><label class="field-label">${isOffice ? t("f_project_delivery") : t("f_machine_delivery")}</label><input id="f-mdate" type="date" style="width:100%" /></div>
          <div></div>
        </div>
        <div><label class="field-label">${isOffice ? t("f_project_spec") : t("f_machine_spec")}</label><textarea id="f-mspec" placeholder="${isOffice ? t("f_project_spec_ph") : t("f_machine_spec_ph")}" style="width:100%"></textarea></div>
        <div class="form-actions" style="max-width:220px">
          <button class="btn-primary" onclick="addMachine()">${isOffice ? t("btn_save_project") : t("btn_save_machine")}</button>
          <button onclick="showMachineForm=false;render()">${t("btn_cancel")}</button>
        </div>
        <div id="f-machine-error" class="form-error"></div>
      </div>
    `
        : ""
    }

    ${active.length ? `<div class="machine-grid">${active.map((m) => renderMachineCard(m, dept)).join("")}</div>` : `<div class="empty-table">${isOffice ? t("empty_active_projects") : t("empty_active_machines")}</div>`}

    <div class="section-title" style="cursor:pointer" onclick="toggleShowCompletedMachines()">
      ${ic("check")} ${isOffice ? t("completed_projects_title", { count: completed.length }) : t("completed_machines_title", { count: completed.length })} ${showCompletedMachines ? "▲" : "▼"}
    </div>
    ${showCompletedMachines ? (completed.length ? `<div class="machine-grid">${completed.map((m) => renderMachineCard(m, dept)).join("")}</div>` : `<div class="empty-table">${isOffice ? t("empty_completed_projects") : t("empty_completed_machines")}</div>`) : ""}
  `;
}
