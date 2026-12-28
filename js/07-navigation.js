/* =====================================================================
   07-navigation.js — Điều hướng giữa các trang (Trang chủ ↔ Bộ phận)
   
   ===================================================================== */

/* ===================== NAVIGATION ===================== */
// Địa chỉ của từng trang, để nút Back và Forward của trình duyệt về đúng chỗ.
const DEPARTMENT_ROUTES = {
  "#thiet-ke-dien": electricalDepartment,
  "#thiet-ke-co-khi": mechanicalDepartment,
};

// Mỗi lần mở hoặc tải lại web đều bắt đầu từ Trang chủ, kể cả khi địa chỉ còn trỏ tới trang bộ phận.
if (location.hash) history.replaceState(null, "", location.pathname + location.search);

function designDepartments() {
  return [electricalDepartment(), mechanicalDepartment()].filter(Boolean);
}

function setRoute(hash) {
  if (location.hash === hash) return;
  if (hash) location.hash = hash;
  else history.pushState(null, "", location.pathname + location.search);
}

// Chọn trang theo địa chỉ hiện tại, chưa vẽ lại.
function showRoute() {
  const dept = Object.hasOwn(DEPARTMENT_ROUTES, location.hash) ? DEPARTMENT_ROUTES[location.hash]() : null;
  if (dept ? view === "department" && activeDeptId === dept.id : view === "overview") return false;
  resetDepartmentView(dept?.id || null);
  view = dept ? "department" : "overview";
  return true;
}

function resetDepartmentView(id) {
  activeDeptId = id;
  deptTab = "dashboard";
  taskModalId = null;
  filterId = null;
  taskMachineFilter = "";
  taskSummaryFilter = "total";
  dashboardMachineFilter = "";
  showTaskForm = false; showEmpForm = false; showLeaveForm = false; showMachineForm = false;
  editingLeaveId = null;
  editingEmpId = null;
  selectedMachineId = null;
  selectedMachineGroup = "";
  machineSearchQuery = "";
  editingMachine = false;
  editingMachineSpecId = null;
  machineTaskDraft = null;
  calEmpId = deptEmployees(id)[0]?.id ?? null;
}

function openDepartment(id, tab = "dashboard") {
  const route = Object.keys(DEPARTMENT_ROUTES).find((hash) => DEPARTMENT_ROUTES[hash]()?.id === id);
  if (!route || !id) return;
  resetDepartmentView(id);
  deptTab = tab;
  view = "department";
  setRoute(route);
  render();
}

function showHome() {
  resetDepartmentView(null);
  view = "overview";
  setRoute("");
}

function backToOverview() {
  showHome();
  render();
}

// popstate cũng được gọi khi địa chỉ đổi phần sau dấu #.
window.addEventListener("popstate", () => {
  if (loaded && currentUser && showRoute()) render();
});

function setDeptTab(tab) {
  if (tab !== "machines") machineTaskDraft = null;
  deptTab = tab;
  render();
}
