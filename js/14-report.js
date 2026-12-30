/* =====================================================================
   14-report.js — Report tiến độ bằng Excel: gom dữ liệu, nút xuất và hộp thoại chọn máy
   Phần trình bày file Excel nằm ở 14-report-excel.js.
   ===================================================================== */

// Các nhóm không phải nội dung công việc nên không đưa vào report (tab Nhật ký chỉ liệt kê lại mốc của công việc).
const REPORT_EXCLUDED_GROUPS = ["spec", "meetings"];
let reportBusy = false;

/* ===================== DỮ LIỆU ===================== */
function reportDepartment(key) {
  const mechanical = key === "mechanical";
  const dept = mechanical ? mechanicalDepartment() : electricalDepartment();
  return dept && { key, dept, owner: machineText(...HOME_DEPARTMENTS[key].title), label: machineText(...(mechanical ? ["Thiết kế cơ khí", "Mechanical design"] : ["Thiết kế điện", "Electrical design"])) };
}

function reportDepartments(deptId) {
  const list = [reportDepartment("electrical"), reportDepartment("mechanical")].filter(Boolean);
  return deptId ? list.filter((item) => item.dept.id === deptId) : list;
}

function reportStats(items, archived) {
  const count = (...keys) => items.filter((task) => keys.includes(statusInfo(task.status).key)).length;
  return {
    total: items.length, percent: machineProgress(items).percent,
    done: count("done", "closed"), doing: count("doing"), todo: count("todo"), pending: count("pending"),
    late: archived ? 0 : items.filter(isOverdue).length,
  };
}

function reportGroups(department, machine) {
  const groups = department.key === "mechanical" ? MECHANICAL_DEPT_TASK_GROUPS
    : isQuoteMachine(machine) ? Object.keys(MACHINE_QUOTE_GROUPS) : MACHINE_TASK_GROUPS;
  return groups.filter((group) => !REPORT_EXCLUDED_GROUPS.includes(group));
}

function reportTask(task, group, today, archived) {
  const due = taskDueDate(task);
  const finished = isTaskFinished(task);
  const status = statusInfo(task.status).key;
  const color = { done: "done", closed: "done", doing: "doing", pending: "pending", todo: "dim" }[status];
  const title = task.assembly ? `${task.title}\n${machineText("Cụm", "Assembly")}: ${task.assembly}` : task.title;
  return {
    title, pic: taskPicName(task), assigned: taskPicName(task) !== t("unassigned"),
    start: task.startDate, end: task.endDate, deadline: task.deadline, notes: task.notes || "",
    percent: taskProgress(task), status: machineStatusLabel(status, group), color: REPORT_COLORS[color],
    days: finished || archived || !due ? null : Math.round((Date.parse(due) - Date.parse(today)) / 86400000),
  };
}

// Trạng thái chung khi report gồm hai bộ phận: chỉ hoàn thành khi mọi bộ phận có công việc đều xong, trễ khi một bên trễ.
function reportMachineStatus(progresses) {
  const tracked = progresses.filter((progress) => progress.total || progress.status === "done");
  const keys = (tracked.length ? tracked : progresses).map((progress) => progress.status);
  if (keys.includes("quote")) return "quote";
  if (keys.includes("late")) return "late";
  if (keys.every((key) => key === "done")) return "done";
  return keys.every((key) => key === "empty") ? "empty" : "doing";
}

function reportMachine(machine, departments, today) {
  const archived = Boolean(machine.completed);
  const quoting = isQuoteMachine(machine);
  const parts = departments.map(({ key, dept, label, owner }) => {
    const all = deptTasks(dept.id).filter((task) => task.machineId === machine.id && isMachineStageTask(machine, task));
    const items = all.filter((task) => !REPORT_EXCLUDED_GROUPS.includes(task.machineGroup));
    const categories = reportGroups({ key }, machine).map((group) => {
      const rows = orderedMachineTasks(machine, group, items.filter((task) => isMachineTabTask(task, group)));
      return { key: group, label: machineGroupLabel(group), items: rows, stats: reportStats(rows, archived),
        tasks: rows.map((task) => reportTask(task, group, today, archived)) };
    }).filter((category) => category.tasks.length);
    return { key, label, owner, items, categories, stats: reportStats(items, archived), progress: machineDeliveryProgress(machine, items, dept.id) };
  });
  const items = parts.flatMap((part) => part.items);
  const statusKey = reportMachineStatus(parts.map((part) => part.progress));
  const statusColors = { quote: "quote", doing: "doing", done: "done", late: "late", empty: "empty" };
  const status = { key: statusKey, label: machineText(...MACHINE_SCHEDULE_STATUSES[statusKey].label), color: REPORT_COLORS[statusColors[statusKey]] };
  const tachiai = machineDemoDate(machine);
  const delivery = quoting ? "" : machine.deliveryDate || "";
  const showDays = delivery && !["done", "empty"].includes(statusKey);
  const deliveryDays = showDays ? Math.round((Date.parse(delivery) - Date.parse(today)) / 86400000) : null;
  const start = earliestStartDate(items);
  return {
    name: machine.name || "—", tazmo: machineFaCode(machine), facility: machineFtCode(machine), customer: machine.customer || "",
    departments: parts, stats: reportStats(items, archived), status, tachiai, delivery, deliveryDays,
    info: [
      { label: machineText("Mã Tazmo", "Tazmo code"), value: machineFaCode(machine) },
      { label: machineText("Mã Facility", "Facility code"), value: machineFtCode(machine) },
      { label: "Model", value: machine.model },
      { label: machineText("Khách hàng", "Customer"), value: machine.customer },
      { label: machineText("Số lượng máy", "Quantity"), value: Number(machine.quantity ?? 1) || machine.quantity },
      { label: "Option", value: machineOptions(machine).join(", ") },
      { label: machineText("Trạng thái", "Status"), value: status.label, color: status.color },
      { label: machineText("Độ ưu tiên", "Priority"), value: machinePriorityLabel(machine.priority) },
      { label: machineText("Nhận đơn hàng", "Order received"), value: reportDate(machine.orderReceivedDate), format: REPORT_DATE },
      { label: machineText("Bắt đầu", "Start"), value: reportDate(start), format: REPORT_DATE },
      { label: "Tachiai", value: reportDate(tachiai.date), format: tachiai.estimated ? REPORT_DATE_ESTIMATED : REPORT_DATE },
      { label: machineText("Ngày giao hàng", "Delivery date"), value: reportDate(delivery), format: REPORT_DATE },
    ],
  };
}

// Tên sheet là mã Tazmo. Máy chưa có mã dùng mã Facility, rồi tới tên máy.
// Excel giới hạn 31 ký tự, cấm []:*?/\ (dấu nháy đơn đổi thành ’ vì ExcelJS không escape trong vùng in lặp lại) và không phân biệt hoa thường khi so trùng tên; tên trùng được thêm (2), (3).
function nameReportSheets(list, reserved = []) {
  const used = new Set([...reserved, "history"].map((name) => name.toLowerCase()));
  for (const machine of list) {
    const base = reportText(machine.tazmo || machine.facility || machine.name).replace(/[[\]:*?/\\!\n\t]/g, "-").replaceAll("'", "’")
      .trim().slice(0, 31).trim() || machineText("Máy", "Machine");
    let name = base;
    for (let number = 2; used.has(name.toLowerCase()); number++) {
      const suffix = ` (${number})`;
      name = base.slice(0, 31 - suffix.length) + suffix;
    }
    used.add(name.toLowerCase());
    machine.sheetName = name;
  }
}

function buildReportData(list, deptId, withOverview) {
  const now = new Date();
  const today = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const departments = reportDepartments(deptId);
  const reported = list.map((machine) => reportMachine(machine, departments, today));
  nameReportSheets(reported, withOverview ? [REPORT_OVERVIEW_NAME] : []);
  const allItems = reported.flatMap((machine) => machine.departments.flatMap((part) => part.items));
  const total = reportStats(allItems, false);
  total.late = reported.reduce((sum, machine) => sum + machine.stats.late, 0);
  const categories = departments.flatMap((department) => {
    const parts = reported.flatMap((machine) => machine.departments.filter((part) => part.key === department.key));
    const order = [...new Set([...Object.keys(MACHINE_QUOTE_GROUPS), ...(department.key === "mechanical" ? MECHANICAL_DEPT_TASK_GROUPS : MACHINE_TASK_GROUPS)])];
    return order.map((group) => {
      const found = parts.flatMap((part) => part.categories.filter((category) => category.key === group));
      const stats = reportStats(found.flatMap((category) => category.items), false);
      stats.late = found.reduce((sum, category) => sum + category.stats.late, 0);
      return { key: department.key + ":" + group, departmentKey: department.key, department: department.label,
        // Nhóm báo giá trùng tên với bộ phận nên ghi rõ giai đoạn.
        label: Object.hasOwn(MACHINE_QUOTE_GROUPS, group) ? `${machineText("Báo giá", "Quotation")}: ${machineGroupLabel(group)}` : machineGroupLabel(group), stats };
    }).filter((category) => category.stats.total);
  });
  const statusLabels = { todo: [], doing: [], pending: [], done: [] };
  const groups = new Set([...MACHINE_TASK_GROUPS, ...MECHANICAL_DEPT_TASK_GROUPS]);
  for (const { key } of STATUS_OPTS) {
    const target = statusLabels[key === "closed" ? "done" : key];
    for (const group of groups) {
      const label = machineStatusLabel(key, group);
      if (!target.includes(label)) target.push(label);
    }
  }
  const progressNote = machineText("Tiến độ là trung bình % của tất cả công việc, làm tròn xuống. Report không gồm Spec & tài liệu, Họp & trao đổi và Nhật ký.",
    "Progress is the average % of all tasks, rounded down. Specs & documents, Meetings & discussion and the Journal are not included.");
  const estimatedNote = machineText(`* Ngày Tachiai dự tính, tính bằng ngày giao hàng trừ ${MACHINE_DEMO_DAYS_BEFORE_DELIVERY} ngày.`,
    `* Estimated Tachiai date: ${MACHINE_DEMO_DAYS_BEFORE_DELIVERY} days before delivery.`);
  const lateNote = machineText("Việc quá hạn: công việc chưa xong đã qua deadline. Máy trễ tiến độ: đã quá ngày giao, hoặc có công việc chưa xong đã quá hạn hay có hạn sau ngày giao.",
    "Overdue task: unfinished and past its deadline. Behind schedule: the delivery date has passed, or an unfinished task is overdue or due after the delivery date.");
  return {
    machines: reported, departments, categories, stats: total, statusLabels, withOverview,
    scope: departments.map((department) => department.label).join(machineText(" và ", " and ")),
    reportedAt: { date: today, time: `${pad2(now.getHours())}:${pad2(now.getMinutes())}` },
    notes: {
      overview: [progressNote, lateNote, ...(reported.some((machine) => machine.tachiai.estimated) ? [estimatedNote] : [])],
      machine: (machine) => [progressNote, ...(machine.tachiai.estimated ? [estimatedNote] : [])],
    },
  };
}

/* ===================== XUẤT FILE ===================== */
// Trang chủ: Report_<đơn hàng>_<ngày>. Bộ phận: Report_<bộ phận>_<đơn hàng>_<ngày>.
// <đơn hàng> là mã Tazmo khi report một máy, AllOrder khi report tất cả, hoặc số máy đã chọn, ví dụ 3Orders.
function reportFileName(report, deptId, all) {
  const plain = (value) => value.normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d").replaceAll("Đ", "D")
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "-").trim().replace(/\s+/g, "-");
  const words = plain(report.scope).split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join("");
  const orders = all ? "AllOrder" : report.machines.length === 1 ? plain(report.machines[0].sheetName) : report.machines.length + "Orders";
  return ["Report", ...(deptId ? [words] : []), orders, report.reportedAt.date.replaceAll("-", "")].join("_") + ".xlsx";
}

// deptId rỗng: report chung của hai bộ phận. all: report tất cả đơn hàng (chỉ dùng để đặt tên file). Trả về true khi đã tạo file.
async function exportReport(list, { deptId = "", single = false, all = false, button } = {}) {
  if (reportBusy || !list.length) return false;
  if (!hasPermission("data:export")) { alert(t("err_perm_export")); return false; }
  reportBusy = true;
  const label = button?.innerHTML;
  if (button) { button.disabled = true; button.textContent = machineText("Đang tạo file...", "Creating file..."); }
  try {
    // Nạp thư viện trước để dữ liệu và giờ report là lúc file được tạo.
    await loadReportLibraries();
    const report = buildReportData(list, deptId, !single);
    const blob = await buildReportFile(report);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = reportFileName(report, deptId, all);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    return true;
  } catch (error) {
    console.error(error);
    alert(machineText("Chưa tạo được file report. Tải lại trang rồi thử lại.", "The report could not be created. Reload the page and try again."));
    return false;
  } finally {
    reportBusy = false;
    if (button) { button.disabled = false; button.innerHTML = label; }
  }
}

function exportMachineReport(id, button) {
  const machine = machineById(id);
  if (!isDeptMachine(machine)) return;
  return exportReport([machine], { deptId: activeDeptId, single: true, button });
}

function renderDepartmentReportButton(dept) {
  if (!hasPermission("data:export")) return "";
  return `<button type="button" class="report-btn" aria-haspopup="dialog" data-dept="${escapeAttr(dept.id)}" onclick="openReportDialog(this.dataset.dept)"
    title="${machineText("Chọn máy để xuất report Excel", "Choose machines to export an Excel report")}">${ic("download")} Report</button>`;
}

function renderMachineReportButton(machine) {
  if (!hasPermission("data:export")) return "";
  return `<button type="button" class="report-btn" data-machine="${escapeAttr(machine.id)}" onclick="exportMachineReport(this.dataset.machine,this)"
    title="${machineText("Xuất report Excel của máy này", "Export an Excel report of this machine")}">${ic("download")} Report</button>`;
}

/* ===================== HỘP THOẠI CHỌN MÁY ===================== */
const REPORT_SCOPES = {
  active: ["Đang thực hiện", "In progress"],
  done: ["Đã xong", "Finished"],
  all: ["Tất cả", "All"],
};

// deptId rỗng: mở từ Trang chủ, report chung hai bộ phận. Có deptId: chỉ report công việc của bộ phận đó.
function openReportDialog(deptId = "") {
  if (!hasPermission("data:export")) { alert(t("err_perm_export")); return; }
  const all = deptMachines(electricalDepartment().id);
  // Trang bộ phận giữ thứ tự đang sắp xếp ở danh sách máy; Trang chủ xếp theo mã Tazmo.
  const list = deptId ? sortMachines(all, machineListProgress(departmentById(deptId), all)) : all.sort((a, b) => Number(!machineFaCode(a)) - Number(!machineFaCode(b)) ||
    machineCodeCollator.compare(machineFaCode(a), machineFaCode(b)) || machineCodeCollator.compare(a.name || "", b.name || ""));
  const departments = reportDepartments(deptId);
  const initialScope = deptId ? machineListTab : "active";
  const today = leaveToday();
  const summaries = new Map(list.map((machine) => [machine.id, reportMachine(machine, departments, today)]));
  const selected = new Set();
  const inScope = (machine, scope) => scope === "all" || machineListTabOf(machine) === scope;
  const count = (scope) => list.filter((machine) => inScope(machine, scope)).length;

  const dialog = document.createElement("dialog");
  dialog.className = deptId ? "report-dialog report-dialog-department" : "report-dialog";
  dialog.setAttribute("aria-labelledby", "report-dialog-title");
  dialog.innerHTML = `<form>
    <header>
      <h2 id="report-dialog-title">${deptId ? machineText(`Report tiến độ ${departments[0].label}`, `${departments[0].label} progress report`)
        : machineText("Report tiến độ thiết kế", "Design progress report")}</h2>
      <p>${deptId ? machineText(`Chọn máy cần report. File Excel chỉ gồm công việc của ${departments[0].label}.`,
        `Choose the machines to report. The Excel file only covers ${departments[0].label} tasks.`)
        : machineText("Chọn máy cần report. File Excel gồm tiến độ của cả Thiết kế điện và Thiết kế cơ khí.",
        "Choose the machines to report. The Excel file covers both Electrical and Mechanical design.")}</p>
      <button type="button" class="report-close" data-close aria-label="${machineText("Đóng", "Close")}">${ic("x")}</button>
    </header>
    <div class="report-filters">
      <label class="report-search">${ic("search")}<input type="search" autocomplete="off" autofocus
        placeholder="${machineText("Tìm mã Tazmo hoặc mã Facility", "Search Tazmo or Facility code")}"
        aria-label="${machineText("Tìm mã Tazmo hoặc mã Facility", "Search Tazmo or Facility code")}"></label>
      <div class="report-scopes" role="group" aria-label="${machineText("Phạm vi", "Scope")}">
        ${Object.entries(REPORT_SCOPES).map(([key, label]) => `<button type="button" data-scope="${key}" aria-pressed="${key === initialScope}">${machineText(...label)} <b>${count(key)}</b></button>`).join("")}
      </div>
    </div>
    <label class="report-all"><input type="checkbox"><span></span></label>
    <div class="report-machines">
      ${list.map((machine) => {
        const { status, stats } = summaries.get(machine.id);
        return `<label class="report-machine" data-machine="${escapeAttr(machine.id)}">
          <input type="checkbox" value="${escapeAttr(machine.id)}">
          <span class="report-code">${escapeHtml(machineFaCode(machine) || machineText("Chưa có mã", "No code"))}<small>${escapeHtml(machineFtCode(machine) || "—")}</small></span>
          <span class="report-name">${escapeHtml(machine.name || "—")}<small>${escapeHtml(machine.customer || "")}</small></span>
          <span class="report-status" style="color:#${status.color}">${status.label}</span>
          <span class="report-percent"><progress max="100" value="${stats.percent}" aria-label="${machineText("Tiến độ", "Progress")}"></progress>${stats.percent}%</span>
        </label>`;
      }).join("")}
      <p class="report-empty" role="status" hidden></p>
    </div>
    <footer>
      <button type="button" data-close>${machineText("Đóng", "Close")}</button>
      <button type="submit" class="report-submit"></button>
    </footer>
  </form>`;

  const form = dialog.querySelector("form");
  const search = dialog.querySelector(".report-search input");
  const selectAll = dialog.querySelector(".report-all input");
  const submit = dialog.querySelector(".report-submit");
  const empty = dialog.querySelector(".report-empty");
  const rows = [...dialog.querySelectorAll(".report-machine")];
  let scope = initialScope;
  let shown = [];
  const update = () => {
    const query = normalizeMachineSearch(search.value);
    shown = [];
    list.forEach((machine, index) => {
      const codes = normalizeMachineSearch(machineFaCode(machine) + "\n" + machineFtCode(machine));
      const visible = inScope(machine, scope) && codes.includes(query);
      rows[index].hidden = !visible;
      rows[index].querySelector("input").checked = selected.has(machine.id);
      if (visible) shown.push(machine.id);
    });
    const chosen = shown.filter((id) => selected.has(id)).length;
    selectAll.checked = shown.length > 0 && chosen === shown.length;
    selectAll.indeterminate = chosen > 0 && chosen < shown.length;
    selectAll.disabled = !shown.length;
    selectAll.nextElementSibling.textContent = query
      ? machineText(`Chọn ${shown.length} máy tìm thấy`, `Select ${shown.length} matching machines`)
      : machineText(`Chọn tất cả ${shown.length} máy`, `Select all ${shown.length} machines`);
    empty.hidden = shown.length > 0;
    empty.textContent = query ? machineText("Không có máy nào khớp mã này. Thử tab “Tất cả” hoặc mã khác.", "No machine matches this code. Try “All” or another code.")
      : machineText("Chưa có máy trong mục này.", "There are no machines here yet.");
    submit.disabled = !selected.size;
    submit.innerHTML = `${ic("download")} ${selected.size ? machineText(`Xuất report ${selected.size} máy`, `Export report of ${selected.size} machine${selected.size > 1 ? "s" : ""}`)
      : machineText("Chọn máy để xuất report", "Select machines to export")}`;
  };
  search.oninput = update;
  selectAll.onchange = () => {
    for (const id of shown) selectAll.checked ? selected.add(id) : selected.delete(id);
    update();
  };
  for (const row of rows) row.querySelector("input").onchange = ({ target }) => {
    target.checked ? selected.add(target.value) : selected.delete(target.value);
    update();
  };
  for (const button of dialog.querySelectorAll("[data-scope]")) button.onclick = () => {
    scope = button.dataset.scope;
    for (const item of dialog.querySelectorAll("[data-scope]")) item.setAttribute("aria-pressed", item === button);
    update();
  };
  for (const button of dialog.querySelectorAll("[data-close]")) button.onclick = () => dialog.close();
  form.onsubmit = async (event) => {
    event.preventDefault();
    // Máy có thể vừa bị người khác xóa trong lúc hộp thoại đang mở.
    const chosen = list.filter((machine) => selected.has(machine.id)).map((machine) => machineById(machine.id)).filter(Boolean);
    // Chọn đủ mọi máy của một mục (đang thực hiện, đã xong hoặc tất cả) là report tất cả; chỉ một máy thì vẫn đặt tên theo mã.
    const all = chosen.length > 1 && Object.keys(REPORT_SCOPES).some((key) =>
      count(key) === chosen.length && chosen.every((machine) => inScope(machine, key)));
    if (await exportReport(chosen, { deptId, all, button: submit })) dialog.close();
  };
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  update();
  dialog.showModal();
}
