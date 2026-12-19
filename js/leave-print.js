function leavePrintFields(leave) {
  const details = leave.formDetails || {};
  const employee = employeeById(leave.employeeId);
  const fields = {
    team: details.team,
    leaveType: details.leaveType,
    dayCount: details.dayCount,
    fromTime: details.fromTime,
    toTime: details.toTime,
    employeeName: details.employeeName || employee?.name,
    employeeCode: details.employeeCode || employee?.code,
    departmentName: details.departmentName || departmentById(leave.departmentId)?.name,
    lunch: details.lunch === "yes" ? "Có / 要" : details.lunch === "no" ? "Không / 不要" : "",
    reason: leave.reason,
  };
  for (const [key, date] of Object.entries({
    submitted: details.submittedDate, from: leave.fromDate, to: leave.toDate
  })) {
    const [year, month, day] = (date || "").split("-");
    fields[key + "Year"] = (year || "……") + "年";
    fields[key + "Month"] = (month || "…") + "月";
    fields[key + "Day"] = (day || "…") + (key === "submitted" ? "日届" : "日");
  }
  return fields;
}

function previewLeave(id) {
  const leave = leaveRequests.find(item => item.id === id);
  if (!canEditLeave(leave)) return;
  const fields = leavePrintFields(leave);
  const snapshot = JSON.stringify(fields);
  const dialog = document.createElement("dialog");
  dialog.className = "leave-preview";
  dialog.setAttribute("aria-labelledby", "leave-preview-title");
  const title = machineText("Đơn xin nghỉ phép", "Leave request");
  dialog.innerHTML = `<header><strong id="leave-preview-title">${title}</strong>
    <button disabled class="btn-primary">${machineText("In / Lưu PDF", "Print / Save PDF")}</button>
    <button>${machineText("Đóng", "Close")}</button></header>
    <iframe title="${title}"></iframe>`;
  const [print, close] = dialog.querySelectorAll("button");
  const frame = dialog.querySelector("iframe");
  close.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  frame.onload = async () => {
    const doc = frame.contentDocument;
    if (!doc?.querySelector("#leave-form img")?.naturalWidth || !doc.styleSheets.length) {
      dialog.querySelector("strong").textContent = machineText("Không tải được mẫu đơn", "Template unavailable");
      return;
    }
    for (const el of doc.querySelectorAll("[data-field]")) {
      el.textContent = fields[el.dataset.field] ?? "";
    }
    for (const type of doc.querySelectorAll("[data-type]")) {
      type.classList.toggle("chosen", type.dataset.type === fields.leaveType);
    }
    await doc.fonts.ready;
    for (const text of doc.querySelectorAll("text[data-width]")) {
      const width = Number(text.dataset.width);
      if (text.getComputedTextLength() > width) {
        text.setAttribute("textLength", width);
        text.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
    }
    print.disabled = false;
  };
  print.onclick = () => {
    const latest = leaveRequests.find(item => item.id === id);
    if (!canEditLeave(latest) || JSON.stringify(leavePrintFields(latest)) !== snapshot) {
      dialog.close();
      alert(machineText("Đơn đã thay đổi. Vui lòng mở lại.", "Request changed. Please reopen it."));
      return;
    }
    frame.contentWindow.print();
  };
  // srcdoc inherits the parent origin even when index.html runs from file://.
  frame.srcdoc = LEAVE_FORM_HTML;
  document.body.append(dialog);
  dialog.showModal();
}
