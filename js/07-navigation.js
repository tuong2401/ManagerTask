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

function routeDepartment() {
  return Object.hasOwn(DEPARTMENT_ROUTES, location.hash) ? DEPARTMENT_ROUTES[location.hash]() : null;
}

function isRouteShown() {
  const dept = routeDepartment();
  return dept ? view === "department" && activeDeptId === dept.id : view === "overview";
}

// Chọn trang theo địa chỉ hiện tại, chưa vẽ lại.
function showRoute() {
  if (isRouteShown()) return;
  const dept = routeDepartment();
  resetDepartmentView(dept?.id || null);
  view = dept ? "department" : "overview";
}

function followRoute() {
  showRoute();
  render();
}

function resetDepartmentView(id) {
  activeDeptId = id;
  deptTab = "dashboard";
  taskModalId = null;
  filterId = null;
  taskMachineFilter = "";
  taskSummaryFilter = "total";
  taskSearchQuery = "";
  taskSort = { key: "deadline", desc: false };
  dashboardMachineFilter = "";
  showTaskForm = false; showEmpForm = false; showLeaveForm = false; showMachineForm = false;
  editingLeaveId = null;
  editingEmpId = null;
  selectedMachineId = null;
  selectedMachineGroup = "";
  machineSearchQuery = "";
  machineListTab = "active";
  orderUnlocked = false;
  editingMachineSpecId = null;
  machineTaskDraft = null;
  editingFolderLink = "";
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
  if (loaded && currentUser && !isRouteShown()) followRoute();
});

function setDeptTab(tab) {
  if (tab !== "machines") machineTaskDraft = null;
  editingFolderLink = "";
  deptTab = tab;
  // Bấm tab Danh sách đơn hàng khi đang mở một máy thì về bảng danh sách.
  if (tab === "machines" && selectedMachineId) return selectWorkspaceMachine(null);
  render();
}
