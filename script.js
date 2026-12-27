const AI_NAME = "MRW";
const AI_IMAGE = "https://res.cloudinary.com/dqqyvozdw/image/upload/v1794829406/lxzzqilpwcoxhypl940a.jpg";

const $ = (id) => document.getElementById(id);
const sidebar = $("sidebar");
const overlay = $("overlay");
const menuBtn = $("menuBtn");
const closeSidebarBtn = $("closeSidebarBtn");
const newChatBtn = $("newChatBtn");
const chatListEl = $("chatList");
const chatArea = $("chatArea");
const messagesEl = $("messages");
const welcomeEl = $("welcome");
const userInput = $("userInput");
const sendBtn = $("sendBtn");

let chats = {};
let currentChatId = null;

/* ---------- fallback avatar ---------- */
function makeFallback(size, fontSize) {
  const div = document.createElement("div");
  div.className = "avatar-fallback";
  div.style.width = size + "px";
  div.style.height = size + "px";
  div.style.fontSize = fontSize + "px";
  div.textContent = AI_NAME.charAt(0).toUpperCase();
  return div;
}
window.makeFallback = makeFallback;

function avatarEl(size) {
  const img = document.createElement("img");
  img.className = "avatar";
  img.style.width = size + "px";
  img.style.height = size + "px";
  img.src = AI_IMAGE;
  img.alt = AI_NAME;
  img.onerror = () => img.replaceWith(makeFallback(size, Math.round(size * 0.42)));
  return img;
}

/* ---------- storage ---------- */
function loadChats() {
  try {
    chats = JSON.parse(localStorage.getItem("mrw_chats") || "{}");
  } catch {
    chats = {};
  }
}
function saveChats() {
  localStorage.setItem("mrw_chats", JSON.stringify(chats));
}

function newChat() {
  const id = "c" + Date.now();
  chats[id] = { id, title: "New chat", messages: [] };
  currentChatId = id;
  saveChats();
  renderChatList();
  renderMessages();
}

function renderChatList() {
  chatListEl.innerHTML = "";
  const ids = Object.keys(chats).sort((a, b) => parseInt(b.slice(1)) - parseInt(a.slice(1)));
  ids.forEach((id) => {
    const chat = chats[id];
    const item = document.createElement("div");
    item.className = "chat-item" + (id === currentChatId ? " active" : "");
    const span = document.createElement("span");
    span.textContent = chat.title || "New chat";
    const del = document.createElement("button");
    del.className = "del";
    del.innerHTML = '<i class="fa-solid fa-trash"></i>';
    del.onclick = (e) => {
      e.stopPropagation();
      delete chats[id];
      saveChats();
      if (currentChatId === id) {
        const rest = Object.keys(chats);
        if (rest.length) {
          currentChatId = rest[0];
        } else {
          newChat();
          return;
        }
      }
      renderChatList();
      renderMessages();
    };
    item.appendChild(span);
    item.appendChild(del);
    item.onclick = () => {
      currentChatId = id;
      renderChatList();
      renderMessages();
      closeSidebarMobile();
    };
    chatListEl.appendChild(item);
  });
}

function closeSidebarMobile() {
  sidebar.classList.remove("open");
  overlay.classList.remove("show");
}

/* ---------- formatting / escaping ---------- */
function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInline(text) {
  text = escapeHtml(text);
  text = text.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/`([^`]+?)`/g, '<code class="inline">$1</code>');
  return text;
}

function renderMarkdown(raw) {
  const parts = raw.split(/```/g);
  let html = "";
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 1) {
      // code block
      let block = parts[i];
      let lang = "";
      const nl = block.indexOf("\n");
      if (nl !== -1) {
        lang = block.slice(0, nl).trim();
        block = block.slice(nl + 1);
      } else {
        lang = "";
      }
      if (block.endsWith("\n")) block = block.slice(0, -1);
      const escaped = escapeHtml(block);
      const langLabel = lang ? lang : "code";
      html += `<div class="codeblock"><div class="ch"><span>${escapeHtml(
        langLabel
      )}</span><button class="copy-code"><i class="fa-regular fa-copy"></i> Copy code</button></div><pre><code>${escaped}</code></pre></div>`;
    } else {
      html += renderBlockText(parts[i]);
    }
  }
  return html;
}

function renderBlockText(text) {
  const lines = text.split("\n");
  let html = "";
  let listBuffer = [];
  let listType = null;

  function flushList() {
    if (listBuffer.length) {
      const tag = listType === "ol" ? "ol" : "ul";
      html += `<${tag}>${listBuffer.map((li) => `<li>${formatInline(li)}</li>`).join("")}</${tag}>`;
      listBuffer = [];
      listType = null;
    }
  }

  for (let line of lines) {
    const trimmed = line.trim();
    if (trimmed === "") {
      flushList();
      continue;
    }
    const h3 = trimmed.match(/^### (.+)/);
    const h2 = trimmed.match(/^## (.+)/);
    const h1 = trimmed.match(/^# (.+)/);
    const ol = trimmed.match(/^\d+\.\s+(.+)/);
    const ul = trimmed.match(/^[-*]\s+(.+)/);

    if (h3) {
      flushList();
      html += `<h3>${formatInline(h3[1])}</h3>`;
    } else if (h2) {
      flushList();
      html += `<h2>${formatInline(h2[1])}</h2>`;
    } else if (h1) {
      flushList();
      html += `<h1>${formatInline(h1[1])}</h1>`;
    } else if (ol) {
      if (listType !== "ol") flushList();
      listType = "ol";
      listBuffer.push(ol[1]);
    } else if (ul) {
      if (listType !== "ul") flushList();
      listType = "ul";
      listBuffer.push(ul[1]);
    } else {
      flushList();
      html += `<p>${formatInline(trimmed)}</p>`;
    }
  }
  flushList();
  return html;
}

function timeNow() {
  return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/* ---------- rendering messages ---------- */
function renderMessages() {
  messagesEl.innerHTML = "";
  const chat = chats[currentChatId];
  if (!chat || chat.messages.length === 0) {
    welcomeEl.style.display = "block";
    return;
  }
  welcomeEl.style.display = "none";

  chat.messages.forEach((m) => {
    appendMessageDOM(m.role, m.content, m.time, m.reaction);
  });
  chatArea.scrollTop = chatArea.scrollHeight;
}

function appendMessageDOM(role, content, time, reaction) {
  const wrap = document.createElement("div");
  wrap.className = "msg-wrap";
  const row = document.createElement("div");
  row.className = "msg-row " + (role === "user" ? "user" : "ai");

  if (role === "user") {
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.textContent = content;
    row.appendChild(bubble);
  } else {
    row.appendChild(avatarEl(30));
    const col = document.createElement("div");
    col.className = "bubble-col";
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.innerHTML = renderMarkdown(content);
    col.appendChild(bubble);

    const bar = document.createElement("div");
    bar.className = "action-bar";
    bar.innerHTML = `
      <button class="copy-reply"><i class="fa-regular fa-copy"></i></button>
      <span class="time">${time || timeNow()}</span>
      <button class="up"><i class="fa-regular fa-thumbs-up"></i></button>
      <button class="down"><i class="fa-regular fa-thumbs-down"></i></button>
    `;
    const upBtn = bar.querySelector(".up");
    const downBtn = bar.querySelector(".down");
    if (reaction === "up") upBtn.classList.add("active", "up");
    if (reaction === "down") downBtn.classList.add("active", "down");

    upBtn.onclick = () => setReaction(content, upBtn, downBtn, "up");
    downBtn.onclick = () => setReaction(content, upBtn, downBtn, "down");

    bar.querySelector(".copy-reply").onclick = (e) => {
      navigator.clipboard.writeText(content);
      const btn = e.currentTarget;
      const original = btn.innerHTML;
      btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied';
      btn.classList.add("copied");
      setTimeout(() => {
        btn.innerHTML = original;
        btn.classList.remove("copied");
      }, 1500);
    };

    col.appendChild(bar);
    row.appendChild(col);
  }
  wrap.appendChild(row);
  messagesEl.appendChild(wrap);

  // wire up code-copy buttons
  wrap.querySelectorAll(".copy-code").forEach((btn) => {
    btn.onclick = () => {
      const code = btn.closest(".codeblock").querySelector("code").textContent;
      navigator.clipboard.writeText(code);
      const original = btn.innerHTML;
      btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied';
      setTimeout(() => (btn.innerHTML = original), 1500);
    };
  });

  chatArea.scrollTop = chatArea.scrollHeight;
  return row;
}

function setReaction(content, upBtn, downBtn, type) {
  const chat = chats[currentChatId];
  const msg = chat.messages.find((m) => m.role === "assistant" && m.content === content);
  const isActive = type === "up" ? upBtn.classList.contains("active") : downBtn.classList.contains("active");
  upBtn.classList.remove("active");
  downBtn.classList.remove("active");
  if (isActive) {
    if (msg) msg.reaction = null;
  } else {
    if (type === "up") upBtn.classList.add("active", "up");
    else downBtn.classList.add("active", "down");
    if (msg) msg.reaction = type;
  }
  saveChats();
}

/* ---------- typing indicator ---------- */
function showTyping() {
  const wrap = document.createElement("div");
  wrap.className = "msg-wrap";
  wrap.id = "typingWrap";
  const row = document.createElement("div");
  row.className = "msg-row ai";
  row.appendChild(avatarEl(30));
  const col = document.createElement("div");
  col.className = "bubble-col";
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.innerHTML = '<div class="typing"><span></span><span></span><span></span></div>';
  col.appendChild(bubble);
  row.appendChild(col);
  wrap.appendChild(row);
  messagesEl.appendChild(wrap);
  chatArea.scrollTop = chatArea.scrollHeight;
}
function removeTyping() {
  const el = $("typingWrap");
  if (el) el.remove();
}

/* ---------- sending ---------- */
async function sendMessage(text) {
  text = text.trim();
  if (!text) return;
  if (!currentChatId) newChat();
  const chat = chats[currentChatId];

  welcomeEl.style.display = "none";
  const userMsg = { role: "user", content: text, time: timeNow() };
  chat.messages.push(userMsg);
  if (chat.title === "New chat") {
    chat.title = text.slice(0, 40) + (text.length > 40 ? "..." : "");
  }
  saveChats();
  renderChatList();
  appendMessageDOM("user", text);

  userInput.value = "";
  userInput.style.height = "auto";
  sendBtn.disabled = true;

  showTyping();

  try {
    const payload = {
      messages: chat.messages
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({ role: m.role, content: m.content })),
    };
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    removeTyping();

    if (!res.ok) {
      let errMsg = "Something went wrong. Please try again.";
      try {
        const errData = await res.json();
        if (errData && errData.error) errMsg = errData.error;
      } catch {}
      appendMessageDOM("assistant", `⚠️ ${errMsg}`);
      return;
    }

    const data = await res.json();
    const reply = data.reply || "Sorry, I couldn't generate a reply. Please try again.";
    const time = timeNow();
    chat.messages.push({ role: "assistant", content: reply, time, reaction: null });
    saveChats();
    appendMessageDOM("assistant", reply, time, null);
  } catch (err) {
    removeTyping();
    appendMessageDOM("assistant", "⚠️ I couldn't reach the server. Please check your connection and try again.");
  }
}

/* ---------- events ---------- */
userInput.addEventListener("input", () => {
  userInput.style.height = "auto";
  userInput.style.height = Math.min(userInput.scrollHeight, 160) + "px";
  sendBtn.disabled = userInput.value.trim().length === 0;
});

userInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && window.innerWidth > 820) {
    e.preventDefault();
    if (!sendBtn.disabled) sendMessage(userInput.value);
  }
});

sendBtn.addEventListener("click", () => {
  if (!sendBtn.disabled) sendMessage(userInput.value);
});

document.querySelectorAll(".sugg-card").forEach((card) => {
  card.addEventListener("click", () => {
    sendMessage(card.getAttribute("data-q"));
  });
});

newChatBtn.addEventListener("click", () => {
  newChat();
  closeSidebarMobile();
});

menuBtn.addEventListener("click", () => {
  sidebar.classList.add("open");
  overlay.classList.add("show");
});
closeSidebarBtn.addEventListener("click", closeSidebarMobile);
overlay.addEventListener("click", closeSidebarMobile);

/* ---------- init ---------- */
loadChats();
if (Object.keys(chats).length === 0) {
  newChat();
} else {
  currentChatId = Object.keys(chats).sort((a, b) => parseInt(b.slice(1)) - parseInt(a.slice(1)))[0];
  renderChatList();
  renderMessages();
}
