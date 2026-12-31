/* =====================================================================
   17-page-overview.js — TRANG CHỦ: chọn bộ phận Thiết kế điện / Thiết kế cơ khí
   
   ===================================================================== */

const HOME_DEPARTMENTS = {
  electrical: {
    title: ["Bộ phận thiết kế điện", "Electrical design department"],
    short: ["Thiết kế điện", "Electrical design"],
    image: "assets/home-electrical.jpg",
    // Dòng điện chạy trong mạch: mỗi nhóm là các đoạn dây theo toạ độ của ảnh (1344 x 570).
    overlay: `<svg class="home-current" viewBox="0 0 1344 570" aria-hidden="true"><defs>
      <g id="home-wires-left">
        <path d="M78 57H478V252H508M78 75H461V270H508M78 92H443V285H508M390 242V286M373 242V303H508"/>
        <path d="M117 57V128M139 75V128M161 92V128M117 237V345M139 237V345M161 237V345M161 258H241V242M139 274H257V242M117 290H275V242"/>
        <path d="M241 45V137M257 45V137M275 45V137M325 242V314H258V340M340 242V421H372M355 242V403H372M443 412H468V320H508M443 429H485V337H508"/>
        <path d="M117 428V482L122 490M139 428V486M161 428V482L156 490M139 447H197V314H237V340M237 431V468M257 431V468M275 431V468M277 342V327H309V522M257 528V555H601V533"/>
      </g>
      <g id="home-wires-gold">
        <path d="M880 247H904V108H970V125M880 264H923V218H970M880 279H1105M1014 400H1087M826 330V467H786V497M786 535V570"/>
      </g>
      <g id="home-wires-right">
        <path d="M880 297H973V363H1137M880 314H946V400H1014M880 331H923V446H1036V467H1082M880 331H904V495H1036V467M737 0V32M770 0V32M801 0V32M801 60V118M725 535V570M755 535V570"/>
        <path d="M1012 125V108H1102V31H1286V63M1286 188V292H1150V253M1010 218H1194M1218 240V292M1173 363H1185V440M1122 467H1160"/>
        <path d="M1014 554V338H1064M1080 338H1297V435M1297 474V554H1014M1250 338V374M1250 410V554"/>
      </g></defs>
      ${["left", "gold", "right"].map((wires) => `<g class="${wires}"><use href="#home-wires-${wires}" class="halo"/><use href="#home-wires-${wires}"/><use href="#home-wires-${wires}" class="core"/></g>`).join("")}
    </svg>`,
    icon: `<svg viewBox="0 0 48 48" aria-hidden="true"><path class="fill" d="M12 12h24v24H12z"/>
      <path d="M12 12h24v24H12zM18 22v8h12v-8h-3v3h-6v-3zM17 12V6M24 12V4M31 12V6M17 36v6M24 36v8M31 36v6M12 17H6M12 24H4M12 31H6M36 17h6M36 24h8M36 31h6"/>
      <path class="dot" d="M17 5h.01M24 3h.01M31 5h.01M17 43h.01M24 45h.01M31 43h.01M5 17h.01M3 24h.01M5 31h.01M43 17h.01M45 24h.01M43 31h.01"/></svg>`,
  },
  mechanical: {
    title: ["Bộ phận thiết kế cơ khí", "Mechanical design department"],
    short: ["Thiết kế cơ khí", "Mechanical design"],
    image: "assets/home-mechanical.jpg",
    video: "assets/home-mechanical.webm",
    icon: `<svg viewBox="0 0 48 48" aria-hidden="true">
      <g transform="translate(17 30)"><path class="fill" d="${gearPath(10, 14, 10.5)}"/><path d="${gearPath(10, 14, 10.5)}"/><circle r="4.5"/></g>
      <g transform="translate(36 12)"><path class="fill" d="${gearPath(8, 10, 7)}"/><path d="${gearPath(8, 10, 7)}"/><circle r="3"/></g></svg>`,
  },
};
const HOME_STAT_ICONS = {
  projects: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5 23 7.2 12 13 1 7.2zM3.6 10.6 12 15l8.4-4.4L23 12l-11 5.7L1 12zM3.6 15.4 12 19.8l8.4-4.4 2.6 1.4-11 5.7-11-5.7z"/></svg>`,
  rate: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3" d="M14.5 2.3A10 10 0 1 1 9.5 2.3"/><path d="M12 7a5 5 0 0 1 5 5h-5z"/></svg>`,
  members: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8.5" cy="7.5" r="4.3"/><path d="M.8 21v-2.6A5 5 0 0 1 5.8 13.4h5.4a5 5 0 0 1 5 5V21zM15 3.6a4.2 4.2 0 1 1 0 7.8 6.4 6.4 0 0 0 0-7.8zM17.2 13.4h1.2a4.8 4.8 0 0 1 4.8 4.8V21h-4.8v-2.6a7 7 0 0 0-1.2-5z"/></svg>`,
};
const HOME_SEARCH_LIMIT = 6;
let homeSearchQuery = "";

function homeDepartments() {
  return [["electrical", electricalDepartment()], ["mechanical", mechanicalDepartment()]]
    .filter(([, dept]) => dept).map(([key, dept]) => ({ key, dept, ...HOME_DEPARTMENTS[key] }));
}

// Đơn hàng đang triển khai: đã nhận đơn hàng (không còn ở giai đoạn báo giá) và chưa hoàn thành.
function activeProjectCount(deptId, items) {
  return deptMachines(deptId).filter((machine) => {
    const progress = machineDeliveryProgress(machine, items.filter((task) => task.machineId === machine.id), deptId);
    return progress.status !== "quote" && !isMachineFinished(machine, progress);
  }).length;
}

// Hình minh họa của thẻ; máy tắt hiệu ứng chuyển động hoặc không phát được video thì hiện ảnh tĩnh.
function renderHomeArt({ image, video, overlay = "" }) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return `<span class="home-art">${video && !still
    ? `<video src="${video}" poster="${image}" autoplay loop muted playsinline disablepictureinpicture aria-hidden="true"></video>`
    : `<img src="${image}" alt="">`}${still ? "" : overlay}</span>`;
}

function renderHomeCard({ key, dept, title, icon, ...art }) {
  const items = deptUsedTasks(dept.id);
  const finished = items.filter(isTaskFinished).length;
  const rate = items.length ? Math.round(finished * 100 / items.length) : 0;
  return `<button type="button" class="home-card ${key}" data-dept="${escapeAttr(dept.id)}" onclick="openDepartment(this.dataset.dept)">
    <span class="home-card-title"><span>${icon}${machineText(...title)}</span></span>
    ${renderHomeArt(art)}
    <span class="home-card-stats">
      <span>${HOME_STAT_ICONS.projects}<b>${activeProjectCount(dept.id, items)}</b> ${machineText("Đơn hàng đang triển khai", "Active orders")}</span><i></i>
      <span>${HOME_STAT_ICONS.rate}${machineText("Tỷ lệ hoàn thành", "Completion rate")}: <b>${rate}%</b></span><i></i>
      <span>${HOME_STAT_ICONS.members}<b>${deptEmployees(dept.id).length}</b> ${machineText("Kỹ sư", "Engineers")}</span>
    </span>
  </button>`;
}

// Tab có hai nhánh Thiết kế điện / Thiết kế cơ khí; detail là số liệu bên phải tên bộ phận, before là các dòng đứng trước.
function renderHomeMenu(iconName, label, tab, detail, before = "") {
  return `<div class="home-menu">
    <button type="button" class="home-nav-item" aria-haspopup="true">${ic(iconName)}${label}</button>
    <div class="home-popup">${before}${homeDepartments().map(({ key, dept, short, icon }) =>
      `<button type="button" class="${key}" data-dept="${escapeAttr(dept.id)}" onclick="openDepartment(this.dataset.dept,'${tab}')">
        ${icon}${machineText(...short)}<small>${detail(dept.id)}</small></button>`).join("")}</div>
  </div>`;
}

function renderHomeProjectMenu() {
  const add = hasPermission("machine:add", electricalDepartment().id)
    ? `<button type="button" class="home-new-project" onclick="this.blur();requestNewOrder()">
        ${ic("plus")}${machineText("Thêm đơn hàng mới", "Add new order")}</button>` : "";
  return renderHomeMenu("folder", machineText("Đơn hàng", "Orders"), "machines",
    (id) => `${machinesInListTab(id, "active").length} ${machineText("đơn hàng", "orders")}`,
    `${add}<h4>${machineText("Đơn hàng hiện tại", "Current orders")}</h4>`);
}

function openHomeTasks(deptId, filter) {
  openDepartment(deptId, "tasks");
  openTaskSummary(filter);
}

function renderHomeNotifications() {
  const rows = homeDepartments().flatMap(({ dept, short }) => {
    const items = deptUsedTasks(dept.id);
    return [
      ["overdue", items.filter(isOverdue).length, machineText("công việc quá hạn", "overdue tasks")],
      ["dueToday", items.filter(isTaskDueToday).length, machineText("công việc đến hạn hôm nay", "tasks due today")],
    ].filter(([, count]) => count).map(([filter, count, label]) =>
      `<button type="button" data-dept="${escapeAttr(dept.id)}" data-filter="${filter}"
        onclick="openHomeTasks(this.dataset.dept,this.dataset.filter)">${machineText(...short)}: <b>${count}</b> ${label}</button>`);
  });
  return `<div class="home-menu home-bell">
    <button type="button" class="home-icon-btn" aria-haspopup="true" aria-label="${machineText("Thông báo", "Notifications")}">
      ${ic("bell")}${rows.length ? `<i class="home-bell-dot"></i>` : ""}</button>
    <div class="home-popup">${rows.join("") ||
      `<p>${machineText("Không có công việc quá hạn hoặc đến hạn hôm nay.", "No tasks are overdue or due today.")}</p>`}</div>
  </div>`;
}

function openHomeMachine(deptId, id) {
  openDepartment(deptId, "machines");
  selectWorkspaceMachine(id);
}

function openHomeTask(deptId, id) {
  openDepartment(deptId, "tasks");
  openTaskFromList(id);
}

function searchHome(value) {
  homeSearchQuery = value;
  document.getElementById("home-search-results").innerHTML = renderHomeSearchResults();
}

function renderHomeSearchResults() {
  const query = normalizeMachineSearch(homeSearchQuery);
  if (!query) return "";
  const depts = homeDepartments();
  const foundMachines = deptMachines(electricalDepartment().id)
    .filter((machine) => machineSearchText(machine).includes(query)).slice(0, HOME_SEARCH_LIMIT);
  const foundTasks = depts.flatMap(({ dept, short }) => deptTasks(dept.id)
    .filter((task) => normalizeMachineSearch(task.title || "").includes(query)).map((task) => ({ task, dept, short })))
    .slice(0, HOME_SEARCH_LIMIT);
  if (!foundMachines.length && !foundTasks.length) {
    return `<p>${machineText("Không tìm thấy máy hoặc công việc phù hợp.", "No matching machines or tasks.")}</p>`;
  }
  return `${foundMachines.length ? `<h4>${machineText("Đơn hàng", "Orders")}</h4>` : ""}
    ${foundMachines.map((machine) => `<div class="home-search-machine"><span>${escapeHtml(machine.name)}</span>
      ${depts.map(({ dept, short }) => `<button type="button" data-dept="${escapeAttr(dept.id)}" data-machine="${escapeAttr(machine.id)}"
        onclick="openHomeMachine(this.dataset.dept,this.dataset.machine)">${machineText(...short)}</button>`).join("")}</div>`).join("")}
    ${foundTasks.length ? `<h4>${machineText("Công việc", "Tasks")}</h4>` : ""}
    ${foundTasks.map(({ task, dept, short }) => `<button type="button" data-dept="${escapeAttr(dept.id)}" data-task="${escapeAttr(task.id)}"
      onclick="openHomeTask(this.dataset.dept,this.dataset.task)">${escapeHtml(task.title)}
      <small>${machineText(...short)}${machineById(task.machineId) ? " · " + escapeHtml(machineById(task.machineId).name) : ""}</small></button>`).join("")}`;
}

// Hình nền trang chủ: sóng xanh nhạt, đường mạch điện bên trái và bánh răng bên phải.
const HOME_BACKGROUND = `<div class="home-background" aria-hidden="true">
  <svg class="home-wave-top" viewBox="0 0 470 196" preserveAspectRatio="none">
    <defs><linearGradient id="home-top" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#8fcbff"/><stop offset="1" stop-color="#dcedff"/></linearGradient></defs>
    <path d="M0 0H470C330 14 245 62 175 118S70 186 0 196Z" fill="url(#home-top)"/>
    <path class="line" d="M300 45C250 68 212 90 175 118S70 186 0 196"/>
  </svg>
  <svg class="home-circuit" viewBox="0 0 180 160">
    <path d="M0 92H42L62 70M0 104H50L106 46M80 84L116 49H156M104 103L132 73H154M0 148H66L103 112H114"/>
    <circle cx="65" cy="67" r="4"/><circle cx="110" cy="42" r="4.5"/><circle cx="161" cy="42" r="4.5"/><circle cx="159" cy="73" r="4.5"/><circle cx="119" cy="112" r="4.5"/>
  </svg>
  <svg class="home-gears" viewBox="0 0 190 160">
    <defs><linearGradient id="home-gear" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a5cdfa"/><stop offset="1" stop-color="#c3defc"/></linearGradient></defs>
    <path d="${gearPath(8, 61, 48)}M27 0A27 27 0 1 0-27 0A27 27 0 1 0 27 0Z" transform="translate(126 62)"/>
    <path d="${gearPath(8, 38, 29)}M16 0A16 16 0 1 0-16 0A16 16 0 1 0 16 0Z" transform="translate(39 120)"/></svg>
  <svg class="home-wave-right" viewBox="0 0 220 110" preserveAspectRatio="none">
    <defs><linearGradient id="home-right" x1="1" y1="0" x2=".3" y2="1"><stop stop-color="#acd3fd"/><stop offset="1" stop-color="#e3f0ff" stop-opacity="0"/></linearGradient></defs>
    <path d="M0 104C90 78 120 14 220 0V110H0Z" fill="url(#home-right)"/><path class="line" d="M60 80C110 52 140 12 220 0"/>
  </svg>
  <svg class="home-wave-bottom" viewBox="0 0 1536 190" preserveAspectRatio="none">
    <defs>
      <linearGradient id="home-bottom-back"><stop stop-color="#c0defe"/><stop offset=".45" stop-color="#e2f0ff"/><stop offset="1" stop-color="#bbdafd"/></linearGradient>
      <linearGradient id="home-bottom-front"><stop stop-color="#cfe5fe"/><stop offset=".45" stop-color="#dcecff"/><stop offset="1" stop-color="#a6cffc"/></linearGradient>
    </defs>
    <path d="M0 37C240 38 400 128 640 128C960 128 1180 4 1536 6V190H0Z" fill="url(#home-bottom-back)"/>
    <path class="line" d="M0 37C240 38 400 128 640 128C960 128 1180 4 1536 6"/>
    <path d="M0 116C150 84 270 100 400 126C560 158 740 160 900 150C1120 134 1290 24 1536 26V190H0Z" fill="url(#home-bottom-front)"/>
    <path class="line" d="M0 116C150 84 270 100 400 126C560 158 740 160 900 150C1120 134 1290 24 1536 26"/>
  </svg>
</div>`;

function renderOverviewPage() {
  return `<div class="home-page">
    ${HOME_BACKGROUND}
    <header class="home-header">
      <div class="home-logo"><img src="assets/tazmo-logo.png" alt="TAZMO"><span>VN</span></div>
      <nav class="home-nav" aria-label="${machineText("Menu chính", "Main menu")}">
        <button type="button" class="home-nav-item active" aria-current="page" onclick="backToOverview()">${ic("home")}${machineText("Trang chủ", "Home")}</button>
        ${renderHomeProjectMenu()}
        ${renderHomeMenu("users", machineText("Thành viên", "Members"), "employees",
          (id) => `${deptEmployees(id).length} ${machineText("kỹ sư", "engineers")}`)}
        ${hasPermission("data:export") ? `<button type="button" class="home-nav-item" aria-haspopup="dialog" onclick="openReportDialog()">${ic("clipboard")}Report</button>` : ""}
      </nav>
      <div class="home-tools">
        ${renderHomeNotifications()}
        <div class="home-lang">
          <button type="button" aria-pressed="${currentLang === "vi"}" onclick="setLanguage('vi')">VN</button><i></i>
          <button type="button" aria-pressed="${currentLang === "en"}" onclick="setLanguage('en')">EN</button>
        </div>
        <div class="home-search">
          ${ic("search")}
          <input id="home-search" type="search" autocomplete="off" placeholder="Search" value="${escapeAttr(homeSearchQuery)}"
            aria-label="${machineText("Tìm đơn hàng hoặc công việc", "Search orders or tasks")}" oninput="searchHome(this.value)">
          <div class="home-popup" id="home-search-results">${renderHomeSearchResults()}</div>
        </div>
        ${LOGIN_ENABLED ? `<button type="button" class="home-icon-btn" aria-label="${t("logout")}" title="${t("logout")}" onclick="logout()">${ic("logout")}</button>` : ""}
      </div>
    </header>
    <div class="sync-bar" id="sync-bar"></div>
    <main>
      <h1>${machineText("Hệ thống quản lý công việc", "Work management system")}</h1>
      <div class="home-cards">${homeDepartments().map(renderHomeCard).join("")}</div>
    </main>
  </div>`;
}
