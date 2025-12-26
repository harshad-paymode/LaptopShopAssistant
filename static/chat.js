// static/js/chat.js
// Chat frontend with typing indicator and input disabling while the model responds.
// Retains Markdown/HTML sanitization (marked + DOMPurify), recommendations and read-more logic.

const ASSISTANT_NAME = 'Lappy'; // fallback name shown in typing badge (change as desired)

const startBtn = document.getElementById('startBtn');
const sendBtn = document.getElementById('sendBtn');
const clearBtn = document.getElementById('clearBtn');
const inputBox = document.getElementById('inputBox');
const messagesDiv = document.getElementById('messages');

let typingElement = null; // reference to the current typing indicator if present
const originalPlaceholder = inputBox.placeholder || 'Type a message...';

function timeNow(){
  const d = new Date();
  return d.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
}

// Heuristic: detect whether string contains HTML tags
function isProbablyHTML(s){
  return /<\/?[a-z][\s\S]*>/i.test(s);
}

// Decode HTML entities (e.g. &amp; &lt; &#42; &ast;)
function decodeHTMLEntities(str) {
  const txt = document.createElement('textarea');
  txt.innerHTML = str;
  return txt.value;
}

// Escape plain text for safe insertion into HTML (fallback)
function escapeHTML(str){
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Normalize incoming text so Markdown markers are preserved:
// - remove backslash-escapes for \* \_ etc.
// - decode HTML entities so &ast; or &#42; become '*'
function normalizeForMarkdown(val) {
  val = val.replace(/\\([*_`~\\])/g, '$1');
  val = decodeHTMLEntities(val);
  return val;
}

// Set message content safely:
// - If the text looks like raw HTML -> sanitize and render as HTML.
// - Otherwise normalize -> render through marked (Markdown -> HTML) then sanitize.
// - Fallback to escaped text with line breaks.
function setMessageContent(el, text){
  if (text === null || text === undefined) {
    el.innerHTML = '';
    return;
  }
  let val = String(text);

  if (isProbablyHTML(val)) {
    try {
      el.innerHTML = DOMPurify.sanitize(val);
      return;
    } catch (e) {
      // continue to markdown fallback
    }
  }

  try {
    val = normalizeForMarkdown(val);
  } catch (e) {}

  try {
    const mdHtml = marked.parse(val);
    el.innerHTML = DOMPurify.sanitize(mdHtml);
    return;
  } catch (e) {}

  el.innerHTML = escapeHTML(val).replace(/\n/g, '<br>');
}

function appendMessage(role, text, options = {}) {
  const wrapper = document.createElement('div');
  wrapper.className = 'message ' + (role === 'user' ? 'user' : 'assistant');

  const bubble = document.createElement('div');
  bubble.className = 'bubble';

  setMessageContent(bubble, text);

  wrapper.appendChild(bubble);

  const meta = document.createElement('div');
  meta.className = 'msg-meta';
  meta.textContent = options.time || timeNow();
  wrapper.appendChild(meta);

  messagesDiv.appendChild(wrapper);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

// Input enable/disable helpers
function setInputEnabled(enabled) {
  inputBox.disabled = !enabled;
  sendBtn.disabled = !enabled;
  startBtn.disabled = !enabled;
  clearBtn.disabled = !enabled;
  if (!enabled) {
    inputBox.setAttribute('placeholder', 'Please wait...');
    inputBox.classList.add('disabled-input');
  } else {
    inputBox.setAttribute('placeholder', originalPlaceholder);
    inputBox.classList.remove('disabled-input');
  }
}

// Typing indicator helpers
function addTyping(modelName = ASSISTANT_NAME) {
  removeTyping(); // ensure only one
  setInputEnabled(false);

  const wrapper = document.createElement('div');
  wrapper.className = 'message assistant typing';

  const bubble = document.createElement('div');
  bubble.className = 'bubble';

  // model badge (small)
  const badge = document.createElement('span');
  badge.className = 'model-badge';
  badge.textContent = modelName;
  bubble.appendChild(badge);

  // typing dots
  const dots = document.createElement('div');
  dots.className = 'typing-dots';
  for (let i=0;i<3;i++){
    const s = document.createElement('span');
    s.className = 'dot';
    dots.appendChild(s);
  }
  bubble.appendChild(dots);

  wrapper.appendChild(bubble);

  const meta = document.createElement('div');
  meta.className = 'msg-meta';
  meta.textContent = 'Thinking...';
  wrapper.appendChild(meta);

  messagesDiv.appendChild(wrapper);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;

  typingElement = wrapper;
}

function removeTyping() {
  if (typingElement && typingElement.parentElement === messagesDiv) {
    messagesDiv.removeChild(typingElement);
  }
  typingElement = null;
  setInputEnabled(true);
}

// Helper to safely get a preferred field from product object
function getField(obj, candidates) {
  for (const k of candidates) {
    if (obj[k] !== undefined && obj[k] !== null) return obj[k];
    const found = Object.keys(obj).find(
      key => key.replace(/\s+/g, '').toLowerCase() === k.replace(/\s+/g,'').toLowerCase()
    );
    if (found) return obj[found];
  }
  return null;
}

// Create read-more toggle for rec descriptions
function createReadMoreToggle(descEl) {
  const readMore = document.createElement('button');
  readMore.type = 'button';
  readMore.className = 'read-more';
  readMore.textContent = 'Read more';
  readMore.setAttribute('aria-expanded', 'false');

  readMore.addEventListener('click', (e) => {
    const expanded = readMore.getAttribute('aria-expanded') === 'true';
    if (!expanded) {
      descEl.classList.remove('collapsed');
      descEl.classList.add('expanded');
      readMore.textContent = 'Show less';
      readMore.setAttribute('aria-expanded', 'true');
      descEl.closest('.rec-card')?.scrollIntoView({behavior: 'smooth', block: 'nearest'});
    } else {
      descEl.classList.remove('expanded');
      descEl.classList.add('collapsed');
      readMore.textContent = 'Read more';
      readMore.setAttribute('aria-expanded', 'false');
      descEl.closest('.rec-card')?.scrollIntoView({behavior: 'smooth', block: 'nearest'});
    }
  });

  return readMore;
}

function appendRecommendations(recs) {
  if (!recs || !recs.length) return;

  const wrapper = document.createElement('div');
  wrapper.className = 'message assistant';

  const container = document.createElement('div');
  container.className = 'bubble';

  const title = document.createElement('div');
  title.style.fontWeight = 700;
  title.style.marginBottom = '8px';
  title.textContent = 'Top recommendations:';
  container.appendChild(title);

  const list = document.createElement('div');
  list.style.display = 'flex';
  list.style.flexDirection = 'column';
  list.style.gap = '8px';

  recs.forEach((r, i) => {
    const card = document.createElement('div');
    card.className = 'rec-card';
    card.style.display = 'flex';
    card.style.flexDirection = 'column';
    card.style.padding = '10px';
    card.style.borderRadius = '8px';
    card.style.background = '#fff';
    card.style.border = '1px solid #eee';
    card.style.boxShadow = '0 2px 8px rgba(10,20,10,0.03)';

    if (typeof r === 'string') {
      const t = document.createElement('div');
      t.textContent = `${i + 1}. ${r}`;
      card.appendChild(t);
      list.appendChild(card);
      return;
    }

    const name = getField(r, ['Model Name', 'Model', 'name', 'ModelName']) || `Product ${i+1}`;
    const brand = getField(r, ['Brand', 'brand']) || '';
    const price = getField(r, ['Price', 'price']);
    const ram = getField(r, ['RAM Size', 'RAM', 'ram', 'Memory']);
    const cpu = getField(r, ['CPU Manufacturer', 'CPU', 'Processor', 'cpu']);
    const gpu = getField(r, ['Graphics Processor', 'GPU', 'Graphics']);
    const display = getField(r, ['Display Size','Display Type','Display']);
    const weight = getField(r, ['Laptop Weight', 'Weight']);
    const desc = getField(r, ['Description', 'description']) || '';

    const header = document.createElement('div');
    header.style.display = 'flex';
    header.style.justifyContent = 'space-between';
    header.style.alignItems = 'baseline';
    const left = document.createElement('div');
    left.style.fontWeight = 700;
    left.textContent = `${i + 1}. ${name}${brand ? ' — ' + brand : ''}`;
    header.appendChild(left);
    if (price !== null && price !== undefined && price !== '') {
      const priceEl = document.createElement('div');
      if (typeof price === 'number' || /^\d+(\.\d+)?$/.test(String(price))) {
        const pr = Number(price);
        priceEl.textContent = `₹${pr.toLocaleString()}`;
      } else {
        priceEl.textContent = String(price);
      }
      priceEl.style.fontWeight = 700;
      header.appendChild(priceEl);
    }
    card.appendChild(header);

    const specs = document.createElement('div');
    specs.style.marginTop = '6px';
    specs.style.display = 'flex';
    specs.style.gap = '10px';
    specs.style.flexWrap = 'wrap';
    specs.style.color = '#3b4a3b';
    if (cpu) { const el = document.createElement('div'); el.textContent = cpu; el.style.fontSize = '13px'; specs.appendChild(el); }
    if (ram) { const el = document.createElement('div'); el.textContent = ram; el.style.fontSize = '13px'; specs.appendChild(el); }
    if (gpu) { const el = document.createElement('div'); el.textContent = gpu; el.style.fontSize = '13px'; specs.appendChild(el); }
    if (display) { const el = document.createElement('div'); el.textContent = display; el.style.fontSize = '13px'; specs.appendChild(el); }
    if (weight) { const el = document.createElement('div'); el.textContent = weight; el.style.fontSize = '13px'; specs.appendChild(el); }
    card.appendChild(specs);

    if (desc) {
      const d = document.createElement('div');
      d.className = 'rec-desc collapsed';
      d.style.marginTop = '8px';
      setMessageContent(d, String(desc));

      const approxLength = String(desc).length;
      const SHOW_READ_MORE_THRESHOLD = 220;
      if (approxLength > SHOW_READ_MORE_THRESHOLD) {
        const readMore = createReadMoreToggle(d);
        const ctrlWrap = document.createElement('div');
        ctrlWrap.style.marginTop = '8px';
        ctrlWrap.style.display = 'flex';
        ctrlWrap.style.justifyContent = 'flex-start';
        ctrlWrap.appendChild(readMore);
        card.appendChild(d);
        card.appendChild(ctrlWrap);
      } else {
        card.appendChild(d);
      }
    }

    list.appendChild(card);
  });

  container.appendChild(list);
  wrapper.appendChild(container);

  const meta = document.createElement('div');
  meta.className = 'msg-meta';
  meta.textContent = timeNow();
  wrapper.appendChild(meta);

  messagesDiv.appendChild(wrapper);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

async function startConversation(){
  try {
    addTyping(ASSISTANT_NAME);
    const res = await fetch('/start');
    const j = await res.json();
    removeTyping();
    if (j.recommendations) appendRecommendations(j.recommendations);
    else if (j.reply) appendMessage('assistant', j.reply);
  } catch (err) {
    removeTyping();
    appendMessage('assistant', 'Failed to start conversation: ' + err.message);
  }
}

startBtn.addEventListener('click', async () => {
  try {
    addTyping(ASSISTANT_NAME);
    const res = await fetch('/restart');
    const j = await res.json();
    removeTyping();
    messagesDiv.innerHTML = '';
    if (j.recommendations) appendRecommendations(j.recommendations);
    else if (j.reply) appendMessage('assistant', j.reply);
  } catch (err) {
    removeTyping();
    appendMessage('assistant', 'Failed to restart: ' + err.message);
  }
});

sendBtn.addEventListener('click', sendMessage);
inputBox.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendMessage(); });

clearBtn.addEventListener('click', () => { messagesDiv.innerHTML = ''; });

// Prevent sending while input disabled
async function sendMessage() {
  if (inputBox.disabled) return;
  const text = inputBox.value.trim();
  if (!text) return;
  appendMessage('user', text);
  inputBox.value = '';
  inputBox.focus();

  try {
    addTyping(ASSISTANT_NAME);
    const res = await fetch('/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text })
    });
    const j = await res.json();
    removeTyping();

    if (j.error) { appendMessage('assistant', 'Error: ' + j.error); return; }
    if (j.missing) {
      appendMessage('assistant', j.reply || 'Please provide the missing details:');
      j.missing.forEach((m, idx) => appendMessage('assistant', `${idx + 1}. ${m}`));
      return;
    }
    if (j.recommendations) { appendRecommendations(j.recommendations); return; }
    if (j.reply) appendMessage('assistant', j.reply);
    if (j.top_products) appendRecommendations(j.top_products);
  } catch (err) {
    removeTyping();
    appendMessage('assistant', 'Network error: ' + err.message);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => startConversation(), 150);
});