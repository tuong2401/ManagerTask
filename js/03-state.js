/* =====================================================================
   03-state.js — Biến trạng thái toàn cục (state) của app
   view hiện tại, form nào đang mở, độ rộng cột bảng, v.v. Mọi hàm render() đọc từ đây.
   ===================================================================== */

let departments = [], employees = [], tasks = [], leaveRequests = [], machines = [];
let loaded = false;

let currentUser = null;      // employee object đang đăng nhập
let view = "login";          // "login" | "overview" | "department"
let activeDeptId = null;
let deptTab = "dashboard";   // "dashboard" | "employees" | "tasks" | "machines"
let filterId = null;         // lọc theo nhân viên trong bảng task
let taskMachineFilter = "";
let taskSummaryFilter = "total";
let taskSearchQuery = "";     // tìm theo mã Tazmo, mã Facility, model
let taskSort = { key: "deadline", desc: false }; // key: một khóa của TASK_SORT_COLUMNS
let showTaskForm = false;
let showEmpForm = false;
let showDeptForm = false;
let showLeaveForm = false;
let showMachineForm = false;
let showCompletedMachines = false;
let taskModalId = null;
let loginError = "";
let calEmpId = null;
let calMonth = new Date(); // tháng đang xem trong lịch đi làm

//Sử dụng hàm để luôn lấy nhãn theo ngôn ngữ hiện tại
function getColLabels() {
  return [
    t("col_task"),
    t("col_tazmo_code"),
    t("col_facility_code"),
    t("col_model"),
    t("col_pic"),
    t("col_priority"),
    t("col_status"),
    t("col_start"),
    t("col_end"),
    t("col_deadline"),
    t("col_notes"),
    t("col_progress"),
    ""
  ];
}

// Cột bấm vào tiêu đề để sắp xếp: vị trí cột -> khóa sắp xếp.
const TASK_SORT_COLUMNS = { 1: "tazmo", 2: "facility", 3: "model", 9: "deadline" };
const deadlineColIndex = 9;
const deadlineMinWidth = 154;
const priorityColIndex = 5;
const priorityMinWidth = 132;
let colWidths = [220, 124, 124, 110, 150, priorityMinWidth, 180, 105, 105, deadlineMinWidth, 190, 110, 90];
let rowHeights = {};

function startColResize(e, idx) {
  e.preventDefault();
  const table = document.querySelector("table.tasks");
  const startX = e.clientX;
  const startWidth = colWidths[idx];
  const minWidth = idx === deadlineColIndex ? deadlineMinWidth
    : idx === priorityColIndex ? priorityMinWidth : 50;
  const col = table.querySelectorAll("colgroup col")[idx];
  document.body.style.userSelect = "none";
  function onMove(ev) {
    const w = Math.max(minWidth, startWidth + (ev.clientX - startX));
    col.style.width = w + "px";
  }
  function onUp(ev) {
    const w = Math.max(minWidth, startWidth + (ev.clientX - startX));
    colWidths[idx] = w;
    document.body.style.userSelect = "";
    document.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseup", onUp);
  }
  document.addEventListener("mousemove", onMove);
  document.addEventListener("mouseup", onUp);
}
function startRowResize(e, grip) {
  e.preventDefault();
  e.stopPropagation();
  const tr = grip.closest("tr");
  const taskId = tr.getAttribute("data-task-id");
  const startY = e.clientY;
  const startHeight = tr.offsetHeight;
  document.body.style.userSelect = "none";
  function onMove(ev) {
    const h = Math.max(30, startHeight + (ev.clientY - startY));
    tr.style.height = h + "px";
  }
  function onUp(ev) {
    const h = Math.max(30, startHeight + (ev.clientY - startY));
    if (taskId) rowHeights[taskId] = h;
    document.body.style.userSelect = "";
    document.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseup", onUp);
  }
  document.addEventListener("mousemove", onMove);
  document.addEventListener("mouseup", onUp);
}

let syncing = false;
let syncError = "";
let lastSync = null;
