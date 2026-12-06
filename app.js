const RAW_HUB_JSON = "https://raw.githubusercontent.com/anhsuyyy/tinh-linh-rong/main/server.json";
const LOCAL_HUB_JSON = "./server.json";

let activeApiBase = "";
let serverOnline = false;

const elDot = document.getElementById("status-dot");
const elStatusText = document.getElementById("status-text");
const elOnline = document.getElementById("m-online");
const elAccounts = document.getElementById("m-accounts");
const elMaps = document.getElementById("m-maps");
const elBosses = document.getElementById("m-bosses");
const elSource = document.getElementById("server-source");
const elUrl = document.getElementById("active-server-url");
const btnCopy = document.getElementById("btn-copy-url");

async function fetchJsonWithTimeout(url, opts = {}, timeoutMs = 4500) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...opts, signal: ctrl.signal, cache: "no-store" });
    const data = await res.json();
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(id);
  }
}

async function resolveHubAndStatus() {
  let hub = null;
  try {
    const r = await fetchJsonWithTimeout(`${RAW_HUB_JSON}?t=${Date.now()}`, {}, 3500);
    if (r.ok && r.data && r.data.url) hub = r.data;
  } catch (_) {}

  if (!hub) {
    try {
      const r2 = await fetchJsonWithTimeout(`${LOCAL_HUB_JSON}?t=${Date.now()}`, {}, 3000);
      if (r2.ok && r2.data && r2.data.url) hub = r2.data;
    } catch (_) {}
  }

  if (!hub || !hub.url) {
    elDot.className = "dot offline";
    elStatusText.textContent = "Chưa tìm thấy cấu hình máy chủ";
    return;
  }

  activeApiBase = String(hub.url).trim().replace(/\/+$/, "");
  elUrl.textContent = activeApiBase;
  elSource.textContent = hub.source || "Cloud / PC";

  try {
    const st = await fetchJsonWithTimeout(`${activeApiBase}/api/status?t=${Date.now()}`, {}, 5000);
    if (st.ok && st.data && st.data.ok) {
      serverOnline = true;
      elDot.className = "dot online";
      const modeName = st.data.mode || hub.source || "Online";
      elStatusText.textContent = `Máy chủ ĐANG ONLINE (${modeName}) · Sẵn sàng đăng ký & vào game`;
      elOnline.textContent = st.data.online ?? 0;
      elAccounts.textContent = st.data.accounts ?? 0;
      elMaps.textContent = st.data.maps ?? 83;
      elBosses.textContent = st.data.bosses ?? 36;
      return;
    }
  } catch (_) {}

  serverOnline = false;
  elDot.className = "dot offline";
  elStatusText.textContent = "Máy chủ đang tạm nghỉ / bảo trì — vui lòng quay lại khi đèn chuyển Xanh";
  elOnline.textContent = "0";
}

btnCopy.addEventListener("click", async () => {
  if (!activeApiBase) return;
  try {
    await navigator.clipboard.writeText(activeApiBase);
    btnCopy.textContent = "Đã sao chép!";
    setTimeout(() => (btnCopy.textContent = "Sao chép link"), 1800);
  } catch (_) {}
});

// Chuyển tab Đăng ký / Đổi mật khẩu
document.querySelectorAll(".auth-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".auth-tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const isReg = btn.dataset.tab === "register";
    document.getElementById("form-register").hidden = !isReg;
    document.getElementById("form-passwd").hidden = isReg;
  });
});

function showMsg(el, ok, text) {
  el.hidden = false;
  el.className = `form-msg ${ok ? "ok" : "err"}`;
  el.textContent = text;
}

// Xử lý Đăng ký tài khoản
document.getElementById("form-register").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msgEl = document.getElementById("reg-msg");
  const btn = document.getElementById("btn-register");
  const username = document.getElementById("reg-user").value.trim();
  const password = document.getElementById("reg-pass").value;
  const password2 = document.getElementById("reg-pass2").value;

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    return showMsg(msgEl, false, "Tên tài khoản phải từ 3–20 ký tự (chữ không dấu, số hoặc dấu _).");
  }
  if (password.length < 4) {
    return showMsg(msgEl, false, "Mật khẩu phải có ít nhất 4 ký tự!");
  }
  if (password !== password2) {
    return showMsg(msgEl, false, "Mật khẩu nhập lại không khớp!");
  }

  await resolveHubAndStatus();
  if (!activeApiBase || !serverOnline) {
    return showMsg(msgEl, false, "Máy chủ hiện đang tạm tắt bảo trì! Vui lòng đợi đèn trạng thái chuyển sang ĐANG ONLINE rồi bấm lại nhé.");
  }

  btn.disabled = true;
  btn.textContent = "Đang khởi tạo tài khoản...";
  try {
    const res = await fetchJsonWithTimeout(
      `${activeApiBase}/api/register`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      },
      7000
    );
    if (res.ok && res.data && res.data.ok) {
      showMsg(msgEl, true, `🎉 ${res.data.message}`);
      if (res.data.totalAccounts != null) {
        elAccounts.textContent = res.data.totalAccounts;
      }
      e.target.reset();
    } else {
      showMsg(msgEl, false, (res.data && res.data.error) || "Không thể đăng ký tài khoản lúc này.");
    }
  } catch (_) {
    showMsg(msgEl, false, "Không kết nối được tới máy chủ! Hãy thử tải lại trang sau vài giây.");
  } finally {
    btn.disabled = false;
    btn.textContent = "⚡ Tạo Tài Khoản Miễn Phí";
  }
});

// Xử lý Đổi mật khẩu
document.getElementById("form-passwd").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msgEl = document.getElementById("pw-msg");
  const btn = document.getElementById("btn-passwd");
  const username = document.getElementById("pw-user").value.trim();
  const oldPassword = document.getElementById("pw-old").value;
  const newPassword = document.getElementById("pw-new").value;

  await resolveHubAndStatus();
  if (!activeApiBase || !serverOnline) {
    return showMsg(msgEl, false, "Máy chủ hiện đang tạm tắt bảo trì! Vui lòng thử lại khi máy chủ ĐANG ONLINE.");
  }

  btn.disabled = true;
  try {
    const res = await fetchJsonWithTimeout(
      `${activeApiBase}/api/change-password`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, oldPassword, newPassword })
      },
      7000
    );
    if (res.ok && res.data && res.data.ok) {
      showMsg(msgEl, true, `✅ ${res.data.message}`);
      e.target.reset();
    } else {
      showMsg(msgEl, false, (res.data && res.data.error) || "Đổi mật khẩu thất bại.");
    }
  } catch (_) {
    showMsg(msgEl, false, "Không kết nối được tới máy chủ!");
  } finally {
    btn.disabled = false;
  }
});

resolveHubAndStatus();
setInterval(resolveHubAndStatus, 12000);
