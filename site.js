// 파일럿 홈페이지: 방문자 운영체제에 맞춰 단추·화면을 고르고, 최신 버전을 표시한다. 꺼져 있어도 내용은 다 보인다.
(() => {
  const root = document.documentElement;
  const forced = new URLSearchParams(location.search).get("os");
  const os = forced || (/Windows/.test(navigator.userAgent) ? "win" : "mac");
  root.dataset.os = os;

  // 방문자 운영체제용 단추를 앞에, 파란색으로
  document.querySelectorAll(".cta").forEach((box) => {
    box.querySelectorAll("[data-dl]").forEach((a) => {
      const mine = a.dataset.dl === os;
      a.classList.toggle("primary", mine);
      if (mine) box.prepend(a);
    });
  });
  if (forced) document.querySelector(".dial-frame").src = `dial/index.html?os=${os}`;

  // 정리 화면: 운영체제와 보기를 바꾸면 그림을 바꾼다
  const shot = document.getElementById("shot");
  const tabs = [...document.querySelectorAll(".views [role=tab]")];
  const picks = [...document.querySelectorAll("[data-os-pick]")];
  let shotOs = os, view = "duplicates";
  const paint = () => {
    root.dataset.shotOs = shotOs;
    shot.src = `img/${shotOs}-${view}.webp`;
    shot.height = shotOs === "win" ? 1504 : 1440;
    picks.forEach((b) => b.setAttribute("aria-pressed", b.dataset.osPick === shotOs));
    tabs.forEach((t) => {
      const on = t.dataset.view === view;
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      if (on) shot.alt = t.dataset.alt;
    });
  };
  picks.forEach((b) => b.addEventListener("click", () => { shotOs = b.dataset.osPick; paint(); }));
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => { view = t.dataset.view; paint(); });
    t.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = tabs[(i + step + tabs.length) % tabs.length];
      next.focus();
      next.click();
    });
  });
  paint();

  // 최신 버전(설치 파일 저장소의 최신 릴리스). 못 읽으면 표시하지 않는다.
  fetch("https://api.github.com/repos/1000jeongwook-commits/filot-releases/releases/latest")
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((rel) => {
      // 최신 릴리스에 설치 파일이 아직 없으면 단추를 막고 알린다(없는 파일로 보내지 않는다)
      const names = new Set(rel.assets.map((a) => a.name));
      let ready = true;
      document.querySelectorAll("a[data-dl]").forEach((a) => {
        if (names.has(a.pathname.split("/").pop())) return;
        ready = false;
        a.removeAttribute("href");
        a.setAttribute("aria-disabled", "true");
      });
      if (!ready) return document.querySelectorAll(".soon").forEach((el) => (el.hidden = false));
      const d = new Date(rel.published_at);
      document.querySelectorAll("[data-version]").forEach((el) => (el.textContent = rel.tag_name.replace(/^v/, "")));
      document.querySelectorAll("[data-date]").forEach((el) => (el.textContent = `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`));
      document.querySelectorAll(".ver").forEach((el) => (el.hidden = false));
    })
    .catch(() => {});
})();
