/* =====================================================================
   11-calendar.js — Lịch đi làm của nhân viên
   
   ===================================================================== */

/* ===================== CALENDAR (Lịch đi làm) ===================== */
function setCalEmp(id) { calEmpId = id; render(); }
function calPrevMonth() { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1); render(); }
function calNextMonth() { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1); render(); }
function calThisMonth() { calMonth = new Date(); render(); }

function leaveCoversWeekday(leave) {
  const end = new Date(leave.toDate + "T00:00:00");
  for (const day = new Date(leave.fromDate + "T00:00:00"); day <= end; day.setDate(day.getDate() + 1)) {
    if (day.getDay() % 6) return true;
  }
  return false;
}

// Đơn nghỉ của nhân viên trong một ngày, ưu tiên đơn đã duyệt. T7, CN nằm giữa kỳ nghỉ vẫn là ngày nghỉ tuần;
// chỉ tính là nghỉ phép khi đơn xin nghỉ riêng T7, CN.
function leaveOnDate(empId, dateStr, weekend) {
  const matches = leaveRequests.filter((l) => l.employeeId === empId && l.status !== "rejected" &&
    l.fromDate && l.toDate && dateStr >= l.fromDate && dateStr <= l.toDate &&
    !(weekend && leaveCoversWeekday(l)));
  return matches.find((l) => l.status === "approved") || matches[0] || null;
}

function buildCalendar(empId, monthDate) {
  const year = monthDate.getFullYear(), month = monthDate.getMonth();
  const firstDow = (new Date(year, month, 1).getDay() + 6) % 7; // T2 = 0
  const todayStr = leaveToday();
  const counts = { working: 0, annual: 0, other: 0, pending: 0, weekend: 0 };
  let cells = t("cal_days").map((name, dow) => `<div class="cal-dow ${["sat", "sun"][dow - 5] || ""}">${name}</div>`).join("");
  // Luôn vẽ đủ 6 tuần để khung lịch không đổi chiều cao khi chuyển tháng.
  for (let index = 0; index < 42; index++) {
    const date = new Date(year, month, 1 - firstDow + index);
    const dow = index % 7;
    const weekend = dow >= 5;
    const cls = ["cal-cell"];
    if (weekend) cls.push("weekend", dow === 5 ? "sat" : "sun");
    if (date.getMonth() !== month) {
      cells += `<div class="${cls.join(" ")} outside" aria-hidden="true"><span class="cal-num">${date.getDate()}</span></div>`;
      continue;
    }
    const dateStr = `${year}-${pad2(month + 1)}-${pad2(date.getDate())}`;
    const leave = leaveOnDate(empId, dateStr, weekend);
    let label = "";
    let title = weekend ? t("calendar_weekend") : t("calendar_working");
    if (leave) {
      const details = leave.formDetails || {};
      const type = Object.hasOwn(LEAVE_TYPES, details.leaveType) ? details.leaveType : "annual";
      const kind = type === "annual" ? "annual" : "other";
      const pending = leave.status !== "approved";
      // Đơn nghỉ nửa ngày hoặc vài giờ: phần còn lại vẫn là ngày làm việc.
      const part = leave.fromDate === leave.toDate && details.dayCount > 0 && details.dayCount < 1 ? details.dayCount : 1;
      counts[pending ? "pending" : kind] += part;
      if (!weekend) counts.working += 1 - part;
      cls.push("leave", kind);
      if (pending) cls.push("pending");
      label = machineText(...LEAVE_TYPES[type]) +
        (part < 1 ? ` · ${calendarCount(part)} ${machineText("ngày", "days")}` : "");
      title = label + (pending ? ` · ${t("leave_status_" + leave.status)}` : "");
    } else {
      counts[weekend ? "weekend" : "working"]++;
    }
    if (dateStr === todayStr) {
      cls.push("today");
      title += ` · ${t("calendar_today")}`;
    }
    cells += `<div class="${cls.join(" ")}" title="${escapeAttr(title)}"><span class="cal-num">${date.getDate()}</span>${
      label ? `<span class="cal-label">${label}</span>` : ""}</div>`;
  }
  return { grid: `<div class="cal-grid">${cells}</div>`, counts };
}

function calendarCount(value) {
  return value.toLocaleString(currentLang === "en" ? "en-US" : "vi-VN", { maximumFractionDigits: 2 });
}

function renderAttendanceCard(emps) {
  const heading = `${ic("calendar")} <span class="cal-title">${t("card_attendance_cal")}</span>`;
  if (!emps.length) {
    return `<div class="dash-card attendance-card">
      <div class="dash-card-head">${heading}</div>
      <div class="empty-dash">${t("empty_calendar")}</div>
    </div>`;
  }
  const monthLabel = calMonth.toLocaleDateString(currentLang === "en" ? "en-US" : "vi-VN", { month: "long", year: "numeric" });
  const { grid, counts } = buildCalendar(calEmpId, calMonth);
  const legend = [
    ["annual", machineText(...LEAVE_TYPES.annual)],
    ["other", t("calendar_other_leave")],
    ["pending", t("leave_status_pending")],
    ["weekend", t("calendar_weekend")],
    ["working", t("calendar_working")],
  ];
  return `<div class="dash-card attendance-card">
    <div class="dash-card-head">${heading}
      <div class="cal-controls">
        <select onchange="setCalEmp(this.value)" aria-label="${t("select_emp")}">
          ${emps.map((e) => `<option value="${escapeAttr(e.id)}" ${calEmpId === e.id ? "selected" : ""}>${escapeHtml(e.name)}</option>`).join("")}
        </select>
        <div class="cal-nav">
          <button type="button" class="cal-nav-btn" onclick="calPrevMonth()" aria-label="${t("calendar_prev")}">‹</button>
          <span class="cal-month-label" aria-live="polite">${escapeHtml(monthLabel)}</span>
          <button type="button" class="cal-nav-btn" onclick="calNextMonth()" aria-label="${t("calendar_next")}">›</button>
        </div>
        <button type="button" class="cal-nav-btn cal-today-btn" onclick="calThisMonth()">${t("calendar_today")}</button>
      </div>
    </div>
    <div class="cal-body">
      ${grid}
      <dl class="cal-legend">
        ${legend.map(([key, label]) => `<div class="${counts[key] ? "" : "none"}">
          <dt><span class="sw ${key}"></span>${label}</dt><dd>${calendarCount(counts[key])}</dd></div>`).join("")}
      </dl>
    </div>
  </div>`;
}
