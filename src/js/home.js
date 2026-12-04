// Homepage: copy the server address, and show live server status.

const ipButton = document.getElementById("ipButton");
const ipAction = document.getElementById("ipAction");
let resetTimer;
ipAction.hidden = false;

ipButton.addEventListener("click", async () => {
  const ip = ipButton.dataset.ip;
  clearTimeout(resetTimer);
  try {
    await navigator.clipboard.writeText(ip);
    ipButton.classList.add("is-copied");
    ipAction.textContent = "Copied";
  } catch {
    // Clipboard blocked: select the address so it can be copied by hand.
    const range = document.createRange();
    range.selectNodeContents(ipButton.querySelector(".ip-address"));
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    ipAction.textContent = "Selected";
  }
  resetTimer = setTimeout(() => {
    ipButton.classList.remove("is-copied");
    ipAction.textContent = "Copy";
  }, 2000);
});

const statusEl = document.getElementById("status");
const statusText = document.getElementById("statusText");
statusEl.hidden = false;

function render(state, text) {
  statusEl.dataset.state = state;
  statusText.textContent = text;
}

async function fetchStatus() {
  try {
    const res = await fetch(`https://api.mcsrvstat.us/3/${ipButton.dataset.ip}`);
    if (!res.ok) throw new Error(res.statusText);
    const data = await res.json();

    if (!data.online) {
      render("offline", "Offline");
      return;
    }

    const online = data.players?.online ?? 0;
    render("online", `Online, ${online} ${online === 1 ? "player" : "players"}`);
  } catch {
    render("unknown", "Status unavailable");
  }
}

fetchStatus();
setInterval(() => {
  if (document.visibilityState === "visible") fetchStatus();
}, 60_000);
