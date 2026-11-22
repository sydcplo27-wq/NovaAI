const $ = (id) => document.getElementById(id);
const state = { conversationId: null, busy: false, memoryStatus: "active" };
const key = () => sessionStorage.getItem("nova_api_key") || "";
function headers() { return { "content-type": "application/json", "authorization": `Bearer ${key()}` }; }
async function api(path, options = {}) {
  const response = await fetch(path, { ...options, headers: { ...headers(), ...(options.headers || {}) } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Erreur serveur");
  return data;
}
function addMessage(role, content) {
  const node = document.createElement("div"); node.className = `message ${role}`;
  const label = document.createElement("div"); label.className = "message-label"; label.textContent = role === "user" ? "TOI" : "NOVA";
  const body = document.createElement("div"); body.textContent = content; node.append(label, body);
  $("messages").append(node); node.scrollIntoView({ behavior: "smooth", block: "end" });
}
async function checkHealth() {
  try { const r = await fetch("/api/health"); const data = await r.json(); $("connectionText").textContent = data.status === "online" ? "Serveur NOVA disponible" : "Serveur indisponible"; }
  catch { $("connectionText").textContent = "Serveur inaccessible"; }
}
async function sendMessage(text) {
  if (!text || state.busy) return;
  if (!key()) { $("settingsDialog").showModal(); $("settingsStatus").textContent = "Ajoute ta clé d'accès pour commencer."; return; }
  state.busy = true; $("sendButton").disabled = true; $("welcome").classList.add("hidden"); addMessage("user", text);
  const pending = document.createElement("div"); pending.className = "message assistant"; pending.textContent = "NOVA réfléchit…"; $("messages").append(pending);
  try {
    const data = await api("/api/chat", { method: "POST", body: JSON.stringify({ message: text, conversationId: state.conversationId }) });
    state.conversationId = data.conversationId; pending.remove(); addMessage("assistant", data.answer); loadConversations();
    if (data.memorySuggestions?.length) {
      const notice = document.createElement("div"); notice.className = "memory-suggestion-notice";
      notice.textContent = `✧ NOVA propose ${data.memorySuggestions.length} souvenir(s). Tu peux les vérifier dans l'onglet Mémoire.`;
      $("messages").append(notice); loadMemories("pending");
    }
  } catch (error) { pending.textContent = `Impossible de contacter NOVA : ${error.message}`; }
  finally { state.busy = false; $("sendButton").disabled = false; $("messageInput").focus(); }
}
async function loadConversations() {
  if (!key()) return;
  try {
    const data = await api("/api/conversations"); const list = $("conversationList"); list.replaceChildren();
    (data.conversations || []).forEach(item => { const b = document.createElement("button"); b.textContent = item.title; b.title = item.title; b.addEventListener("click", () => openConversation(item.id)); list.append(b); });
  } catch {}
}
async function openConversation(id) {
  try {
    const data = await api(`/api/conversations/${id}`); state.conversationId = id; $("messages").replaceChildren();
    (data.messages || []).forEach(m => addMessage(m.role, m.content)); $("welcome").classList.toggle("hidden", $("messages").children.length > 0); showView("chat");
  } catch {}
}
function newChat() { state.conversationId = null; $("messages").replaceChildren(); $("welcome").classList.remove("hidden"); showView("chat"); }
function showView(view) {
  $("chatView").classList.toggle("hidden", view !== "chat"); $("memoryView").classList.toggle("hidden", view !== "memory"); $("otherView").classList.toggle("hidden", view !== "planning" && view !== "projects"); $("composer").classList.toggle("hidden", view !== "chat");
  document.querySelectorAll(".nav-item").forEach(n => n.classList.toggle("active", n.dataset.view === view));
  if (view === "memory") { loadMemories(state.memoryStatus); loadRelations(relationStatus); }
  if (view === "planning" || view === "projects") $("placeholderTitle").textContent = view === "planning" ? "Planning intelligent" : "Tes projets";
  $("sidebar").classList.remove("open");
}
const categoryNames = { preference: "Préférence", personal: "Personnel", project: "Projet", goal: "Objectif", routine: "Habitude", other: "Autre" };
function renderMemory(item) {
  const card = document.createElement("article"); card.className = "memory-card";
  const top = document.createElement("div"); top.className = "memory-card-top";
  const category = document.createElement("span"); category.className = "memory-category"; category.textContent = categoryNames[item.category] || "Autre";
  const confidence = document.createElement("span"); confidence.className = "memory-confidence"; confidence.textContent = item.status === "pending" ? "À valider" : "En mémoire";
  top.append(category, confidence);
  const content = document.createElement("p"); content.className = "memory-content"; content.textContent = item.content;
  card.append(top, content);
  const actions = document.createElement("div"); actions.className = "memory-actions";
  if (item.status === "pending") {
    const accept = document.createElement("button"); accept.className = "memory-accept"; accept.textContent = "Confirmer"; accept.addEventListener("click", () => updateMemory(item.id, { status: "active" }));
    const reject = document.createElement("button"); reject.textContent = "Ignorer"; reject.addEventListener("click", () => updateMemory(item.id, { status: "rejected" })); actions.append(accept, reject);
  } else if (item.status === "active") {
    const edit = document.createElement("button"); edit.textContent = "Modifier"; edit.addEventListener("click", async () => { const value = prompt("Modifier ce souvenir", item.content); if (value?.trim()) updateMemory(item.id, { content: value.trim() }); });
    const archive = document.createElement("button"); archive.textContent = "Archiver"; archive.addEventListener("click", () => updateMemory(item.id, { status: "archived" })); actions.append(edit, archive);
  } else {
    const restore = document.createElement("button"); restore.textContent = "Réactiver"; restore.addEventListener("click", () => updateMemory(item.id, { status: "active" })); actions.append(restore);
  }
  const remove = document.createElement("button"); remove.className = "memory-delete"; remove.textContent = "Supprimer"; remove.addEventListener("click", () => { if (confirm("Supprimer définitivement ce souvenir ?")) deleteMemory(item.id); });
  actions.append(remove); card.append(actions); return card;
}
async function loadMemories(status = "active") {
  state.memoryStatus = status;
  if (!key()) { $("memoryStatus").textContent = "Configure d'abord ta clé d'accès dans les paramètres."; $("memoryList").replaceChildren(); return; }
  document.querySelectorAll(".memory-tab").forEach(b => b.classList.toggle("active", b.dataset.status === status));
  try {
    const data = await api(`/api/memories?status=${status}`); const list = $("memoryList"); list.replaceChildren();
    (data.memories || []).forEach(item => list.append(renderMemory(item)));
    $("memoryStatus").textContent = data.memories?.length ? `${data.memories.length} souvenir(s)` : status === "pending" ? "Aucune proposition à valider pour le moment." : "Aucun souvenir dans cette catégorie.";
    if (status !== "pending") {
      const pending = await api("/api/memories?status=pending"); $("pendingCount").textContent = String(pending.memories?.length || 0);
    } else $("pendingCount").textContent = String(data.memories?.length || 0);
  } catch (error) { $("memoryStatus").textContent = error.message; }
}
async function updateMemory(id, body) { try { await api(`/api/memories/${id}`, { method: "PATCH", body: JSON.stringify(body) }); loadMemories(state.memoryStatus); } catch (e) { $("memoryStatus").textContent = e.message; } }
async function deleteMemory(id) { try { await api(`/api/memories/${id}`, { method: "DELETE" }); loadMemories(state.memoryStatus); } catch (e) { $("memoryStatus").textContent = e.message; } }
$("memoryForm").addEventListener("submit", async e => {
  e.preventDefault(); const content = $("memoryInput").value.trim(); if (!content) return;
  try { await api("/api/memories", { method: "POST", body: JSON.stringify({ content, category: $("memoryCategory").value }) }); $("memoryInput").value = ""; loadMemories("active"); }
  catch (error) { $("memoryStatus").textContent = error.message; }
});
document.querySelectorAll(".memory-tab").forEach(b => b.addEventListener("click", () => loadMemories(b.dataset.status)));
$("memorySearchForm").addEventListener("submit", async e => {
  e.preventDefault();
  const query = $("memorySearchInput").value.trim();
  if (query.length < 2) { $("memoryStatus").textContent = "Saisis au moins deux caractères."; return; }
  if (!key()) { $("settingsDialog").showModal(); return; }
  try {
    $("memoryStatus").textContent = "Recherche sémantique en cours…";
    const data = await api(`/api/memories/search?q=${encodeURIComponent(query)}`);
    const list = $("memoryList"); list.replaceChildren();
    (data.memories || []).forEach(item => {
      const card = renderMemory({ ...item, status: "active" });
      const score = document.createElement("span"); score.className = "memory-match"; score.textContent = `Pertinence ${Math.round(item.score * 100)} %`;
      card.querySelector(".memory-card-top").append(score);
      list.append(card);
    });
    $("memoryStatus").textContent = data.memories?.length ? `${data.memories.length} souvenir(s) retrouvés par similarité de sens.` : "Aucun souvenir suffisamment proche. Essaie une autre formulation.";
    document.querySelectorAll(".memory-tab").forEach(b => b.classList.remove("active"));
  } catch (error) { $("memoryStatus").textContent = error.message; }
});
$("clearMemorySearch").addEventListener("click", () => { $("memorySearchInput").value = ""; loadMemories("active"); });

function renderRelation(item) {
  const card = document.createElement("article"); card.className = "relation-card";
  const graph = document.createElement("div"); graph.className = "relation-graph";
  const from = document.createElement("span"); from.className = "relation-entity"; from.textContent = item.from_entity;
  const edge = document.createElement("span"); edge.className = "relation-edge"; edge.textContent = item.relation_type.replace(/_/g, " ");
  const to = document.createElement("span"); to.className = "relation-entity"; to.textContent = item.to_entity;
  graph.append(from, edge, to); card.append(graph);
  if (item.evidence) { const evidence = document.createElement("p"); evidence.className = "relation-evidence"; evidence.textContent = "Source : " + item.evidence; card.append(evidence); }
  const actions = document.createElement("div"); actions.className = "memory-actions";
  if (item.status === "pending") {
    const accept = document.createElement("button"); accept.className = "memory-accept"; accept.textContent = "Confirmer ce lien"; accept.addEventListener("click", () => updateRelation(item.id, "active"));
    const reject = document.createElement("button"); reject.textContent = "Rejeter"; reject.addEventListener("click", () => updateRelation(item.id, "rejected"));
    actions.append(accept, reject);
  } else {
    const remove = document.createElement("button"); remove.className = "memory-delete"; remove.textContent = "Supprimer"; remove.addEventListener("click", () => { if (confirm("Supprimer ce lien ?")) deleteRelation(item.id); }); actions.append(remove);
  }
  card.append(actions); return card;
}
let relationStatus = "active";
async function loadRelations(status = relationStatus) {
  relationStatus = status;
  document.querySelectorAll("[data-relation-status]").forEach(b => b.classList.toggle("active", b.dataset.relationStatus === status));
  if (!key()) { $("relationStatus").textContent = "Configure d'abord ta clé d'accès."; $("relationList").replaceChildren(); return; }
  try {
    const data = await api("/api/relations?status=" + status); const list = $("relationList"); list.replaceChildren();
    (data.relations || []).forEach(item => list.append(renderRelation(item)));
    $("relationStatus").textContent = data.relations?.length ? data.relations.length + " lien(s)" : status === "pending" ? "Aucun lien à valider." : "Aucun lien confirmé pour le moment.";
  } catch (error) { $("relationStatus").textContent = error.message; }
}
async function updateRelation(id, status) {
  try { await api("/api/relations/" + id, { method: "PATCH", body: JSON.stringify({ status }) }); loadRelations(relationStatus); }
  catch (error) { $("relationStatus").textContent = error.message; }
}
async function deleteRelation(id) {
  try { await api("/api/relations/" + id, { method: "DELETE" }); loadRelations(relationStatus); }
  catch (error) { $("relationStatus").textContent = error.message; }
}
$("analyzeRelations").addEventListener("click", async () => {
  if (!key()) { $("settingsDialog").showModal(); return; }
  const button = $("analyzeRelations"); button.disabled = true; button.textContent = "Analyse en cours…";
  try {
    const data = await api("/api/relations", { method: "POST", body: "{}" });
    $("relationStatus").textContent = data.message || data.suggestions + " proposition(s) générée(s).";
    await loadRelations("pending");
  } catch (error) { $("relationStatus").textContent = error.message; }
  finally { button.disabled = false; button.textContent = "Analyser mes souvenirs"; }
});
document.querySelectorAll("[data-relation-status]").forEach(b => b.addEventListener("click", () => loadRelations(b.dataset.relationStatus)));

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
  sessionStorage.setItem("nova_api_key", value); $("apiKey").value = ""; $("settingsDialog").close(); loadConversations(); loadMemories("pending"); loadRelations("pending");
  $("connectionText").textContent = "Clé enregistrée pour cette session";
});
$("mobileMenu").addEventListener("click", () => $("sidebar").classList.toggle("open"));
$("backToChat").addEventListener("click", () => showView("chat"));
document.querySelectorAll(".nav-item").forEach(b => b.addEventListener("click", () => showView(b.dataset.view)));
$("voiceButton").addEventListener("click", () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) { alert("La dictée vocale n'est pas disponible dans ce navigateur. Essaie la dictée intégrée du clavier."); return; }
  const recognition = new SpeechRecognition(); recognition.lang = "fr-FR"; recognition.interimResults = false;
  recognition.onresult = e => { $("messageInput").value = e.results[0][0].transcript; $("messageInput").focus(); };
  recognition.onerror = () => { $("connectionText").textContent = "Microphone indisponible"; }; recognition.start();
});
if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
checkHealth(); loadConversations(); loadMemories("pending");
