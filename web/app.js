const $ = (id) => document.getElementById(id);
const state = { conversationId: null, busy: false };
const key = () => sessionStorage.getItem("nova_api_key") || "";
function headers() { return { "content-type": "application/json", "authorization": `Bearer ${key()}` }; }
function addMessage(role, content) {
  const node = document.createElement("div");
  node.className = `message ${role}`;
  const label = document.createElement("div");
  label.className = "message-label";
  label.textContent = role === "user" ? "TOI" : "NOVA";
  const body = document.createElement("div");
  body.textContent = content;
  node.append(label, body); $("messages").append(node);
  node.scrollIntoView({ behavior: "smooth", block: "end" });
}
function showChat() { $("welcome").classList.toggle("hidden", $("messages").children.length > 0); }
async function checkHealth() {
  try {
    const r = await fetch("/api/health"); const data = await r.json();
    $("connectionText").textContent = data.status === "online" ? "Serveur NOVA disponible" : "Serveur indisponible";
  } catch { $("connectionText").textContent = "Serveur inaccessible"; }
}
async function sendMessage(text) {
  if (!text || state.busy) return;
  if (!key()) { $("settingsDialog").showModal(); $("settingsStatus").textContent = "Ajoute ta clé d'accès pour commencer."; return; }
  state.busy = true; $("sendButton").disabled = true;
  $("welcome").classList.add("hidden"); addMessage("user", text);
  const pending = document.createElement("div"); pending.className = "message assistant"; pending.textContent = "NOVA réfléchit…"; $("messages").append(pending);
  try {
    const response = await fetch("/api/chat", { method: "POST", headers: headers(), body: JSON.stringify({ message: text, conversationId: state.conversationId }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Erreur serveur");
    state.conversationId = data.conversationId; pending.remove(); addMessage("assistant", data.answer); loadConversations();
  } catch (error) { pending.textContent = `Impossible de contacter NOVA : ${error.message}`; }
  finally { state.busy = false; $("sendButton").disabled = false; $("messageInput").focus(); }
}
async function loadConversations() {
  if (!key()) return;
  try {
    const r = await fetch("/api/conversations", { headers: headers() }); if (!r.ok) return;
    const data = await r.json(); const list = $("conversationList"); list.replaceChildren();
    (data.conversations || []).forEach(item => {
      const b = document.createElement("button"); b.textContent = item.title; b.title = item.title;
      b.addEventListener("click", () => openConversation(item.id)); list.append(b);
    });
  } catch {}
}
async function openConversation(id) {
  try {
    const r = await fetch(`/api/conversations/${id}`, { headers: headers() }); if (!r.ok) return;
    const data = await r.json(); state.conversationId = id; $("messages").replaceChildren();
    (data.messages || []).forEach(m => addMessage(m.role, m.content)); showChat(); $("chatView").classList.remove("hidden"); $("otherView").classList.add("hidden");
  } catch {}
}
function newChat() { state.conversationId = null; $("messages").replaceChildren(); $("welcome").classList.remove("hidden"); }
$("composer").addEventListener("submit", e => { e.preventDefault(); const input = $("messageInput"); const text = input.value.trim(); input.value = ""; input.style.height = "auto"; sendMessage(text); });
$("messageInput").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("composer").requestSubmit(); } });
$("messageInput").addEventListener("input", e => { e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 140) + "px"; });
$("newChat").addEventListener("click", newChat);
document.querySelectorAll("[data-prompt]").forEach(b => b.addEventListener("click", () => sendMessage(b.dataset.prompt)));
$("settingsButton").addEventListener("click", () => $("settingsDialog").showModal());
$("settingsAvatar").addEventListener("click", () => $("settingsDialog").showModal());
$("saveSettings").addEventListener("click", e => {
  e.preventDefault(); const value = $("apiKey").value.trim();
  if (!value) { $("settingsStatus").textContent = "La clé ne peut pas être vide."; return; }
  sessionStorage.setItem("nova_api_key", value); $("apiKey").value = ""; $("settingsDialog").close(); loadConversations();
  $("connectionText").textContent = "Clé enregistrée pour cette session";
});
$("mobileMenu").addEventListener("click", () => $("sidebar").classList.toggle("open"));
$("backToChat").addEventListener("click", () => { $("chatView").classList.remove("hidden"); $("otherView").classList.add("hidden"); });
document.querySelectorAll(".nav-item").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active")); b.classList.add("active");
  const isChat = b.dataset.view === "chat"; $("chatView").classList.toggle("hidden", !isChat); $("otherView").classList.toggle("hidden", isChat);
  $("placeholderTitle").textContent = b.dataset.view === "planning" ? "Planning intelligent" : "Tes projets";
  $("sidebar").classList.remove("open");
}));
$("voiceButton").addEventListener("click", () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) { alert("La dictée vocale n'est pas disponible dans ce navigateur. Essaie la dictée intégrée du clavier."); return; }
  const recognition = new SpeechRecognition(); recognition.lang = "fr-FR"; recognition.interimResults = false;
  recognition.onresult = e => { $("messageInput").value = e.results[0][0].transcript; $("messageInput").focus(); };
  recognition.onerror = () => { $("connectionText").textContent = "Microphone indisponible"; };
  recognition.start();
});
if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
checkHealth(); loadConversations();
