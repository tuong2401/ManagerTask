/* =====================================================================
   07-navigation.js — Điều hướng giữa các trang (Tổng quan ↔ Bộ phận)
   
   ===================================================================== */

/* ===================== NAVIGATION ===================== */
function openDepartment(id) {
  if (id !== electricalDepartment()?.id) return;
  activeDeptId = id;
  deptTab = "dashboard";
  filterId = null;
  taskMachineFilter = "";
  taskSummaryFilter = "total";
  showTaskForm = false; showEmpForm = false; showLeaveForm = false; showMachineForm = false;
  const de = deptEmployees(id);
  calEmpId = de.length ? de[0].id : null;
  view = "department";
  render();
}
function backToOverview() { view = "overview"; activeDeptId = null; render(); }
function setDeptTab(tab) {
  if (tab !== "machines") machineTaskDraft = null;
  deptTab = tab;
  render();
}
