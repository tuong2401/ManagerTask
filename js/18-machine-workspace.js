// Các tab của từng máy, xếp theo các mục của file report. Tab có một mục report khai báo ở REPORT_TAB_ROWS (js/14-report.js).
const MACHINE_GROUPS = {
  mechanical: ["Bản vẽ cơ khí (box điện)", "Mechanical drawings (electrical box)"],
  electrical: ["Bản vẽ điện", "Electrical drawings"],
  electricalList: ["List điện", "Electrical parts list"],
  electricalLR: ["Lắp ráp điện", "Electrical assembly"],
  purchasing: ["Hàng mua/Hàng gia công", "Purchased/Machined parts"],
  testing: ["Test máy", "Machine testing"],
  spec: ["Spec & tài liệu", "Specs & documents"],
  meetings: ["Họp & trao đổi", "Meetings & discussion"],
  other: ["Công việc khác", "Other work"],
  shipping: ["Hồ sơ xuất máy", "Machine delivery documents"],
};
// Nhóm công việc do cả bộ phận phụ trách: PIC cố định, không chọn từng người.
const MACHINE_GROUP_PICS = {
  mechanicalLR: ["Bộ phận LR cơ khí", "Mechanical LR department"],
  electricalLR: ["Bộ phận LR điện", "Electrical LR department"],
};
// Khóa nhóm không còn tab riêng, chỉ có ở công việc đã lưu trước đây.
const MACHINE_OLD_GROUPS = { mechanicalLR: ["LR Cơ Khí", "Mechanical LR"] };
const MASTER_LIST_LABEL = ["Master List", "Master List"];
// Tab Danh sách hàng thiếu không chứa công việc nên không khai báo trong nhóm công việc; tab này nằm ngay sau Hàng mua.
const SHORTAGE_LIST_LABEL = ["Danh sách hàng thiếu", "Missing parts list"];
const withShortageTab = (groups) => Object.fromEntries(Object.entries(groups).flatMap(([key, label]) =>
  key === "purchasing" ? [[key, label], ["shortage", SHORTAGE_LIST_LABEL]] : [[key, label]]));
// Tab Tính toán điện (js/18-machine-electrical.js) chỉ có ở Thiết kế điện, cũng không chứa công việc; tab này nằm ngay trước Setting.
const ELECTRICAL_CALC_KEY = "electricalCalc";
const ELECTRICAL_CALC_LABEL = ["Tính toán điện", "Electrical calculation"];
// Tab Setting (js/18-machine-settings.js) luôn nằm cuối thanh tab ở cả hai bộ phận.
const MACHINE_SETTINGS_KEY = "settings";
const MACHINE_SETTINGS_LABEL = ["Setting", "Settings"];
const MACHINE_DETAIL_TABS = { overview: ["Tổng quan", "Overview"], ...withShortageTab(MACHINE_GROUPS), [ELECTRICAL_CALC_KEY]: ELECTRICAL_CALC_LABEL };
const MACHINE_TASK_GROUPS = Object.keys(MACHINE_GROUPS);
// Trang Thiết kế cơ khí: cùng danh sách máy với Thiết kế điện nhưng có bộ tab và công việc có sẵn riêng.
// Khóa drawingLayout và drawing3d có từ trước khi đổi tên tab; giữ nguyên để công việc đã lưu không bị mất.
const MECHANICAL_DEPT_GROUPS = {
  drawingLayout: ["Bản vẽ layout", "Layout drawings"],
  drawing3d: ["Bản vẽ lắp ráp", "Assembly drawings"],
  drawingDetail: ["Bản vẽ chi tiết gia công", "Machined part drawings"],
  mechanicalLR: ["Lắp ráp cơ khí", "Mechanical assembly"],
  purchasing: ["Hàng mua/Gia công", "Purchased/Machined parts"],
  timeChart: ["Time chart", "Time chart"],
  piping: ["Sơ đồ hệ thống đường ống", "Piping diagram"],
  utility: ["Bảng nhu cầu sử dụng Utility", "Utility requirements"],
  meetings: MACHINE_GROUPS.meetings,
  other: MACHINE_GROUPS.other,
  shipping: MACHINE_GROUPS.shipping,
};
const MECHANICAL_DEPT_TABS = { overview: MACHINE_DETAIL_TABS.overview, ...withShortageTab(MECHANICAL_DEPT_GROUPS) };
const MECHANICAL_DEPT_TASK_GROUPS = Object.keys(MECHANICAL_DEPT_GROUPS);
// Giai đoạn "Thiết kế báo giá": máy chưa có cả mã quản lý Tazmo lẫn mã quản lý Facility.
// Có một trong hai mã là đã nhận đơn hàng.
const MACHINE_QUOTE_LABEL = ["Thiết kế báo giá", "Quotation design"];
const MACHINE_QUOTE_GROUPS = {
  quoteMechanical: ["Thiết kế cơ khí", "Mechanical design"],
  quoteElectrical: ["Thiết kế điện", "Electrical design"],
  quotation: ["Bảng báo giá", "Quotation"],
};
// Giai đoạn báo giá không có tab Hàng mua nên Master List có tab riêng.
const MACHINE_QUOTE_TABS = { overview: MACHINE_DETAIL_TABS.overview, ...MACHINE_QUOTE_GROUPS, masterList: MASTER_LIST_LABEL,
  [ELECTRICAL_CALC_KEY]: ELECTRICAL_CALC_LABEL };
const MECHANICAL_DRAWING_SECTIONS = {
  layout: { label: ["Bản vẽ Layout", "Layout drawings"] },
  detail: { label: ["Bản vẽ chi tiết", "Detail drawings"] },
  cableTray: { label: ["Máng điện", "Cable trays"] },
  drawing2d: { label: ["Bản vẽ 2D", "2D drawings"] },
};
// Công việc có sẵn của mỗi máy bên Thiết kế điện. reportRow: dòng của file report, nhận theo id nên đổi tên công việc vẫn vào đúng dòng.
// createdFlag: cờ ghi nhận máy đã được thêm công việc đó, mặc định là defaultTasksCreated.
// Công việc bổ sung sau dùng cờ riêng để máy cũ cũng được thêm mà không tạo lại công việc đã xóa.
// legacyFlag: máy có cờ này đã được tạo công việc đó ở phiên bản trước, nên chỉ đổi tên oldTitle sang title nếu người dùng chưa tự sửa.
// renameUnused: chỉ đổi tên khi công việc chưa được nhập gì, vì tên mới có nghĩa hẹp hơn tên cũ.
// folderKey: đường dẫn file quản lý (folderLinks của máy), hiện ở cột "Đường dẫn thư mục".
// alias: tên có sẵn ở phiên bản trước. Khi mở đơn hàng cũ, công việc còn giữ tên này được đổi sang title, dữ liệu đã nhập giữ nguyên.
// fixed: việc cố định, đơn hàng nào cũng phải có. Mở đơn hàng mà thiếu thì thêm lại, kể cả đơn đã xong hoặc việc từng bị xóa.
// Việc cố định không xóa được và ẩn luôn nút xóa; công việc có sẵn khác vẫn hiện nút, bấm vào thì báo mục report đang dùng.
// progressScope: dòng chữ dưới ô tiến độ, ghi rõ tiến độ đó chỉ của bộ phận nào.
// sharedFolder: đường dẫn cố định ở cột "Đường dẫn thư mục", dùng chung cho mọi máy.
// Folder kỳ hạn hàng gia công và hàng mua, dùng chung cho hai bộ phận. Đổi vị trí folder thì sửa ở đây.
const MACHINING_SCHEDULE_FOLDER = "Z:\\THIET_KE\\DUNG_CHUNG\\KY_HAN_HANG_GIA_CONG";
const PURCHASE_SCHEDULE_FOLDER = "Z:\\THIET_KE\\DUNG_CHUNG\\KY_HAN_HANG_MUA";
const ELECTRICAL_PROGRESS_SCOPE = ["(Điện only)", "(Electrical only)"];
const MECHANICAL_PROGRESS_SCOPE = ["(Cơ khí only)", "(Mechanical only)"];
const MACHINE_DEFAULT_TASKS = [
  { group: "mechanical", key: "layout", title: "Bản vẽ Layout", oldTitle: "Vẽ Layout", legacyFlag: "mechanicalDefaultsCreated" },
  { group: "mechanical", key: "detail", title: "Bản vẽ chi tiết", oldTitle: "Vẽ bản vẽ chi tiết", legacyFlag: "mechanicalDefaultsCreated" },
  { group: "mechanical", key: "cableTray", title: "Máng điện" },
  { group: "electrical", key: "drawings", title: "Bản vẽ điện", legacyFlag: "electricalDefaultsCreated" },
  { group: "electrical", key: "io-layout", title: "Bản vẽ lắp I/O", legacyFlag: "electricalDefaultsCreated" },
  { group: "electrical", key: "detail", title: "Bản vẽ chi tiết" },
  ...[
    { group: "electricalLR", key: "cabinet", title: "Lắp ráp và chế tạo tủ điều khiển", reportRow: 27 },
    { group: "electricalLR", key: "assembly", title: "Đấu nối dây điện thứ cấp", oldTitle: "Lắp ráp điện", renameUnused: true, legacyFlag: "defaultTasksCreated", reportRow: 30 },
    // Cờ riêng để đơn hàng cũ cũng được đổi tên và thêm Hàng gia công điện.
    { createdFlag: "electricalPurchaseTasksCreated", group: "purchasing", key: "electrical-machining", title: "Hàng gia công điện (Cơ khí điện)", reportRow: 24, sharedFolder: MACHINING_SCHEDULE_FOLDER, fixed: true, progressScope: ELECTRICAL_PROGRESS_SCOPE },
    { createdFlag: "electricalPurchaseTasksCreated", group: "purchasing", key: "electrical-parts", title: "Hàng mua điện (Cơ khí điện)", alias: "Hàng mua điện", oldTitle: "Thiết bị điện mua ngoài", legacyFlag: "purchasingTasksCreated", reportRow: 26, folderKey: "purchaseElectrical", sharedFolder: PURCHASE_SCHEDULE_FOLDER, fixed: true, progressScope: ELECTRICAL_PROGRESS_SCOPE },
    { group: "testing", key: "io-check", title: "Cấp nguồn và kiểm tra tín hiệu I/O", oldTitle: "Check I/O", legacyFlag: "testingTasksCreated", reportRow: 31 },
    { group: "testing", key: "manual-run", title: "Test máy chạy thủ công (debug)", reportRow: 32 },
    { group: "testing", key: "auto-run", title: "Chạy thử và hiệu chỉnh máy", oldTitle: "Test chạy máy tự động", legacyFlag: "testingTasksCreated", reportRow: 34 },
    { group: "testing", key: "tachiai", title: "Tachiai", reportRow: 35 },
    { group: "spec", key: "control-software", title: "Tài liệu thiết kế phần mềm điều khiển", reportRow: 22 },
  ].map((task) => ({ createdFlag: "reportTasksCreated", ...task })),
];
const MECHANICAL_DEPT_DEFAULT_TASKS = [
  { group: "mechanicalLR", key: "assembly", title: "Lắp ráp cơ khí", reportRow: 29 },
  { group: "mechanicalLR", key: "alignment", title: "Căn chỉnh cơ khí", reportRow: 33 },
  { group: "purchasing", key: "machining", title: "Hàng gia công cơ khí", reportRow: 24, folderKey: "purchaseMachining", sharedFolder: MACHINING_SCHEDULE_FOLDER, fixed: true, progressScope: MECHANICAL_PROGRESS_SCOPE },
  { group: "purchasing", key: "mechanical-parts", title: "Hàng mua cơ khí", reportRow: 25, folderKey: "purchaseMechanical", sharedFolder: PURCHASE_SCHEDULE_FOLDER, fixed: true, progressScope: MECHANICAL_PROGRESS_SCOPE },
].map((task) => ({ createdFlag: "mechanicalDeptTasksCreated", ...task }));
// Công việc Thiết kế điện từng được tạo sẵn, nay không tạo nữa. Công việc đã lưu vẫn hiện trong tab và vẫn vào đúng dòng report.
const MACHINE_OLD_DEFAULT_TASKS = [
  { group: "mechanicalLR", key: "assembly", title: "Lắp ráp cơ khí", reportRow: 29 },
  { group: "purchasing", key: "mechanical-parts", title: "Thiết bị cơ khí mua ngoài", reportRow: 25 },
  { group: "purchasing", key: "machining", title: "Gia công cơ khí", reportRow: 24 },
  { group: "testing", key: "cold-check", title: "Check nguội", reportRow: 31 },
];
// Khi tải dữ liệu, công việc có sẵn ở danh sách này mà chưa ai nhập gì sẽ được loại ra;
// công việc đã có dữ liệu hoặc do người dùng tự thêm thì giữ lại, hiện ở tab List điện.
const MACHINE_RETIRED_DEFAULT_TASKS = [
  { group: "purchasing", key: "electrical-list", title: "List điện" },
];
const MACHINE_QUOTE_DEFAULT_TASKS = [
  { group: "quoteMechanical", key: "drawings", title: "Bản vẽ cơ khí" },
  { group: "quoteElectrical", key: "drawings", title: "Bản vẽ điện" },
  { group: "quotation", key: "quotation", title: "Bảng báo giá" },
];
const DRAWING_FOLDER_TYPES = {
  mechanical: [
    { key: "mechanical2d", label: ["Bản vẽ 2D", "2D drawings"] },
    { key: "mechanical3d", label: ["Bản vẽ 3D", "3D drawings"] },
    { key: "mechanical", label: ["Thư mục cơ khí chung", "Shared mechanical folder"], legacy: true },
  ],
  electrical: [{ key: "electrical", label: MACHINE_GROUPS.electrical }],
  // Bản vẽ 3D dùng chung đường dẫn với tab Bản vẽ cơ khí của Thiết kế điện.
  drawing3d: [{ key: "mechanical3d", label: ["Bản vẽ 3D", "3D drawings"] }],
  drawingLayout: [{ key: "mechanicalLayout", label: MECHANICAL_DEPT_GROUPS.drawingLayout }],
  drawingDetail: [{ key: "mechanicalDetail", label: MECHANICAL_DEPT_GROUPS.drawingDetail }],
  timeChart: [{ key: "mechanicalTimeChart", label: MECHANICAL_DEPT_GROUPS.timeChart }],
  piping: [{ key: "mechanicalPiping", label: MECHANICAL_DEPT_GROUPS.piping }],
  utility: [{ key: "mechanicalUtility", label: MECHANICAL_DEPT_GROUPS.utility }],
};
// Folder chứa Master List của mọi đơn hàng. Đổi vị trí folder thì sửa ở đây.
const MASTER_LIST_FOLDER = "Z:\\CadRegister\\Tazmo Viet Nam Work\\MASTER LIST";

let selectedMachineId = null;
let machineSearchQuery = "";
let selectedMachineGroup = "";
// Hai tab của trang danh sách máy. Máy đã bấm "Lưu trữ" (completed) nằm ở tab "done".
const MACHINE_LIST_TABS = {
  active: { label: ["Danh sách các đơn hàng đang thực hiện", "Orders in progress"], empty: ["Chưa có đơn hàng đang thực hiện.", "No orders in progress."] },
  done: { label: ["Danh sách các đơn hàng đã xong", "Finished orders"], empty: ["Chưa có đơn hàng đã xong.", "No finished orders yet."] },
};
let machineListTab = "active";
let editingMachineSpecId = null;
let machineTaskDraft = null;
const collapsedMachineGroups = new Set();

// Xếp từ ưu tiên nhất tới ít ưu tiên nhất. Máy "Bình thường" không lưu trường priority.
const MACHINE_PRIORITIES = {
  urgent: { label: ["Khẩn cấp", "Urgent"], color: "red" },
  high: { label: ["Cao", "High"], color: "amber" },
  normal: { label: ["Bình thường", "Normal"], color: "text-dim" },
  low: { label: ["Thấp", "Low"], color: "text-faint" },
};
const MACHINE_SORTS = {
  priority: ["Độ ưu tiên", "Priority"],
  delivery: ["Ngày giao hàng", "Delivery date"],
  newest: ["Đơn hàng mới nhất", "Newest order"],
  oldest: ["Đơn hàng cũ nhất", "Oldest order"],
  tazmo: ["Mã Tazmo", "Tazmo code"],
  facility: ["Mã Facility", "Facility code"],
  model: ["Model", "Model"],
  manual: ["Tự sắp xếp (kéo thả)", "Manual (drag and drop)"],
};
const savedMachineSort = localStorage.getItem("machine_sort");
let machineSort = Object.hasOwn(MACHINE_SORTS, savedMachineSort) ? savedMachineSort : "priority";

// Cách hiển thị danh sách máy: "list" mỗi máy một hàng, "detail" mỗi máy một thẻ. Trình duyệt ghi nhớ lựa chọn.
const MACHINE_VIEWS = {
  list: { label: "List", icon: "list", title: ["Xem dạng list, mỗi máy một hàng", "List view, one machine per row"] },
  detail: { label: "Detail", icon: "grid", title: ["Xem dạng detail, mỗi máy một thẻ", "Detail view, one card per machine"] },
};
const savedMachineView = localStorage.getItem("machine_view");
let machineView = Object.hasOwn(MACHINE_VIEWS, savedMachineView) ? savedMachineView : "detail";

function machineText(vi, en) {
  return currentLang === "en" ? en : vi;
}

function isQuoteMachine(machine) {
  return !machineFtCode(machine) && !machineFaCode(machine);
}

function machineDetailTabs(machine) {
  const settings = { [MACHINE_SETTINGS_KEY]: MACHINE_SETTINGS_LABEL };
  if (isMechanicalDept()) {
    // Tab Spec của Thiết kế cơ khí đã bỏ; máy từng nhập spec vẫn có tab này để không mất dữ liệu.
    return { ...MECHANICAL_DEPT_TABS, ...(machine.mechanicalSpecs?.length && { spec: MACHINE_GROUPS.spec }), ...settings };
  }
  return { ...(isQuoteMachine(machine) ? MACHINE_QUOTE_TABS : MACHINE_DETAIL_TABS), ...settings };
}

function machineTaskGroups(machine) {
  if (isMechanicalDept()) return MECHANICAL_DEPT_TASK_GROUPS;
  return isQuoteMachine(machine) ? Object.keys(MACHINE_QUOTE_GROUPS) : MACHINE_TASK_GROUPS;
}

// Công việc báo giá chỉ hiển thị ở giai đoạn báo giá, các công việc còn lại chỉ hiển thị sau khi nhận đơn hàng.
// Công việc của Thiết kế cơ khí hiển thị ở mọi giai đoạn.
function isMachineStageTask(machine, task) {
  if (isMechanicalDept(task.departmentId)) return true;
  return isQuoteMachine(machine) === Object.hasOwn(MACHINE_QUOTE_GROUPS, task.machineGroup || "");
}

function machineGroupLabel(key) {
  const tabs = { ...MACHINE_OLD_GROUPS, ...MECHANICAL_DEPT_TABS, ...MACHINE_DETAIL_TABS, ...MACHINE_QUOTE_GROUPS, masterList: MASTER_LIST_LABEL,
    [MACHINE_SETTINGS_KEY]: MACHINE_SETTINGS_LABEL, ...(isMechanicalDept() && MECHANICAL_DEPT_TABS) };
  const labels = Object.hasOwn(tabs, key) ? tabs[key] : null;
  return labels ? machineText(...labels) : machineText("Chưa phân nhóm", "Uncategorized");
}

function machineGroupPic(group) {
  return Object.hasOwn(MACHINE_GROUP_PICS, group || "") ? machineText(...MACHINE_GROUP_PICS[group]) : "";
}

function taskPicName(task) {
  return machineGroupPic(task.machineGroup) || employeeById(task.assigneeId)?.name || t("unassigned");
}

// Người đã gán từ trước vẫn được lưu, nhưng không tính là PIC khi nhóm có PIC cố định.
function isTaskPic(task, employeeId) {
  return !machineGroupPic(task.machineGroup) && task.assigneeId === employeeId;
}

function machineTaskTypeOptions(machine) {
  if (isMechanicalDept()) {
    return ["other", ...MECHANICAL_DEPT_TASK_GROUPS.filter((group) => group !== "other")].map((group) =>
      `<option value="${group}">${machineGroupLabel(group)}</option>`).join("");
  }
  if (machine && isQuoteMachine(machine)) {
    return Object.keys(MACHINE_QUOTE_GROUPS).map((group) =>
      `<option value="${group}">${machineGroupLabel(group)}</option>`).join("");
  }
  return ["other", ...MACHINE_TASK_GROUPS.filter((group) => group !== "other")].map((group) => group === "mechanical"
    ? `<optgroup label="${machineGroupLabel(group)}">${Object.entries(MECHANICAL_DRAWING_SECTIONS).map(([section, item]) =>
      `<option value="mechanical:${section}">${machineText(...item.label)}</option>`).join("")}</optgroup>`
    : `<option value="${group}">${machineGroupLabel(group)}</option>`).join("");
}

function updateMachineTaskTypeSelect(machineId) {
  const select = document.getElementById("f-machine-task-type");
  select.disabled = !machineId;
  const machine = machineById(machineId);
  select.innerHTML = machineTaskTypeOptions(machine);
  // Không thêm công việc vào tab đang ẩn, vì danh sách không hiện công việc đó.
  if (machine) for (const option of select.options) option.disabled = isMachineTabHidden(machine, option.value.split(":")[0]);
  updateTaskFormPic(select.value);
}

function updateTaskFormPic(group) {
  const fixedPic = machineGroupPic(group);
  const fixedInput = document.getElementById("f-fixed-pic");
  fixedInput.value = fixedPic;
  fixedInput.hidden = !fixedPic;
  document.getElementById("f-assignee").hidden = Boolean(fixedPic);
}

function machineTaskClassification(value, machine) {
  const [group, section = ""] = value.split(":");
  if (!machineTaskGroups(machine).includes(group)) return null;
  if (group === "mechanical" ? !Object.hasOwn(MECHANICAL_DRAWING_SECTIONS, section) : section !== "") return null;
  return { machineGroup: group, mechanicalSection: section };
}

// Công việc có sẵn mà chưa ai nhập gì.
function isUntouchedTask(task) {
  return task.status === "todo" && !task.progress && task.priority === "medium" &&
    !["assigneeId", "startDate", "endDate", "deadline", "notes", "assembly"].some((field) => task[field]);
}

function isUnusedRetiredTask(task) {
  return MACHINE_RETIRED_DEFAULT_TASKS.some(({ group, key, title }) =>
    task.id === `${task.machineId}-${group}-${key}` && task.machineGroup === group && task.title === title) &&
    isUntouchedTask(task);
}

// Công việc còn mang tên cũ (oldTitle, ví dụ Thiết bị điện mua ngoài) trong khi máy đã có công việc mang tên mới của cùng việc đó.
function isOldNamedDuplicate(task, all) {
  const same = (name, title) => Boolean(name) && normalizeMachineSearch(name) === normalizeMachineSearch(title || "");
  return MACHINE_DEFAULT_TASKS.some((item) => item.alias && item.group === task.machineGroup && same(item.oldTitle, task.title) &&
    all.some((other) => other !== task && other.machineId === task.machineId && other.departmentId === task.departmentId &&
      other.machineGroup === item.group && (same(item.title, other.title) || same(item.alias, other.title))));
}

// Khi tải dữ liệu, bản trùng chưa ai nhập gì được loại ra; bản đã có dữ liệu thì giữ lại để người dùng tự xóa.
function isUnusedOldDuplicate(task, all) {
  return isUntouchedTask(task) && isOldNamedDuplicate(task, all);
}

// Công việc của hai bộ phận nằm chung một danh sách nên id của Thiết kế cơ khí có tiền tố riêng.
function machineDefaultTaskId(machineId, { group, key }, mechanical) {
  return `${machineId}-${mechanical ? "md-" : ""}${group}-${key}`;
}

// Nhận công việc có sẵn theo id (kể cả khi đã đổi tên), hoặc theo tên nếu người dùng tự thêm trong đúng tab.
function machineDefaultTask(task, list) {
  const mechanical = isMechanicalDept(task.departmentId);
  list ||= mechanical ? MECHANICAL_DEPT_DEFAULT_TASKS : [...MACHINE_DEFAULT_TASKS, ...MACHINE_OLD_DEFAULT_TASKS];
  const items = list.filter((item) => item.group === task.machineGroup);
  if (!items.length) return null;
  const title = normalizeMachineSearch(task.title || "");
  return items.find((item) => task.id === machineDefaultTaskId(task.machineId, item, mechanical)) ||
    items.find((item) => [item.title, item.alias, item.oldTitle].some((name) => name && normalizeMachineSearch(name) === title)) || null;
}

// Tab chứa công việc. Công việc lưu trước khi đổi bộ tab được đưa vào tab mới khi hiển thị, dữ liệu đã lưu giữ nguyên.
function machineTaskTab(task) {
  const group = task.machineGroup || "";
  if (isMechanicalDept(task.departmentId)) return MECHANICAL_DEPT_TASK_GROUPS.includes(group) ? group : "other";
  if (Object.hasOwn(MACHINE_QUOTE_GROUPS, group)) return group;
  if (group === "mechanicalLR") return "electricalLR";
  if (group === "purchasing" && machineDefaultTask(task, MACHINE_RETIRED_DEFAULT_TASKS)) return "electricalList";
  return MACHINE_TASK_GROUPS.includes(group) ? group : "other";
}

function isTachiaiTask(task) {
  return task.machineGroup === "testing" && machineDefaultTask(task)?.key === "tachiai";
}

// Thêm công việc có sẵn của một bộ phận vào máy. Trả về true khi có thay đổi cần lưu.
function addMachineDefaultTasks(machine, deptId = machine.departmentId) {
  const mechanical = isMechanicalDept(deptId);
  const quoting = isQuoteMachine(machine);
  if (mechanical && quoting) return false;
  const items = (mechanical ? MECHANICAL_DEPT_DEFAULT_TASKS : quoting ? MACHINE_QUOTE_DEFAULT_TASKS : MACHINE_DEFAULT_TASKS)
    .map((task) => ({ createdFlag: quoting ? "quoteTasksCreated" : "defaultTasksCreated", ...task }))
    .filter((task) => task.fixed || !machine[task.createdFlag]);
  if (!items.length ||
      !hasPermission("task:create", orderDeptId())) return false;
  const machineTasks = deptTasks(deptId).filter((task) => task.machineId === machine.id);
  // Máy đã hoàn thành chỉ thêm việc cố định, và việc đó chưa tính vào tiến độ (addedAfterFinish) để máy không bị chuyển lại
  // thành chưa xong. Máy đã qua ngày giao mà Thiết kế cơ khí chưa từng nhập công việc cũng vậy, để không bị chuyển thành trễ.
  const progress = machineDeliveryProgress(machine, machineTasks, deptId);
  const settled = isMachineFinished(machine, progress) || (progress.untracked && progress.pastDelivery);
  const defaults = settled ? items.filter((task) => task.fixed) : items;
  let changed = false;
  for (const item of defaults) {
    const { group, key, title, alias, oldTitle, renameUnused, legacyFlag, fixed } = item;
    const id = machineDefaultTaskId(machine.id, item, mechanical);
    const named = (name) => name ? machineTasks.filter((task) => task.machineGroup === group &&
      normalizeMachineSearch(task.title || "") === normalizeMachineSearch(name)) : [];
    if (named(title).length) continue;
    const renamed = named(alias);
    if (renamed.length) {
      (renamed.find((task) => task.id === id) || renamed[0]).title = title;
      changed = true;
      continue;
    }
    const existing = taskById(id);
    if (existing) {
      if (oldTitle && existing.title === oldTitle && (!renameUnused || isUntouchedTask(existing))) {
        existing.title = title;
        changed = true;
      }
      continue;
    }
    // Đã từng được tạo nhưng không còn: người dùng đã xóa, không tạo lại, trừ việc cố định.
    if (!fixed && legacyFlag && machine[legacyFlag]) continue;
    appendTask({
      id, title, departmentId: deptId, machineId: machine.id, machineGroup: group,
      mechanicalSection: group === "mechanical" ? key : "", assembly: "", assigneeId: "",
      startDate: "", endDate: "", deadline: "", notes: "", ...(settled && { addedAfterFinish: true }),
    });
    changed = true;
  }
  if (settled) return changed;
  for (const { createdFlag } of defaults) {
    if (machine[createdFlag]) continue;
    machine[createdFlag] = true;
    changed = true;
  }
  return changed;
}

async function selectWorkspaceMachine(id, group = "overview") {
  const machine = id ? machineById(id) : null;
  if (id && !isDeptMachine(machine)) return;
  if (machine) machineListTab = machineListTabOf(machine);
  orderUnlocked = false;
  const addedDefaults = machine && addMachineDefaultTasks(machine, activeDeptId);
  selectedMachineId = id;
  // Đổi sang máy đang ẩn tab này thì về Tổng quan.
  selectedMachineGroup = !id ? "" : isMachineTabHidden(machine, group) ? "overview" : group;
  editingMachineSpecId = null;
  machineTaskDraft = null;
  editingFolderLink = "";
  render();
  if (addedDefaults) await saveData();
}

function createMachineGroupTask(id, group) {
  const machine = machineById(id);
  if (!isDeptMachine(machine) ||
      !machineTaskGroups(machine).includes(group) || !hasPermission("task:create", activeDeptId)) return;
  machineTaskDraft = { machineId: id, group };
  render();
  document.getElementById("machine-task-title")?.focus();
}

function setMachineDetailTab(group) {
  const machine = machineById(selectedMachineId);
  if (!machine || !Object.hasOwn(machineDetailTabs(machine), group)) return;
  selectedMachineGroup = group;
  editingMachineSpecId = null;
  machineTaskDraft = null;
  editingFolderLink = "";
  render();
}

async function saveMachineGroupTask(event) {
  event.preventDefault();
  const draft = machineTaskDraft;
  const machine = draft && machineById(draft.machineId);
  if (!isDeptMachine(machine) || machine.id !== selectedMachineId ||
      draft.group !== selectedMachineGroup || !machineTaskGroups(machine).includes(draft.group) ||
      !hasPermission("task:create", activeDeptId)) return;
  const form = event.currentTarget;
  const fields = new FormData(form);
  const title = fields.get("title").trim();
  const assigneeId = fields.get("assigneeId") || "";
  if (!title || (assigneeId && employeeById(assigneeId)?.departmentId !== activeDeptId)) {
    form.querySelector(".form-error").textContent =
      machineText("Nhập tên công việc và kiểm tra người phụ trách.", "Enter a task name and check the assignee.");
    return;
  }
  const task = appendTask({
    title, assigneeId, departmentId: activeDeptId, machineId: machine.id,
    machineGroup: draft.group, mechanicalSection: "", assembly: fields.get("assembly")?.trim() || "",
    startDate: fields.get("startDate"), endDate: fields.get("endDate"), deadline: fields.get("deadline"),
    notes: fields.get("notes").trim(),
  });
  machineTaskDraft = null;
  render();
  document.getElementById(`machine-task-${task.id}`)?.scrollIntoView({ block: "nearest" });
  await saveData();
}

function machineWindowsPath(value) {
  const path = value.replaceAll("/", "\\");
  return /^[a-z]:\\[^<>:"|?*\u0000-\u001f]*$/i.test(path) ? path : "";
}

function machineFolderUrl(value) {
  const input = value.trim();
  if (!input) return "";
  const path = machineWindowsPath(input);
  if (path) return path;
  try {
    const url = new URL(input);
    if (url.protocol === "file:" && !url.hostname) {
      return machineWindowsPath(decodeURIComponent(url.pathname).slice(1));
    }
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function machineExplorerHref(path) {
  const encoded = Array.from(new TextEncoder().encode(path), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return "managertask-folder://open/" + encoded;
}

// "Copy as path" của Windows đặt đường dẫn trong dấu ngoặc kép.
function unquotedPath(value) {
  return value.trim().replace(/^"(.*)"$/, "$1").trim();
}

/* ---- Đường dẫn thư mục ----
   Dùng cho cột "Đường dẫn thư mục" của tab Hàng mua và khung Master List: mở, copy, sửa, hoặc "+ Add link" khi chưa có. */
// key là id công việc, MASTER_LIST_KEY, hoặc khóa dòng hàng thiếu (SHORTAGE_LINK_PREFIX + id). Mỗi lúc chỉ sửa một đường dẫn.
const MASTER_LIST_KEY = "masterList";
let editingFolderLink = "";
const folderLinkError = () => machineText("Đường dẫn cần bắt đầu bằng ổ đĩa (ví dụ Z:\\) hoặc http, https.",
      "The path must start with a drive letter (for example Z:\\) or http, https.");

// Công việc có sẵn có folderKey lưu đường dẫn ở máy (folderLinks), công việc khác lưu ở chính công việc (folderLink).
function taskFolderLink(task) {
  const { folderKey, sharedFolder = "" } = machineDefaultTask(task) || {};
  const saved = folderKey ? machineById(task.machineId)?.folderLinks?.[folderKey] : task.folderLink;
  const path = machineFolderUrl(saved || "");
  return {
    path,
    sharedPath: sharedFolder,
    // Đường dẫn cố định không sửa ở từng máy. Máy đã nhập đường dẫn riêng từ trước thì vẫn sửa được; xóa trống là về đường dẫn cố định.
    canEdit: (path || !sharedFolder) && (folderKey ? hasPermission("machine:toggle", activeDeptId) : canEditTask(task)),
  };
}

function editFolderLink(key) {
  const previous = editingFolderLink;
  editingFolderLink = key;
  render();
  if (key) document.getElementById("folder-link-input")?.select();
  else document.querySelector(`[data-edit-link="${CSS.escape(previous)}"]`)?.focus();
}

async function saveFolderLink(event) {
  event.preventDefault();
  const key = editingFolderLink;
  const machine = machineById(selectedMachineId);
  const shortageId = key.startsWith(SHORTAGE_LINK_PREFIX) ? key.slice(SHORTAGE_LINK_PREFIX.length) : "";
  const ofMachine = key === MASTER_LIST_KEY || Boolean(shortageId);
  const task = ofMachine ? null : taskById(key);
  if (!isDeptMachine(machine) || !["masterList", "purchasing", SHORTAGE_LIST_KEY].includes(selectedMachineGroup)) return;
  if (task ? task.machineId !== machine.id || !taskFolderLink(task).canEdit
    : !ofMachine || !hasPermission("machine:toggle", activeDeptId)) return;
  const form = event.currentTarget;
  const value = unquotedPath(new FormData(form).get("path"));
  const path = machineFolderUrl(value);
  if (value && !path) {
    form.querySelector(".form-error").textContent = folderLinkError();
    return;
  }
  if (shortageId) {
    editFolderLink("");
    return updateShortage(shortageId, "folder", path);
  }
  const folderKey = task && machineDefaultTask(task)?.folderKey;
  if (key === MASTER_LIST_KEY) machine.masterListPath = path;
  else if (folderKey) machine.folderLinks = { ...machine.folderLinks, [folderKey]: path };
  else task.folderLink = path;
  editFolderLink("");
  await saveData();
}

async function copyFolderLink(button) {
  const text = button.dataset.path;
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    // Trang mở bằng http trong mạng nội bộ không có navigator.clipboard.
    const area = document.createElement("textarea");
    area.value = text;
    area.style.cssText = "position:fixed;opacity:0";
    document.body.append(area);
    area.select();
    copied = document.execCommand("copy");
    area.remove();
    button.focus({ preventScroll: true });
  }
  const label = copied ? machineText("Đã copy", "Copied") : machineText("Không copy được", "Copy failed");
  const original = button.dataset.label;
  button.innerHTML = ic(copied ? "check" : "alert");
  button.classList.toggle("copied", copied);
  button.title = label;
  button.setAttribute("aria-label", label);
  clearTimeout(button.copyTimer);
  button.copyTimer = setTimeout(() => {
    button.innerHTML = ic("copy");
    button.classList.remove("copied");
    button.title = original;
    button.setAttribute("aria-label", original);
  }, 1500);
}

// Tên hiển thị của đường dẫn: thư mục hoặc file cuối cùng ở dòng trên, phần còn lại ở dòng dưới.
function folderLinkNames(path) {
  if (/^[a-z]:\\/i.test(path)) {
    const parts = path.split("\\").filter(Boolean);
    return parts.length > 1 ? { name: parts.pop(), parent: parts.join("\\") + "\\" } : { name: path, parent: "" };
  }
  const url = new URL(path);
  return { name: url.hostname, parent: url.pathname === "/" ? "" : url.pathname + url.search };
}

function renderFolderLinkForm(path, placeholder) {
  return `<form class="folder-link-form" onsubmit="saveFolderLink(event)" onkeydown="if(event.key==='Escape')editFolderLink('')">
    <input id="folder-link-input" name="path" value="${escapeAttr(path)}" placeholder="${escapeAttr(placeholder)}"
      aria-label="${machineText("Đường dẫn thư mục", "Folder path")}" autocomplete="off" spellcheck="false">
    <button type="submit" class="folder-link-icon save" title="${t("btn_save")}" aria-label="${t("btn_save")}">${ic("check")}</button>
    <button type="button" class="folder-link-icon" title="${t("btn_cancel")}" aria-label="${t("btn_cancel")}" onclick="editFolderLink('')">${ic("x")}</button>
    <div class="form-error" role="alert"></div>
  </form>`;
}

function renderFolderLinkActions(key, path, canEdit) {
  const copyLabel = machineText("Copy đường dẫn", "Copy path");
  const editLabel = machineText("Sửa đường dẫn", "Edit path");
  return `<button type="button" class="folder-link-icon" data-path="${escapeAttr(path)}" data-label="${copyLabel}"
      title="${copyLabel}" aria-label="${copyLabel}" onclick="copyFolderLink(this)">${ic("copy")}</button>
    ${canEdit ? `<button type="button" class="folder-link-icon" data-edit-link="${escapeAttr(key)}"
      title="${editLabel}" aria-label="${editLabel}" onclick="editFolderLink(this.dataset.editLink)">${ic("pencil")}</button>` : ""}`;
}

function renderTaskFolderLink(task) {
  return renderFolderLinkCell(task.id, { placeholder: "Z:\\QuanLy\\HangMua", ...taskFolderLink(task) });
}

function renderFolderLinkCell(key, { path, sharedPath = "", canEdit, placeholder }) {
  if (canEdit && editingFolderLink === key) return renderFolderLinkForm(path, sharedPath || placeholder);
  const shown = path || sharedPath;
  if (!shown) {
    return canEdit ? `<button type="button" class="folder-link-add" data-edit-link="${escapeAttr(key)}"
      onclick="editFolderLink(this.dataset.editLink)">${ic("plus")} Add link</button>` : "—";
  }
  const { name, parent } = folderLinkNames(shown);
  return `<div class="folder-link">
    ${renderMachinePathLink(shown, "folder-link-open", `${ic("folder")}<span><b>${escapeHtml(name)}</b><small>${
      path ? escapeHtml(parent) : machineText("Folder kỳ hạn dùng chung", "Shared schedule folder")}</small></span>`,
      `title="${machineText("Mở", "Open")} ${escapeAttr(shown)}"`)}
    ${renderFolderLinkActions(key, shown, canEdit)}
  </div>`;
}

// Trang web không biết được máy đã chạy file thiết lập hay chưa, nên ghi nhớ theo xác nhận của người dùng
// trong từng trình duyệt, dùng chung cho mọi nút mở folder. Bấm lại cùng một nút trong FOLDER_RETRY_MS
// nghĩa là folder không mở: hiện lại hướng dẫn.
const FOLDER_SETUP_FILE = "Grant-Folder-Access.bat";
const FOLDER_SETUP_KEY = "folder_setup_done";
// File thiết lập bản cũ chỉ mở được folder, nên link mở file cần xác nhận riêng là đã chạy bản mới.
const FILE_SETUP_KEY = "file_setup_done";
const FOLDER_RETRY_MS = 15000;
let lastOpenedFolder = { href: "", at: 0 };

// Gắn vào onclick của mọi link managertask-folder://. Link tới file có thêm data-file.
function openMachineFolder(event) {
  const { href, dataset } = event.currentTarget;
  const isFile = Object.hasOwn(dataset, "file");
  const elapsed = href === lastOpenedFolder.href ? performance.now() - lastOpenedFolder.at : Infinity;
  // Lần bấm thứ hai của một cú bấm đúp.
  if (elapsed < 1000) {
    event.preventDefault();
    return;
  }
  if (localStorage.getItem(isFile ? FILE_SETUP_KEY : FOLDER_SETUP_KEY) && elapsed > FOLDER_RETRY_MS) {
    lastOpenedFolder = { href, at: performance.now() };
    return;
  }
  event.preventDefault();
  showFolderSetupDialog(href, isFile);
}

// Trên web server thì tải thẳng file .bat để Windows ghi nhận đúng địa chỉ nguồn. Khi mở web bằng file://,
// trình duyệt mở link đó thành văn bản, nên phải tạo file từ nội dung trong templates/folder-setup.js.
function downloadFolderSetup() {
  const link = document.createElement("a");
  link.href = FOLDER_SETUP_FILE;
  if (location.protocol === "file:") {
    // File .bat cần xuống dòng kiểu Windows, còn chuỗi trong JS chỉ có \n.
    const script = FOLDER_SETUP_SCRIPT.replace(/\r?\n/g, "\r\n");
    link.href = URL.createObjectURL(new Blob([script], { type: "application/octet-stream" }));
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }
  link.download = FOLDER_SETUP_FILE;
  link.click();
}

function showFolderSetupDialog(href, isFile = false) {
  const target = isFile ? "file" : "folder";
  const dialog = document.createElement("dialog");
  dialog.className = "leave-preview folder-setup-dialog";
  dialog.setAttribute("aria-labelledby", "folder-setup-title");
  dialog.innerHTML = `<header><strong id="folder-setup-title">${machineText(`Cần cấp quyền mở ${target} cho máy này`, `This computer needs permission to open the ${target}`)}</strong></header>
    <div class="folder-setup-body">
      <p>${machineText(`Để mở ${target} từ trang web, máy này cần chạy một file thiết lập. Mỗi người dùng Windows chỉ cần chạy một lần.`,
        `To open the ${target} from this page, this computer must run a setup file. Each Windows user only runs it once.`)}
        ${isFile && localStorage.getItem(FOLDER_SETUP_KEY) ? machineText("Bản thiết lập trước đây chỉ mở được folder, nên cần chạy lại bản mới một lần.",
          "The earlier setup could only open folders, so run the new one once.") : ""}</p>
      <ol>
        <li><b>${machineText("Tải file thiết lập", "Download the setup file")}</b>
          <button type="button" class="folder-setup-download" onclick="downloadFolderSetup()">${ic("download")} ${machineText("Tải", "Download")} ${FOLDER_SETUP_FILE}</button>
          <span>${machineText("Nếu trình duyệt cảnh báo file .bat, mở danh sách tải xuống và chọn “Giữ lại” (Keep).",
            "If the browser warns about the .bat file, open the downloads list and choose “Keep”.")}</span></li>
        <li><b>${machineText("Chạy file vừa tải", "Run the downloaded file")}</b>
          <span>${machineText(`Mở folder Downloads, bấm đúp vào ${FOLDER_SETUP_FILE}. Nếu Windows cảnh báo, chọn “More info” rồi “Run anyway”, hoặc chọn “Run”.`,
            `Open the Downloads folder and double-click ${FOLDER_SETUP_FILE}. If Windows warns you, choose “More info” then “Run anyway”, or choose “Run”.`)}</span></li>
        <li><b>${machineText("Chờ báo hoàn tất", "Wait for it to finish")}</b>
          <span>${machineText("Cửa sổ màu đen hiện “DA THIET LAP XONG” là được. Nhấn phím bất kỳ để đóng.",
            "The black window shows “DA THIET LAP XONG” (setup complete). Press any key to close it.")}</span></li>
        <li><b>${machineText(`Mở ${target}`, `Open the ${target}`)}</b>
          <span>${machineText(`Bấm “Đã chạy xong, mở ${target}” bên dưới. Nếu trình duyệt hỏi, chọn cho phép mở. Nếu ${target} không mở, bấm lại nút vừa chọn để xem lại hướng dẫn này.`,
            `Choose “Done, open ${target}” below. If the browser asks, allow it to open. If the ${target} does not open, choose the same button again to see this guide.`)}</span></li>
      </ol>
    </div>
    <footer><button type="button" data-cancel>${machineText("Đóng", "Close")}</button>
      <a class="btn-primary" data-confirm href="${escapeAttr(href)}">${machineText(`Đã chạy xong, mở ${target}`, `Done, open ${target}`)}</a></footer>`;
  dialog.querySelector("[data-cancel]").onclick = () => dialog.close();
  dialog.querySelector("[data-confirm]").onclick = () => {
    localStorage.setItem(FOLDER_SETUP_KEY, "1");
    localStorage.setItem(FILE_SETUP_KEY, "1");
    lastOpenedFolder = { href, at: performance.now() };
    // Đóng sau khi trình duyệt đã mở link.
    setTimeout(() => dialog.close());
  };
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}

// Ở Trang chủ chưa mở bộ phận nào: đơn hàng thuộc danh sách máy của Thiết kế điện.
function orderDeptId() {
  return activeDeptId || electricalDepartment()?.id;
}

async function saveWorkspaceMachine(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (form.saving) return;
  const dept = departmentById(orderDeptId());
  const dialog = event.currentTarget.closest(".order-dialog");
  const machineId = dialog.dataset.machine;
  const machine = machineId ? machineById(machineId) : null;
  if (machineId && !isDeptMachine(machine, dept?.id)) {
    event.currentTarget.querySelector(".form-error").textContent = machineText("Đơn hàng này đã bị xóa nên không lưu được.", "This order was deleted, so it cannot be saved.");
    return;
  }
  if (!dept || !hasPermission(machine ? "machine:toggle" : "machine:add", dept.id) || (!machine && !orderUnlocked)) return;
  const fields = machine ? mergedOrderFields(event.currentTarget, machine) : new FormData(event.currentTarget);
  const name = fields.get("name").trim();
  const quantity = Number(fields.get("quantity"));
  const groupName = fields.get("groupName").trim();
  if (!name) {
    event.currentTarget.querySelector(".form-error").textContent = machineText("Vui lòng nhập tên máy.", "Enter a machine name.");
    return;
  }
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    event.currentTarget.querySelector(".form-error").textContent = machineText("Số lượng máy phải là số nguyên dương.", "Machine quantity must be a positive whole number.");
    return;
  }
  const details = {
    name,
    quantity,
    options: [...new Set(fields.getAll("machineOption").map((value) => value.trim()).filter(Boolean))],
    po: fields.get("po").trim(),
    projectCode: fields.get("projectCode").trim(),
    poNumber: fields.get("poNumber").trim(),
    model: fields.get("model").trim(),
    customer: fields.get("customer").trim(),
    manager: fields.get("manager").trim(),
    quoteDate: fields.get("quoteDate"),
    orderReceivedDate: fields.get("orderReceivedDate"),
    designFixedDate: fields.get("designFixedDate"),
    drawingIssueDate: fields.get("drawingIssueDate"),
    machineTestDate: fields.get("machineTestDate"),
    deliveryDate: fields.get("deliveryDate"),
  };
  if (machine) {
    Object.assign(machine, details);
    if (groupName) machine.groupName = groupName;
    else delete machine.groupName;
    setMachinePriority(machine, fields.get("priority"));
    delete machine.hasConveyor;
    delete machine.faCode;
    delete machine.ftCode;
    addMachineDefaultTasks(machine);
    if (isMechanicalDept()) addMachineDefaultTasks(machine, activeDeptId);
  }
  else {
    // Lưu lại sau lần lưu lỗi vẫn dùng mã cũ, để không tạo hai đơn hàng nếu lần trước thực ra đã ghi được.
    form.newMachineId ??= uid("m");
    const stored = machineById(form.newMachineId);
    const newMachine = Object.assign(stored || { id: form.newMachineId, departmentId: machineOwnerId(dept.id), completed: false }, details, groupName && { groupName });
    setMachinePriority(newMachine, fields.get("priority"));
    if (!stored) machines.unshift(newMachine);
    addMachineDefaultTasks(newMachine);
    if (mechanicalDepartment()) addMachineDefaultTasks(newMachine, mechanicalDepartment().id);
    if (view === "overview") return saveHomeOrder(form, newMachine, dept.id);
    machineListTab = "active";
  }
  orderUnlocked = false;
  render();
  dialog.close();
  await saveData();
}

// Thêm đơn hàng từ Trang chủ: chỉ báo thành công khi dữ liệu đã được ghi. Lưu lỗi thì giữ form với phần đã nhập.
async function saveHomeOrder(form, machine, deptId) {
  const dialog = form.closest("dialog");
  const submit = form.querySelector("[type=submit]");
  const error = form.querySelector(".form-error");
  const setSaving = (saving) => {
    form.saving = saving;
    form.querySelectorAll("fieldset, .machine-actions button").forEach((control) => { control.disabled = saving; });
    submit.textContent = saving ? machineText("Đang lưu...", "Saving...") : machineText("Thêm đơn hàng", "Add order");
  };
  error.textContent = "";
  setSaving(true);
  const saved = await saveData(deptId) || !IS_CONFIGURED || serverData?.machines.some(({ id }) => id === machine.id);
  setSaving(false);
  if (saved) {
    dialog.close();
    if (view === "overview") {
      render();
      showOrderAddedDialog(machine.name);
    }
    return;
  }
  // Đã rời Trang chủ trong lúc lưu: giữ đơn hàng trong dữ liệu chưa lưu để lần lưu kế tiếp ghi lại.
  if (!dialog.open) return;
  const reason = syncError;
  machines = machines.filter(({ id }) => id !== machine.id);
  tasks = tasks.filter(({ machineId }) => machineId !== machine.id);
  if (!hasUnsavedChanges()) syncError = "";
  render();
  error.textContent = `${machineText("Chưa thêm được đơn hàng.", "The order was not added.")} ${reason}`;
  error.scrollIntoView({ block: "center" });
  submit.focus();
}

// Đường mạch chạy từ hai bên vào điểm nối ở giữa rồi hiện dấu xong.
function showOrderAddedDialog(name) {
  const lists = homeDepartments().map(({ short }) => machineText(...short)).join(machineText(" và ", " and "));
  const dialog = document.createElement("dialog");
  dialog.className = "home-dialog order-added-dialog";
  dialog.setAttribute("aria-labelledby", "order-added-title");
  dialog.setAttribute("aria-describedby", "order-added-text");
  dialog.innerHTML = `<svg viewBox="0 0 440 128" aria-hidden="true">
      <g class="trace"><path pathLength="1" d="M0 96H96L128 64H184"/><path pathLength="1" d="M440 32H344L312 64H256"/></g>
      <circle class="halo" cx="220" cy="64" r="46"/><circle class="node" cx="220" cy="64" r="34"/>
      <path class="tick" pathLength="1" d="M205 65l11 11 20-22"/>
    </svg>
    <h2 id="order-added-title">${machineText("Thêm đơn hàng mới thành công", "New order added")}</h2>
    <p id="order-added-text"><strong>${escapeHtml(name)}</strong>${machineText(`Đã có trong danh sách đơn hàng của ${lists}.`, `Now in the order lists of ${lists}.`)}</p>
    <button type="button" class="btn-primary">Close</button>`;
  const leave = () => dialog.close();
  window.addEventListener("popstate", leave);
  dialog.querySelector("button").onclick = leave;
  dialog.onclose = () => {
    window.removeEventListener("popstate", leave);
    dialog.remove();
  };
  document.body.append(dialog);
  dialog.showModal();
}

async function saveMachineDrawingFolder(event) {
  event.preventDefault();
  const machine = machineById(selectedMachineId);
  const form = event.currentTarget;
  const key = form.dataset.folderKey;
  if (!isDeptMachine(machine) ||
      !DRAWING_FOLDER_TYPES[selectedMachineGroup]?.some((type) => type.key === key) ||
      !hasPermission("machine:toggle", activeDeptId)) return;
  const value = unquotedPath(new FormData(form).get("folder"));
  const folder = machineFolderUrl(value);
  if (value && !folder) {
    form.querySelector(".form-error").textContent =
      machineText("Nhập đường dẫn Windows hoặc URL hợp lệ.", "Enter a valid Windows path or URL.");
    return;
  }
  machine.folderLinks = { ...machine.folderLinks, [key]: folder };
  render();
  await saveData();
}

function machineProgress(items) {
  const done = items.filter(isTaskFinished).length;
  const late = items.filter(isOverdue).length;
  const doing = items.filter((task) => task.status === "doing").length;
  const totalProgress = items.reduce((sum, task) => sum + taskProgress(task), 0);
  return { total: items.length, done, late, doing, percent: items.length ? Math.floor(totalProgress / items.length) : 0 };
}

// Ngày Tachiai (machineTestDate) là ngày khách hàng tới xem chạy máy. Trước ngày đó phải xong mọi công việc của đơn hàng,
// trừ hồ sơ xuất máy và chính công việc Tachiai. Bắt đầu cảnh báo khi còn MACHINE_DEMO_WARNING_DAYS ngày mà chưa xong.
const MACHINE_DEMO_WARNING_DAYS = 7;
const MACHINE_DEMO_DAYS_BEFORE_DELIVERY = 10;

// Máy chưa nhập ngày Tachiai thì tạm tính theo ngày xuất hàng. Ngày tạm tính chỉ để hiển thị, không lưu vào máy.
function machineDemoDate(machine) {
  if (isQuoteMachine(machine)) return { date: "", estimated: false };
  if (machine.machineTestDate || !machine.deliveryDate) return { date: machine.machineTestDate || "", estimated: false };
  const date = new Date(machine.deliveryDate + "T00:00:00");
  date.setDate(date.getDate() - MACHINE_DEMO_DAYS_BEFORE_DELIVERY);
  return { date: `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`, estimated: true };
}

function machineDemoStatus(machine, items, today) {
  const { date, estimated } = machineDemoDate(machine);
  const required = items.filter((task) => task.machineGroup !== "shipping" && !isTachiaiTask(task));
  const remaining = required.filter((task) => !isTaskFinished(task)).length;
  const days = date ? Math.round((new Date(date + "T00:00:00") - today) / 86400000) : null;
  return {
    date, estimated, remaining, days,
    percent: machineProgress(required).percent,
    reached: required.length > 0 && !remaining && days !== null && days <= 0,
    warning: remaining > 0 && days !== null && days <= MACHINE_DEMO_WARNING_DAYS,
  };
}

function renderMachineDemoWarning({ warning, days, remaining, estimated }) {
  if (!warning) return "";
  const name = estimated ? machineText("Tachiai dự tính", "estimated Tachiai") : "Tachiai";
  const when = days > 0 ? machineText(`Còn ${days} ngày tới ngày ${name}`, `${days} days until the ${name} date`)
    : days === 0 ? machineText(`Hôm nay là ngày ${name}`, `Today is the ${name} date`)
    : machineText(`Đã quá ngày ${name} ${-days} ngày`, `The ${name} date passed ${-days} days ago`);
  return `<div class="machine-demo-warning ${days <= 0 ? "due" : ""}">${ic("alert")}
    <span>${when}, ${machineText(`còn ${remaining} công việc chưa xong`, `${remaining} tasks unfinished`)}</span></div>`;
}

function machineDeliveryProgress(machine, items, deptId = machine.departmentId, now = new Date()) {
  const quoting = isQuoteMachine(machine);
  items = items.filter((task) => isMachineProgressTask(machine, task) && task.machineGroup !== "meetings");
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const delivery = !quoting && machine.deliveryDate ? new Date(machine.deliveryDate + "T00:00:00") : null;
  // Máy đã lưu trữ được tính là đã xong, không còn cảnh báo trễ kể cả khi còn công việc chưa đóng.
  const archived = Boolean(machine.completed);
  const pastDelivery = Boolean(!archived && delivery && delivery < today);
  const open = items.filter((task) => !isTaskFinished(task));
  const lateTasks = archived ? [] : open.filter((task) => {
    const due = taskDueDate(task);
    const plannedDate = due ? new Date(due + "T00:00:00") : null;
    return pastDelivery || Boolean(plannedDate && (plannedDate < today || (delivery && plannedDate > delivery)));
  });
  const late = lateTasks.length;
  const total = items.length;
  const done = total - open.length;
  const finished = archived || (total > 0 && done === total);
  // Máy chưa từng mở ở trang Thiết kế cơ khí thì chưa có công việc, không tính là trễ.
  const untracked = isMechanicalDept(deptId) && !total;
  const status = archived ? "done" : quoting ? "quote" : finished ? "done" : untracked ? "empty"
    : late || pastDelivery ? "late" : total ? "doing" : "empty";
  const demo = machineDemoStatus(machine, items, today);
  if (archived) demo.warning = false;
  return {
    total, done, remaining: open.length, late, status, pastDelivery, untracked,
    deliveryDays: delivery ? Math.round((delivery - today) / 86400000) : null,
    doing: open.filter((task) => task.status === "doing").length,
    demo,
    percent: machineProgress(items).percent,
    latePercent: total ? Math.floor(lateTasks.reduce((sum, task) => sum + 100 - taskProgress(task), 0) / total) : 0,
  };
}

// Đơn hàng đã xong: bộ phận đã làm xong, hoặc bộ phận không có công việc nào còn Thiết kế điện đã làm xong.
function isMachineFinished(machine, progress) {
  if (progress.total || progress.status === "done") return progress.status === "done";
  return machineDeliveryProgress(machine,
    deptTasks(machine.departmentId).filter((task) => task.machineId === machine.id)).status === "done";
}

// Màu nền cảnh báo ở danh sách máy: "late" (đỏ) khi máy trễ tiến độ, "soon" (vàng) khi còn việc chưa xong
// mà ngày Tachiai hoặc ngày giao hàng còn không quá MACHINE_DEMO_WARNING_DAYS ngày. Máy báo giá và máy đã xong không cảnh báo.
function machineDueAlert({ status, demo, deliveryDays, untracked }) {
  if (untracked) return "";
  if (status === "late") return "late";
  if (status === "quote" || status === "done") return "";
  return demo.warning || (deliveryDays !== null && deliveryDays <= MACHINE_DEMO_WARNING_DAYS) ? "soon" : "";
}

function machineOptions(machine) {
  if (Array.isArray(machine?.options)) return machine.options;
  return machine?.hasConveyor ? ["Băng tải"] : [];
}

// Mã quản lý của Tazmo (FA#...) lưu ở trường po, mã quản lý của Facility (FT-...) lưu ở trường projectCode, Số PO của khách lưu ở trường poNumber.
// faCode/ftCode chỉ có ở máy đã lưu bằng phiên bản trước; lần lưu kế tiếp sẽ gộp về hai trường trên.
function machineFaCode(machine) { return machine?.faCode || machine?.po || ""; }
function machineFtCode(machine) { return machine?.ftCode || machine?.projectCode || ""; }

// Ở giai đoạn báo giá, "Thiết kế báo giá" hiển thị thay cho ngày giao hàng.
function machineDeliveryText(machine) {
  return isQuoteMachine(machine) ? machineText(...MACHINE_QUOTE_LABEL)
    : t("machine_delivery_date", { date: fmtDate(machine.deliveryDate) });
}

function machinePriority(machine) {
  return Object.hasOwn(MACHINE_PRIORITIES, machine?.priority) ? machine.priority : "normal";
}

function machinePriorityLabel(key) {
  return machineText(...MACHINE_PRIORITIES[machinePriority({ priority: key })].label);
}

function setMachinePriority(machine, priority) {
  if (priority === "normal") delete machine.priority;
  else if (Object.hasOwn(MACHINE_PRIORITIES, priority)) machine.priority = priority;
}

async function changeMachinePriority(id, priority) {
  const machine = machineById(id);
  if (!isDeptMachine(machine) || !hasPermission("machine:toggle", activeDeptId)) return;
  setMachinePriority(machine, priority);
  render();
  await saveData();
}

function renderMachinePriorityOptions(machine) {
  const current = machinePriority(machine);
  return Object.keys(MACHINE_PRIORITIES).map((key) =>
    `<option value="${key}" ${key === current ? "selected" : ""}>${machinePriorityLabel(key)}</option>`).join("");
}

function changeMachineSort(sort) {
  if (!Object.hasOwn(MACHINE_SORTS, sort)) return;
  machineSort = sort;
  localStorage.setItem("machine_sort", sort);
  render();
  document.getElementById("machine-search-results").scrollTop = 0;
}

function changeMachineView(view) {
  if (!Object.hasOwn(MACHINE_VIEWS, view) || view === machineView) return;
  machineView = view;
  localStorage.setItem("machine_view", view);
  render();
  document.getElementById("machine-search-results").scrollTop = 0;
  document.querySelector(`.machine-view-switch [data-view="${view}"]`)?.focus();
}

function renderMachineViewSwitch() {
  return `<div class="machine-view-switch" role="group" aria-label="${machineText("Cách hiển thị", "View")}">
    ${Object.entries(MACHINE_VIEWS).map(([key, view]) => `<button type="button" data-view="${key}" aria-pressed="${key === machineView}"
      title="${machineText(...view.title)}" onclick="changeMachineView(this.dataset.view)">${ic(view.icon)} ${view.label}</button>`).join("")}
  </div>`;
}

// Các kiểu sắp xếp theo mã: từ nhỏ tới lớn, số trong mã so theo giá trị; máy chưa nhập mã nằm cuối.
const MACHINE_CODE_SORTS = {
  tazmo: machineFaCode,
  facility: machineFtCode,
  model: (machine) => machine.model || "",
};
const machineCodeCollator = new Intl.Collator("vi", { numeric: true, sensitivity: "base" });

// Khi sắp xếp theo độ ưu tiên hoặc ngày giao, máy đã hoàn thành luôn nằm cuối để ngày giao đã qua không chiếm đầu trang.
// Máy chưa có ngày giao (kể cả máy đang báo giá) nằm sau các máy đã có ngày giao.
function sortMachines(list, progress) {
  // Thứ tự đã lưu: máy mới nhập nhất ở đầu, trừ những máy người dùng đã kéo đi chỗ khác.
  if (machineSort === "manual") return list;
  // Theo thứ tự nhập, tức số thứ tự cố định. Máy vừa thêm, chưa được cấp số, là máy mới nhất.
  if (machineSort === "newest" || machineSort === "oldest") {
    const direction = machineSort === "newest" ? -1 : 1;
    const number = (machine) => machine.machineNo ?? Number.MAX_SAFE_INTEGER;
    return [...list].sort((a, b) => direction * (number(a) - number(b)));
  }
  const priorities = Object.keys(MACHINE_PRIORITIES);
  const finished = (machine) => Number(isMachineFinished(machine, progress.get(machine.id)));
  const rank = (machine) => priorities.indexOf(machinePriority(machine));
  const date = (machine) => (!isQuoteMachine(machine) && machine.deliveryDate) || "9999-12-31";
  const byPriority = (a, b) => rank(a) - rank(b);
  const byDate = (a, b) => date(a).localeCompare(date(b));
  if (Object.hasOwn(MACHINE_CODE_SORTS, machineSort)) {
    const code = MACHINE_CODE_SORTS[machineSort];
    return [...list].sort((a, b) => Number(!code(a)) - Number(!code(b)) ||
      machineCodeCollator.compare(code(a), code(b)) || byPriority(a, b) || byDate(a, b));
  }
  const [first, second] = machineSort === "delivery" ? [byDate, byPriority] : [byPriority, byDate];
  return [...list].sort((a, b) => finished(a) - finished(b) || first(a, b) || second(a, b));
}

// Gom máy theo tên nhóm đã nhập, không phân biệt chữ hoa/thường. Các nhóm theo thứ tự máy đầu tiên của nhóm.
// Máy chưa có tên nhóm nằm chung một nhóm, có key và name rỗng.
function groupMachines(list) {
  const groups = new Map();
  for (const machine of list) {
    const name = machine.groupName || "";
    const key = name.normalize("NFKC").toLowerCase();
    if (!groups.has(key)) groups.set(key, { key, name, items: [] });
    groups.get(key).items.push(machine);
  }
  return [...groups.values()];
}

function toggleMachineListGroup(key) {
  // Khi đang tìm kiếm, các nhóm luôn mở nên không ghi nhớ thao tác thu gọn.
  if (normalizeMachineSearch(machineSearchQuery)) return;
  if (!collapsedMachineGroups.delete(key)) collapsedMachineGroups.add(key);
}

const MACHINE_SCHEDULE_STATUSES = {
  quote: { label: MACHINE_QUOTE_LABEL, color: "purple" },
  doing: { label: ["Đang thực hiện", "In progress"], color: "blue" },
  done: { label: ["Hoàn thành", "Complete"], color: "green" },
  late: { label: ["Trễ tiến độ", "Behind schedule"], color: "red" },
  empty: { label: ["Chưa có công việc", "No tasks yet"], color: "task-closed-gray" },
};

function renderMachineScheduleBadge(key) {
  const status = MACHINE_SCHEDULE_STATUSES[key];
  return `<span class="badge mono machine-schedule-badge" style="color:var(--${status.color});border-color:currentColor">${machineText(...status.label)}</span>`;
}

function renderMachineOptionRow(value = "") {
  return `<div class="machine-option-row">
    <input name="machineOption" list="machine-option-suggestions" aria-label="Option"
      placeholder="${machineText("Ví dụ: Băng tải", "Example: Conveyor")}" value="${escapeAttr(value)}">
    <button type="button" class="machine-late" aria-label="${machineText("Xóa option", "Remove option")}"
      onclick="this.parentElement.remove()">${ic("trash")}</button>
  </div>`;
}

function addMachineOptionRow(button) {
  button.insertAdjacentHTML("beforebegin", renderMachineOptionRow());
  button.previousElementSibling.querySelector("input").focus();
}

// Trưởng phòng của một bộ phận, nhận theo chức vụ ở tab Nhân viên. Chưa ai có chức vụ này thì lấy người có quyền Quản lý bộ phận.
function departmentHeads(dept) {
  const members = deptEmployees(dept.id);
  const heads = members.filter((employee) => {
    const role = normalizeMachineSearch(employee.role || "");
    return role.includes("truong phong") && !/\bpho\b/.test(role);
  });
  return heads.length ? heads : members.filter((employee) => employee.accessLevel === "dept_manager");
}

// Máy lưu tên người quản lý chính. Tên đã lưu mà không còn là trưởng phòng vẫn có trong danh sách để không bị mất khi lưu lại.
function renderMachineManagerOptions(machine) {
  const saved = machine?.manager || "";
  const names = new Map();
  const missing = [];
  for (const dept of [electricalDepartment(), mechanicalDepartment()].filter(Boolean)) {
    const heads = departmentHeads(dept);
    if (!heads.length) missing.push(dept.name);
    for (const { name } of heads) if (!names.has(name)) names.set(name, `${name} (${dept.name})`);
  }
  if (saved && !names.has(saved)) names.set(saved, saved);
  return `<option value="">${machineText("Chưa chọn", "Not selected")}</option>
    ${Array.from(names, ([name, label]) => `<option value="${escapeAttr(name)}" ${name === saved ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}
    ${missing.map((name) => `<option disabled>${escapeHtml(name)}: ${machineText("chưa có Trưởng phòng ở tab Nhân viên", "no department head in Employees")}</option>`).join("")}`;
}

function renderWorkspaceMachineForm(machine) {
  const options = machineOptions(machine);
  const suggestions = new Set(["Băng tải", ...deptMachines(orderDeptId()).flatMap(machineOptions)]);
  const groupNames = groupMachines(deptMachines(orderDeptId())).map((group) => group.name).filter(Boolean);
  return `
    <form class="task-form machine-work-form machine-order-form" onsubmit="saveWorkspaceMachine(event)">
      <fieldset class="machine-form-section">
        <legend>${machineText("Đơn hàng", "Order")}</legend>
        <div class="machine-form-grid">
        <label>${machineText("Tên máy", "Machine name")}<input name="name" required value="${escapeAttr(machine?.name || "")}"></label>
        <label>${machineText("Khách hàng", "Customer")}<input name="customer" value="${escapeAttr(machine?.customer || "")}"></label>
        <label>${machineText("Quản lý chính", "Main manager")}<select name="manager">${renderMachineManagerOptions(machine)}</select></label>
        <label>${machineText("Tên nhóm", "Group name")}<input name="groupName" list="machine-group-suggestions" value="${escapeAttr(machine?.groupName || "")}">
          <datalist id="machine-group-suggestions">
            ${groupNames.map((name) => `<option value="${escapeAttr(name)}"></option>`).join("")}
          </datalist></label>
        <label>${machineText("Số lượng máy", "Machine quantity")}<input name="quantity" type="number" min="1" step="1" required value="${escapeAttr(String(machine?.quantity ?? 1))}"></label>
        <label>${machineText("Độ ưu tiên", "Priority")}<select name="priority">${renderMachinePriorityOptions(machine)}</select></label>
        </div>
      </fieldset>
      <fieldset class="machine-form-section">
        <legend>${machineText("Mã và model", "Codes and model")}</legend>
        <div class="machine-form-grid">
        <label>${machineText("Mã quản lý Tazmo", "Tazmo management code")}<input name="po" placeholder="FA#" value="${escapeAttr(machineFaCode(machine))}"></label>
        <label>${machineText("Mã quản lý Facility", "Facility management code")}<input name="projectCode" placeholder="FT-" value="${escapeAttr(machineFtCode(machine))}"></label>
        <label>${machineText("Số PO", "PO number")}<input name="poNumber" value="${escapeAttr(machine?.poNumber || "")}"></label>
        <label>Model<input name="model" value="${escapeAttr(machine?.model || "")}"></label>
        </div>
      </fieldset>
      <fieldset class="machine-form-section milestones">
        <legend>${machineText("Mốc thời gian", "Milestones")}</legend>
        <div class="machine-form-grid">
        <label>${machineText("Ngày thiết kế báo giá", "Quotation design date")}<input name="quoteDate" type="date" value="${escapeAttr(machine?.quoteDate || "")}"></label>
        <label>${machineText("Ngày nhận đơn hàng", "Order received date")}<input name="orderReceivedDate" type="date" value="${escapeAttr(machine?.orderReceivedDate || "")}"></label>
        <label>${machineText("Ngày chốt thiết kế", "Design finalized date")}<input name="designFixedDate" type="date" value="${escapeAttr(machine?.designFixedDate || "")}"></label>
        <label>${machineText("Ngày xuất bản vẽ", "Drawing issue date")}<input name="drawingIssueDate" type="date" value="${escapeAttr(machine?.drawingIssueDate || "")}"></label>
        <label>${machineText("Ngày Tachiai", "Tachiai date")}<input name="machineTestDate" type="date" value="${escapeAttr(machine?.machineTestDate || "")}"></label>
        <label>${machineText("Ngày giao hàng", "Delivery date")}<input name="deliveryDate" type="date" value="${escapeAttr(machine?.deliveryDate || "")}"></label>
        </div>
      </fieldset>
      <fieldset class="machine-form-section options">
        <legend>${machineText("Option", "Options")}</legend>
        <div class="machine-form-grid">
          <datalist id="machine-option-suggestions">
            ${Array.from(suggestions, (value) => `<option value="${escapeAttr(value)}"></option>`).join("")}
          </datalist>
          ${(options.length ? options : [""]).map(renderMachineOptionRow).join("")}
          <button type="button" onclick="addMachineOptionRow(this)">${ic("plus")} ${machineText("Thêm option", "Add option")}</button>
        </div>
      </fieldset>
      <div class="form-error" role="alert"></div>
      <div class="machine-actions">
        <span class="order-changes" role="status"></span>
        <button type="button" data-close>${t("btn_cancel")}</button>
        <button type="submit" class="btn-primary">${machine ? machineText("Lưu thay đổi", "Save changes") : machineText("Thêm đơn hàng", "Add order")}</button>
      </div>
      <div class="machine-actions order-discard" role="alert" hidden>
        <strong>${machine ? machineText("Bỏ các thay đổi chưa lưu?", "Discard unsaved changes?") : machineText("Bỏ đơn hàng đang nhập?", "Discard this new order?")}</strong>
        <button type="button" data-discard>${machine ? machineText("Bỏ thay đổi", "Discard changes") : machineText("Bỏ đơn hàng", "Discard order")}</button>
        <button type="button" class="btn-primary" data-keep>${machine ? machineText("Tiếp tục sửa", "Keep editing") : machineText("Tiếp tục nhập", "Keep entering")}</button>
      </div>
    </form>`;
}

function orderFieldValue(fields, name) {
  return JSON.stringify(fields.getAll(name).filter(Boolean));
}

function changedOrderFields(form) {
  const fields = new FormData(form);
  return [...new Set([...form.openedFields.keys(), ...fields.keys()])]
    .filter((name) => orderFieldValue(fields, name) !== orderFieldValue(form.openedFields, name));
}

// Trong lúc cửa sổ sửa đang mở, người khác có thể đã lưu mục khác của cùng đơn hàng.
// Chỉ lấy các mục vừa sửa, mục không đụng tới giữ theo dữ liệu mới nhất.
function mergedOrderFields(form, machine) {
  const template = document.createElement("template");
  template.innerHTML = renderWorkspaceMachineForm(machine);
  const merged = new FormData(template.content.querySelector("form"));
  const fields = new FormData(form);
  for (const name of changedOrderFields(form)) {
    merged.delete(name);
    for (const value of fields.getAll(name)) merged.append(name, value);
  }
  return merged;
}

function openMachineEditDialog() {
  const machine = machineById(selectedMachineId);
  if (isDeptMachine(machine) && hasPermission("machine:toggle", activeDeptId)) openOrderDialog(machine);
}

// Chỉ gọi sau khi đã nhập đúng password thêm đơn hàng.
function openNewOrderDialog() {
  if (!["overview", "department"].includes(view) || !hasPermission("machine:add", orderDeptId())) return;
  orderUnlocked = true;
  openOrderDialog(null);
}

// Cửa sổ tạo đơn hàng (machine là null) hoặc sửa đơn hàng. Nền phía sau tối lại và không bấm được. Bấm ra ngoài không đóng cửa sổ,
// đóng khi còn thay đổi chưa lưu thì hỏi lại.
function openOrderDialog(machine) {
  const dialog = document.createElement("dialog");
  dialog.className = view === "overview" ? "order-dialog home-dialog" : "order-dialog";
  dialog.dataset.machine = machine?.id || "";
  dialog.setAttribute("aria-labelledby", "order-dialog-title");
  dialog.innerHTML = `<header>
      <h2 id="order-dialog-title" tabindex="-1">${machine ? machineText("Sửa thông tin đơn hàng", "Edit order information") : machineText("Thêm đơn hàng mới", "Add new order")}</h2>
      <p>${machine ? `${machineFaCode(machine).trim() ? renderMachineCode(machine) : ""}<span>${escapeHtml(machine.name)}</span>`
        : `<span>${machineText("Chỉ bắt buộc nhập Tên máy và Số lượng máy.", "Only the machine name and quantity are required.")}</span>`}</p>
      <button type="button" class="order-dialog-close" data-close aria-label="${machineText("Đóng", "Close")}">${ic("x")}</button>
    </header>
    ${renderWorkspaceMachineForm(machine)}`;
  const form = dialog.querySelector("form");
  const actions = form.querySelector(".machine-actions");
  const discard = form.querySelector(".order-discard");
  form.openedFields = new FormData(form);
  const askDiscard = (ask) => {
    actions.hidden = ask;
    discard.hidden = !ask;
    if (ask) discard.querySelector("[data-keep]").focus();
  };
  const showChanges = () => {
    askDiscard(false);
    if (!machine) return;
    const changed = changedOrderFields(form);
    const names = changed.map((name) => name === "machineOption" ? "Option"
      : form.elements.namedItem(name).closest("label").firstChild.textContent.trim());
    form.querySelectorAll(".machine-form-grid > label").forEach((label) =>
      label.classList.toggle("changed", changed.includes(label.querySelector("input, select").name)));
    form.querySelector(".order-changes").textContent = names.length ? `${machineText("Đã đổi", "Changed")}: ${names.join(", ")}` : "";
  };
  const requestClose = () => {
    if (form.saving) return;
    if (changedOrderFields(form).length) askDiscard(true);
    else dialog.close();
  };
  form.addEventListener("input", showChanges);
  // Lưu không được thì cuộn tới dòng báo lỗi, chạy sau onsubmit của form.
  form.addEventListener("submit", () => form.querySelector(".form-error").scrollIntoView({ block: "center" }));
  // Thêm hoặc xóa dòng option không phát sự kiện input.
  new MutationObserver(showChanges).observe(form.querySelector(".options .machine-form-grid"), { childList: true });
  dialog.querySelectorAll("[data-close]").forEach((button) => { button.onclick = requestClose; });
  discard.querySelector("[data-discard]").onclick = () => dialog.close();
  discard.querySelector("[data-keep]").onclick = () => {
    askDiscard(false);
    dialog.querySelector("h2").focus();
  };
  // Chặn từ keydown: Chrome vẫn đóng dialog ở lần nhấn Esc thứ hai dù sự kiện cancel đã bị chặn.
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    requestClose();
  });
  dialog.addEventListener("cancel", (event) => {
    if (event.target !== dialog) return;
    event.preventDefault();
    requestClose();
  });
  // Nút Back của trình duyệt rời khỏi trang đang mở.
  const leave = () => dialog.close();
  window.addEventListener("popstate", leave);
  dialog.onclose = () => {
    window.removeEventListener("popstate", leave);
    dialog.remove();
    orderUnlocked = false;
    document.querySelector(machine ? ".mo-head .machine-edit-btn" : ".machine-list-heading .btn-primary")?.focus({ preventScroll: true });
  };
  document.body.append(dialog);
  dialog.showModal();
  // Sửa: chưa chọn ô nào để không gõ nhầm. Tạo mới: chọn sẵn ô Tên máy.
  (machine ? dialog.querySelector("h2") : form.elements.namedItem("name")).focus();
}

// Tên trạng thái theo từng tab. Mỗi trạng thái có tên riêng để phân biệt được trong combobox.
function machineStatusLabel(status, group) {
  if (group === "purchasing") {
    if (status === "done") return machineText("Đã nhận hàng", "Received");
    if (status === "doing") return machineText("Đã đặt hàng", "Ordered");
    if (status === "todo") return machineText("Còn thiếu / Chưa đặt", "Missing / Not ordered");
  }
  if (["mechanical", "electrical", "drawingLayout", "drawing3d", "drawingDetail", "piping"].includes(group) && status === "done") {
    return machineText("Đã xuất bản vẽ", "Drawing issued");
  }
  return statusInfo(status).label;
}

function renderMachineStatusSelect(task, group) {
  const current = statusInfo(task.status);
  // Màu của "Chưa làm" quá nhạt, dùng cho chữ sẽ trông như combobox bị khóa.
  const color = `color:var(--${current.key === "todo" ? "text-dim" : current.color});border-color:var(--${current.color})`;
  if (!canChangeTaskStatus(task, task.status)) {
    return `<span class="badge mono" style="${color}">${machineStatusLabel(current.key, group)}</span>`;
  }
  return `<select class="status-select" aria-label="${t("col_status")}" style="${color}"
    onchange="setStatus(this.closest('tr').dataset.task,this.value)">
    ${STATUS_OPTS.filter((status) => canChangeTaskStatus(task, status.key)).map((status) =>
      `<option value="${status.key}" ${status === current ? "selected" : ""}>${machineStatusLabel(status.key, group)}</option>`).join("")}
  </select>`;
}

// Mỗi bộ phận có danh sách spec riêng trên cùng một máy.
function machineSpecsField() {
  return isMechanicalDept() ? "mechanicalSpecs" : "specs";
}

function getMachineSpecs(machine) {
  if (isMechanicalDept()) return machine.mechanicalSpecs || [];
  if (Array.isArray(machine.specs)) return machine.specs;
  const folder = machine.folderLinks?.spec || "";
  if (!machine.specTitle && !machine.spec && !folder) return [];
  return [{
    id: "legacy-spec",
    title: machine.specTitle || machineGroupLabel("spec"),
    description: machine.spec || "",
    folder,
  }];
}

async function saveMachineSpec(event) {
  event.preventDefault();
  const machine = machineById(selectedMachineId);
  if (!isDeptMachine(machine) || selectedMachineGroup !== "spec" ||
      editingMachineSpecId === null || !hasPermission("machine:toggle", activeDeptId)) return;

  const form = event.currentTarget;
  const fields = new FormData(form);
  const title = fields.get("title").trim();
  const path = fields.get("folder").trim();
  const folder = machineFolderUrl(path);
  const error = form.querySelector(".form-error");
  if (!title) {
    error.textContent = machineText("Vui lòng nhập tiêu đề spec.", "Enter a spec title.");
    return;
  }
  if (path && !folder) {
    error.textContent = machineText("Nhập đường dẫn Windows hoặc URL hợp lệ.", "Enter a valid Windows path or URL.");
    return;
  }

  const specs = [...getMachineSpecs(machine)];
  const description = fields.get("description").trim();
  if (editingMachineSpecId) {
    const index = specs.findIndex((spec) => spec.id === editingMachineSpecId);
    if (index === -1) {
      error.textContent = machineText("Không tìm thấy spec cần sửa.", "The spec to edit could not be found.");
      return;
    }
    specs[index] = { ...specs[index], title, description, folder };
  } else {
    specs.push({ id: uid("spec"), title, description, folder });
  }
  machine[machineSpecsField()] = specs;
  editingMachineSpecId = null;
  render();
  await saveData();
}

async function deleteMachineSpec(specId) {
  const machine = machineById(selectedMachineId);
  if (!isDeptMachine(machine) || selectedMachineGroup !== "spec" ||
      !hasPermission("machine:toggle", activeDeptId)) return;
  const specs = getMachineSpecs(machine);
  const spec = specs.find((item) => item.id === specId);
  if (!spec || !confirm(machineText(`Xóa spec “${spec.title}” khỏi danh sách?`, `Remove “${spec.title}” from the spec list?`))) return;

  machine[machineSpecsField()] = specs.filter((item) => item.id !== specId);
  if (editingMachineSpecId === specId) editingMachineSpecId = null;
  render();
  await saveData();
}

function renderMachineSpecForm(spec) {
  return `<form class="task-form machine-work-form" onsubmit="saveMachineSpec(event)">
    <div class="machine-fields">
      <label>${machineText("Tiêu đề spec", "Spec title")}<input name="title" required value="${escapeAttr(spec?.title || "")}"></label>
      <label>${machineText("Đường dẫn thư mục", "Folder path")}<input name="folder" placeholder="Z:&#92;Spec" value="${escapeAttr(spec?.folder || "")}"></label>
    </div>
    <label>${machineText("Mô tả spec", "Spec description")}<textarea name="description" rows="4">${escapeHtml(spec?.description || "")}</textarea></label>
    <div class="form-error" role="alert"></div>
    <div class="machine-actions">
      <button class="btn-primary" type="submit">${t("btn_save")}</button>
      <button type="button" onclick="editingMachineSpecId=null;render()">${t("btn_cancel")}</button>
    </div>
  </form>`;
}

function renderMachineSpecItem(spec, canEdit) {
  const title = escapeHtml(spec.title);
  const url = machineFolderUrl(spec.folder || "");
  const heading = !url ? title : /^[a-z]:\\/i.test(url)
    ? `<a href="${machineExplorerHref(url)}" onclick="openMachineFolder(event)">${title}</a>`
    : `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${title}</a>`;
  return `<article class="machine-card">
    <div class="machine-head">
      <h3>${heading}</h3>
      ${canEdit ? `<div class="machine-actions">
        <button type="button" data-spec="${escapeAttr(spec.id)}" onclick="editingMachineSpecId=this.dataset.spec;render()">${machineText("Sửa", "Edit")}</button>
        <button type="button" class="machine-late" data-spec="${escapeAttr(spec.id)}" onclick="deleteMachineSpec(this.dataset.spec)">${machineText("Xóa", "Delete")}</button>
      </div>` : ""}
    </div>
    ${spec.description ? `<p class="machine-spec">${escapeHtml(spec.description)}</p>` : ""}
  </article>`;
}

function renderMachineSpec(machine) {
  const specs = getMachineSpecs(machine);
  const canEdit = hasPermission("machine:toggle", activeDeptId);
  const draft = specs.find((spec) => spec.id === editingMachineSpecId);
  return `<section class="machine-card machine-spec-section" aria-labelledby="machine-spec-title">
    <div class="machine-head machine-task-heading">
      <h3 id="machine-spec-title">${ic("folder")} ${machineText("Spec", "Specs")}</h3>
      ${canEdit ? `<button class="add-task-btn" type="button" onclick="editingMachineSpecId='';render()">${ic("plus")} ${machineText("Thêm spec", "Add spec")}</button>` : ""}
    </div>
    ${canEdit && (editingMachineSpecId === "" || draft) ? renderMachineSpecForm(draft) : ""}
    ${specs.length ? specs.map((spec) => renderMachineSpecItem(spec, canEdit)).join("") :
      `<div class="empty-table">${machineText("Chưa có spec.", "No specifications yet.")}</div>`}
  </section>`;
}

function orderedMechanicalTasks(items) {
  const sections = Object.keys(MECHANICAL_DRAWING_SECTIONS);
  return [
    ...sections.flatMap(key => items.filter(task => task.mechanicalSection === key)),
    ...items.filter(task => !sections.includes(task.mechanicalSection)),
  ];
}

function isMachineTabTask(task, group) {
  return machineTaskTab(task) === group;
}

// Bản vẽ cơ khí xếp theo loại bản vẽ cho tới khi người dùng tự sắp xếp; các tab khác theo thứ tự đã lưu.
function orderedMachineTasks(machine, group, items) {
  return group === "mechanical" && !machine.mechanicalTasksOrdered ? orderedMechanicalTasks(items) : items;
}

// Thứ tự hiển thị là thứ tự trong danh sách đã lưu, nên chỉ đổi chỗ trong các vị trí mà items đang giữ.
function saveOrderInSlots(list, items, ordered) {
  const slots = items.map((item) => list.indexOf(item));
  ordered.forEach((item, index) => { list[slots[index]] = item; });
}

async function moveMachineTask(id, to) {
  const machine = machineById(selectedMachineId);
  const group = selectedMachineGroup;
  if (!isDeptMachine(machine) || !hasPermission("task:edit", activeDeptId)) return;
  const items = deptTasks(activeDeptId).filter((task) => task.machineId === machine.id &&
    isMachineStageTask(machine, task) && isMachineTabTask(task, group));
  const rows = [...orderedMachineTasks(machine, group, items)];
  const from = rows.findIndex((task) => task.id === id);
  if (from === -1 || !rows[to] || from === to) return;
  rows.splice(to, 0, ...rows.splice(from, 1));
  saveOrderInSlots(tasks, items, rows);
  if (group === "mechanical") machine.mechanicalTasksOrdered = true;
  render();
  await saveData();
}

// Nắm một phần tử (ngoài các ô nhập và nút xóa) rồi kéo để đổi thứ tự; thả ra mới lưu, nhấn Esc để hủy.
// findItem luôn tìm lại phần tử vì trang có thể được vẽ lại khi đang kéo.
function startReorderDrag(event, { findItem, scrollAreaId, place, save }) {
  if (event.button !== 0 || event.pointerType !== "mouse" ||
      event.target.closest("input, select, textarea, .machine-late, .machine-archive")) return;
  const startX = event.clientX;
  const startY = event.clientY;
  let pointerX = startX;
  let pointerY = startY;
  let dragging = false;
  let scrollTimer = null;

  function placeItem() {
    const item = findItem();
    if (!item) return;
    item.classList.add("reorder-dragging");
    place(item, pointerX, pointerY);
  }
  function scrollAtEdge() {
    const area = document.getElementById(scrollAreaId);
    if (!area) return;
    const box = area.getBoundingClientRect();
    const step = pointerY < box.top + 40 ? -12 : pointerY > box.bottom - 40 ? 12 : 0;
    if (!step) return;
    area.scrollTop += step;
    placeItem();
  }
  function onMove(ev) {
    pointerX = ev.clientX;
    pointerY = ev.clientY;
    if (!dragging) {
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) return;
      dragging = true;
      getSelection().removeAllRanges();
      document.body.classList.add("reorder-active");
      scrollTimer = setInterval(scrollAtEdge, 20);
    }
    placeItem();
  }
  function finish(accepted) {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
    window.removeEventListener("keydown", onKey);
    clearInterval(scrollTimer);
    if (!dragging) return;
    document.body.classList.remove("reorder-active");
    const item = findItem();
    if (accepted && item) save([...item.parentElement.children].indexOf(item));
    // Vẽ lại để bỏ đánh dấu đang kéo và trả về thứ tự đã lưu nếu bị hủy.
    if (findItem()?.classList.contains("reorder-dragging")) render();
  }
  function onUp() {
    if (dragging) {
      // Thả chuột sau khi kéo không được tính là bấm mở công việc hoặc mở máy.
      const stopClick = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
      window.addEventListener("click", stopClick, true);
      setTimeout(() => window.removeEventListener("click", stopClick, true));
    }
    finish(true);
  }
  function onCancel() { finish(false); }
  function onKey(ev) { if (ev.key === "Escape") finish(false); }
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onCancel);
  window.addEventListener("keydown", onKey);
}

function startMachineTaskDrag(event, id) {
  startReorderDrag(event, {
    findItem: () => document.getElementById("machine-task-" + id),
    scrollAreaId: "machine-tab-scroll",
    place(row, x, y) {
      const others = [...row.parentElement.children].filter((item) => item !== row);
      const next = others.find((item) => {
        const box = item.getBoundingClientRect();
        return y < box.top + box.height / 2;
      }) || null;
      if (row.nextElementSibling !== next) row.parentElement.insertBefore(row, next);
    },
    save: (to) => moveMachineTask(id, to),
  });
}

// Chỉ đổi thứ tự trong cùng nhóm, tên nhóm của máy giữ nguyên.
async function moveMachine(id, to) {
  const machine = machineById(id);
  if (!isDeptMachine(machine) || !hasPermission("machine:toggle", activeDeptId)) return;
  const { items } = groupMachines(machinesInListTab(activeDeptId, machineListTabOf(machine))).find((group) => group.items.includes(machine));
  const from = items.indexOf(machine);
  if (!items[to] || from === to) return;
  const ordered = [...items];
  ordered.splice(to, 0, ...ordered.splice(from, 1));
  saveOrderInSlots(machines, items, ordered);
  render();
  await saveData();
}

function startMachineDrag(event, id) {
  startReorderDrag(event, {
    findItem: () => document.getElementById("machine-entry-" + id),
    scrollAreaId: "machine-search-results",
    place(card, x, y) {
      const cards = [...card.parentElement.children];
      const over = cards.find((item) => {
        const box = item.getBoundingClientRect();
        return x >= box.left && x < box.right && y >= box.top && y < box.bottom;
      });
      if (!over || over === card) return;
      if (cards.indexOf(over) > cards.indexOf(card)) over.after(card);
      else over.before(card);
    },
    save: (to) => moveMachine(id, to),
  });
}

// Phần trong ngoặc của tên việc cố định, ví dụ (Cơ khí điện), xuống dòng cả cụm.
function keepParenthesesTogether(title) {
  return title.replace(/\([^()]*\)/g, (text) => text.replaceAll(" ", "\u00a0"));
}

function renderMachineTaskRows(items, group) {
  const showProgress = group !== "meetings";
  const columns = ["col_task", "col_pic", "excel_col_start", "col_deadline", "col_status"];
  if (showProgress) columns.push("col_progress");
  const canDelete = items.some(canDeleteTask);
  const showFolder = group === "purchasing";
  if (showFolder) columns.push("col_folder_link");
  columns.push("col_notes");
  const members = deptEmployees(activeDeptId);
  const canMove = items.length > 1 && hasPermission("task:edit", activeDeptId);
  return `<div class="table-wrap"><table class="machine-task-rows ${showFolder ? "with-folder" : ""}">
    <thead><tr>${canMove ? `<th scope="col" aria-label="${machineText("Thứ tự", "Order")}"></th>` : ""}${columns.map((key) => `<th scope="col">${t(key)}</th>`).join("")}${canDelete ? `<th scope="col" aria-label="${t("btn_delete")}"></th>` : ""}</tr></thead>
    <tbody>${!items.length ? `<tr><td colspan="${columns.length + 1}" class="empty-table">${t("no_tasks_table")}</td></tr>` : ""}
    ${items.map((task) => {
    const overdue = isOverdue(task);
    const fixedPic = machineGroupPic(task.machineGroup);
    const progressScope = machineDefaultTask(task)?.progressScope;
    const disabled = hasPermission("task:edit", task.departmentId) && canEditTask(task) ? "" : "disabled";
    return `<tr class="${overdue ? "machine-task-overdue" : ""}"
      id="machine-task-${escapeAttr(task.id)}" data-task="${escapeAttr(task.id)}"
      ${canMove ? `onpointerdown="startMachineTaskDrag(event,this.dataset.task)"` : ""}
      onclick="openTaskFromRow(event,this.dataset.task)">
      ${canMove ? `<td class="machine-move-cell" title="${machineText("Kéo để đổi thứ tự", "Drag to reorder")}">${ic("grip")}</td>` : ""}
      <td class="machine-title-cell"><button type="button" class="task-title-btn" data-task="${escapeAttr(task.id)}"
        onclick="openTaskModal(this.dataset.task)">${escapeHtml(progressScope ? keepParenthesesTogether(task.title) : task.title)}</button>
        ${group === "mechanical" && task.assembly ? `<div class="machine-meta">${machineText("Cụm", "Assembly")}: ${escapeHtml(task.assembly)}</div>` : ""}
      </td>
      <td>${fixedPic ? `<span class="machine-fixed-pic">${escapeHtml(fixedPic)}</span>` : `<select aria-label="${t("col_pic")}" ${disabled}
        onchange="updateField(this.closest('tr').dataset.task,'assigneeId',this.value)">
        <option value="">${t("unassigned")}</option>
        ${members.map((member) => `<option value="${escapeAttr(member.id)}" ${member.id === task.assigneeId ? "selected" : ""}>${escapeHtml(member.name)}</option>`).join("")}
      </select>`}</td>
      ${["startDate", "deadline"].map((field) => `<td>
        ${dateField({ name: field, value: task[field], label: t(field === "startDate" ? "excel_col_start" : "col_deadline"),
          disabled: Boolean(disabled), onchange: "updateField(this.closest('tr').dataset.task,this.name,this.value)" })}
      </td>`).join("")}
      <td>
        ${renderMachineStatusSelect(task, group)}
        ${overdue ? `<span class="machine-meta machine-late">${t("overdue")}</span>` : ""}
      </td>
      ${showProgress ? `<td class="machine-progress-cell">${renderTaskProgressInput(task)}${
        progressScope ? `<small class="task-progress-scope">${machineText(...progressScope)}</small>` : ""}</td>` : ""}
      ${showFolder ? `<td class="machine-folder-cell" onclick="event.stopPropagation()">${renderTaskFolderLink(task)}</td>` : ""}
      <td class="machine-notes-cell"><textarea rows="1" aria-label="${t("col_notes")}" placeholder="${t("notes_placeholder")}"
        ${canEditTaskNotes(task) ? "" : "disabled"}
        onchange="updateField(this.closest('tr').dataset.task,'notes',this.value)">${escapeHtml(task.notes || "")}</textarea></td>
      ${canDelete ? `<td class="machine-delete-cell">${canDeleteTask(task) ? `<button type="button" class="icon-btn danger" data-task="${escapeAttr(task.id)}"
        title="${t("btn_delete")}" aria-label="${t("btn_delete")}: ${escapeAttr(task.title)}" onclick="deleteTask(this.dataset.task)">${ic("trash")}</button>` : ""}</td>` : ""}
    </tr>`;
  }).join("")}</tbody></table></div>`;
}

function renderMachineTaskDraft(machine, group) {
  const draft = machineTaskDraft;
  if (draft?.machineId !== machine.id || draft.group !== group ||
      !hasPermission("task:create", activeDeptId)) return "";
  const people = deptEmployees(activeDeptId);
  const fixedPic = machineGroupPic(group);
  return `<form class="task-form machine-work-form" onsubmit="saveMachineGroupTask(event)">
    <div class="machine-fields">
      <label>${t("col_task")}<input id="machine-task-title" name="title" required></label>
      ${group === "mechanical" ? `<label>${machineText("Cụm", "Assembly")}<input name="assembly"></label>` : ""}
      <label>${t("col_pic")}${fixedPic ? `<input value="${escapeAttr(fixedPic)}" disabled>` : `<select name="assigneeId">
        <option value="">${t("unassigned")}</option>
        ${people.map((person) => `<option value="${escapeAttr(person.id)}">${escapeHtml(person.name)}</option>`).join("")}
      </select>`}</label>
      <label>${t("col_start")}${dateField({ name: "startDate", label: t("col_start") })}</label>
      <label>${t("col_end")}${dateField({ name: "endDate", label: t("col_end") })}</label>
      <label>${t("col_deadline")}${dateField({ name: "deadline", label: t("col_deadline") })}</label>
    </div>
    <label>${t("col_notes")}<textarea name="notes" rows="2"></textarea></label>
    <div class="form-error" role="alert"></div>
    <div class="machine-actions">
      <button class="btn-primary" type="submit">${t("btn_save")}</button>
      <button type="button" onclick="machineTaskDraft=null;render()">${t("btn_cancel")}</button>
    </div>
  </form>`;
}

function renderDrawingFolders(machine, group) {
  const types = DRAWING_FOLDER_TYPES[group];
  if (!types) return "";
  const canEdit = hasPermission("machine:toggle", activeDeptId);
  const visibleTypes = types.filter((type) => !type.legacy || machine.folderLinks?.[type.key]);
  return `<section class="machine-card machine-drawing-folder">
    <h4>${machineText("Nơi lưu bản vẽ", "Drawing folders")}</h4>
    ${visibleTypes.map(({ key, label }) => {
      const savedPath = machine.folderLinks?.[key] || "";
      const url = machineFolderUrl(savedPath);
      const openLabel = machineText("Mở thư mục", "Open folder");
      return `<form class="machine-drawing-folder-row" data-folder-key="${key}" onsubmit="saveMachineDrawingFolder(event)">
        <label for="drawing-folder-${key}">${machineText(...label)}</label>
        <input id="drawing-folder-${key}" name="folder" placeholder="Z:&#92;BanVe"
          value="${escapeAttr(savedPath)}" ${canEdit ? "" : "readonly"}>
        ${canEdit ? `<button type="submit">${t("btn_save")}</button>` : ""}
        ${url ? renderMachinePathLink(url, "drawing-folder-open", openLabel) : `<button type="button" disabled>${openLabel}</button>`}
        <div class="form-error" role="alert"></div>
      </form>`;
    }).join("")}
  </section>`;
}

/* ---- Master List ----
   Mặc định tìm theo mã quản lý Facility trong MASTER_LIST_FOLDER. Máy có đường dẫn riêng (masterListPath) thì mở đường dẫn đó. */
// Từ khóa tìm trong File Explorer, ví dụ "*FT-48447". Chỉ giữ chữ, số, "-" và "_" vì mã được đưa vào cú pháp tìm kiếm của Windows.
function masterListQuery(machine) {
  const codes = machineFtCode(machine).split(/[^a-z0-9_-]+/i).filter((code) => /\d/.test(code));
  return codes.map((code) => "*" + code).join(" OR ");
}

// search-ms: là link có sẵn của Windows, mở thẳng kết quả tìm kiếm trong File Explorer, không cần file thiết lập.
function masterListSearchHref(query) {
  return `search-ms:query=${encodeURIComponent(query)}&crumb=location:${encodeURIComponent(MASTER_LIST_FOLDER)}&`;
}

function renderMachinePathLink(path, className, content, attributes = "") {
  if (!/^[a-z]:\\/i.test(path)) {
    return `<a class="${className}" href="${escapeAttr(path)}" target="_blank" rel="noopener noreferrer" draggable="false" ${attributes}>${content}</a>`;
  }
  const isFile = /\.[a-z0-9]{1,5}$/i.test(path);
  return `<a class="${className}" href="${machineExplorerHref(path)}" ${isFile ? "data-file" : ""} draggable="false" ${attributes}
    onclick="openMachineFolder(event)">${content}</a>`;
}

// Chữ "Master List" ở trang danh sách máy. Máy chưa có mã Facility thì mở folder chung.
function renderMachineMasterLink(machine) {
  const path = machineFolderUrl(machine.masterListPath || "");
  const query = masterListQuery(machine);
  const attributes = (title) => `aria-label="Master List ${escapeAttr(machine.name)}" title="${escapeAttr(title)}"`;
  if (path) return renderMachinePathLink(path, "machine-master-link", "Master List", attributes(path));
  if (query) {
    return `<a class="machine-master-link" href="${escapeAttr(masterListSearchHref(query))}" draggable="false"
      ${attributes(machineText(`Tìm ${query} trong ${MASTER_LIST_FOLDER}`, `Search ${query} in ${MASTER_LIST_FOLDER}`))}>Master List</a>`;
  }
  return renderMachinePathLink(MASTER_LIST_FOLDER, "machine-master-link unset", "Master List",
    attributes(machineText("Chưa có mã quản lý Facility: mở folder Master List chung", "No Facility code yet: opens the shared Master List folder")));
}

function renderMachineMasterList(machine) {
  const canEdit = hasPermission("machine:toggle", activeDeptId);
  const path = machineFolderUrl(machine.masterListPath || "");
  const query = masterListQuery(machine);
  const openLabel = `${ic("folder")} ${machineText("Mở", "Open")}`;
  const note = path ? "" : query ? machineText(`Tìm theo mã ${query}`, `Searches for ${query}`)
    : machineText("Chưa có mã quản lý Facility: mở folder chung", "No Facility code yet: opens the shared folder");
  return `<section class="machine-card machine-master-list">
    <h3>${ic("list")} Master List</h3>
    ${canEdit && editingFolderLink === MASTER_LIST_KEY ? renderFolderLinkForm(path, MASTER_LIST_FOLDER) : `
      <div class="master-list-path"><span>${escapeHtml(path || MASTER_LIST_FOLDER)}</span>${note ? `<small>${escapeHtml(note)}</small>` : ""}</div>
      <div class="master-list-actions">
        ${renderFolderLinkActions(MASTER_LIST_KEY, path || MASTER_LIST_FOLDER, canEdit)}
        ${!path && query ? `<a class="btn-primary" href="${escapeAttr(masterListSearchHref(query))}" draggable="false">${openLabel}</a>`
          : renderMachinePathLink(path || MASTER_LIST_FOLDER, "btn-primary", openLabel)}
      </div>`}
  </section>`;
}

/* ---- Danh sách hàng thiếu ----
   Mỗi bộ phận có danh sách riêng trên cùng một máy: { id, title, status, folder, notes }. Đây không phải công việc
   nên không tính vào tiến độ tổng thể và không vào report. */
const SHORTAGE_LIST_KEY = "shortage";
// Khóa của đường dẫn đang sửa (editingFolderLink) là "shortage:" + id dòng; NEW_SHORTAGE_KEY là dòng đang thêm.
const SHORTAGE_LINK_PREFIX = "shortage:";
const NEW_SHORTAGE_KEY = "shortage:new";
// Trạng thái trống chỉ dùng cho cả máy, khi danh sách chưa có dòng nào. Dòng chưa được đổi trạng thái là "Thiếu hàng".
const SHORTAGE_STATUSES = {
  "": { label: ["Không thiếu hàng", "No missing parts"], color: "green" },
  missing: { label: ["Thiếu hàng", "Parts missing"], color: "amber" },
  enough: { label: ["Đã đủ hàng", "All parts received"], color: "green" },
};

function machineShortagesField() {
  return isMechanicalDept() ? "mechanicalShortages" : "electricalShortages";
}

// Máy đã nhập trạng thái hoặc đường dẫn trước khi có bảng: hiện thành dòng đầu tiên, được lưu vào danh sách ở lần sửa kế tiếp.
function machineShortages(machine) {
  const saved = machine[machineShortagesField()];
  if (Array.isArray(saved)) return saved.map((item) => item.status ? item : { ...item, status: "missing" });
  const [status, folder] = isMechanicalDept() ? [machine.mechanicalShortageStatus, machine.folderLinks?.shortageMechanical]
    : [machine.electricalShortageStatus, machine.folderLinks?.shortageElectrical];
  if (!status && !folder) return [];
  return [{ id: "legacy-shortage", title: machineText(...SHORTAGE_LIST_LABEL), status: status || "missing", folder: folder || "" }];
}

function editableShortageMachine() {
  const machine = machineById(selectedMachineId);
  return isDeptMachine(machine) && selectedMachineGroup === SHORTAGE_LIST_KEY && hasPermission("machine:toggle", activeDeptId)
    ? machine : null;
}

async function updateShortage(id, field, value) {
  const machine = editableShortageMachine();
  if (!machine || !["title", "status", "folder", "notes"].includes(field)) return;
  if (field === "title" && !value.trim()) return render();
  machine[machineShortagesField()] = machineShortages(machine)
    .map((item) => item.id === id ? { ...item, [field]: value.trim() } : item);
  render();
  await saveData();
}

// Tên và đường dẫn đang nhập ở dòng thêm mới, giữ lại khi trang được vẽ lại do có dữ liệu mới từ server.
let shortageDraft = null;

function currentShortageDraft() {
  if (shortageDraft?.machineId !== selectedMachineId || shortageDraft.deptId !== activeDeptId) {
    shortageDraft = { machineId: selectedMachineId, deptId: activeDeptId, title: "", folder: "" };
  }
  return shortageDraft;
}

function closeShortageDraft() {
  shortageDraft = null;
  editFolderLink("");
}

// Lưu xong vẫn giữ dòng nhập để thêm tiếp mục khác. Đường dẫn không bắt buộc.
async function addShortage(event) {
  event.preventDefault();
  const machine = editableShortageMachine();
  const { title, folder: value } = currentShortageDraft();
  if (!machine || !title.trim()) return;
  const folder = machineFolderUrl(unquotedPath(value));
  if (value.trim() && !folder) {
    document.getElementById("shortage-new-error").textContent = folderLinkError();
    document.getElementById("shortage-new-link").focus();
    return;
  }
  machine[machineShortagesField()] = [...machineShortages(machine), { id: uid("sh"), title: title.trim(), status: "missing", ...(folder && { folder }) }];
  shortageDraft = null;
  editFolderLink(NEW_SHORTAGE_KEY);
  document.querySelector(".shortage-new")?.scrollIntoView({ block: "nearest" });
  await saveData();
}

// Các ô nằm đúng cột của bảng nên nối với form bằng thuộc tính form.
function renderShortageDraftRow(number) {
  const { title, folder } = currentShortageDraft();
  const listLabel = machineText(...SHORTAGE_LIST_LABEL);
  return `<tr class="shortage-new" onkeydown="if(event.key==='Escape')closeShortageDraft()">
    <td class="shortage-no">${number}</td>
    <td class="shortage-title"><input id="folder-link-input" form="shortage-new-form" value="${escapeAttr(title)}" required autocomplete="off" aria-label="${listLabel}"
      placeholder="${machineText("Tên hàng thiếu", "Missing part name")}" oninput="currentShortageDraft().title=this.value"></td>
    <td class="shortage-new-status">${machineText(...SHORTAGE_STATUSES.missing.label)}</td>
    <td class="machine-folder-cell"><div class="shortage-new-link">${ic("folder")}<input id="shortage-new-link" form="shortage-new-form" value="${escapeAttr(folder)}"
      autocomplete="off" spellcheck="false" aria-label="${t("col_folder_link")}" aria-describedby="shortage-new-error"
      placeholder="${machineText("Dán link file (không bắt buộc)", "Paste file link (optional)")}" oninput="currentShortageDraft().folder=this.value"></div>
      <div id="shortage-new-error" class="form-error" role="alert"></div></td>
    <td colspan="2"><form id="shortage-new-form" class="shortage-new-actions" onsubmit="addShortage(event)">
      <button type="submit" class="btn-primary">${ic("plus")} ${machineText("Thêm", "Add")}</button>
      <button type="button" onclick="closeShortageDraft()">${machineText("Đóng", "Close")}</button>
    </form></td>
  </tr>`;
}

async function deleteShortage(id) {
  const machine = editableShortageMachine();
  const item = machine && machineShortages(machine).find((entry) => entry.id === id);
  if (!item || !confirm(machineText(`Xóa “${item.title}” khỏi danh sách hàng thiếu?`, `Remove “${item.title}” from the missing parts list?`))) return;
  machine[machineShortagesField()] = machineShortages(machine).filter((entry) => entry.id !== id);
  render();
  await saveData();
}

function shortageProgress(items) {
  const enough = items.filter((item) => item.status === "enough").length;
  const missing = items.filter((item) => item.status === "missing").length;
  return { total: items.length, enough, missing, percent: items.length ? Math.floor(enough * 100 / items.length) : 0,
    status: items.length && enough === items.length ? "enough" : missing ? "missing" : "" };
}

function renderShortageRow(item, index, canEdit) {
  const disabled = canEdit ? "" : "disabled";
  const status = item.status === "enough" ? "enough" : "missing";
  const { color } = SHORTAGE_STATUSES[status];
  const id = escapeAttr(item.id);
  const listLabel = machineText(...SHORTAGE_LIST_LABEL);
  return `<tr data-shortage="${id}">
    <td class="shortage-no">${index + 1}</td>
    <td class="shortage-title"><input id="shortage-title-${id}" value="${escapeAttr(item.title)}" aria-label="${listLabel}" title="${escapeAttr(item.title)}" ${disabled}
      onchange="updateShortage(this.closest('tr').dataset.shortage,'title',this.value)"></td>
    <td><select id="shortage-status-${id}" class="status-select" aria-label="${t("col_status")}" style="color:var(--${color});border-color:var(--${color})" ${disabled}
      onchange="updateShortage(this.closest('tr').dataset.shortage,'status',this.value)">
      ${Object.entries(SHORTAGE_STATUSES).filter(([key]) => key).map(([key, { label }]) =>
        `<option value="${key}" ${key === status ? "selected" : ""}>${machineText(...label)}</option>`).join("")}
    </select></td>
    <td class="machine-folder-cell">${renderFolderLinkCell(SHORTAGE_LINK_PREFIX + item.id,
      { path: machineFolderUrl(item.folder || ""), canEdit, placeholder: "Z:\\QuanLy\\HangThieu" })}</td>
    <td class="machine-notes-cell"><textarea id="shortage-notes-${id}" rows="1" aria-label="${t("col_notes")}" placeholder="${t("notes_placeholder")}" ${disabled}
      onchange="updateShortage(this.closest('tr').dataset.shortage,'notes',this.value)">${escapeHtml(item.notes || "")}</textarea></td>
    ${canEdit ? `<td class="machine-delete-cell"><button type="button" class="icon-btn danger" title="${t("btn_delete")}"
      aria-label="${t("btn_delete")}: ${escapeAttr(item.title)}" onclick="deleteShortage(this.closest('tr').dataset.shortage)">${ic("trash")}</button></td>` : ""}
  </tr>`;
}

function renderMachineShortage(machine) {
  const canEdit = hasPermission("machine:toggle", activeDeptId);
  const items = machineShortages(machine);
  const { missing, enough } = shortageProgress(items);
  const adding = canEdit && editingFolderLink === NEW_SHORTAGE_KEY;
  const listLabel = machineText(...SHORTAGE_LIST_LABEL);
  const headings = [machineText("STT", "No."), listLabel, t("col_status"), t("col_folder_link"), t("col_notes")];
  return `<section class="machine-card">
    <div class="machine-head machine-task-heading">
      <h3>${ic("alert")} ${listLabel}</h3>
      ${canEdit ? `<div class="toolbar-actions machine-tab-actions"><button type="button" class="add-task-btn" data-edit-link="${NEW_SHORTAGE_KEY}"
        onclick="editFolderLink(this.dataset.editLink)">${ic("plus")} ${machineText("Thêm hàng thiếu", "Add missing part")}</button></div>` : ""}
    </div>
    <dl class="purchase-summary">
      <div class="missing"><dt>${machineText(...SHORTAGE_STATUSES.missing.label)}</dt><dd>${missing}</dd></div>
      <div class="done"><dt>${machineText(...SHORTAGE_STATUSES.enough.label)}</dt><dd>${enough}</dd></div>
    </dl>
    <div class="table-wrap"><table class="machine-task-rows shortage-table">
      <thead><tr>${headings.map((label) => `<th scope="col">${label}</th>`).join("")}${canEdit ? `<th scope="col" aria-label="${t("btn_delete")}"></th>` : ""}</tr></thead>
      <tbody>${items.map((item, index) => renderShortageRow(item, index, canEdit)).join("")}
      ${adding ? renderShortageDraftRow(items.length + 1)
        : items.length ? "" : `<tr><td colspan="${headings.length + 1}" class="empty-table">${machineText("Không thiếu hàng.", "No missing parts.")}</td></tr>`}
      </tbody></table></div>
  </section>`;
}

// Số mục hàng mua theo tình trạng. Màu trùng với màu trạng thái trong bảng; title ghi trạng thái tương ứng ở tab Task.
function renderPurchaseSummary({ total, doing, done }) {
  return `<dl class="purchase-summary">${[
    ["todo", machineText("Còn thiếu", "Missing"), total - doing - done, machineText("Tab Task: Chưa làm, Đang chờ", "Tasks: To do, Pending")],
    ["doing", machineText("Đã đặt, chờ nhận", "Ordered, awaiting delivery"), doing, machineText("Tab Task: Đang làm", "Tasks: In progress")],
    ["done", machineText("Đã nhận", "Received"), done, machineText("Tab Task: Hoàn thành, Đóng", "Tasks: Done, Closed")],
  ].map(([key, label, count, title]) => `<div class="${key}" title="${title}"><dt>${label}</dt><dd>${count}</dd></div>`).join("")}</dl>`;
}

function renderMachineGroup(machine, group, items) {
  if (group === "spec" && !machineTaskGroups(machine).includes(group)) return renderMachineSpec(machine);
  const canCreate = hasPermission("task:create", activeDeptId);
  const progress = machineProgress(items);
  const rows = orderedMachineTasks(machine, group, items);
  return `
    <section class="machine-card">
      ${renderMachineTaskHeading(machine, canCreate)}
      ${group === "purchasing" ? renderPurchaseSummary(progress) : ""}
      ${renderMachineTaskRows(rows, group)}
      ${renderMachineTaskDraft(machine, group)}
      ${renderDrawingFolders(machine, group)}
    </section>
    ${group === "purchasing" ? renderMachineMasterList(machine) : ""}
    ${group === "spec" ? renderMachineSpec(machine) : ""}`;
}

let deletingWorkspaceMachine = false;

async function deleteWorkspaceMachine(id) {
  const machine = machineById(id);
  if (deletingWorkspaceMachine || !isDeptMachine(machine) ||
      !hasPermission("machine:toggle", activeDeptId)) return;
  // Máy dùng chung nên xóa ở một trang sẽ mất ở cả hai bộ phận.
  const [electrical, mechanical] = [electricalDepartment(), mechanicalDepartment()].map((dept) =>
    dept ? deptTasks(dept.id).filter((task) => task.machineId === id).length : 0);
  if (!confirm(machineText(
    `Xóa máy “${machine.name}” ở cả hai bộ phận, cùng toàn bộ thông tin và công việc của máy (Thiết kế điện: ${electrical}, Thiết kế cơ khí: ${mechanical})? Thao tác này không thể hoàn tác.`,
    `Delete “${machine.name}” from both departments, with all its information and tasks (Electrical: ${electrical}, Mechanical: ${mechanical})? This cannot be undone.`,
  ))) return;

  deletingWorkspaceMachine = true;
  const removedIndex = machines.indexOf(machine);
  const removedTasks = tasks.flatMap((task, index) => task.machineId === id ? [{ task, index }] : []);
  machines.splice(removedIndex, 1);
  tasks = tasks.filter((task) => task.machineId !== id);
  const saved = await saveData();
  deletingWorkspaceMachine = false;
  if (IS_CONFIGURED && !saved) {
    if (!machineById(id)) machines.splice(removedIndex, 0, machine);
    const existingTaskIds = new Set(tasks.map((task) => task.id));
    for (const { task, index } of removedTasks) {
      if (!existingTaskIds.has(task.id)) tasks.splice(index, 0, task);
    }
    alert(machineText("Chưa lưu được thao tác xóa máy. Vui lòng thử lại.", "Could not save the machine deletion. Try again."));
  } else deleteCalc(id);
  render();
}

function normalizeMachineSearch(value) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d").trim();
}

// Tìm theo tên máy, mã quản lý Tazmo, mã quản lý Facility và model.
// Mỗi giá trị nằm trên một dòng riêng để từ khóa không khớp lẫn giữa hai giá trị.
function machineSearchText(machine) {
  return normalizeMachineSearch([machine.name, machineFtCode(machine), machineFaCode(machine), machine.model || ""].join("\n"));
}

function searchWorkspaceMachines(value) {
  machineSearchQuery = value;
  const query = normalizeMachineSearch(value);
  const results = document.getElementById("machine-search-results");
  results.scrollTop = 0;
  let hasMatch = false;
  for (const card of results.querySelectorAll("[data-search-text]")) {
    const matches = card.dataset.searchText.includes(query);
    card.hidden = !matches;
    if (matches) hasMatch = true;
  }
  for (const group of results.querySelectorAll(".machine-list-group")) {
    group.hidden = !group.querySelector("[data-search-text]:not([hidden])");
    group.open = Boolean(query) || !collapsedMachineGroups.has(group.dataset.group);
  }
  results.querySelector(".machine-search-empty").hidden = !query || hasMatch;
}

// Vòng tròn chia theo % khối lượng công việc để khớp với số % ở giữa.
function renderMachineDeliveryDonut(progress, size = 144, thickness = 17) {
  const segments = [
    { label: t("stat_completed") + " (%)", color: "green", value: progress.percent },
    { label: machineText("Chưa hoàn thành (%)", "Incomplete (%)"), color: "border-strong", value: 100 - progress.percent - progress.latePercent },
    { label: machineText("Trễ hoặc vượt ngày giao (%)", "Late or scheduled after delivery (%)"), color: "red", value: progress.latePercent },
  ];
  return buildDonut(segments, { size, thickness, centerLabel: progress.percent + "%", total: progress.total ? 100 : 0 });
}

function renderMachinePriority(machine, canEdit) {
  const key = machinePriority(machine);
  const style = `color:var(--${MACHINE_PRIORITIES[key].color});border-color:currentColor`;
  if (!canEdit) return `<span class="badge mono" style="${style}">${machinePriorityLabel(key)}</span>`;
  return `<select class="status-select" data-machine="${escapeAttr(machine.id)}" style="${style}"
    aria-label="${machineText("Độ ưu tiên", "Priority")}" title="${machineText("Độ ưu tiên", "Priority")}"
    onchange="changeMachinePriority(this.dataset.machine,this.value)">${renderMachinePriorityOptions(machine)}</select>`;
}

// Số ngày tới ngày giao hàng. Máy báo giá, máy đã xong và máy không tính trễ tiến độ thì không hiện.
function renderMachineCountdown({ deliveryDays: days, status, untracked }) {
  if (days === null || status === "done" || untracked) return "";
  const text = days > 0 ? machineText(`còn ${days} ngày`, `${days} days left`)
    : days === 0 ? machineText("hôm nay", "today") : machineText(`quá ${-days} ngày`, `${-days} days late`);
  return `<small class="${days < 0 ? "machine-late" : days <= MACHINE_DEMO_WARNING_DAYS ? "machine-row-soon" : ""}">${text}</small>`;
}

// Tiến độ vẽ như một đường mạch, điểm nối ở cuối được tô đầy khi mọi công việc đã xong.
function renderMachineTrace({ percent, done, total, late }) {
  return `<span class="machine-trace ${total && done === total ? "complete" : ""} ${total ? "" : "empty"}">
    <span class="machine-trace-line"><progress value="${percent}" max="100" aria-label="${machineText("Tiến độ công việc", "Task progress")}"></progress></span>
    <strong>${percent}%</strong>
    ${total ? `<small>${done}/${total} ${machineText("việc hoàn thành", "tasks complete")}${late
      ? `, <span class="machine-late">${late} ${machineText("quá hạn", "overdue")}</span>` : ""}</small>` : ""}
  </span>`;
}

// Mã Tazmo vẽ như ống đánh số đầu dây. Một đơn hàng có thể có nhiều mã FA#, mỗi mã một ống.
function renderMachineCode(machine) {
  const codes = machineFaCode(machine).trim().split(/[\s,;/、]+(?=FA)/i).filter(Boolean);
  if (!codes.length) return "—";
  return `<span class="machine-codes" title="${machineText("Mã quản lý Tazmo", "Tazmo code")}">${
    codes.map((code) => `<span class="machine-code">${escapeHtml(code)}</span>`).join("")}</span>`;
}

function renderMachineListCard(dept, item, progress, query, canMove) {
  const searchText = machineSearchText(item);
  const dueAlert = machineDueAlert(progress);
  const canEdit = hasPermission("machine:toggle", dept.id);
  const field = (label, value) => `<span class="machine-field"><small>${label}</small><span>${value}</span></span>`;
  return `<div class="machine-entry machine-tile ${dueAlert && `machine-due-${dueAlert}`}" id="machine-entry-${escapeAttr(item.id)}" data-machine="${escapeAttr(item.id)}"
    ${canMove ? `onpointerdown="startMachineDrag(event,this.dataset.machine)"` : ""} data-search-text="${escapeAttr(searchText)}" ${searchText.includes(query) ? "" : "hidden"}>
    <button type="button" class="machine-list-card machine-entry-open" data-machine="${escapeAttr(item.id)}"
      onclick="selectWorkspaceMachine(this.dataset.machine)">
      <span class="machine-tile-head">
        <span class="machine-tile-codes">${renderMachineCode(item)}${machineFtCode(item) ? `<span title="${machineText("Mã quản lý Facility", "Facility code")}">${escapeHtml(machineFtCode(item))}</span>` : ""}</span>
        ${renderMachineScheduleBadge(progress.status)}
      </span>
      <strong class="machine-name">${item.machineNo ? `<span class="machine-number" title="${machineText("Số thứ tự", "Number")}">${item.machineNo}</span>` : ""}${escapeHtml(item.name)}</strong>
      <span class="machine-tile-fields">
        ${field(machineText("Quản lý chính", "Main manager"), escapeHtml(item.manager || "—"))}
        ${field(machineText("Khách hàng", "Customer"), escapeHtml(item.customer || "—"))}
        ${field("Model", escapeHtml(item.model || "—"))}
        ${field(machineText("Ngày nhận đơn hàng", "Order received"), fmtDate(item.orderReceivedDate))}
        ${field(machineText("Số lượng máy", "Quantity"), escapeHtml(String(item.quantity ?? 1)))}
        ${field("Option", escapeHtml(machineOptions(item).join(", ") || "—"))}
      </span>
      ${renderMachineTrace(progress)}
      ${renderMachineDemoWarning(progress.demo)}
    </button>
    <div class="machine-tile-footer">
      ${canMove ? `<span class="machine-entry-grip" title="${machineText("Kéo để đổi thứ tự", "Drag to reorder")}">${ic("grip")}</span>` : ""}
      <span class="machine-tile-delivery">${isQuoteMachine(item) ? "" : `<small>${machineText("Ngày giao hàng", "Delivery date")}</small>
        <b>${fmtDate(item.deliveryDate)}</b> ${renderMachineCountdown(progress)}`}</span>
      ${renderMachineMasterLink(item)}
      ${renderMachinePriority(item, canEdit)}
      ${canEdit ? renderMachineArchiveButton(item) + renderMachineDeleteButton(item) : ""}
    </div>
  </div>`;
}

// Máy đang thực hiện: "Lưu trữ" để chuyển sang tab đã xong. Máy đã lưu trữ: "Khôi phục" để đưa trở lại.
function renderMachineArchiveButton(item) {
  const archived = Boolean(item.completed);
  const label = archived ? machineText("Khôi phục", "Restore") : machineText("Lưu trữ", "Archive");
  const title = archived ? machineText("Đưa máy trở lại danh sách đang thực hiện", "Move back to orders in progress")
    : machineText("Máy đã xong: chuyển sang danh sách các đơn hàng đã xong", "Finished: move to the finished orders");
  return `<button type="button" class="machine-archive" data-machine="${escapeAttr(item.id)}" title="${title}"
    aria-label="${label} ${escapeAttr(item.name)}" onclick="setMachineArchived(this.dataset.machine,${!archived})">${ic(archived ? "restore" : "archive")} <span>${label}</span></button>`;
}

function renderMachineDeleteButton(item) {
  return `<button type="button" class="machine-late machine-row-delete" data-machine="${escapeAttr(item.id)}"
    aria-label="${machineText("Xóa", "Delete")} ${escapeAttr(item.name)}" title="${machineText("Xóa", "Delete")}"
    onclick="deleteWorkspaceMachine(this.dataset.machine)">${ic("trash")}</button>`;
}

// Dòng nhắc ngày Tachiai rút gọn cho dạng list, nội dung đầy đủ nằm ở title.
function renderMachineRowDemo({ warning, days, remaining, estimated }) {
  if (!warning) return "";
  const name = estimated ? machineText("Tachiai dự tính", "Est. Tachiai") : "Tachiai";
  const when = days > 0 ? machineText(`còn ${days} ngày`, `in ${days} days`)
    : days === 0 ? machineText("hôm nay", "today") : machineText(`quá ${-days} ngày`, `${-days} days ago`);
  return `<small class="${days <= 0 ? "machine-late" : "machine-row-soon"}"
    title="${machineText(`Còn ${remaining} công việc chưa xong`, `${remaining} tasks unfinished`)}">${name}: ${when}</small>`;
}

function renderMachineListHeader(canMove, canEdit, grouped) {
  const columns = [["STT", "No."], ["Mã Tazmo", "Tazmo code"], ["Mã Facility", "Facility code"], ["Model", "Model"], ["Quản lý chính", "Main manager"], ["Đơn hàng", "Order"], ["SL", "Qty"],
    ["Ngày nhận đơn hàng", "Order received"], ["Ngày giao", "Delivery"], ["Tiến độ", "Progress"], ["Trạng thái", "Status"]];
  return `<div class="machine-list-columns ${canMove ? "movable" : ""} ${canEdit ? "editable" : ""} ${grouped ? "grouped" : ""}" aria-hidden="true">
    ${canMove ? "<span></span>" : ""}
    <div class="machine-row-cells">${columns.map((label) => `<span>${machineText(...label)}</span>`).join("")}</div>
    <span>Master List</span>
    <span>${machineText("Độ ưu tiên", "Priority")}</span>
    ${canEdit ? "<span></span>" : ""}
  </div>`;
}

function renderMachineListRow(dept, item, progress, query, canMove) {
  const searchText = machineSearchText(item);
  const dueAlert = machineDueAlert(progress);
  const canEdit = hasPermission("machine:toggle", dept.id);
  const cell = (label, value) => `<span class="machine-row-cell ${value === "—" ? "blank" : ""}" data-label="${label}">${value}</span>`;
  return `<div class="machine-entry machine-row ${dueAlert && `machine-due-${dueAlert}`} ${canEdit ? "editable" : ""}" id="machine-entry-${escapeAttr(item.id)}" data-machine="${escapeAttr(item.id)}"
    ${canMove ? `onpointerdown="startMachineDrag(event,this.dataset.machine)"` : ""} data-search-text="${escapeAttr(searchText)}" ${searchText.includes(query) ? "" : "hidden"}>
    <span class="machine-entry-grip" title="${machineText("Kéo để đổi thứ tự", "Drag to reorder")}">${ic("grip")}</span>
    <button type="button" class="machine-entry-open machine-row-cells" data-machine="${escapeAttr(item.id)}"
      onclick="selectWorkspaceMachine(this.dataset.machine)">
      ${cell(machineText("STT", "No."), item.machineNo ?? "—")}
      ${cell(machineText("Mã Tazmo", "Tazmo code"), renderMachineCode(item))}
      ${cell(machineText("Mã Facility", "Facility code"), escapeHtml(machineFtCode(item) || "—"))}
      ${cell("Model", escapeHtml(item.model || "—"))}
      ${cell(machineText("Quản lý chính", "Main manager"), escapeHtml(item.manager || "—"))}
      <span class="machine-row-name"><strong class="machine-name">${escapeHtml(item.name)}</strong>
        ${item.customer ? `<small>${escapeHtml(item.customer)}</small>` : ""}</span>
      ${cell(machineText("SL", "Qty"), escapeHtml(String(item.quantity ?? 1)))}
      ${cell(machineText("Ngày nhận đơn hàng", "Order received"), fmtDate(item.orderReceivedDate))}
      ${cell(machineText("Ngày giao", "Delivery"), isQuoteMachine(item) ? "—" : `<b>${fmtDate(item.deliveryDate)}</b>${renderMachineCountdown(progress)}`)}
      ${renderMachineTrace(progress)}
      <span class="machine-row-status">${renderMachineScheduleBadge(progress.status)}${renderMachineRowDemo(progress.demo)}</span>
    </button>
    <span class="machine-row-master">${renderMachineMasterLink(item)}</span>
    <span class="machine-row-priority">${renderMachinePriority(item, canEdit)}</span>
    ${canEdit ? `<span class="machine-row-actions">${renderMachineArchiveButton(item)}${renderMachineDeleteButton(item)}</span>` : ""}
  </div>`;
}

function machineListTabOf(machine) { return machine.completed ? "done" : "active"; }

function machinesInListTab(deptId, tab) {
  return deptMachines(deptId).filter((machine) => machineListTabOf(machine) === tab);
}

function changeMachineListTab(tab) {
  if (!Object.hasOwn(MACHINE_LIST_TABS, tab) || tab === machineListTab) return;
  machineListTab = tab;
  render();
  document.getElementById("machine-search-results").scrollTop = 0;
  document.querySelector(`.machine-list-tabs [data-tab="${tab}"]`)?.focus();
}

function renderMachineListTabs(dept) {
  return `<div class="machine-list-tabs" role="group" aria-label="${t("tab_machines_tech")}">
    ${Object.entries(MACHINE_LIST_TABS).map(([key, tab]) => `<button type="button" data-tab="${key}" aria-pressed="${key === machineListTab}"
      onclick="changeMachineListTab(this.dataset.tab)">${ic(key === "done" ? "archive" : "cog")} ${machineText(...tab.label)}
      <b>${machinesInListTab(dept.id, key).length}</b></button>`).join("")}
  </div>`;
}

function machineListProgress(dept, list) {
  const deptItems = deptTasks(dept.id);
  return new Map(list.map((item) =>
    [item.id, machineDeliveryProgress(item, deptItems.filter((task) => task.machineId === item.id), dept.id)]));
}

function renderMachineList(dept, list, progress, query) {
  const canEdit = hasPermission("machine:toggle", dept.id);
  const asRows = machineView === "list";
  const canMove = (items) => machineSort === "manual" && items.length > 1 && canEdit;
  const renderItem = asRows ? renderMachineListRow : renderMachineListCard;
  const grid = (items) => `<div class="${asRows ? `machine-rows ${canMove(items) ? "movable" : ""}` : "machine-grid"}">${items.map((item) =>
    renderItem(dept, item, progress.get(item.id), query, canMove(items))).join("")}</div>`;
  list = sortMachines(list, progress);
  const groups = groupMachines(list);
  const header = asRows && list.length ? renderMachineListHeader(groups.some((group) => canMove(group.items)), canEdit, groups.some((group) => group.key)) : "";
  if (!groups.some((group) => group.key)) return header + grid(list);
  return header + groups.map((group) => {
    const late = group.items.filter((item) => progress.get(item.id).status === "late").length;
    const visible = group.items.some((item) => machineSearchText(item).includes(query));
    return `<details class="machine-list-group" data-group="${escapeAttr(group.key)}"
      ${query || !collapsedMachineGroups.has(group.key) ? "open" : ""} ${visible ? "" : "hidden"}>
      <summary onclick="toggleMachineListGroup(this.parentElement.dataset.group)">
        <strong>${escapeHtml(group.name || machineText("Chưa có nhóm", "Ungrouped"))}</strong>
        <span>${group.items.length} ${machineText("máy", group.items.length === 1 ? "machine" : "machines")}</span>
        ${late ? `<span class="machine-late">${late} ${machineText("trễ tiến độ", "behind schedule")}</span>` : ""}
      </summary>
      ${grid(group.items)}
    </details>`;
  }).join("");
}

// Ô chọn máy hiện Mã Tazmo. Máy chưa có mã thì hiện tên, máy trùng mã thì thêm tên để phân biệt.
function machinePickerLabel(machine, list) {
  const code = machineFaCode(machine).trim();
  if (!code) return machine.name;
  return list.some((item) => item.id !== machine.id && machineFaCode(item).trim() === code) ? `${code} (${machine.name})` : code;
}

function renderMachineWorkspace(dept) {
  const all = deptMachines(dept.id);
  const machine = all.find((item) => item.id === selectedMachineId);
  // Ô chọn máy trong trang chi tiết chỉ liệt kê các máy cùng tab với máy đang mở.
  const list = machinesInListTab(dept.id, machine ? machineListTabOf(machine) : machineListTab);
  if (!machine) {
    const query = normalizeMachineSearch(machineSearchQuery);
    const progress = machineListProgress(dept, list);
    return `
      <div class="summary-heading machine-list-heading">
        ${renderMachineListTabs(dept)}
        ${all.length ? `<input class="machine-search-input" type="search"
          aria-label="${machineText("Tìm theo tên máy, mã quản lý Tazmo, mã quản lý Facility hoặc model", "Search by machine name, Tazmo or Facility management code, or model")}"
          placeholder="${machineText("Tìm tên máy, mã Tazmo, mã Facility, model", "Search name, Tazmo or Facility code, model")}"
          value="${escapeAttr(machineSearchQuery)}" oninput="searchWorkspaceMachines(this.value)">
        <label class="machine-sort">${machineText("Sắp xếp", "Sort by")}
          <select onchange="changeMachineSort(this.value)">
            ${Object.entries(MACHINE_SORTS).map(([key, label]) =>
              `<option value="${key}" ${key === machineSort ? "selected" : ""}>${machineText(...label)}</option>`).join("")}
          </select></label>
        ${renderMachineViewSwitch()}
        ${renderDepartmentReportButton(dept)}` : ""}
        ${hasPermission("machine:add", dept.id) ? `<button class="btn-primary" onclick="requestNewOrder()">${ic("lock")} ${t("btn_add_machine")}</button>` : ""}
      </div>
      <div id="machine-search-results" tabindex="0" aria-label="${t("tab_machines_tech")}">
      ${renderMachineList(dept, list, progress, query)}
      <div class="empty-table machine-search-empty" role="status" ${!list.length || !query || list.some((item) => machineSearchText(item).includes(query)) ? "hidden" : ""}>
        ${machineText("Không tìm thấy máy phù hợp.", "No matching machines.")}
      </div>
      ${list.length ? "" : `<div class="empty-table">${machineText(...MACHINE_LIST_TABS[machineListTab].empty)}</div>`}
      </div>`;
  }
  const tabs = machineDetailTabs(machine);
  if (!Object.hasOwn(tabs, selectedMachineGroup)) selectedMachineGroup = "overview";
  const items = deptTasks(dept.id).filter((task) => task.machineId === machine.id && isMachineStageTask(machine, task));
  const groupItems = (key) => items.filter((task) => isMachineTabTask(task, key));
  const canEdit = hasPermission("machine:toggle", dept.id);
  const showOverview = selectedMachineGroup === "overview";
  const currentContent = showOverview ? renderMachineOverview(machine, items, groupItems, canEdit)
    : selectedMachineGroup === "masterList" ? renderMachineMasterList(machine)
    : selectedMachineGroup === SHORTAGE_LIST_KEY ? renderMachineShortage(machine)
    : selectedMachineGroup === ELECTRICAL_CALC_KEY ? renderMachineElectrical(machine)
    : selectedMachineGroup === MACHINE_SETTINGS_KEY ? renderMachineSettings(machine, groupItems, canEdit)
    : renderMachineGroup(machine, selectedMachineGroup, groupItems(selectedMachineGroup));
  return `
    <div class="machine-detail-layout">
    <div class="machine-detail-header">
    <div class="machine-detail-heading">
      <button type="button" class="machine-back-btn" aria-label="${t("tab_machines_tech")}" title="${t("tab_machines_tech")}" onclick="selectWorkspaceMachine(null)">${ic("back")}</button>
      <select class="machine-picker" aria-label="${machineText("Mã Tazmo", "Tazmo code")}" title="${escapeAttr(machine.name)}" onchange="selectWorkspaceMachine(this.value, selectedMachineGroup)">
        ${list.map((item) => `<option value="${escapeAttr(item.id)}" ${item.id === machine.id ? "selected" : ""}>${escapeHtml(machinePickerLabel(item, list))}</option>`).join("")}
      </select>
    </div>
    <nav class="view-tabs machine-group-tabs ${isQuoteMachine(machine) ? "machine-quote-tabs" : ""}" aria-label="${machineText("Nhóm công việc", "Work categories")}">
      ${machineShownTabs(machine).map((key) => `
        <button type="button" class="view-tab ${selectedMachineGroup === key ? "active" : ""} ${isMachineTabHidden(machine, key) ? "tab-hidden" : ""}" aria-pressed="${selectedMachineGroup === key}" data-group="${key}" onclick="setMachineDetailTab(this.dataset.group)">
          ${key === MACHINE_SETTINGS_KEY ? ic("cog") : ""}${machineGroupLabel(key)}${isMachineTabHidden(machine, key) ? ` ${machineText("(đang ẩn)", "(hidden)")}` : ""}
        </button>`).join("")}
    </nav>
    </div>
    <div class="machine-detail-content">
      <div class="machine-tab-scroll" id="machine-tab-scroll" tabindex="0" role="region"
        data-machine="${escapeAttr(machine.id)}" data-group="${selectedMachineGroup}"
        aria-label="${machineGroupLabel(selectedMachineGroup)}">
        ${currentContent}
      </div>
    </div>
    </div>`;
}

function renderMachineAddActions(machine) {
  return `<div class="toolbar-actions machine-tab-actions">
        <button type="button" class="add-task-btn" data-machine="${escapeAttr(machine.id)}" data-group="${selectedMachineGroup}"
          onclick="createMachineGroupTask(this.dataset.machine,this.dataset.group)">
          ${ic("plus")} ${t("btn_add_task")}
        </button>
      </div>`;
}
