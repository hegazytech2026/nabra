/* ===== نبرة — app.js =====
   برنامج تحويل النص لصوت عربي. محرّكان: صوت التليفون (Web Speech API) و Gemini TTS.
   كل البيانات على الجهاز: الإعدادات في localStorage والتسجيلات في IndexedDB. */

'use strict';

const VERSION = 'v1.9';
const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const MAX_CHARS = 20000;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

/* ---------------- التخزين ---------------- */
const LS = {
  get(k, d) {
    try { const v = localStorage.getItem('nabra:' + k); return v === null ? d : JSON.parse(v); }
    catch (e) { return d; }
  },
  set(k, v) {
    try { localStorage.setItem('nabra:' + k, JSON.stringify(v)); } catch (e) {}
  },
  del(k) { try { localStorage.removeItem('nabra:' + k); } catch (e) {} }
};

const settings = Object.assign({
  engine: 'phone',
  defEngine: 'phone',
  apiKey: '',
  model: 'gemini-3.8-flash-tts',
  voiceURI: '',
  gVoice: 'Kore',
  gStyle: '',
  gRate: 2,
  rate: 1,
  pitch: 1
}, LS.get('settings', {}));

function saveSettings() { LS.set('settings', settings); }

// تنظيف المفتاح: أي صيغة (AIza… أو AQ…) — مفيش تحقق من الشكل ولا الطول، جوجل هي اللي تحكم
function cleanKey(raw) {
  return String(raw == null ? '' : raw)
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    .replace(/[\s\r\n\t]+/g, '')
    .replace(/^["'`]+|["'`]+$/g, '');
}

/* ---------------- أصوات Gemini ---------------- */
const GEMINI_VOICES = [
  { id: 'Kore', ar: 'كور', g: 'f', tone: 'رزين وحازم', use: 'أخبار وشرح رسمي' },
  { id: 'Puck', ar: 'باك', g: 'm', tone: 'مرح وحيوي', use: 'إعلانات ومحتوى خفيف' },
  { id: 'Charon', ar: 'كارون', g: 'm', tone: 'معلوماتي', use: 'شرح وتعليم' },
  { id: 'Zephyr', ar: 'زيفير', g: 'f', tone: 'مشرق', use: 'مقدّمات ومحتوى إيجابي' },
  { id: 'Fenrir', ar: 'فنرير', g: 'm', tone: 'متحمّس', use: 'تعليق رياضي وحماس' },
  { id: 'Leda', ar: 'ليدا', g: 'f', tone: 'صغير السن', use: 'شخصيات أطفال' },
  { id: 'Orus', ar: 'أوروس', g: 'm', tone: 'حازم', use: 'إعلانات رسمية' },
  { id: 'Aoede', ar: 'إيدي', g: 'f', tone: 'خفيف', use: 'قصص وبودكاست' },
  { id: 'Callirrhoe', ar: 'كاليرهو', g: 'f', tone: 'هادي', use: 'قراءة مطمّنة' },
  { id: 'Autonoe', ar: 'أوتونوي', g: 'f', tone: 'مشرق', use: 'محتوى شبابي' },
  { id: 'Enceladus', ar: 'إنسيلادوس', g: 'm', tone: 'نفسي (breathy)', use: 'دراما وحكايات' },
  { id: 'Iapetus', ar: 'إيابيتوس', g: 'm', tone: 'صافي', use: 'شرح واضح' },
  { id: 'Umbriel', ar: 'أومبريل', g: 'm', tone: 'هادي', use: 'كتب صوتية' },
  { id: 'Algieba', ar: 'ألجيبا', g: 'm', tone: 'ناعم', use: 'حكاوي هادية' },
  { id: 'Despina', ar: 'ديسبينا', g: 'f', tone: 'ناعم', use: 'قصص أطفال' },
  { id: 'Erinome', ar: 'إرينومي', g: 'f', tone: 'صافي', use: 'تعليم' },
  { id: 'Algenib', ar: 'ألجنيب', g: 'm', tone: 'خشن', use: 'راوي قصص' },
  { id: 'Rasalgethi', ar: 'راسالجيثي', g: 'm', tone: 'معلوماتي', use: 'تقارير' },
  { id: 'Laomedeia', ar: 'لاوميديا', g: 'f', tone: 'حيوي', use: 'محتوى ترفيهي' },
  { id: 'Achernar', ar: 'أخرنار', g: 'f', tone: 'ناعم', use: 'دعاء وقراءة هادية' },
  { id: 'Alnilam', ar: 'ألنيلام', g: 'm', tone: 'رزين عميق', use: 'راوي وقور' },
  { id: 'Schedar', ar: 'شيدار', g: 'm', tone: 'متوازن', use: 'استخدام عام' },
  { id: 'Gacrux', ar: 'جاكروكس', g: 'f', tone: 'ناضج', use: 'تلاوة وقراءة وقورة' },
  { id: 'Pulcherrima', ar: 'بولكيريما', g: 'f', tone: 'جسور', use: 'إعلانات' },
  { id: 'Achird', ar: 'أتشيرد', g: 'm', tone: 'ودود', use: 'شرح ودروس' },
  { id: 'Zubenelgenubi', ar: 'زوبينلجينوبي', g: 'm', tone: 'عفوي', use: 'حوارات casual' },
  { id: 'Vindemiatrix', ar: 'فينديمياتريكس', g: 'f', tone: 'رقيق', use: 'محتوى عاطفي' },
  { id: 'Sadachbia', ar: 'ساداكبيا', g: 'f', tone: 'حيوي', use: 'محتوى شبابي' },
  { id: 'Sadaltager', ar: 'سادالتاجر', g: 'm', tone: 'واسع المعرفة', use: 'محاضرات' },
  { id: 'Sulafat', ar: 'سولافات', g: 'f', tone: 'دافئ', use: 'إذاعة وحكاوي' }
];

function voiceById(id) { return GEMINI_VOICES.find(v => v.id === id) || GEMINI_VOICES[0]; }
function voiceLabel(v) { return `${v.ar} — ${v.tone}`; }


/* ---------------- تبويب الأصوات ---------------- */
let voiceFilter = 'all';
const sampleCache = new Map();

function renderVoices() {
  const grid = $('#voiceGrid');
  if (!grid) return;
  const list = GEMINI_VOICES.filter(v => voiceFilter === 'all' || v.g === voiceFilter);
  grid.innerHTML = list.map(v => `
    <div class="voice-card ${v.id === settings.gVoice ? 'on' : ''}" data-id="${v.id}">
      <div class="voice-top">
        <span class="voice-name">${v.ar}</span>
        <span class="badge ${v.g === 'f' ? 'f' : 'm'}">${v.g === 'f' ? 'أنثى' : 'ذكر'}</span>
      </div>
      <div class="voice-tone">${v.tone}</div>
      <div class="voice-use">${v.use}</div>
      <div class="voice-actions">
        <button class="btn small" data-act="sample" data-id="${v.id}">▶ اسمع عينة</button>
        <button class="btn small ghost" data-act="pick" data-id="${v.id}">${v.id === settings.gVoice ? 'مختار ✓' : 'اختاره'}</button>
      </div>
    </div>`).join('');

  grid.querySelectorAll('[data-act]').forEach(btn => {
    const v = voiceById(btn.dataset.id);
    if (btn.dataset.act === 'sample') {
      btn.addEventListener('click', () => playSample(v, btn));
    } else {
      btn.addEventListener('click', () => pickVoice(v));
    }
  });
}

function pickVoice(v) {
  settings.gVoice = v.id;
  if (settings.apiKey && settings.engine !== 'gemini') {
    settings.engine = 'gemini';
    applyEngineUI();
  }
  saveSettings();
  if ($('#gVoice')) $('#gVoice').value = v.id;
  renderVoices();
  renderCharStrip();
  if (!settings.apiKey) {
    toast('اخترت «' + v.ar + '» — أصوات Gemini محتاجة مفتاح من الإعدادات');
  } else {
    toast('الصوت المختار: ' + v.ar);
  }
}

async function playSample(v, btn) {
  if (!settings.apiKey) {
    toast('أصوات Gemini محتاجة مفتاح — بنوديك على الإعدادات');
    switchView('settings');
    setTimeout(() => { const k = $('#apiKey'); if (k) k.focus(); }, 250);
    return;
  }
  player.stop(); readyStop();
  const old = btn.textContent;
  btn.disabled = true; btn.textContent = 'بيجهّز...';
  try {
    let blob = sampleCache.get(v.id);
    if (!blob) {
      blob = await geminiSpeak(`أهلاً، أنا صوت ${v.ar} من برنامج نبرة.`, { voice: v.id, style: '' });
      sampleCache.set(v.id, blob);
    }
    player.current = blob;
    player.play(blob);
    $('#btnDownload').disabled = false;
    btn.textContent = '▶ عينة تانية';
    btn.disabled = false;
  } catch (err) {
    toast(err.message || 'مقدرتش أجيب العينة');
    btn.textContent = old;
    btn.disabled = false;
  }
}


async function makeSampleFile() {
  const st = $('#sampleAllStatus'), bar = $('#sampleAllBar'), btn = $('#btnSampleAll');
  if (!settings.apiKey) {
    toast('ملف العيّنات محتاج مفتاح Gemini — بنوديك على الإعدادات');
    switchView('settings');
    setTimeout(() => { const k = $('#apiKey'); if (k) k.focus(); }, 250);
    return;
  }
  if (btn.disabled) return;
  btn.disabled = true;
  player.stop(); readyStop();
  const blobs = [];
  try {
    for (let i = 0; i < GEMINI_VOICES.length; i++) {
      const v = GEMINI_VOICES[i];
      st.className = 'status';
      st.textContent = `بيولّد ${i + 1} من ${GEMINI_VOICES.length}: ${v.ar} (${v.tone})`;
      if (bar) bar.style.width = ((i / GEMINI_VOICES.length) * 100).toFixed(0) + '%';
      let blob = sampleCache.get(v.id);
      if (!blob) {
        if (i > 0) {
          // الطبقة المجانية: ٣ طلبات في الدقيقة — بنستنى ٢١ ثانية بين كل نبرة
          for (let w = 21; w > 0; w--) {
            st.textContent = `النبرة ${i + 1} من ${GEMINI_VOICES.length} (${v.ar}) — مستني ${w} ثانية عشان حد الاستخدام المجاني`;
            await new Promise(r => setTimeout(r, 1000));
          }
        }
        st.textContent = `بيولّد ${i + 1} من ${GEMINI_VOICES.length}: ${v.ar}`;
        blob = await geminiSpeak(`النبرة رقم ${i + 1}: ${v.ar}. أهلاً بيك في برنامج نبرة.`, { voice: v.id, style: '' });
        sampleCache.set(v.id, blob);
      }
      blobs.push(blob);
    }
    st.textContent = 'بيجمع الملف...';
    const merged = await mergeWavs(blobs, 450);
    const dur = await wavDuration(merged);
    await libPut({
      id: 'r' + Date.now(), name: 'عيّنات النبرات الـ٣٠', created: Date.now(), dur,
      size: merged.size, engine: 'gemini', voice: 'كل الأصوات', text: 'ملف عيّنات لكل النبرات', blob: merged
    });
    player.current = merged;
    player.play(merged);
    $('#btnDownload').disabled = false;
    downloadBlob(merged, 'نبرة-عيّنات-الأصوات.wav');
    st.className = 'status ok';
    st.textContent = `تم — ${GEMINI_VOICES.length} نبرة في ملف واحد (${fmtDur(dur)}). اتحفظ في مكتبتك واتنزّل.`;
    if (bar) bar.style.width = '100%';
    renderLibrary();
  } catch (err) {
    st.className = 'status err';
    st.textContent = err.message || 'حصل خطأ في التوليد';
  } finally {
    btn.disabled = false;
  }
}

/* ---------------- الشخصيات ---------------- */
const DEFAULT_CHARS = [
  { id: 'news', em: '📺', name: 'مذيع أخبار', desc: 'رسمي وواضح', gVoice: 'Charon', style: 'رسمي وواضح، إيقاع نشرة أخبار، نطق سليم', rate: 0.95, pitch: 0.95 },
  { id: 'story', em: '📖', name: 'راوي قصص', desc: 'هادي ومشوّق', gVoice: 'Algenib', style: 'حكائي هادي ومشوّق، وقفات درامية', rate: 0.9, pitch: 0.95 },
  { id: 'kid', em: '🧒', name: 'طفل', desc: 'بريء ومرح', gVoice: 'Leda', style: 'صوت طفل صغير بريء ومرح', rate: 1.05, pitch: 1.5 },
  { id: 'sport', em: '📣', name: 'معلّق رياضي', desc: 'متحمّس', gVoice: 'Fenrir', style: 'معلّق رياضي متحمّس، إيقاع متسارع', rate: 1.15, pitch: 1.1 },
  { id: 'sheikh', em: '🕌', name: 'قارئ / شيخ', desc: 'وقور وخاشع', gVoice: 'Gacrux', style: 'تلاوة وقورة خاشعة، إيقاع بطيء متأني', rate: 0.85, pitch: 0.9 },
  { id: 'teacher', em: '👨‍🏫', name: 'معلّم', desc: 'شرح واضح', gVoice: 'Achird', style: 'شرح ودود واضح، بطيء شوية عشان يفهم', rate: 0.95, pitch: 1 },
  { id: 'girl', em: '👧', name: 'بنت', desc: 'شابة وحيوية', gVoice: 'Aoede', style: 'صوت بنت شابة لطيفة وحيوية', rate: 1.05, pitch: 1.3 },
  { id: 'old', em: '👴', name: 'راجل كبير', desc: 'عميق وبطيء', gVoice: 'Alnilam', style: 'صوت راجل كبير عميق وبطيء', rate: 0.85, pitch: 0.8 },
  { id: 'radio', em: '🎧', name: 'مذيع إذاعي', desc: 'دافئ وقريب', gVoice: 'Sulafat', style: 'دافئ قريب زي مذيع إذاعة', rate: 0.95, pitch: 1 },
  { id: 'ad', em: '🤲', name: 'معلّق دعائي', desc: 'مؤثر وحماسي', gVoice: 'Puck', style: 'حماسي مؤثر، إعلان دعائي', rate: 1.05, pitch: 1.05 }
];

function chars() {
  const over = LS.get('chars', {});
  return DEFAULT_CHARS.map(c => Object.assign({}, c, over[c.id] || {}));
}
function charById(id) { return chars().find(c => c.id === id) || chars()[0]; }
function saveChar(id, patch) {
  const over = LS.get('chars', {});
  over[id] = Object.assign({}, over[id] || {}, patch);
  LS.set('chars', over);
}

/* ---------------- أدوات صوت ---------------- */
function b64ToBytes(b64) {
  const bin = atob(b64);
  const len = bin.length;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function parseWav(buffer) {
  const dv = new DataView(buffer);
  if (buffer.byteLength < 44) return null;
  const tag = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (tag !== 'RIFF') return null;
  let off = 12, fmt = null, dataOff = 0, dataLen = 0;
  while (off + 8 <= buffer.byteLength) {
    const id = String.fromCharCode(dv.getUint8(off), dv.getUint8(off + 1), dv.getUint8(off + 2), dv.getUint8(off + 3));
    const size = dv.getUint32(off + 4, true);
    const body = off + 8;
    if (id === 'fmt ') {
      fmt = {
        channels: dv.getUint16(body + 2, true),
        sampleRate: dv.getUint32(body + 4, true),
        bits: dv.getUint16(body + 14, true)
      };
    } else if (id === 'data') {
      dataOff = body;
      dataLen = Math.min(size, buffer.byteLength - body);
    }
    off = body + size + (size % 2);
  }
  if (!fmt || !dataLen) return null;
  return { fmt, pcm: new Uint8Array(buffer, dataOff, dataLen) };
}

function makeWav(pcm, sampleRate = 24000, channels = 1) {
  const bytes = pcm instanceof Uint8Array ? pcm : new Uint8Array(pcm);
  const buf = new ArrayBuffer(44 + bytes.length);
  const dv = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF');
  dv.setUint32(4, 36 + bytes.length, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, channels, true);
  dv.setUint32(24, sampleRate, true);
  dv.setUint32(28, sampleRate * channels * 2, true);
  dv.setUint16(32, channels * 2, true);
  dv.setUint16(34, 16, true);
  str(36, 'data');
  dv.setUint32(40, bytes.length, true);
  new Uint8Array(buf, 44).set(bytes);
  return new Blob([buf], { type: 'audio/wav' });
}

/* يجمع ملفات WAV في ملف واحد بفاصل صمت */
async function mergeWavs(blobs, gapMs = 300) {
  const parts = [];
  let sampleRate = 24000, channels = 1;
  for (const b of blobs) {
    const ab = await b.arrayBuffer();
    const w = parseWav(ab);
    if (!w) continue;
    sampleRate = w.fmt.sampleRate || sampleRate;
    channels = w.fmt.channels || channels;
    parts.push(w.pcm);
  }
  if (!parts.length) throw new Error('مفيش صوت في الرد');
  const gapBytes = Math.floor(sampleRate * channels * 2 * (gapMs / 1000));
  let total = 0;
  parts.forEach(p => { total += p.length; });
  total += gapBytes * (parts.length - 1);
  const out = new Uint8Array(total);
  let pos = 0;
  parts.forEach((p, i) => {
    out.set(p, pos);
    pos += p.length;
    if (i < parts.length - 1) pos += gapBytes;
  });
  return makeWav(out, sampleRate, channels);
}

function wavDuration(blob) {
  return blob.arrayBuffer().then(ab => {
    const w = parseWav(ab);
    if (!w) return 0;
    return w.pcm.length / (w.fmt.sampleRate * w.fmt.channels * 2);
  });
}

function fmtDur(sec) {
  if (!isFinite(sec) || sec <= 0) return '—';
  const m = Math.floor(sec / 60), s = Math.round(sec % 60);
  return m ? `${m}:${String(s).padStart(2, '0')}` : `${s} ث`;
}

/* ---------------- تقسيم النص ---------------- */
function chunkText(text, max = 900) {
  const clean = String(text || '').replace(/\r/g, '').trim();
  if (clean.length <= max) return clean ? [clean] : [];
  const out = [];
  const paras = clean.split(/\n+/);
  let cur = '';
  const pushCur = () => { if (cur.trim()) { out.push(cur.trim()); cur = ''; } };
  for (const para of paras) {
    if (para.length > max) {
      pushCur();
      const sentences = para.match(/[^.!?؟\n]+[.!?؟]*\s*/g) || [para];
      for (const s of sentences) {
        if (s.length > max) {
          pushCur();
          for (let i = 0; i < s.length; i += max) out.push(s.slice(i, i + max).trim());
        } else if ((cur + s).length > max) {
          pushCur(); cur = s;
        } else cur += s;
      }
    } else if ((cur + '\n' + para).length > max) {
      pushCur(); cur = para;
    } else {
      cur += (cur ? '\n' : '') + para;
    }
  }
  pushCur();
  return out.filter(Boolean);
}

/* ---------------- مكتبة الصوت (IndexedDB) ---------------- */
const DB_NAME = 'nabra-db';
let dbPromise = null;
function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('recs')) {
          const st = d.createObjectStore('recs', { keyPath: 'id' });
          st.createIndex('created', 'created');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}
async function libPut(rec) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction('recs', 'readwrite');
    tx.objectStore('recs').put(rec);
    tx.oncomplete = () => res(rec);
    tx.onerror = () => rej(tx.error);
  });
}
async function libAll() {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction('recs', 'readonly');
    const rq = tx.objectStore('recs').getAll();
    rq.onsuccess = () => res((rq.result || []).sort((a, b) => b.created - a.created));
    rq.onerror = () => rej(rq.error);
  });
}
async function libDel(id) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction('recs', 'readwrite');
    tx.objectStore('recs').delete(id);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}
function safeName(s) {
  return (String(s || 'نبرة').trim().slice(0, 42).replace(/[\\/:*?"<>|\n\r]+/g, ' ') || 'نبرة');
}

/* ---------------- التوست ---------------- */
let toastTimer = null;
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

/* ---------------- أصوات التليفون ---------------- */
let phoneVoices = [];
function loadVoices() {
  if (!('speechSynthesis' in window)) return;
  const v = speechSynthesis.getVoices();
  if (!v || !v.length) return;
  phoneVoices = v.slice().sort((a, b) => {
    const aa = /^ar/i.test(a.lang) ? 0 : 1, bb = /^ar/i.test(b.lang) ? 0 : 1;
    if (aa !== bb) return aa - bb;
    return (a.lang + a.name).localeCompare(b.lang + b.name);
  });
  renderVoiceSelect();
}

function renderVoiceSelect() {
  const sel = $('#voiceSelect');
  if (!phoneVoices.length) {
    sel.innerHTML = '<option value="">مفيش أصوات متاحة على الجهاز</option>';
    return;
  }
  const groups = new Map();
  phoneVoices.forEach(v => {
    const key = v.lang || 'other';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(v);
  });
  const keys = Array.from(groups.keys()).sort((a, b) => {
    const aa = /^ar/i.test(a) ? 0 : 1, bb = /^ar/i.test(b) ? 0 : 1;
    if (aa !== bb) return aa - bb;
    return a.localeCompare(b);
  });
  let html = '';
  const arCount = keys.filter(k => /^ar/i.test(k)).length;
  keys.forEach(k => {
    const label = /^ar/i.test(k) ? `عربي (${k})` : k;
    html += `<optgroup label="${label}">`;
    groups.get(k).forEach(v => {
      const sel2 = v.voiceURI === settings.voiceURI ? ' selected' : '';
      html += `<option value="${v.voiceURI}"${sel2}>${v.name}${v.localService ? '' : ' ☁'}</option>`;
    });
    html += '</optgroup>';
  });
  sel.innerHTML = html;
  if (!settings.voiceURI || !phoneVoices.some(v => v.voiceURI === settings.voiceURI)) {
    const ar = phoneVoices.find(v => /^ar/i.test(v.lang)) || phoneVoices[0];
    if (ar) { settings.voiceURI = ar.voiceURI; saveSettings(); sel.value = ar.voiceURI; }
  }
  renderDiag();
  const note = $('#voiceNote');
  if (note) {
    if (!arCount) {
      note.hidden = false;
      note.textContent = 'مفيش صوت عربي على الجهاز. نزّل «Google تحويل النص إلى كلام» من إعدادات التليفون ← اللغة والإدخال ← إخراج تحويل النص لكلام. على اللاب: إعدادات ويندوز ← الوقت واللغة ← الكلام ← إضافة أصوات عربية.';
    } else {
      note.hidden = true;
    }
  }
}

if ('speechSynthesis' in window) {
  loadVoices();
  speechSynthesis.onvoiceschanged = loadVoices;
  // بعض المتصفحات (وأندرويد خصوصًا) بتملّي القايمة متأخر: polling لحد ٣ ثواني
  let polls = 0;
  const poll = setInterval(() => {
    loadVoices();
    polls++;
    if (phoneVoices.length || polls >= 12) clearInterval(poll);
  }, 250);
  // وأول ما المستخدم يدوس في أي حتة، نعيد الفحص (بعض المتصفحات بتحتاج لمسة)
  const recheck = () => { loadVoices(); };
  document.addEventListener('pointerdown', recheck, { once: true, passive: true });
  document.addEventListener('touchstart', recheck, { once: true, passive: true });
}


/* ---------------- التشخيص ---------------- */
function selectedVoice() {
  return phoneVoices.find(v => v.voiceURI === settings.voiceURI) ||
    phoneVoices.find(v => /^ar/i.test(v.lang)) || phoneVoices[0] || null;
}

function engineName(v) {
  if (!v) return 'مفيش';
  const n = (v.name || '').toLowerCase();
  if (n.includes('google')) return 'Google TTS';
  if (n.includes('microsoft')) return 'أصوات ويندوز';
  if (n.includes('samsung')) return 'Samsung TTS';
  return 'صوت النظام';
}

function renderDiag() {
  if (!$('#diagVoices')) return;
  const ar = phoneVoices.filter(v => /^ar/i.test(v.lang));
  const v = selectedVoice();
  $('#diagVoices').textContent = phoneVoices.length ? phoneVoices.length + ' صوت' : 'صفر';
  $('#diagArabic').textContent = ar.length ? ar.length + ' صوت' : 'صفر';
  $('#diagEngine').textContent = engineName(v);
  $('#diagSelected').textContent = v ? v.name + ' — ' + v.lang : '—';
  const now = $('#diagEngineNow');
  if (now) now.textContent = currentEngine() === 'phone' ? 'صوت التليفون' : (currentEngine() === 'ready' ? 'صوت جاهز (جوجل)' : 'Gemini');
  const rd = $('#diagReady');
  if (rd) rd.textContent = 'متاح دايمًا';
  const dot = $('#diagDot');
  dot.className = 'dot ' + (ar.length ? 'ok' : (phoneVoices.length ? 'warn' : 'bad'));
  const help = $('#diagHelp');
  const gem = $('#btnDiagGemini');
  const needHelp = !ar.length;
  if (help) help.hidden = !needHelp;
  if (gem) gem.hidden = !(needHelp && !settings.apiKey);
  if ($('#btnFallbackHelp')) $('#btnFallbackHelp').hidden = !needHelp;
}

function showVoiceFallback(err) {
  const codes = ['no_start', 'not-allowed', 'synthesis-failed', 'synthesis-unavailable', 'no_voice', 'audio-busy', 'network', 'voice-unavailable', 'language-unavailable'];
  const show = !err || !err.code || codes.indexOf(err.code) > -1;
  const fb = $('#btnFallback');
  if (fb) fb.hidden = !show;
  const help = $('#btnFallbackHelp');
  if (help) help.hidden = !(!phoneVoices.filter(v => /^ar/i.test(v.lang)).length);
}

function hideVoiceFallback() {
  const fb = $('#btnFallback');
  if (fb) fb.hidden = true;
  const help = $('#btnFallbackHelp');
  if (help) help.hidden = true;
}

function voiceErrorText(code) {
  switch (code) {
    case 'no_start': return 'المتصفح قبل الأمر بس الصوت مطلعش — غالبًا مفيش صوت عربي مركّب على الجهاز.';
    case 'not-allowed': return 'المتصفح منع التشغيل. دوس «تشغيل» تاني بنفسك (التشغيل لازم يبدأ بضغطة منك).';
    case 'synthesis-failed':
    case 'synthesis-unavailable': return 'محرّك الصوت في الجهاز رافض يشتغل — يمكن محتاج تثبيت بيانات الصوت.';
    case 'audio-busy': return 'مخرج الصوت مشغول. اقفل أي تطبيق بيشغّل صوت وجرّب تاني.';
    case 'network': return 'محرّك الصوت محتاج إنترنت (صوت أونلاين) والاتصال مش متاح.';
    case 'voice-unavailable':
    case 'language-unavailable': return 'الصوت المختار مش متاح على الجهاز دلوقتي.';
    default: return 'الصوت مش بيشتغل' + (code ? ' (' + code + ')' : '') + '.';
  }
}

async function diagTest() {
  const st = $('#diagStatus');
  renderDiag();
  st.className = 'status';
  st.textContent = 'بيجرّب...';
  const t0 = Date.now();
  try {
    if (currentEngine() === 'ready') {
      await readySpeak('أهلاً، الصوت شغال. واحد، اتنين، تلاتة.');
    } else if (currentEngine() === 'gemini') {
      if (!settings.apiKey) throw new Error('محرّك Gemini مختار ومفيش مفتاح. حوّل على «صوت جاهز» أو حط المفتاح.');
      const blob = await geminiSpeak('أهلاً، الصوت شغال. واحد، اتنين، تلاتة.', { voice: settings.gVoice, style: '' });
      player.current = blob;
      player.play(blob);
      $('#btnDownload').disabled = false;
    } else {
      await phoneSpeak('أهلاً، الصوت شغال. واحد، اتنين، تلاتة.');
    }
    st.textContent = 'الصوت اشتغل (' + ((Date.now() - t0) / 1000).toFixed(1) + ' ثانية).';
    st.className = 'status ok';
    hideVoiceFallback();
  } catch (err) {
    st.textContent = err.message || 'الصوت مش بيشتغل';
    st.className = 'status err';
    showVoiceFallback(err);
  }
}

/* ---------------- محرّك صوت التليفون ---------------- */
const phone = {
  queue: [],
  idx: 0,
  speaking: false,
  paused: false,
  onDone: null,
  onProgress: null
};

function phoneSpeak(text, opts = {}) {
  return new Promise((resolve, reject) => {
    if (!('speechSynthesis' in window)) {
      const e = new Error('المتصفح ده مش بيدعم النطق'); e.code = 'unsupported'; return reject(e);
    }
    const parts = chunkText(text, 190);
    if (!parts.length) { const e = new Error('اكتب نص الأول'); e.code = 'empty'; return reject(e); }
    const voice = phoneVoices.find(v => v.voiceURI === (opts.voiceURI || settings.voiceURI)) ||
      phoneVoices.find(v => /^ar/i.test(v.lang)) || phoneVoices[0];
    if (!voice) { const e = new Error('مفيش صوت متاح على الجهاز'); e.code = 'no_voice'; return reject(e); }

    let done = false, started = false, watch = null;
    const ok = () => {
      if (done) return;
      done = true; clearTimeout(watch);
      phone.speaking = false; phone.onDone = null;
      resolve();
    };
    const fail = (code) => {
      if (done) return;
      done = true; clearTimeout(watch);
      phone.speaking = false; phone.onDone = null;
      try { speechSynthesis.cancel(); } catch (e) {}
      const err = new Error(voiceErrorText(code)); err.code = code || 'unknown';
      reject(err);
    };

    phone.queue = parts; phone.idx = 0; phone.speaking = true; phone.paused = false;
    phone.onDone = ok;

    // لو مفيش onstart خلال ٢.٢ ثانية: الصوت مش شغال
    watch = setTimeout(() => { if (!started && !done) fail('no_start'); }, 2200);

    try { speechSynthesis.cancel(); } catch (e) {}
    try { if (speechSynthesis.paused) speechSynthesis.resume(); } catch (e) {}

    const next = () => {
      if (done) return;
      if (phone.idx >= phone.queue.length) return ok();
      const part = phone.queue[phone.idx];
      const u = new SpeechSynthesisUtterance(part);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = opts.rate || settings.rate;
      u.pitch = opts.pitch || settings.pitch;
      u.volume = 1;
      u.onstart = () => {
        started = true;
        clearTimeout(watch);
        if (phone.onProgress) phone.onProgress(phone.idx, phone.queue.length);
      };
      u.onend = () => {
        phone.idx++;
        if (phone.onProgress) phone.onProgress(phone.idx, phone.queue.length);
        setTimeout(next, 60);
      };
      u.onerror = (ev) => {
        const code = (ev && ev.error) || 'synthesis-failed';
        if (code === 'interrupted' || code === 'canceled') return;
        fail(code);
      };
      try { speechSynthesis.speak(u); } catch (err) { fail('synthesis-failed'); }
    };
    setTimeout(next, 60);
  });
}

function phoneStop() {
  phone.speaking = false;
  phone.paused = false;
  try { speechSynthesis.cancel(); } catch (e) {}
  const cb = phone.onDone; phone.onDone = null;
  if (cb) cb();
}


/* ---------------- محرّك «صوت جاهز» (جوجل مباشر) ---------------- */
// ملاحظة مهمة: translate.google.com بيرد على طلبات cross-site لما يكون فيه Range
// (وده اللي عنصر <audio> بيبعته)، لكن translate.googleapis.com بيرفض cross-site.
const READY_HOSTS = [
  'https://translate.google.com/translate_tts',
  'https://translate.googleapis.com/translate_tts'
];
let readyHostIdx = 0;

function readyUrl(text, hostIdx) {
  return READY_HOSTS[hostIdx || 0] + '?ie=UTF-8&client=tw-ob&tl=ar&q=' + encodeURIComponent(text);
}

const ready = { audio: null, idx: 0, queue: [], stopped: false, done: null };

function readyStop() {
  ready.stopped = true;
  if (ready.audio) { try { ready.audio.pause(); } catch (e) {} }
  const d = ready.done; ready.done = null;
  if (d) d();
}

function readySpeak(text, onProgress) {
  return new Promise((resolve, reject) => {
    const parts = chunkText(text, 180);
    if (!parts.length) { const e = new Error('اكتب نص الأول'); e.code = 'empty'; return reject(e); }
    ready.queue = parts; ready.idx = 0; ready.stopped = false;

    let done = false;
    const finish = (err) => {
      if (done) return;
      done = true; ready.done = null;
      if (ready.audio) { try { ready.audio.pause(); } catch (e) {} }
      if (err) reject(err); else resolve();
    };
    ready.done = () => finish();

    const playIdx = (i, triedOther) => {
      if (ready.stopped) return finish();
      if (i >= ready.queue.length) return finish();
      ready.idx = i;
      if (onProgress) onProgress(i, ready.queue.length);

      const a = new Audio();
      a.preload = 'auto';
      ready.audio = a;
      let settled = false;
      const watch = setTimeout(() => {
        if (!settled && a.readyState < 2) {
          settled = true;
          try { a.src = ''; } catch (e) {}
          retry(i, triedOther, 'timeout');
        }
      }, 6000);

      const retry = (idx, tried, code) => {
        clearTimeout(watch);
        if (ready.stopped) return finish();
        if (!tried) { readyHostIdx = 1 - readyHostIdx; return playIdx(idx, true); }
        const e = new Error('صوت جوجل المباشر مش راضي يشتغل على الشبكة دي' + (code ? ' (' + code + ')' : '') + '. جرّب «صوت التليفون» أو Gemini.');
        e.code = 'ready_failed';
        finish(e);
      };

      a.addEventListener('error', () => {
        if (settled) return;
        settled = true;
        retry(i, triedOther, a.error && a.error.code);
      });
      a.addEventListener('loadeddata', () => { clearTimeout(watch); });
      a.addEventListener('ended', () => { if (!ready.stopped) setTimeout(() => playIdx(i + 1, false), 250); });

      a.src = readyUrl(ready.queue[i], readyHostIdx);
      const pr = a.play();
      if (pr && pr.catch) pr.catch(() => {
        if (settled) return;
        settled = true;
        clearTimeout(watch);
        const e = new Error('المتصفح منع التشغيل. دوس «تشغيل» تاني بنفسك.');
        e.code = 'not-allowed';
        finish(e);
      });
    };
    playIdx(0, false);
  });
}

/* ---------------- محرّك Gemini ---------------- */
async function geminiOne(text, opts) {
  const { voice, style, model, key, attempt } = opts || {};
  const annotations = [{ type: 'speech_metadata', style: style || '' }];
  const body = {
    model: model || settings.model,
    input: [{
      type: 'user_input',
      content: [{ type: 'text', text: text, annotations }]
    }],
    response_format: { type: 'audio', mime_type: 'audio/wav' },
    generation_config: { speech_config: [{ voice: voice || 'Kore' }] }
  };
  const res = await fetch(GEMINI_ENDPOINT + '?key=' + encodeURIComponent(key), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    let detail = '';
    try { console.error('[nabra] Gemini', res.status); } catch (e) {}
    if (res.status === 429 && (attempt || 0) < 2) {
      let wait = 25;
      try {
        const raw0 = await res.clone().text();
        const m = raw0.match(/retry in (\d+)s/i);
        if (m) wait = Math.min(70, parseInt(m[1], 10) + 2);
      } catch (e) {}
      await new Promise(r => setTimeout(r, wait * 1000));
      return geminiOne(text, Object.assign({}, opts, { attempt: (attempt || 0) + 1 }));
    }
    try {
      const raw = await res.text();
      try {
        let j = JSON.parse(raw);
        if (Array.isArray(j)) j = j[0];
        detail = (j && j.error && (j.error.message || j.error.status)) || raw.slice(0, 200);
      } catch (e2) {
        detail = raw.slice(0, 200);
      }
    } catch (e) {}
    throw new Error(geminiErrorText(res.status, detail));
  }
  const json = await res.json();
  const found = extractAudio(json);
  if (!found) throw new Error('Gemini رجّع رد من غير صوت. جرّب نص أقصر أو موديل تاني.');
  let bytes = b64ToBytes(found.data);
  if (found.mime && /l16|pcm/i.test(found.mime) || !(bytes[0] === 0x52 && bytes[1] === 0x49)) {
    bytes = new Uint8Array(await makeWav(bytes, 24000, 1).arrayBuffer());
  }
  return new Blob([bytes], { type: 'audio/wav' });
}

function extractAudio(json) {
  const steps = json.steps || json.outputs || [];
  let last = null;
  for (const st of steps) {
    const content = st.content || st.outputs || [];
    if (!Array.isArray(content)) continue;
    for (const c of content) {
      if (c && c.type === 'audio' && c.data) last = { data: c.data, mime: c.mime_type || 'audio/wav' };
    }
  }
  if (!last && json.output_audio && json.output_audio.data) {
    last = { data: json.output_audio.data, mime: json.output_audio.mime_type || 'audio/wav' };
  }
  return last;
}

function geminiErrorText(status, detail) {
  const raw = String(detail || '').trim();
  const d = raw.toLowerCase();
  let msg;
  if (status === 400 && d.includes('api key')) msg = 'المفتاح مش صحيح أو منتهي.';
  else if (status === 401 || status === 403) msg = 'المفتاح مرفوض، أو الموديل مش مفعّل على المشروع.';
  else if (status === 429) msg = 'وصلت لحد الاستخدام المجاني دلوقتي — استنى شوية أو استخدم صوت التليفون.';
  else if (status === 404) msg = 'الموديل مش متاح على المفتاح ده — جرّب الموديل التاني من الإعدادات.';
  else if (status >= 500) msg = 'سيرفر Gemini مش مستقر دلوقتي — جرّب تاني بعد شوية.';
  else msg = `Gemini رجّع خطأ ${status}.`;
  // نعرض نص جوجل نفسه عشان نعرف السبب بدل التخمين
  return raw ? `${msg} — رد جوجل: ${raw.slice(0, 180)}` : msg;
}

/* يولّد صوت Gemini لنص طويل على أجزاء ويجمعهم */
async function geminiSpeak(text, opts, onProgress) {
  const key = cleanKey(settings.apiKey);
  if (!key) throw new Error('محتاج تحط مفتاح Gemini في الإعدادات الأول');
  const chunks = chunkText(text, 900);
  if (!chunks.length) throw new Error('اكتب نص الأول');
  const blobs = [];
  for (let i = 0; i < chunks.length; i++) {
    if (onProgress) onProgress(i, chunks.length);
    blobs.push(await geminiOne(chunks[i], Object.assign({}, opts, { key: key })));
  }
  if (onProgress) onProgress(chunks.length, chunks.length);
  return blobs.length === 1 ? blobs[0] : await mergeWavs(blobs, 260);
}

/* ---------------- المشغّل ---------------- */
const player = {
  audio: null,
  url: null,
  current: null, // آخر ملف متولّد
  stop() {
    if (this.audio) {
      try { this.audio.pause(); } catch (e) {}
      this.audio = null;
    }
    phoneStop();
  },
  play(blob) {
    this.stop();
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(blob);
    const a = new Audio(this.url);
    this.audio = a;
    a.onended = () => setPlaying(false);
    a.onerror = () => setPlaying(false);
    a.play().catch(err => {
      setStatus('المتصفح رفض التشغيل التلقائي. اضغط «تشغيل» تاني.', 'err');
      setPlaying(false);
    });
    return a;
  },
  pause() { if (this.audio) { this.audio.paused ? this.audio.play() : this.audio.pause(); } },
  isPaused() { return this.audio ? this.audio.paused : false; }
};

/* ---------------- واجهة: الحالة ---------------- */
function setStatus(msg, kind = '') {
  const el = $('#status');
  el.textContent = msg || '';
  el.className = 'status' + (kind ? ' ' + kind : '');
}
function setDlgStatus(msg, kind = '') {
  const el = $('#dlgStatus');
  el.textContent = msg || '';
  el.className = 'status' + (kind ? ' ' + kind : '');
}
function setBar(pct, which = '#progressBar') {
  const el = $(which);
  if (el) el.style.width = Math.max(0, Math.min(100, pct)) + '%';
}
function setPlaying(on) {
  $('#btnPlay').textContent = on ? '▶ تشغيل' : '▶ تشغيل';
  $('#btnPause').disabled = !on;
  $('#btnStop').disabled = !on;
}
function setDlgPlaying(on) {
  $('#btnPauseDialogue').disabled = !on;
  $('#btnStopDialogue').disabled = !on;
}

/* ---------------- الحالة: محرّك ---------------- */
function currentEngine() { return settings.engine; }

function applyEngineUI() {
  const e = currentEngine();
  $$('.seg').forEach(b => b.classList.toggle('active', b.dataset.engine === e));
  $('#box-phone').hidden = e !== 'phone';
  if ($('#box-ready')) $('#box-ready').hidden = e !== 'ready';
  $('#box-gemini').hidden = e !== 'gemini';
  $('#engineHint').textContent =
    e === 'phone' ? 'صوت التليفون — مجاني وفوري' :
    e === 'ready' ? 'صوت جاهز — من غير تثبيت ولا مفتاح' :
    (settings.apiKey ? 'Gemini — لهجات ونبرة وتنزيل ملف' : 'Gemini — محتاج مفتاح من الإعدادات');
  if (typeof renderDiag === 'function') renderDiag();
  const dl = $('#btnDownload');
  dl.disabled = false;
  dl.title = e === 'phone' ? 'التنزيل متاح مع Gemini' : '';
}

function goReady(msg) {
  settings.engine = 'ready';
  saveSettings(); applyEngineUI(); renderDiag(); hideVoiceFallback();
  switchView('studio');
  setStatus(msg || 'اتحوّلنا على «صوت جاهز» — من غير تثبيت ولا مفتاح. دوس تشغيل.', 'ok');
}

function goGemini(msg) {
  settings.engine = 'gemini';
  saveSettings();
  applyEngineUI();
  switchView('studio');
  if (!settings.apiKey) {
    switchView('settings');
    $('#apiKey').focus();
    setStatus(msg || 'حط مفتاح Gemini الأول', 'err');
    $('#keyStatus').textContent = 'المفتاح بياخد ٣٠ ثانية: افتح AI Studio ← Create API key ← انسخه والصقه هنا.';
    $('#keyStatus').className = 'status';
  } else {
    setStatus(msg || 'تمام، محرّك Gemini جاهز. دوس تشغيل.', 'ok');
  }
}

/* ---------------- واجهة: الاستوديو ---------------- */
const SAMPLES = {
  news: 'افتتح الرئيس اليوم أعمال المؤتمر الاقتصادي السنوي، بحضور عدد من الوزراء ورجال الأعمال. وقال المتحدث الرسمي إن المؤتمر يناقش خطة الحكومة لدعم الصناعة المحلية وزيادة الصادرات خلال العام القادم.',
  ad: 'عايز تتعلم إنجليزي من غير ما تسيب شغلك؟ معانا هتتكلم من أول أسبوع، وبسعر أقل من نص السعر. سجّل دلوقتي وخد أول حصة مجانًا. الفرصة مش هتستنى حد!',
  story: 'في قرية صغيرة على طرف الصحرا، كان فيه ولد اسمه يوسف، بيقعد كل ليلة فوق سطح بيتهم يعد النجوم. جده كان بيقوله: يا يوسف، كل نجمة دي حكاية، وكل حكاية محتاجة حد يحكيها. وكبر يوسف، وبقى هو اللي بيحكي.',
  lesson: 'النهاردة هنشرح الفرق بين المصاريف الثابتة والمصاريف المتغيرة. المصاريف الثابتة هي اللي بتتدفع كل شهر بنفس القيمة، زي الإيجار. أما المتغيرة فبتتغير على حسب الاستخدام، زي فاتورة الكهربا والمواصلات.'
};

function updateCharCount() {
  const t = $('#txt').value;
  $('#charCount').textContent = t.length.toLocaleString('ar-EG') + ' حرف';
  const est = Math.round(t.length / 14);
  if (t.length > MAX_CHARS) {
    setStatus(`النص طويل أوي (${t.length}). أقصى حاجة ${MAX_CHARS} حرف.`, 'err');
  }
}

function renderCharStrip() {
  const strip = $('#charStrip');
  strip.innerHTML = chars().map(c => `
    <div class="char-card" data-char="${c.id}" title="${c.desc}">
      <span class="em">${c.em}</span>
      <div class="nm">${c.name}</div>
      <div class="sub">${c.desc}</div>
    </div>`).join('');
  strip.querySelectorAll('[data-char]').forEach(el => {
    el.addEventListener('click', () => applyCharacter(el.dataset.char, true));
  });
}

function applyCharacter(id, announce) {
  const c = charById(id);
  settings.gVoice = c.gVoice;
  settings.gStyle = c.style;
  settings.rate = c.rate;
  settings.pitch = c.pitch;
  saveSettings();
  $('#gVoice').value = c.gVoice;
  $('#gStyle').value = c.style;
  $('#rate').value = c.rate; $('#rateVal').textContent = c.rate.toFixed(1) + '×';
  $('#pitch').value = c.pitch; $('#pitchVal').textContent = c.pitch.toFixed(1);
  $$('.char-card').forEach(el => el.classList.toggle('on', el.dataset.char === id));
  if (announce) toast(`اتظبطت شخصية «${c.name}»`);
}

/* ---------------- تشغيل / تنزيل ---------------- */
let busy = false;

async function doPlay() {
  const text = $('#txt').value.trim();
  if (!text) { setStatus('اكتب نص الأول', 'err'); return; }
  if (text.length > MAX_CHARS) { setStatus(`النص أطول من ${MAX_CHARS} حرف. قصّره شوية.`, 'err'); return; }
  if (busy) { setStatus('فيه حاجة شغالة دلوقتي...', 'err'); return; }
  player.stop();
  setPlaying(true);
  setBar(0);
  hideVoiceFallback();

  if (currentEngine() === 'phone') {
    setStatus('بيتكلم...');
    phone.onProgress = (i, n) => setBar(n ? (i / n) * 100 : 0);
    try {
      await phoneSpeak(text, { rate: settings.rate, pitch: settings.pitch, voiceURI: settings.voiceURI });
      setStatus('خلص.', 'ok');
    } catch (err) {
      setStatus(err.message, 'err');
      showVoiceFallback(err);
    } finally {
      setPlaying(false);
      setBar(100);
      setTimeout(() => setBar(0), 900);
    }
    return;
  }

  if (currentEngine() === 'ready') {
    setStatus('بيشغّل صوت جاهز...');
    try {
      await readySpeak(text, (i, n) => { setBar(n ? (i / n) * 100 : 0); setStatus(`بيشغّل الجزء ${i + 1} من ${n}...`); });
      setStatus('خلص.', 'ok');
    } catch (err) {
      setStatus(err.message, 'err');
      showVoiceFallback(err);
    } finally {
      setPlaying(false);
      setBar(100);
      setTimeout(() => setBar(0), 900);
    }
    return;
  }

  // Gemini
  busy = true;
  setStatus('بيجهّز الصوت من Gemini...');
  try {
    const blob = await geminiSpeak(text, {
      voice: settings.gVoice,
      style: composeStyle(),
      model: settings.model
    }, (i, n) => {
      setStatus(`بيجهّز الجزء ${i + 1} من ${n}...`);
      setBar(n ? (i / n) * 100 : 0);
    });
    player.current = blob;
    const dur = await wavDuration(blob);
    const name = 'نبرة-' + safeName(text.slice(0, 24));
    await libPut({
      id: 'r' + Date.now(), name, created: Date.now(), dur,
      size: blob.size, engine: 'gemini', voice: settings.gVoice,
      text: text.slice(0, 300), blob
    });
    player.play(blob);
    $('#btnDownload').disabled = false;
    setStatus(`تم — الصوت جاهز (${fmtDur(dur)}). تقدر تنزّله.`, 'ok');
    setBar(100);
    renderLibrary();
  } catch (err) {
    setStatus(err.message || 'حصل خطأ', 'err');
    setPlaying(false);
  } finally {
    busy = false;
  }
}

function composeStyle() {
  const base = ($('#gStyle').value || '').trim();
  const pace = ['speaking slowly and calmly', '', 'speaking at a normal pace', 'speaking slightly faster', 'speaking rapidly with energy'][Number($('#gRate').value)] || '';
  return [base, pace].filter(Boolean).join(', ');
}

function doDownload() {
  if (currentEngine() === 'ready') {
    const t = $('#txt').value.trim();
    if (!t) { setStatus('اكتب نص الأول', 'err'); return; }
    if (t.length <= 180) {
      window.open(readyUrl(t, readyHostIdx), '_blank');
      setStatus('فتحنا المقطع في تاب جديد — من هناك تنزّله/تحفظه.', 'ok');
    } else {
      setStatus('«صوت جاهز» بيقسّم النص مقاطع، فالتنزيل ملف واحد متاح مع Gemini. للنص القصير (أقل من ١٨٠ حرف) بنفتحلك المقطع.', 'err');
    }
    return;
  }
  if (currentEngine() === 'phone') {
    setStatus('التنزيل متاح مع محرّك Gemini بس — المتصفح مش بيسمح بتسجيل صوت التليفون. حوّل على Gemini من فوق وحمّل الملف.', 'err');
    toast('التنزيل مع Gemini بس');
    return;
  }
  if (!player.current) { setStatus('اعمل الصوت الأول بعدين نزّله.', 'err'); return; }
  const name = 'نبرة-' + safeName($('#txt').value.slice(0, 24)) + '.wav';
  downloadBlob(player.current, name);
  toast('بننزّل الملف: ' + name);
}

/* ---------------- استوديو الحوار ---------------- */
let lines = LS.get('lines', [
  { id: 'l1', charId: 'news', text: 'أهلاً بيك في نبرة. النهاردة عندنا حوار بين شخصيتين مختلفتين.' },
  { id: 'l2', charId: 'kid', text: 'أنا صوت طفل، وبحب أسمع القصص قبل ما أنام!' }
]);

function saveLines() { LS.set('lines', lines); }

function renderLines() {
  const box = $('#lines');
  const cs = chars();
  box.innerHTML = lines.map((l, i) => `
    <div class="line" data-id="${l.id}">
      <div class="line-top">
        <span class="line-num">${i + 1}</span>
        <select data-act="char" data-id="${l.id}">
          ${cs.map(c => `<option value="${c.id}"${c.id === l.charId ? ' selected' : ''}>${c.em} ${c.name}</option>`).join('')}
        </select>
        <div class="line-tools">
          <button class="mini-btn" data-act="up" data-id="${l.id}" title="فوق">↑</button>
          <button class="mini-btn" data-act="down" data-id="${l.id}" title="تحت">↓</button>
          <button class="mini-btn danger" data-act="del" data-id="${l.id}" title="امسح">✕</button>
        </div>
      </div>
      <textarea data-act="text" data-id="${l.id}" placeholder="كلام الشخصية دي...">${l.text || ''}</textarea>
    </div>`).join('');

  box.querySelectorAll('[data-act]').forEach(el => {
    const id = el.dataset.id;
    const idx = lines.findIndex(x => x.id === id);
    if (el.dataset.act === 'char') {
      el.addEventListener('change', () => { lines[idx].charId = el.value; saveLines(); });
    } else if (el.dataset.act === 'text') {
      el.addEventListener('input', () => { lines[idx].text = el.value; saveLines(); });
    } else if (el.dataset.act === 'del') {
      el.addEventListener('click', () => {
        if (lines.length <= 1) return toast('لازم سطر واحد على الأقل');
        lines.splice(idx, 1); saveLines(); renderLines();
      });
    } else if (el.dataset.act === 'up' && idx > 0) {
      el.addEventListener('click', () => {
        [lines[idx - 1], lines[idx]] = [lines[idx], lines[idx - 1]];
        saveLines(); renderLines();
      });
    } else if (el.dataset.act === 'down' && idx < lines.length - 1) {
      el.addEventListener('click', () => {
        [lines[idx + 1], lines[idx]] = [lines[idx], lines[idx + 1]];
        saveLines(); renderLines();
      });
    }
  });
}

async function playDialogue() {
  const valid = lines.filter(l => (l.text || '').trim());
  if (!valid.length) { setDlgStatus('اكتب سطر واحد على الأقل', 'err'); return; }
  player.stop();
  setDlgPlaying(true);

  if (currentEngine() === 'phone') {
    setDlgStatus('بيتكلم...');
    try {
      for (let i = 0; i < valid.length; i++) {
        const c = charById(valid[i].charId);
        setDlgStatus(`السطر ${i + 1} من ${valid.length} — ${c.name}`);
        setBar(((i) / valid.length) * 100, '#dlgBar');
        await phoneSpeak(valid[i].text, { rate: c.rate, pitch: c.pitch, voiceURI: settings.voiceURI });
        await new Promise(r => setTimeout(r, 320));
      }
      setDlgStatus('خلص الحوار.', 'ok');
      setBar(100, '#dlgBar');
    } catch (err) {
      setDlgStatus(err.message, 'err');
    } finally {
      setDlgPlaying(false);
      setTimeout(() => setBar(0, '#dlgBar'), 900);
    }
    return;
  }

  if (currentEngine() === 'ready') {
    setDlgStatus('بيتكلم...');
    try {
      for (let i = 0; i < valid.length; i++) {
        const c = charById(valid[i].charId);
        setDlgStatus(`السطر ${i + 1} من ${valid.length} — ${c.name}`);
        setBar((i / valid.length) * 100, '#dlgBar');
        await readySpeak(valid[i].text);
        await new Promise(r => setTimeout(r, 300));
      }
      setDlgStatus('خلص الحوار.', 'ok');
      setBar(100, '#dlgBar');
    } catch (err) {
      setDlgStatus(err.message, 'err');
    } finally {
      setDlgPlaying(false);
      setTimeout(() => setBar(0, '#dlgBar'), 900);
    }
    return;
  }

  // Gemini: ملف واحد
  await renderDialogueToFile();
}

async function renderDialogueToFile() {
  const valid = lines.filter(l => (l.text || '').trim());
  if (!valid.length) { setDlgStatus('اكتب سطر واحد على الأقل', 'err'); return; }
  if (!settings.apiKey) { setDlgStatus('محتاج مفتاح Gemini في الإعدادات عشان تعمل ملف واحد', 'err'); return; }
  if (busy) { setDlgStatus('فيه حاجة شغالة دلوقتي...', 'err'); return; }
  busy = true;
  setDlgPlaying(true);
  try {
    const blobs = [];
    for (let i = 0; i < valid.length; i++) {
      const c = charById(valid[i].charId);
      setDlgStatus(`بيجهّز السطر ${i + 1} من ${valid.length} — ${c.name}`);
      setBar((i / valid.length) * 100, '#dlgBar');
      const one = await geminiSpeak(valid[i].text, {
        voice: c.gVoice, style: c.style + (Number($('#gRate').value) === 2 ? '' : ', ' + composeStyle()), model: settings.model
      });
      blobs.push(one);
    }
    const merged = await mergeWavs(blobs, 380);
    const dur = await wavDuration(merged);
    const name = 'حوار-نبرة-' + safeName(valid[0].text.slice(0, 20));
    await libPut({
      id: 'r' + Date.now(), name, created: Date.now(), dur,
      size: merged.size, engine: 'gemini', voice: 'حوار',
      text: valid.map(l => l.text).join(' / ').slice(0, 300), blob: merged
    });
    player.current = merged;
    player.play(merged);
    $('#btnDownload').disabled = false;
    setDlgStatus(`تم — ملف واحد فيه ${valid.length} سطر (${fmtDur(dur)}).`, 'ok');
    setBar(100, '#dlgBar');
    renderLibrary();
  } catch (err) {
    setDlgStatus(err.message || 'حصل خطأ', 'err');
  } finally {
    busy = false;
    setDlgPlaying(false);
  }
}


/* ---------------- الشخصيات ---------------- */
function renderCharList() {
  const list = $('#charList');
  list.innerHTML = chars().map(c => `
    <div class="char-item" data-id="${c.id}">
      <div class="char-item-head">
        <span class="em">${c.em}</span>
        <div>
          <div class="nm">${c.name}</div>
          <div class="desc">${c.desc}</div>
        </div>
      </div>
      <label>صوت Gemini</label>
      <select data-act="gvoice">${GEMINI_VOICES.map(v => `<option value="${v.id}"${v.id === c.gVoice ? ' selected' : ''}>${voiceLabel(v)}</option>`).join('')}</select>
      <label>النبرة والأداء</label>
      <input type="text" data-act="style" value="${(c.style || '').replace(/"/g, '&quot;')}">
      <div class="mini-row">
        <div>
          <label>سرعة صوت التليفون</label>
          <input type="text" inputmode="decimal" data-act="rate" value="${c.rate}">
        </div>
        <div>
          <label>نبرة صوت التليفون</label>
          <input type="text" inputmode="decimal" data-act="pitch" value="${c.pitch}">
        </div>
      </div>
      <div class="row gap" style="margin-top:10px">
        <button class="btn small" data-act="test">🔊 اسمعها</button>
        <button class="btn small ghost" data-act="reset">رجّع الأصلي</button>
      </div>
    </div>`).join('');

  list.querySelectorAll('.char-item').forEach(item => {
    const id = item.dataset.id;
    const get = act => item.querySelector(`[data-act="${act}"]`);
    get('gvoice').addEventListener('change', e => { saveChar(id, { gVoice: e.target.value }); renderCharStrip(); });
    get('style').addEventListener('change', e => { saveChar(id, { style: e.target.value }); renderCharStrip(); });
    get('rate').addEventListener('change', e => {
      const v = Math.min(2, Math.max(0.5, parseFloat(e.target.value) || 1));
      e.target.value = v; saveChar(id, { rate: v });
    });
    get('pitch').addEventListener('change', e => {
      const v = Math.min(2, Math.max(0.5, parseFloat(e.target.value) || 1));
      e.target.value = v; saveChar(id, { pitch: v });
    });
    get('test').addEventListener('click', () => {
      const c = charById(id);
      player.stop();
      if (currentEngine() === 'phone') {
        phoneSpeak(`أنا ${c.name}. كده شكل صوتي في نبرة.`, { rate: c.rate, pitch: c.pitch }).catch(err => toast(err.message));
      } else {
        if (!settings.apiKey) { toast('حط مفتاح Gemini الأول'); return; }
        toast('بيجهّز عيّنة...');
        geminiSpeak(`أنا ${c.name}. كده شكل صوتي في نبرة.`, { voice: c.gVoice, style: c.style })
          .then(b => { player.current = b; player.play(b); $('#btnDownload').disabled = false; })
          .catch(err => toast(err.message));
      }
    });
    get('reset').addEventListener('click', () => {
      const over = LS.get('chars', {});
      delete over[id];
      LS.set('chars', over);
      renderCharList(); renderCharStrip(); renderLines();
      toast('رجع للأصلي');
    });
  });
}

/* ---------------- المكتبة ---------------- */
async function renderLibrary() {
  const list = $('#libList');
  let recs = [];
  try { recs = await libAll(); } catch (e) { recs = []; }
  $('#libCount').textContent = recs.length ? `${recs.length} تسجيل` : '';
  if (!recs.length) {
    list.innerHTML = '<div class="empty">لسه مفيش تسجيلات. اعمل صوت بـGemini وهيتحفظ هنا تلقائي.</div>';
  } else {
    list.innerHTML = recs.map(r => `
      <div class="lib-item" data-id="${r.id}">
        <span class="ic">🔊</span>
        <div class="meta">
          <div class="nm">${escapeHtml(r.name || 'تسجيل')}</div>
          <div class="sub">${new Date(r.created).toLocaleString('ar-EG')} · ${fmtDur(r.dur)} · ${(r.size / 1024 / 1024).toFixed(2)} م.ب</div>
        </div>
        <button class="mini-btn" data-act="play" title="شغّل">▶</button>
        <button class="mini-btn" data-act="dl" title="نزّل">⬇</button>
        <button class="mini-btn danger" data-act="del" title="امسح">✕</button>
      </div>`).join('');
    list.querySelectorAll('.lib-item').forEach(item => {
      const rec = recs.find(r => r.id === item.dataset.id);
      item.querySelector('[data-act="play"]').addEventListener('click', () => {
        player.current = rec.blob;
        player.play(rec.blob);
        $('#btnDownload').disabled = false;
        setPlaying(true);
      });
      item.querySelector('[data-act="dl"]').addEventListener('click', () => {
        downloadBlob(rec.blob, (rec.name || 'نبرة') + '.wav');
      });
      item.querySelector('[data-act="del"]').addEventListener('click', async () => {
        await libDel(rec.id);
        renderLibrary();
        toast('اتمسح');
      });
    });
  }

  const projects = LS.get('projects', []);
  const pl = $('#projList');
  if (!projects.length) {
    pl.innerHTML = '<div class="empty">مفيش مسودات محفوظة.</div>';
  } else {
    pl.innerHTML = projects.map(p => `
      <div class="lib-item" data-id="${p.id}">
        <span class="ic" style="background:rgba(242,181,82,.12);color:var(--amber)">📝</span>
        <div class="meta">
          <div class="nm">${escapeHtml(p.name || 'مسودة')}</div>
          <div class="sub">${p.lines.length} سطر · ${new Date(p.created).toLocaleString('ar-EG')}</div>
        </div>
        <button class="mini-btn" data-act="open" title="افتح">↗</button>
        <button class="mini-btn danger" data-act="del" title="امسح">✕</button>
      </div>`).join('');
    pl.querySelectorAll('.lib-item').forEach(item => {
      const p = projects.find(x => x.id === item.dataset.id);
      item.querySelector('[data-act="open"]').addEventListener('click', () => {
        lines = p.lines.map(l => Object.assign({}, l));
        saveLines(); renderLines(); switchView('dialogue');
        toast('اتفتحت المسودة');
      });
      item.querySelector('[data-act="del"]').addEventListener('click', () => {
        LS.set('projects', projects.filter(x => x.id !== p.id));
        renderLibrary();
      });
    });
  }
}

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------------- التنقل ---------------- */
function switchView(name) {
  $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
  $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === name));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (name === 'library') renderLibrary();
  if (name === 'characters') renderCharList();
  if (name === 'voices') renderVoices();
}

/* ---------------- التركيب ---------------- */
function init() {
  // صوت Gemini
  $('#gVoice').innerHTML = GEMINI_VOICES.map(v => `<option value="${v.id}">${voiceLabel(v)} (${v.g === 'f' ? 'أنثى' : 'ذكر'})</option>`).join('');
  $('#gVoice').value = settings.gVoice;
  $('#gStyle').value = settings.gStyle;
  $('#gRate').value = settings.gRate;
  $('#gRateVal').textContent = ['بطيء جدًا', 'بطيء', 'عادي', 'سريع', 'سريع جدًا'][settings.gRate] || 'عادي';
  $('#modelSelect').value = settings.model;
  $('#rate').value = settings.rate;
  $('#rateVal').textContent = Number(settings.rate).toFixed(1) + '×';
  $('#pitch').value = settings.pitch;
  $('#pitchVal').textContent = Number(settings.pitch).toFixed(1);
  settings.apiKey = cleanKey(settings.apiKey);
  $('#apiKey').value = settings.apiKey || '';
  $('#defEngine').value = settings.defEngine || 'phone';
  $('#verHint').textContent = 'النسخة ' + VERSION;

  // النص المحفوظ
  $('#txt').value = LS.get('draft', '');
  updateCharCount();

  applyEngineUI();
  renderCharStrip();
  renderLines();
  renderCharList();
  renderVoices();
  renderLibrary();
  $$('#voiceFilter [data-g]').forEach(b => b.addEventListener('click', () => {
    voiceFilter = b.dataset.g;
    $$('#voiceFilter [data-g]').forEach(x => x.classList.toggle('active', x === b));
    renderVoices();
  }));
  setPlaying(false);
  setDlgPlaying(false);

  // المحرّك
  $$('.seg').forEach(b => b.addEventListener('click', () => {
    settings.engine = b.dataset.engine;
    LS.set('engineChosen', true);
    saveSettings(); applyEngineUI(); renderDiag(); hideVoiceFallback();
    if (settings.engine === 'gemini' && !settings.apiKey) {
      setStatus('Gemini محتاج مفتاح — حطّه من الإعدادات، أو كمّل بصوت التليفون.', 'err');
    } else setStatus('');
  }));

  // النص
  const txt = $('#txt');
  txt.addEventListener('input', () => {
    updateCharCount();
    LS.set('draft', txt.value);
  });
  $('#btnClear').addEventListener('click', () => { txt.value = ''; LS.set('draft', ''); updateCharCount(); setStatus(''); });
  $$('#samples [data-sample]').forEach(b => b.addEventListener('click', () => {
    txt.value = SAMPLES[b.dataset.sample] || '';
    LS.set('draft', txt.value);
    updateCharCount();
  }));

  // صوت التليفون
  $('#voiceSelect').addEventListener('change', e => { settings.voiceURI = e.target.value; saveSettings(); renderDiag(); });
  $('#rate').addEventListener('input', e => {
    settings.rate = parseFloat(e.target.value);
    $('#rateVal').textContent = settings.rate.toFixed(1) + '×';
    saveSettings();
  });
  $('#pitch').addEventListener('input', e => {
    settings.pitch = parseFloat(e.target.value);
    $('#pitchVal').textContent = settings.pitch.toFixed(1);
    saveSettings();
  });

  // Gemini
  $('#gVoice').addEventListener('change', e => { settings.gVoice = e.target.value; saveSettings(); renderVoices(); });
  $('#gStyle').addEventListener('input', e => { settings.gStyle = e.target.value; saveSettings(); });
  $('#gRate').addEventListener('input', e => {
    settings.gRate = Number(e.target.value);
    $('#gRateVal').textContent = ['بطيء جدًا', 'بطيء', 'عادي', 'سريع', 'سريع جدًا'][settings.gRate] || 'عادي';
    saveSettings();
  });
  $('#modelSelect').addEventListener('change', e => { settings.model = e.target.value; saveSettings(); });
  $$('#styleChips [data-style]').forEach(b => b.addEventListener('click', () => {
    $('#gStyle').value = b.dataset.style;
    settings.gStyle = b.dataset.style;
    saveSettings();
  }));
  $('#btnGoKey').addEventListener('click', () => switchView('settings'));

  // التشخيص
  if ($('#btnDiagTest')) $('#btnDiagTest').addEventListener('click', diagTest);
  if ($('#btnSampleAll')) $('#btnSampleAll').addEventListener('click', makeSampleFile);
  if ($('#btnDiagReady')) $('#btnDiagReady').addEventListener('click', () => goReady());
  if ($('#btnDiagGemini')) $('#btnDiagGemini').addEventListener('click', () => goGemini('افتح Gemini من الإعدادات وحط المفتاح، وبعدها اختار محرّك Gemini.'));
  if ($('#btnFallback')) $('#btnFallback').addEventListener('click', () => goReady('اتحوّلنا على «صوت جاهز» — من غير تثبيت ولا مفتاح. دوس تشغيل.'));
  if ($('#btnReadyTest')) $('#btnReadyTest').addEventListener('click', async () => {
    const st = $('#readyStatus');
    st.className = 'status'; st.textContent = 'بيجرّب صوت جاهز...';
    try {
      await readySpeak('أهلاً بيك في نبرة. الصوت الجاهز شغال.');
      st.textContent = 'شغال — الصوت طلع من غير أي تثبيت.';
      st.className = 'status ok';
    } catch (err) {
      st.textContent = err.message;
      st.className = 'status err';
    }
  });
  if ($('#btnFallbackHelp')) $('#btnFallbackHelp').addEventListener('click', () => {
    const h = $('#diagHelp');
    if (h) { h.hidden = false; h.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  });

  // التشغيل
  $('#btnPlay').addEventListener('click', doPlay);
  $('#btnPause').addEventListener('click', () => {
    if (currentEngine() === 'ready') {
      const a = ready.audio;
      if (a) { if (a.paused) { a.play().catch(() => {}); toast('بيكمّل'); } else { a.pause(); toast('وقف مؤقت'); } }
      return;
    }
    if (currentEngine() === 'phone') {
      if (speechSynthesis.paused) { speechSynthesis.resume(); toast('بيكمّل'); }
      else { speechSynthesis.pause(); toast('وقف مؤقت'); }
    } else {
      player.pause();
    }
  });
  $('#btnStop').addEventListener('click', () => {
    readyStop();
    player.stop();
    setPlaying(false);
    setBar(0);
    setStatus('اتوقف.');
  });
  $('#btnDownload').addEventListener('click', doDownload);

  // الحوار
  $('#btnAddLine').addEventListener('click', () => {
    lines.push({ id: 'l' + Date.now(), charId: 'news', text: '' });
    saveLines(); renderLines();
  });
  $('#btnLoadDialogueSample').addEventListener('click', () => {
    lines = [
      { id: 'l1', charId: 'news', text: 'يسعد صباحكم. النهاردة بنفتح ملف جديد عن التعليم.' },
      { id: 'l2', charId: 'teacher', text: 'أهلاً بيك. المشكلة الأساسية إن الطالب بيدرس للحفظ مش للفهم.' },
      { id: 'l3', charId: 'kid', text: 'وأنا بصراحة بحب الحصص اللي فيها تجارب!' }
    ];
    saveLines(); renderLines();
    toast('حوار تجريبي جاهز');
  });
  $('#btnPlayDialogue').addEventListener('click', playDialogue);
  $('#btnPauseDialogue').addEventListener('click', () => {
    if (currentEngine() === 'phone') {
      if (speechSynthesis.paused) speechSynthesis.resume(); else speechSynthesis.pause();
    } else player.pause();
  });
  $('#btnStopDialogue').addEventListener('click', () => {
    player.stop();
    setDlgPlaying(false);
    setBar(0, '#dlgBar');
    setDlgStatus('اتوقف.');
  });
  $('#btnRenderDialogue').addEventListener('click', renderDialogueToFile);
  $('#btnSaveDialogue').addEventListener('click', () => {
    const projects = LS.get('projects', []);
    const first = lines.find(l => (l.text || '').trim());
    projects.unshift({
      id: 'p' + Date.now(),
      name: first ? first.text.slice(0, 30) : 'مسودة حوار',
      created: Date.now(),
      lines: lines.map(l => Object.assign({}, l))
    });
    LS.set('projects', projects.slice(0, 30));
    renderLibrary();
    toast('اتحفظت في مسوداتي');
  });

  // الإعدادات
  $('#btnSaveKey').addEventListener('click', () => {
    const k = cleanKey($('#apiKey').value);
    if (!k) { $('#keyStatus').textContent = 'اكتب المفتاح الأول'; $('#keyStatus').className = 'status err'; return; }
    settings.apiKey = k; saveSettings(); applyEngineUI();
    $('#keyStatus').textContent = 'اتحفظ على جهازك. جرّب الاتصال.';
    $('#keyStatus').className = 'status ok';
  });
  $('#btnClearKey').addEventListener('click', () => {
    settings.apiKey = ''; saveSettings();
    $('#apiKey').value = '';
    $('#keyStatus').textContent = 'اتمسح المفتاح.';
    $('#keyStatus').className = 'status';
    applyEngineUI();
  });
  $('#defEngine').addEventListener('change', e => {
    settings.defEngine = e.target.value;
    settings.engine = e.target.value;
    saveSettings(); applyEngineUI();
  });
  $('#btnTestGemini').addEventListener('click', async () => {
    const st = $('#testStatus');
    if (!settings.apiKey) { st.textContent = 'مفيش مفتاح محفوظ.'; st.className = 'status err'; return; }
    st.textContent = 'بيجرّب...'; st.className = 'status';
    try {
      const blob = await geminiSpeak('تجربة صوت من برنامج نبرة.', { voice: settings.gVoice, style: '' });
      player.current = blob;
      player.play(blob);
      $('#btnDownload').disabled = false;
      const dur = await wavDuration(blob);
      st.textContent = `شغال تمام — الصوت ${fmtDur(dur)} و${(blob.size / 1024).toFixed(0)} ك.ب.`;
      st.className = 'status ok';
    } catch (err) {
      st.textContent = err.message || 'فشل الاتصال';
      st.className = 'status err';
    }
  });
  $('#btnTestPhone').addEventListener('click', async () => {
    const st = $('#testStatus');
    renderDiag();
    st.textContent = 'بيجرّب صوت التليفون...'; st.className = 'status';
    try {
      await phoneSpeak('تجربة صوت التليفون من برنامج نبرة.');
      st.textContent = `شغال — الأصوات: ${phoneVoices.length}، منها ${phoneVoices.filter(v => /^ar/i.test(v.lang)).length} عربي.`;
      st.className = 'status ok';
    } catch (err) {
      st.textContent = err.message;
      st.className = 'status err';
    }
  });
  $('#btnRefreshCache').addEventListener('click', async () => {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
      location.reload();
    } catch (e) { location.reload(); }
  });

  // التنقل
  $$('.tab').forEach(t => t.addEventListener('click', () => switchView(t.dataset.view)));
  $$('[data-view]').forEach(el => {
    if (el.classList.contains('tab')) return;
    el.addEventListener('click', () => switchView(el.dataset.view));
  });
  $('#btnSettings').addEventListener('click', () => switchView('settings'));

  // تثبيت
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
    $('#btnInstall').hidden = false;
  });
  $('#btnInstall').addEventListener('click', async () => {
    if (!deferredPrompt) { toast('التثبيت من قايمة المتصفح: ⋮ ← تثبيت التطبيق'); return; }
    deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    deferredPrompt = null;
    $('#btnInstall').hidden = true;
    if (res.outcome === 'accepted') toast('اتثبّت على الشاشة الرئيسية');
  });

  // لو الجهاز مفيهوش صوت عربي، «صوت جاهز» يبقى الافتراضي (إلا لو المستخدم اختار بنفسه)
  setTimeout(() => {
    const hasArabic = phoneVoices.some(v => /^ar/i.test(v.lang));
    if (!LS.get('engineChosen', false)) {
      settings.engine = hasArabic ? (settings.defEngine || 'phone') : 'ready';
      saveSettings();
    }
    applyEngineUI(); renderDiag();
    if (!hasArabic && settings.engine === 'ready') {
      setStatus('مفيش صوت عربي على الجهاز — شغّلنا «صوت جاهز» تلقائيًا عشان تسمع فورًا.', 'ok');
    }
  }, 1500);
}

document.addEventListener('DOMContentLoaded', init);

// service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
