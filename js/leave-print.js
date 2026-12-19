// Keep manually selected signatures in memory only, scoped to the current user.
let leaveSignature = null;

function leavePrintFields(leave) {
  const details = leave.formDetails || {};
  const employee = employeeById(leave.employeeId);
  const fields = {
    status: leave.status,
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
  const canSign = item => item?.status === "approved" &&
    hasPermission("leave:approve", item.departmentId) && currentUser.id !== item.employeeId;
  const signer = currentUser.id;
  let busy = false;
  async function loadSignature(src) {
    const doc = frame.contentDocument;
    const image = doc.createElement("img");
    image.className = "approval-signature";
    image.alt = "";
    await new Promise((resolve, reject) => {
      const timer = setTimeout(reject, 8000);
      image.onload = () => { clearTimeout(timer); resolve(); };
      image.onerror = () => { clearTimeout(timer); reject(); };
      image.src = src;
    });
    if (!dialog.open || !canSign(leave) || signer !== currentUser.id) return;
    doc.querySelector(".approval-signature")?.remove();
    doc.querySelector("#leave-form").append(image);
  }
  async function setupSignature() {
    const bar = document.createElement("div");
    bar.className = "leave-signature-tools";
    const label = document.createElement("span");
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = "image/png,image/jpeg";
    picker.hidden = true;
    const choose = document.createElement("button");
    choose.type = "button";
    choose.textContent = machineText("Chọn chữ ký", "Select signature");
    choose.onclick = () => picker.click();
    bar.append(label, choose, picker);
    dialog.insertBefore(bar, frame);

    async function update(file) {
      busy = true;
      print.disabled = choose.disabled = true;
      label.textContent = machineText("Đang tải chữ ký…", "Loading signature…");
      let url;
      try {
        if (file) {
          if (!["image/png", "image/jpeg"].includes(file.type)) throw new Error("Invalid image");
          url = URL.createObjectURL(file);
        }
        await loadSignature(url || "file:///Z:/THIET_KE/TK_DIEN/Tuong/Signature.png");
        if (file) leaveSignature = { signer, file };
        label.textContent = machineText("Đã chèn chữ ký vào ô (3)", "Signature added to box (3)");
      } catch {
        frame.contentDocument?.querySelector(".approval-signature")?.remove();
        leaveSignature = null;
        label.textContent = machineText("Chưa có chữ ký. Hãy chọn Signature.png.", "No signature. Select Signature.png.");
      } finally {
        if (url) URL.revokeObjectURL(url);
        busy = false;
        print.disabled = choose.disabled = false;
      }
    }
    picker.onchange = () => {
      const file = picker.files[0];
      picker.value = "";
      if (file) update(file);
    };
    if (leaveSignature && leaveSignature.signer === signer) await update(leaveSignature.file);
    else if (location.protocol === "file:") await update();
    else label.textContent = machineText("Chọn Signature.png một lần cho phiên này.", "Choose Signature.png once per session.");
  }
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
    if (canSign(leave)) await setupSignature();
    print.disabled = false;
  };
  print.onclick = () => {
    if (busy) return;
    const latest = leaveRequests.find(item => item.id === id);
    const signed = frame.contentDocument.querySelector(".approval-signature");
    if (!canEditLeave(latest) || JSON.stringify(leavePrintFields(latest)) !== snapshot ||
        (signed && (!canSign(latest) || currentUser.id !== signer))) {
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
