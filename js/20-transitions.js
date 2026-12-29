/* =====================================================================
   20-transitions.js — Hiệu ứng chuyển trang và chuyển tab (View Transitions API)

   Chỉ chạy khi người dùng bấm chuyển trang hoặc tab. render() do dữ liệu cập nhật không đi qua đây.
   Trình duyệt không hỗ trợ, hoặc máy tắt hiệu ứng chuyển động, thì chuyển ngay như bình thường.
   Muốn bỏ hiệu ứng: xóa dòng nạp file này và css/transitions.css trong index.html.
   ===================================================================== */

// Các hàm chuyển trang, chuyển tab gọi từ giao diện. Hàm gọi lồng nhau chỉ tạo một hiệu ứng.
const PAGE_ACTIONS = ["openDepartment", "openHomeTasks", "openHomeMachine", "openHomeTask", "backToOverview", "followRoute"];
const TAB_ACTIONS = ["setDeptTab", "openDashboardCalendar", "openTaskSummary", "viewMachineTasks", "openTaskFromList",
  "openTaskLocation", "openHistoryTarget", "selectWorkspaceMachine", "setMachineDetailTab"];

const PAGE_OPEN_MS = 620;
const PAGE_CLOSE_MS = 500;
const EASE_OUT = "cubic-bezier(.16, 1, .3, 1)";
// Thiết kế cơ khí: chạy như trục servo, vượt nhẹ rồi về đúng vị trí.
const EASE_INDEX = "linear(0, .045 10%, .2 20%, .52 35%, .84 48%, 1.006 60%, 1.03 68%, 1.022 76%, .996 88%, 1)";
const TAB_BARS = [".toolbar > .view-tabs", ".machine-group-tabs"];

const motionRoot = document.documentElement;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let activeTransition = null;
let insideTransition = false;

// Không dùng fill "both"/"forwards": Chromium 159 bị crash khi bấm đúp lúc ảnh chụp cũ còn giữ hiệu ứng đã chạy xong.
// Trạng thái cuối của ảnh cũ (ẩn) khai báo trong css/transitions.css.
function animatePseudo(pseudoElement, keyframes, options) {
  motionRoot.animate(keyframes, { pseudoElement, fill: "backwards", easing: EASE_OUT, ...options });
}

function viewPosition() {
  return { view, dept: activeDeptId, tab: deptTab, machine: deptTab === "machines" ? selectedMachineId : null,
    group: deptTab === "machines" && selectedMachineId ? selectedMachineGroup : "" };
}

/* ---- Thanh tab: ô đang chọn trượt từ tab cũ sang tab mới ---- */
function activeTabs() {
  return TAB_BARS.map((bar) => {
    const tabs = [...document.querySelectorAll(bar + " > .view-tab")];
    const index = tabs.findIndex((tab) => tab.classList.contains("active"));
    return index < 0 ? null : { tab: tabs[index], index, rect: tabs[index].getBoundingClientRect(),
      bar: tabs[index].parentElement.getBoundingClientRect() };
  });
}

function slideActiveTab(from, to) {
  if (!from || !to || from.index === to.index) return;
  const { tab, rect } = to;
  // Vị trí tính theo thanh tab vì cả thanh có thể xê dịch giữa hai tab.
  const old = new DOMRect(from.rect.x + to.bar.x - from.bar.x, from.rect.y + to.bar.y - from.bar.y, from.rect.width, from.rect.height);
  const inset = (box) => ({
    top: `${box.top - rect.top}px`, right: `${rect.right - box.right}px`,
    bottom: `${rect.bottom - box.bottom}px`, left: `${box.left - rect.left}px`,
  });
  const start = inset(old);
  const end = inset(rect);
  const mechanical = isMechanicalDept();
  const options = { duration: 420, easing: mechanical ? EASE_INDEX : "ease-out", pseudoElement: "::before" };
  let keyframes = [start, end];
  // Thiết kế điện: đầu trước chạy tới tab mới trước, đuôi rút theo sau như dòng điện, viền sáng ở đầu trước.
  if (!mechanical && Math.abs(old.top - rect.top) < 2) {
    const forward = rect.left > old.left;
    const lead = forward ? "right" : "left";
    const glow = (alpha) => ({ boxShadow: `inset ${forward ? -4 : 4}px 0 3px -1px rgb(255 224 138 / ${alpha})` });
    keyframes = [{ ...start, ...glow(0), easing: "cubic-bezier(.25, .5, .3, 1)" },
      { ...start, [lead]: end[lead], ...glow(1), offset: .34, easing: EASE_OUT }, { ...end, ...glow(0) }];
  }
  const colors = getComputedStyle(tab);
  tab.style.setProperty("--tab-fill", colors.backgroundImage === "none" ? colors.backgroundColor : colors.backgroundImage);
  tab.classList.add("tab-sliding");
  // Chữ đổi sang trắng đúng lúc ô chọn chạy tới.
  const arrival = mechanical ? .34 : .1;
  tab.animate([{ color: "#40555f" }, { color: "#40555f", offset: arrival }, { color: "#fff", offset: arrival + .18 }, { color: "#fff" }], 420);
  tab.animate(keyframes, options).finished.catch(() => {}).then(() => tab.classList.remove("tab-sliding"));
}

// Tiêu đề và thanh tab nằm cao thấp khác nhau tùy tab: trượt tới chỗ mới thay vì nhảy.
function headerTops() {
  return [...document.querySelectorAll(".department-workspace > :is(.workspace-header, .toolbar)")]
    .map((element) => ({ element, top: element.getBoundingClientRect().top }));
}

function slideHeader(from, to) {
  to.forEach(({ element, top }, index) => {
    const distance = (from[index]?.top ?? top) - top;
    if (distance) element.animate([{ transform: `translateY(${distance}px)` }, { transform: "none" }], { duration: 380, easing: EASE_OUT });
  });
}

/* ---- Nội dung tab ---- */
// Phần nội dung thay đổi: cả vùng dưới thanh tab, hoặc chỉ nội dung khi chuyển tab bên trong một máy.
function tabContent(withinMachine) {
  const content = withinMachine
    ? [...document.querySelectorAll(".machine-detail-content")]
    : [...document.querySelectorAll(".department-workspace > .toolbar ~ :not(.workspace-language)")];
  return content.filter((element) => element.offsetHeight);
}

function nameContent(elements, prefix) {
  return elements.map((element, index) => {
    const name = `${prefix}-${index}`;
    element.style.viewTransitionName = name;
    return { name, element, rect: element.getBoundingClientRect() };
  });
}

// Chuyển ngang giữa các tab cùng cấp theo thứ tự tab; mở máy thì tiến vào, quay lại danh sách thì lùi ra.
function tabMovement(before, after, fromTabs, toTabs) {
  const side = (from, to) => ({ x: Math.sign(to - from) });
  if (before.tab !== after.tab) return side(fromTabs[0]?.index ?? 0, toTabs[0]?.index ?? 0);
  if (!before.machine !== !after.machine) return { depth: after.machine ? 1 : -1 };
  if (before.machine !== after.machine) {
    const order = deptMachines(after.dept).map((machine) => machine.id);
    return side(order.indexOf(before.machine), order.indexOf(after.machine));
  }
  return side(fromTabs[1]?.index ?? 0, toTabs[1]?.index ?? 0);
}

function animateContent(leaving, entering, { x = 0, depth = 0 }, origin) {
  const shift = (distance, scale) => depth ? `scale(${1 + depth * scale})` : `translateX(${x * distance}px)`;
  // Các khối cùng phóng theo một tâm là dòng vừa bấm.
  const anchor = (rect) => ({ transformOrigin: `${origin.x - rect.left}px ${origin.y - rect.top}px` });
  for (const { name, rect } of leaving) {
    animatePseudo(`::view-transition-old(${name})`, [
      { opacity: 1, transform: "none", ...anchor(rect) },
      { opacity: 0, transform: shift(-20, .035), ...anchor(rect) },
    ], { duration: 130, easing: "cubic-bezier(.4, 0, 1, 1)" });
  }
  for (const { name, rect } of entering) {
    animatePseudo(`::view-transition-new(${name})`, [
      { opacity: 0, transform: shift(44, -.04), ...anchor(rect) },
      { opacity: 1, offset: .45 },
      { opacity: 1, transform: "none", ...anchor(rect) },
    ], { duration: 380, delay: 60 });
  }
}

/* ---- Chuyển trang: thẻ bộ phận ở Trang chủ mở ra thành trang bộ phận, và ngược lại ---- */
function nameStage(deptId) {
  const card = [...document.querySelectorAll(".home-card")].find((item) => item.dataset.dept === deptId);
  const stage = card || document.querySelector(".department-workspace");
  if (!stage) return null;
  stage.style.viewTransitionName = "stage";
  const title = stage.querySelector(".home-card-title, .workspace-title");
  if (title) title.style.viewTransitionName = "stage-title";
  return { stage, title, card, rect: stage.getBoundingClientRect() };
}

function animatePage(from, to) {
  const opening = !to?.card;
  const card = opening ? from : to;
  if (!card?.card) return;
  const duration = opening ? PAGE_OPEN_MS : PAGE_CLOSE_MS;
  motionRoot.style.setProperty("--stage-duration", duration + "ms");
  const { left, top, width, height } = card.rect;
  const transformOrigin = `${left + width / 2}px ${top + height / 2}px`;
  const cardFrame = { borderRadius: "28px", boxShadow: "0 24px 60px -8px rgb(10 47 107 / .4)" };
  const pageFrame = { borderRadius: "0px", boxShadow: "0 24px 60px -8px rgb(10 47 107 / 0)" };
  // Nền đục che trang phía sau trong lúc phóng, chỉ trong suốt khi trang mới đã hiện đủ.
  const clear = { backgroundColor: "rgb(230 239 241 / 0)" };
  const solid = { backgroundColor: "#e6eff1" };
  const white = { backgroundColor: "#fff" };
  const backing = opening ? [white, { ...solid, offset: .3 }, { ...solid, offset: .55 }, clear]
    : [clear, { ...solid, offset: .06 }, { ...solid, offset: .2 }, { ...white, offset: .4 }, white];
  animatePseudo("::view-transition-image-pair(stage)", opening ? [cardFrame, pageFrame] : [pageFrame, cardFrame], { duration });
  animatePseudo("::view-transition-image-pair(stage)", backing, { duration, easing: "linear" });
  // Trang chủ phóng nhẹ quanh thẻ khi thẻ mở ra, và thu về khi thẻ đóng.
  const near = { transform: "scale(1.09)", transformOrigin };
  const far = { transform: "none", transformOrigin };
  if (opening) {
    animatePseudo("::view-transition-old(root)", [{ opacity: 1, ...far }, { opacity: 1, ...near }], { duration });
    animatePseudo("::view-transition-new(root)", [{ opacity: 0 }, { opacity: 1 }], { duration: duration * .5, easing: "ease-out" });
  } else {
    animatePseudo("::view-transition-new(root)", [{ opacity: 0, ...near }, { opacity: 1, offset: .5 }, { opacity: 1, ...far }], { duration });
  }
  // Nội dung cũ mờ hẳn rồi nội dung mới mới hiện, để hai lớp chữ không chồng lên nhau.
  for (const name of ["stage", "stage-title"]) {
    animatePseudo(`::view-transition-old(${name})`, [{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: "ease-in" });
    animatePseudo(`::view-transition-new(${name})`, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 80, easing: "ease-out" });
  }
}

/* ---- Chạy một lần chuyển ---- */
function runTransition(kind, name, action, args) {
  const isPage = kind === "page";
  const before = viewPosition();
  const fromTabs = activeTabs();
  const fromTops = headerTops();
  const withinMachine = name === "setMachineDetailTab";
  const pressed = document.activeElement?.closest?.(".machine-entry, tr, button")?.getBoundingClientRect();
  const pointer = window.event;
  const origin = pointer?.clientX || pointer?.clientY ? { x: pointer.clientX, y: pointer.clientY }
    : pressed ? { x: pressed.left + pressed.width / 2, y: pressed.top + pressed.height / 2 }
    : { x: innerWidth / 2, y: innerHeight / 3 };
  const targetDept = name === "followRoute" ? routeDepartment()?.id : args[0];

  activeTransition?.skipTransition();
  motionRoot.dataset.motion = kind;
  const from = isPage ? nameStage(targetDept) : nameContent(tabContent(withinMachine), "leave");
  let start = null;
  let named = [];
  const transition = document.startViewTransition(() => {
    insideTransition = true;
    try { action(...args); } finally { insideTransition = false; }
    const after = viewPosition();
    if (Object.keys(before).every((key) => before[key] === after[key])) {
      transition.skipTransition();
      return;
    }
    if (isPage) {
      const to = nameStage(before.dept);
      named = [to?.stage, to?.title];
      start = () => animatePage(from, to);
      return;
    }
    const to = nameContent(tabContent(withinMachine), "enter");
    named = to.map(({ element }) => element);
    const toTabs = activeTabs();
    const toTops = headerTops();
    start = () => {
      animateContent(from, to, tabMovement(before, after, fromTabs, toTabs), origin);
      slideHeader(fromTops, toTops);
      toTabs.forEach((tab, index) => slideActiveTab(fromTabs[index], tab));
    };
  });
  activeTransition = transition;
  transition.ready.then(() => start?.()).catch(() => {}); // Bị bỏ qua: trang mới đã hiện, chỉ không có hiệu ứng.
  transition.finished.catch(() => {}).then(() => {
    const old = isPage ? [from?.stage, from?.title] : from.map(({ element }) => element);
    for (const element of [...old, ...named]) element?.style.removeProperty("view-transition-name");
    if (activeTransition !== transition) return;
    activeTransition = null;
    delete motionRoot.dataset.motion;
    motionRoot.style.removeProperty("--stage-duration");
  });
}

function withTransition(kind, name) {
  const action = window[name];
  window[name] = function (...args) {
    if (insideTransition || reducedMotion.matches || !document.startViewTransition || document.hidden) return action(...args);
    // Lần bấm thứ hai của bấm đúp: giữ hiệu ứng đang chạy.
    if (activeTransition && window.event?.type === "click" && window.event.detail > 1) return;
    runTransition(kind, name, action, args);
  };
}

PAGE_ACTIONS.forEach((name) => withTransition("page", name));
TAB_ACTIONS.forEach((name) => withTransition("tab", name));
