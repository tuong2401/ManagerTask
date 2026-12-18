const MACHINE_GROUPS = {
  mechanical: ["Bản vẽ cơ khí", "Mechanical drawings"],
  electrical: ["Bản vẽ điện", "Electrical drawings"],
  mechanicalLR: ["LR Cơ Khí", "Mechanical LR"],
  electricalLR: ["LR Điện", "Electrical LR"],
  purchasing: ["Hàng mua (BOM)", "Purchasing (BOM)"],
  testing: ["Test máy", "Machine testing"],
  shipping: ["Hồ sơ xuất máy", "Machine delivery documents"],
  spec: ["Spec & tài liệu", "Specs & documents"],
  meetings: ["Họp & trao đổi", "Meetings & discussion"],
  other: ["Công việc khác", "Other work"],
};
const MACHINE_DETAIL_TABS = {
  overview: ["Tổng quan", "Overview"],
  ...MACHINE_GROUPS,
  journal: ["Nhật ký", "Journal"],
};
const MACHINE_TASK_GROUPS = Object.keys(MACHINE_GROUPS).filter((key) => key !== "spec");
const MACHINE_PROGRESS_GROUPS = MACHINE_TASK_GROUPS.filter((key) => key !== "meetings");
const MECHANICAL_DRAWING_SECTIONS = {
  layout: { label: ["Bản vẽ Layout", "Layout drawings"], task: "Vẽ Layout" },
  detail: { label: ["Bản vẽ chi tiết", "Detail drawings"], task: "Vẽ bản vẽ chi tiết" },
  drawing2d: { label: ["Bản vẽ 2D", "2D drawings"], task: "Chiếu bản vẽ 2D" },
};
const DRAWING_FOLDER_TYPES = {
  mechanical: [
    { key: "mechanical2d", label: ["Bản vẽ 2D", "2D drawings"] },
    { key: "mechanical3d", label: ["Bản vẽ 3D", "3D drawings"] },
    { key: "mechanical", label: ["Thư mục cơ khí chung", "Shared mechanical folder"], legacy: true },
  ],
  electrical: [{ key: "electrical", label: MACHINE_GROUPS.electrical }],
};

let selectedMachineId = null;
let machineSearchQuery = "";
let selectedMachineGroup = "";
let selectedMechanicalSection = "";
let editingMachine = false;
let editingMachineSpecId = null;
let machineTaskDraft = null;

function machineText(vi, en) {
  return currentLang === "en" ? en : vi;
}

function machineGroupLabel(key) {
  const labels = Object.hasOwn(MACHINE_DETAIL_TABS, key) ? MACHINE_DETAIL_TABS[key] : null;
  return labels ? machineText(...labels) : machineText("Chưa phân nhóm", "Uncategorized");
}

function machineTaskTypeOptions() {
  return ["other", ...MACHINE_TASK_GROUPS.filter((group) => group !== "other")].map((group) => group === "mechanical"
    ? `<optgroup label="${machineGroupLabel(group)}">${Object.entries(MECHANICAL_DRAWING_SECTIONS).map(([section, item]) =>
      `<option value="mechanical:${section}">${machineText(...item.label)}</option>`).join("")}</optgroup>`
    : `<option value="${group}">${machineGroupLabel(group)}</option>`).join("");
}

function machineTaskClassification(value) {
  const [group, section = ""] = value.split(":");
  if (!MACHINE_TASK_GROUPS.includes(group)) return null;
  if (group === "mechanical" ? !Object.hasOwn(MECHANICAL_DRAWING_SECTIONS, section) : section !== "") return null;
  return { machineGroup: group, mechanicalSection: section };
}

function addMachineDrawingDefaults(machine) {
  if (!hasPermission("task:create", machine.departmentId)) return false;
  const defaultsByGroup = [
    {
      group: "mechanical", flag: "mechanicalDefaultsCreated",
      entries: Object.entries(MECHANICAL_DRAWING_SECTIONS).map(([key, item]) => [key, item.task]),
    },
    {
      group: "electrical", flag: "electricalDefaultsCreated",
      entries: [["drawings", "Bản vẽ điện"], ["io-layout", "Bản vẽ lắp I/O"]],
    },
  ];
  let changed = false;
  for (const { group, flag, entries } of defaultsByGroup) {
    if (machine[flag]) continue;
    for (const [key, title] of entries) {
      const id = `${machine.id}-${group}-${key}`;
      if (taskById(id)) continue;
      if (group === "electrical" && tasks.some((task) => task.machineId === machine.id &&
          task.machineGroup === group && normalizeMachineSearch(task.title || "") === normalizeMachineSearch(title))) continue;
      appendTask({
        id, title, departmentId: machine.departmentId, machineId: machine.id, machineGroup: group,
        mechanicalSection: group === "mechanical" ? key : "", assembly: "", assigneeId: "",
        startDate: "", endDate: "", deadline: "", notes: "",
      });
    }
    machine[flag] = true;
    changed = true;
  }
  return changed;
}

async function selectWorkspaceMachine(id) {
  const machine = id ? machineById(id) : null;
  if (id && machine?.departmentId !== activeDeptId) return;
  const addedDefaults = machine && addMachineDrawingDefaults(machine);
  selectedMachineId = id;
  selectedMachineGroup = id ? "overview" : "";
  selectedMechanicalSection = "";
  editingMachine = false;
  editingMachineSpecId = null;
  machineTaskDraft = null;
  render();
  if (addedDefaults) await saveData();
}

function createMachineGroupTask(id, group, section = "") {
  const machine = machineById(id);
  if (!machine || machine.departmentId !== activeDeptId ||
      !MACHINE_TASK_GROUPS.includes(group) || !hasPermission("task:create", machine.departmentId)) return;
  if (group === "mechanical" && !Object.hasOwn(MECHANICAL_DRAWING_SECTIONS, section)) return;
  if (group === "mechanical") selectedMechanicalSection = section;
  machineTaskDraft = { machineId: id, group, section };
  render();
  document.getElementById("machine-task-title")?.focus();
}

function setMachineDetailTab(group) {
  if (!Object.hasOwn(MACHINE_DETAIL_TABS, group)) return;
  selectedMachineGroup = group;
  editingMachineSpecId = null;
  machineTaskDraft = null;
  render();
}

async function saveMachineGroupTask(event) {
  event.preventDefault();
  const draft = machineTaskDraft;
  const machine = draft && machineById(draft.machineId);
  if (!machine || machine.id !== selectedMachineId || machine.departmentId !== activeDeptId ||
      draft.group !== selectedMachineGroup || !hasPermission("task:create", machine.departmentId)) return;
  const form = event.currentTarget;
  const fields = new FormData(form);
  const title = fields.get("title").trim();
  const assigneeId = fields.get("assigneeId");
  if (!title || (assigneeId && employeeById(assigneeId)?.departmentId !== machine.departmentId)) {
    form.querySelector(".form-error").textContent =
      machineText("Nhập tên công việc và kiểm tra người phụ trách.", "Enter a task name and check the assignee.");
    return;
  }
  const task = appendTask({
    title, assigneeId, departmentId: machine.departmentId, machineId: machine.id,
    machineGroup: draft.group, mechanicalSection: draft.section, assembly: fields.get("assembly")?.trim() || "",
    startDate: fields.get("startDate"), endDate: fields.get("endDate"), deadline: fields.get("deadline"),
    notes: fields.get("notes").trim(),
  });
  machineTaskDraft = null;
  render();
  document.getElementById(`machine-task-${task.id}`)?.scrollIntoView({ block: "nearest" });
  await saveData();
}

function machineWindowsPath(value) {
  const path = value.replaceAll("/", "\\");
  return /^[a-z]:\\[^<>:"|?*\u0000-\u001f]*$/i.test(path) ? path : "";
}

function machineFolderUrl(value) {
  const input = value.trim();
  if (!input) return "";
  const path = machineWindowsPath(input);
  if (path) return path;
  try {
    const url = new URL(input);
    if (url.protocol === "file:" && !url.hostname) {
      return machineWindowsPath(decodeURIComponent(url.pathname).slice(1));
    }
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function machineExplorerHref(path) {
  const encoded = Array.from(new TextEncoder().encode(path), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return "managertask-folder://open/" + encoded;
}

async function saveWorkspaceMachine(event) {
  event.preventDefault();
  const dept = departmentById(activeDeptId);
  const machine = selectedMachineId ? machineById(selectedMachineId) : null;
  if (!dept || (selectedMachineId && machine?.departmentId !== dept.id) ||
      !hasPermission(machine ? "machine:toggle" : "machine:add", dept.id)) return;
  const fields = new FormData(event.currentTarget);
  const name = fields.get("name").trim();
  const quantity = Number(fields.get("quantity"));
  if (!name) {
    event.currentTarget.querySelector(".form-error").textContent = machineText("Vui lòng nhập tên máy.", "Enter a machine name.");
    return;
  }
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    event.currentTarget.querySelector(".form-error").textContent = machineText("Số lượng máy phải là số nguyên dương.", "Machine quantity must be a positive whole number.");
    return;
  }
  const details = {
    name,
    quantity,
    options: [...new Set(fields.getAll("machineOption").map((value) => value.trim()).filter(Boolean))],
    po: fields.get("po").trim(),
    customer: fields.get("customer").trim(),
    orderReceivedDate: fields.get("orderReceivedDate"),
    deliveryDate: fields.get("deliveryDate"),
  };
  if (machine) {
    Object.assign(machine, details);
    delete machine.hasConveyor;
  }
  else {
    const newMachine = { id: uid("m"), departmentId: dept.id, completed: false, ...details };
    machines.push(newMachine);
    addMachineDrawingDefaults(newMachine);
  }
  editingMachine = false;
  render();
  await saveData();
}

async function saveMachineDrawingFolder(event) {
  event.preventDefault();
  const machine = machineById(selectedMachineId);
  const form = event.currentTarget;
  const key = form.dataset.folderKey;
  if (!machine || machine.departmentId !== activeDeptId ||
      !DRAWING_FOLDER_TYPES[selectedMachineGroup]?.some((type) => type.key === key) ||
      !hasPermission("machine:toggle", machine.departmentId)) return;
  const value = new FormData(form).get("folder").trim();
  const folder = machineFolderUrl(value);
  if (value && !folder) {
    form.querySelector(".form-error").textContent =
      machineText("Nhập đường dẫn Windows hoặc URL hợp lệ.", "Enter a valid Windows path or URL.");
    return;
  }
  machine.folderLinks = { ...machine.folderLinks, [key]: folder };
  render();
  await saveData();
}

function machineProgress(items) {
  const done = items.filter(isTaskFinished).length;
  const late = items.filter(isOverdue).length;
  const doing = items.filter((task) => task.status === "doing").length;
  const totalProgress = items.reduce((sum, task) => sum + taskProgress(task), 0);
  return { total: items.length, done, late, doing, percent: items.length ? Math.floor(totalProgress / items.length) : 0 };
}

function renderMachineProgress(progress) {
  return `
    <div class="machine-progress">
      <progress value="${progress.percent}" max="100" aria-label="${machineText("Tiến độ công việc", "Task progress")}"></progress>
      <strong>${progress.percent}%</strong>
    </div>
    <div class="machine-meta">${progress.done}/${progress.total} ${machineText("hoàn thành", "complete")} ·
      ${progress.doing} ${machineText("đang làm", "in progress")} ·
      <span class="${progress.late ? "machine-late" : ""}">${progress.late} ${machineText("quá hạn", "overdue")}</span>
    </div>`;
}

function machineDeliveryProgress(machine, items, now = new Date()) {
  items = items.filter((task) => !MACHINE_GROUPS[task.machineGroup] || MACHINE_PROGRESS_GROUPS.includes(task.machineGroup));
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const delivery = machine.deliveryDate ? new Date(machine.deliveryDate + "T00:00:00") : null;
  const pastDelivery = Boolean(delivery && delivery < today);
  const open = items.filter((task) => !isTaskFinished(task));
  const late = open.filter((task) => {
    const due = taskDueDate(task);
    const plannedDate = due ? new Date(due + "T00:00:00") : null;
    return pastDelivery || Boolean(plannedDate && (plannedDate < today || (delivery && plannedDate > delivery)));
  }).length;
  const total = items.length;
  const done = total - open.length;
  const finished = total ? done === total : Boolean(machine.completed);
  const status = finished ? "done" : late || pastDelivery ? "late" : total ? "doing" : "empty";
  return {
    total, done, remaining: open.length, late, status, pastDelivery,
    doing: open.filter((task) => task.status === "doing").length,
    percent: total ? Math.floor(done / total * 100) : 0,
  };
}

function machineOptions(machine) {
  if (Array.isArray(machine?.options)) return machine.options;
  return machine?.hasConveyor ? ["Băng tải"] : [];
}

function renderMachineIdentity(machine, progress, showDelivery = true) {
  return `
    <div class="machine-head">
      <strong class="machine-name">${escapeHtml(machine.name)}</strong>
      ${renderMachineScheduleBadge(progress.status)}
    </div>
    <div class="machine-meta">
      ${machineText("Mã đơn hàng", "Order number")}: ${escapeHtml(machine.po || "—")} ·
      ${machineText("Khách hàng", "Customer")}: ${escapeHtml(machine.customer || "—")}
    </div>
    <div class="machine-meta">
      ${machineText("Ngày nhận đơn hàng", "Order received date")}: ${fmtDate(machine.orderReceivedDate)}
      ${showDelivery ? " · " + t("machine_delivery_date", { date: fmtDate(machine.deliveryDate) }) : ""}
    </div>
    <div class="machine-meta">
      ${machineText("Số lượng máy", "Machine quantity")}: ${escapeHtml(String(machine.quantity ?? 1))}
    </div>
    <div class="machine-meta">
      Option: ${escapeHtml(machineOptions(machine).join(", ") || "—")}
    </div>`;
}

const MACHINE_SCHEDULE_STATUSES = {
  doing: { label: ["Đang thực hiện", "In progress"], color: "blue" },
  done: { label: ["Hoàn thành", "Complete"], color: "green" },
  late: { label: ["Trễ tiến độ", "Behind schedule"], color: "red" },
  empty: { label: ["Chưa có công việc", "No tasks yet"], color: "task-closed-gray" },
};

function renderMachineScheduleBadge(key) {
  const status = MACHINE_SCHEDULE_STATUSES[key];
  return `<span class="badge mono machine-schedule-badge" style="color:var(--${status.color});border-color:currentColor">${machineText(...status.label)}</span>`;
}

function renderMachineOptionRow(value = "") {
  return `<div class="machine-option-row">
    <input name="machineOption" list="machine-option-suggestions" aria-label="Option"
      placeholder="${machineText("Ví dụ: Băng tải", "Example: Conveyor")}" value="${escapeAttr(value)}">
    <button type="button" class="machine-late" aria-label="${machineText("Xóa option", "Remove option")}"
      onclick="this.parentElement.remove()">${ic("trash")}</button>
  </div>`;
}

function addMachineOptionRow(button) {
  button.insertAdjacentHTML("beforebegin", renderMachineOptionRow());
  button.previousElementSibling.querySelector("input").focus();
}

function renderWorkspaceMachineForm(machine) {
  const options = machineOptions(machine);
  const suggestions = new Set(["Băng tải", ...deptMachines(activeDeptId).flatMap(machineOptions)]);
  return `
    <form class="task-form machine-work-form" onsubmit="saveWorkspaceMachine(event)">
      <div class="machine-fields">
        <label>${machineText("Tên máy", "Machine name")}<input name="name" required value="${escapeAttr(machine?.name || "")}"></label>
        <label>${machineText("Mã đơn hàng", "Order number")}<input name="po" value="${escapeAttr(machine?.po || "")}"></label>
        <label>${machineText("Số lượng máy", "Machine quantity")}<input name="quantity" type="number" min="1" step="1" required value="${escapeAttr(String(machine?.quantity ?? 1))}"></label>
        <label>${machineText("Khách hàng", "Customer")}<input name="customer" value="${escapeAttr(machine?.customer || "")}"></label>
        <label>${machineText("Ngày nhận đơn hàng", "Order received date")}<input name="orderReceivedDate" type="date" value="${escapeAttr(machine?.orderReceivedDate || "")}"></label>
        <label>${machineText("Ngày giao hàng", "Delivery date")}<input name="deliveryDate" type="date" value="${escapeAttr(machine?.deliveryDate || "")}"></label>
        <div class="machine-options">
          <span>Option</span>
          <datalist id="machine-option-suggestions">
            ${Array.from(suggestions, (value) => `<option value="${escapeAttr(value)}"></option>`).join("")}
          </datalist>
          ${(options.length ? options : [""]).map(renderMachineOptionRow).join("")}
          <button type="button" onclick="addMachineOptionRow(this)">${ic("plus")} ${machineText("Thêm option", "Add option")}</button>
        </div>
      </div>
      <div class="form-error" role="alert"></div>
      <div class="machine-actions">
        <button type="submit" class="btn-primary">${t("btn_save")}</button>
        <button type="button" onclick="editingMachine=false;render()">${t("btn_cancel")}</button>
      </div>
    </form>`;
}

function machineTaskStatus(task, group) {
  if (group === "purchasing") {
    if (["done", "closed"].includes(task.status)) return machineText("Đã nhận hàng", "Received");
    if (task.status === "doing") return machineText("Đã đặt hàng", "Ordered");
    return machineText("Còn thiếu / Chưa đặt", "Missing / Not ordered");
  }
  if (["mechanical", "electrical"].includes(group) && ["done", "closed"].includes(task.status)) {
    return machineText("Đã xuất bản vẽ", "Drawing issued");
  }
  return statusInfo(task.status).label;
}

function getMachineSpecs(machine) {
  if (Array.isArray(machine.specs)) return machine.specs;
  const folder = machine.folderLinks?.spec || "";
  if (!machine.specTitle && !machine.spec && !folder) return [];
  return [{
    id: "legacy-spec",
    title: machine.specTitle || machineGroupLabel("spec"),
    description: machine.spec || "",
    folder,
  }];
}

async function saveMachineSpec(event) {
  event.preventDefault();
  const machine = machineById(selectedMachineId);
  if (!machine || machine.departmentId !== activeDeptId || selectedMachineGroup !== "spec" ||
      editingMachineSpecId === null || !hasPermission("machine:toggle", machine.departmentId)) return;

  const form = event.currentTarget;
  const fields = new FormData(form);
  const title = fields.get("title").trim();
  const path = fields.get("folder").trim();
  const folder = machineFolderUrl(path);
  const error = form.querySelector(".form-error");
  if (!title) {
    error.textContent = machineText("Vui lòng nhập tiêu đề spec.", "Enter a spec title.");
    return;
  }
  if (path && !folder) {
    error.textContent = machineText("Nhập đường dẫn Windows hoặc URL hợp lệ.", "Enter a valid Windows path or URL.");
    return;
  }

  const specs = [...getMachineSpecs(machine)];
  const description = fields.get("description").trim();
  if (editingMachineSpecId) {
    const index = specs.findIndex((spec) => spec.id === editingMachineSpecId);
    if (index === -1) {
      error.textContent = machineText("Không tìm thấy spec cần sửa.", "The spec to edit could not be found.");
      return;
    }
    specs[index] = { ...specs[index], title, description, folder };
  } else {
    specs.push({ id: uid("spec"), title, description, folder });
  }
  machine.specs = specs;
  editingMachineSpecId = null;
  render();
  await saveData();
}

async function deleteMachineSpec(specId) {
  const machine = machineById(selectedMachineId);
  if (!machine || machine.departmentId !== activeDeptId || selectedMachineGroup !== "spec" ||
      !hasPermission("machine:toggle", machine.departmentId)) return;
  const specs = getMachineSpecs(machine);
  const spec = specs.find((item) => item.id === specId);
  if (!spec || !confirm(machineText(`Xóa spec “${spec.title}” khỏi danh sách?`, `Remove “${spec.title}” from the spec list?`))) return;

  machine.specs = specs.filter((item) => item.id !== specId);
  if (editingMachineSpecId === specId) editingMachineSpecId = null;
  render();
  await saveData();
}

function renderMachineSpecForm(spec) {
  return `<form class="task-form machine-work-form" onsubmit="saveMachineSpec(event)">
    <div class="machine-fields">
      <label>${machineText("Tiêu đề spec", "Spec title")}<input name="title" required value="${escapeAttr(spec?.title || "")}"></label>
      <label>${machineText("Đường dẫn thư mục", "Folder path")}<input name="folder" placeholder="Z:&#92;Spec" value="${escapeAttr(spec?.folder || "")}"></label>
    </div>
    <label>${machineText("Mô tả spec", "Spec description")}<textarea name="description" rows="4">${escapeHtml(spec?.description || "")}</textarea></label>
    <div class="form-error" role="alert"></div>
    <div class="machine-actions">
      <button class="btn-primary" type="submit">${t("btn_save")}</button>
      <button type="button" onclick="editingMachineSpecId=null;render()">${t("btn_cancel")}</button>
    </div>
  </form>`;
}

function renderMachineSpecItem(spec, canEdit) {
  const title = escapeHtml(spec.title);
  const url = machineFolderUrl(spec.folder || "");
  const heading = !url ? title : /^[a-z]:\\/i.test(url)
    ? `<a href="${machineExplorerHref(url)}">${title}</a>`
    : `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${title}</a>`;
  return `<article class="machine-card">
    <div class="machine-head">
      <h3>${heading}</h3>
      ${canEdit ? `<div class="machine-actions">
        <button type="button" data-spec="${escapeAttr(spec.id)}" onclick="editingMachineSpecId=this.dataset.spec;render()">${machineText("Sửa", "Edit")}</button>
        <button type="button" class="machine-late" data-spec="${escapeAttr(spec.id)}" onclick="deleteMachineSpec(this.dataset.spec)">${machineText("Xóa", "Delete")}</button>
      </div>` : ""}
    </div>
    ${spec.description ? `<p class="machine-spec">${escapeHtml(spec.description)}</p>` : ""}
  </article>`;
}

function renderMachineSpec(machine) {
  const specs = getMachineSpecs(machine);
  const canEdit = hasPermission("machine:toggle", machine.departmentId);
  const draft = specs.find((spec) => spec.id === editingMachineSpecId);
  return `<section class="machine-spec-list" aria-label="${machineGroupLabel("spec")}">
    ${canEdit ? `<div class="toolbar">
      <button class="btn-primary" type="button" onclick="editingMachineSpecId='';render()">${ic("plus")} ${machineText("Thêm spec", "Add spec")}</button>
    </div>` : ""}
    ${canEdit && (editingMachineSpecId === "" || draft) ? renderMachineSpecForm(draft) : ""}
    ${specs.length ? specs.map((spec) => renderMachineSpecItem(spec, canEdit)).join("") :
      `<div class="empty-table">${machineText("Chưa có spec.", "No specifications yet.")}</div>`}
  </section>`;
}

function renderMachineTaskDates(items) {
  const start = items.map((task) => task.startDate).filter(Boolean).sort()[0];
  const deadline = items.map((task) => task.deadline).filter(Boolean).sort().at(-1);
  return `<span class="machine-meta">
    ${t("excel_col_start")}: ${fmtDate(start)} · ${t("col_deadline")}: ${fmtDate(deadline)}
  </span>`;
}

function renderMachineTaskRows(items, group) {
  if (!items.length) return `<div class="empty-table">${t("no_tasks_table")}</div>`;
  const showProgress = MACHINE_PROGRESS_GROUPS.includes(group);
  const columns = ["col_task", "col_pic", "excel_col_start", "col_deadline", "col_status"];
  if (showProgress) columns.push("col_progress");
  const members = deptEmployees(activeDeptId);
  return `<div class="table-wrap"><table class="machine-task-rows">
    <thead><tr>${columns.map((key) => `<th scope="col">${t(key)}</th>`).join("")}</tr></thead>
    <tbody>${items.map((task) => {
    const overdue = isOverdue(task);
    const disabled = hasPermission("task:edit", task.departmentId) && canEditTask(task) ? "" : "disabled";
    return `<tr class="${overdue ? "machine-task-overdue" : ""}"
      id="machine-task-${escapeAttr(task.id)}" data-task="${escapeAttr(task.id)}"
      onclick="openTaskFromRow(event,this.dataset.task)">
      <td><button type="button" class="task-title-btn" data-task="${escapeAttr(task.id)}"
        onclick="openTaskModal(this.dataset.task)">${escapeHtml(task.title)}</button></td>
      <td><select aria-label="${t("col_pic")}" ${disabled}
        onchange="updateField(this.closest('tr').dataset.task,'assigneeId',this.value)">
        <option value="">${t("unassigned")}</option>
        ${members.map((member) => `<option value="${escapeAttr(member.id)}" ${member.id === task.assigneeId ? "selected" : ""}>${escapeHtml(member.name)}</option>`).join("")}
      </select></td>
      ${["startDate", "deadline"].map((field) => `<td>
        <input type="date" name="${field}" value="${escapeAttr(task[field] || "")}" ${disabled}
          aria-label="${t(field === "startDate" ? "excel_col_start" : "col_deadline")}"
          onclick="this.showPicker?.()" onchange="updateField(this.closest('tr').dataset.task,this.name,this.value)">
      </td>`).join("")}
      <td>
        <span class="badge mono" style="color:var(--${statusInfo(task.status).color});border-color:currentColor">${machineTaskStatus(task, group)}</span>
        ${overdue ? `<span class="machine-meta machine-late">${t("overdue")}</span>` : ""}
      </td>
      ${showProgress ? `<td class="machine-progress-cell">${renderTaskProgressInput(task)}</td>` : ""}
    </tr>`;
  }).join("")}</tbody></table></div>`;
}

function renderMachineTaskDraft(machine, group, section = "") {
  const draft = machineTaskDraft;
  if (draft?.machineId !== machine.id || draft.group !== group || draft.section !== section ||
      !hasPermission("task:create", machine.departmentId)) return "";
  const people = deptEmployees(machine.departmentId);
  return `<form class="task-form machine-work-form" onsubmit="saveMachineGroupTask(event)">
    <div class="machine-fields">
      <label>${t("col_task")}<input id="machine-task-title" name="title" required value="${escapeAttr(MECHANICAL_DRAWING_SECTIONS[section]?.task || "")}"></label>
      ${section ? `<label>${machineText("Cụm", "Assembly")}<input name="assembly"></label>` : ""}
      <label>${t("col_pic")}<select name="assigneeId">
        <option value="">${t("unassigned")}</option>
        ${people.map((person) => `<option value="${escapeAttr(person.id)}">${escapeHtml(person.name)}</option>`).join("")}
      </select></label>
      <label>${t("col_start")}<input name="startDate" type="date"></label>
      <label>${t("col_end")}<input name="endDate" type="date"></label>
      <label>${t("col_deadline")}<input name="deadline" type="date"></label>
    </div>
    <label>${t("col_notes")}<textarea name="notes" rows="2"></textarea></label>
    <div class="form-error" role="alert"></div>
    <div class="machine-actions">
      <button class="btn-primary" type="submit">${t("btn_save")}</button>
      <button type="button" onclick="machineTaskDraft=null;render()">${t("btn_cancel")}</button>
    </div>
  </form>`;
}

function renderMechanicalSections(machine, items, canCreate) {
  const sections = Object.entries(MECHANICAL_DRAWING_SECTIONS).map(([key, definition]) => ({
    key, label: definition.label, tasks: items.filter((task) => task.mechanicalSection === key),
  }));
  const legacyItems = items.filter((task) => !Object.hasOwn(MECHANICAL_DRAWING_SECTIONS, task.mechanicalSection));
  if (legacyItems.length) {
    sections.push({ key: "legacy", label: ["Công việc cơ khí hiện có", "Existing mechanical tasks"], tasks: legacyItems });
  }
  const selected = sections.find((section) => section.key === selectedMechanicalSection);
  return `
    <div class="machine-grid">
      ${sections.map(({ key, label, tasks }) => `
        <button type="button" class="machine-card machine-list-card mechanical-section-card"
          data-section="${key}" aria-expanded="${selected?.key === key}" aria-controls="mechanical-section-tasks"
          onclick="selectedMechanicalSection=selectedMechanicalSection===this.dataset.section?'':this.dataset.section;machineTaskDraft=null;render()">
          <strong class="machine-name">${machineText(...label)}</strong>
          ${renderMachineTaskDates(tasks)}
          ${renderMachineProgress(machineProgress(tasks))}
        </button>`).join("")}
    </div>
    <section id="mechanical-section-tasks" class="machine-card mechanical-section-tasks" ${selected ? "" : "hidden"}>
    ${selected ? `
      <div class="machine-head">
        <h4>${machineText(...selected.label)}</h4>
        ${canCreate && selected.key !== "legacy" ? `<button type="button" class="btn-primary" data-machine="${escapeAttr(machine.id)}" data-section="${selected.key}"
          onclick="createMachineGroupTask(this.dataset.machine,'mechanical',this.dataset.section)">${ic("plus")} ${t("btn_add_task")}</button>` : ""}
      </div>
      ${renderMachineTaskRows(selected.tasks, "mechanical")}
      ${renderMachineTaskDraft(machine, "mechanical", selected.key)}
    ` : ""}
    </section>`;
}

function renderDrawingFolders(machine, group) {
  const types = DRAWING_FOLDER_TYPES[group];
  if (!types) return "";
  const canEdit = hasPermission("machine:toggle", machine.departmentId);
  const visibleTypes = types.filter((type) => !type.legacy || machine.folderLinks?.[type.key]);
  return `<section class="machine-card machine-drawing-folder">
    <h4>${machineText("Nơi lưu bản vẽ", "Drawing folders")}</h4>
    ${visibleTypes.map(({ key, label }) => {
      const savedPath = machine.folderLinks?.[key] || "";
      const url = machineFolderUrl(savedPath);
      const localPath = /^[a-z]:\\/i.test(url);
      const openLabel = machineText("Mở thư mục", "Open folder");
      return `<form class="machine-drawing-folder-row" data-folder-key="${key}" onsubmit="saveMachineDrawingFolder(event)">
        <label for="drawing-folder-${key}">${machineText(...label)}</label>
        <input id="drawing-folder-${key}" name="folder" placeholder="Z:&#92;BanVe"
          value="${escapeAttr(savedPath)}" ${canEdit ? "" : "readonly"}>
        ${canEdit ? `<button type="submit">${t("btn_save")}</button>` : ""}
        ${url ? (localPath
          ? `<a class="drawing-folder-open" href="${machineExplorerHref(url)}">${openLabel}</a>`
          : `<a class="drawing-folder-open" href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${openLabel}</a>`)
          : `<button type="button" disabled>${openLabel}</button>`}
        <div class="form-error" role="alert"></div>
      </form>`;
    }).join("")}
  </section>`;
}

function renderMachineGroup(machine, group, items) {
  if (group === "spec") return renderMachineSpec(machine);
  const groupLabel = machineGroupLabel(group);
  const progressTitle = machineText(
    `Tiến độ ${groupLabel.charAt(0).toLowerCase()}${groupLabel.slice(1)}`,
    `${groupLabel} progress`,
  );
  const canCreate = hasPermission("task:create", machine.departmentId);
  const progress = machineProgress(items);
  const folderControls = renderDrawingFolders(machine, group);
  const groupContent = group === "mechanical" ? `
    <section class="mechanical-workspace">
      ${renderMechanicalSections(machine, items, canCreate)}
      ${folderControls}
    </section>` : `
    <section class="machine-card">
      <div class="machine-head">
        <h3>${machineGroupLabel(group)}</h3>
      </div>
      ${group === "purchasing" ? `
        <div class="machine-meta">
          ${machineText("Còn thiếu", "Missing")}: <b>${progress.total - progress.doing - progress.done}</b> ·
          ${machineText("Đã đặt, chờ nhận", "Ordered, awaiting delivery")}: <b>${progress.doing}</b> ·
          ${machineText("Đã nhận", "Received")}: <b>${progress.done}</b>
        </div>
        <p class="machine-meta">${machineText("Trong tab Task: Chưa làm / Đang chờ = còn thiếu; Đang làm = đã đặt; Hoàn thành / Đóng = đã nhận.", "In Tasks: To do / Pending = missing; In progress = ordered; Done / Closed = received.")}</p>` : ""}
      ${renderMachineTaskRows(items, group)}
      ${renderMachineTaskDraft(machine, group)}
      ${folderControls}
    </section>`;
  if (!MACHINE_PROGRESS_GROUPS.includes(group)) return groupContent;
  return `<div class="machine-dashboard">
    ${renderMachineProgressDashboard(progress, progressTitle)}
    <div class="machine-group-body">${groupContent}</div>
  </div>`;
}

let deletingWorkspaceMachine = false;

async function deleteWorkspaceMachine(id) {
  const machine = machineById(id);
  if (deletingWorkspaceMachine || !machine || machine.departmentId !== activeDeptId ||
      !hasPermission("machine:toggle", machine.departmentId)) return;
  if (!confirm(machineText(
    `Xóa máy “${machine.name}” cùng toàn bộ thông tin và công việc của máy? Thao tác này không thể hoàn tác.`,
    `Delete “${machine.name}” and all its information and tasks? This cannot be undone.`,
  ))) return;

  deletingWorkspaceMachine = true;
  const removedIndex = machines.indexOf(machine);
  const removedTasks = tasks.flatMap((task, index) => task.machineId === id ? [{ task, index }] : []);
  machines.splice(removedIndex, 1);
  tasks = tasks.filter((task) => task.machineId !== id);
  const saved = await saveData();
  deletingWorkspaceMachine = false;
  if (IS_CONFIGURED && !saved) {
    if (!machineById(id)) machines.splice(removedIndex, 0, machine);
    const existingTaskIds = new Set(tasks.map((task) => task.id));
    for (const { task, index } of removedTasks) {
      if (!existingTaskIds.has(task.id)) tasks.splice(index, 0, task);
    }
    alert(machineText("Chưa lưu được thao tác xóa máy. Vui lòng thử lại.", "Could not save the machine deletion. Try again."));
  }
  render();
}

function normalizeMachineSearch(value) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d").trim();
}

function searchWorkspaceMachines(value) {
  machineSearchQuery = value;
  const query = normalizeMachineSearch(value);
  const results = document.getElementById("machine-search-results");
  let hasMatch = false;
  for (const card of results.querySelectorAll("[data-search-name]")) {
    const matches = card.dataset.searchName.includes(query);
    card.hidden = !matches;
    if (matches) hasMatch = true;
  }
  results.querySelector(".machine-search-empty").hidden = !query || hasMatch;
}

function renderTaskProgressDonut(progress) {
  const completedShare = progress.total * progress.percent / 100;
  const segments = [
    { color: "blue", value: completedShare },
    { color: "border", value: progress.total - completedShare },
  ];
  return buildDonut(segments, { size: 144, thickness: 17, centerLabel: progress.percent + "%",
    overdueCount: progress.late, total: progress.total });
}

function renderMachineDeliveryDonut(progress, size = 144, thickness = 17) {
  const segments = [
    { label: t("stat_completed"), color: "green", value: progress.done },
    { label: machineText("Chưa hoàn thành", "Incomplete"), color: "border-strong", value: progress.remaining - progress.late },
    { label: machineText("Trễ hoặc vượt ngày giao", "Late or scheduled after delivery"), color: "red", value: progress.late },
  ];
  return buildDonut(segments, { size, thickness, centerLabel: progress.percent + "%", total: progress.total });
}

function renderMachineProgressDashboard(progress, title, machine = null) {
  return `<section class="machine-card machine-overall-progress">
    <h3>${escapeHtml(title)}</h3>
    <div class="machine-overall-chart">
      ${machine ? renderMachineDeliveryDonut(progress) : renderTaskProgressDonut(progress)}
    </div>
    <dl class="machine-progress-metrics">
      <div><dt>${machineText("Tổng công việc", "Total tasks")}</dt><dd>${progress.total}</dd></div>
      <div><dt>${t("stat_completed")}</dt><dd>${progress.done}</dd></div>
      <div><dt>${machine ? machineText("Chưa hoàn thành", "Incomplete") : t("stat_in_progress")}</dt>
        <dd>${machine ? progress.remaining : progress.doing}</dd></div>
      <div><dt>${machine ? machineText("Trễ hoặc vượt ngày giao", "Late or beyond delivery") : t("stat_overdue")}</dt>
        <dd class="${progress.late ? "machine-late" : ""}">${progress.late}</dd></div>
    </dl>
    ${machine ? `<div class="machine-meta">
      ${t("machine_delivery_date", { date: fmtDate(machine.deliveryDate) })} · ${renderMachineScheduleBadge(progress.status)}
    </div>` : ""}
  </section>`;
}

function renderMachineOverview(machine, items, groupItems, canEdit) {
  const cardGroups = Object.keys(MACHINE_GROUPS).filter((key) => key !== "other");
  if (groupItems("other").length) cardGroups.push("other");
  const specs = getMachineSpecs(machine);
  const overdue = items.filter(isOverdue).sort((a, b) => taskDueDate(a).localeCompare(taskDueDate(b)));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = groupItems("meetings")
    .filter((task) => task.startDate && !isTaskFinished(task) && new Date(task.startDate + "T00:00:00") >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  const overall = machineDeliveryProgress(machine, items);

  return `<div class="machine-dashboard">
    <aside class="machine-dashboard-info">
      <div class="machine-card machine-detail-summary">
        ${renderMachineIdentity(machine, overall)}
        ${canEdit ? `<button type="button" class="machine-edit-btn" aria-label="${machineText("Sửa thông tin máy", "Edit machine")}" onclick="editingMachine=!editingMachine;render()">Edit</button>` : ""}
      </div>
      ${editingMachine && canEdit ? renderWorkspaceMachineForm(machine) : ""}
      ${renderMachineProgressDashboard(overall, machineText("Tiến độ của máy", "Machine progress"), machine)}
    </aside>
    <div class="machine-overview">
    <div class="machine-overview-grid">
      ${cardGroups.map((key) => {
        const groupedTasks = groupItems(key);
        if (!MACHINE_PROGRESS_GROUPS.includes(key)) {
          const count = key === "spec" ? specs.length : groupedTasks.length;
          return `<button type="button" class="machine-card machine-list-card overview-group-card"
            data-group="${key}" onclick="setMachineDetailTab(this.dataset.group)">
            <span class="overview-group-label">
              <strong class="machine-name">${machineGroupLabel(key)}</strong>
              <span class="machine-meta">${count} ${key === "spec" ? machineText("tài liệu", "documents") : machineText("mục", "items")}</span>
              ${key === "meetings" ? renderMachineTaskDates(groupedTasks) : ""}
            </span>
          </button>`;
        }
        const progress = machineProgress(groupedTasks);
        const groupChart = buildDonut([
          { value: progress.percent, color: progress.late ? "red" : "blue" },
          { value: 100 - progress.percent, color: "border" },
        ], { size: 62, thickness: 6, centerLabel: progress.percent + "%", total: progress.total ? 100 : 0 });
        return `<button type="button" class="machine-card machine-list-card overview-group-card"
          data-group="${key}" onclick="setMachineDetailTab(this.dataset.group)">
          <span class="overview-group-label">
            <strong class="machine-name">${machineGroupLabel(key)}</strong>
            <span class="machine-meta">${progress.done}/${progress.total}
              ${machineText("hoàn thành", "complete")}
            </span>
            ${renderMachineTaskDates(groupedTasks)}
            ${progress.late ? `<span class="machine-late">${progress.late} ${machineText("mục quá hạn", "overdue")}</span>` : ""}
          </span>
          ${groupChart}
        </button>`;
      }).join("")}
    </div>
    <section class="machine-card machine-attention">
      <h3>${machineText("Cần chú ý", "Needs attention")}</h3>
      ${upcoming ? `<button type="button" class="task-title-btn" data-task="${escapeAttr(upcoming.id)}" onclick="openTaskModal(this.dataset.task)">
        ${machineText("Họp sắp tới", "Next meeting")}: ${fmtDate(upcoming.startDate)} · ${escapeHtml(upcoming.title)}
      </button>` : ""}
      ${overdue.map((task) => `<div class="machine-attention-row">
        <div><strong>${escapeHtml(task.title)}</strong> <span class="badge machine-late">${t("overdue")}</span>
          <div class="machine-meta">${machineGroupLabel(MACHINE_TASK_GROUPS.includes(task.machineGroup) ? task.machineGroup : "other")} ·
            ${escapeHtml(employeeById(task.assigneeId)?.name || t("unassigned"))} · ${fmtDate(taskDueDate(task))}</div>
        </div>
        <button type="button" data-task="${escapeAttr(task.id)}" onclick="openTaskModal(this.dataset.task)">${machineText("Mở", "Open")}</button>
      </div>`).join("")}
      ${!overdue.length && !upcoming ? `<div class="machine-meta">${machineText("Chưa có mục cần chú ý.", "Nothing needs attention.")}</div>` : ""}
    </section>
    </div>
  </div>`;
}

function renderMachineJournal(items) {
  const milestones = items.flatMap((task) => [
    { task, date: task.startDate, label: t("col_start") },
    { task, date: task.endDate, label: t("col_end") },
  ]).filter((entry) => entry.date).sort((a, b) => b.date.localeCompare(a.date));
  return `<section class="machine-card machine-attention">
    <h3>${machineText("Mốc công việc", "Task milestones")}</h3>
    ${milestones.map(({ task, date, label }) => `<div class="machine-attention-row">
      <div><strong>${escapeHtml(task.title)}</strong><div class="machine-meta">${label} · ${fmtDate(date)}</div></div>
      <button type="button" data-task="${escapeAttr(task.id)}" onclick="openTaskModal(this.dataset.task)">${machineText("Mở", "Open")}</button>
    </div>`).join("") || `<div class="machine-meta">${machineText("Chưa có mốc công việc.", "No task milestones yet.")}</div>`}
  </section>`;
}

function renderMachineWorkspace(dept) {
  const list = deptMachines(dept.id);
  const machine = list.find((item) => item.id === selectedMachineId);
  if (!machine) {
    const query = normalizeMachineSearch(machineSearchQuery);
    return `
      <div class="toolbar">
        <strong>${t("tab_machines_tech")} · ${list.length}</strong>
        ${list.length ? `<input class="machine-search-input" type="search"
          aria-label="${machineText("Tìm theo tên máy", "Search by machine name")}"
          placeholder="${machineText("Tìm theo tên máy", "Search by machine name")}"
          value="${escapeAttr(machineSearchQuery)}" oninput="searchWorkspaceMachines(this.value)">` : ""}
        ${hasPermission("machine:add", dept.id) ? `<button class="btn-primary" onclick="selectedMachineId=null;editingMachine=!editingMachine;render()">${ic("plus")} ${t("btn_add_machine")}</button>` : ""}
      </div>
      ${editingMachine && hasPermission("machine:add", dept.id) ? renderWorkspaceMachineForm(null) : ""}
      <div id="machine-search-results">
      <div class="machine-grid">${list.map((item) => {
        const searchName = normalizeMachineSearch(item.name || "");
        const progress = machineDeliveryProgress(item, deptTasks(dept.id).filter((task) => task.machineId === item.id));
        return `<div class="machine-card machine-entry" data-search-name="${escapeAttr(searchName)}" ${searchName.includes(query) ? "" : "hidden"}>
          <button type="button" class="machine-list-card machine-entry-open" data-machine="${escapeAttr(item.id)}"
            onclick="selectWorkspaceMachine(this.dataset.machine)">
            ${renderMachineIdentity(item, progress, false)}
            ${renderMachineProgress(progress)}
          </button>
          <div class="machine-entry-footer">
            <strong class="machine-delivery-date">${t("machine_delivery_date", { date: fmtDate(item.deliveryDate) })}</strong>
            ${hasPermission("machine:toggle", dept.id) ? `<button type="button" class="machine-late" data-machine="${escapeAttr(item.id)}"
              onclick="deleteWorkspaceMachine(this.dataset.machine)">${machineText("Xóa", "Delete")}</button>` : ""}
          </div>
        </div>`;
      }).join("")}</div>
      <div class="empty-table machine-search-empty" role="status" ${!list.length || !query || list.some((item) => normalizeMachineSearch(item.name || "").includes(query)) ? "hidden" : ""}>
        ${machineText("Không tìm thấy máy phù hợp.", "No matching machines.")}
      </div>
      </div>
      ${list.length ? "" : `<div class="empty-table">${machineText("Chưa có máy.", "No machines yet.")}</div>`}`;
  }
  const items = deptTasks(dept.id).filter((task) => task.machineId === machine.id);
  const groupItems = (key) => items.filter((task) => key === "other"
    ? task.machineGroup === key || !MACHINE_TASK_GROUPS.includes(task.machineGroup)
    : task.machineGroup === key);
  const canEdit = hasPermission("machine:toggle", dept.id);
  const showOverview = selectedMachineGroup === "overview";
  const currentContent = showOverview ? renderMachineOverview(machine, items, groupItems, canEdit)
    : selectedMachineGroup === "journal" ? renderMachineJournal(items)
    : renderMachineGroup(machine, selectedMachineGroup, groupItems(selectedMachineGroup));
  const canAddTask = MACHINE_TASK_GROUPS.includes(selectedMachineGroup) && hasPermission("task:create", dept.id);
  return `
    <div class="machine-detail-layout">
    <div class="machine-detail-header">
    <div class="machine-detail-heading">
      <button type="button" class="machine-back-btn" aria-label="${t("tab_machines_tech")}" title="${t("tab_machines_tech")}" onclick="selectWorkspaceMachine(null)">${ic("back")}</button>
      <h2 class="machine-detail-name">${escapeHtml(machine.name)}</h2>
    </div>
    <nav class="view-tabs machine-group-tabs" aria-label="${machineText("Nhóm công việc", "Work categories")}">
      ${Object.keys(MACHINE_DETAIL_TABS).map((key) => `
        <button type="button" class="view-tab ${selectedMachineGroup === key ? "active" : ""}" aria-pressed="${selectedMachineGroup === key}" data-group="${key}" onclick="setMachineDetailTab(this.dataset.group)">
          ${machineGroupLabel(key)}
        </button>`).join("")}
    </nav>
    </div>
    <div class="machine-detail-content">
      <div class="machine-tab-scroll" id="machine-tab-scroll" tabindex="0" role="region"
        data-machine="${escapeAttr(machine.id)}" data-group="${selectedMachineGroup}"
        aria-label="${machineGroupLabel(selectedMachineGroup)}">
        ${currentContent}
      </div>
      ${canAddTask ? `<div class="toolbar-actions machine-tab-actions">
        ${selectedMachineGroup === "mechanical" ? `<select id="machine-add-section" aria-label="${machineText("Mục bản vẽ", "Drawing section")}">
          ${Object.entries(MECHANICAL_DRAWING_SECTIONS).map(([key, item]) => `<option value="${key}" ${selectedMechanicalSection === key ? "selected" : ""}>${machineText(...item.label)}</option>`).join("")}
        </select>` : ""}
        <button type="button" class="add-task-btn" data-machine="${escapeAttr(machine.id)}" data-group="${selectedMachineGroup}"
          onclick="createMachineGroupTask(this.dataset.machine,this.dataset.group,document.getElementById('machine-add-section')?.value || '')">
          ${ic("plus")} ${t("btn_add_task")}
        </button>
      </div>` : ""}
    </div>
    </div>`;
}
