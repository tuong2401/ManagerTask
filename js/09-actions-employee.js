/* =====================================================================
   09-actions-employee.js — Thao tác thêm/sửa/xoá nhân viên
   
   ===================================================================== */

/* ===================== EMPLOYEE ACTIONS ===================== */
async function addEmployee() {
  if (!hasPermission('employee:add')){
    alert(t("err_perm_add_emp"));
    return;
  }
  const code = document.getElementById("f-ecode").value.trim();
  const name = document.getElementById("f-ename").value.trim();
  const role = document.getElementById("f-erole").value.trim();
  const pass = document.getElementById("f-epass").value.trim();
  const accessLevelEl = document.getElementById("f-eaccess");
  const accessLevel = accessLevelEl ? accessLevelEl.value : "employee";
  const errEl = document.getElementById("f-emp-error");
  if (!code || !name) { if (errEl) errEl.textContent = "Vui lòng nhập mã số và tên nhân viên."; return; }
  if (employees.some((e) => e.code.toLowerCase() === code.toLowerCase())) {
    if (errEl) errEl.textContent = "Mã nhân viên đã tồn tại.";
    return;
  }
  const color = PALETTE[employees.length % PALETTE.length];
  employees.push({ id: uid("e"), code, name, role: role || "Nhân viên", password: pass || code, departmentId: activeDeptId, color, accessLevel });
  showEmpForm = false;
  render();
  await saveData();
}
let editingEmpId = null;

function openEmployeeEdit(id) {
  if (!hasPermission("employee:edit", employeeById(id)?.departmentId)) return;
  editingEmpId = id;
  showEmpForm = false;
  render();
  document.getElementById("f-edit-ename")?.focus();
}
function closeEmployeeEdit() {
  editingEmpId = null;
  render();
}
// Công việc và đơn nghỉ liên kết với nhân viên qua id, nên đổi tên hoặc mã số không làm mất liên kết.
async function saveEmployeeEdit(event) {
  event.preventDefault();
  const employee = employeeById(editingEmpId);
  if (!employee) { closeEmployeeEdit(); return; }
  if (!hasPermission("employee:edit", employee.departmentId)) {
    alert(t("err_perm_edit_emp"));
    return;
  }
  const inputs = {
    code: document.getElementById("f-edit-ecode"),
    name: document.getElementById("f-edit-ename"),
    role: document.getElementById("f-edit-erole"),
    accessLevel: document.getElementById("f-edit-eaccess"),
    password: document.getElementById("f-edit-epass"),
  };
  // Chỉ lấy ô đã sửa, để không ghi đè trường vừa được người khác sửa trong lúc form đang mở.
  const changes = {};
  for (const [field, input] of Object.entries(inputs)) {
    if (hasUncommittedInput(input)) changes[field] = input.value.trim();
  }
  if (changes.role === "") changes.role = "Nhân viên";
  if (!changes.password) delete changes.password;

  const showError = (input, vi, en) => {
    document.getElementById("f-edit-emp-error").textContent = machineText(vi, en);
    input.focus();
  };
  if (changes.code === "") return showError(inputs.code, "Nhập mã số nhân viên.", "Enter the employee code.");
  if (changes.name === "") return showError(inputs.name, "Nhập họ tên nhân viên.", "Enter the employee name.");
  if (changes.code && employees.some((e) => e.id !== employee.id &&
      String(e.code).trim().toLowerCase() === changes.code.toLowerCase())) {
    return showError(inputs.code, "Mã nhân viên đã tồn tại.", "This employee code already exists.");
  }

  const updated = { ...employee, ...changes };
  employees = employees.map((e) => e.id === employee.id ? updated : e);
  if (currentUser?.id === employee.id) currentUser = updated;
  closeEmployeeEdit();
  await saveData();
}
async function deleteEmployee(id) {
  const targetEmp = employees.find((e) => e.id === id);
  const targetDept = targetEmp ? targetEmp.departmentId : activeDeptId;
  if (!hasPermission('employee:delete', targetDept)) {
    alert(t("err_perm_del_emp"));
    return;
  }
  if (currentUser && currentUser.id === id) {
    alert(t("err_cannot_delete_self"));
    return;
  }
  if (!confirm("Xoá nhân viên này? Các công việc đã giao sẽ chuyển về trạng thái Chưa gán.")) return;
  employees = employees.filter((e) => e.id !== id);
  if (calEmpId === id) { const de = deptEmployees(activeDeptId); calEmpId = de.length ? de[0].id : null; }
  render();
  await saveData();
}
