/* =====================================================================
   14-report.js — Report tiến độ theo file mẫu của khách: ghép công việc vào dòng của mẫu, nút xuất và hộp thoại chọn máy
   Phần điền file Excel nằm ở 14-report-excel.js.
   ===================================================================== */

// Cuộc họp không tính vào tiến độ ở hộp thoại chọn máy, giống trang Tổng quan.
const REPORT_EXCLUDED_GROUPS = ["meetings"];
const REPORT_STATUS_COLORS = { quote: "6A4C93", doing: "1075BD", done: "2E8B57", late: "C0392B", empty: "7A8794" };
let reportBusy = false;

/* ===================== GHÉP CÔNG VIỆC VÀO DÒNG CỦA FILE MẪU ===================== */
// Các dòng của sheet báo cáo được điền từ web. Các dòng khác để trống cho người dùng nhập.
const REPORT_ROWS = {
  11: "全体配置図", 12: "各部位組立図", 13: "部品図", 14: "タイムチャート", 15: "配管系統図", 16: "ユーティリティー使用量", 17: "図面検討会",
  19: "電気回路図面", 20: "盤装図", 21: "電気購入部品リスト", 22: "電気ソフト図面",
  24: "機械加工部品", 25: "機械購入品", 26: "電気購入品", 27: "操作盤組込・製作",
  29: "機械組立", 30: "2次側配線", 31: "通電、I/Oチェック", 32: "手動デバッグ", 33: "メカ調整", 34: "試運転調整", 35: "立会検査",
  37: "出荷・輸送", 52: "完成図書",
};
const REPORT_TACHIAI_ROW = 35;
const REPORT_DELIVERY_ROW = 37;

// Tab có một mục report: mọi công việc trong tab vào cùng dòng. Tab có nhiều mục (Lắp ráp, Hàng mua, Test máy, Spec) theo reportRow của công việc có sẵn.
const REPORT_TAB_ROWS = {
  electrical: { mechanical: 20, electrical: 19, electricalList: 21, meetings: 17, shipping: 52 },
  mechanical: { drawingLayout: 11, drawing3d: 12, drawingDetail: 13, timeChart: 14, piping: 15, utility: 16, meetings: 17, shipping: 52 },
};
const reportTabRow = (deptId, tab) => REPORT_TAB_ROWS[isMechanicalDept(deptId) ? "mechanical" : "electrical"][tab] || 0;

// Trả về số dòng của mẫu, hoặc 0 khi công việc không vào report: chỉ những tab và công việc có sẵn đã khai báo mới được điền,
// công việc tự thêm trong tab có nhiều mục không được đoán theo tên.
function reportRowOf(task) {
  return machineDefaultTask(task)?.reportRow || reportTabRow(task.departmentId, machineTaskTab(task));
}

// Cùng một dòng có thể có công việc mẫu cũ của Thiết kế điện và công việc mẫu mới của Thiết kế cơ khí.
// Bên chưa nhập gì được bỏ qua để không kéo % xuống.
function reportRowTasks(items) {
  const isOld = (task) => !isMechanicalDept(task.departmentId) && Boolean(machineDefaultTask(task, MACHINE_OLD_DEFAULT_TASKS));
  const usedOld = items.some((task) => isOld(task) && !isUntouchedTask(task));
  const kept = items.filter((task) => !isUntouchedTask(task) ||
    !(isOld(task) || (usedOld && isMechanicalDept(task.departmentId) && machineDefaultTask(task))));
  return kept.length ? kept : items;
}

const reportDaysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);

// Ký hiệu theo chú thích của mẫu: ◎ sớm hơn kế hoạch, ○ đúng kế hoạch, △ trễ trong 1 tuần, × trễ hơn 1 tuần.
// Trễ tính từ deadline của việc chưa xong, hoặc từ ngày bắt đầu của việc chưa làm. Việc xong không tính trễ vì web không lưu ngày xong thực tế.
function reportSymbol(items, today) {
  const late = Math.max(0, ...items.filter((task) => !isTaskFinished(task)).flatMap((task) => [
    taskDueDate(task) ? reportDaysBetween(taskDueDate(task), today) : 0,
    task.startDate && !taskProgress(task) && task.status !== "doing" ? reportDaysBetween(task.startDate, today) : 0,
  ]));
  if (late) return late <= 7 ? "△" : "×";
  const { start, end } = reportDates(items);
  const finished = items.every(isTaskFinished);
  if (finished) return end && end > today ? "◎" : "○";
  if (!items.some((task) => taskProgress(task) || isTaskStarted(task))) return "";
  return start && start > today ? "◎" : "○";
}

function reportDates(items) {
  return { start: earliestStartDate(items), end: items.map(taskDueDate).filter(Boolean).sort().at(-1) || "" };
}

// Ngày giao hàng, và Tachiai khi máy chưa có công việc Tachiai: web không có %, nên chỉ ghi 100% khi máy đã xong.
const reportDateRow = (machine, date) => ({ start: date, end: date, symbol: "", percent: machine.completed ? 100 : null });

// Cột 問題点 lấy ghi chú của các công việc trong dòng. Dòng có nhiều công việc thì ghi tên công việc trước từng ghi chú.
function reportNotes(items) {
  // Hai bộ phận có công việc trùng tên trong cùng dòng thì ghi thêm bộ phận.
  const label = (task) => task.title + (items.some((other) => other !== task && other.title === task.title && other.departmentId !== task.departmentId)
    ? ` (${departmentById(task.departmentId)?.name || ""})` : "");
  return items.filter((task) => (task.notes || "").trim())
    .map((task) => (items.length > 1 ? `${label(task)}: ` : "") + task.notes.trim().replace(/\r\n?/g, "\n")).join("\n");
}

// Lấy công việc của cả hai bộ phận. Dòng thiếu ngày hoặc thiếu % được định dạng có điều kiện của file mẫu tô đỏ.
function reportMachineRows(machine, today) {
  const groups = {};
  for (const dept of reportDepartments()) {
    for (const task of deptTasks(dept.id)) {
      if (task.machineId !== machine.id || !isMachineProgressTask(machine, task)) continue;
      const row = reportRowOf(task);
      if (row) (groups[row] ||= []).push(task);
    }
  }
  const rows = {};
  // Tachiai dự tính không đưa vào report, vì khách chưa xác nhận ngày đó.
  if (!isQuoteMachine(machine)) {
    if (machine.machineTestDate) rows[REPORT_TACHIAI_ROW] = reportDateRow(machine, machine.machineTestDate);
    if (machine.deliveryDate) rows[REPORT_DELIVERY_ROW] = reportDateRow(machine, machine.deliveryDate);
  }
  for (const [row, all] of Object.entries(groups)) {
    // Công việc Tachiai chưa nhập ngày thì lấy ngày Tachiai của máy.
    const tachiai = Number(row) === REPORT_TACHIAI_ROW ? machine.machineTestDate || "" : "";
    const items = reportRowTasks(all).map((task) => tachiai
      ? { ...task, startDate: task.startDate || tachiai, deadline: taskDueDate(task) || tachiai } : task);
    rows[row] = { ...reportDates(items), symbol: reportSymbol(items, today), percent: machineProgress(items).percent, notes: reportNotes(items) };
  }
  return rows;
}

// Dòng của tab đang ẩn: để trống và không tô đỏ. Dòng còn tab khác đang hiện hoặc đã có số liệu thì vẫn như bình thường.
function reportUnusedRows(machine, rows) {
  const hidden = new Set();
  const shown = new Set(Object.keys(rows).map(Number));
  for (const dept of reportDepartments()) {
    const mechanical = isMechanicalDept(dept.id);
    const tabRows = [...Object.entries(REPORT_TAB_ROWS[mechanical ? "mechanical" : "electrical"]),
      ...(mechanical ? MECHANICAL_DEPT_DEFAULT_TASKS : MACHINE_DEFAULT_TASKS).map(({ group, reportRow }) => [group, reportRow])];
    for (const [tab, row] of tabRows) if (row) (isMachineTabHidden(machine, tab, dept.id) ? hidden : shown).add(row);
  }
  return [...hidden].filter((row) => !shown.has(row));
}

// Tên sheet là Số PO. Máy chưa có Số PO dùng mã Tazmo, rồi mã Facility, rồi tên máy.
// Excel giới hạn 31 ký tự, cấm []:*?/\ và không phân biệt hoa thường khi so trùng tên; chừa chỗ cho đuôi 工程表. Tên trùng được thêm (2), (3).
function nameReportSheets(list) {
  const limit = 31 - REPORT_GANTT_SUFFIX.length;
  const used = new Set();
  for (const machine of list) {
    const base = reportText(machine.poNumber || machine.tazmo || machine.facility || machine.name).replace(/[[\]:*?/\\\n\t]/g, "-").replaceAll("'", "’")
      .trim().slice(0, limit).trim() || "PO";
    let name = base;
    const names = () => [name, name + REPORT_GANTT_SUFFIX].map((text) => text.toLowerCase());
    for (let number = 2; names().some((text) => used.has(text)); number++) {
      const suffix = ` (${number})`;
      name = base.slice(0, limit - suffix.length) + suffix;
    }
    names().forEach((text) => used.add(text));
    machine.sheetName = name;
  }
}

function buildReportData(list) {
  const now = new Date();
  const today = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const machines = list.map((machine) => {
    const rows = reportMachineRows(machine, today);
    return { name: machine.name || "", poNumber: machine.poNumber || "", tazmo: machineFaCode(machine), facility: machineFtCode(machine),
      rows, unusedRows: reportUnusedRows(machine, rows) };
  });
  nameReportSheets(machines);
  return { machines, today };
}

/* ===================== TIẾN ĐỘ Ở HỘP THOẠI CHỌN MÁY ===================== */
function reportDepartments(deptId) {
  const list = [electricalDepartment(), mechanicalDepartment()].filter(Boolean);
  return deptId ? list.filter((dept) => dept.id === deptId) : list;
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

function reportMachineSummary(machine, departments) {
  const parts = departments.map((dept) => {
    const items = deptTasks(dept.id).filter((task) => task.machineId === machine.id && isMachineProgressTask(machine, task) &&
      !REPORT_EXCLUDED_GROUPS.includes(task.machineGroup));
    return { items, progress: machineDeliveryProgress(machine, items, dept.id) };
  });
  const status = reportMachineStatus(parts.map((part) => part.progress));
  return {
    status: { label: machineText(...MACHINE_SCHEDULE_STATUSES[status].label), color: REPORT_STATUS_COLORS[status] },
    percent: machineProgress(parts.flatMap((part) => part.items)).percent,
  };
}

/* ===================== XUẤT FILE ===================== */
// Xuất theo nhóm: Report_<tên nhóm>_<ngày>. Một máy: tên dự án. Còn lại: Report_All_<ngày>. Mỗi máy hai sheet.
function reportFileName({ machines, today }, groupName) {
  const clean = (value) => reportText(value).replace(/[<>:"/\\|?*\n\t]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 150).replace(/[. ]+$/, "");
  const date = today.replaceAll("-", "");
  if (groupName) return `Report_${clean(groupName)}_${date}.xlsx`;
  if (machines.length > 1) return `Report_All_${date}.xlsx`;
  return (clean(machines[0].name) || machines[0].sheetName) + ".xlsx";
}

// Trả về true khi đã tạo file.
async function exportReport(list, button, groupName = "") {
  if (reportBusy || !list.length) return false;
  if (!hasPermission("data:export")) { alert(t("err_perm_export")); return false; }
  reportBusy = true;
  const label = button?.innerHTML;
  if (button) { button.disabled = true; button.textContent = machineText("Đang tạo file...", "Creating file..."); }
  try {
    // Nạp thư viện trước để dữ liệu và giờ report là lúc file được tạo.
    await loadReportLibraries();
    const report = buildReportData(list);
    const blob = await buildReportFile(report);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = reportFileName(report, groupName);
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
  return exportReport([machine], button);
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

// deptId rỗng: mở từ Trang chủ. Có deptId: danh sách hiện tiến độ của bộ phận đó, còn file report luôn gồm cả hai bộ phận.
function openReportDialog(deptId = "") {
  if (!hasPermission("data:export")) { alert(t("err_perm_export")); return; }
  const all = deptMachines(electricalDepartment().id);
  // Trang bộ phận giữ thứ tự đang sắp xếp ở danh sách máy; Trang chủ xếp theo mã Tazmo.
  const sorted = deptId ? sortMachines(all, machineListProgress(departmentById(deptId), all)) : all.sort((a, b) => Number(!machineFaCode(a)) - Number(!machineFaCode(b)) ||
    machineCodeCollator.compare(machineFaCode(a), machineFaCode(b)) || machineCodeCollator.compare(a.name || "", b.name || ""));
  // Máy cùng tên nhóm nằm liền nhau dưới dòng tên nhóm, máy chưa có nhóm nằm cuối. Chưa máy nào có tên nhóm thì không có dòng nhóm.
  const groups = groupMachines(sorted).sort((a, b) => Number(!a.key) - Number(!b.key));
  const grouped = groups.some((group) => group.key);
  const groupName = (group) => group.name || machineText("Chưa có nhóm", "Ungrouped");
  // Các nhóm thu gọn khi mở hộp thoại để thấy hết tên nhóm. Khi đang tìm thì nhóm luôn sổ xuống.
  const openGroups = new Set();
  // Nhóm được chọn bằng ô của dòng nhóm: file mang tên nhóm kể cả khi nhóm chỉ có một máy.
  const pickedGroups = new Set();
  const list = groups.flatMap((group) => group.items);
  const departments = reportDepartments(deptId);
  const initialScope = deptId ? machineListTab : "active";
  const summaries = new Map(list.map((machine) => [machine.id, reportMachineSummary(machine, departments)]));
  const selected = new Set();
  const inScope = (machine, scope) => scope === "all" || machineListTabOf(machine) === scope;
  const count = (scope) => list.filter((machine) => inScope(machine, scope)).length;

  const dialog = document.createElement("dialog");
  dialog.className = deptId ? "report-dialog report-dialog-department" : "report-dialog";
  dialog.setAttribute("aria-labelledby", "report-dialog-title");
  dialog.innerHTML = `<form>
    <header>
      <h2 id="report-dialog-title">${machineText("Report tiến độ", "Progress report")}</h2>
      <p>${machineText("Chọn máy cần report. File theo mẫu của khách, gồm tiến độ của Thiết kế điện và Thiết kế cơ khí. Tên sheet lấy theo Số PO.",
        "Choose the machines to report. The file follows the customer template and covers Electrical and Mechanical design. Sheets are named after the PO number.")}</p>
      <button type="button" class="report-close" data-close aria-label="${machineText("Đóng", "Close")}">${ic("x")}</button>
    </header>
    <div class="report-filters">
      <label class="report-search">${ic("search")}<input type="search" autocomplete="off" autofocus
        placeholder="${machineText("Tìm mã Tazmo, mã Facility hoặc tên nhóm", "Search Tazmo code, Facility code or group")}"
        aria-label="${machineText("Tìm mã Tazmo, mã Facility hoặc tên nhóm", "Search Tazmo code, Facility code or group")}"></label>
      <div class="report-scopes" role="group" aria-label="${machineText("Phạm vi", "Scope")}">
        ${Object.entries(REPORT_SCOPES).map(([key, label]) => `<button type="button" data-scope="${key}" aria-pressed="${key === initialScope}">${machineText(...label)} <b>${count(key)}</b></button>`).join("")}
      </div>
    </div>
    <label class="report-all"><input type="checkbox"><span></span></label>
    <div class="report-machines">
      ${groups.map((group, index) => `<section>
        ${grouped ? `<div class="report-group" data-group="${index}"><input type="checkbox" aria-label="${machineText("Chọn nhóm", "Select group")} ${escapeAttr(groupName(group))}"><button type="button"><strong>${escapeHtml(groupName(group))}</strong><span></span></button></div>` : ""}
        ${group.items.map((machine) => {
          const { status, percent } = summaries.get(machine.id);
          return `<label class="report-machine" data-machine="${escapeAttr(machine.id)}">
            <input type="checkbox" value="${escapeAttr(machine.id)}">
            <span class="report-code">${escapeHtml(machineFaCode(machine) || machineText("Chưa có mã", "No code"))}<small>${escapeHtml(machineFtCode(machine) || "—")}</small></span>
            <span class="report-name">${escapeHtml(machine.name || "—")}<small>${escapeHtml([machine.poNumber ? "PO: " + machine.poNumber : machineText("Chưa có Số PO", "No PO number"), machine.customer].filter(Boolean).join(", "))}</small></span>
            <span class="report-status" style="color:#${status.color}">${status.label}</span>
            <span class="report-percent"><progress max="100" value="${percent}" aria-label="${machineText("Tiến độ", "Progress")}"></progress>${percent}%</span>
          </label>`;
        }).join("")}
      </section>`).join("")}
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
  const groupRows = [...dialog.querySelectorAll(".report-group")];
  let scope = initialScope;
  let shown = [];
  const shownInGroup = (row) => groups[row.dataset.group].items.map((machine) => machine.id).filter((id) => shown.includes(id));
  const setCheckbox = (input, ids) => {
    const chosen = ids.filter((id) => selected.has(id)).length;
    input.checked = ids.length > 0 && chosen === ids.length;
    input.indeterminate = chosen > 0 && chosen < ids.length;
  };
  const toggleAll = (input, ids) => {
    for (const id of ids) input.checked ? selected.add(id) : selected.delete(id);
    update();
  };
  const update = () => {
    const query = normalizeMachineSearch(search.value);
    shown = [];
    list.forEach((machine, index) => {
      const codes = normalizeMachineSearch([machineFaCode(machine), machineFtCode(machine), machine.groupName || ""].join("\n"));
      const visible = inScope(machine, scope) && codes.includes(query);
      rows[index].hidden = !visible || (grouped && !query && !openGroups.has(groups.find((group) => group.items.includes(machine))));
      rows[index].querySelector("input").checked = selected.has(machine.id);
      if (visible) shown.push(machine.id);
    });
    for (const row of groupRows) {
      const ids = shownInGroup(row);
      row.hidden = !ids.length;
      setCheckbox(row.querySelector("input"), ids);
      const chosen = ids.filter((id) => selected.has(id)).length;
      row.querySelector("button").setAttribute("aria-expanded", Boolean(query) || openGroups.has(groups[row.dataset.group]));
      row.querySelector("span").textContent = machineText(`${ids.length} máy`, `${ids.length} machine${ids.length > 1 ? "s" : ""}`) +
        (chosen ? machineText(`, đã chọn ${chosen}`, `, ${chosen} selected`) : "");
    }
    setCheckbox(selectAll, shown);
    selectAll.disabled = !shown.length;
    selectAll.nextElementSibling.textContent = query
      ? machineText(`Chọn ${shown.length} máy tìm thấy`, `Select ${shown.length} matching machines`)
      : machineText(`Chọn tất cả ${shown.length} máy`, `Select all ${shown.length} machines`);
    empty.hidden = shown.length > 0;
    empty.textContent = query ? machineText("Không có máy nào khớp mã hoặc tên nhóm này. Thử tab “Tất cả” hoặc từ khác.", "No machine matches this code or group. Try “All” or another search.")
      : machineText("Chưa có máy trong mục này.", "There are no machines here yet.");
    submit.disabled = !selected.size;
    submit.innerHTML = `${ic("download")} ${selected.size ? machineText(`Xuất report ${selected.size} máy`, `Export report of ${selected.size} machine${selected.size > 1 ? "s" : ""}`)
      : machineText("Chọn máy để xuất report", "Select machines to export")}`;
  };
  search.oninput = update;
  selectAll.onchange = () => toggleAll(selectAll, shown);
  for (const row of groupRows) {
    row.querySelector("input").onchange = ({ target }) => {
      const group = groups[row.dataset.group];
      target.checked ? pickedGroups.add(group) : pickedGroups.delete(group);
      toggleAll(target, shownInGroup(row));
    };
    row.querySelector("button").onclick = () => {
      if (normalizeMachineSearch(search.value)) return;
      const group = groups[row.dataset.group];
      if (!openGroups.delete(group)) openGroups.add(group);
      update();
    };
  }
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
    // Mọi máy đã chọn cùng một nhóm thì file mang tên nhóm. Chọn riêng một máy thì vẫn theo tên máy.
    const used = groups.filter((group) => group.items.some((machine) => selected.has(machine.id)));
    const byGroup = used.length === 1 && used[0].key && (chosen.length > 1 || pickedGroups.has(used[0]));
    if (await exportReport(chosen, submit, byGroup ? used[0].name : "")) dialog.close();
  };
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  update();
  dialog.showModal();
}
