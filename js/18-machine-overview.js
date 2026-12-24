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
  const icons = { mechanical: "cog", electrical: "lightning", mechanicalLR: "grid", electricalLR: "lightning",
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

function viewMachineTasks() {
  filterId = null;
  taskSummaryFilter = "total";
  taskMachineFilter = selectedMachineId;
  setDeptTab("tasks");
}

function earliestStartDate(tasks) {
  return tasks.map(task => task.startDate).filter(Boolean).sort()[0] || "";
}

function isTaskStarted(task) {
  return task.status === "doing" || isTaskFinished(task);
}

// Vị trí của máy trên timeline, tính theo số thứ tự mốc:
// 0 báo giá, 1 nhận đơn hàng, 2 bắt đầu, 3 test máy, 4 xuất hàng.
// "Bắt đầu" và "Test Máy" chỉ tính là đã tới khi có công việc "Đang làm" trở lên; ngày chỉ là dự kiến.
// Từ "Bắt đầu", vị trí chạy theo % tiến độ tổng thể nhưng dừng trước "Test Máy" khi chưa bắt đầu test.
// Từ "Test Máy", vị trí chạy theo % công việc test và hồ sơ xuất máy, chỉ tới "Xuất hàng" khi mọi việc đã xong.
function machineTimelinePosition({ quoting, started, testing, overall, finalTasks }) {
  if (quoting) return 0;
  if (overall.status === "done") return 4;
  if (testing) return 3 + Math.min(machineProgress(finalTasks).percent / 100, 0.95);
  return started ? 2 + Math.min(overall.percent / 100, 0.95) : 1;
}

function renderMachineOverview(machine, items, groupItems, canEdit, hiddenCount) {
  const quoting = isQuoteMachine(machine);
  const quoteLabel = machineText(...MACHINE_QUOTE_LABEL);
  const groups = quoting ? Object.keys(MACHINE_QUOTE_GROUPS) : MACHINE_PROGRESS_GROUPS.filter(key => key !== "other" || groupItems(key).length);
  const tasks = groups.flatMap(groupItems);
  const overall = machineDeliveryProgress(machine, tasks);
  const start = quoting ? "" : earliestStartDate(tasks);
  const testDate = quoting ? "" : machine.machineTestDate || earliestStartDate(groupItems("testing"));
  const position = machineTimelinePosition({ quoting, overall,
    started: tasks.some(isTaskStarted), testing: groupItems("testing").some(isTaskStarted),
    finalTasks: [...groupItems("testing"), ...groupItems("shipping")] });
  const info = [
    [machineText("Tên dự án", "Project name"), machine.name],
    [machineText("Khách hàng", "Customer"), machine.customer],
    [machineText("Mã quản lý Tazmo", "Tazmo management code"), machineFtCode(machine)],
    [machineText("Mã quản lý Facility", "Facility management code"), machineFaCode(machine)],
    [machineText("Số lượng máy", "Quantity"), machine.quantity ?? 1],
    [machineText("Trạng thái dự án", "Project status"), machineText(...MACHINE_SCHEDULE_STATUSES[overall.status].label)],
    ["Option", machineOptions(machine).join(", ")],
    [machineText("Tên nhóm", "Group name"), machine.groupName],
  ];
  const milestones = [
    [quoteLabel, machine.quoteDate],
    [machineText("Nhận đơn hàng", "Order received"), machine.orderReceivedDate],
    [machineText("Bắt đầu", "Start"), start],
    [machineText("Test Máy", "Machine test"), testDate],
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
        <h3>${ic("grid")} ${machineText("Thông tin dự án","Project information")}</h3>
        <div class="mo-info">
          <img class="mo-art" src="assets/tazmo-machine.jpg" alt="${machineText("Máy TAZMO", "TAZMO machine")}">
          <dl>${info.map(([label,value]) => `<div><dt>${label}</dt><dd>${escapeHtml(String(value || "—"))}</dd></div>`).join("")}</dl>
        </div>
      </section>
      <section class="mo-time">
        <h3>${ic("calendar")} ${machineText("Thời gian dự án","Project timeline")} ${renderMachineScheduleBadge(overall.status)}</h3>
        <div class="mo-milestones">${milestones.map(([label,date,text],index) => `<div class="${position >= index ? "reached" : ""}" style="--fill:${Math.max(0, Math.min(1, position - index + 1))}">
          <i></i><strong>${label}</strong>${text || fmtDate(date)}</div>`).join("")}</div>
        <div class="mo-bottom">
          <div><strong>${quoting ? machineText("Tiến độ thiết kế báo giá","Quotation design progress") : machineText("Tiến độ tổng thể","Overall progress")}</strong>${overviewBar(overall.percent)}</div>
          <b class="${overall.pastDelivery && overall.remaining ? "late" : ""}">${ic("calendar")} ${quoting ? quoteLabel : overall.status === "done" ? t("stat_completed") : overviewDays(machine.deliveryDate)}</b>
          ${canEdit ? `<button class="machine-edit-btn" onclick="editingMachine=!editingMachine;render()">Edit</button>` : ""}
        </div>
        ${quoting && hiddenCount ? `<p class="machine-meta">${machineText(
          `${hiddenCount} công việc khác của máy sẽ hiển thị khi có mã quản lý Tazmo hoặc mã quản lý Facility.`,
          `${hiddenCount} other tasks will appear once a Tazmo or Facility management code is entered.`)}</p>` : ""}
      </section>
    </div>
    ${editingMachine && canEdit ? renderWorkspaceMachineForm(machine) : ""}
    <section class="mo-stats">${[total,...stats].map(stat => `<div style="--tone:var(--${stat.color})">
      ${ic(stat.icon)}<span>${stat.label}</span><b>${stat.value}</b></div>`).join("")}</section>
    <div class="mo-main">
      <section>
        <h3>${ic("list")} ${machineText("Tiến độ theo hạng mục","Progress by category")}</h3>
        <div class="table-wrap"><table><thead><tr>${headings.map(label => `<th>${label}</th>`).join("")}</tr></thead>
          <tbody>${groups.map(group => overviewCategory(group,groupItems(group))).join("")}</tbody></table></div>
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
