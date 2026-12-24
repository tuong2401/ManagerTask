// Shrink the chosen image: all app data shares one Firestore document (1 MB limit).
async function compactSignature(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 480 / bitmap.width, 280 / bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const png = canvas.toDataURL("image/png");
  if (png.length <= 60000) return png;
  // Photos and scans are much smaller as JPEG, which needs a white background.
  context.globalCompositeOperation = "destination-over";
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

// Resolves to the signature image, or null when the approver cancels.
function chooseLeaveSignature() {
  return new Promise((resolve) => {
    let image = null;
    const dialog = document.createElement("dialog");
    dialog.className = "leave-preview signature-dialog";
    dialog.setAttribute("aria-labelledby", "signature-dialog-title");
    dialog.innerHTML = `<header><strong id="signature-dialog-title">${machineText("Chọn chữ ký để duyệt đơn", "Choose a signature to approve")}</strong></header>
      <div class="signature-body"><button type="button" data-choose>${machineText("Chọn ảnh chữ ký", "Choose signature image")}</button>
        <input type="file" accept="image/png,image/jpeg" hidden />
        <img alt="${machineText("Chữ ký đã chọn", "Chosen signature")}" hidden />
        <div class="form-error" role="alert"></div></div>
      <footer><button type="button" data-cancel>${machineText("Hủy", "Cancel")}</button>
        <button type="button" class="btn-primary" data-confirm disabled>${machineText("Duyệt và lưu chữ ký", "Approve and save signature")}</button></footer>`;
    const picker = dialog.querySelector("input");
    const preview = dialog.querySelector("img");
    const confirmButton = dialog.querySelector("[data-confirm]");
    dialog.querySelector("[data-choose]").onclick = () => picker.click();
    picker.onchange = async () => {
      const file = picker.files[0];
      picker.value = "";
      if (!file) return;
      const error = dialog.querySelector(".form-error");
      error.textContent = "";
      confirmButton.disabled = true;
      try {
        image = await compactSignature(file);
        preview.src = image;
        preview.hidden = false;
        confirmButton.disabled = false;
      } catch {
        image = null;
        preview.hidden = true;
        error.textContent = machineText("Không đọc được ảnh. Hãy chọn file PNG hoặc JPG.", "Could not read the image. Choose a PNG or JPG file.");
      }
    };
    confirmButton.onclick = () => dialog.close("confirm");
    dialog.querySelector("[data-cancel]").onclick = () => dialog.close();
    dialog.onclose = () => {
      dialog.remove();
      resolve(dialog.returnValue === "confirm" ? image : null);
    };
    document.body.append(dialog);
    dialog.showModal();
    // Open the file window straight away when the browser still allows it.
    if (navigator.userActivation?.isActive) picker.click();
  });
}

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
  const snapshot = JSON.stringify([fields, leave.signatureId]);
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
  const canSign = leave.status === "approved" && !leave.signatureId && !leaveStatusError(leave, "approved");

  // Everyone who can open the request sees the signature saved with it.
  async function showSignature() {
    if (leave.status !== "approved") return;
    const saved = leaveSignatures.find((item) => item.id === leave.signatureId);
    if (saved) {
      const image = frame.contentDocument.createElement("img");
      image.className = "approval-signature";
      image.alt = "";
      image.src = saved.image;
      await image.decode();
      frame.contentDocument.querySelector("#leave-form").append(image);
    } else if (canSign) {
      const bar = document.createElement("div");
      bar.className = "leave-signature-tools";
      const label = document.createElement("span");
      label.textContent = machineText("Đơn đã duyệt nhưng chưa có chữ ký.", "Approved, but not signed yet.");
      const add = document.createElement("button");
      add.type = "button";
      add.textContent = machineText("Thêm chữ ký", "Add signature");
      add.onclick = async () => {
        if (!await approveLeaveWithSignature(id) || !dialog.open) return;
        dialog.close();
        previewLeave(id);
      };
      bar.append(label, add);
      dialog.insertBefore(bar, frame);
    }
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
    await showSignature().catch(() => {});
    print.disabled = false;
  };
  print.onclick = () => {
    const latest = leaveRequests.find(item => item.id === id);
    if (!canEditLeave(latest) || JSON.stringify([leavePrintFields(latest), latest.signatureId]) !== snapshot) {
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
