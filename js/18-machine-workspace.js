const MACHINE_GROUPS = {
  mechanical: ["Bản vẽ cơ khí", "Mechanical drawings"],
  electrical: ["Bản vẽ điện / I/O", "Electrical / I/O drawings"],
  purchasing: ["List hàng mua (master)", "Master purchasing list"],
  spec: ["Spec cho máy", "Machine specifications"],
  testing: ["Test máy", "Machine testing"],
};
const MACHINE_TASK_GROUPS = Object.keys(MACHINE_GROUPS).filter((key) => key !== "spec");

let selectedMachineId = null;
let selectedMachineGroup = "";
let editingMachine = false;
let editingMachineSpecId = null;
let machineTaskDraft = null;

function machineText(vi, en) {
  return currentLang === "en" ? en : vi;
}

function machineGroupLabel(key) {
  const labels = Object.hasOwn(MACHINE_GROUPS, key) ? MACHINE_GROUPS[key] : null;
  return labels ? machineText(...labels) : machineText("Chưa phân nhóm", "Uncategorized");
}

function selectWorkspaceMachine(id) {
  selectedMachineId = id;
  selectedMachineGroup = id ? "mechanical" : "";
  editingMachine = false;
  editingMachineSpecId = null;
  render();
}

function createMachineGroupTask(id, group) {
  const machine = machineById(id);
  if (!machine || machine.departmentId !== activeDeptId ||
      !MACHINE_TASK_GROUPS.includes(group) || !hasPermission("task:create", machine.departmentId)) return;
  machineTaskDraft = { machineId: id, group };
  filterId = null;
  showTaskForm = true;
  setDeptTab("tasks");
  document.getElementById("f-title")?.focus();
}

async function assignMachineTaskGroup(taskId, group) {
  const task = taskById(taskId);
  if (!task || task.machineId !== selectedMachineId || !canEditTask(task) ||
      (group && !MACHINE_TASK_GROUPS.includes(group))) return;
  task.machineGroup = group;
  render();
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
  if (!name) {
    event.currentTarget.querySelector(".form-error").textContent = machineText("Vui lòng nhập tên máy.", "Enter a machine name.");
    return;
  }
  const folderLinks = { ...machine?.folderLinks };
  for (const group of ["mechanical", "electrical"]) {
    const value = fields.get(group).trim();
    const url = machineFolderUrl(value);
    if (value && !url) {
      event.currentTarget.querySelector(".form-error").textContent =
        machineText("Nhập đường dẫn Windows như Z:\\BanVe hoặc một URL hợp lệ.", "Enter a Windows path such as Z:\\Drawings or a valid URL.");
      return;
    }
    folderLinks[group] = url;
  }
  const details = {
    name,
    po: fields.get("po").trim(),
    deliveryDate: fields.get("deliveryDate"),
    folderLinks,
  };
  if (machine) Object.assign(machine, details);
  else machines.push({ id: uid("m"), departmentId: dept.id, completed: false, ...details });
  editingMachine = false;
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

function renderMachineIdentity(machine, progress) {
  const done = progress.total ? progress.done === progress.total : Boolean(machine.completed);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const late = !done && (progress.late > 0 ||
    (machine.deliveryDate && new Date(machine.deliveryDate + "T00:00:00") < today));
  const status = done ? machineText("Hoàn thành", "Complete")
    : late ? machineText("Trễ tiến độ", "Behind schedule")
    : progress.total ? machineText("Đang thực hiện", "In progress")
    : machineText("Chưa có công việc", "No tasks yet");
  return `
    <div class="machine-head">
      <strong class="machine-name">${escapeHtml(machine.name)}</strong>
      <span class="badge mono ${late ? "machine-late" : ""}">${status}</span>
    </div>
    <div class="machine-meta">PO: ${escapeHtml(machine.po || "—")} · ${t("machine_delivery_date", { date: fmtDate(machine.deliveryDate) })}</div>`;
}

function renderWorkspaceMachineForm(machine) {
  return `
    <form class="task-form machine-work-form" onsubmit="saveWorkspaceMachine(event)">
      <div class="machine-fields">
        <label>${machineText("Tên máy", "Machine name")}<input name="name" required value="${escapeAttr(machine?.name || "")}"></label>
        <label>${machineText("Mã PO", "PO number")}<input name="po" value="${escapeAttr(machine?.po || "")}"></label>
        <label>${machineText("Ngày giao hàng", "Delivery date")}<input name="deliveryDate" type="date" value="${escapeAttr(machine?.deliveryDate || "")}"></label>
        ${["mechanical", "electrical"].map((group) => `
          <label>${machineGroupLabel(group)} · ${machineText("Link thư mục", "Folder link")}
            <input name="${group}" type="text" placeholder="Z:\\BanVe" value="${escapeAttr(machine?.folderLinks?.[group] || "")}">
          </label>`).join("")}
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

function renderMachineGroup(machine, group, items) {
  if (group === "spec") return renderMachineSpec(machine);
  const url = machineFolderUrl(machine.folderLinks?.[group] || "");
  const windowsPath = /^[a-z]:\\/i.test(url);
  const canCreate = hasPermission("task:create", machine.departmentId);
  const progress = machineProgress(items);
  return `
    <section class="machine-card">
      <div class="machine-head">
        <h3>${machineGroupLabel(group)}</h3>
        ${canCreate && group ? `<button class="btn-primary" data-machine="${escapeAttr(machine.id)}" data-group="${group}" onclick="createMachineGroupTask(this.dataset.machine,this.dataset.group)">${ic("plus")} ${t("btn_add_task")}</button>` : ""}
      </div>
      ${renderMachineProgress(progress)}
      ${windowsPath ? `
        <a href="${machineExplorerHref(url)}">${machineText("Mở trong File Explorer", "Open in File Explorer")}</a>
        <label class="machine-folder-path">${machineText("Đường dẫn thư mục", "Folder path")}
          <input readonly value="${escapeAttr(url)}" onclick="this.select()">
        </label>`
        : url ? `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${machineText("Mở liên kết", "Open link")}</a>` : ""}
      ${group === "purchasing" ? `
        <div class="machine-meta">
          ${machineText("Còn thiếu", "Missing")}: <b>${progress.total - progress.doing - progress.done}</b> ·
          ${machineText("Đã đặt, chờ nhận", "Ordered, awaiting delivery")}: <b>${progress.doing}</b> ·
          ${machineText("Đã nhận", "Received")}: <b>${progress.done}</b>
        </div>
        <p class="machine-meta">${machineText("Trong tab Task: Chưa làm / Đang chờ = còn thiếu; Đang làm = đã đặt; Hoàn thành / Đóng = đã nhận.", "In Tasks: To do / Pending = missing; In progress = ordered; Done / Closed = received.")}</p>` : ""}
      ${items.length ? `
        <div class="table-wrap"><table class="machine-task-table">
          <thead><tr><th>${t("col_task")}</th><th>${t("col_pic")}</th><th>${t("col_status")}</th><th>${t("col_deadline")}</th><th>${machineText("Nhóm công việc", "Work category")}</th></tr></thead>
          <tbody>${items.map((task) => `
            <tr>
              <td><button type="button" class="task-title-btn" data-task="${escapeAttr(task.id)}" onclick="jumpToTask(this.dataset.task)">${escapeHtml(task.title)}</button></td>
              <td>${escapeHtml(employeeById(task.assigneeId)?.name || t("unassigned"))}</td>
              <td>${machineTaskStatus(task, group)}${isOverdue(task) ? ` <span class="machine-late">· ${t("overdue")}</span>` : ""}</td>
              <td>${fmtDate(taskDueDate(task))}</td>
              <td>${canEditTask(task) ? `<select aria-label="${machineText("Nhóm công việc", "Work category")}" data-task="${escapeAttr(task.id)}" onchange="assignMachineTaskGroup(this.dataset.task,this.value)">
                <option value="">${machineGroupLabel("")}</option>
                ${MACHINE_TASK_GROUPS.map((key) => `<option value="${key}" ${key === task.machineGroup ? "selected" : ""}>${machineGroupLabel(key)}</option>`).join("")}
              </select>` : machineGroupLabel(task.machineGroup)}</td>
            </tr>`).join("")}</tbody>
        </table></div>` : `<div class="empty-table">${t("no_tasks_table")}</div>`}
    </section>`;
}

function renderMachineWorkspace(dept) {
  const list = deptMachines(dept.id);
  const machine = list.find((item) => item.id === selectedMachineId);
  if (!machine) {
    return `
      <div class="toolbar">
        <strong>${t("tab_machines_tech")} · ${list.length}</strong>
        ${hasPermission("machine:add", dept.id) ? `<button class="btn-primary" onclick="selectedMachineId=null;editingMachine=!editingMachine;render()">${ic("plus")} ${t("btn_add_machine")}</button>` : ""}
      </div>
      ${editingMachine && hasPermission("machine:add", dept.id) ? renderWorkspaceMachineForm(null) : ""}
      <div class="machine-grid">${list.map((item) => {
        const progress = machineProgress(deptTasks(dept.id).filter((task) => task.machineId === item.id));
        return `<button class="machine-card machine-list-card" data-machine="${escapeAttr(item.id)}" onclick="selectWorkspaceMachine(this.dataset.machine)">
          ${renderMachineIdentity(item, progress)}
          ${renderMachineProgress(progress)}
        </button>`;
      }).join("")}</div>
      ${list.length ? "" : `<div class="empty-table">${machineText("Chưa có máy.", "No machines yet.")}</div>`}`;
  }
  const items = deptTasks(dept.id).filter((task) => task.machineId === machine.id);
  const groupItems = (key) => items.filter((task) => key
    ? task.machineGroup === key : !MACHINE_TASK_GROUPS.includes(task.machineGroup));
  const canEdit = hasPermission("machine:toggle", dept.id);
  return `
    <div class="toolbar">
      <button onclick="selectWorkspaceMachine(null)">${ic("back")} ${t("tab_machines_tech")}</button>
      ${canEdit ? `<button onclick="editingMachine=!editingMachine;render()">${machineText("Sửa thông tin máy", "Edit machine")}</button>` : ""}
    </div>
    <div class="machine-card machine-detail-summary">
      ${renderMachineIdentity(machine, machineProgress(items))}
      ${renderMachineProgress(machineProgress(items))}
    </div>
    ${editingMachine && canEdit ? renderWorkspaceMachineForm(machine) : ""}
    <div class="machine-detail-layout">
    <nav class="view-tabs machine-group-tabs" aria-label="${machineText("Nhóm công việc", "Work categories")}">
      ${[...Object.keys(MACHINE_GROUPS), ""].map((key) => `
        <button class="view-tab ${selectedMachineGroup === key ? "active" : ""}" aria-pressed="${selectedMachineGroup === key}" data-group="${key}" onclick="selectedMachineGroup=this.dataset.group;editingMachineSpecId=null;render()">
          ${machineGroupLabel(key)}${key === "spec" ? "" : ` (${groupItems(key).length})`}
        </button>`).join("")}
    </nav>
    ${renderMachineGroup(machine, selectedMachineGroup, groupItems(selectedMachineGroup))}
    </div>`;
}
