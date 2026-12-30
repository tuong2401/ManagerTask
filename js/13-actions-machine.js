/* =====================================================================
   13-actions-machine.js — Thao tác máy (password Đơn hàng, thêm máy, lưu trữ máy đã xong)
   
   ===================================================================== */

/* ===================== MACHINE ACTIONS ===================== */
async function addMachine() {
  if (!hasPermission('machine:add')) {
    alert(t("err_perm_add_machine"));
    return;
  }
  const name = document.getElementById("f-mname").value.trim();
  const deliveryDate = document.getElementById("f-mdate").value;
  const spec = document.getElementById("f-mspec").value.trim();
  const errEl = document.getElementById("f-machine-error");
  const dept = departmentById(activeDeptId);
  const isOffice = isOfficeDept(dept);
  if (!name) { 
    if (errEl) errEl.textContent = isOffice ? "Vui lòng nhập tên dự án / hạng mục." : "Vui lòng nhập tên máy."; 
    return; 
  }
  machines.push({ id: uid("m"), departmentId: activeDeptId, name, deliveryDate, spec, completed: false });
  showMachineForm = false;
  render();
  await saveData();
}
async function toggleMachineCompleted(id) {
  if (!hasPermission('machine:toggle')) {
    alert(t("err_perm_toggle_machine"));
    render();
    return;
  }
  const m = machineById(id);
  if (!m) return;
  m.completed = !m.completed;
  render();
  await saveData();
}
function toggleShowCompletedMachines() { showCompletedMachines = !showCompletedMachines; render(); }

// Lưu trữ máy đã xong hoặc đưa máy trở lại danh sách đang thực hiện. Máy dùng chung nên áp dụng cho cả hai bộ phận.
async function setMachineArchived(id, archived) {
  const machine = machineById(id);
  if (!isDeptMachine(machine) || !hasPermission("machine:toggle", activeDeptId)) return;
  const open = tasks.filter((task) => task.machineId === id && isMachineStageTask(machine, task) && !isTaskFinished(task)).length;
  if (archived && open && !confirm(machineText(
    `Máy “${machine.name}” còn ${open} công việc chưa xong (tính cả hai bộ phận). Vẫn chuyển sang danh sách dự án đã xong?`,
    `“${machine.name}” still has ${open} unfinished tasks (both departments). Move it to the finished projects anyway?`,
  ))) return;
  machine.completed = archived;
  render();
  await saveData();
}

/* ===================== PASSWORD ĐƠN HÀNG ===================== */
// Chỉ lưu salt và mã băm trong trường orderPassword của document tcc/data, không lưu password.
// Quên password: xóa trường orderPassword trong Firebase Console, lần bấm "Đơn hàng" kế tiếp sẽ cho đặt lại.
// Việc kiểm tra chạy trong trình duyệt nên chỉ chặn thao tác trên giao diện, không thay được đăng nhập và Security Rules.
const ORDER_PASSWORD_MIN_LENGTH = 6;
const ORDER_PASSWORD_ITERATIONS = 310000;
let orderPassword = null;   // { salt, hash, iterations }
let orderUnlocked = false;  // đã nhập đúng password cho lần thêm máy đang mở

const bytesToHex = (bytes) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
const hexToBytes = (hex) => Uint8Array.from(hex.match(/../g), (pair) => parseInt(pair, 16));

async function hashOrderPassword(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: hexToBytes(salt), iterations }, key, 256);
  return bytesToHex(new Uint8Array(bits));
}

async function isOrderPassword(password) {
  return await hashOrderPassword(password, orderPassword.salt, orderPassword.iterations) === orderPassword.hash;
}

// Trả về false khi người khác vừa đặt hoặc đổi password, để không ghi đè password của họ.
async function saveOrderPassword(password) {
  const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
  const next = { salt, iterations: ORDER_PASSWORD_ITERATIONS, hash: await hashOrderPassword(password, salt, ORDER_PASSWORD_ITERATIONS) };
  const expected = orderPassword?.hash;
  if (IS_CONFIGURED) {
    const docRef = db.collection("tcc").doc("data");
    const current = await db.runTransaction(async (transaction) => {
      const stored = (await transaction.get(docRef)).data()?.orderPassword || null;
      if (stored?.hash !== expected) return stored;
      transaction.set(docRef, { orderPassword: next }, { mergeFields: ["orderPassword"] });
      return next;
    });
    orderPassword = current;
    return current === next;
  }
  orderPassword = next;
  return true;
}

function toggleOrderForm() {
  if (editingMachine && orderUnlocked) {
    editingMachine = false;
    orderUnlocked = false;
    render();
    return;
  }
  if (!hasPermission("machine:add", activeDeptId)) return;
  if (!globalThis.crypto?.subtle) {
    alert(machineText("Trình duyệt chỉ kiểm tra được password khi mở web bằng https.", "The browser can only check the password when the site is opened over https."));
    return;
  }
  if (IS_CONFIGURED && !serverData) {
    alert(machineText("Chưa tải được dữ liệu, vui lòng thử lại.", "Data has not loaded yet. Try again."));
    return;
  }
  showOrderPasswordDialog(orderPassword ? "enter" : "create");
}

function openOrderForm() {
  selectedMachineId = null;
  editingMachine = true;
  orderUnlocked = true;
  render();
  document.getElementById("machine-search-results").scrollTop = 0;
  document.querySelector('.machine-work-form input[name="name"]')?.focus();
}

// mode: "enter" nhập password, "create" đặt password lần đầu, "change" đổi password.
function showOrderPasswordDialog(mode, message = "") {
  const field = (name, label, autocomplete) => `<label>${label}
    <input type="password" name="${name}" required autocomplete="${autocomplete}"></label>`;
  const titles = {
    enter: ["Nhập password để thêm đơn hàng", "Enter the password to add an order"],
    create: ["Đặt password cho Đơn hàng", "Set the order password"],
    change: ["Đổi password Đơn hàng", "Change the order password"],
  };
  const dialog = document.createElement("dialog");
  dialog.className = "leave-preview order-password-dialog";
  dialog.setAttribute("aria-labelledby", "order-password-title");
  dialog.innerHTML = `<form>
    <header>${ic("lock")}<strong id="order-password-title">${machineText(...titles[mode])}</strong></header>
    <div class="order-password-body">
      ${mode === "create" ? `<p>${machineText("Chưa có password. Sau khi đặt, chỉ người biết password mới thêm được máy.",
        "There is no password yet. Once set, only people who know it can add machines.")}</p>` : ""}
      ${mode === "create" ? "" : field("current", mode === "change" ? machineText("Password hiện tại", "Current password") : "Password", "off")}
      ${mode === "enter" ? "" : field("next", machineText(`Password mới (ít nhất ${ORDER_PASSWORD_MIN_LENGTH} ký tự)`, `New password (at least ${ORDER_PASSWORD_MIN_LENGTH} characters)`), "new-password")
        + field("repeat", machineText("Nhập lại password mới", "Repeat the new password"), "new-password")}
      <div class="form-error" role="alert">${message}</div>
    </div>
    <footer>${mode === "enter" ? `<button type="button" data-change>${machineText("Đổi password", "Change password")}</button>` : ""}
      <button type="button" data-cancel>${t("btn_cancel")}</button>
      <button type="submit" class="btn-primary">${mode === "enter" ? machineText("Tiếp tục", "Continue") : t("btn_save")}</button></footer>
  </form>`;
  const form = dialog.querySelector("form");
  const reopen = (nextMode, text) => { dialog.close(); showOrderPasswordDialog(nextMode, text); };
  const fail = (text, name) => {
    form.querySelector(".form-error").textContent = text;
    form.elements[name]?.select();
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    const submit = form.querySelector("[type=submit]");
    if (submit.disabled) return;
    const { current, next, repeat } = Object.fromEntries(new FormData(form));
    if (mode !== "enter") {
      if (next.length < ORDER_PASSWORD_MIN_LENGTH) return fail(machineText(`Password mới cần ít nhất ${ORDER_PASSWORD_MIN_LENGTH} ký tự.`, `The new password needs at least ${ORDER_PASSWORD_MIN_LENGTH} characters.`), "next");
      if (next !== repeat) return fail(machineText("Hai lần nhập password mới không giống nhau.", "The new passwords do not match."), "repeat");
    }
    submit.disabled = true;
    try {
      // Password có thể vừa bị xóa trong Firebase Console khi hộp thoại đang mở.
      if (mode !== "create" && !orderPassword) return reopen("create");
      if (mode !== "create" && !await isOrderPassword(current)) return fail(machineText("Sai password.", "Wrong password."), "current");
      if (mode !== "enter" && !await saveOrderPassword(next)) {
        return reopen(orderPassword ? "enter" : "create", machineText("Password vừa được người khác thay đổi.", "Someone else just changed the password."));
      }
      if (!dialog.open) return;
      dialog.close();
      openOrderForm();
    } catch {
      fail(machineText("Chưa lưu được password. Kiểm tra kết nối và thử lại.", "Could not save the password. Check the connection and try again."));
    } finally {
      submit.disabled = false;
    }
  };
  dialog.querySelector("[data-cancel]").onclick = () => dialog.close();
  dialog.querySelector("[data-change]")?.addEventListener("click", () => reopen("change"));
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}
