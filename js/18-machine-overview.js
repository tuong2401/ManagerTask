function overviewDays(date) {
  if (!date) return "—";
  const days = Math.round((Date.parse(date) - Date.parse(leaveToday())) / 86400000);
  if (!days) return machineText("Hôm nay", "Today");
  return days < 0 ? machineText(`Trễ ${-days} ngày`, `${-days} days late`)
    : machineText(`Còn ${days} ngày`, `${days} days left`);
}

function overviewBar(percent) {
  return `<div class="overview-bar"><progress max="100" value="${percent}"></progress><b>${percent}%</b></div>`;
}

function overviewCategory(group, tasks) {
  const progress = machineProgress(tasks);
  const start = tasks.map(task => task.startDate).filter(Boolean).sort()[0];
  const due = tasks.map(taskDueDate).filter(Boolean).sort().at(-1);
  const icons = { drawingLayout: "grid", drawing3d: "cog", drawingDetail: "pencil", timeChart: "calendar", piping: "grid", utility: "list", electricalList: "list", spec: "clipboard", mechanical: "cog", electrical: "lightning", mechanicalLR: "grid", electricalLR: "lightning",
    quoteMechanical: "cog", quoteElectrical: "lightning", quotation: "clipboard",
    purchasing: "folder", testing: "wrench", shipping: "clipboard", other: "list" };
  let status = "todo";
  if (progress.late) status = "overdue";
  else if (progress.total && progress.done === progress.total) status = "done";
  else if (progress.doing || progress.done || progress.percent) status = "doing";
  else if (tasks.some(task => task.status === "pending")) status = "pending";
  return `<tr data-group="${group}" onclick="setMachineDetailTab(this.dataset.group)">
    <td><button type="button">${icons[group] === "lightning" ? "⚡" : ic(icons[group])} ${machineGroupLabel(group)}</button></td>
    <td>${fmtDate(start)}</td><td>${fmtDate(due)}</td>
    <td>${overviewBar(progress.percent)}</td>
    <td>${progress.done} / ${progress.total}</td>
    <td><span class="overview-status ${status}">${status === "overdue" ? t("overdue") : statusInfo(status).label}</span></td>
  </tr>`;
}

// Danh sách hàng thiếu không có công việc: tiến độ là tỷ lệ mục đã đủ hàng, bảng không có mục nào nghĩa là không thiếu hàng.
function overviewShortage(machine) {
  const { total, enough, percent, status } = shortageProgress(machineShortages(machine));
  return `<tr data-group="${SHORTAGE_LIST_KEY}" onclick="setMachineDetailTab(this.dataset.group)">
    <td><button type="button">${ic("alert")} ${machineGroupLabel(SHORTAGE_LIST_KEY)}</button></td>
    <td>—</td><td>—</td>
    <td>${total ? overviewBar(percent) : "—"}</td>
    <td>${total ? `${enough} / ${total}` : "—"}</td>
    <td><span class="overview-status ${status === "missing" ? "missing" : "done"}">${machineText(...SHORTAGE_STATUSES[status].label)}</span></td>
  </tr>`;
}

function viewMachineTasks() {
  filterId = null;
  taskSummaryFilter = "total";
  taskMachineFilter = selectedMachineId;
  taskSearchQuery = "";
  setDeptTab("tasks");
}

function earliestStartDate(tasks) {
  return tasks.map(task => task.startDate).filter(Boolean).sort()[0] || "";
}

function isTaskStarted(task) {
  return task.status === "doing" || isTaskFinished(task);
}

// Các tab bản vẽ dùng để xét mốc "Xuất bản vẽ" của từng bộ phận.
const DRAWING_GROUPS = {
  electrical: ["mechanical", "electrical"],
  mechanical: ["drawingLayout", "drawing3d", "drawingDetail"],
};

// Vị trí của máy trên timeline, tính theo số thứ tự mốc:
// 0 báo giá, 1 nhận đơn hàng, 2 bắt đầu, 3 chốt thiết kế, 4 xuất bản vẽ, 5 Tachiai, 6 xuất hàng.
// "Bắt đầu" chỉ tính là đã tới khi có công việc "Đang làm" trở lên; ngày chỉ là dự kiến.
// "Chốt thiết kế" tới khi máy đã bắt đầu và đã tới ngày chốt, hoặc khi đã xuất bản vẽ.
// "Xuất bản vẽ" tới khi mọi công việc bản vẽ đã xong.
// "Tachiai" là ngày khách hàng tới xem chạy máy: chỉ tới khi đã tới ngày đó và xong mọi công việc trước Tachiai.
// Từ "Bắt đầu" tới "Tachiai", vị trí chạy theo % các công việc trước Tachiai nhưng luôn dừng trước mốc chưa tới.
// Từ "Tachiai", vị trí chạy theo % hồ sơ xuất máy, chỉ tới "Xuất hàng" khi mọi việc đã xong.
function machineTimelinePosition({ quoting, started, designFixedDate, drawingTasks, overall, shippingTasks }) {
  if (quoting) return 0;
  const { demo } = overall;
  // Ngày tạm tính không giữ lại máy đã xong hết công việc.
  if (overall.status === "done" && (demo.estimated || !(demo.days > 0))) return 6;
  if (demo.reached) return 5 + Math.min(machineProgress(shippingTasks).percent / 100, 0.95);
  if (!started) return 1;
  const issued = drawingTasks.length > 0 && drawingTasks.every(isTaskFinished);
  const reached = issued ? 4 : designFixedDate && designFixedDate <= leaveToday() ? 3 : 2;
  return Math.max(reached, Math.min(2 + 3 * demo.percent / 100, reached + 0.95));
}

// Đếm ngược tới ngày Tachiai; sau Tachiai chỉ còn đóng gói nên không đếm nữa.
function machineCountdownText(overall) {
  const { demo } = overall;
  if (overall.status === "quote") return machineText(...MACHINE_QUOTE_LABEL);
  if (overall.status === "done") return t("stat_completed");
  if (overall.untracked && demo.days < 0) return machineText(...MACHINE_SCHEDULE_STATUSES.empty.label);
  if (demo.reached && demo.days < 0) return machineText("Đã Tachiai", "Tachiai done");
  return overviewDays(demo.date);
}

function machineCountdownTitle({ date, estimated }) {
  if (!date) return "";
  return estimated
    ? machineText(`Tính tới ngày Tachiai dự tính ${fmtDate(date)} (trước ngày xuất hàng ${MACHINE_DEMO_DAYS_BEFORE_DELIVERY} ngày)`,
      `Until the estimated Tachiai date ${fmtDate(date)} (${MACHINE_DEMO_DAYS_BEFORE_DELIVERY} days before shipping)`)
    : machineText(`Tính tới ngày Tachiai ${fmtDate(date)}`, `Until the Tachiai date ${fmtDate(date)}`);
}

function renderMachineOverview(machine, items, tabItems, canEdit) {
  // Tab đang ẩn là phần không dùng nên không có trong Tổng quan.
  const isShown = (key) => !isMachineTabHidden(machine, key);
  const groupItems = (key) => isShown(key) ? tabItems(key) : [];
  const quoting = isQuoteMachine(machine);
  const quoteLabel = machineText(...MACHINE_QUOTE_LABEL);
  const mechanical = isMechanicalDept();
  const categories = quoting && !mechanical ? Object.keys(MACHINE_QUOTE_GROUPS)
    : machineTaskGroups(machine).filter(key => key !== "meetings" && (key !== "other" || groupItems(key).length));
  const groups = categories.filter(isShown);
  const tasks = groups.flatMap(groupItems);
  const overall = machineDeliveryProgress(machine, tasks, activeDeptId);
  const start = quoting ? "" : earliestStartDate(tasks);
  const position = machineTimelinePosition({ quoting, overall,
    started: tasks.some(isTaskStarted), designFixedDate: machine.designFixedDate,
    drawingTasks: DRAWING_GROUPS[mechanical ? "mechanical" : "electrical"].flatMap(groupItems),
    shippingTasks: groupItems("shipping") });
  const info = [
    [machineText("Tên đơn hàng", "Order name"), machine.name],
    [machineText("Khách hàng", "Customer"), machine.customer],
    [machineText("Quản lý chính", "Main manager"), machine.manager],
    [machineText("Mã quản lý Tazmo", "Tazmo management code"), machineFaCode(machine)],
    [machineText("Mã quản lý Facility", "Facility management code"), machineFtCode(machine)],
    [machineText("Số PO", "PO number"), machine.poNumber],
    ["Model", machine.model],
    [machineText("Số lượng máy", "Quantity"), machine.quantity ?? 1],
    [machineText("Trạng thái đơn hàng", "Order status"), machineText(...MACHINE_SCHEDULE_STATUSES[overall.status].label)],
    [machineText("Độ ưu tiên", "Priority"), machinePriorityLabel(machine.priority)],
    ["Option", machineOptions(machine).join(", ")],
    [machineText("Tên nhóm", "Group name"), machine.groupName],
  ];
  const milestones = [
    [quoteLabel, machine.quoteDate],
    [machineText("Nhận đơn hàng", "Order received"), machine.orderReceivedDate],
    [machineText("Bắt đầu", "Start"), start],
    [machineText("Chốt thiết kế", "Design finalized"), machine.designFixedDate],
    [machineText("Xuất bản vẽ", "Drawings issued"), machine.drawingIssueDate],
    ["Tachiai", overall.demo.date,
      overall.demo.estimated && `${fmtDate(overall.demo.date)}<small>(${machineText("dự tính", "estimated")})</small>`],
    [machineText("Ngày Xuất Hàng", "Shipping date"), quoting ? "" : machine.deliveryDate, quoting && quoteLabel],
  ];
  const open = tasks.filter(task => !isTaskFinished(task));
  const upcoming = open.filter(task => taskDueDate(task) && !isOverdue(task))
    .sort((a,b) => taskDueDate(a).localeCompare(taskDueDate(b))).slice(0,3);
  const overdue = open.filter(isOverdue);
  const meeting = groupItems("meetings").filter(task => !isTaskFinished(task) && task.startDate >= leaveToday())
    .sort((a,b) => a.startDate.localeCompare(b.startDate))[0];
  const stats = [
    {label:t("stat_completed"), value:overall.done, color:"green", icon:"check"},
    {label:t("stat_in_progress"), value:open.filter(task => !isOverdue(task) && task.status === "doing").length, color:"blue", icon:"cog"},
    {label:machineText("Chưa bắt đầu","Not started"), value:open.filter(task => !isOverdue(task) && task.status === "todo").length, color:"border-strong", icon:"list"},
    {label:t("stat_overdue"), value:overdue.length, color:"red", icon:"alert"},
  ];
  const waiting = tasks.length - stats.reduce((total, stat) => total + stat.value, 0);
  if (waiting) stats.push({label:statusInfo("pending").label, value:waiting, color:"amber", icon:"calendar"});
  const total = {label:machineText("Tổng công việc","Total tasks"),value:tasks.length,color:"blue",icon:"clipboard"};
  const headings = [machineText("Hạng mục","Category"),t("excel_col_start"),t("col_deadline"),
    machineText("Tiến độ","Progress"),machineText("Hoàn thành / Tổng","Done / Total"),t("col_status")];
  return `<div class="mo">
    <div class="mo-top">
      <section>
        <div class="mo-head">
          <h3>${ic("grid")} ${machineText("Thông tin đơn hàng","Order information")}</h3>
          ${canEdit ? `<button type="button" class="machine-edit-btn" aria-haspopup="dialog" onclick="openMachineEditDialog()">${ic("pencil")}<span>${machineText("Sửa thông tin đơn hàng", "Edit order information")}</span></button>` : ""}
        </div>
        <div class="mo-info">
          <img class="mo-art" src="assets/tazmo-machine.jpg" alt="${machineText("Máy TAZMO", "TAZMO machine")}">
          <dl>${info.map(([label,value]) => `<div><dt>${label}</dt><dd>${escapeHtml(String(value || "—"))}</dd></div>`).join("")}</dl>
        </div>
      </section>
      <section class="mo-time">
        <h3>${ic("calendar")} ${machineText("Thời gian đơn hàng","Order timeline")} ${renderMachineScheduleBadge(overall.status)}</h3>
        <div class="mo-milestones">${milestones.map(([label,date,text],index) => `<div class="${position >= index ? "reached" : ""}" style="--fill:${Math.max(0, Math.min(1, position - index + 1))}">
          <i></i><strong>${label}</strong><span>${text || fmtDate(date)}</span></div>`).join("")}</div>
        ${renderMachineDemoWarning(overall.demo)}
        <div class="mo-bottom">
          <div><strong>${quoting && !mechanical ? machineText("Tiến độ thiết kế báo giá","Quotation design progress") : machineText("Tiến độ tổng thể","Overall progress")}</strong>${overviewBar(overall.percent)}</div>
          <b class="${overall.demo.days < 0 && overall.demo.warning ? "late" : ""}" title="${machineCountdownTitle(overall.demo)}">${ic("calendar")} ${machineCountdownText(overall)}</b>
        </div>
      </section>
    </div>
    <section class="mo-stats">${[total,...stats].map(stat => `<div style="--tone:var(--${stat.color})">
      ${ic(stat.icon)}<span>${stat.label}</span><b>${stat.value}</b></div>`).join("")}${renderMachineReportButton(machine)}</section>
    <div class="mo-main">
      <section>
        <h3>${ic("list")} ${machineText("Tiến độ theo hạng mục","Progress by category")}</h3>
        <div class="table-wrap"><table><thead><tr>${headings.map(label => `<th>${label}</th>`).join("")}</tr></thead>
          <tbody>${categories.map(group => (isShown(group) ? overviewCategory(group,groupItems(group)) : "") + (group === "purchasing" && isShown(SHORTAGE_LIST_KEY) ? overviewShortage(machine) : "")).join("")}</tbody></table></div>
      </section>
      <aside>
        <section><h3>${ic("grid")} ${machineText("Tổng quan tiến độ","Progress overview")}</h3>
          <div class="mo-chart">${buildDonut(stats,{size:170,thickness:22,centerLabel:String(tasks.length),centerSub:machineText("công việc","tasks")})}
            <div>${stats.map(stat => `<p><i style="background:var(--${stat.color})"></i>${stat.label}
              <b>${stat.value} (${tasks.length ? Math.round(stat.value*100/tasks.length) : 0}%)</b></p>`).join("")}</div>
          </div>
        </section>
        <section class="mo-due">
          <h3>${ic("calendar")} ${machineText("Công việc sắp đến hạn","Upcoming tasks")} (${upcoming.length})</h3>
          ${upcoming.length ? upcoming.map(task => `<div>${projectTaskTitle(task)}<time>${fmtDate(taskDueDate(task))}</time><b>${overviewDays(taskDueDate(task))}</b></div>`).join("") :
            `<p>${machineText("Chưa có công việc sắp đến hạn.","No upcoming tasks.")}</p>`}
          ${overdue.length ? `<h4>${t("overdue")} (${overdue.length})</h4>${overdue.map(task => `<div>${projectTaskTitle(task)}<b>${overviewDays(taskDueDate(task))}</b></div>`).join("")}` : ""}
          ${meeting ? `<div>${machineGroupLabel("meetings")} · ${fmtDate(meeting.startDate)} ${projectTaskTitle(meeting)}</div>` : ""}
          <button type="button" onclick="viewMachineTasks()">${machineText("Xem tất cả","View all")} →</button>
        </section>
      </aside>
    </div>
  </div>`;
}
