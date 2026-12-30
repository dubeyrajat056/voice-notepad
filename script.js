(() => {
const KEY = 'voice-notepad';
const $ = id => document.getElementById(id);
const fields = ['header', 'title', 'note', 'lang'];
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const history = [];
let rec = null, wanted = false;

const say = text => $('status').textContent = text;
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(fields.map(f => [f, $(f).value])))); }
  catch { say('Auto-save is not available in this browser.'); }
};
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  fields.forEach(f => { if (saved[f] != null) $(f).value = saved[f]; });
} catch {}
fields.forEach(f => $(f).addEventListener('input', save));

// Changes made by voice or Clear are recorded so they can be undone.
function change(values) {
  const before = {}, after = {};
  for (const [id, value] of Object.entries(values)) {
    before[id] = $(id).value;
    $(id).value = after[id] = value;
  }
  history.push({ before, after });
  save();
}
function append(text) {
  const note = $('note').value;
  change({ note: note + (note && !/\s$/.test(note) ? ' ' : '') + text });
  $('note').scrollTop = $('note').scrollHeight;
}

function ui(on) {
  $('start').disabled = on;
  $('stop').disabled = !on;
  $('start').classList.toggle('live', on);
  if (!on) $('interim').textContent = '';
}
function listen() {
  const r = rec = new SR();
  r.lang = $('lang').value;
  r.continuous = r.interimResults = true;
  r.onresult = e => {
    if (r !== rec) return;
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const text = e.results[i][0].transcript.trim();
      if (e.results[i].isFinal) { if (text) append(text); }
      else interim += text + ' ';
    }
    $('interim').textContent = interim;
  };
  r.onerror = e => {
    if (r !== rec || e.error === 'no-speech' || e.error === 'aborted') return;
    wanted = false;
    say({ 'not-allowed': 'Allow microphone access, then press Start Mic.', network: 'Voice typing needs an internet connection.', 'language-not-supported': 'This browser cannot recognise that language.' }[e.error] || 'Voice error: ' + e.error);
  };
  r.onend = () => {
    if (r !== rec) return;
    if (wanted) return setTimeout(() => { if (wanted && r === rec) listen(); }, 250);
    rec = null; ui(false);
  };
  try { r.start(); ui(true); }
  catch { wanted = false; rec = null; ui(false); say('Could not start the mic. Try again.'); }
}
// Drop the session at once, ignoring any late results.
function cancel() {
  wanted = false;
  const r = rec; rec = null;
  r?.abort(); ui(false);
}

$('start').onclick = () => {
  if (!SR) return say('Voice typing is not supported here. Use Chrome, Edge or Safari.');
  wanted = true; say('Listening…'); listen();
};
// stop() (not abort) lets the last spoken phrase arrive.
$('stop').onclick = () => { wanted = false; say('Mic stopped.'); rec?.stop(); ui(false); };
$('lang').addEventListener('change', () => { if (wanted) { cancel(); wanted = true; listen(); } });
$('undo').onclick = () => {
  const last = history.at(-1);
  if (!last) return say('Nothing to undo.');
  if (Object.keys(last.after).some(id => $(id).value !== last.after[id])) return say('Text was edited after that. Use Ctrl+Z instead.');
  history.pop();
  for (const id in last.before) $(id).value = last.before[id];
  save(); say('Undone.');
};
$('clear').onclick = () => {
  if (!confirm('Clear the header, title and note?')) return;
  cancel(); change({ header: '', title: '', note: '' }); say('Cleared. Undo Last brings it back.');
};
$('copy').onclick = async () => {
  const text = ['header', 'title', 'note'].map(f => $(f).value).filter(Boolean).join('\n\n');
  try { await navigator.clipboard.writeText(text); say('Copied.'); }
  catch { $('note').select(); say('Press Ctrl+C to copy the note.'); }
};
addEventListener('beforeprint', () => $('printout').textContent = $('note').value);
$('print').onclick = async () => { cancel(); await document.fonts.ready; window.print(); };
})();
