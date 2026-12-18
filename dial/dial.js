// 파일럿 다이얼: 8칸 원형 메뉴(칸은 아이콘만, 고른 칸의 이름은 가운데에). 마우스 방향, 클릭, 숫자키(1~8), 방향키+Enter, Esc를 지원한다.
const { invoke } = window.__TAURI__.core;
// 이 창에 온 이벤트만 듣는다(메인 창에 떨어뜨린 파일에 다이얼이 반응하지 않게)
const listen = (name, fn) => window.__TAURI__.event.listen(name, fn, { target: { kind: "WebviewWindow", label: "dial" } });

const R_ITEM = 76;      // 칸 중심까지 거리
const DEAD = 30;        // 가운데 빈 곳(누르면 닫힘)
const INSET = 10;       // 윈도우: 원판 그림자 자리
const $ = (id) => document.getElementById(id);
const root = document.documentElement;

let slots = [];
let active = -1;
let busy = false;
let hideTimer = 0;
let base = { kind: "", summary: "" }; // 아무 칸도 안 골랐을 때 가운데 내용
let C = 110;            // 창 중심(맥 220×220, 윈도우 240×240)
let dragging = false;   // 파일을 끌고 있는 중에 뜬 다이얼인가(놓는 자리로 칸을 고른다)
let dropped = false;

const angleOf = (i) => -90 + (i * 360) / slots.length; // 0번은 위, 시계 방향
const discR = () => C - (root.dataset.material === "css" ? INSET : 0);

function setMaterial(m) {
  root.dataset.material = m || (/Mac OS X/.test(navigator.userAgent) ? "vibrancy" : "css");
  C = window.innerWidth / 2;
  const r = discR() - 3;
  for (const c of [$("track"), $("bar")]) {
    c.setAttribute("cx", C); c.setAttribute("cy", C); c.setAttribute("r", r);
  }
  $("bar").style.strokeDasharray = `0 ${2 * Math.PI * r}`;
}

function render(data) {
  slots = data.slots;
  const items = $("items");
  items.replaceChildren();
  slots.forEach((s, i) => {
    const a = (angleOf(i) * Math.PI) / 180;
    const x = C + R_ITEM * Math.cos(a), y = C + R_ITEM * Math.sin(a);
    const li = document.createElement("li");
    li.className = "item" + (s.id === "trash" ? " danger" : "");
    li.setAttribute("role", "menuitem");
    li.setAttribute("aria-label", s.hint ? `${s.label}, ${s.hint}` : s.label);
    li.style.left = `${x}px`;
    li.style.top = `${y}px`;
    li.style.setProperty("--i", i);
    li.style.setProperty("--dx", `${(C - x) * 0.45}px`);
    li.style.setProperty("--dy", `${(C - y) * 0.45}px`);
    li.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ACTION_ICON[s.id] || ICON.layers}</svg><span class="key" aria-hidden="true">${i + 1}</span>`;
    items.append(li);
  });
  base = { kind: KIND_ICON[data.kind] || ICON.layers, summary: data.summary };
  showCenter(base.kind, base.summary, "");
  $("dial").classList.remove("busy", "done", "pick", "pick-danger");
  setActive(-1);
}

function showCenter(icon, title, status) {
  $("kind").innerHTML = icon;
  $("summary").textContent = title;
  $("status").textContent = status;
}

function setActive(i) {
  if (i === active) return;
  active = i;
  document.querySelectorAll(".item").forEach((el, k) => el.classList.toggle("active", k === i));
  const lens = $("lens");
  const d = $("dial");
  if (i < 0) {
    lens.classList.remove("on");
    if (!busy) {
      d.classList.remove("pick", "pick-danger");
      showCenter(base.kind, base.summary, "");
    }
    return;
  }
  const a = (angleOf(i) * Math.PI) / 180;
  lens.style.setProperty("--x", `${C + R_ITEM * Math.cos(a) - 22}px`);
  lens.style.setProperty("--y", `${C + R_ITEM * Math.sin(a) - 22}px`);
  lens.classList.add("on");
  $("disc").style.setProperty("--glint", `${angleOf(i) + 90 - 25}deg`);
  if (busy) return;
  d.classList.add("pick");
  d.classList.toggle("pick-danger", slots[i].id === "trash");
  showCenter(ACTION_ICON[slots[i].id] || ICON.layers, slots[i].label, slots[i].hint || "");
}

function slotAt(x, y) {
  const dx = x - C, dy = y - C;
  const d = Math.hypot(dx, dy);
  if (d < DEAD || d > discR() + 4 || !slots.length) return -1;
  const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
  const span = 360 / slots.length;
  return Math.floor(((deg + span / 2) % 360) / span);
}

function showDisc() {
  const disc = $("disc");
  disc.hidden = false;
  disc.classList.remove("closing", "show");
  void disc.offsetWidth; // 애니메이션 다시 시작
  disc.classList.add("show");
}

function showNotice(title, body, isError, autoHideMs) {
  $("dial").hidden = true;
  showDisc();
  const n = $("notice");
  n.className = "notice" + (isError ? " error" : "");
  $("notice-icon").innerHTML = isError ? ICON.alert : ICON.pointer;
  $("notice-title").textContent = title;
  $("notice-body").textContent = body || "";
  n.hidden = false;
  if (autoHideMs) hideTimer = setTimeout(close, autoHideMs);
}

function close() {
  clearTimeout(hideTimer);
  if (busy) return;
  for (const el of [$("dial"), $("disc"), $("notice")]) {
    el.classList.remove("open", "show");
    el.classList.add("closing");
  }
  setTimeout(() => invoke("hide_dial"), 100);
}

async function runSlot(i) {
  if (busy || i < 0 || i >= slots.length) return;
  busy = true;
  setActive(i);
  const d = $("dial");
  d.classList.add("busy");
  showCenter(ACTION_ICON[slots[i].id] || ICON.layers, slots[i].label, "처리 중…");
  try {
    const res = await invoke("run_action", { id: slots[i].id });
    busy = false;
    d.classList.remove("busy", "pick", "pick-danger");
    d.classList.add("done");
    showCenter(ICON.check, "완료", res.message);
    hideTimer = setTimeout(close, 1500);
  } catch (e) {
    busy = false;
    d.classList.remove("busy");
    showNotice(`${slots[i].label} 실패`, String(e), true, 0);
  }
}

function reset() {
  clearTimeout(hideTimer);
  busy = false;
  root.classList.remove("kbd");
  $("notice").hidden = true;
  $("notice").classList.remove("closing");
  $("dial").classList.remove("busy", "done", "closing", "open", "pick", "pick-danger");
}

function open(payload) {
  reset();
  setMaterial(payload.material);
  const d = $("dial");
  if (payload.error) {
    const empty = payload.error === "선택된 파일이 없어요";
    showNotice(payload.error, empty ? "탐색기나 Finder에서 파일을 고른 뒤 단축키를 눌러 주세요." : "", !empty, empty ? 1800 : 0);
    return;
  }
  render(payload);
  showDisc();
  d.hidden = false;
  void d.offsetWidth;
  d.classList.add("open");
}

listen("dial:open", ({ payload }) => {
  dragging = false;
  open(payload);
});

// ---------- 끌어다 놓기: 파일을 끌면서 Shift ----------
// 창은 마우스 자리에 내용 없이 먼저 깔린다. 파일이 창 위로 들어오면 칸을 그린다.
listen("dial:await", ({ payload }) => {
  reset();
  setMaterial(payload);
  dragging = true;
  dropped = false;
  slots = [];
  $("dial").hidden = true;
  $("disc").hidden = true;
});

const at = (pos) => slotAt(pos.x / window.devicePixelRatio, pos.y / window.devicePixelRatio);

listen("tauri://drag-enter", async ({ payload }) => {
  if (!dragging || busy || slots.length || !payload.paths?.length) return;
  const data = await invoke("dial_for_paths", { paths: payload.paths });
  if (!dragging || dropped) return;
  open(data);
  setActive(at(payload.position));
});
listen("tauri://drag-over", ({ payload }) => {
  if (dragging && !busy && slots.length) setActive(at(payload.position));
});
listen("tauri://drag-leave", () => {
  if (dragging && !busy) setActive(-1);
});
listen("tauri://drag-drop", ({ payload }) => {
  if (!dragging || busy) return;
  dropped = true;
  const i = slots.length ? at(payload.position) : -1;
  i >= 0 ? runSlot(i) : close();
});
// 단추를 뗐다: 다이얼 밖에서 놓았으면 닫는다(위에서 놓았으면 곧 drop이 온다)
listen("dial:drag-end", () => {
  setTimeout(() => { if (dragging && !dropped && !busy) close(); }, 300);
});

listen("dial:progress", ({ payload }) => {
  const { done, total } = payload;
  const len = 2 * Math.PI * (discR() - 3);
  $("bar").style.strokeDasharray = `${(len * done) / Math.max(total, 1)} ${len}`;
  if (total > 1) $("status").textContent = `${done} / ${total}`;
});

document.addEventListener("mousemove", (e) => {
  root.classList.remove("kbd");
  if (!busy && !$("dial").hidden && slots.length) setActive(slotAt(e.clientX, e.clientY));
});
document.addEventListener("mousedown", (e) => {
  if (!$("notice").hidden) return close();
  const i = slotAt(e.clientX, e.clientY);
  i >= 0 ? runSlot(i) : close();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") return close();
  if (busy || $("dial").hidden) return;
  root.classList.add("kbd");
  const n = Number(e.key);
  if (n >= 1 && n <= slots.length) return runSlot(n - 1);
  const step = { ArrowRight: 1, ArrowDown: 1, Tab: e.shiftKey ? -1 : 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (step) {
    e.preventDefault();
    setActive(((active < 0 ? (step > 0 ? -1 : 0) : active) + step + slots.length) % slots.length);
  }
  if (e.key === "Enter" && active >= 0) runSlot(active);
});
