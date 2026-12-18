/* =====================================================================
   10-actions-leave.js — Thao tác đơn nghỉ phép
   
   ===================================================================== */

/* ===================== LEAVE REQUEST ACTIONS ===================== */
const LEAVE_TYPES = {
  annual: ["Phép năm", "Annual leave"],
  unpaid: ["Không lương", "Unpaid leave"],
  compensatory: ["Nghỉ bù", "Compensatory leave"],
  special: ["Đặc biệt", "Special leave"],
};
let editingLeaveId = null;
let savingLeaveForm = false;

function canEditLeave(leave) {
  return Boolean(currentUser && leave && leave.departmentId === activeDeptId &&
    hasPermission("leave:create") &&
    (leave.employeeId === currentUser.id || hasPermission("leave:approve", leave.departmentId)));
}

function openLeaveForm(id = null) {
  if (savingLeaveForm || (id && !canEditLeave(leaveRequests.find((leave) => leave.id === id)))) return;
  editingLeaveId = id;
  showLeaveForm = true;
  render();
  document.getElementById("f-ltype")?.focus();
}

function closeLeaveForm() {
  editingLeaveId = null;
  showLeaveForm = false;
  render();
}

function leaveToday() {
  const today = new Date();
  return `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`;
}

function sendLeaveToExcel(id) {
  const leave = leaveRequests.find((item) => item.id === id);
  if (!leave?.formDetails || (!hasPermission("leave:approve", leave.departmentId) && currentUser?.id !== leave.employeeId)) return;
  if (leave.status === "approved" && !hasPermission("leave:approve", leave.departmentId)) return;
  const payload = { id: leave.id, status: leave.status, fromDate: leave.fromDate, toDate: leave.toDate,
    reason: leave.reason, approvedDate: leave.approvedDate || "", ...leave.formDetails };
  const encoded = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(payload))))
    .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  window.location.assign("managertask-leave://save/" + encoded);
}

function printLeave(id) {
  const leave = leaveRequests.find((item) => item.id === id);
  if (!canEditLeave(leave)) return;
  window.location.assign("managertask-leave://print/" + encodeURIComponent(leave.id));
}

async function addLeave() {
  if (savingLeaveForm || !hasPermission("leave:create")) return;
  const previous = editingLeaveId ? leaveRequests.find((leave) => leave.id === editingLeaveId) : null;
  if (editingLeaveId && !canEditLeave(previous)) return;
  let employeeId = document.getElementById("f-lemp").value;

  if (!hasPermission('leave:approve')){
    employeeId = currentUser.id;
  }

  const fromDate = document.getElementById("f-lfrom").value;
  const toDate = document.getElementById("f-lto").value;
  const reason = document.getElementById("f-lreason").value.trim();
  const errEl = document.getElementById("f-leave-error");
  const showError = (fieldId, vi, en) => {
    errEl.textContent = machineText(vi, en);
    document.getElementById(fieldId)?.focus();
  };
  const applicant = employeeById(employeeId);
  const department = departmentById(activeDeptId);
  const leaveType = document.getElementById("f-ltype").value;
  const submittedDate = document.getElementById("f-lsubmitted").value;
  const dayCount = Number(document.getElementById("f-ldays").value);
  const fromTime = document.getElementById("f-lfrom-time").value;
  const toTime = document.getElementById("f-lto-time").value;
  const lunch = document.getElementById("f-llunch").value;
  if (!department || !applicant || applicant.departmentId !== department.id) {
    return showError("f-lemp", "Chọn nhân viên thuộc bộ phận này.", "Select an employee in this department.");
  }
  if (!Object.hasOwn(LEAVE_TYPES, leaveType)) return showError("f-ltype", "Chọn loại nghỉ.", "Select a leave type.");
  if (!submittedDate) return showError("f-lsubmitted", "Nhập ngày nộp đơn.", "Enter the submission date.");
  if (!fromDate) return showError("f-lfrom", "Nhập ngày bắt đầu nghỉ.", "Enter the leave start date.");
  if (!toDate || fromDate > toDate) {
    return showError("f-lto", "Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.", "The end date must be on or after the start date.");
  }
  if (fromDate === toDate && fromTime && toTime && fromTime >= toTime) {
    return showError("f-lto-time",
      "Khi nghỉ trong cùng một ngày, «Đến giờ» phải sau «Từ giờ». Nếu nghỉ cả ngày, có thể để trống hai ô giờ.",
      "For same-day leave, the end time must be after the start time. For full-day leave, you can leave both times blank.");
  }
  if (!Number.isFinite(dayCount) || dayCount <= 0) return showError("f-ldays", "Số ngày nghỉ phải lớn hơn 0.", "Leave days must be greater than zero.");
  if (!["yes", "no"].includes(lunch)) return showError("f-llunch", "Chọn Có hoặc Không cho cơm trưa.", "Select Yes or No for lunch.");
  if (!reason) return showError("f-lreason", "Nhập lý do nghỉ.", "Enter the reason for leave.");
  const isMgrApplicant = applicant && (applicant.accessLevel === 'dept_manager');
  const initialStatus = isMgrApplicant ? "pending_director" : "pending";

  const leave = { ...previous, id: previous?.id || uid("l"), employeeId, departmentId: activeDeptId, fromDate, toDate, reason, status: initialStatus,
    formDetails: { employeeCode: applicant.code || "", employeeName: applicant.name || "", departmentName: department.name,
      team: document.getElementById("f-lteam").value.trim(), leaveType, submittedDate, dayCount, fromTime, toTime, lunch } };
  if (previous && previous.employeeId === employeeId && previous.fromDate === fromDate &&
      previous.toDate === toDate && previous.reason === reason &&
      Object.entries(leave.formDetails).every(([key, value]) => previous.formDetails?.[key] === value)) {
    closeLeaveForm();
    return;
  }
  delete leave.approvedDate;
  if (previous) leaveRequests = leaveRequests.map((item) => item.id === leave.id ? leave : item);
  else leaveRequests.push(leave);

  savingLeaveForm = true;
  const saved = await saveData();
  savingLeaveForm = false;
  if (IS_CONFIGURED && !saved) {
    leaveRequests = previous
      ? leaveRequests.map((item) => item === leave ? previous : item)
      : leaveRequests.filter((item) => item !== leave);
    const error = document.getElementById("f-leave-error");
    if (error) error.textContent = machineText("Chưa lưu được đơn. Vui lòng thử lại.", "The request could not be saved. Try again.");
    return;
  }
  closeLeaveForm();
  if (saved) sendLeaveToExcel(leave.id);
}
async function setLeaveStatus(id, status) {
  const l = leaveRequests.find((x) => x.id === id);
  if (!l || !["approved", "rejected", "pending", "pending_director"].includes(status)) return;
  if (!hasPermission('leave:approve', l.departmentId)) {
    alert(t("err_perm_approve_leave"));
    return;
  }

  // Không được tự duyệt đơn của mình
  if (l.employeeId === currentUser.id) {
    alert(t("err_perm_self_approve"));
    return;
  }

  // Đơn "Chờ GĐ duyệt" chỉ admin/director mới được xử lý
  const isDirectorOnly = l.status === "pending_director" || status === "pending_director";
  const isHighRole = currentUser.accessLevel === 'admin' || currentUser.accessLevel === 'director';
  if (isDirectorOnly && !isHighRole) {
    alert(t("err_perm_director_only"));
    return;
  }

  l.status = status;
  if (status === "approved") l.approvedDate = leaveToday();
  else delete l.approvedDate;
  render();
  if (await saveData() && l.formDetails) sendLeaveToExcel(l.id);
}

function canDeleteLeave(leave) {
  if (!currentUser || !leave || leave.departmentId !== activeDeptId) return false;
  const pending = ["pending", "pending_director"].includes(leave.status);
  return hasPermission("leave:approve", leave.departmentId) ||
    (pending && leave.employeeId === currentUser.id);
}

async function deleteLeave(id) {
  const index = leaveRequests.findIndex((item) => item.id === id);
  const leave = leaveRequests[index];
  if (!canDeleteLeave(leave) || savingLeaveForm) return;
  const name = employeeById(leave.employeeId)?.name || leave.formDetails?.employeeName || t("deleted_user");
  const period = fmtDate(leave.fromDate) + " – " + fmtDate(leave.toDate);
  if (!confirm(machineText(
    `Xóa đơn nghỉ phép của ${name} (${period}) khỏi ManagerTask? Sheet Excel vẫn được lưu.`,
    `Delete the leave request for ${name} (${period}) from ManagerTask? The Excel sheet will be kept.`,
  ))) return;

  leaveRequests.splice(index, 1);
  if (editingLeaveId === id) {
    editingLeaveId = null;
    showLeaveForm = false;
  }
  render();
  const saved = await saveData();
  if (IS_CONFIGURED && !saved) {
    if (!leaveRequests.some((item) => item.id === id)) leaveRequests.splice(index, 0, leave);
    render();
    alert(machineText("Chưa xóa được đơn. Vui lòng thử lại.", "Could not delete the request. Try again."));
  }
}

