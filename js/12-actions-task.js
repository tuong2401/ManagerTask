/* =====================================================================
   12-actions-task.js — Thao tác CRUD công việc (task) + modal chi tiết
   
   ===================================================================== */

/* ===================== TASK ACTIONS ===================== */
function appendTask(details) {
  const task = { id: uid("t"), priority: "medium", status: "todo", progress: 0, ...details };
  tasks.push(task);
  return task;
}

async function addTask() {
  if (!hasPermission('task:create')) {
    alert(t("err_perm_add_task"));
    return;
  }
  const title = document.getElementById("f-title").value.trim();
  const priority = document.getElementById("f-priority").value;
  const machineId = document.getElementById("f-machine").value;
  const category = machineId
    ? machineTaskClassification(document.getElementById("f-machine-task-type")?.value || "other", machineById(machineId))
    : { machineGroup: "", mechanicalSection: "" };
  const fixedPic = machineGroupPic(category?.machineGroup);
  const assignee = fixedPic ? "" : document.getElementById("f-assignee").value;
  const startDate = document.getElementById("f-start").value;
  const endDate = document.getElementById("f-end").value;
  const deadline = document.getElementById("f-deadline").value;
  const notes = document.getElementById("f-notes").value.trim();
  const errEl = document.getElementById("f-error");
  if (!dateFieldsValid(document.querySelector(".task-form"))) return;
  if (!category || (machineId && !isDeptMachine(machineById(machineId)))) return;
  if (!title || (!assignee && !fixedPic && !category.mechanicalSection)) { if (errEl) errEl.textContent = "Vui lòng nhập tên công việc và chọn người phụ trách."; return; }
  appendTask({ title, assigneeId: assignee, departmentId: activeDeptId, machineId, ...category, priority, startDate, endDate, deadline, notes });
  showTaskForm = false;
  render();
  await saveData();
}
// Công việc có sẵn là nguồn dữ liệu của file báo cáo nên không được xóa. Công việc mẫu cũ (MACHINE_OLD_DEFAULT_TASKS)
// và bản trùng của cùng một công việc có sẵn thì xóa được.
function isLockedDefaultTask(task) {
  const item = machineDefaultTask(task);
  if (!item || MACHINE_OLD_DEFAULT_TASKS.includes(item) || isOldNamedDuplicate(task, tasks)) return false;
  return task.id === machineDefaultTaskId(task.machineId, item, isMechanicalDept(task.departmentId)) ||
    !tasks.some((other) => other !== task && other.machineId === task.machineId &&
      other.departmentId === task.departmentId && machineDefaultTask(other) === item && !isOldNamedDuplicate(other, tasks));
}

function showTaskLockedDialog(task, row) {
  const dialog = document.createElement("dialog");
  dialog.className = "leave-preview folder-setup-dialog task-locked-dialog";
  dialog.setAttribute("aria-labelledby", "task-locked-title");
  dialog.innerHTML = `<header><strong id="task-locked-title">${ic("lock")} ${machineText("Không xóa được công việc có sẵn", "This default task cannot be deleted")}</strong></header>
    <div class="folder-setup-body">
      <p>${machineText("Công việc này là dữ liệu của file báo cáo:", "The report file uses this task:")}</p>
      <dl>
        <div><dt>${t("col_task")}</dt><dd>${escapeHtml(task.title)}</dd></div>
        <div><dt>${machineText("Mục trong báo cáo", "Report item")}</dt><dd lang="ja">${REPORT_ROWS[row]}</dd></div>
        <div><dt>${machineText("Vị trí", "Position")}</dt><dd>${machineText(`Dòng ${row} của sheet báo cáo`, `Row ${row} of the report sheet`)}</dd></div>
      </dl>
    </div>
    <footer><button type="button" class="btn-primary" autofocus>${machineText("Đã hiểu", "Got it")}</button></footer>`;
  dialog.querySelector("footer button").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

async function deleteTask(id) {
  const target = tasks.find((t) => t.id === id);
  if (!canDeleteTask(target)) {
    alert(t("err_perm_del_task"));
    return;
  }
  const row = target.machineId ? reportRowOf(target) : 0;
  if (row && isLockedDefaultTask(target)) return showTaskLockedDialog(target, row);
  let message = machineText(`Xóa công việc “${target.title}”?`, `Delete the task “${target.title}”?`);
  // Công việc mẫu cũ vẫn đang vào report: nói rõ dòng đó còn lấy dữ liệu từ đâu sau khi xóa.
  if (row && machineDefaultTask(target)) {
    const others = tasks.filter((task) => task !== target && task.machineId === target.machineId && reportRowOf(task) === row)
      .map((task) => `“${task.title}” (${departmentById(task.departmentId)?.name || ""})`).join(", ");
    message += "\n\n" + (others
      ? machineText(`Công việc này đang vào mục ${REPORT_ROWS[row]} của file báo cáo. Sau khi xóa, mục đó chỉ còn lấy theo ${others}.`,
        `This task feeds the report item ${REPORT_ROWS[row]}. After deletion, that item only uses ${others}.`)
      : machineText(`Công việc này đang vào mục ${REPORT_ROWS[row]} của file báo cáo. Sau khi xóa, mục đó sẽ trống.`,
        `This task feeds the report item ${REPORT_ROWS[row]}. After deletion, that item will be blank.`));
  }
  if (!confirm(message)) return;
  tasks = tasks.filter((t) => t.id !== id);
  if (taskModalId === id) taskModalId = null;
  render();
  await saveData();
}
async function setStatus(id, newStatus) {
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  if (!canChangeTaskStatus(t, newStatus)) {
    if (isOverdue(t) && !hasPermission('task:edit')) {
      alert(t("err_task_overdue_locked"));
    } else if (newStatus === 'closed' || t.status === 'closed') {
      alert(t("err_perm_status_close"));
    } else {
      alert(t("err_perm_only_pic_status"));
    }
    render();
    return;
  }
  applyTaskStatus(t, newStatus);
  render();
  await saveData();
}
async function closeTask(id) {
  if (!hasPermission('task:status_close')) {
    alert(t("err_perm_status_close"));
    return;
  }
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  t.status = "closed";
  render();
  await saveData();
}
async function reopenTask(id) {
  if (!hasPermission('task:status_close')) {
    alert(t("err_perm_status_close"));
    return;
  }
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  applyTaskStatus(t, "todo");
  render();
  await saveData();
}
async function updateField(id, field, value) {
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  if (field === 'priority') {
    if (!canChangeTaskPriority(t) || !Object.hasOwn(PRIORITY, value)) return;
  } else if (field === 'status') {
    if (!canChangeTaskStatus(t, value)) {
      if (isOverdue(t) && !hasPermission('task:edit')) alert(t("err_task_overdue_locked"));
      else if (value === 'closed' || t.status === 'closed') alert(t("err_perm_status_close"));
      else alert(t("err_perm_only_pic_status"));
      render();
      return;
    }
  } else if (field === 'notes') {
    if (!canEditTaskNotes(t)) {
      alert(t("err_perm_edit_task"));
      render();
      return;
    }
  } else {
    if (!canEditTask(t)) {
      if (isOverdue(t) && !hasPermission('task:edit')) alert(t("err_task_overdue_locked"));
      else alert(t("err_perm_edit_task"));
      render();
      return;
    }
  }
  if (field === "assigneeId" && value && employeeById(value)?.departmentId !== t.departmentId) return;
  if (field === "status") applyTaskStatus(t, value);
  else t[field] = field === "assembly" ? value.trim() : value;
  // Ghi chú và ngày được lưu khi rời ô: vẽ lại sau để không mất ô vừa bấm sang.
  if (["notes", "startDate", "endDate", "deadline"].includes(field)) renderWhenIdle();
  else render();
  await saveData();
}
function toggleFilter(id) { filterId = filterId === id ? null : id; render(); }

function parseTaskProgress(value) {
  if (String(value).trim() === "") return null;
  const progress = Number(value);
  return Number.isInteger(progress) && progress >= 0 && progress <= 100 ? progress : null;
}

function applyTaskStatus(task, status) {
  task.status = status;
  if (status === "todo" || (!isTaskFinished(task) && task.progress === 100)) task.progress = 0;
}

function applyTaskProgress(task, progress) {
  task.progress = progress;
  task.status = progress === 100 ? "done" : progress === 0 ? "todo" : "doing";
}

async function updateTaskProgress(id, value) {
  const task = taskById(id);
  if (!canUpdateTaskProgress(task)) return;
  const progress = parseTaskProgress(value);
  if (progress === null) {
    alert(t("err_task_progress"));
    render();
    return;
  }
  if (isTaskFinished(task) && progress === 100) return; // công việc đã đóng giữ nguyên trạng thái Đóng
  applyTaskProgress(task, progress);
  renderWhenIdle();
  await saveData();
}

function openTaskFromRow(event, id, open = openTaskModal) {
  if (event.defaultPrevented || event.target.closest("input, select, textarea, button, a, .actions-cell")) return;
  open(id);
}

function openTaskModal(id) { taskModalId = id; render(); }
function closeTaskModal() { taskModalId = null; render(); }
async function saveTaskModal(id) {
  const t = tasks.find((x) => x.id === id);
  if (!t || !dateFieldsValid(document.querySelector(".modal"))) return;
  const progressEl = document.getElementById("m-progress");
  const progress = progressEl && !progressEl.disabled && canUpdateTaskProgress(t)
    ? parseTaskProgress(progressEl.value) : undefined;
  if (progress === null) {
    progressEl.reportValidity();
    return;
  }
  const progressChanged = progress !== undefined && progress !== taskProgress(t);
  let statusChanged = false;
  const statusEl = document.getElementById("m-status");
  if (statusEl) {
    const newStatus = statusEl.value;
    if (newStatus && newStatus !== t.status) {
      if (canChangeTaskStatus(t, newStatus)) {
        applyTaskStatus(t, newStatus);
        statusChanged = true;
      }
    }
  }
  if (canEditTask(t)) {
    if (hasPermission('task:edit')) {
      t.title = document.getElementById("m-title").value.trim() || t.title;
      const assigneeEl = document.getElementById("m-assignee");
      if (assigneeEl) t.assigneeId = assigneeEl.value;
      const machineId = document.getElementById("m-machine").value;
      const assemblyEl = document.getElementById("m-assembly");
      if (assemblyEl) t.assembly = assemblyEl.value.trim();
      if (machineId !== t.machineId) {
        const machine = machineById(machineId);
        // Máy đang báo giá không có nhóm "Công việc khác", nên đưa công việc vào nhóm báo giá.
        t.machineGroup = machine && !isOfficeDept(departmentById(t.departmentId)) && !isMechanicalDept(t.departmentId) &&
          isQuoteMachine(machine) ? "quotation" : "";
        t.mechanicalSection = "";
      }
      t.machineId = machineId;
      t.startDate = document.getElementById("m-start").value;
      t.endDate = document.getElementById("m-end").value;
      t.deadline = document.getElementById("m-deadline").value;
    }
  }
  if (canEditTaskNotes(t)) {
    const notesEl = document.getElementById("m-notes");
    if (notesEl) t.notes = notesEl.value;
  }
  // Vừa chọn Hoàn thành hoặc Đóng thì theo trạng thái đã chọn, còn lại trạng thái theo tiến độ vừa nhập.
  if (progressChanged && !(statusChanged && isTaskFinished(t))) applyTaskProgress(t, progress);
  const priority = document.getElementById("m-priority")?.value;
  if (canChangeTaskPriority(t) && Object.hasOwn(PRIORITY, priority)) t.priority = priority;
  taskModalId = null;
  render();
  await saveData();
}
