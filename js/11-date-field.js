/* =====================================================================
   11-date-field.js — Ô nhập ngày của công việc theo ngày/tháng/năm
   Ô chữ để gõ (dấu / tự thêm) kèm lịch chọn ngày. Giá trị lưu vẫn là YYYY-MM-DD, nằm trong
   input ẩn mang id, name và onchange, nên code đọc giá trị dùng như ô ngày thường.
   ===================================================================== */

const DATE_FIELD_SCOPE = "tr, form, .task-form, .modal";
let datePicker = null; // lịch đang mở: { input, popup, month }

function dateField({ value = "", id = "", name = "", label = "", disabled = false, cls = "", onchange = "" }) {
  const off = disabled ? "disabled" : "";
  return `<span class="date-field">
    <input type="hidden" ${id ? `id="${id}"` : ""} name="${name}" value="${escapeAttr(value)}" ${off} ${onchange ? `onchange="${onchange}"` : ""}>
    <input type="text" class="date-text ${cls}" ${id ? `id="${id}-text"` : ""} value="${dateFieldText(value)}" ${off}
      inputmode="numeric" autocomplete="off" maxlength="10" placeholder="dd/mm/yyyy" aria-label="${escapeAttr(label)}">
  </span>`;
}

function dateFieldText(iso) { return iso ? iso.split("-").reverse().join("/") : ""; }
function isoOfDate(date) { return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`; }
function dateFieldValue(input) { return input.parentElement.querySelector("input[type=hidden]"); }

// "5/3/2026", "5/3/26", "050326", "5/3", "5" -> YYYY-MM-DD. Thiếu tháng hoặc năm thì lấy ngày gần hôm nay nhất.
// Trả về "" khi ô trống, null khi không phải ngày hợp lệ.
function parseDateText(text) {
  const clean = text.normalize("NFKC").trim();
  if (!clean) return "";
  if (!/^[\d\s/.-]+$/.test(clean)) return null;
  let parts = clean.match(/\d+/g) || [];
  if (parts.length === 1 && [4, 6, 8].includes(parts[0].length)) {
    parts = [parts[0].slice(0, 2), parts[0].slice(2, 4), parts[0].slice(4)].filter(Boolean);
  } else if (parts.length === 3 && parts[0].length === 4) parts.reverse();
  if (!parts.length || parts.length > 3 || parts[0].length > 2 || parts[1]?.length > 2) return null;
  if (parts[2] && ![2, 4].includes(parts[2].length)) return null;
  const [day, month, year] = parts.map(Number);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const candidates = parts[2] ? [[parts[2].length === 2 ? 2000 + year : year, month - 1]]
    : parts[1] ? [-1, 0, 1].map((step) => [now.getFullYear() + step, month - 1])
    : [-1, 0, 1].map((step) => {
      const first = new Date(now.getFullYear(), now.getMonth() + step, 1);
      return [first.getFullYear(), first.getMonth()];
    });
  const dates = candidates.map(([y, m]) => ({ date: new Date(y, m, day), y, m }))
    .filter(({ date, y, m }) => y >= 2000 && y < 2100 && date.getMonth() === m && date.getDate() === day)
    .map(({ date }) => date)
    .sort((a, b) => Math.abs(a - now) - Math.abs(b - now));
  return dates.length ? isoOfDate(dates[0]) : null;
}

// Thêm dấu / khi gõ: ngày bắt đầu bằng 4-9 và tháng bắt đầu bằng 2-9 chỉ có một chữ số nên sang phần kế tiếp ngay.
function maskDateText(text) {
  const parts = ["", "", ""];
  let index = 0;
  for (const char of text.normalize("NFKC")) {
    if (/\d/.test(char)) {
      if (parts[2].length === 4) break;
      parts[index] += char;
      if (index < 2 && (parts[index].length === 2 || Number(char) > (index ? 1 : 3))) {
        parts[index] = parts[index].padStart(2, "0");
        index++;
      }
    } else if (index < 2 && Number(parts[index])) {
      parts[index] = parts[index].padStart(2, "0");
      index++;
    }
  }
  return parts.slice(0, index + 1).join("/");
}

// Đang gõ năm "20.." thì chưa coi là năm 2020.
function typedDate(input) { return parseDateText(input.value.replace(/^(\d+\/\d+)\/(?:\d|20|\d{3})$/, "$1")); }

function setDateError(input, message) {
  input.setCustomValidity(message);
  input.title = message;
  input.toggleAttribute("aria-invalid", Boolean(message));
}

function dateErrorText(input) {
  return machineText(`Không có ngày ${input.value}. Nhập theo ngày/tháng/năm.`, `${input.value} is not a date. Use day/month/year.`);
}

// Lưu ngày đang có trong ô. Trả về false khi chữ trong ô không phải ngày.
function commitDateField(input, iso = parseDateText(input.value)) {
  const field = dateFieldValue(input);
  if (input.value === dateFieldText(field.value) && iso !== "") return true;
  if (iso === null) {
    setDateError(input, dateErrorText(input));
    return false;
  }
  setDateError(input, "");
  input.value = dateFieldText(iso);
  if (input.closest("tr[data-task], tr[data-task-id]")) input.defaultValue = input.value;
  if (field.value === iso) return true;
  field.value = iso;
  field.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

// Gọi trước khi lưu form không dùng thẻ <form>: báo tại ô ngày còn sai.
function dateFieldsValid(root) {
  return [...root.querySelectorAll(".date-text")].every((input) => input.reportValidity());
}

/* ===================== LỊCH CHỌN NGÀY ===================== */
function openDatePicker(input) {
  if (datePicker?.input === input) return;
  closeDatePicker();
  const popup = document.createElement("div");
  popup.className = "date-picker";
  popup.popover = "manual"; // nằm trên cùng, không bị bảng cuộn cắt mất
  popup.addEventListener("mousedown", (event) => event.preventDefault()); // giữ con trỏ trong ô để gõ tiếp được
  popup.addEventListener("click", onDatePickerClick);
  document.body.append(popup);
  datePicker = { input, popup, month: null };
  showTypedDate();
  popup.showPopover?.();
  placeDatePicker(); // trước khi hiện thì chưa đo được kích thước
}

function closeDatePicker() {
  datePicker?.popup.remove();
  datePicker = null;
}

function placeDatePicker() {
  if (!datePicker) return;
  const { input, popup } = datePicker;
  const box = input.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = popup;
  const below = box.bottom + 6;
  const top = below + height > innerHeight - 8 && box.top - height - 6 >= 8 ? box.top - height - 6 : below;
  popup.style.top = Math.max(8, Math.min(top, innerHeight - height - 8)) + "px";
  popup.style.left = Math.max(8, Math.min(box.left, innerWidth - width - 8)) + "px";
}

// Lịch chuyển tới tháng của ngày đang gõ.
function showTypedDate() {
  const iso = typedDate(datePicker.input);
  const shown = iso || (datePicker.month ? null : isoOfDate(new Date()));
  if (shown) datePicker.month = new Date(shown.slice(0, 8) + "01T00:00:00");
  renderDatePicker();
}

function renderDatePicker() {
  const { input, popup, month } = datePicker;
  const iso = typedDate(input);
  const locale = currentLang === "en" ? "en-GB" : "vi-VN";
  const today = isoOfDate(new Date());
  // Khoảng từ ngày bắt đầu tới hạn của chính công việc này, tính cả ngày đang gõ.
  const editing = dateFieldValue(input);
  const dateOf = (name) => {
    const field = input.closest(DATE_FIELD_SCOPE)?.querySelector(`.date-field input[name="${name}"]`);
    return field === editing ? iso : field?.value;
  };
  const from = dateOf("startDate");
  const to = dateOf("deadline") || dateOf("endDate");
  const wrong = iso === null && /^\d{2}\/\d{2}\/(\d{4})?$/.test(input.value);
  const status = wrong ? dateErrorText(input)
    : iso ? `${new Date(iso + "T00:00:00").toLocaleDateString(locale, { weekday: "long" })}, ${dateFieldText(iso)}`
    : machineText("Gõ ngày/tháng, ví dụ 5/3, hoặc chọn bên dưới", "Type day/month, such as 5/3, or pick below");
  const offset = (month.getDay() + 6) % 7; // T2 = 0
  let cells = t("cal_days").map((name, dow) => `<span class="date-dow ${dow === 6 ? "sun" : ""}">${name}</span>`).join("");
  for (let index = 0; index < 42; index++) {
    const date = new Date(month.getFullYear(), month.getMonth(), 1 - offset + index);
    const value = isoOfDate(date);
    const cls = [
      date.getMonth() !== month.getMonth() && "outside", index % 7 === 6 && "sun", value === today && "today",
      from && to && value >= from && value <= to && "in-range", value === from && "range-start", value === to && "range-end",
      value === iso && "selected",
    ].filter(Boolean).join(" ");
    cells += `<button type="button" tabindex="-1" class="date-day ${cls}" data-date="${value}" aria-label="${dateFieldText(value)}">${date.getDate()}</button>`;
  }
  popup.innerHTML = `<p class="date-status ${wrong ? "wrong" : iso ? "ready" : ""}" role="status">${escapeHtml(status)}</p>
    <div class="date-month">
      <button type="button" tabindex="-1" data-step="-1" aria-label="${t("calendar_prev")}">‹</button>
      <strong>${escapeHtml(month.toLocaleDateString(locale, { month: "long", year: "numeric" }))}</strong>
      <button type="button" tabindex="-1" data-step="1" aria-label="${t("calendar_next")}">›</button>
    </div>
    <div class="date-grid">${cells}</div>
    <div class="date-quick">
      <button type="button" tabindex="-1" data-date="${today}">${t("calendar_today")}</button>
      ${input.value ? `<button type="button" tabindex="-1" data-date="">${machineText("Xóa ngày", "Clear date")}</button>` : ""}
    </div>`;
  placeDatePicker(); // chiều cao đổi khi dòng trên cùng xuống hai dòng
}

function onDatePickerClick(event) {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.step) {
    datePicker.month.setMonth(datePicker.month.getMonth() + Number(button.dataset.step));
    renderDatePicker();
    return;
  }
  const { input } = datePicker;
  closeDatePicker();
  input.value = dateFieldText(button.dataset.date);
  commitDateField(input);
}

/* ===================== SỰ KIỆN (gắn một lần cho mọi ô ngày) ===================== */
document.addEventListener("click", ({ target }) => {
  if (!target.matches(".date-text") || datePicker?.input === target) return;
  target.select();
  openDatePicker(target);
});

document.addEventListener("input", (event) => {
  const input = event.target;
  if (!input.matches(".date-text")) return;
  setDateError(input, "");
  if (event.inputType === "insertText" && input.selectionStart === input.value.length) input.value = maskDateText(input.value);
  openDatePicker(input);
  showTypedDate();
});

document.addEventListener("focusout", ({ target }) => {
  if (!target.matches(".date-text")) return;
  if (datePicker?.input === target) closeDatePicker();
  commitDateField(target);
});

document.addEventListener("keydown", (event) => {
  const input = event.target;
  if (!(input instanceof Element) || !input.matches(".date-text") || event.isComposing) return;
  const open = datePicker?.input === input;
  if (event.key === "Enter") {
    const saved = commitDateField(input);
    if (saved) closeDatePicker();
    else {
      openDatePicker(input);
      renderDatePicker();
    }
    // Enter khi lịch đang mở chỉ chốt ngày, không gửi form.
    if (open || !saved) event.preventDefault();
  } else if (event.key === "Escape" && open) {
    event.preventDefault();
    event.stopPropagation();
    input.value = dateFieldText(dateFieldValue(input).value);
    setDateError(input, "");
    closeDatePicker();
  } else if (["ArrowUp", "ArrowDown", "PageUp", "PageDown"].includes(event.key)) {
    event.preventDefault();
    if (!open) return openDatePicker(input);
    const step = event.key.endsWith("Down") ? 1 : -1;
    const iso = typedDate(input);
    const date = new Date((iso || isoOfDate(new Date())) + "T00:00:00");
    if (iso && event.key.startsWith("Arrow")) date.setDate(date.getDate() + step);
    else if (iso) {
      const day = date.getDate();
      date.setMonth(date.getMonth() + step);
      if (date.getDate() !== day) date.setDate(0); // 31/01 + 1 tháng = 28/02
    }
    input.value = dateFieldText(isoOfDate(date));
    setDateError(input, "");
    input.select();
    showTypedDate();
  }
}, true);

window.addEventListener("resize", placeDatePicker);
document.addEventListener("scroll", placeDatePicker, true);
