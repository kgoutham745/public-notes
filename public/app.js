const editor = document.getElementById('editor');
const status = document.getElementById('status');
const codeSpan = document.getElementById('noteCode');
const copyBtn = document.getElementById('copyBtn');

let saveTimer = null;
let noteCode = location.pathname.slice(1);

/* ==========================
   Init
========================== */

async function init() {
  if (!noteCode) {
    const res = await fetch('/api/new');
    const data = await res.json();
    noteCode = data.code;
    history.replaceState(null, '', `/${noteCode}`);
  }

  codeSpan.textContent = noteCode;
  loadNote();
}

async function loadNote() {
  const res = await fetch(`/api/note/${noteCode}`);
  const data = await res.json();
  editor.value = data.content || '';
}

/* ==========================
   Autosave
========================== */

editor.addEventListener('input', () => {
  status.textContent = 'saving…';

  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNote, 600);
});

async function saveNote() {
  await fetch(`/api/note/${noteCode}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: editor.value })
  });

  status.textContent = 'saved';
}

/* ==========================
   Copy link
========================== */

copyBtn.addEventListener('click', async () => {
  await navigator.clipboard.writeText(location.href);
  status.textContent = 'link copied';
});

/* ==========================
   Start
========================== */

init();
