/* =====================================================================
   19-modal-task.js — Modal xem/sửa chi tiết 1 công việc
   
   ===================================================================== */

/* ===================== TASK DETAIL MODAL ===================== */
function renderTaskModal() {
  const currentTask = taskById(taskModalId);
  if (!currentTask) return "";
  const dept = departmentById(currentTask.departmentId);
  const emps = deptEmployees(currentTask.departmentId);
  const machs = deptMachines(currentTask.departmentId);

  const canEdit = canEditTask(currentTask);
  const canDelete = canDeleteTask(currentTask);
  const isManager = hasPermission('task:edit', currentTask.departmentId);
  const overdue = isOverdue(currentTask);
  const isPic = currentUser && currentTask.assigneeId === currentUser.id;
  const canEditNotes = canEditTaskNotes(currentTask);
  const canChangeStatus = canChangeTaskStatus(currentTask, currentTask.status);
  const availableStatusOpts = isManager ? STATUS_OPTS : STATUS_OPTS.filter((s) => s.key !== 'closed');
  const st = statusInfo(currentTask.status);
  const fixedPic = machineGroupPic(currentTask.machineGroup);

  return `
    <div class="modal-overlay" onclick="if(event.target===this) closeTaskModal()">
      <div class="modal">
        <div class="modal-head">
          <h3>${t("modal_task_detail")}</h3>
          <button class="modal-close" onclick="closeTaskModal()">${ic("x")}</button>
        </div>
        ${
          overdue && !isManager
            ? `<div style="background:var(--red-soft);border:1px solid var(--red);color:var(--red);border-radius:8px;padding:9px 12px;font-size:12.5px;margin-bottom:14px;display:flex;align-items:center;gap:8px;font-weight:500;">
                ${ic("alert")} ${t("task_overdue_banner")}
               </div>`
            : ""
        }
        <div class="modal-grid full modal-field">
          <div><label class="field-label">${t("form_task_name")}</label><input id="m-title" ${!isManager ? "disabled" : ""} value="${escapeAttr(currentTask.title)}" /></div>
        </div>
        <div class="modal-grid">
          <div class="modal-field"><label class="field-label">${t("form_pic")}</label>
            ${fixedPic ? `<input value="${escapeAttr(fixedPic)}" disabled>` : `<select id="m-assignee" ${!isManager ? "disabled" : ""}>
              ${currentTask.machineGroup === "mechanical" || !currentTask.assigneeId ? `<option value="">${t("unassigned")}</option>` : ""}
              ${emps.map((e) => `<option value="${e.id}" ${e.id === currentTask.assigneeId ? "selected" : ""}>${escapeHtml(e.name)}</option>`).join("")}
            </select>`}
          </div>
          <div class="modal-field"><label class="field-label">${isOfficeDept(dept) ? t("form_project_attach") : t("form_machine_attach")}</label>
            <select id="m-machine" ${!isManager ? "disabled" : ""}><option value="">${isOfficeDept(dept) ? t("form_no_project") : t("form_no_machine")}</option>${machs.map((m) => `<option value="${m.id}" ${m.id === currentTask.machineId ? "selected" : ""}>${escapeHtml(m.name)}</option>`).join("")}</select>
          </div>
          <div class="modal-field"><label class="field-label">${t("form_priority")}</label>
            <select id="m-priority" ${canChangeTaskPriority(currentTask) ? "" : "disabled"}>
              <option value="high" ${currentTask.priority === "high" ? "selected" : ""}>${t("pri_high")}</option>
              <option value="medium" ${currentTask.priority === "medium" ? "selected" : ""}>${t("pri_medium")}</option>
              <option value="low" ${currentTask.priority === "low" ? "selected" : ""}>${t("pri_low")}</option>
            </select>
          </div>
          <div class="modal-field"><label class="field-label">${t("modal_status")}</label>
            ${
              (isManager || (isPic && currentTask.status !== 'closed' && !overdue))
                ? `<select id="m-status">${availableStatusOpts.map((s) => `<option value="${s.key}" ${s.key === currentTask.status ? "selected" : ""}>${s.label}</option>`).join("")}</select>`
                : `<input value="${escapeAttr(st.label)}" disabled style="color:var(--${st.color});font-weight:600;border-color:var(--${st.color})" />`
            }
          </div>
          <div class="modal-field"><label class="field-label">${t("form_start_date")}</label>${dateField({ id: "m-start", name: "startDate", value: currentTask.startDate, label: t("form_start_date"), disabled: !isManager })}</div>
          <div class="modal-field"><label class="field-label">${t("form_end_date")}</label>${dateField({ id: "m-end", name: "endDate", value: currentTask.endDate, label: t("form_end_date"), disabled: !isManager })}</div>
          <div class="modal-field"><label class="field-label">${t("form_deadline")}</label>${dateField({ id: "m-deadline", name: "deadline", value: currentTask.deadline, label: t("form_deadline"), disabled: !isManager })}</div>
          ${currentTask.machineGroup === "mechanical" ? `<div class="modal-field"><label class="field-label" for="m-assembly">${machineText("Cụm", "Assembly")}</label><input id="m-assembly" value="${escapeAttr(currentTask.assembly || "")}" ${!isManager ? "disabled" : ""}></div>` : ""}
          <div class="modal-field"><label class="field-label">Bộ phận</label><input value="${escapeAttr(dept ? dept.name : "")}" disabled /></div>
        </div>
        <div class="modal-grid full modal-field">
          <div><label class="field-label" for="m-progress">${t("col_progress")}</label>
            <input id="m-progress" type="number" min="0" max="100" step="1" required
              value="${taskProgress(currentTask)}" ${canUpdateTaskProgress(currentTask) ? "" : "disabled"}>
          </div>
        </div>
        <div class="modal-grid full modal-field">
          <div><label class="field-label">${t("form_notes")}</label><textarea id="m-notes" rows="3" ${!canEditNotes ? "disabled" : ""}>${escapeHtml(currentTask.notes || "")}</textarea></div>
        </div>
        <div class="modal-actions">
          <div style="display:flex;align-items:center;gap:8px">
            ${canDelete ? `<button class="icon-btn danger" onclick="deleteTask('${currentTask.id}')" aria-label="Xoá công việc">${ic("trash")}</button>` : ""}
          </div>
          <div class="modal-actions-right">
            <button onclick="closeTaskModal()">${t("btn_cancel")}</button>
            ${(canChangeTaskPriority(currentTask) || isManager || canEditNotes || (isPic && currentTask.status !== 'closed' && !overdue)) ? `<button class="btn-primary" onclick="saveTaskModal('${currentTask.id}')">${t("btn_save")}</button>` : ""}
          </div>
        </div>
      </div>
    </div>
  `;
}
