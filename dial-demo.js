// 홈페이지 체험용: 앱의 다이얼(ui/dial.js)을 그대로 띄우고, 앱 쪽 응답만 흉내 낸다. 파일은 건드리지 않는다.
(() => {
  const listeners = {};
  const emit = (name, payload) => (listeners[name] || []).forEach((fn) => fn({ payload }));
  const os = new URLSearchParams(location.search).get("os") || (/Windows/.test(navigator.userAgent) ? "win" : "mac");
  const slot = (id, label, hint, result) => ({ id, label, hint, result });
  const slots = [
    slot("img_to_pdf", "PDF로 묶기", null, "IMG_2041.pdf"),
    slot("img_stitch", "세로로 이어 붙이기", "이름순", "IMG_2041_이어붙임.jpg"),
    slot("img_to_png", "PNG로 바꾸기", null, "3개 만들었어요"),
    slot("img_to_jpg", "JPG로 바꾸기", null, "3개 만들었어요"),
    slot("img_resize", "크기 줄이기", "긴 변 1920px", "3개 만들었어요"),
    slot("img_rotate", "오른쪽으로 회전", "90°", "3개 만들었어요"),
    slot("img_to_webp", "WebP로 바꾸기", null, "3개 만들었어요"),
    slot("img_strip", "촬영 정보 지우기", "위치·기기 정보", "3개 만들었어요"),
  ];
  const open = () => emit("dial:open", { summary: "이미지 3개", kind: "image", error: null, material: os === "mac" ? "vibrancy" : "css", mode: "hotkey", slots });

  window.__TAURI__ = {
    core: {
      invoke: (cmd, args) => new Promise((resolve) => {
        if (cmd === "run_action") return setTimeout(() => resolve({ message: slots.find((s) => s.id === args.id).result }), 700);
        if (cmd === "hide_dial") setTimeout(open, 500); // 닫히면 다시 연다
        resolve(null);
      }),
    },
    event: { listen: async (name, fn) => { (listeners[name] ||= []).push(fn); } },
  };
  addEventListener("DOMContentLoaded", () => setTimeout(open, 300));
})();
