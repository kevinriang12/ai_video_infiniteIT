const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const { google } = require('googleapis');

// ============================================================================
// 1. MUAT KONFIGURASI .ENV (BERSIHKAN BOM & SPASI TERSEMBUNYI)
// ============================================================================
function loadEnvFile() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8').replace(/^\uFEFF/, '');
  const lines = content.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (key) process.env[key] = val;
  }
}
loadEnvFile();

const GEMINI_KEYS = [
  ...(process.env.GEMINI_API_KEYS || '').split(','),
  process.env.GEMINI_API_KEY || '',
]
  .map((k) => k.trim())
  .filter((k, idx, arr) => k && !k.startsWith('ISI_') && arr.indexOf(k) === idx);

let keyCursor = 0;

const splitList = (v) =>
  String(v)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

const TEXT_MODELS = splitList(process.env.TEXT_MODELS || 'gemini-3.8-flash,gemini-3.8-flash-lite');
const TTS_MODELS = splitList(process.env.TTS_MODELS || 'gemini-3.8-flash-tts');

const DRIVE_FOLDER_ID = (process.env.DRIVE_FOLDER_ID || '').trim();
const INTERVAL_HOURS = Math.max(0.1, Number(process.env.INTERVAL_HOURS) || 3);
const INTERVAL_MS = INTERVAL_HOURS * 60 * 60 * 1000;

// ===== JADWAL JAM RAMAI (waktu lokal laptop; set zona waktu Windows ke WITA) =====
// PRODUCE_TIMES: jam mulai produksi. PUBLISH_TIMES: jam video tayang (publishAt). Kosongkan PRODUCE_TIMES untuk pakai INTERVAL_HOURS.
function parseTimes(v) {
  return String(v || '')
    .split(',')
    .map((t) => t.trim().match(/^(\d{1,2}):(\d{2})$/))
    .filter(Boolean)
    .map((m) => Number(m[1]) * 60 + Number(m[2]))
    .filter((x) => x >= 0 && x < 1440)
    .sort((a, b) => a - b);
}
const PRODUCE_TIMES = parseTimes(process.env.PRODUCE_TIMES);
const PUBLISH_TIMES = parseTimes(process.env.PUBLISH_TIMES);
function nextClockTime(minutesList, afterMs) {
  const base = new Date(afterMs);
  for (let d = 0; d < 3; d++) {
    for (const m of minutesList) {
      const t = new Date(base.getFullYear(), base.getMonth(), base.getDate() + d, Math.floor(m / 60), m % 60, 0, 0).getTime();
      if (t > afterMs) return t;
    }
  }
  return afterMs + 12 * 3600 * 1000;
}
const SLOT_FILE = path.join(__dirname, 'publish_slots.json');
// Ambil jadwal tayang yang BENAR-BENAR ada di YouTube (video yang sudah kamu hapus otomatis tidak dihitung, jadi slot kosong terisi lagi)
async function getScheduledSlots(youtube) {
  const ch = await youtube.channels.list({ part: 'contentDetails', mine: true });
  const uploads = ch.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploads) throw new Error('playlist unggahan tidak ditemukan');
  const ids = [];
  let token;
  for (let page = 0; page < 3; page++) {
    const r = await youtube.playlistItems.list({ part: 'contentDetails', playlistId: uploads, maxResults: 50, pageToken: token });
    (r.data.items || []).forEach((i) => i.contentDetails?.videoId && ids.push(i.contentDetails.videoId));
    token = r.data.nextPageToken;
    if (!token) break;
  }
  const slots = [];
  for (let i = 0; i < ids.length; i += 50) {
    const v = await youtube.videos.list({ part: 'status', id: ids.slice(i, i + 50).join(',') });
    for (const it of v.data.items || []) {
      const pa = it.status?.publishAt;
      if (pa && Date.parse(pa) > Date.now() - 60 * 1000) slots.push(Date.parse(pa));
    }
  }
  return slots.sort((x, y) => x - y);
}

async function claimPublishSlot(youtube) {
  if (!PUBLISH_TIMES.length) return null;
  let occupied = null;
  try {
    occupied = await getScheduledSlots(youtube);
  } catch (err) {
    console.warn(`   ⚠️ Tidak bisa membaca jadwal dari YouTube (${String(err.message).slice(0, 80)}), memakai catatan lokal.`);
  }
  let slot = null;
  if (occupied) {
    let t = Date.now() + 20 * 60 * 1000;
    for (let i = 0; i < 60; i++) {
      const cand = nextClockTime(PUBLISH_TIMES, t);
      if (!occupied.some((o) => Math.abs(o - cand) < 45 * 60 * 1000)) { slot = cand; break; }
      t = cand;
    }
  }
  if (!slot) {
    let last = 0;
    try { last = Number(JSON.parse(fs.readFileSync(SLOT_FILE, 'utf8')).last) || 0; } catch (_) {}
    slot = nextClockTime(PUBLISH_TIMES, Math.max(Date.now() + 20 * 60 * 1000, last));
  }
  try { fs.writeFileSync(SLOT_FILE, JSON.stringify({ last: Math.max(slot, lastPublishSlot()) })); } catch (_) {}
  return slot;
}
// Slot tayang terakhir yang tercatat lokal (cadangan bila YouTube tidak bisa dibaca)
function lastPublishSlot() {
  try { return Number(JSON.parse(fs.readFileSync(SLOT_FILE, 'utf8')).last) || 0; } catch (_) { return 0; }
}
const MAX_QUEUE_HOURS = Number(process.env.MAX_QUEUE_HOURS) > 0 ? Number(process.env.MAX_QUEUE_HOURS) : 30;
// Mode "sekali jalan" (untuk GitHub Actions): cek antrian, produksi jika perlu, lalu keluar. Aktif dengan --once atau RUN_ONCE=true.
const ONCE_MODE = process.argv.includes('--once') || String(process.env.RUN_ONCE || '').toLowerCase() === 'true';
const MAX_QUEUE_SLOTS = Number(process.env.MAX_QUEUE_SLOTS || process.env.QUEUE_TARGET) > 0 ? Number(process.env.MAX_QUEUE_SLOTS || process.env.QUEUE_TARGET) : ONCE_MODE ? 3 : 5;
// true = video terjadwal di YouTube sudah cukup banyak, produksi ditunda
async function queueIsFull() {
  if (!PUBLISH_TIMES.length) return false;
  try {
    const auth = buildOAuthClient(YT_TOKEN_PATH);
    if (auth) {
      const slots = await getScheduledSlots(google.youtube({ version: 'v3', auth }));
      globalThis.__queueCount = slots.length;
      return slots.length >= MAX_QUEUE_SLOTS;
    }
  } catch (err) {
    console.warn(`⚠️ Cek antrian YouTube gagal (${String(err.message).slice(0, 80)}), pakai catatan lokal.`);
  }
  return lastPublishSlot() > Date.now() + MAX_QUEUE_HOURS * 3600 * 1000;
}
const RETRY_MINUTES = Math.max(1, Number(process.env.RETRY_MINUTES) || 10);
const RETRY_MS = RETRY_MINUTES * 60 * 1000;
const KEEP_DAYS = Math.max(1, Number(process.env.KEEP_DAYS) || 7);
const KEEP_LOCAL = String(process.env.KEEP_LOCAL || 'false').toLowerCase() === 'true';
const TTS_VOICE = (process.env.TTS_VOICE || 'Puck').trim();
const TTS_STYLE = (
  process.env.TTS_STYLE ||
  'Say in an energetic, expressive content creator voice'
).trim();
// DEFAULT MATI: instruksi gaya yang disisipkan ke teks sering ikut DIBACA suara dan tidak bisa dideteksi lewat durasi.
// Ekspresi suara dibawa oleh tanda baca & kata lisan di naskah. Nyalakan hanya jika ingin eksperimen: TTS_EXPRESSIVE=true
// Ekspresif lewat TAG KURUNG SIKU di dalam teks (mis. [excitedly]) - mekanisme resmi Gemini TTS, bukan kalimat instruksi.
// TTS_EXPRESSIVE=false = teks polos saja.
const TTS_EXPRESSIVE = String(process.env.TTS_EXPRESSIVE || 'true').toLowerCase() !== 'false';
const EMOTION_STYLE = {
  penasaran: 'curious and teasing',
  kaget: 'shocked and dramatic',
  serius: 'serious and convincing',
  semangat: 'excited and cheerful',
  santai: 'relaxed and friendly',
};
// false = 1 panggilan TTS untuk seluruh cerita (napas & intonasi menyatu, hemat kuota). true = per adegan (waktu pas, tapi nada putus-putus)
const TTS_PER_SCENE = String(process.env.TTS_PER_SCENE || 'false').toLowerCase() === 'true';

// Upload YouTube (Default: Public & Konten AI = true)
const YT_UPLOAD = String(process.env.YOUTUBE_UPLOAD || 'false').toLowerCase() === 'true';
const YT_PRIVACY = ['private', 'unlisted', 'public'].includes((process.env.YOUTUBE_PRIVACY || '').trim())
  ? process.env.YOUTUBE_PRIVACY.trim()
  : 'public';
const YT_SYNTHETIC_MEDIA = String(process.env.YOUTUBE_SYNTHETIC_MEDIA || 'true').toLowerCase() === 'true';
const YT_AUTO_COMMENT = String(process.env.YOUTUBE_AUTO_COMMENT || 'true').toLowerCase() === 'true';

// Kunci durasi video pendek maksimal 37 detik
const OUTRO_SEC = Math.min(4, Math.max(1.8, Number(process.env.OUTRO_SEC) || 2.5));
// Durasi mengikuti suara. Batas ini hanya pengaman (Shorts maksimal 3 menit), bukan pemotong.
// (Variabel lama MAX_VIDEO_SEC di .env sengaja DIABAIKAN agar tidak memotong video lagi.)
const MAX_VIDEO_SEC = Math.min(175, Math.max(60, Number(process.env.VIDEO_HARD_CAP_SEC) || 175));
// Target durasi total video (detik). Jika suara + outro lebih pendek, kartu penutup diperpanjang (maks 4.5 dtk)
const TARGET_VIDEO_SEC = Math.min(MAX_VIDEO_SEC, Math.max(20, Number(process.env.TARGET_VIDEO_SEC) || 35.5));
// Kecepatan bicara TTS dipelajari dari hasil nyata (kata/detik) supaya jumlah kata naskah pas dan suara TIDAK perlu dipercepat.
const TTS_RATE_FILE = path.join(__dirname, 'tts_rate.json');
const VOICE_GOAL_SEC = Number(process.env.VOICE_GOAL_SEC) || 31.5;
function loadWps() {
  try {
    const v = Number(JSON.parse(fs.readFileSync(TTS_RATE_FILE, 'utf8')).wps);
    // hanya terima kecepatan bicara Indonesia yang wajar (buang data lama yang tercemar suara bocor)
    if (v >= 1.9 && v <= 3.5) return v;
  } catch (_) {}
  return 2.3; // perkiraan awal
}
function saveWps(measured) {
  if (!(measured >= 1.9 && measured <= 3.5)) return;
  const prev = loadWps();
  const next = Number((prev * 0.4 + measured * 0.6).toFixed(3));
  try { fs.writeFileSync(TTS_RATE_FILE, JSON.stringify({ wps: next, updatedAt: new Date().toISOString() })); } catch (_) {}
}
function targetWords() { return Math.round(loadWps() * VOICE_GOAL_SEC); }
const wordRange = () => ({ min: 30, max: Math.max(160, targetWords() * 2.2) });

const PUBLIC_DIR = path.join(__dirname, 'public');
const OUT_DIR = path.join(__dirname, 'out');
const HISTORY_PATH = path.join(__dirname, 'history.json');
const PENDING_PATH = path.join(__dirname, 'pending_uploads.json');
const CREDENTIALS_PATH = path.join(__dirname, 'credentials.json');
const TOKEN_PATH = path.join(__dirname, 'token.json');
const YT_TOKEN_PATH = path.join(__dirname, 'youtube-token.json');

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_DIR, { recursive: true });

const VALID_ACTIONS = [
  'intro_hook',
  'hidden_data',
  'delete_trash',
  'typing_work',
  'hacker_spy',
  'shield_protect',
  'outro_cta',
];
const MIDDLE_ACTIONS = VALID_ACTIONS.filter((a) => a !== 'intro_hook' && a !== 'outro_cta');
const VALID_STAGES = ['presenter_stage', 'smartphone_giant', 'cafe_table', 'hacker_desk', 'holo_console'];
const VALID_PLACES = [
  'storage_vault',
  'cyber_cafe',
  'cloud_datacenter',
  'smartphone_lab',
  'modern_studio',
  'neon_cyber_lab',
];
const VALID_UI_TYPES = ['terminal', 'log', 'metric', 'status'];
const VALID_SHOTS = ['standard', 'close_up', 'low_angle', 'high_angle', 'orbit'];
const VALID_PROPS = [
  'router',
  'padlock',
  'cloud',
  'battery',
  'qr',
  'key',
  'magnifier',
  'chip',
  'shield',
  'phone',
  'cube',
  'server_rack',
  'satellite',
  'usb_cable',
  'cctv_eye',
  'bug_bot',
  'warning_cone',
  'brain_ai',
  'moth',
  'keyboard',
  'mouse',
  'drone',
  'headphone',
  'camera',
  'clock',
  'laptop',
  'charger',
  'power_bank',
  'charging_station',
  'usb_stick',
  'wifi',
  'credit_card',
  'envelope',
  'folder',
  'globe',
  'database',
  'fingerprint',
  'bell',
  'trash_bin',
  'contacts',
  'money',
  'speech_bubble',
  'gear',
  'flame',
];

const PROP_VISUAL_DESC = {
  router: 'a glowing futuristic Wi-Fi router emitting pulsing cyan and red signal waves',
  padlock: 'a heavy glowing 3D digital padlock with neon circuit lines and warning sparks',
  cloud: 'a luminous 3D cyber cloud storage core connected to glowing data beams',
  battery: 'a glowing 3D smartphone battery icon overheating with red warning bars and sparks',
  qr: 'a floating 3D smartphone scanning a suspicious glowing red QR code sign',
  key: 'a glowing golden-cyan 3D cryptographic master key with security lock rings',
  magnifier: 'a high-tech 3D magnifying glass inspecting hidden glowing data files',
  chip: 'a glowing 3D smartphone microchip processor overheating with fire and smoke',
  shield: 'a luminous cyan-emerald 3D cyber security shield blocking red threat beams',
  phone: 'a 3D smartphone tilted dynamically with a glowing microchip, warning triangle sign, heat waves, and smoke',
  cube: 'a glowing translucent 3D data cube revealing hidden binary layers inside',
  server_rack: 'a glowing 3D cyber server rack with flashing red alert LEDs and data cables',
  satellite: 'a 3D orbital communication satellite beaming down glowing signal rays',
  usb_cable: 'a 3D USB charging cable plugged into a glowing public port with red malware sparks',
  cctv_eye: 'a sleek 3D cyber surveillance camera lens glowing red while scanning',
  bug_bot: 'a glowing red 3D cyber bug virus creature crawling out of a digital screen',
  warning_cone: 'a glowing 3D cyber hazard warning sign with electric sparks',
  brain_ai: 'a glowing holographic 3D AI neural brain core with pulsing nodes',
  moth: 'a glowing 3D moth insect inside a vintage relay computer circuit with a magnifying glass',
  keyboard: 'a glowing backlit 3D mechanical keyboard capturing floating password icons',
  mouse: 'a sleek glowing 3D cyber mouse clicking a suspicious pop-up window',
  drone: 'a futuristic 3D mini surveillance drone hovering with a glowing scanner light',
  headphone: 'sleek glowing 3D wireless headphones emitting visible audio wave rings',
  camera: 'a glowing 3D webcam lens with a red recording indicator light',
  clock: 'a glowing 3D digital stopwatch timer with fast-spinning neon hands',
  laptop: 'a 3D laptop displaying a red hacker alert skull and glowing data streams',
};

const PROP_KEYWORDS = [
  ['charging_station', /stasiun (pengisian|cas)|cas(nya)? (di )?tempat umum|charging station|colok(an)? (umum|publik)|cas umum/i],
  ['power_bank', /power ?bank/i],
  ['charger', /charger|adaptor|adapter|kepala cas|colokan listrik/i],
  ['usb_stick', /flash ?disk|usb ?stick|pen ?drive/i],
  ['credit_card', /kartu kredit|kartu debit|\batm\b|cvv|kartu bank|pembayaran/i],
  ['money', /\b(uang|pinjol|pinjaman|rupiah|tebusan|transfer|saldo|investasi|judi)\b/i],
  ['envelope', /e-?mail|surel|spam|inbox|kotak masuk/i],
  ['contacts', /kontak|nomor telepon|daftar nomor/i],
  ['speech_bubble', /pesan|chat|whatsapp|sms|\bdm\b|komentar|obrolan/i],
  ['fingerprint', /sidik jari|biometrik|face id|wajah/i],
  ['bell', /notifikasi|pemberitahuan|alarm|pop-?up/i],
  ['trash_bin', /\b(sampah|hapus|menghapus|cache|bersihkan)\b/i],
  ['folder', /\bfile\b|berkas|folder|dokumen|backup|cadangan/i],
  ['database', /database|basis data|penyimpanan data|bocor(an)? data/i],
  ['globe', /internet|\bweb\b|situs|website|browser|dns|domain/i],
  ['gear', /pengaturan|setting|konfigurasi|update|pembaruan|sistem operasi/i],
  ['flame', /\b(panas|overheat|terbakar|api)\b/i],
  ['wifi', /sinyal wi-?fi|wi-?fi publik|wifi gratis|hotspot/i],
  ['moth', /ngengat|serangga|moth/i],
  ['drone', /drone/i],
  ['headphone', /headphone|earphone|headset|bluetooth|speaker/i],
  ['keyboard', /keyboard|papan ketik|mengetik|keylogger|kata sandi|password/i],
  ['mouse', /\bmouse\b|klik|kursor/i],
  ['camera', /webcam|kamera depan|kamera hp|kamera laptop|foto|selfie/i],
  ['router', /wi-?fi|wifi|router|hotspot|jaringan/i],
  ['cctv_eye', /cctv|pengintai|diintip|mengintip/i],
  ['clock', /\bjam\b|waktu|detik|menit|durasi|lambat|nunggu|loading/i],
  ['laptop', /laptop|notebook|komputer|\bpc\b/i],
  ['battery', /baterai|battery|charger|\bcas\b|daya/i],
  ['usb_cable', /\busb\b|kabel|colokan/i],
  ['qr', /qr/i],
  ['satellite', /satelit|gps|sinyal|lokasi/i],
  ['server_rack', /server|data ?center|pusat data/i],
  ['cloud', /\bcloud\b|klaud|awan|penyimpanan online/i],
  ['brain_ai', /\bai\b|ei ai|kecerdasan buatan|chatbot|robot/i],
  ['padlock', /enkripsi|gembok|vpn|terkunci|dikunci/i],
  ['key', /kunci|otp|autentikasi/i],
  ['bug_bot', /malware|virus|bug|trojan|ransomware|peretas|hacker/i],
  ['warning_cone', /peringatan|bahaya|phishing|penipuan|scam|waspada/i],
  ['magnifier', /cari|mencari|periksa|selidik|jejak/i],
  ['chip', /chip|prosesor|cpu|memori|\bram\b/i],
  ['phone', /\bhp\b|ponsel|smartphone|aplikasi|android|iphone/i],
];

function matchPropByText(text, exclude) {
  for (const [name, re] of PROP_KEYWORDS) {
    if (name !== exclude && re.test(text)) return name;
  }
  return '';
}

const ACTION_HINTS = {
  intro_hook: 'HOOK pembuka: harus menahan penonton dalam 2 detik pertama',
  hidden_data: 'ungkap sesuatu yang tersembunyi / tidak disadari orang',
  delete_trash: 'proses menghapus, membersihkan, atau memblokir sesuatu',
  typing_work: 'proses mengatur / mengetik / mengonfigurasi di balik layar',
  hacker_spy: 'ancaman atau penyusup muncul, suasana tegang',
  shield_protect: 'solusi / perlindungan / langkah aman yang bisa langsung dipraktikkan',
  outro_cta: 'penutup: pertanyaan ajakan komentar yang nyambung ke hook (efek loop), bukan sekadar "follow"',
};

const STAGE_PREF = {
  intro_hook: ['presenter_stage', 'smartphone_giant', 'holo_console', 'cafe_table'],
  hidden_data: ['holo_console', 'smartphone_giant', 'cafe_table', 'presenter_stage'],
  delete_trash: ['hacker_desk', 'holo_console', 'smartphone_giant'],
  typing_work: ['hacker_desk', 'holo_console', 'cafe_table'],
  hacker_spy: ['hacker_desk', 'presenter_stage', 'cafe_table'],
  shield_protect: ['holo_console', 'presenter_stage', 'smartphone_giant'],
  outro_cta: ['presenter_stage'],
};

// ============================================================================
// BANK TOPIK, ALUR, DAN GAYA HOOK
// ============================================================================
const TOPIC_BANK = [
  {
    category: 'KEAMANAN HP',
    places: ['smartphone_lab', 'neon_cyber_lab', 'modern_studio'],
    props: ['phone', 'usb_cable', 'bug_bot', 'padlock'],
    topics: [
      'kenapa aplikasi senter minta akses kontak dan lokasi',
      'bahaya mengisi baterai HP di charger atau colokan USB umum (juice jacking)',
      'apa yang terjadi kalau kamu menginstal file APK dari link WhatsApp',
      'kenapa kode OTP tidak boleh dibagikan walau yang minta mengaku dari bank',
      'sidik jari, PIN, atau pola: mana yang paling mudah dibobol',
      'cara kerja SIM swap sampai nomor WhatsApp bisa diambil alih',
    ],
  },
  {
    category: 'WI-FI & JARINGAN',
    places: ['cyber_cafe', 'neon_cyber_lab', 'modern_studio'],
    props: ['router', 'satellite', 'cctv_eye', 'warning_cone'],
    topics: [
      'apa saja yang bisa dilihat orang lain saat kamu memakai Wi-Fi gratis di kafe',
      'kenapa Wi-Fi 5GHz lebih kencang tapi jangkauannya lebih pendek',
      'Evil Twin: Wi-Fi palsu dengan nama persis sama dengan kafe',
      'apa itu VPN sebenarnya dan kapan VPN tidak berguna',
      'kenapa ping tinggi bikin game lag padahal internet kencang',
      'bahaya password router yang masih bawaan pabrik',
    ],
  },
  {
    category: 'RAHASIA INTERNET',
    places: ['cloud_datacenter', 'neon_cyber_lab', 'modern_studio'],
    props: ['cloud', 'server_rack', 'satellite', 'padlock'],
    topics: [
      'apa yang terjadi dalam sedetik setelah kamu mengetik google.com',
      'DNS itu buku telepon internet, dan bisa dipalsukan',
      'kenapa website bisa tumbang saat diserbu jutaan permintaan (DDoS)',
      'apa itu cookie dan kenapa iklan terasa seperti menguping',
      'mode incognito bukan anonim: siapa yang masih bisa melihat aktivitasmu',
      'kenapa gembok HTTPS bukan jaminan situs itu aman',
    ],
  },
  {
    category: 'FAKTA HARDWARE',
    places: ['smartphone_lab', 'storage_vault', 'neon_cyber_lab'],
    props: ['chip', 'battery', 'usb_cable', 'server_rack'],
    topics: [
      'kenapa baterai HP cepat rusak kalau selalu dicas sampai 100 persen',
      'kenapa HP panas saat main game dan apa yang terjadi di dalam chip',
      'RAM vs penyimpanan: kenapa HP 8 GB masih bisa lemot',
      'SSD vs HDD: kenapa bedanya terasa banget',
      'kenapa laptop jadi lemot setelah dua tahun padahal bukan karena umur',
      'thermal paste: pasta murah yang bisa menyelamatkan laptop panas',
    ],
  },
  {
    category: 'PRIVASI DIGITAL',
    places: ['modern_studio', 'cyber_cafe', 'neon_cyber_lab'],
    props: ['magnifier', 'cctv_eye', 'padlock', 'phone'],
    topics: [
      'data apa saja yang dikumpulkan aplikasi media sosial tentangmu',
      'metadata foto bisa membocorkan lokasi rumahmu',
      'kenapa menekan terima semua cookie bukan ide bagus',
      'data wajah dari face unlock: disimpan di mana',
      'siapa saja yang bisa melihat riwayat browsermu',
      'kenapa alamat email bisa dipakai untuk melacakmu',
    ],
  },
  {
    category: 'PENIPUAN DIGITAL',
    places: ['cyber_cafe', 'modern_studio', 'smartphone_lab'],
    props: ['qr', 'warning_cone', 'bug_bot', 'cctv_eye'],
    topics: [
      'cara mengenali link phishing dalam tiga detik',
      'QR code palsu di parkiran dan restoran (quishing)',
      'telepon kurir paket yang meminta kode: ini modusnya',
      'pinjol ilegal dan akses kontak yang disalahgunakan',
      'kenapa pesan kamu menang hadiah selalu jebakan',
      'suara palsu buatan AI: orang terdekatmu bisa ditiru dalam hitungan detik',
    ],
  },
  {
    category: 'DUNIA AI',
    places: ['neon_cyber_lab', 'modern_studio', 'cloud_datacenter'],
    props: ['brain_ai', 'chip', 'server_rack', 'cube'],
    topics: [
      'cara kerja chatbot AI: sebenarnya menebak kata berikutnya',
      'kenapa AI bisa ngarang jawaban dengan percaya diri (halusinasi)',
      'cara AI membuat gambar: dari bintik acak menjadi foto',
      'apa yang terjadi dengan data yang kamu curhatkan ke chatbot',
      'bagaimana AI mengenali wajah dalam hitungan milidetik',
      'kenapa cara bertanya mengubah total kualitas jawaban AI',
    ],
  },
  {
    category: 'CLOUD & DATA',
    places: ['cloud_datacenter', 'storage_vault'],
    props: ['cloud', 'server_rack', 'bug_bot', 'padlock'],
    topics: [
      'cloud itu sebenarnya komputer milik orang lain',
      'kenapa file yang sudah dihapus belum benar-benar hilang',
      'aturan backup 3-2-1: sederhana tapi menyelamatkan datamu',
      'apa yang terjadi di pusat data saat listrik padam',
      'sinkronisasi foto otomatis: nyaman tapi ada risikonya',
      'ransomware: file disandera, dan kenapa backup adalah penyelamat',
    ],
  },
  {
    category: 'PASSWORD & AKUN',
    places: ['storage_vault', 'neon_cyber_lab', 'modern_studio'],
    props: ['key', 'padlock', 'warning_cone', 'magnifier'],
    topics: [
      'kenapa password panjang lebih kuat daripada password rumit',
      'cara kerja password manager: satu kunci untuk semua',
      'verifikasi dua langkah: kenapa kode lewat SMS paling lemah',
      'cara mengecek apakah emailmu pernah bocor dalam kebocoran data',
      'passkey: kenapa password mulai ditinggalkan',
      'kenapa memakai password yang sama di banyak akun itu bencana berantai',
    ],
  },
  {
    category: 'TIPS & TRIK',
    places: ['smartphone_lab', 'modern_studio', 'neon_cyber_lab'],
    props: ['cube', 'chip', 'battery', 'usb_cable'],
    topics: [
      'shortcut keyboard yang menghemat berjam-jam',
      'fitur tersembunyi di HP yang jarang disadari',
      'tanda HP terinfeksi malware: baterai boros dan data bocor',
      'cara membersihkan cache tanpa merusak aplikasi',
      'kenapa restart HP seminggu sekali itu bermanfaat',
      'cara membuat internet terasa lebih cepat dengan mengganti DNS',
    ],
  },
  {
    category: 'FAKTA UNIK IT',
    places: ['cloud_datacenter', 'storage_vault', 'neon_cyber_lab'],
    props: ['satellite', 'bug_bot', 'usb_cable', 'chip'],
    topics: [
      'kasus bug nyata pertama yang tercatat: seekor ngengat tersangkut di komputer Mark II tahun 1947',
      'kabel bawah laut yang menyambung internet antar benua',
      'kenapa Starlink bisa membawa internet sampai pelosok',
      'bagaimana GPS tahu posisimu tanpa memakai internet',
      'susunan keyboard QWERTY: mitos dan fakta di baliknya',
      'kenapa kabel USB selalu salah colok di percobaan pertama',
    ],
  },
];

const ARCS = [
  {
    id: 'mitos',
    text: 'ALUR MITOS VS FAKTA: mulai dengan kebiasaan umum yang dikira aman, patahkan dengan bukti teknis di layar, lalu tunjukkan cara kerja aslinya.',
  },
  {
    id: 'serangan',
    text: 'ALUR SIMULASI SERANGAN: mulai dengan skenario kejadian di tempat umum, tunjukkan langkah penyerang/sistem di balik layar, lalu tutup dengan langkah pertahanan.',
  },
  {
    id: 'bedah',
    text: 'ALUR BEDAH MESIN: ikuti apa yang terjadi di dalam server/HP dalam hitungan milidetik, langkah demi langkah, lalu beri kesimpulan praktis.',
  },
  {
    id: 'jebakan',
    text: 'ALUR JEBAKAN SEHARI-HARI: mulai dengan peringatan tentang fitur bawaan HP/laptop, tunjukkan celah tersembunyinya, lalu berikan setelan yang mengatasinya.',
  },
  {
    id: 'detektif',
    text: 'ALUR DETEKTIF: mulai dari gejala yang sering dialami, telusuri petunjuk satu per satu, ungkap penyebab sebenarnya, lalu beri solusinya.',
  },
  {
    id: 'sebelum',
    text: 'ALUR SEBELUM-SESUDAH: tunjukkan kondisi yang berbahaya/lambat/boros, ubah satu setelan, lalu tunjukkan hasil yang jauh lebih baik.',
  },
  {
    id: 'jejak',
    text: 'ALUR JEJAK DATA: ikuti perjalanan satu data/pesan dari awal sampai tujuan, tunjukkan titik rawan di setiap pemberhentian.',
  },
];

const HOOKS = [
  { id: 'tanya', text: 'PERTANYAAN PROVOKATIF singkat yang jawabannya bikin penasaran.' },
  { id: 'fakta', text: 'FAKTA MENGEJUTKAN (tanpa angka karangan) yang berlawanan dengan dugaan orang.' },
  { id: 'peringatan', text: 'PERINGATAN KERAS singkat yang membuat penonton langsung waspada.' },
  { id: 'mitos', text: 'TEBAKAN MITOS: "Kamu pasti percaya ini, padahal..."' },
  { id: 'cerita', text: 'MINI CERITA satu kalimat pendek tentang kejadian sehari-hari yang relatable.' },
  { id: 'salah', text: 'KESALAHAN UMUM: "Hampir semua orang salah di bagian ini..."' },
  { id: 'bayangkan', text: 'SKENARIO BAYANGKAN: "Bayangkan HP kamu tiba-tiba..."' },
  { id: 'kontras', text: 'KONTRAS: hal yang kelihatan sepele tapi ternyata berdampak besar.' },
];

const randItem = (arr) => arr[Math.floor(Math.random() * arr.length)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function pickAvoiding(list, recentIds) {
  const fresh = list.filter((x) => !recentIds.includes(x.id));
  return randItem(fresh.length ? fresh : list);
}

// ============================================================================
// HELPER: PANGGIL GEMINI DENGAN FAILOVER & RETRY PINTAR
// ============================================================================
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const BACKOFF_MS = [0, 5000, 15000, 30000];
const disabledEndpoints = new Set();
const modelCooldown = new Map();

async function callGeminiWithFailover(models, bodyPayload, timeoutMs = 60000) {
  if (GEMINI_KEYS.length === 0) {
    throw new Error('GEMINI_API_KEYS belum diisi di file .env!');
  }

  const totalKeys = GEMINI_KEYS.length;
  const endpoints = [
    {
      id: 'ai-studio',
      url: (m) => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`,
    },
    {
      id: 'vertex',
      url: (m) => `https://aiplatform.googleapis.com/v1/publishers/google/models/${m}:generateContent`,
    },
  ];

  let firstErr = null;
  let lastErr = null;

  for (let round = 0; round < BACKOFF_MS.length; round++) {
    if (BACKOFF_MS[round] > 0) {
      console.warn(
        `⏳ Server Gemini sibuk, menunggu ${BACKOFF_MS[round] / 1000} detik lalu coba lagi (putaran ${round + 1}/${BACKOFF_MS.length})...`
      );
      await sleep(BACKOFF_MS[round]);
    }

    let sawRetryable = false;

    const nowTs = Date.now();
    const readyModels = models.filter((m) => (modelCooldown.get(m) || 0) <= nowTs);
    const sweepModels = readyModels.length ? readyModels : models;
    if (round === 0 && readyModels.length && readyModels.length < models.length) {
      const resting = models.filter((m) => !readyModels.includes(m));
      console.warn(`ℹ️ Model sedang istirahat karena sibuk, dilewati dulu: ${resting.join(', ')}`);
    }

    for (const ep of endpoints) {
      if (disabledEndpoints.has(ep.id)) continue;

      for (const modelName of sweepModels) {
        if (disabledEndpoints.has(ep.id)) break;

        let overloadFails = 0;
        let overloadMs = 0;

        for (let attempt = 0; attempt < totalKeys; attempt++) {
          const keyIndex = (keyCursor + attempt) % totalKeys;
          const apiKey = GEMINI_KEYS[keyIndex];

          try {
            const res = await fetch(ep.url(modelName), {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': apiKey,
              },
              signal: AbortSignal.timeout(timeoutMs),
              body: JSON.stringify(bodyPayload),
            });

            if (!res.ok) {
              const errText = await res.text();
              const e = new Error(`HTTP ${res.status}: ${errText}`);
              e.status = res.status;
              throw e;
            }

            const data = await res.json();
            keyCursor = (keyIndex + 1) % totalKeys;
            modelCooldown.delete(modelName);
            if (modelName !== models[0]) console.warn(`ℹ️ Memakai model cadangan: ${modelName}`);
            return data;
          } catch (err) {
            lastErr = err;
            if (!firstErr) firstErr = err;

            if (err.status === 403 && /SERVICE_DISABLED/i.test(err.message)) {
              disabledEndpoints.add(ep.id);
              console.warn(`ℹ️ Jalur "${ep.id}" belum aktif di project ini, dilewati.`);
              break;
            }

            if (err.status === undefined || RETRYABLE_STATUS.has(err.status)) sawRetryable = true;
            if (err.status === 503 || err.status === 429) {
              overloadFails++;
              overloadMs = err.status === 429 ? 10 * 60 * 1000 : 3 * 60 * 1000;
            }

            console.warn(
              `⚠️ [${ep.id}/${modelName}] Gagal (${String(err.message).replace(/\s+/g, ' ').slice(0, 95)}...)`
            );
            const keyProblem = /API_KEY_INVALID|API key not valid|API key expired|API key not found/i.test(err.message);
            if ((err.status === 400 || err.status === 404) && !keyProblem) break;
          }
        }

        if (overloadFails >= totalKeys && overloadMs > 0) {
          modelCooldown.set(modelName, Date.now() + overloadMs);
        }
      }
    }

    if (!sawRetryable) break;
  }

  throw firstErr || lastErr || new Error('Semua endpoint & model Gemini gagal merespons.');
}

// ============================================================================
// 2. RIWAYAT (ANTI-DUPLIKAT) & ANTRIAN UPLOAD TERTUNDA
// ============================================================================
function loadJson(file, fallback) {
  try {
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (_) {}
  return fallback;
}

function loadHistory() {
  const list = loadJson(HISTORY_PATH, []);
  return Array.isArray(list) ? list : [];
}

function saveHistory(entry) {
  const list = loadHistory();
  list.push({ ...entry, createdAt: new Date().toISOString() });
  fs.writeFileSync(HISTORY_PATH, JSON.stringify(list.slice(-300), null, 2));
}

function loadPending() {
  return loadJson(PENDING_PATH, []);
}

function savePending(list) {
  fs.writeFileSync(PENDING_PATH, JSON.stringify(list, null, 2));
}

// ============================================================================
// 3. PEMILIHAN TOPIK & RENCANA ADEGAN (ANTI-MONOTON)
// ============================================================================
// ----------------------------------------------------------------------------
// ANTI-DUPLIKAT: baca judul video yang SUDAH ada di channel YouTube, lalu hindari topik/pembahasan yang sama
// ----------------------------------------------------------------------------
const STOP_ID = new Set('yang dan atau dengan untuk pada dari ini itu kita kamu anda saya akan bisa lebih sudah belum tidak bukan jangan cara kenapa mengapa apa bagaimana kok sih nih tapi juga saat bila kalau karena agar supaya ternyata awas bahaya tips trik wajib harus cuma hanya setiap semua banyak sangat paling dalam oleh tentang antara setelah sebelum video shorts'.split(' '));
function topicStems(text) {
  const clean = String(text || '').toLowerCase().replace(/#\S+/g, ' ').replace(/[^a-z0-9 ]/g, ' ');
  const out = new Set();
  for (const w of clean.split(/\s+/)) {
    if (w.length < 4 || STOP_ID.has(w)) continue;
    out.add(w.slice(0, 5));
  }
  return out;
}
function sharedStems(a, b) {
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n;
}
let _titleCache = { at: 0, titles: [] };
let CHANNEL_WINNERS = []; // [{title, views}] views tertinggi di channel ini
async function fetchChannelTitles() {
  if (Date.now() - _titleCache.at < 10 * 60 * 1000 && _titleCache.titles.length) return _titleCache.titles;
  try {
    const auth = buildOAuthClient(YT_TOKEN_PATH);
    if (!auth) return _titleCache.titles;
    const youtube = google.youtube({ version: 'v3', auth });
    const ch = await youtube.channels.list({ part: 'contentDetails', mine: true });
    const uploads = ch.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
    if (!uploads) return _titleCache.titles;
    const titles = [];
    const idByTitle = [];
    let token;
    for (let page = 0; page < 4; page++) {
      const r = await youtube.playlistItems.list({ part: 'snippet,contentDetails', playlistId: uploads, maxResults: 50, pageToken: token });
      (r.data.items || []).forEach((i) => {
        if (i.snippet?.title) { titles.push(i.snippet.title); if (i.contentDetails?.videoId) idByTitle.push({ id: i.contentDetails.videoId, title: i.snippet.title }); }
      });
      token = r.data.nextPageToken;
      if (!token) break;
    }
    try {
      const stats = [];
      for (let i = 0; i < idByTitle.length; i += 50) {
        const chunk = idByTitle.slice(i, i + 50);
        const v = await youtube.videos.list({ part: 'statistics', id: chunk.map((x) => x.id).join(',') });
        (v.data.items || []).forEach((it) => {
          const t = chunk.find((x) => x.id === it.id);
          if (t) stats.push({ title: t.title, views: Number(it.statistics?.viewCount || 0) });
        });
      }
      CHANNEL_WINNERS = stats.filter((x) => x.views > 0).sort((a, b) => b.views - a.views).slice(0, 3);
      if (CHANNEL_WINNERS.length) console.log(`   🏆 Konsep terbaik channel: ${CHANNEL_WINNERS.map((w) => `${w.views} views`).join(', ')} (jadi acuan topik & gaya).`);
    } catch (_) { /* statistik gagal: abaikan, pakai topik acak */ }
    _titleCache = { at: Date.now(), titles };
    console.log(`   🔎 Memindai channel: ${titles.length} video ditemukan, topik yang sama akan dihindari.`);
    return titles;
  } catch (err) {
    console.warn(`   ⚠️ Pindai channel YouTube gagal (${String(err.message).slice(0, 80)}), memakai riwayat lokal saja.`);
    return _titleCache.titles;
  }
}

function pickTopic(history, existingTitles = [], winners = []) {
  const lastIdx = new Map();
  history.forEach((h, i) => {
    if (h.topic) lastIdx.set(h.topic, i);
  });
  const recentCats = history.slice(-3).map((h) => h.category);
  const recentPlaces = history.slice(-2).map((h) => h.place);

  const all = [];
  for (const cat of TOPIC_BANK) {
    for (const topic of cat.topics) {
      all.push({ cat, topic, idx: lastIdx.has(topic) ? lastIdx.get(topic) : -1 });
    }
  }

  const titleStems = existingTitles.map(topicStems);
  const notOnChannel = (x) => {
    const ts = topicStems(x.topic);
    return !titleStems.some((st) => sharedStems(ts, st) >= 2);
  };
  let pool = all.filter((x) => x.idx === -1 && notOnChannel(x));
  if (pool.length === 0) pool = all.filter((x) => x.idx === -1);
  if (pool.length === 0) {
    pool = [...all].sort((a, b) => a.idx - b.idx).slice(0, 15);
  }
  const fresh = pool.filter((x) => !recentCats.includes(x.cat.category));
  let pick = randItem(fresh.length ? fresh : pool);
  // Ikuti pemenang: ~60% kali, pilih kategori yang paling mirip dengan video ber-views tertinggi (video itu bilang: gandakan yang berhasil).
  const WINNER_BIAS = Number(process.env.WINNER_BIAS ?? 0.6);
  if (winners.length && Math.random() < WINNER_BIAS) {
    const wStems = winners.map((w) => topicStems(w.title));
    const catScore = new Map();
    for (const c of TOPIC_BANK) {
      const cs = topicStems(`${c.category} ${c.topics.join(' ')}`);
      catScore.set(c.category, wStems.reduce((a, st, i) => a + sharedStems(cs, st) * (winners.length - i), 0));
    }
    const ranked = pool.filter((x) => catScore.get(x.cat.category) > 0).sort((a, b) => catScore.get(b.cat.category) - catScore.get(a.cat.category));
    if (ranked.length) {
      const bestCat = ranked[0].cat.category;
      const sameCat = ranked.filter((x) => x.cat.category === bestCat && !recentCats.slice(-1).includes(x.cat.category));
      pick = randItem(sameCat.length ? sameCat : ranked.filter((x) => x.cat.category === bestCat));
      pick.fromWinner = true;
    }
  }

  const placeCandidates = pick.cat.places.filter((p) => !recentPlaces.includes(p));
  const chosenPlace = randItem(placeCandidates.length ? placeCandidates : pick.cat.places);

  return {
    fromWinner: !!pick.fromWinner,
    category: pick.cat.category,
    topic: pick.topic,
    place: chosenPlace,
    propsPool: pick.cat.props,
    defaultProp: pick.cat.props[0],
  };
}

function buildPlan(n, history = loadHistory()) {
  const total = Math.max(4, n);
  const midCount = total - 2;
  const recentSeqs = history.slice(-4).map((h) => h.actionSeq).filter(Boolean);

  let actions = [];
  for (let attempt = 0; attempt < 40; attempt++) {
    const mid = [];
    for (let i = 0; i < midCount; i++) {
      mid.push(randItem(MIDDLE_ACTIONS.filter((a) => a !== mid[i - 1])));
    }
    actions = ['intro_hook', ...mid, 'outro_cta'];
    if (new Set(mid).size >= Math.min(3, midCount) && !recentSeqs.includes(actions.join('>'))) break;
  }

  const stages = [];
  const shots = [];
  actions.forEach((action, i) => {
    const prefer = STAGE_PREF[action].filter((s) => s !== stages[i - 1]);
    const pool = prefer.length ? prefer : VALID_STAGES.filter((s) => s !== stages[i - 1]);
    stages.push(randItem(pool));

    if (action === 'outro_cta') {
      shots.push('standard');
    } else {
      const shotPool = VALID_SHOTS.filter(
        (s) => s !== shots[i - 1] && (i !== 0 || s === 'standard' || s === 'close_up')
      );
      shots.push(randItem(shotPool));
    }
  });

  return actions.map((action, i) => ({ action, stage: stages[i], shot: shots[i] }));
}

// ============================================================================
// 4. GENERATE NASKAH & STORYBOARD VIA GEMINI (+ GUARD DURASI <= 37 DETIK)
// ============================================================================
function extractJson(rawText) {
  const cleaned = String(rawText)
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  return JSON.parse(cleaned);
}

function fitTagsLimit(tags, maxChars = 450) {
  const result = [];
  let used = 0;
  for (const raw of tags) {
    const tag = String(raw || '').replace(/^#/, '').trim();
    if (!tag) continue;
    if (result.some((t) => t.toLowerCase() === tag.toLowerCase())) continue;
    const cost = tag.length + (result.length > 0 ? 1 : 0);
    if (used + cost > maxChars) break;
    result.push(tag);
    used += cost;
  }
  return result;
}

function sanitizeStory(parsed, plan, topicPick) {
  if (!parsed || !Array.isArray(parsed.scenes)) {
    throw new Error('Format scenes dari Gemini tidak valid.');
  }

  const base = parsed.scenes
    .filter((s) => s && typeof s.phonetic === 'string' && s.phonetic.trim().length > 0)
    .slice(0, 7);
  if (base.length < 4) throw new Error('Scenes dari Gemini terlalu sedikit (minimal 4).');

  const totalWords = base.reduce(
    (sum, s) => sum + s.phonetic.trim().split(/\s+/).filter(Boolean).length,
    0
  );
  if (totalWords > wordRange().max) {
    throw new Error(`Naskah terlalu panjang (${totalWords} kata > ${wordRange().max}), melebihi batas durasi.`);
  }
  if (totalWords < wordRange().min) {
    throw new Error(`Naskah terlalu pendek (${totalWords} kata < ${wordRange().min}), durasi tidak akan mencapai target.`);
  }

  const finalPlan = base.length === plan.length ? plan : buildPlan(base.length);
  const categoryProps = Array.isArray(topicPick.propsPool) && topicPick.propsPool.length
    ? topicPick.propsPool
    : [topicPick.defaultProp];

  let prevProp = '';
  const scenes = base.map((s, i) => {
    const p = finalPlan[i];
    const isEdge = p.action === 'intro_hook' || p.action === 'outro_cta';

    let ui = null;
    if (!isEdge && s.ui && VALID_UI_TYPES.includes(s.ui.type)) {
      const items = Array.isArray(s.ui.items)
        ? s.ui.items.map((x) => String(x).trim()).filter(Boolean).slice(0, 6)
        : [];
      if (items.length > 0) {
        ui = { type: s.ui.type, title: String(s.ui.title || '').slice(0, 40), items };
      }
    }

    const phonetic = s.phonetic.trim();
    const subtitle = String(s.subtitle || phonetic).trim();
    let highlight = String(s.highlight || '').trim();
    if (highlight && !subtitle.toLowerCase().includes(highlight.toLowerCase())) highlight = '';

    let prop =
      p.action === 'shield_protect'
        ? 'shield'
        : VALID_PROPS.includes(s.prop)
          ? s.prop
          : categoryProps[i % categoryProps.length];

    if (p.action !== 'shield_protect' && !isEdge) {
      const byText = matchPropByText(`${phonetic} ${subtitle}`, prevProp);
      if (byText) prop = byText;
    }

    if (prop === prevProp) {
      const altPool = [...categoryProps, ...VALID_PROPS].filter((item) => item !== prevProp);
      prop = randItem(altPool);
    }
    prevProp = prop;

    return {
      action: p.action,
      stage: p.stage,
      shot: p.shot,
      prop,
      timeBadge: String(s.timeBadge || '').slice(0, 30),
      phonetic,
      subtitle,
      highlight,
      emotion: String(s.emosi || '').toLowerCase().trim(),
      ui,
    };
  });

  let title = String(parsed.youtubeTitle || `${topicPick.topic} #Shorts`).trim();
  if (!/#shorts/i.test(title) && title.length <= 92) title = `${title} #Shorts`;
  title = title.slice(0, 100);

  let ytDescription = String(parsed.ytDescription || '').trim();
  if (!/infinite it/i.test(ytDescription)) {
    ytDescription = `${ytDescription}\n\nFollow INFINITE IT untuk edukasi teknologi dan keamanan digital singkat setiap hari!`.trim();
  }
  if (!/#shorts/i.test(ytDescription)) {
    ytDescription = `${ytDescription}\n\n#Shorts #InfiniteIT #EdukasiTeknologi`.trim();
  }

  const rawTags = Array.isArray(parsed.ytTags) ? parsed.ytTags : [];
  const ytTags = fitTagsLimit([...rawTags, 'infinite it', 'edukasi teknologi', 'shorts teknologi'], 450);

  return {
    topicBadge: String(parsed.topicBadge || topicPick.category).toUpperCase().slice(0, 28),
    youtubeTitle: title,
    ytDescription,
    ytTags,
    firstComment: String(parsed.firstComment || '').trim(),
    hookText: String(parsed.hookText || '').toUpperCase().slice(0, 36),
    thumbTitle: String(parsed.thumbTitle || parsed.hookText || '').toUpperCase().replace(/["\n]/g, ' ').trim().slice(0, 26),
    thumbRibbon: String(parsed.thumbRibbon || '').toUpperCase().replace(/["\n]/g, ' ').trim().slice(0, 28),
    thumbVisual: String(parsed.thumbVisual || '').replace(/["\n]/g, ' ').trim().slice(0, 220),
    place: VALID_PLACES.includes(topicPick.place) ? topicPick.place : 'modern_studio',
    outroTitle: String(parsed.outroTitle || 'Simpan Video Ini Biar Gak Salah Paham Lagi!').slice(0, 60),
    outroDesc: String(parsed.outroDesc || 'Follow INFINITE IT untuk edukasi teknologi singkat.').slice(0, 140),
    scenes,
    actionSeq: scenes.map((s) => s.action).join('>'),
    stageSeq: scenes.map((s) => s.stage).join('>'),
  };
}

function buildPrompt({ topicPick, arc, hookStyle, recentHooks, plan, existingTitles = [] }) {
  const sceneSpec = plan
    .map((p, i) => `  ${i + 1}. [${p.action}] ${ACTION_HINTS[p.action]}`)
    .join('\n');

  const recommendedProps = (topicPick.propsPool || VALID_PROPS).join(', ');

  return `Kamu adalah kreator konten edukasi teknologi viral untuk channel Shorts "INFINITE IT".
Buat 1 paket video edukasi IT PENDEK dan PADAT berdurasi sekitar ${Math.round(VOICE_GOAL_SEC)} detik (sekitar ${targetWords() - 3}-${targetWords() + 3} kata; boleh lebih panjang sampai ${Math.round(targetWords() * 1.6)} kata kalau materinya butuh, yang penting pembahasan TUNTAS dan tidak menggantung), bahasa Indonesia santai dan akrab ("kamu", "gak", "ternyata", "ibaratnya"), mudah dipahami orang awam.

TOPIK WAJIB: ${topicPick.topic}
KATEGORI: ${topicPick.category}

ALUR CERITA: ${arc.text}
GAYA HOOK ADEGAN 1: ${hookStyle.text}
Hook adegan 1 maksimal 13 kata dan harus langsung membuat penasaran.
JANGAN memakai pembuka yang mirip dengan video lama ini: [${recentHooks.join(' | ') || 'belum ada'}]
Judul video yang SUDAH ada di channel (jangan membahas topik, contoh, atau sudut pandang yang sama; cari sisi BARU): [${existingTitles.slice(0, 70).map((t) => String(t).replace(/#\S+/g, '').trim()).join(' | ') || 'belum ada'}]

STRUKTUR ${plan.length} ADEGAN (jenis & urutan ditentukan sistem; narasi tiap adegan harus cocok dengan maknanya):
${sceneSpec}

ATURAN KONTEN (ringkas, cepat, punchy):
- Tiap kalimat ${Math.max(7, Math.round(targetWords() / plan.length))}-${Math.max(9, Math.round(targetWords() / plan.length) + 2)} kata, langsung ke inti tanpa basa-basi. Total sekitar ${targetWords() - 3}-${targetWords() + 3} kata, boleh lebih bila perlu agar penjelasan selesai sampai kesimpulan.
- Tiap adegan membawa SATU fakta baru, jangan mengulang adegan sebelumnya.
- Fakta harus akurat. Jangan mengarang angka atau statistik. Jangan mengajarkan cara menyerang atau meretas orang lain.
- Adegan terakhir berupa PERTANYAAN singkat ajakan berkomentar yang nyambung dengan hook agar video terasa berputar (loop).

ATURAN JSON OUTPUT:
- "topicBadge": kategori singkat 2-3 kata huruf kapital.
- Akurasi: jangan menulis klaim mutlak ("pertama di dunia", "satu-satunya", angka pasti) kecuali benar-benar terbukti; pakai kata aman seperti "salah satu", "tercatat", "sekitar".
- "youtubeTitle": judul Shorts yang menarik + 2 hashtag relevan + #Shorts (maksimal 95 karakter).
- "ytDescription": 2 paragraf singkat penjelasan edukatif topik (3-4 kalimat), ditutup ajakan follow INFINITE IT dan 8-10 hashtag relevan termasuk #Shorts #InfiniteIT.
- "ytTags": 10-12 kata kunci pencarian SEO YouTube yang relevan (array string, tanpa tanda #).
- "hookText": 2-4 kata KAPITAL besar di layar pada 2 detik pertama (contoh: "JANGAN CAS DI SINI!").
- "firstComment": 1 kalimat pertanyaan komentar pertama yang memancing diskusi penonton.
- "outroTitle": pertanyaan/ajakan singkat untuk kartu penutup (maksimal 55 karakter).
- "outroDesc": 1 kalimat singkat ajakan follow akun INFINITE IT.
- "scenes": array tepat ${plan.length} objek, urut sesuai struktur di atas. Jangan menulis action/stage (ditentukan sistem). Tiap objek:
  - "timeBadge": badge singkat 2-4 kata (contoh: "JALUR DATA TERSEMBUNYI").
  - "phonetic": kalimat voiceover (sesuai panjang kalimat di atas). Istilah Inggris WAJIB ditulis ejaan fonetik Indonesia pakai spasi tanpa tanda hubung agar dibaca natural oleh TTS (contoh: "QR code" -> "kyu ar kod", "USB" -> "yu es bi", "OTP" -> "oh te pe", "malware" -> "malwer", "phishing" -> "fising", "file" -> "fail", "save" -> "seiv", "server" -> "serfer", "cloud" -> "klaud", "browser" -> "brauser", "AI" -> "ei ai").
  - Gaya "phonetic": bahasa lisan kreator konten, kalimat pendek dan punchy. Pakai tanda baca ekspresif (?, !, "...") dan kata lisan seperti "nah", "eh", "loh", "ternyata" secukupnya agar suara terdengar hidup. Adegan pertama harus langsung menarik perhatian.
  - "emosi": salah satu dari penasaran, kaget, serius, semangat, santai (nada suara adegan ini).
  - "subtitle": kalimat yang sama dengan "phonetic" tetapi memakai ejaan baku & istilah teknis rapi untuk teks layar.
  - "highlight": 1-3 kata paling penting yang PERSIS ada di "subtitle" (akan diwarnai kuning).
  - "prop": benda 3D yang berbeda-beda tiap adegan! Utamakan variasi dari [${recommendedProps}] atau pilih dari: ${VALID_PROPS.join(', ')}.
  - "ui": null untuk adegan pertama dan terakhir. Untuk adegan tengah, beri kartu UI di 2-3 adegan (sisanya null), format:
    { "type": "terminal" | "log" | "metric" | "status", "title": "JUDUL KARTU", "items": ["item 1", "item 2"] }
    Type "terminal": item perintah pendek realistis (maks 26 karakter). Type "log": item "LABEL: nilai". Type "metric": item memuat persen sebagai ILUSTRASI (bukan statistik asli), contoh "RISIKO: 92%", dan judul kartu wajib memuat kata "ILUSTRASI" (contoh "RISIKO (ILUSTRASI)"). Jangan mengarang angka statistik seolah-olah data resmi. Variasikan type antar adegan.

Kembalikan HANYA JSON murni sesuai struktur di atas tanpa markdown.`;
}


// ============================================================================
// 4B. MODE CERITA SINEMATIK (banyak karakter, banyak lokasi, ide bisnis)
// ============================================================================
const STORY_MODE = String(process.env.STORY_MODE || 'true').toLowerCase() !== 'false';
const STORY_WORDS_MIN = Number(process.env.STORY_WORDS_MIN) || 72; // ~72-98 kata = sekitar 33-40 detik suara
const STORY_WORDS_MAX = Number(process.env.STORY_WORDS_MAX) || 98;
const CAST_CATALOG = {
  host: 'Kak Infi, pemandu channel (hoodie biru, rambut keriting) - penjelas/ahli yang menerangkan cara kerja & solusi',
  ibu: 'Ibu rumah tangga (daster pink)',
  ibu_hijab: 'Ibu berhijab ungu, bisa pengusaha rumahan/pembeli online',
  bapak: 'Bapak-bapak berkumis (kaos abu)',
  kakek: 'Kakek berpeci & berjanggut putih',
  nenek: 'Nenek berkacamata (kebaya hijau)',
  anak: 'Anak kecil perempuan (kaos kuning)',
  remaja_cewek: 'Remaja perempuan rambut panjang (hoodie tosca)',
  remaja_cowok: 'Remaja laki-laki bertopi merah (hoodie oranye)',
  bos: 'Bos/atasan berjas & dasi merah',
  karyawan: 'Karyawan kantor berkemeja putih',
  pedagang: 'Pemilik warung/toko (celemek merah, topi hijau)',
  kurir: 'Kurir paket (jaket & helm oranye)',
  hacker: 'Peretas/penjahat siber (hoodie hitam, kacamata gelap)',
  penipu: 'Penipu (topi hitam, kacamata gelap, dasi kuning)',
  polisi: 'Petugas polisi',
  cs: 'Customer service/petugas bank (blazer biru)',
  dewi: 'Dewi (CEWEK, rambut kuncir cokelat kemerahan, hoodie merah muda) - anak muda enerjik/pelaku UMKM',
  rara: 'Rara (CEWEK, rambut panjang hitam, kacamata, dress hijau limau) - mahasiswi/pembeli online yang kritis',
  maya: 'Maya (CEWEK, rambut sanggul, kacamata, blazer indigo + tanda pengenal) - analis/staf profesional',
  nadia: 'Nadia (CEWEK, hijab pink, kacamata, atasan tosca) - guru/pengusaha online',
  putri: 'Putri (CEWEK, topi kuning, hoodie ungu, kulit sawo matang) - remaja gaul/gamer',
  budi: 'Budi (COWOK, botak berjanggut, kaos hijau) - tetangga/korban yang polos',
  raka: 'Raka (COWOK, rambut jabrik, jaket merah) - mahasiswa/anak muda impulsif',
  bima: 'Bima (COWOK, tubuh besar, kumis, kaos putih strip merah) - pemilik usaha/bapak tegas',
  dimas: 'Dimas (COWOK, kacamata, kemeja ungu + tanda pengenal) - staf IT/teman yang paham teknologi',
  eko: 'Eko (COWOK, peci hitam, kumis, baju batik cokelat) - warga/pedagang tradisional',
};
// ---------------------------------------------------------------------------
// PROFIL KARAKTER: gender, suara Gemini, sifat, ekspresi bawaan, gaya bicara.
// Kak Infi (host) memakai TTS_VOICE (default Puck). Karakter lain TIDAK BOLEH memakai suara itu,
// dan karakter cewek hanya boleh memakai suara cewek.
// ---------------------------------------------------------------------------
const VOICES_FEMALE = ['Sulafat', 'Vindemiatrix', 'Gacrux', 'Leda', 'Aoede', 'Despina', 'Laomedeia', 'Autonoe', 'Kore', 'Callirrhoe', 'Pulcherrima', 'Zephyr', 'Erinome', 'Achernar'];
const VOICES_MALE = ['Puck', 'Charon', 'Algenib', 'Fenrir', 'Orus', 'Iapetus', 'Rasalgethi', 'Umbriel', 'Alnilam', 'Enceladus', 'Schedar', 'Sadaltager', 'Achird', 'Zubenelgenubi', 'Sadachbia', 'Algieba'];
const genderOfVoice = (v) => (VOICES_FEMALE.includes(v) ? 'f' : VOICES_MALE.includes(v) ? 'm' : '?');
const ROLE_PROFILE = {
  host: { g: 'm', voice: null, trait: 'ceria', emo: 'senang', pose: 'stand_explain', emote: 'idea', style: 'ramah, menjelaskan pakai analogi sehari-hari, kalimat sedang, penghubung "nah", "jadi gini"' },
  ibu: { g: 'f', voice: 'Sulafat', trait: 'cerewet', emo: 'khawatir', pose: 'hands_hips', emote: 'sweat', style: 'cerewet, kalimat panjang berantai, "aduh", "ya ampun", "gimana sih ini"' },
  ibu_hijab: { g: 'f', voice: 'Vindemiatrix', trait: 'sabar', emo: 'netral', pose: 'stand_explain', emote: 'question', style: 'lembut dan sopan, "Alhamdulillah", "Masya Allah", kalimat sedang' },
  bapak: { g: 'm', voice: 'Charon', trait: 'tegas', emo: 'netral', pose: 'hands_hips', emote: 'anger', style: 'singkat dan berat, "Hmm", "Wah gawat", "Sini bapak lihat"' },
  kakek: { g: 'm', voice: 'Algenib', trait: 'sabar', emo: 'netral', pose: 'stand_explain', emote: 'question', style: 'pelan bertutur, "dulu zaman kakek", "nak", sedikit terkekeh' },
  nenek: { g: 'f', voice: 'Gacrux', trait: 'polos', emo: 'bingung', pose: 'think', emote: 'question', style: 'polos, sering salah paham istilah teknologi, "duh", "apa itu, nak?"' },
  anak: { g: 'f', voice: 'Leda', trait: 'ceria', emo: 'semangat', pose: 'cheer', emote: 'sparkle', style: 'polos dan penasaran, kalimat pendek, banyak "kenapa?", "kok bisa?"' },
  remaja_cewek: { g: 'f', voice: 'Aoede', trait: 'ceria', emo: 'senang', pose: 'hold_phone', emote: 'heart', style: 'gaul kekinian, "serius deh", "gila sih", kalimat pendek, nada naik' },
  remaja_cowok: { g: 'm', voice: 'Fenrir', trait: 'impulsif', emo: 'semangat', pose: 'cheer', emote: 'sparkle', style: 'heboh, "wih", "gokil", "bro", potongan kalimat pendek' },
  bos: { g: 'm', voice: 'Orus', trait: 'tegas', emo: 'marah', pose: 'hands_hips', emote: 'anger', style: 'formal dan memerintah, "Saya tidak mau tahu", kalimat pendek' },
  karyawan: { g: 'm', voice: 'Iapetus', trait: 'sabar', emo: 'khawatir', pose: 'stand_explain', emote: 'sweat', style: 'sopan dan formal, "Baik, Pak", "Mohon maaf", sedikit gugup' },
  pedagang: { g: 'm', voice: 'Rasalgethi', trait: 'cerewet', emo: 'senang', pose: 'present', emote: 'coin', style: 'ramah logat pasar, "Ayo ayo", "Mas, Mbak", banyak kata sapaan' },
  kurir: { g: 'm', voice: 'Umbriel', trait: 'santai', emo: 'netral', pose: 'stand_explain', emote: null, style: 'santai dan singkat, "Paket!", "Siap kak", tanpa basa-basi' },
  hacker: { g: 'm', voice: 'Alnilam', trait: 'licik', emo: 'licik', pose: 'hands_hips', emote: 'anger', style: 'dingin dan sinis, pelan, "Heh", "terlalu mudah", kalimat pendek' },
  penipu: { g: 'm', voice: 'Enceladus', trait: 'licik', emo: 'licik', pose: 'hands_hips', emote: 'coin', style: 'manis membujuk setengah berbisik, "Tenang aja", "Cepat ya, sebelum hangus"' },
  polisi: { g: 'm', voice: 'Schedar', trait: 'tegas', emo: 'netral', pose: 'stand_explain', emote: null, style: 'formal lugas, "Bapak/Ibu", "mohon tenang", urut dan jelas' },
  cs: { g: 'f', voice: 'Despina', trait: 'sabar', emo: 'senang', pose: 'stand_explain', emote: null, style: 'sopan baku, "Dengan senang hati", "Ada yang bisa kami bantu?"' },
  dewi: { g: 'f', voice: 'Laomedeia', trait: 'impulsif', emo: 'semangat', pose: 'cheer', emote: 'sparkle', style: 'cepat dan antusias, "serius?!", "gas", kalimat pendek beruntun' },
  rara: { g: 'f', voice: 'Autonoe', trait: 'kritis', emo: 'curiga', pose: 'think', emote: 'question', style: 'banyak bertanya, "tapi kok bisa?", "buktinya mana?", kalimat tanya' },
  maya: { g: 'f', voice: 'Kore', trait: 'serius', emo: 'netral', pose: 'stand_explain', emote: null, style: 'rapi dan berdata, "secara teknis", kalimat jelas dan tertata' },
  nadia: { g: 'f', voice: 'Callirrhoe', trait: 'sabar', emo: 'senang', pose: 'present', emote: 'idea', style: 'lembut seperti guru, "pelan-pelan ya", menjelaskan bertahap' },
  putri: { g: 'f', voice: 'Pulcherrima', trait: 'santai', emo: 'netral', pose: 'hold_phone', emote: null, style: 'santai gaul, "btw", "lowkey", "yaudah", nada datar enak' },
  budi: { g: 'm', voice: 'Sadaltager', trait: 'polos', emo: 'bingung', pose: 'think', emote: 'question', style: 'polos, "hah? kok bisa?", "ooh gitu", kalimat sangat pendek' },
  raka: { g: 'm', voice: 'Achird', trait: 'panikan', emo: 'takut', pose: 'panic', emote: 'sweat', style: 'panik dan terputus-putus, "waduh!", "gimana nih!", banyak tanda seru' },
  bima: { g: 'm', voice: 'Zubenelgenubi', trait: 'tegas', emo: 'netral', pose: 'hands_hips', emote: null, style: 'berat dan mantap, "dengar", "saya sudah lama begini", ritme pelan' },
  dimas: { g: 'm', voice: 'Sadachbia', trait: 'skeptis', emo: 'curiga', pose: 'think', emote: 'question', style: 'datar dan cerdas, "hmm, secara teknis", "coba cek dulu", ragu pada klaim' },
  eko: { g: 'm', voice: 'Algieba', trait: 'santai', emo: 'senang', pose: 'stand_explain', emote: null, style: 'santai logat Jawa ringan, "lho", "wong", "ya wis", ritme lambat' },
};
const VOICE_BY_ROLE = Object.fromEntries(Object.entries(ROLE_PROFILE).filter(([, v]) => v.voice).map(([k, v]) => [k, v.voice]));
const VOICE_MULTI = String(process.env.VOICE_MULTI || 'true').toLowerCase() !== 'false';
const genderOfRole = (role) => (ROLE_PROFILE[role] ? ROLE_PROFILE[role].g : 'm');
function voiceForSpeaker(role) {
  if (!VOICE_MULTI || !role || role === 'host' || role === 'narator') return TTS_VOICE;
  const prof = ROLE_PROFILE[role];
  if (!prof) return TTS_VOICE;
  return prof.voice || (prof.g === 'f' ? VOICES_FEMALE[0] : VOICES_MALE[1]);
}
// Rencana suara satu video: setiap tokoh unik, sesuai gender, tidak ada yang memakai suara host.
function assignVideoVoices(roles) {
  const plan = { host: TTS_VOICE, narator: TTS_VOICE };
  const used = new Set([TTS_VOICE]);
  const fixes = [];
  const spare = (g) => (g === 'f' ? VOICES_FEMALE : VOICES_MALE).filter((v) => !used.has(v) && v !== TTS_VOICE);
  [...new Set(roles)].filter((r) => r !== 'host' && r !== 'narator').forEach((role) => {
    const g = genderOfRole(role);
    let v = voiceForSpeaker(role);
    if (genderOfVoice(v) !== g) { fixes.push(`${role}: suara ${v} salah gender`); v = null; }
    else if (used.has(v)) { fixes.push(`${role}: suara ${v} bentrok`); v = null; }
    if (!v) v = spare(g)[0];
    if (!v) throw new Error(`Tidak ada suara ${g === 'f' ? 'cewek' : 'cowok'} tersisa untuk ${role}`);
    plan[role] = v;
    used.add(v);
  });
  return { plan, fixes };
}
function validateVoicePlan(plan) {
  const errs = [];
  const seen = new Map();
  Object.entries(plan).forEach(([role, v]) => {
    if (role === 'host' || role === 'narator') return;
    if (genderOfRole(role) === 'f' && (genderOfVoice(v) !== 'f' || v === TTS_VOICE)) errs.push(`${role} (cewek) memakai suara ${v}`);
    if (genderOfRole(role) === 'm' && genderOfVoice(v) === 'f') errs.push(`${role} (cowok) memakai suara cewek ${v}`);
    if (v === TTS_VOICE) errs.push(`${role} memakai suara host (${v})`);
    if (seen.has(v)) errs.push(`${role} dan ${seen.get(v)} sama-sama ${v}`);
    seen.set(v, role);
  });
  return errs;
}
const CAST_ROLES = Object.keys(CAST_CATALOG);
const STORY_SETS = {
  ruang_tamu: 'ruang tamu rumah (sofa, TV, tanaman)',
  kamar: 'kamar tidur + meja belajar/komputer',
  warung: 'warung/toko kelontong (etalase, kasir, QRIS, tenda)',
  kantor: 'kantor (meja, monitor, papan tulis)',
  jalan: 'jalan raya & gedung (motor, lampu jalan)',
  rumah_luar: 'halaman depan rumah (rumah, pagar, pohon)',
  kafe: 'kafe (bar kopi, lampu gantung, meja)',
  toko_online: 'gudang toko online (rak paket, meja packing, ring light)',
  atm: 'bilik ATM/bank',
  taman: 'taman kota (bangku, pohon, kupu-kupu)',
  pantai: 'pantai Bali (laut, pohon kelapa, payung)',
  rooftop_malam: 'atap gedung malam hari (gemerlap kota, lampu neon)',
  pasar: 'pasar tradisional (lapak buah, tenda warna-warni)',
  kelas: 'ruang kelas/pelatihan (papan tulis, bangku, globe)',
  sawah: 'sawah terasering & gunung (pondok, burung)',
  hutan_sungai: 'hutan & sungai berbatu (pohon pinus/bulat, bukit hijau, sungai mengalir, bunga)',
  studio: 'studio polos (untuk penjelasan inti)',
};
const STORY_POSES = ['stand_explain', 'point_side', 'present', 'think', 'hold_phone', 'cheer', 'shocked_alert', 'thumbs_up', 'wave', 'sad', 'angry', 'panic', 'hands_hips', 'sit_typing'];
const STORY_EMOTIONS = ['netral', 'senang', 'bangga', 'kaget', 'takut', 'marah', 'sedih', 'bingung', 'curiga', 'khawatir', 'licik', 'cinta', 'ide', 'semangat', 'lega', 'kaya'];
const STORY_EMOTES = ['alert', 'question', 'sweat', 'anger', 'heart', 'sparkle', 'idea', 'coin', 'sad'];
const STORY_SLOTS = ['L', 'CL', 'C', 'CR', 'R'];
const STORY_SHOTS = ['standard', 'close_up', 'wide', 'low_angle', 'high_angle', 'orbit'];
const STORY_WAKTU = ['pagi', 'siang', 'sore', 'malam'];
const VOICE_MOODS = ['penasaran', 'kaget', 'serius', 'semangat', 'santai'];

function castLines() {
  return Object.entries(CAST_CATALOG).map(([k, v]) => {
    const pf = ROLE_PROFILE[k];
    return `  - ${k}: ${v} | ${pf.g === 'f' ? 'CEWEK' : 'COWOK'} | sifat: ${pf.trait} | gaya bicara: ${pf.style}`;
  }).join('\n');
}

function buildStoryPrompt({ topicPick, recentHooks, existingTitles = [], recentSeries = [], recentSets = [], winners = [] }) {
  const lines = (obj) => Object.entries(obj).map(([k, v]) => `  - ${k}: ${v}`).join('\n');
  const props = (topicPick.propsPool || VALID_PROPS).join(', ');
  return `Kamu adalah storyteller konten Shorts "INFINITE IT". Gaya ngomongnya santai, akrab, LISAN banget seperti ngobrol sama teman (bukan baca artikel, bukan kuliah). Ubah TOPIK di bawah menjadi MINI CERITA berkarakter yang mengalir mulus, emosinya naik-turun terasa, tidak lompat-lompat, memberi ilmu yang akurat, dan ditutup dengan PELUANG yang hanya TERSIRAT dari alur cerita (tanpa disebut terang-terangan).

TOPIK ILMU YANG HARUS TERSELIP: ${topicPick.topic}
KATEGORI: ${topicPick.category}

STANDAR KONSEP (video ini harus bisa dipahami dalam 2 detik pertama, tanpa konteks):
 - SATU janji jelas untuk penonton (apa yang akan mereka tahu/hindari), SATU kejutan/twist, SATU pelajaran. Jangan menumpuk banyak topik.
 - Tes "langsung paham isinya?": orang yang baru lihat 2 detik pertama harus tahu siapa, apa yang terjadi, dan kenapa itu penting.
 - Ada taruhan/kerugian nyata yang terasa (uang, data, waktu, malu, aman/tidak), bukan penjelasan teknis datar.
 - Jangan ada adegan filler. Tiap adegan memajukan cerita atau menaikkan rasa penasaran.
${winners && winners.length ? `
KONSEP TERBUKTI di channel ini (views tertinggi):\n${winners.map((w, i) => `  ${i + 1}. "${String(w.title).replace(/#\S+/g, '').trim()}" (${w.views} views)`).join('\n')}\nTiru POLA-nya (jenis hook, sudut pandang, emosi, format), BUKAN topiknya persis. Topik tetap dari TOPIK ILMU di atas.\n` : ''}
STRUKTUR 5-7 ADEGAN (tiap adegan 10-17 kata, 1-2 kalimat pendek, ritme cepat):
 1. HOOK (adegan 1) - HARUS JOSS, ini penentu penonton swipe atau tidak:
    - Kalimat pertama maks 12 kata, LANGSUNG di tengah masalah/kejadian (in medias res), sebut nama tokoh atau "kamu". Tanpa salam, tanpa perkenalan, tanpa "Tahukah kamu", "Halo guys", "Pernah nggak".
    - Wajib mengandung SALAH SATU: kerugian nyata yang sedang terjadi, kontradiksi mengejutkan, atau angka/fakta kontras yang konkret. Akhiri dengan celah penasaran (jawabannya baru muncul di adegan berikutnya).
    - Isi "hookOptions": 3 kandidat hook berbeda gaya, lalu adegan 1 memakai yang TERBAIK (paling jelas + paling bikin penasaran). hookText di layar 2-4 kata, memicu penasaran atau rasa rugi.
    - Hindari pembuka mirip: [${recentHooks.join(' | ') || 'belum ada'}]
 2. KONTEKS & MASALAH (2 adegan): lanjutkan kejadian dengan sambungan lisan ("Eh, tiba-tiba...", "Gak disangka...", "Di situ mulai panik..."). Tokoh bingung/kaget/kesal.
 3. BEDAH TEKNIS (2 adegan): Kak Infi (host) menjelaskan cara kerjanya dengan analogi sehari-hari yang akurat.
 4. SOLUSI & HASIL (1-2 adegan): 2 langkah aman yang langsung dipraktikkan tokoh, lalu tokoh lega.
 5. PENUTUP TERSIRAT (1-2 adegan terakhir): tunjukkan lewat KEJADIAN/DIALOG tokoh bahwa masalah tadi dialami banyak orang di sekitar dan ada yang butuh bantuan (mis. tetangga ramai minta dibantu, tokoh jadi tempat bertanya, orang lain antre minta dibantu). Penonton yang menyimpulkan sendiri ada peluangnya. DILARANG KERAS menyebut kata/frasa: usaha, bisnis, jualan, berjualan, dagang, jasa, modal, untung, cuan, omzet, buka toko, rintis, startup, harga, atau menyebut jenis usaha tertentu. Tutup dengan ringkasan satu kalimat tentang pelajarannya + ajakan Simpan/Follow, atau cliffhanger "Besok: ...".
Total 5-7 adegan, sekitar ${STORY_WORDS_MIN}-${STORY_WORDS_MAX} kata (±35 detik bicara). JANGAN lebih panjang dari itu: padat, cepat, tuntas.

ATURAN SUARA ("phonetic") - PENTING AGAR TIDAK BOCOR/DIBACA SALAH:
- DILARANG label pembicara ("Narator:", "Bu Sari:"), DILARANG arahan dalam kurung [...], (...), tanda bintang *...*, atau emoji. Tulis HANYA kata yang benar-benar diucapkan.
- Bahasa ngobrol Indonesia alami: pakai penghubung lisan ("nah", "eh", "ternyata", "lho", "padahal", "coba bayangin") dan tanda baca ekspresif (?, ?!, !, ..., koma) agar intonasi suara hidup tanpa instruksi tambahan.
- Ejaan fonetik istilah Inggris/singkatan (spasi, tanpa tanda hubung): QR code -> kyu ar kod, QRIS -> kyuris, USB -> yu es bi, OTP -> oh te pe, PIN -> pin, Wi-Fi -> wai fai, VPN -> vi pi en, RAM -> ram, AI -> ei ai, malware -> malwer, phishing -> fising, scam -> skem, hacker -> heker, scan -> sken, update -> apdeit, backup -> bekap, setting -> seting, download -> daunlod, install -> instol, cloud -> klaud, server -> serfer, file -> fail, browser -> brauser, cookie -> kuki, cache -> kes, password -> pasword, online -> onlain, link -> link.
- Jangan mengarang statistik resmi atau menyebut korban/merek nyata. Cerita FIKSI terinspirasi kejadian umum. Fakta teknis akurat; jangan ajarkan cara menyerang orang lain.
- Gaya bicara tiap tokoh WAJIB mengikuti "gaya bicara" & "sifat" di daftar karakter: beda pilihan kata, panjang kalimat, dan ritme (panikan putus-putus, tegas singkat, cerewet panjang, kritis banyak bertanya, santai datar, sabar lembut, dst.). Jangan membuat semua tokoh terdengar sama.
- Ekspresi, emote, dan pose tokoh mengikuti sifatnya (panikan -> takut/sweat, kritis -> curiga/question, tegas -> hands_hips, santai -> netral/lega, dst.).
- Dialog boleh ditulis langsung di narasi (contoh: Bu Sari menjerit, "Lho, kok saldonya habis?!").
- Judul yang SUDAH ada di channel (cari sudut berbeda): [${existingTitles.slice(0, 70).map((t) => String(t).replace(/#\S+/g, '').trim()).join(' | ') || 'belum ada'}]
- Nama seri yang sudah dipakai: [${recentSeries.join(' | ') || 'belum ada'}] (boleh lanjut satu seri atau buat seri baru yang catchy).

ATURAN KONTINUITAS VISUAL (agar tidak lompat-lompat):
- Pakai 2-3 LOKASI (lokasi cerita yang KREATIF & sesuai tema + boleh "studio" untuk penjelasan inti). Tiap lokasi bertahan minimal 2 adegan berurutan sebelum pindah, jangan bolak-balik A-B-A.
- JANGAN membosankan: pilih lokasi yang paling cocok & tidak biasa untuk ceritanya (pantai, rooftop malam, pasar, sawah, kelas, kafe, dll). HINDARI lokasi yang sudah sering dipakai di video terakhir: [${recentSets.join(', ') || 'belum ada'}].
- Isi "waktu" tiap adegan (pagi/siang/sore/malam) yang cocok dengan suasana cerita (misal malam untuk peretasan/kecemasan, pagi untuk awal, sore untuk akhir manis); ganti waktu hanya saat cerita berpindah waktu.
- Pakai 3-4 karakter inti sepanjang video (tokoh cerita + host + 1 penjahat/figuran). Maks 3 karakter per adegan. Posisi "slot" tokoh yang sama dipertahankan selama masih di lokasi yang sama.
- Pose & emosi mengikuti isi kalimat (kaget -> shocked_alert + kaget; panik -> panic + takut; berhasil -> cheer + senang; mikir -> think + bingung; licik -> hands_hips + licik) dan jangan sama berturut-turut.
- "speaker" = role yang menjadi fokus kalimat (mulutnya bergerak), harus ada di "cast" adegan itu; "narator" bila murni narasi.
- SUARA BEDA TIAP TOKOH: bila speaker BUKAN "host"/"narator", kalimat adegan itu adalah UCAPAN LANGSUNG tokoh tersebut dari sudut pandang orang pertama (aku/saya/gue, contoh: Lho, kok baterai HP-ku bocor terus?!), tanpa menyebut namanya sendiri dan tanpa narasi "dia/mereka". Narasi cerita & penjelasan teknis dibawakan "host" atau "narator". Gunakan 2-4 adegan ucapan tokoh (mis. hook, saat panik, saat lega) dan sisanya narasi. Pilih karakter yang cocok dengan perannya (cewek/cowok sesuai deskripsi) dan pakai banyak tokoh berbeda, jangan itu-itu saja.
- Variasikan "shot" bertahap: hindari wide langsung ke close_up (selang dengan standard). close_up untuk emosi kuat, wide untuk lokasi baru, low_angle untuk penjahat.

KOMPONEN VISUAL YANG TERSEDIA (WAJIB hanya memakai id dari daftar ini, supaya bisa dirender):
LOKASI ("set"):
${lines(STORY_SETS)}
KARAKTER ("role") beserta SIFAT & GAYA BICARANYA (jaga konsisten, tiap tokoh harus terdengar BERBEDA):
${castLines()}
POSE: ${STORY_POSES.join(', ')} (sit_typing = duduk mengetik di meja)
EMOSI WAJAH: ${STORY_EMOTIONS.join(', ')}
EMOTE di atas kepala (opsional): ${STORY_EMOTES.join(', ')}
SLOT posisi: ${STORY_SLOTS.join(', ')} (kiri ke kanan)
KAMERA ("shot"): ${STORY_SHOTS.join(', ')}
BENDA 3D ("prop", opsional, boleh null): ${props}, atau pilih dari: ${VALID_PROPS.join(', ')}

- "set" harus cocok dengan lokasi yang disebut di narasi.

ATURAN JSON OUTPUT (HANYA JSON murni, tanpa markdown):
{
 "hookOptions": ["hook alternatif 1", "hook alternatif 2", "hook alternatif 3"],
 "seriesName": "nama seri catchy, contoh: Kisah Warung Bu Sari",
 "youtubeTitle": "judul menarik berbasis CERITA/RASA PENASARAN, bukan sekadar topik, + 2 hashtag + #Shorts (maks 95 karakter)",
 "topicBadge": "2-3 kata kapital",
 "hookText": "2-4 kata KAPITAL besar di layar 2 detik pertama",
 "thumbTitle": "2-4 kata KAPITAL clickbait JUJUR untuk judul THUMBNAIL (maks 22 karakter), contoh: AWAS QRIS PALSU!",
 "thumbRibbon": "2-4 kata KAPITAL penegas dampak untuk pita bawah thumbnail (maks 24 karakter), contoh: SALDO LUDES TERKURAS!",
 "thumbVisual": "1 kalimat BAHASA INGGRIS: situasi & benda utama di thumbnail (contoh: shocked boy holding a phone showing balance Rp0 next to a fake QR code sticker on a cafe table)",
 "ytDescription": "2 bagian singkat: (1) ringkasan cerita memancing penasaran + 1 tips inti, (2) ajakan follow INFINITE IT + 8-10 hashtag termasuk #Shorts #InfiniteIT (JANGAN menyebut ide usaha/bisnis)",
 "ytTags": ["10-12 kata kunci SEO tanpa #"],
 "firstComment": "1 pertanyaan komentar pertama yang mengajak penonton berbagi pengalaman atau pendapat tentang kejadian di cerita",
 "outroTitle": "pertanyaan ajakan singkat tentang pengalaman/pendapat penonton (maks 55 karakter, jangan menyebut usaha/bisnis)",
 "outroDesc": "1 kalimat ajakan follow INFINITE IT",
 "scenes": [
  {
   "timeBadge": "2-4 kata, contoh: MASALAH DIMULAI",
   "phonetic": "kalimat voiceover. Istilah Inggris WAJIB ejaan fonetik Indonesia tanpa tanda hubung (QR code -> kyu ar kod, malware -> malwer, phishing -> fising, OTP -> oh te pe, USB -> yu es bi, cloud -> klaud, file -> fail, server -> serfer, AI -> ei ai, link -> link, hacker -> heker). Gaya lisan hidup dengan ?, !, ... dan kata seperti 'nah', 'eh', 'loh'.",
   "subtitle": "kalimat sama dengan phonetic tetapi ejaan baku & istilah teknis rapi",
   "highlight": "1-3 kata PERSIS ada di subtitle",
   "emosi": "salah satu: ${VOICE_MOODS.join(', ')} (nada suara)",
   "set": "id lokasi",
   "waktu": "pagi|siang|sore|malam",
   "shot": "id kamera",
   "speaker": "role atau narator",
   "cast": [ { "role": "id", "slot": "L|CL|C|CR|R", "pose": "id pose", "emotion": "id emosi", "emote": "opsional" } ],
   "prop": "id benda atau null",
   "ui": null atau { "type": "terminal|log|metric|status", "title": "JUDUL", "items": ["..."] } (hanya 1-3 adegan penjelasan teknis; type metric wajib judul memuat kata ILUSTRASI)
  }
 ]
}`;
}

function sanitizeCinematic(parsed, topicPick, recentSets = [], opts = {}) {
  const LONG = !!opts.long;
  if (!parsed || !Array.isArray(parsed.scenes)) throw new Error('Format scenes cerita tidak valid.');
  const base = parsed.scenes
    .map((s) => (s && typeof s.phonetic === 'string' ? { ...s, phonetic: cleanPhoneticForTts(s.phonetic) } : null))
    .filter((s) => s && s.phonetic.length > 0)
    .slice(0, LONG ? 110 : 10);
  const minScenes = LONG ? 30 : 5;
  if (base.length < minScenes) throw new Error(`Adegan cerita terlalu sedikit (${base.length}, minimal ${minScenes}).`);
  const totalWords = base.reduce((a, s) => a + s.phonetic.trim().split(/\s+/).filter(Boolean).length, 0);
  const wMax = LONG ? opts.wordsMax : STORY_WORDS_MAX + 22;
  const wMin = LONG ? opts.wordsMin : Math.round(STORY_WORDS_MIN * 0.75);
  if (totalWords > wMax) throw new Error(`Naskah cerita terlalu panjang (${totalWords} kata).`);
  if (totalWords < wMin) throw new Error(`Naskah cerita terlalu pendek (${totalWords} kata).`);

  let prevSet = 'studio';
  const prevSets = [];
  let prevShotId = 'standard';
  let prevWaktuId = '';
  const slotMemory = new Map();
  let prevProp = '';
  const usedSets = new Set();
  const usedRoles = new Set();
  const scenes = base.map((s, i) => {
    const isFirst = i === 0;
    const isLast = i === base.length - 1;
    let set = STORY_SETS[s.set] ? s.set : prevSet;
    // cegah lokasi bolak-balik A -> B -> A
    if (i >= 2 && set === prevSets[i - 2] && set !== prevSets[i - 1]) set = prevSets[i - 1];
    prevSets[i] = set;
    prevSet = set;
    usedSets.add(set);

    let cast = (Array.isArray(s.cast) ? s.cast : [])
      .filter((c) => c && CAST_ROLES.includes(c.role))
      .slice(0, 3)
      .map((c) => ({
        role: c.role,
        slot: STORY_SLOTS.includes(c.slot) ? c.slot : undefined,
        pose: STORY_POSES.includes(c.pose) ? c.pose : 'stand_explain',
        emotion: STORY_EMOTIONS.includes(String(c.emotion || '').toLowerCase()) ? String(c.emotion).toLowerCase() : 'netral',
        emote: STORY_EMOTES.includes(c.emote) ? c.emote : undefined,
      }));
    if (!cast.length) cast = [{ role: 'host', pose: 'stand_explain', emotion: 'netral' }];
    // ekspresi/pose/emote bawaan mengikuti sifat tokoh bila Gemini hanya memberi nilai generik
    cast.forEach((c, ci) => {
      const pf = ROLE_PROFILE[c.role];
      if (!pf || c.role === 'host') return;
      if (c.emotion === 'netral' && pf.emo) c.emotion = pf.emo;
      if (c.pose === 'stand_explain' && pf.pose && (i + ci) % 2 === 0) c.pose = pf.pose;
      if (!c.emote && pf.emote && (i + ci) % 3 === 0) c.emote = pf.emote;
    });
    // posisi tokoh dijaga stabil: pakai slot yang sama untuk tokoh yang sama di lokasi yang sama
    const layout = cast.length === 1 ? ['C'] : cast.length === 2 ? ['CL', 'CR'] : ['L', 'C', 'R'];
    const taken = new Set();
    cast.forEach((c) => {
      const mem = slotMemory.get(`${set}:${c.role}`);
      const pref = layout.includes(mem) ? mem : layout.includes(c.slot) ? c.slot : null;
      if (pref && !taken.has(pref)) { c.slot = pref; taken.add(pref); } else c.slot = undefined;
    });
    cast.forEach((c) => {
      if (!c.slot) { c.slot = layout.find((x) => !taken.has(x)); taken.add(c.slot); }
      slotMemory.set(`${set}:${c.role}`, c.slot);
    });
    // penjahat selalu terlihat mengancam bila emosinya netral
    cast.forEach((c) => usedRoles.add(c.role));

    let speaker = String(s.speaker || '').trim();
    // speaker tidak valid = anggap narasi (suara host), bukan memaksa tokoh pertama yang bisa beda gender
    if (speaker !== 'narator' && !cast.some((c) => c.role === speaker)) speaker = 'narator';

    const phonetic = s.phonetic.trim();
    const subtitle = String(s.subtitle || phonetic).trim();
    let highlight = String(s.highlight || '').trim();
    if (highlight && !subtitle.toLowerCase().includes(highlight.toLowerCase())) highlight = '';

    let prop = VALID_PROPS.includes(s.prop) ? s.prop : null;
    if (!prop && !isFirst && !isLast) {
      const byText = matchPropByText(`${phonetic} ${subtitle}`, prevProp);
      if (byText && byText !== prevProp) prop = byText;
    }
    if (prop && prop === prevProp) prop = null;
    prevProp = prop || prevProp;

    let ui = null;
    if (!isFirst && !isLast && s.ui && VALID_UI_TYPES.includes(s.ui.type)) {
      const items = Array.isArray(s.ui.items) ? s.ui.items.map((x) => String(x).trim()).filter(Boolean).slice(0, 6) : [];
      if (items.length) ui = { type: s.ui.type, title: String(s.ui.title || '').slice(0, 40), items };
    }

    let shot = STORY_SHOTS.includes(s.shot) ? s.shot : 'standard';
    if (ui && shot === 'close_up') shot = 'standard';
    // transisi kamera dihaluskan: wide <-> close_up langsung diganti standard
    if ((prevShotId === 'close_up' && shot === 'wide') || (prevShotId === 'wide' && shot === 'close_up')) shot = 'standard';
    prevShotId = shot;
    prevWaktuId = STORY_WAKTU.includes(s.waktu) ? s.waktu : prevWaktuId;

    return {
      action: isFirst ? 'intro_hook' : isLast ? 'outro_cta' : 'explain',
      stage: 'presenter_stage',
      shot,
      set,
      waktu: STORY_WAKTU.includes(s.waktu) ? s.waktu : (prevWaktuId || ''),
      speaker,
      cast,
      prop,
      timeBadge: String(s.timeBadge || '').slice(0, 30),
      phonetic,
      subtitle,
      highlight,
      emotion: VOICE_MOODS.includes(String(s.emosi || '').toLowerCase().trim()) ? String(s.emosi).toLowerCase().trim() : '',
      ui,
      chap: Number.isInteger(s.chap) ? s.chap : undefined,
    };
  });
  // ---- Penjaga variasi: pastikan ada lokasi kedua, tokoh pendukung, dan close-up tidak berlebihan ----
  const pool = Object.keys(STORY_SETS).filter((k) => k !== 'studio');
  const storySets = new Set(scenes.map((x) => x.set).filter((k) => k !== 'studio'));
  if (storySets.size < 2 && scenes.length >= 6) {
    const fresh = pool.filter((k) => !storySets.has(k) && !recentSets.includes(k));
    const pick = fresh[Math.floor(Math.random() * fresh.length)] || pool.find((k) => !storySets.has(k));
    const from = Math.ceil(scenes.length * 0.55);
    const to = scenes.length - 2; // adegan terakhir tetap di lokasi penutup
    for (let i = from; i < to; i++) if (scenes[i].set !== 'studio') scenes[i].set = pick;
    scenes.forEach((x) => x.cast.forEach((c) => { /* slot tetap */ }));
    console.log(`   ℹ️ Variasi lokasi: adegan ${from + 1}-${to} dipindah ke "${pick}".`);
  }
  const rolesNow = new Set(scenes.flatMap((x) => x.cast.map((c) => c.role)));
  if (rolesNow.size < 3 && scenes.length >= 6) {
    const support = ['penipu', 'pedagang', 'ibu', 'bapak', 'remaja_cewek', 'kurir', 'bos', 'dewi', 'rara', 'maya', 'nadia', 'putri', 'budi', 'raka', 'bima', 'dimas', 'eko'].filter((rl) => !rolesNow.has(rl));
    const extra = support[Math.floor(Math.random() * support.length)];
    for (const i of [1, 2, Math.floor(scenes.length / 2)]) {
      const sc = scenes[i];
      if (!sc || sc.cast.length >= 3 || sc.cast.some((c) => c.role === extra)) continue;
      const layout = sc.cast.length === 1 ? ['CL', 'CR'] : ['L', 'C', 'R'];
      const taken = new Set(sc.cast.map((c) => c.slot));
      sc.cast.forEach((c, k) => { c.slot = layout[k]; });
      sc.cast.push({ role: extra, slot: layout[sc.cast.length], pose: 'think', emotion: 'bingung' });
    }
    console.log(`   ℹ️ Variasi tokoh: menambah "${extra}" sebagai tokoh pendukung.`);
  }
  let closeUps = 0;
  const closeUpMax = LONG ? Math.max(2, Math.round(scenes.length / 6)) : 2;
  scenes.forEach((x) => { if (x.shot === 'close_up' && ++closeUps > closeUpMax) x.shot = 'standard'; });
  if (usedSets.size < 2) console.warn('   ⚠️ Cerita hanya memakai 1 lokasi.');

  // ---- Hapus penyebutan usaha/bisnis eksplisit di adegan penutup ----
  const BIZ_RE = /\b(usaha|bisnis|jualan|berjualan|dagang|berdagang|jasa|modal|untung|cuan|omzet|rintis|merintis|startup|buka toko|buka warung)\b/i;
  const scrubSentences = (txt) => String(txt || '').split(/(?<=[.!?…])\s+/).filter((sn) => sn.trim() && !BIZ_RE.test(sn)).join(' ').trim();
  scenes.slice(-2).forEach((sc) => {
    if (!BIZ_RE.test(sc.phonetic) && !BIZ_RE.test(sc.subtitle)) return;
    const ph = scrubSentences(sc.phonetic);
    const sb = scrubSentences(sc.subtitle);
    console.log('   ℹ️ Kalimat penyebut usaha/bisnis di adegan penutup dihapus.');
    sc.phonetic = ph || 'Nah, simpan video ini ya, dan follow Infinite IT buat cerita seru berikutnya!';
    sc.subtitle = sb || 'Nah, simpan video ini ya, dan follow Infinite IT buat cerita seru berikutnya!';
    if (sc.highlight && !sc.subtitle.toLowerCase().includes(sc.highlight.toLowerCase())) sc.highlight = '';
  });
  // ---- Rencana suara: tiap tokoh unik, sesuai gender, tidak ada yang memakai suara host ----
  const castRoles = scenes.flatMap((x) => x.cast.map((c) => c.role));
  const { plan: voicePlan, fixes: voiceFixes } = assignVideoVoices([...castRoles, ...scenes.map((x) => x.speaker)]);
  const voiceErrs = validateVoicePlan(voicePlan);
  if (voiceErrs.length) throw new Error(`Rencana suara tidak valid: ${voiceErrs.join('; ')}`);
  if (voiceFixes.length) console.log(`   ℹ️ Suara dikoreksi: ${voiceFixes.join(' | ')}`);
  scenes.forEach((x) => { x.voice = VOICE_MULTI ? (voicePlan[x.speaker] || TTS_VOICE) : TTS_VOICE; });

  let title = String(parsed.youtubeTitle || `${topicPick.topic}${LONG ? '' : ' #Shorts'}`).trim();
  if (!LONG && !/#shorts/i.test(title) && title.length <= 92) title = `${title} #Shorts`;
  if (LONG) title = title.replace(/#shorts\b/gi, '').replace(/\s+/g, ' ').trim();
  title = title.slice(0, 100);

  const seriesName = String(parsed.seriesName || '').trim().slice(0, 60);
  let ytDescription = String(parsed.ytDescription || '').trim();
  ytDescription = ytDescription.split('\n').filter((ln) => !/ide (bisnis|usaha)|peluang (usaha|bisnis)|rencana usaha/i.test(ln)).join('\n').trim();
  if (!/fiksi/i.test(ytDescription)) ytDescription = `${ytDescription}\n\nCerita ini fiksi untuk edukasi. Visual dibuat dengan animasi 3D & suara AI.`.trim();
  if (!/infinite it/i.test(ytDescription)) ytDescription = `${ytDescription}\n\nFollow INFINITE IT untuk cerita & edukasi teknologi setiap hari!`.trim();
  if (!LONG && !/#shorts/i.test(ytDescription)) ytDescription = `${ytDescription}\n\n#Shorts #InfiniteIT #EdukasiTeknologi`.trim();
  if (LONG) ytDescription = ytDescription.replace(/#shorts\b/gi, '').trim();

  const rawTags = Array.isArray(parsed.ytTags) ? parsed.ytTags : [];
  const ytTags = fitTagsLimit([...rawTags, 'infinite it', 'edukasi teknologi', LONG ? 'video teknologi' : 'shorts teknologi'], 450);

  return {
    topicBadge: String(parsed.topicBadge || topicPick.category).toUpperCase().slice(0, 28),
    youtubeTitle: title,
    ytDescription,
    ytTags,
    firstComment: String(parsed.firstComment || '').replace(BIZ_RE, 'hal ini').trim(),
    hookText: String(parsed.hookText || '').toUpperCase().slice(0, 36),
    thumbTitle: String(parsed.thumbTitle || parsed.hookText || '').toUpperCase().replace(/["\n]/g, ' ').trim().slice(0, 26),
    thumbRibbon: String(parsed.thumbRibbon || '').toUpperCase().replace(/["\n]/g, ' ').trim().slice(0, 28),
    thumbVisual: String(parsed.thumbVisual || '').replace(/["\n]/g, ' ').trim().slice(0, 220),
    place: 'modern_studio',
    outroTitle: String(parsed.outroTitle || 'Menurut Kamu Gimana? Tulis di Komentar!').replace(/usaha|bisnis/gi, 'cerita').slice(0, 60),
    outroDesc: String(parsed.outroDesc || 'Follow INFINITE IT untuk cerita & edukasi teknologi.').slice(0, 140),
    scenes,
    seriesName,
    actionSeq: `story:${scenes.length}`,
    stageSeq: [...usedSets].join('>'),
    usedRoles: [...usedRoles],
  };
}

const hookKey = (t) =>
  String(t || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .join(' ');

async function generateScriptAndStoryboard() {
  const history = loadHistory();
  const existingTitles = await fetchChannelTitles();
  const topicPick = pickTopic(history, existingTitles, CHANNEL_WINNERS);
  const arc = pickAvoiding(ARCS, history.slice(-3).map((h) => h.arcId));
  const hookStyle = pickAvoiding(HOOKS, history.slice(-4).map((h) => h.hookId));
  const recentHooks = history.slice(-12).map((h) => h.hook).filter(Boolean);
  const recentHookKeys = new Set(history.slice(-12).map((h) => hookKey(h.hook)).filter(Boolean));

  console.log(`   Topik : ${topicPick.topic}${topicPick.fromWinner ? '  (mengikuti kategori video terlaris)' : ''}`);
  console.log(`   Lokasi: ${topicPick.place} | Alur: ${arc.id} | Hook: ${hookStyle.id}`);

  let lastErr = null;
  const rejectedHooks = [];
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const sceneCount = 6 + Math.floor(Math.random() * 2);
      const recentSetList = [...new Set(history.slice(-4).flatMap((h) => String(h.stageSeq || '').split('>')).filter((x) => STORY_SETS[x] && x !== 'studio'))];
      const plan = STORY_MODE ? [] : buildPlan(sceneCount, history);
      const prompt = STORY_MODE
        ? buildStoryPrompt({ topicPick, recentHooks: recentHooks.concat(rejectedHooks), existingTitles, recentSeries: history.slice(-8).map((h) => h.series).filter(Boolean), recentSets: recentSetList, winners: CHANNEL_WINNERS })
        : buildPrompt({ topicPick, arc, hookStyle, recentHooks: recentHooks.concat(rejectedHooks), plan, existingTitles });

      const data = await callGeminiWithFailover(TEXT_MODELS, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.82,
        },
      });

      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error('Respons naskah Gemini kosong.');

      const story = STORY_MODE ? sanitizeCinematic(extractJson(rawText), topicPick, recentSetList) : sanitizeStory(extractJson(rawText), plan, topicPick);

      if (existingTitles.length) {
        const ns = topicStems(`${story.youtubeTitle} ${story.scenes.slice(0, 2).map((x) => x.subtitle).join(' ')}`);
        const dup = existingTitles.find((t) => sharedStems(ns, topicStems(t)) >= 4);
        if (dup) {
          if (attempt < 4) throw new Error(`Judul/pembahasan terlalu mirip video yang sudah ada: "${String(dup).slice(0, 50)}"`);
          console.warn(`⚠️ Masih mirip video "${String(dup).slice(0, 50)}" setelah 4 percobaan, tetap dipakai.`);
        }
      }

      if (recentHookKeys.has(hookKey(story.scenes[0].subtitle))) {
        if (attempt < 4) {
          rejectedHooks.push(story.scenes[0].subtitle);
          throw new Error('Hook terlalu mirip dengan video sebelumnya.');
        }
        console.warn('⚠️ Hook masih mirip setelah 4 percobaan, tetap dipakai agar siklus tidak gagal.');
      }

      story.meta = {
        topic: topicPick.topic,
        category: topicPick.category,
        place: story.place,
        arcId: arc.id,
        hookId: hookStyle.id,
        hook: story.scenes[0].subtitle,
        actionSeq: story.actionSeq,
        stageSeq: story.stageSeq,
        series: story.seriesName || '',
      };
      return story;
    } catch (err) {
      lastErr = err;
      console.warn(`⚠️ Naskah percobaan ${attempt}/4 ditolak: ${String(err.message).slice(0, 120)}`);
      if (err.status) break;
    }
  }
  throw lastErr || new Error('Gagal membuat naskah.');
}

// ============================================================================
// 5. VOICEOVER GEMINI TTS + TIMING PER ADEGAN
// ============================================================================
function createWavFromPcm(pcmBuffer, sampleRate = 24000, numChannels = 1, bitsPerSample = 16) {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function extractPcmFromWav(buf) {
  const sampleRate = buf.readUInt32LE(24) || 24000;
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    if (id === 'data') {
      const end = Math.min(buf.length, offset + 8 + size);
      return { pcm: buf.slice(offset + 8, end), sampleRate };
    }
    offset += 8 + size + (size % 2);
  }
  return { pcm: buf.slice(44), sampleRate };
}

function decodeInlineAudio(inlineData) {
  const raw = Buffer.from(inlineData.data, 'base64');
  const mime = String(inlineData.mimeType || '').toLowerCase();

  if (mime.includes('wav') || raw.slice(0, 4).toString() === 'RIFF') {
    return extractPcmFromWav(raw);
  }
  const rateMatch = mime.match(/rate=(\d+)/);
  return { pcm: raw, sampleRate: rateMatch ? Number(rateMatch[1]) : 24000 };
}

// Buang label pembicara, arahan dalam kurung, markdown, dan emoji supaya TIDAK terbaca oleh TTS
function cleanPhoneticForTts(raw) {
  return String(raw || '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\*+([^*]+)\*+/g, '$1')
    .replace(/[_`#~]+/g, ' ')
    .replace(/[\p{Extended_Pictographic}]/gu, '')
    .replace(/^\s*(narator|host|voiceover|vo|kak\s+infi|bu\s+[a-z]+|pak\s+[a-z]+|speaker\s*\d*)\s*:\s*/gim, '')
    .replace(/^\s*[\p{L}][\p{L}\s.]{0,24}:\s+(?=\S)/gmu, '')
    .replace(/\b(say|read|speak|voice|narrate)\s+(this\s+)?(in|with|as)\b[^:\n]{0,60}:\s*/gi, '')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .replace(/[ \t]+([,.;!?])/g, '$1')
    .replace(/([!?]){3,}/g, '?!')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim();
}

// Potong hening di awal/akhir potongan suara + fade tipis agar sambungan halus
function trimSilencePcm(pcm, sampleRate, threshold = 0.008, padStartSec = 0.05, padEndSec = 0.1) {
  const n = Math.floor(pcm.length / 2);
  if (n < 200) return pcm;
  let first = -1;
  let last = -1;
  for (let i = 0; i < n; i++) if (Math.abs(pcm.readInt16LE(i * 2) / 32768) >= threshold) { first = i; break; }
  if (first === -1) return pcm;
  for (let i = n - 1; i >= first; i--) if (Math.abs(pcm.readInt16LE(i * 2) / 32768) >= threshold) { last = i; break; }
  const a = Math.max(0, first - Math.floor(sampleRate * padStartSec));
  const b = Math.min(n, last + Math.floor(sampleRate * padEndSec));
  return pcm.slice(a * 2, b * 2);
}
function fadePcmEdges(pcm, sampleRate, fadeSec = 0.015) {
  const n = Math.floor(pcm.length / 2);
  const f = Math.min(Math.floor(sampleRate * fadeSec), Math.floor(n / 4));
  if (f < 4) return pcm;
  const out = Buffer.from(pcm);
  for (let i = 0; i < f; i++) {
    const k = i / f;
    out.writeInt16LE(Math.round(out.readInt16LE(i * 2) * k), i * 2);
    const j = n - 1 - i;
    out.writeInt16LE(Math.round(out.readInt16LE(j * 2) * k), j * 2);
  }
  return out;
}

// Gaya suara dikirim di KOLOM TERPISAH (speech_metadata.style, Interactions API) - bukan di dalam teks yang dibaca,
// jadi tidak mungkin ikut terucap. Teks yang dikirim murni naskah.
const EMO_STYLE = {
  penasaran: 'curious and teasing',
  kaget: 'shocked and dramatic',
  serius: 'serious and convincing',
  semangat: 'excited and cheerful',
  santai: 'relaxed and friendly',
};
const TRAIT_STYLE = {
  panikan: 'panicked and fast', kritis: 'sharp and questioning', santai: 'laid-back', skeptis: 'skeptical',
  tegas: 'firm and confident', cerewet: 'chatty and animated', sabar: 'gentle and calm', ceria: 'cheerful',
  polos: 'innocent and sweet', impulsif: 'impulsive and energetic', licik: 'sly', serius: 'serious',
};
function ttsStyleFor(scene) {
  const emo = EMO_STYLE[scene && scene.emotion];
  const tr = TRAIT_STYLE[((scene && ROLE_PROFILE[scene.speaker]) || {}).trait];
  return [emo, tr].filter(Boolean).join(', ') || 'energetic, expressive content creator';
}
function ttsSeg(scene) {
  return { text: cleanPhoneticForTts(scene.phonetic), style: ttsStyleFor(scene) };
}
const ttsLine = (scene) => cleanPhoneticForTts(scene.phonetic);
const stripTags = (t) => String(t || '').replace(/\[[^\]]*\]/g, ' ').replace(/[ \t]+/g, ' ').trim();

// Panggilan TTS lewat Interactions API: gaya di annotations (terpisah dari teks).
let styleApiBroken = false;
async function requestTtsInteractions(segments, voice) {
  if (GEMINI_KEYS.length === 0) throw new Error('GEMINI_API_KEYS belum diisi di file .env!');
  const models = TTS_MODELS.filter((m) => /3\.(8|1)/.test(m));
  let lastErr = null;
  for (const model of models) {
    for (let k = 0; k < GEMINI_KEYS.length; k++) {
      const key = GEMINI_KEYS[(keyCursor + k) % GEMINI_KEYS.length];
      try {
        const body = {
          model,
          input: [{
            type: 'user_input',
            content: segments.map((sg) => ({
              type: 'text',
              text: sg.text,
              annotations: [{ type: 'speech_metadata', style: sg.style }],
            })),
          }],
          response_format: { type: 'audio' },
          generation_config: { speech_config: [{ voice }] },
        };
        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          signal: AbortSignal.timeout(120000),
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const e = new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
          e.status = res.status;
          throw e;
        }
        const j = await res.json();
        let audio = null;
        for (const st of j.steps || []) for (const c of st.content || []) if (c && c.data && /audio/i.test(String(c.type || c.mime_type || 'audio'))) audio = c;
        if (!audio) throw Object.assign(new Error('Audio kosong dari Interactions API.'), { status: 400 });
        return decodeInlineAudio({ data: audio.data, mimeType: audio.mime_type || audio.mimeType || 'audio/wav' });
      } catch (err) {
        lastErr = err;
        if (err.status === 400 || err.status === 404) throw err; // format/model tidak didukung -> jangan putar kunci
        // 429/503/timeout: coba kunci/model berikutnya
      }
    }
  }
  throw lastErr || new Error('TTS Interactions gagal.');
}

function normalizePcm(pcm, targetRms = 0.14, peakLimit = 0.92) {
  const n = Math.floor(pcm.length / 2);
  if (n < 100) return pcm;
  let peak = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const v = Math.abs(pcm.readInt16LE(i * 2) / 32768);
    if (v > peak) peak = v;
    sumSq += v * v;
  }
  const rms = Math.sqrt(sumSq / n);
  if (rms < 0.002 || peak < 0.002) return pcm;
  const rawGain = Math.min(peakLimit / peak, targetRms / rms, 2.5);
  const gain = 1 + (rawGain - 1) * 0.65; // lembut: bisikan tetap lebih pelan dari teriakan
  if (Math.abs(gain - 1) < 0.04) return pcm;
  const out = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-32768, Math.min(32767, Math.round(pcm.readInt16LE(i * 2) * gain)));
    out.writeInt16LE(v, i * 2);
  }
  return out;
}


// Percepat suara tanpa mengubah nada (WSOLA sederhana). ratio > 1 = lebih cepat.
function stretchPcm(pcm, sampleRate, ratio) {
  const n = Math.floor(pcm.length / 2);
  if (ratio <= 1.01 || n < sampleRate) return pcm;
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = pcm.readInt16LE(i * 2) / 32768;
  const win = Math.floor(sampleRate * 0.04);
  const hopOut = Math.floor(win / 2);
  const hopIn = Math.round(hopOut * ratio);
  const seek = Math.floor(sampleRate * 0.012);
  const hann = new Float32Array(win);
  for (let i = 0; i < win; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (win - 1));
  const outLen = Math.ceil(n / ratio) + win * 2;
  const y = new Float32Array(outLen);
  const norm = new Float32Array(outLen);
  let inPos = 0;
  let outPos = 0;
  let prevTail = 0; // posisi natural lanjutan segmen sebelumnya
  while (inPos + win + seek < n && outPos + win < outLen) {
    let best = 0;
    if (outPos > 0) {
      let bestC = -Infinity;
      for (let d = -seek; d <= seek; d += 2) {
        const a = prevTail + d;
        if (a < 0 || a + hopOut >= n) continue;
        let c = 0;
        for (let i = 0; i < hopOut; i += 4) c += x[a + i] * y[outPos + i] / (norm[outPos + i] || 1);
        if (c > bestC) { bestC = c; best = d; }
      }
    }
    const start = Math.max(0, Math.min(n - win, (outPos > 0 ? prevTail : inPos) + best));
    for (let i = 0; i < win; i++) {
      y[outPos + i] += x[start + i] * hann[i];
      norm[outPos + i] += hann[i];
    }
    prevTail = start + hopOut;
    inPos += hopIn;
    outPos += hopOut;
    // geser acuan masukan agar rata-rata kecepatan = ratio
    prevTail = Math.round(prevTail + (hopIn - hopOut) * 0 );
    if (prevTail < inPos - win) prevTail = inPos;
  }
  const outN = Math.min(outPos + win, outLen);
  const out = Buffer.alloc(outN * 2);
  for (let i = 0; i < outN; i++) {
    const v = norm[i] > 1e-3 ? y[i] / norm[i] : 0;
    out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32768))), i * 2);
  }
  return out;
}
// Suara TIDAK dipercepat/dipotong. Isi VOICE_FIT_SEC di .env hanya jika suatu saat ingin membatasi.
const VOICE_FIT_SEC = Number(process.env.VOICE_FIT_SEC) > 0 ? Number(process.env.VOICE_FIT_SEC) : Infinity;
const VOICE_MAX_STRETCH = Number(process.env.VOICE_MAX_STRETCH) || 1.2;

async function requestTts(text, voice = TTS_VOICE, tried = []) {
  let json;
  try {
  json = await callGeminiWithFailover(
    TTS_MODELS,
    {
      contents: [{ parts: [{ text }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
        },
      },
    },
    120000
  );
  } catch (err) {
    if (voice !== TTS_VOICE && (err.status === 400 || err.status === 404)) {
      // JANGAN pernah jatuh ke suara host/cowok: cari suara lain dengan gender yang sama.
      const g = genderOfVoice(voice);
      const alt = (g === 'f' ? VOICES_FEMALE : VOICES_MALE).filter((v) => v !== voice && v !== TTS_VOICE && !tried.includes(v))[0];
      if (alt) {
        console.warn(`   ⚠️ Suara "${voice}" ditolak, mencoba suara ${g === 'f' ? 'cewek' : 'cowok'} lain: "${alt}".`);
        return requestTts(text, alt, [...tried, voice]);
      }
    }
    throw err;
  }

  const inlineData = json?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
  if (!inlineData || !inlineData.data) {
    throw new Error('Data audio TTS kosong dari Gemini.');
  }
  return decodeInlineAudio(inlineData);
}

async function requestTtsStyled(text, emotion, voice = TTS_VOICE, segments = null) {
  // Tangga anti-bocor: (1) gaya di kolom terpisah -> (2) teks polos (generateContent, pasti aman).
  const finish = (r) => ({ ...r, pcm: fadePcmEdges(trimSilencePcm(r.pcm, r.sampleRate), r.sampleRate) });
  const segs = segments && segments.length ? segments : [{ text: stripTags(text), style: 'energetic, expressive content creator' }];
  const plain = segs.map((x) => x.text).join('\n\n');
  const words = plain.split(/\s+/).filter(Boolean).length || 1;
  const expected = words / Math.max(2.1, loadWps());
  const ladder = [];
  if (TTS_EXPRESSIVE && !styleApiBroken) ladder.push({ name: 'gaya terpisah', run: () => requestTtsInteractions(segs, voice) });
  ladder.push({ name: 'polos', run: () => requestTts(plain, voice) });
  let best = null;
  for (let i = 0; i < ladder.length; i++) {
    const step = ladder[i];
    let r;
    try {
      r = finish(await step.run());
    } catch (err) {
      if (i < ladder.length - 1 && err.status !== 429) {
        if (err.status === 400 || err.status === 404) {
          styleApiBroken = true;
          console.warn(`ℹ️ Mode gaya terpisah ditolak API (${String(err.message).slice(0, 160)}). Beralih ke teks polos untuk sisa video.`);
        }
        continue;
      }
      throw err;
    }
    const dur = r.pcm.length / 2 / r.sampleRate;
    const leaked = words >= 4 && dur > expected * 1.45 + 1.1;
    if (!best || dur < best.dur) best = { r, dur };
    if (!leaked) return r;
    if (i < ladder.length - 1) console.warn(`ℹ️ Suara ${step.name} terlalu panjang (${dur.toFixed(1)}s vs ~${expected.toFixed(1)}s) → ulang dengan teks polos.`);
  }
  return best.r;
}

let TTS_TRIES = 2; // video panjang menaikkan ini (banyak panggilan TTS)
async function requestTtsWithRetry(text, tries = 2, emotion = '', voice = TTS_VOICE, segments = null) {
  let lastErr = null;
  for (let i = 0; i < tries; i++) {
    try {
      return await requestTtsStyled(text, emotion, voice, segments);
    } catch (err) {
      lastErr = err;
      await sleep(4000);
    }
  }
  throw lastErr;
}

function applyDetectedSceneTimings(pcmBuffer, sampleRate, scenes) {
  const totalSamples = Math.floor(pcmBuffer.length / 2);
  const totalSec = totalSamples / sampleRate;
  const windowSamples = Math.max(1, Math.floor(sampleRate * 0.02));
  const energies = [];

  for (let i = 0; i + windowSamples <= totalSamples; i += windowSamples) {
    let sumSq = 0;
    for (let j = 0; j < windowSamples; j++) {
      const sample = pcmBuffer.readInt16LE((i + j) * 2) / 32768;
      sumSq += sample * sample;
    }
    energies.push({
      time: (i + windowSamples / 2) / sampleRate,
      rms: Math.sqrt(sumSq / windowSamples),
    });
  }

  const sortedRms = energies.map((e) => e.rms).sort((a, b) => a - b);
  const loud = sortedRms[Math.floor(sortedRms.length * 0.95)] || 0.1;
  const threshold = Math.min(0.02, Math.max(0.004, loud * 0.05));

  const silenceGaps = [];
  let gapStart = null;
  for (const win of energies) {
    if (win.rms < threshold) {
      if (gapStart === null) gapStart = win.time;
    } else if (gapStart !== null) {
      const gapDur = win.time - gapStart;
      if (gapDur >= 0.22 && gapStart > 1.2 && win.time < totalSec - 1.0) {
        silenceGaps.push({ mid: (gapStart + win.time) / 2, dur: gapDur });
      }
      gapStart = null;
    }
  }

  const neededSplits = scenes.length - 1;
  if (silenceGaps.length >= neededSplits) {
    // Pilih jeda yang PALING COCOK dengan posisi batas adegan (berdasarkan panjang teks yang diucapkan),
    // bukan sekadar jeda terpanjang (jeda koma di tengah kalimat sering lebih panjang dari jeda antar adegan).
    const weights = scenes.map((s) => Math.max(10, String(s.phonetic || s.subtitle || '').replace(/\s+/g, ' ').length));
    const sumW = weights.reduce((a, b) => a + b, 0) || 1;
    const speechStart = energies.find((e) => e.rms >= threshold)?.time || 0;
    let speechEnd = totalSec;
    for (let i = energies.length - 1; i >= 0; i--) {
      if (energies[i].rms >= threshold) { speechEnd = energies[i].time; break; }
    }
    const span = Math.max(1, speechEnd - speechStart);
    const expected = [];
    let acc = 0;
    for (let i = 0; i < neededSplits; i++) {
      acc += weights[i];
      expected.push(speechStart + (acc / sumW) * span);
    }
    const cost = (gi, bi) => Math.abs(silenceGaps[gi].mid - expected[bi]) - Math.min(0.6, silenceGaps[gi].dur) * 1.2;
    // DP: pilih neededSplits jeda berurutan dengan total biaya minimum
    const G = silenceGaps.length;
    const best = Array.from({ length: neededSplits }, () => new Array(G).fill(Infinity));
    const from = Array.from({ length: neededSplits }, () => new Array(G).fill(-1));
    for (let g = 0; g < G; g++) best[0][g] = cost(g, 0);
    for (let b = 1; b < neededSplits; b++) {
      for (let g = b; g < G; g++) {
        for (let pg = b - 1; pg < g; pg++) {
          const c = best[b - 1][pg] + cost(g, b);
          if (c < best[b][g]) { best[b][g] = c; from[b][g] = pg; }
        }
      }
    }
    let bg = -1;
    let bc = Infinity;
    for (let g = 0; g < G; g++) if (best[neededSplits - 1][g] < bc) { bc = best[neededSplits - 1][g]; bg = g; }
    const picked = [];
    for (let b = neededSplits - 1; b >= 0 && bg >= 0; b--) { picked.unshift(silenceGaps[bg]); bg = from[b][bg]; }
    const chosen = picked.length === neededSplits ? picked : [...silenceGaps].sort((a, b) => b.dur - a.dur).slice(0, neededSplits).sort((a, b) => a.mid - b.mid);

    let cursor = 0;
    return scenes.map((sc, idx) => {
      const start = Number(cursor.toFixed(2));
      const end = idx === scenes.length - 1 ? Number(totalSec.toFixed(2)) : Number(chosen[idx].mid.toFixed(2));
      cursor = end;
      return { ...sc, start, end };
    });
  }

  console.warn('   ⚠️ Jeda antar kalimat kurang jelas, memakai pembagian proporsional.');
  const weights = scenes.map((s) => Math.max(10, String(s.phonetic || s.subtitle || '').length));
  const sumW = weights.reduce((a, b) => a + b, 0) || 1;
  let cursor = 0;
  return scenes.map((sc, idx) => {
    const start = Number(cursor.toFixed(2));
    const end =
      idx === scenes.length - 1
        ? Number(totalSec.toFixed(2))
        : Number((cursor + (weights[idx] / sumW) * totalSec).toFixed(2));
    cursor = end;
    return { ...sc, start, end };
  });
}

// ----------------------------------------------------------------------------
// LIP-SYNC DARI SUARA ASLI: tiap frame video (30 fps) dihitung
//  open : seberapa lebar mulut (dari volume; jeda = 0 = mulut menutup)
//  wide : bentuk mulut, 0 = bulat (u/o), 1 = lebar (i/e/s) dari kecerahan bunyi (zero-crossing)
//  emph : penekanan kata (volume naik mendadak + nada naik) untuk anggukan kepala & alis
// ----------------------------------------------------------------------------
function estimatePitchHz(samples, center, sampleRate) {
  const N = 1024;
  const start = Math.max(0, Math.min(samples.length - N, center - N / 2));
  if (samples.length < N) return 0;
  let mean = 0;
  for (let i = 0; i < N; i++) mean += samples[start + i];
  mean /= N;
  const x = new Float32Array(N);
  let r0 = 0;
  for (let i = 0; i < N; i++) {
    x[i] = samples[start + i] - mean;
    r0 += x[i] * x[i];
  }
  if (r0 < 1e-6) return 0;
  const minLag = Math.floor(sampleRate / 400);
  const maxLag = Math.min(N - 2, Math.floor(sampleRate / 70));
  let bestLag = 0;
  let best = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let r = 0;
    for (let i = 0; i < N - lag; i++) r += x[i] * x[i + lag];
    r /= r0;
    if (r > best) {
      best = r;
      bestLag = lag;
    }
  }
  return best > 0.35 && bestLag > 0 ? sampleRate / bestLag : 0;
}

function percentile(arr, p) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(p * (s.length - 1))))];
}

function computeMouthData(pcm, sampleRate, fps = 30) {
  const n = Math.floor(pcm.length / 2);
  const samples = new Float32Array(n);
  for (let i = 0; i < n; i++) samples[i] = pcm.readInt16LE(i * 2) / 32768;

  const spf = sampleRate / fps;
  const frames = Math.max(1, Math.ceil(n / spf));
  const rms = new Float32Array(frames);
  const zcr = new Float32Array(frames);

  for (let f = 0; f < frames; f++) {
    const a = Math.floor(f * spf);
    const b = Math.min(n, Math.floor((f + 1) * spf));
    const len = Math.max(1, b - a);
    let sum = 0;
    let cross = 0;
    for (let i = a; i < b; i++) {
      sum += samples[i] * samples[i];
      if (i > a && (samples[i] >= 0) !== (samples[i - 1] >= 0) && Math.abs(samples[i]) > 0.004) cross++;
    }
    rms[f] = Math.sqrt(sum / len);
    zcr[f] = cross / len;
  }

  const p95 = percentile(Array.from(rms), 0.95) || 0.1;
  const gate = Math.max(0.01, p95 * 0.14);
  const open = new Float32Array(frames);
  let prev = 0;
  for (let f = 0; f < frames; f++) {
    let raw = Math.min(1, Math.max(0, (rms[f] - gate) / Math.max(1e-4, p95 - gate)));
    raw = Math.pow(raw, 0.75);
    // buka cepat, menutup sedikit lebih lambat (terlihat natural)
    prev = raw > prev ? prev + (raw - prev) * 0.75 : prev + (raw - prev) * 0.5;
    open[f] = prev < 0.04 ? 0 : prev;
  }

  const voicedZ = [];
  for (let f = 0; f < frames; f++) if (open[f] > 0.15) voicedZ.push(zcr[f]);
  const zLo = percentile(voicedZ, 0.2);
  const zHi = Math.max(zLo + 1e-4, percentile(voicedZ, 0.8));
  const wide = new Float32Array(frames);
  let prevW = 0.5;
  for (let f = 0; f < frames; f++) {
    const raw = open[f] > 0.1 ? Math.min(1, Math.max(0, (zcr[f] - zLo) / (zHi - zLo))) : prevW;
    prevW = prevW + (raw - prevW) * 0.5;
    wide[f] = prevW;
  }

  // nada: perkiraan pitch per frame bersuara, dibandingkan dengan nada rata-rata
  const pitch = new Float32Array(frames);
  const voicedPitch = [];
  for (let f = 0; f < frames; f++) {
    if (open[f] > 0.2) {
      const hz = estimatePitchHz(samples, Math.floor((f + 0.5) * spf), sampleRate);
      pitch[f] = hz;
      if (hz > 0) voicedPitch.push(hz);
    }
  }
  const pitchMed = percentile(voicedPitch, 0.5);

  const emph = new Float32Array(frames);
  let slow = 0;
  for (let f = 0; f < frames; f++) {
    slow += (open[f] - slow) * 0.07;
    const loudJump = Math.max(0, open[f] - slow) * 2.2;
    const pitchUp = pitchMed > 0 && pitch[f] > 0 ? Math.max(0, (pitch[f] - pitchMed) / (pitchMed * 0.3)) * open[f] : 0;
    emph[f] = Math.min(1, loudJump * 0.7 + pitchUp * 0.8);
  }

  const q = (arr) => Array.from(arr, (v) => Math.round(v * 100) / 100);
  return { open: q(open), wide: q(wide), emph: q(emph), pitchMedianHz: Math.round(pitchMed) };
}

async function generateVoiceoverPuck(scenes, outputWavPath, voOpts = {}) {
  let rawVoiceSec = 0;
  let pcmBuf;
  let sampleRate = 24000;
  let timedScenes;

  if (TTS_PER_SCENE) {
    const chunks = [];
    for (let i = 0; i < scenes.length; i++) {
      console.log(`   • TTS adegan ${i + 1}/${scenes.length}...`);
      const r = await requestTtsWithRetry(ttsLine(scenes[i]), 2, scenes[i].emotion, scenes[i].voice || voiceForSpeaker(scenes[i].speaker), [ttsSeg(scenes[i])]);
      if (i === 0) sampleRate = r.sampleRate;
      chunks.push(normalizePcm(r.pcm));
      if (i < scenes.length - 1) await sleep(1000);
    }

    {
      const tot = chunks.reduce((a, c) => a + c.length / 2, 0) / sampleRate + 0.26 * (chunks.length - 1);
      rawVoiceSec = tot;
      if (tot > VOICE_FIT_SEC + 0.5) {
        const ratio = Math.min(tot / VOICE_FIT_SEC, 99);
        if (ratio > VOICE_MAX_STRETCH) throw new Error(`Suara ${tot.toFixed(1)}s terlalu panjang (perlu dipercepat ${ratio.toFixed(2)}x), naskah dibuat ulang.`);
        console.log(`   ⏩ Suara ${tot.toFixed(1)}s dipercepat ${ratio.toFixed(2)}x (nada tetap) agar muat ${VOICE_FIT_SEC.toFixed(1)}s.`);
        for (let i = 0; i < chunks.length; i++) chunks[i] = stretchPcm(chunks[i], sampleRate, ratio);
      }
    }
    const gapBuf = Buffer.alloc(Math.floor(sampleRate * 0.26) * 2);
    const parts = [];
    let cursorSamples = 0;
    timedScenes = scenes.map((sc, idx) => {
      const isLast = idx === scenes.length - 1;
      const startSec = cursorSamples / sampleRate;
      parts.push(chunks[idx]);
      cursorSamples += chunks[idx].length / 2;
      if (!isLast) {
        parts.push(gapBuf);
        cursorSamples += gapBuf.length / 2;
      }
      return {
        ...sc,
        start: Number(startSec.toFixed(2)),
        end: Number((cursorSamples / sampleRate).toFixed(2)),
      };
    });
    pcmBuf = Buffer.concat(parts);
  } else if (VOICE_MULTI && new Set(scenes.map((s) => s.voice || voiceForSpeaker(s.speaker))).size > 1) {
    // Kelompokkan adegan berurutan yang suaranya sama -> 1 panggilan TTS per kelompok (tetap aman dari kebocoran).
    const groups = [];
    scenes.forEach((sc) => {
      const v = sc.voice || voiceForSpeaker(sc.speaker);
      const g = groups[groups.length - 1];
      if (g && g.voice === v) g.scenes.push(sc);
      else groups.push({ voice: v, scenes: [sc] });
    });
    console.log(`   🎭 Multi-suara: ${groups.length} bagian, ${new Set(groups.map((g) => g.voice)).size} suara berbeda.`);
    const gapSamples = Math.floor(24000 * 0.26);
    const parts = [];
    timedScenes = [];
    let cursor = 0; // dalam sampel
    for (let gi = 0; gi < groups.length; gi++) {
      const g = groups[gi];
      console.log(`   • TTS bagian ${gi + 1}/${groups.length} (${g.voice}, ${g.scenes.length} adegan)...`);
      const r = await requestTtsWithRetry(g.scenes.map((s) => ttsLine(s)).join('\n\n'), TTS_TRIES, '', g.voice, g.scenes.map(ttsSeg));
      sampleRate = r.sampleRate;
      const pcm = normalizePcm(r.pcm);
      const gDur = pcm.length / 2 / sampleRate;
      const base = cursor / sampleRate;
      const local = g.scenes.length === 1
        ? [{ ...g.scenes[0], start: 0, end: Number(gDur.toFixed(2)) }]
        : applyDetectedSceneTimings(pcm, sampleRate, g.scenes);
      const lastG = gi === groups.length - 1;
      local.forEach((sc, k) => {
        const isEnd = k === local.length - 1;
        timedScenes.push({ ...sc, start: Number((base + sc.start).toFixed(2)), end: Number((base + sc.end + (isEnd && !lastG ? 0.26 : 0)).toFixed(2)) });
      });
      parts.push(pcm);
      cursor += pcm.length / 2;
      if (!lastG) {
        parts.push(Buffer.alloc(Math.floor(sampleRate * 0.26) * 2));
        cursor += Math.floor(sampleRate * 0.26);
      }
      if (!lastG) await sleep(1000);
    }
    pcmBuf = Buffer.concat(parts);
    rawVoiceSec = pcmBuf.length / 2 / sampleRate;
  } else {
    const ttsScript = scenes.map((s) => ttsLine(s)).join('\n\n');
    const r = await requestTtsWithRetry(ttsScript, 2, '', TTS_VOICE, scenes.map(ttsSeg));
    pcmBuf = normalizePcm(r.pcm);
    sampleRate = r.sampleRate;
    {
      const tot = pcmBuf.length / 2 / sampleRate;
      rawVoiceSec = tot;
      if (tot > VOICE_FIT_SEC + 0.5) {
        const ratio = tot / VOICE_FIT_SEC;
        if (ratio > VOICE_MAX_STRETCH) throw new Error(`Suara ${tot.toFixed(1)}s terlalu panjang (perlu dipercepat ${ratio.toFixed(2)}x), naskah dibuat ulang.`);
        console.log(`   ⏩ Suara ${tot.toFixed(1)}s dipercepat ${ratio.toFixed(2)}x (nada tetap) agar muat ${VOICE_FIT_SEC.toFixed(1)}s.`);
        pcmBuf = stretchPcm(pcmBuf, sampleRate, ratio);
      }
    }
    timedScenes = applyDetectedSceneTimings(pcmBuf, sampleRate, scenes);
  }

  try {
    const nWords = scenes.map((x) => String(x.phonetic || '')).join(' ').split(/\s+/).filter(Boolean).length;
    if (rawVoiceSec > 5 && nWords > 20) saveWps(nWords / rawVoiceSec);
  } catch (_) {}
  const voiceDurationSec = Number((pcmBuf.length / (sampleRate * 2)).toFixed(2));
  if (voiceDurationSec < 5) {
    throw new Error(`Durasi suara terlalu pendek (${voiceDurationSec}s), kemungkinan TTS gagal.`);
  }

  fs.writeFileSync(outputWavPath, createWavFromPcm(pcmBuf, sampleRate, 1, 16));
  let mouth = { open: [], wide: [], emph: [], pitchMedianHz: 0 };
  try {
    mouth = computeMouthData(pcmBuf, sampleRate, voOpts.fps || 30);
  } catch (err) {
    console.warn('⚠️ Lip-sync dari audio gagal, memakai animasi mulut bawaan:', err.message);
  }
  return { voiceDurationSec, timedScenes, mouth };
}

// ============================================================================
// 7. RENDER VIDEO 3D VIA REMOTION CLI
// ============================================================================
function renderRemotionVideo(propsFullPath, outputMp4Path, rOpts = {}) {
  return new Promise((resolve, reject) => {
    const isWin = process.platform === 'win32';
    const q = (p) => (isWin ? `"${p}"` : p);

    const args = [
      'remotion',
      'render',
      rOpts.composition || 'DynamicShort',
      q(outputMp4Path),
      `--props=${q(propsFullPath)}`,
      `--gl=${process.env.REMOTION_GL || (process.platform === 'linux' ? 'swangle' : 'angle')}`,
      `--concurrency=${Number(process.env.REMOTION_CONCURRENCY) || (process.platform === 'linux' ? Math.max(2, Math.min(4, require('os').cpus().length)) : 2)}`,
    ];
    // Skala render: di Linux/GitHub Actions default 0.75 (810x1440) agar render jauh lebih cepat; di Windows 1.0 (1080x1920). Ubah dengan RENDER_SCALE.
    const scale = rOpts.scale || Number(process.env.RENDER_SCALE) || (process.platform === 'linux' ? 0.75 : 1);
    if (scale > 0 && scale < 1) args.push(`--scale=${scale}`);

    const child = spawn('npx', args, {
      cwd: __dirname,
      shell: isWin,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    // Log diringkas: progres hanya tiap 10%, baris bising (unduh, bundling, THREE.Clock) disaring.
    let lastPct = -1;
    let tail = [];
    let lastBundle = -1;
    const onLine = (line) => {
      const t = line.trim();
      if (!t) return;
      const m = t.match(/Rendered\s+(\d+)\/(\d+)(?:,\s*time remaining:\s*(.+))?/);
      if (m) {
        const pct = Math.floor((Number(m[1]) / Number(m[2])) * 100);
        if (pct >= lastPct + 10 || (pct === 100 && lastPct < 100)) {
          lastPct = pct;
          console.log(`   🎞️ Render ${pct}%${m[3] ? ` (sisa ~${m[3]})` : ''}`);
        }
        return;
      }
      const b = t.match(/Bundling\s+(\d+)%/);
      if (b) {
        const v = Math.floor(Number(b[1]) / 50) * 50;
        if (v > lastBundle) { lastBundle = v; console.log(`   📦 Bundling ${b[1]}%`); }
        return;
      }
      if (/Getting Headless Shell|Downloading|THREE\.Clock|Cached bundle|Getting composition/.test(t)) return;
      tail.push(t);
      if (tail.length > 30) tail.shift();
      console.log(`   ${t}`);
    };
    const feed = (chunk) => String(chunk).split(/\r|\n/).forEach(onLine);
    child.stdout.on('data', feed);
    child.stderr.on('data', feed);

    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Remotion render keluar dengan kode ${code}\n${tail.slice(-8).join('\n')}`));
    });
  });
}

// ============================================================================
// 8. UPLOAD: GOOGLE DRIVE (+ ANTRIAN ULANG) & YOUTUBE FULL METADATA
// ============================================================================
function buildOAuthClient(tokenPath) {
  if (!fs.existsSync(CREDENTIALS_PATH) || !fs.existsSync(tokenPath)) {
    return null;
  }
  const rawCred = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, 'utf8'));
  const keys = rawCred.installed || rawCred.web;
  const tokens = JSON.parse(fs.readFileSync(tokenPath, 'utf8'));

  const client = new google.auth.OAuth2(keys.client_id, keys.client_secret, 'http://localhost:4289/oauth2callback');
  client.setCredentials(tokens);
  client.on('tokens', (newTokens) => {
    const current = loadJson(tokenPath, tokens);
    fs.writeFileSync(tokenPath, JSON.stringify({ ...current, ...newTokens }, null, 2));
  });
  return client;
}

async function uploadToGoogleDrive(filePath, fileName, descriptionText, mimeType = 'video/mp4') {
  const auth = buildOAuthClient(TOKEN_PATH);
  if (!auth) {
    throw new Error('credentials.json atau token.json belum ada. Jalankan "node drive-auth.cjs" dulu!');
  }

  const drive = google.drive({ version: 'v3', auth });

  const fileMetadata = {
    name: fileName,
    description: descriptionText,
    ...(DRIVE_FOLDER_ID && !DRIVE_FOLDER_ID.startsWith('ISI_') ? { parents: [DRIVE_FOLDER_ID] } : {}),
  };

  const response = await drive.files.create({
    requestBody: fileMetadata,
    media: { mimeType, body: fs.createReadStream(filePath) },
    fields: 'id, name, webViewLink',
  });

  return response.data;
}

// ----------------------------------------------------------------------------
// KOMENTAR PERTAMA OTOMATIS. Catatan: YouTube API TIDAK menyediakan fitur "pin komentar",
// jadi komentar diposting otomatis dan pin dilakukan manual (1 ketukan).
// ----------------------------------------------------------------------------
const PENDING_COMMENTS_PATH = path.join(__dirname, 'pending_comments.json');

function addPendingComment(videoId, text) {
  const list = loadJson(PENDING_COMMENTS_PATH, []);
  list.push({ videoId, text, createdAt: Date.now() });
  fs.writeFileSync(PENDING_COMMENTS_PATH, JSON.stringify(list, null, 2));
}

async function postFirstComment(youtube, videoId, text) {
  try {
    await youtube.commentThreads.insert({
      part: ['snippet'],
      requestBody: {
        snippet: { videoId, topLevelComment: { snippet: { textOriginal: text } } },
      },
    });
    console.log('   💬 Komentar pertama diposting otomatis!');
    console.log(`   📌 Tinggal PIN 1 ketukan: buka https://youtube.com/shorts/${videoId} → titik tiga di komentar → "Sematkan" (Pin).`);
    return true;
  } catch (err) {
    const msg = String(err.message || err);
    console.warn('   ⚠️ Komentar pertama gagal diposting:', msg.slice(0, 160));
    if (/insufficient|scope|permission|forbidden|403/i.test(msg)) {
      console.warn('      → Izin token kurang. Hapus youtube-token.json lalu jalankan ulang: node youtube-auth.cjs');
    } else if (/commentsDisabled|disabled/i.test(msg)) {
      console.warn('      → Komentar dimatikan pada video ini (cek pengaturan komentar di YouTube Studio).');
    }
    return false;
  }
}

async function flushPendingComments(force = false) {
  if (!force && (!YT_UPLOAD || !YT_AUTO_COMMENT)) return;
  const list = loadJson(PENDING_COMMENTS_PATH, []);
  if (!list.length) {
    if (force) console.log('ℹ️ Tidak ada komentar tertunda.');
    return;
  }
  const auth = buildOAuthClient(YT_TOKEN_PATH);
  if (!auth) return;
  const youtube = google.youtube({ version: 'v3', auth });

  const keep = [];
  for (const item of list) {
    if (Date.now() - item.createdAt > 14 * 24 * 60 * 60 * 1000) continue; // kedaluwarsa 14 hari
    try {
      const res = await youtube.videos.list({ part: ['status'], id: [item.videoId] });
      const video = res.data.items && res.data.items[0];
      if (!video) continue; // video sudah dihapus
      if (video.status.privacyStatus === 'private') {
        if (force) console.log(`   ⏳ ${item.videoId} masih PRIVATE, komentar menunggu video dipublikasikan.`);
        keep.push(item);
        continue;
      }
      const ok = await postFirstComment(youtube, item.videoId, item.text);
      if (!ok) keep.push(item);
    } catch (err) {
      console.warn('   ⚠️ Cek komentar tertunda gagal:', String(err.message).slice(0, 120));
      keep.push(item);
    }
  }
  fs.writeFileSync(PENDING_COMMENTS_PATH, JSON.stringify(keep, null, 2));
}

// ============================================================================
// THUMBNAIL OTOMATIS (murni dibuat dari topik, bukan potongan video)
//   THUMBNAIL=true|false          : aktif/nonaktif (default true)
//   Gratis sepenuhnya: dirender Remotion dari karakter 3D (tanpa API gambar berbayar)
// ============================================================================
const THUMBNAIL_ON = String(process.env.THUMBNAIL || 'true').toLowerCase() !== 'false';


function shrinkThumb(inPath, outPath) {
  const { spawnSync } = require('child_process');
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', inPath, '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920', '-q:v', '3', outPath], { stdio: 'ignore' });
  if (r.status === 0 && fs.existsSync(outPath) && fs.statSync(outPath).size < 1.95 * 1024 * 1024) return true;
  return false;
}


function pickThumbScene(scenes) {
  const list = (scenes || []).filter((s) => Array.isArray(s.cast) && s.cast.length);
  if (!list.length) return null;
  const hot = list.find((s, i) => i > 0 && s.cast.some((c) => /kaget|takut|panik|sedih|marah|cemas/i.test(String(c.emotion || ''))));
  const s = hot || list[Math.min(1, list.length - 1)];
  return { set: s.set, waktu: s.waktu, prop: s.prop, cast: s.cast.map((c) => ({ role: c.role, slot: c.slot, pose: c.pose, emotion: c.emotion })) };
}

function thumbViaRemotion(story, scenes, outPath) {
  return new Promise((resolve, reject) => {
    const propsPath = outPath + '.props.json';
    fs.writeFileSync(propsPath, JSON.stringify({
      title: story.thumbTitle || story.hookText || story.topicBadge,
      ribbon: story.thumbRibbon || '',
      badge: story.topicBadge,
      scene: pickThumbScene(scenes),
      seed: Math.floor(Math.random() * 90000),
    }));
    const isWin = process.platform === 'win32';
    const q = (x) => (isWin ? `"${x}"` : x);
    const args = ['remotion', 'still', 'Thumbnail', q(outPath), `--props=${q(propsPath)}`, '--frame=0', '--image-format=jpeg', '--jpeg-quality=90',
      `--gl=${process.env.REMOTION_GL || (process.platform === 'linux' ? 'swangle' : 'angle')}`];
    const child = spawn('npx', args, { cwd: __dirname, shell: isWin, stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    if (child.stderr) child.stderr.on('data', (d) => { err += d.toString(); });
    child.on('error', reject);
    child.on('close', (code) => {
      try { fs.unlinkSync(propsPath); } catch (_) {}
      if (code === 0 && fs.existsSync(outPath)) resolve(outPath);
      else reject(new Error(`render thumbnail gagal (kode ${code}) ${err.slice(-200)}`));
    });
  });
}

async function generateThumbnail(story, scenes, outPath) {
  if (!THUMBNAIL_ON) return null;
  try {
    await thumbViaRemotion(story, scenes, outPath);
    console.log('   🖼️ Thumbnail dibuat dari karakter 3D (gratis).');
    return outPath;
  } catch (e) {
    console.warn(`   ⚠️ Thumbnail gagal dibuat: ${String(e.message).slice(0, 160)}`);
    return null;
  }
}

async function setYouTubeThumbnail(youtube, videoId, thumbPath) {
  if (!thumbPath || !fs.existsSync(thumbPath)) return false;
  try {
    await youtube.thumbnails.set({ videoId, media: { mimeType: 'image/jpeg', body: fs.createReadStream(thumbPath) } });
    console.log('   🖼️ Thumbnail terpasang ke video.');
    return true;
  } catch (err) {
    const msg = String(err.message || err);
    console.warn('   ⚠️ Thumbnail gagal dipasang:', msg.slice(0, 140));
    if (/insufficient|scope|permission/i.test(msg)) console.warn('      → Izin token kurang: hapus youtube-token.json lalu jalankan ulang node youtube-auth.cjs (izin sudah ditambah).');
    if (/custom thumbnail|verif|forbidden/i.test(msg)) console.warn('      → Pastikan channel sudah terverifikasi nomor HP (youtube.com/verify) agar boleh thumbnail kustom.');
    return false;
  }
}

async function uploadToYouTube(mp4Path, story, thumbPath = null) {
  const auth = buildOAuthClient(YT_TOKEN_PATH);
  if (!auth) {
    throw new Error('youtube-token.json belum ada. Jalankan "node youtube-auth.cjs" dulu!');
  }

  const youtube = google.youtube({ version: 'v3', auth });

  const slotMs = await claimPublishSlot(youtube);
  const statusBody = {
    privacyStatus: slotMs ? 'private' : YT_PRIVACY,
    selfDeclaredMadeForKids: false,
    containsSyntheticMedia: YT_SYNTHETIC_MEDIA,
    embeddable: true,
    publicStatsViewable: true,
  };
  if (slotMs) {
    statusBody.publishAt = new Date(slotMs).toISOString();
    console.log(`   🗓️ Dijadwalkan tayang: ${new Date(slotMs).toLocaleString('id-ID')} (otomatis publik)`);
  }

  const response = await youtube.videos.insert({
    part: ['snippet', 'status'],
    requestBody: {
      snippet: {
        title: story.youtubeTitle.slice(0, 100),
        description: story.ytDescription,
        tags: story.ytTags,
        categoryId: '28',
        defaultLanguage: 'id',
        defaultAudioLanguage: 'id',
      },
      status: statusBody,
    },
    media: { body: fs.createReadStream(mp4Path) },
  });

  const videoId = response.data.id;
  await setYouTubeThumbnail(youtube, videoId, thumbPath);
  const actualPrivacy = response.data.status?.privacyStatus || YT_PRIVACY;

  if (slotMs && !response.data.status?.publishAt) {
    console.warn('   ⚠️ publishAt tidak diterima server (project belum diaudit?). Video tetap PRIVATE: ubah ke Publik manual di jam ramai.');
  }
  if (!slotMs && YT_PRIVACY === 'public' && actualPrivacy === 'private') {
    console.warn(
      '   ⚠️ Server YouTube mengunci video menjadi PRIVATE karena project Google Cloud belum diaudit YouTube API.'
    );
  }

  if (YT_AUTO_COMMENT && story.firstComment) {
    if (actualPrivacy === 'private') {
      // Video private: komentar disimpan dan diposting otomatis begitu video kamu ubah ke Publik/Unlisted
      addPendingComment(videoId, story.firstComment);
      console.log(`   💬 Komentar pertama disimpan, otomatis diposting saat video dipublikasikan: "${story.firstComment}"`);
    } else {
      await postFirstComment(youtube, videoId, story.firstComment);
    }
  }

  return { ...response.data, actualPrivacy };
}

function removeLocalVideo(file) {
  if (KEEP_LOCAL || !file) return;
  try {
    if (fs.existsSync(file)) {
      fs.unlinkSync(file);
      console.log(`🗑️ File lokal dihapus (sudah terunggah): ${path.basename(file)}`);
    }
  } catch (err) {
    console.warn(`⚠️ Gagal menghapus file lokal ${path.basename(file)}: ${err.message}`);
  }
}

async function flushPendingUploads() {
  const list = loadPending();
  if (list.length === 0) return;

  console.log(`📤 Mencoba mengunggah ulang ${list.length} video yang tertunda...`);
  const remaining = [];
  for (const item of list) {
    if (!fs.existsSync(item.path)) continue;
    try {
      const up = await uploadToGoogleDrive(item.path, item.fileName, item.description);
      console.log(`   ✅ Terunggah: ${up.name} -> ${up.webViewLink}`);
      removeLocalVideo(item.path);
    } catch (err) {
      console.warn(`   ⚠️ Masih gagal mengunggah ${item.fileName}: ${err.message}`);
      remaining.push(item);
    }
  }
  savePending(remaining);
}

// ============================================================================
// 9. BERSIHKAN VIDEO LAMA DI out/
// ============================================================================
function cleanupOldOutputs() {
  try {
    const pendingPaths = new Set(loadPending().map((p) => path.resolve(p.path)));
    const limit = Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000;

    for (const f of fs.readdirSync(OUT_DIR)) {
      if (!/\.(mp4|png)$/i.test(f)) continue;
      const full = path.join(OUT_DIR, f);
      if (pendingPaths.has(path.resolve(full))) continue;
      if (fs.statSync(full).mtimeMs < limit) {
        fs.unlinkSync(full);
        console.log(`🧹 Hapus file lama: ${f}`);
      }
    }
  } catch (err) {
    console.warn('⚠️ Gagal membersihkan folder out:', err.message);
  }
}

// ============================================================================
// 10. EKSEKUSI SIKLUS + LOOP NONSTOP
// ============================================================================
let isRunning = false;
let nextFullAt = 0;
let lastCycleOk = true;

function scheduleNext(delayMs, mode) {
  const nextRunTime = new Date(Date.now() + delayMs).toLocaleString('id-ID');
  const label = mode === 'uploadOnly' ? 'percobaan unggah ulang' : 'produksi berikutnya';
  console.log(`⏳ Jadwal ${label}: ${nextRunTime}`);
  setTimeout(() => runSingleCycle(mode), delayMs);
}

async function runSingleCycle(mode = 'full') {
  if (isRunning) return;
  isRunning = true;

  const stamp = Date.now();
  const wavFileName = `auto_vo_${stamp}.wav`;
  const propsFileName = `auto_props_${stamp}.json`;
  const wavFullPath = path.join(PUBLIC_DIR, wavFileName);
  const propsFullPath = path.join(PUBLIC_DIR, propsFileName);

  let nextMode = 'full';
  let nextDelay = PRODUCE_TIMES.length ? Math.max(60 * 1000, nextClockTime(PRODUCE_TIMES, Date.now()) - Date.now()) : INTERVAL_MS;

  console.log('\n======================================================');
  console.log(
    `🚀 [${new Date().toLocaleString('id-ID')}] ${
      mode === 'uploadOnly' ? 'UNGGAH ULANG' : 'MEMULAI PRODUKSI'
    } (${GEMINI_KEYS.length} API Key aktif | Durasi mengikuti suara | YT: ${YT_UPLOAD ? YT_PRIVACY : 'OFF'})`
  );
  console.log('======================================================');

  try {
    if (mode === 'uploadOnly') {
      await flushPendingUploads();
      if (loadPending().length > 0) {
        nextMode = 'uploadOnly';
        nextDelay = RETRY_MS;
      } else {
        nextDelay = Math.max(60 * 1000, nextFullAt - Date.now());
      }
      return;
    }

    nextFullAt = PRODUCE_TIMES.length ? nextClockTime(PRODUCE_TIMES, Date.now()) : Date.now() + INTERVAL_MS;

    try {
      await flushPendingUploads();
    } catch (err) {
      console.warn('⚠️ Gagal memproses antrian upload:', err.message);
    }
    try {
      await flushPendingComments();
    } catch (err) {
      console.warn('⚠️ Gagal memproses komentar tertunda:', err.message);
    }

    if (await queueIsFull()) {
      console.log(`⏸️ Sudah ada ${globalThis.__queueCount ?? '?'} video terjadwal di YouTube (batas ${MAX_QUEUE_SLOTS}). Produksi dilewati dulu; kalau ada yang kamu hapus, slotnya terisi lagi di siklus berikutnya.`);
      return;
    }

    console.log('📝 [1/4] Membuat naskah & storyboard 3D dengan Gemini...');
    const story = await generateScriptAndStoryboard();
    console.log(`   Judul  : ${story.youtubeTitle}`);
    console.log(`   Lokasi : ${story.place} | Adegan: ${story.scenes.length}`);
    console.log(`   Properti: ${story.scenes.map((s) => s.prop || '-').join(' -> ')}`);
    if (story.seriesName) console.log(`   Seri: ${story.seriesName}`);

    console.log(`🎙️ [2/4] Merekam voiceover dengan suara "${TTS_VOICE}"...`);
    const { voiceDurationSec, timedScenes, mouth } = await generateVoiceoverPuck(story.scenes, wavFullPath);
    // Durasi total: suara + kartu penutup. Jika kurang dari target, kartu penutup diperpanjang (maks 4.5 dtk).
    let totalDurationSec = voiceDurationSec + OUTRO_SEC;
    if (totalDurationSec > MAX_VIDEO_SEC) {
      console.warn(`   ⚠️ Suara ${voiceDurationSec}s terlalu panjang untuk batas ${MAX_VIDEO_SEC}s, kartu penutup dipersingkat.`);
      totalDurationSec = MAX_VIDEO_SEC;
    }
    totalDurationSec = Math.max(8, Number(totalDurationSec.toFixed(1)));
    console.log(
      `   Durasi suara: ${voiceDurationSec}s → Total video: ${totalDurationSec}s (durasi mengikuti suara)`
    );
    if (mouth.open.length) console.log(`   Lip-sync dari suara siap (${mouth.open.length} frame, nada rata-rata ~${mouth.pitchMedianHz || '?'} Hz)`);

    const safeSlug =
      story.youtubeTitle
        .replace(/#[^\s#]+/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 45) || `infinite_it_${stamp}`;
    const mp4FileName = `${safeSlug}_${stamp}.mp4`;
    const mp4FullPath = path.join(OUT_DIR, mp4FileName);

    const propsPayload = {
      audioFile: wavFileName,
      bgmFile: fs.existsSync(path.join(PUBLIC_DIR, 'bgm.wav')) ? 'bgm.wav' : '',
      sfxFile: fs.existsSync(path.join(PUBLIC_DIR, 'sfx-whoosh.wav')) ? 'sfx-whoosh.wav' : '',
      durationInSeconds: totalDurationSec,
      voiceDurationSec,
      topic: story.topicBadge,
      topicBadge: story.topicBadge,
      hookText: story.hookText,
      seriesName: story.seriesName || '',
      place: story.place,
      stageMode: timedScenes[0]?.stage || 'presenter_stage',
      scenes: timedScenes,
      subtitles: [],
      mouthOpen: mouth.open,
      mouthWide: mouth.wide,
      mouthEmph: mouth.emph,
      outroTitle: story.outroTitle,
      outroDesc: story.outroDesc,
    };
    fs.writeFileSync(propsFullPath, JSON.stringify(propsPayload, null, 2));

    console.log('🎬 [3/4] Merender video 3D Remotion (harap tunggu)...');
    await renderRemotionVideo(propsFullPath, mp4FullPath);
    console.log(`   Render selesai: out/${mp4FileName}`);

    saveHistory({ title: story.youtubeTitle, ...story.meta });

    let thumbPath = null;
    try {
      thumbPath = await generateThumbnail(story, timedScenes, path.join(OUT_DIR, `${safeSlug}_${stamp}_thumb.jpg`));
    } catch (thErr) {
      console.warn('   ⚠️ Thumbnail dilewati:', thErr.message);
    }

    console.log('☁️ [4/4] Mengunggah video ke Google Drive & YouTube...');
    const driveDescription = [
      `JUDUL:\n${story.youtubeTitle}`,
      `DESKRIPSI:\n${story.ytDescription}`,
      `TAGS: ${story.ytTags.join(', ')}`,
      `KOMENTAR PERTAMA (pin 1 ketukan di YouTube):\n${story.firstComment || story.outroTitle}`,
      `NASKAH:\n${story.scenes.map((s) => s.subtitle).join(' ')}`,
    ].join('\n\n');

    let driveOk = false;
    try {
      const uploaded = await uploadToGoogleDrive(mp4FullPath, mp4FileName, driveDescription);
      driveOk = true;
      console.log('✅ SUKSES TERUPLOAD KE GOOGLE DRIVE!');
      console.log(`   Nama File : ${uploaded.name}`);
      console.log(`   Link Drive: ${uploaded.webViewLink}`);
    } catch (uploadErr) {
      console.error('❌ Upload Drive gagal, video disimpan & dicoba lagi nanti:', uploadErr.message);
      const pending = loadPending();
      pending.push({ path: mp4FullPath, fileName: mp4FileName, description: driveDescription });
      savePending(pending);
      nextMode = 'uploadOnly';
      nextDelay = RETRY_MS;
    }

    let ytOk = !YT_UPLOAD;
    if (YT_UPLOAD) {
      try {
        const yt = await uploadToYouTube(mp4FullPath, story, thumbPath);
        ytOk = true;
        console.log(`▶️ SUKSES TERUPLOAD KE YOUTUBE (${yt.actualPrivacy} | AI=${YT_SYNTHETIC_MEDIA} | Kids=false)!`);
        console.log(`   https://youtube.com/shorts/${yt.id}`);
      } catch (ytErr) {
        console.error('❌ Upload YouTube gagal (video tetap aman di Drive/out):', ytErr.message);
      }
    }

    if (driveOk && ytOk) {
      removeLocalVideo(mp4FullPath);
    }
    if (thumbPath && !KEEP_LOCAL) { try { fs.unlinkSync(thumbPath); } catch (_) {} }

    cleanupOldOutputs();
  } catch (err) {
    lastCycleOk = false;
    console.error('❌ Terjadi error pada siklus ini:', err.message);
    nextMode = 'full';
    nextDelay = RETRY_MS;
    nextFullAt = Date.now() + RETRY_MS;
  } finally {
    try {
      if (fs.existsSync(wavFullPath)) fs.unlinkSync(wavFullPath);
      if (fs.existsSync(propsFullPath)) fs.unlinkSync(propsFullPath);
    } catch (_) {}

    isRunning = false;
    if (ONCE_MODE) return; // tidak menjadwalkan siklus berikutnya; proses akan keluar
    if (nextMode === 'full' && PRODUCE_TIMES.length && nextDelay !== RETRY_MS) {
      // hitung ulang dari jam sekarang (siklus yang lama tidak boleh menggeser jam produksi)
      nextDelay = Math.max(60 * 1000, nextClockTime(PRODUCE_TIMES, Date.now()) - Date.now());
    }
    scheduleNext(nextDelay, nextMode);
  }
}

// ============================================================================
// VIDEO PANJANG (landscape 16:9, cerita 3D bersambung) - dibuat tiap N hari
//   node auto-pilot.cjs --long [--force]   -> buat 1 video panjang bila sudah waktunya
//   node auto-pilot.cjs --check-long       -> dipakai GitHub Actions (due=true/false)
//   LONG_EVERY_DAYS=2  LONG_TARGET_SEC=420  LONG_PUBLISH_TIME=15:00  LONG_RENDER_SCALE=0.5  LONG_CHAPTERS=5
// ============================================================================
const LONG_FILE = path.join(__dirname, 'long_history.json');
const LONG_EVERY_DAYS = Math.max(1, Number(process.env.LONG_EVERY_DAYS) || 2);
const LONG_TARGET_SEC = Math.min(600, Math.max(180, Number(process.env.LONG_TARGET_SEC) || 420));
const LONG_CHAPTERS = Math.min(7, Math.max(3, Number(process.env.LONG_CHAPTERS) || 5));
const LONG_PUBLISH_TIME = String(process.env.LONG_PUBLISH_TIME || '15:00').trim();
const LONG_FPS = 24;
const LONG_OUTRO_SEC = 6;

function loadLongHistory() {
  const l = loadJson(LONG_FILE, []);
  return Array.isArray(l) ? l : [];
}
function saveLongHistory(entry) {
  const l = loadLongHistory();
  l.push({ ...entry, at: Date.now() });
  fs.writeFileSync(LONG_FILE, JSON.stringify(l.slice(-100), null, 2));
}
function longIsDue() {
  const l = loadLongHistory();
  const last = l[l.length - 1];
  if (!last) return true;
  return Date.now() - last.at >= (LONG_EVERY_DAYS * 24 - 4) * 3600 * 1000; // toleransi 4 jam untuk jitter cron
}
function nextLongPublishAt() {
  const [hh, mm] = LONG_PUBLISH_TIME.split(':').map((x) => Number(x) || 0);
  const d = new Date();
  d.setHours(hh, mm, 0, 0);
  while (d.getTime() < Date.now() + 3 * 3600 * 1000) d.setDate(d.getDate() + 1);
  return d.getTime();
}
const fmtTs = (sec) => {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function longListsBlock() {
  const lines = (obj) => Object.entries(obj).map(([k, v]) => `  - ${k}: ${v}`).join('\n');
  return { sets: lines(STORY_SETS), cast: castLines() };
}

function buildLongOutlinePrompt({ topicPick, winners = [], existingTitles = [], recentSeries = [] }) {
  const { sets, cast } = longListsBlock();
  const mins = Math.round(LONG_TARGET_SEC / 60);
  return `Kamu adalah penulis video panjang channel edukasi IT "INFINITE IT" (animasi 3D berkarakter, bahasa Indonesia santai). Susun KERANGKA satu video panjang berdurasi sekitar ${mins} menit berbentuk CERITA BERSAMBUNG ${LONG_CHAPTERS} BAB dari topik berikut.

TOPIK ILMU: ${topicPick.topic}
KATEGORI: ${topicPick.category}
${winners.length ? `\nKONSEP TERBUKTI di channel ini (views tertinggi), tiru POLA hook/sudut/emosinya, bukan topiknya:\n${winners.map((w, i) => `  ${i + 1}. "${String(w.title).replace(/#\S+/g, '').trim()}" (${w.views} views)`).join('\n')}\n` : ''}
STANDAR KONSEP:
 - SATU janji besar untuk penonton yang jelas dalam 2 detik pertama, satu twist kuat, satu pelajaran utama. Ada taruhan/kerugian nyata yang terasa.
 - Penonton video panjang bertahan karena rasa penasaran: tiap bab berakhir dengan pertanyaan atau kejutan kecil yang dijawab bab berikutnya.
 - Eskalasi jelas: bab 1 kejadian + hook; bab 2 masalah membesar/penyelidikan; bab 3 bedah teknis dengan analogi sehari-hari; bab 4 solusi langkah praktis yang dipraktikkan tokoh; bab terakhir penutup TERSIRAT (orang-orang sekitar mengalami hal serupa dan butuh bantuan; tanpa menyebut usaha/bisnis/jualan/jasa/modal/cuan/harga), ringkasan pelajaran, ajakan Simpan/Follow.
 - Fakta teknis akurat. Jangan mengarang statistik resmi atau menyebut korban/merek nyata. Cerita FIKSI terinspirasi kejadian umum. Jangan mengajarkan cara menyerang orang lain.
 - Judul yang SUDAH ada di channel (cari sudut berbeda): [${existingTitles.slice(0, 60).map((t) => String(t).replace(/#\S+/g, '').trim()).join(' | ') || 'belum ada'}]
 - Nama seri yang sudah dipakai: [${recentSeries.join(' | ') || 'belum ada'}]

KARAKTER ("role") beserta sifat & gaya bicaranya (pilih 3-5 tokoh inti; "host" = Kak Infi, wajib ada sebagai pemandu penjelasan):
${cast}
LOKASI ("set") yang tersedia (tiap bab pilih 1 lokasi utama; total minimal 3 lokasi berbeda; hindari bolak-balik A-B-A):
${sets}

OUTPUT HANYA JSON murni:
{
 "seriesName": "nama seri catchy",
 "youtubeTitle": "judul video panjang berbasis cerita/penasaran + 2 hashtag (maks 95 karakter, JANGAN pakai #Shorts)",
 "topicBadge": "2-3 kata kapital",
 "hookText": "2-4 kata KAPITAL penarik penasaran",
 "thumbTitle": "2-4 kata KAPITAL clickbait JUJUR untuk thumbnail (maks 22 karakter)",
 "thumbRibbon": "2-4 kata KAPITAL penegas dampak (maks 24 karakter)",
 "ytDescription": "ringkasan cerita memancing penasaran + 3 poin pelajaran + ajakan follow INFINITE IT + 8-10 hashtag (tanpa #Shorts; JANGAN menyebut ide usaha/bisnis)",
 "ytTags": ["12-15 kata kunci SEO tanpa #"],
 "firstComment": "1 pertanyaan komentar yang mengajak penonton berbagi pengalaman",
 "outroTitle": "pertanyaan ajakan singkat tentang pengalaman/pendapat penonton (maks 55 karakter)",
 "outroDesc": "1 kalimat ajakan follow INFINITE IT",
 "cast": ["host", "role lain", "role lain"],
 "chapters": [
  { "title": "judul bab 2-5 kata", "goal": "apa yang terjadi/dijelaskan di bab ini, 2 kalimat, termasuk cliffhanger penutup bab", "set": "id lokasi utama", "waktu": "pagi|siang|sore|malam" }
 ]
}
Jumlah "chapters" harus tepat ${LONG_CHAPTERS}.`;
}

function buildLongChapterPrompt({ outline, k, prevTail, words, topicPick, recentSets }) {
  const N = outline.chapters.length;
  const ch = outline.chapters[k];
  // Ambil blok aturan (suara, kontinuitas visual, daftar komponen) & skema adegan dari prompt Shorts agar tetap konsisten.
  const base = buildStoryPrompt({ topicPick, recentHooks: [], existingTitles: [], recentSeries: [], recentSets, winners: [] });
  const iRules = base.indexOf('ATURAN SUARA');
  const iJson = base.indexOf('ATURAN JSON OUTPUT');
  const iScenes = base.indexOf(' "scenes": [');
  const rules = iRules >= 0 && iJson > iRules ? base.slice(iRules, iJson) : '';
  const schema = iScenes >= 0 ? `{\n${base.slice(iScenes)}` : '{ "scenes": [] }';
  const isFirst = k === 0;
  const isLast = k === N - 1;
  return `Kamu adalah penulis naskah video panjang "INFINITE IT" (cerita 3D berkarakter bersambung, bahasa lisan santai Indonesia). Tulis BAB ${k + 1} dari ${N}: "${ch.title}".

PREMIS VIDEO: ${outline.youtubeTitle}
SERI: ${outline.seriesName}
TOPIK ILMU YANG HARUS TERSELIP: ${topicPick.topic}
TOKOH INTI: ${outline.cast.join(', ')} (host = Kak Infi pemandu penjelasan)
URUTAN BAB: ${outline.chapters.map((c, i) => `${i + 1}. ${c.title}`).join(' | ')}

TUJUAN BAB INI: ${ch.goal}
LOKASI UTAMA BAB INI: ${ch.set} (waktu ${ch.waktu || 'siang'}); boleh pindah ke satu lokasi lain bila cerita berpindah.
${prevTail ? `\nBAB SEBELUMNYA ditutup dengan: "${prevTail}"\nLanjutkan mulus dari sini, JANGAN memperkenalkan ulang tokoh atau mengulang kejadian.\n` : ''}
UKURAN BAB: 11-16 adegan, total sekitar ${words} kata (boleh ±10%), tiap adegan 1-2 kalimat pendek (10-24 kata), ritme cepat dan hidup, tanpa adegan filler.
${isFirst ? `ADEGAN 1 = HOOK JOSS: maks 12 kata, langsung di tengah masalah/kejadian (in medias res), tanpa salam/perkenalan/"Tahukah kamu", wajib ada kerugian nyata/kontradiksi/fakta kontras, berakhir dengan celah penasaran.\n` : ''}${!isLast ? `ADEGAN TERAKHIR BAB: cliffhanger kecil (pertanyaan/kejutan) yang menggiring ke bab berikutnya.\n` : `BAB TERAKHIR: tunjukkan lewat KEJADIAN/DIALOG bahwa masalah ini dialami banyak orang di sekitar dan ada yang butuh bantuan (penonton menyimpulkan sendiri peluangnya). DILARANG menyebut: usaha, bisnis, jualan, berjualan, dagang, jasa, modal, untung, cuan, omzet, buka toko, rintis, startup, harga. Tutup dengan ringkasan satu kalimat pelajaran + ajakan Simpan/Follow.\n`}
${rules}
Untuk bab ini: tokoh yang tampil hanya dari TOKOH INTI; speaker yang bukan host/narator berbicara orang pertama.

OUTPUT HANYA JSON murni dengan skema adegan berikut (tanpa markdown):
${schema}`;
}

async function generateLongStory() {
  const history = loadHistory();
  const existingTitles = await fetchChannelTitles();
  const topicPick = pickTopic(history, existingTitles, CHANNEL_WINNERS);
  const recentSeries = history.slice(-8).map((h) => h.series).filter(Boolean);
  const recentSetList = [...new Set(history.slice(-4).flatMap((h) => String(h.stageSeq || '').split('>')).filter((x) => STORY_SETS[x] && x !== 'studio'))];
  const wps = Math.max(2.0, loadWps());
  const totalWords = Math.round(LONG_TARGET_SEC * wps);
  console.log(`   Topik : ${topicPick.topic}${topicPick.fromWinner ? '  (mengikuti kategori video terlaris)' : ''}`);
  console.log(`   Target: ~${Math.round(LONG_TARGET_SEC / 60)} menit, ${LONG_CHAPTERS} bab, ±${totalWords} kata`);

  // ---- 1) Kerangka ----
  let outline = null;
  let lastErr = null;
  for (let attempt = 1; attempt <= 3 && !outline; attempt++) {
    try {
      const data = await callGeminiWithFailover(TEXT_MODELS, {
        contents: [{ parts: [{ text: buildLongOutlinePrompt({ topicPick, winners: CHANNEL_WINNERS, existingTitles, recentSeries }) }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.85 },
      }, 120000);
      const o = extractJson(data?.candidates?.[0]?.content?.parts?.[0]?.text || '');
      if (!o || !Array.isArray(o.chapters) || o.chapters.length < 3) throw new Error('Kerangka bab tidak valid.');
      o.chapters = o.chapters.slice(0, LONG_CHAPTERS).map((c) => ({
        title: String(c.title || 'Bab').slice(0, 40),
        goal: String(c.goal || '').slice(0, 400),
        set: STORY_SETS[c.set] ? c.set : 'studio',
        waktu: STORY_WAKTU.includes(c.waktu) ? c.waktu : 'siang',
      }));
      o.cast = (Array.isArray(o.cast) ? o.cast : []).filter((r) => r === 'host' || CAST_ROLES.includes(r));
      if (!o.cast.includes('host')) o.cast.unshift('host');
      if (o.cast.length < 3) o.cast.push(...['raka', 'ibu', 'bapak'].filter((r) => !o.cast.includes(r)).slice(0, 3 - o.cast.length));
      o.youtubeTitle = String(o.youtubeTitle || topicPick.topic);
      o.seriesName = String(o.seriesName || '');
      outline = o;
    } catch (err) {
      lastErr = err;
      console.warn(`⚠️ Kerangka percobaan ${attempt}/3 ditolak: ${String(err.message).slice(0, 120)}`);
    }
  }
  if (!outline) throw lastErr || new Error('Gagal membuat kerangka video panjang.');
  console.log(`   Judul  : ${outline.youtubeTitle}`);
  console.log(`   Bab    : ${outline.chapters.map((c, i) => `${i + 1}.${c.title}`).join(' | ')}`);

  // ---- 2) Naskah per bab ----
  const perChapter = Math.round(totalWords / outline.chapters.length);
  const allScenes = [];
  let prevTail = '';
  for (let k = 0; k < outline.chapters.length; k++) {
    let chScenes = null;
    for (let attempt = 1; attempt <= 3 && !chScenes; attempt++) {
      try {
        const data = await callGeminiWithFailover(TEXT_MODELS, {
          contents: [{ parts: [{ text: buildLongChapterPrompt({ outline, k, prevTail, words: perChapter, topicPick, recentSets: recentSetList }) }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.8 },
        }, 150000);
        const j = extractJson(data?.candidates?.[0]?.content?.parts?.[0]?.text || '');
        const arr = (j && Array.isArray(j.scenes) ? j.scenes : []).filter((s) => s && typeof s.phonetic === 'string' && s.phonetic.trim());
        const w = arr.reduce((a, s) => a + s.phonetic.trim().split(/\s+/).length, 0);
        if (arr.length < 8) throw new Error(`terlalu sedikit adegan (${arr.length})`);
        if (w < perChapter * 0.6 || w > perChapter * 1.5) throw new Error(`jumlah kata ${w} jauh dari target ${perChapter}`);
        chScenes = arr;
      } catch (err) {
        lastErr = err;
        console.warn(`⚠️ Bab ${k + 1} percobaan ${attempt}/3 ditolak: ${String(err.message).slice(0, 120)}`);
      }
    }
    if (!chScenes) throw lastErr || new Error(`Bab ${k + 1} gagal dibuat.`);
    chScenes.forEach((s) => { s.chap = k; s.timeBadge = `BAB ${k + 1}: ${outline.chapters[k].title}`.slice(0, 30); });
    allScenes.push(...chScenes);
    prevTail = chScenes.slice(-2).map((s) => s.phonetic).join(' ').slice(0, 260);
    console.log(`   ✍️ Bab ${k + 1}/${outline.chapters.length} selesai (${chScenes.length} adegan).`);
  }

  const parsed = { ...outline, scenes: allScenes };
  const story = sanitizeCinematic(parsed, topicPick, recentSetList, { long: true, wordsMin: Math.round(totalWords * 0.7), wordsMax: Math.round(totalWords * 1.4) });
  story.chapterTitles = outline.chapters.map((c) => c.title);
  story.meta = {
    topic: topicPick.topic,
    category: topicPick.category,
    series: story.seriesName || '',
    hook: story.scenes[0].subtitle,
    stageSeq: story.stageSeq,
  };
  return story;
}

function renderLongThumbnail(story, scenes, outPath) {
  return new Promise((resolve, reject) => {
    const hot = pickThumbScene(scenes) || { set: 'studio', waktu: 'siang', prop: null, cast: [{ role: 'host', pose: 'shocked_alert', emotion: 'kaget' }] };
    const main = hot.cast.find((c) => c.role !== 'host') || hot.cast[0];
    const props = {
      durationInSeconds: 6,
      voiceDurationSec: 0,
      topic: story.topicBadge,
      topicBadge: story.topicBadge,
      place: 'modern_studio',
      thumbTitle: story.thumbTitle || story.hookText || story.topicBadge,
      thumbRibbon: story.thumbRibbon || '',
      scenes: [{ start: 0, end: 6, action: 'explain', set: hot.set, waktu: hot.waktu, shot: 'standard', speaker: main.role, prop: hot.prop || null, text: '', subtitle: '', cast: [{ role: main.role, slot: 'R', pose: 'shocked_alert', emotion: /takut|kaget/.test(main.emotion || '') ? main.emotion : 'kaget' }] }],
    };
    const propsPath = outPath + '.props.json';
    fs.writeFileSync(propsPath, JSON.stringify(props));
    const isWin = process.platform === 'win32';
    const q = (x) => (isWin ? `"${x}"` : x);
    const args = ['remotion', 'still', 'LongStory', q(outPath), `--props=${q(propsPath)}`, '--frame=36', '--scale=0.6667', '--image-format=jpeg', '--jpeg-quality=88',
      `--gl=${process.env.REMOTION_GL || (process.platform === 'linux' ? 'swangle' : 'angle')}`];
    const child = spawn('npx', args, { cwd: __dirname, shell: isWin, stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    if (child.stderr) child.stderr.on('data', (d) => { err += d.toString(); });
    child.on('error', reject);
    child.on('close', (code) => {
      try { fs.unlinkSync(propsPath); } catch (_) {}
      if (code === 0 && fs.existsSync(outPath)) resolve(outPath);
      else reject(new Error(`render thumbnail panjang gagal (kode ${code}) ${err.slice(-200)}`));
    });
  });
}

async function uploadLongToYouTube(mp4Path, story, thumbPath, chapterLines) {
  const auth = buildOAuthClient(YT_TOKEN_PATH);
  if (!auth) throw new Error('youtube-token.json belum ada. Jalankan "node youtube-auth.cjs" dulu!');
  const youtube = google.youtube({ version: 'v3', auth });
  const publishMs = nextLongPublishAt();
  const description = `${story.ytDescription}\n\n⏱️ BAB:\n${chapterLines.join('\n')}`.slice(0, 4900);
  const response = await youtube.videos.insert({
    part: ['snippet', 'status'],
    requestBody: {
      snippet: {
        title: story.youtubeTitle.slice(0, 100),
        description,
        tags: story.ytTags,
        categoryId: '28',
        defaultLanguage: 'id',
        defaultAudioLanguage: 'id',
      },
      status: {
        privacyStatus: 'private',
        publishAt: new Date(publishMs).toISOString(),
        selfDeclaredMadeForKids: false,
        containsSyntheticMedia: YT_SYNTHETIC_MEDIA,
        embeddable: true,
        publicStatsViewable: true,
      },
    },
    media: { body: fs.createReadStream(mp4Path) },
  });
  const videoId = response.data.id;
  console.log(`   🗓️ Video panjang dijadwalkan tayang: ${new Date(publishMs).toLocaleString('id-ID')}`);
  await setYouTubeThumbnail(youtube, videoId, thumbPath);
  if (YT_AUTO_COMMENT && story.firstComment) {
    addPendingComment(videoId, story.firstComment);
    console.log(`   💬 Komentar pertama disimpan, diposting otomatis saat video tayang: "${story.firstComment}"`);
  }
  return response.data;
}

async function runLongCycle(force = false) {
  if (!force && !longIsDue()) {
    console.log(`⏭️ Video panjang belum waktunya (jeda ${LONG_EVERY_DAYS} hari). Pakai --force untuk memaksa.`);
    return true;
  }
  const stamp = Date.now();
  const wavFileName = `auto_long_vo_${stamp}.wav`;
  const propsFileName = `auto_long_props_${stamp}.json`;
  const wavFullPath = path.join(PUBLIC_DIR, wavFileName);
  const propsFullPath = path.join(PUBLIC_DIR, propsFileName);
  let ok = false;
  console.log('\n======================================================');
  console.log(`🎞️ [${new Date().toLocaleString('id-ID')}] MEMULAI VIDEO PANJANG (${GEMINI_KEYS.length} API Key aktif)`);
  console.log('======================================================');
  try {
    console.log('📝 [1/4] Membuat kerangka & naskah per bab dengan Gemini...');
    const story = await generateLongStory();
    console.log(`   Adegan: ${story.scenes.length} | Seri: ${story.seriesName || '-'}`);

    console.log('🎙️ [2/4] Merekam voiceover multi-suara (video panjang, butuh beberapa menit)...');
    TTS_TRIES = 4;
    const { voiceDurationSec, timedScenes, mouth } = await generateVoiceoverPuck(story.scenes, wavFullPath, { fps: LONG_FPS });
    const totalDurationSec = Number((voiceDurationSec + LONG_OUTRO_SEC).toFixed(1));
    console.log(`   Durasi suara: ${voiceDurationSec}s → Total video: ${totalDurationSec}s (${(totalDurationSec / 60).toFixed(1)} menit)`);
    if (voiceDurationSec < 150) throw new Error(`Suara hanya ${voiceDurationSec}s, terlalu pendek untuk video panjang.`);

    const safeSlug = story.youtubeTitle.replace(/#[^\s#]+/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || `infinite_it_long_${stamp}`;
    const mp4FileName = `LONG_${safeSlug}_${stamp}.mp4`;
    const mp4FullPath = path.join(OUT_DIR, mp4FileName);
    fs.writeFileSync(propsFullPath, JSON.stringify({
      audioFile: wavFileName,
      bgmFile: fs.existsSync(path.join(PUBLIC_DIR, 'bgm.wav')) ? 'bgm.wav' : '',
      sfxFile: '',
      durationInSeconds: totalDurationSec,
      voiceDurationSec,
      topic: story.topicBadge,
      topicBadge: story.topicBadge,
      hookText: story.hookText,
      seriesName: story.seriesName || '',
      place: story.place,
      stageMode: timedScenes[0]?.stage || 'presenter_stage',
      scenes: timedScenes,
      subtitles: [],
      mouthOpen: mouth.open,
      mouthWide: mouth.wide,
      mouthEmph: mouth.emph,
      outroTitle: story.outroTitle,
      outroDesc: story.outroDesc,
    }));

    const scale = Number(process.env.LONG_RENDER_SCALE) || (process.platform === 'linux' ? 0.5 : 0.6667);
    console.log(`🎬 [3/4] Merender video panjang (${Math.round(1920 * scale)}x${Math.round(1080 * scale)}, ${LONG_FPS} fps). Ini yang paling lama...`);
    await renderRemotionVideo(propsFullPath, mp4FullPath, { composition: 'LongStory', scale });
    console.log(`   Render selesai: out/${mp4FileName}`);

    let thumbPath = null;
    try {
      thumbPath = await renderLongThumbnail(story, timedScenes, path.join(OUT_DIR, `LONG_${safeSlug}_${stamp}_thumb.jpg`));
      console.log('   🖼️ Thumbnail landscape dibuat.');
    } catch (e) {
      console.warn(`   ⚠️ Thumbnail panjang gagal: ${String(e.message).slice(0, 140)}`);
    }

    // Daftar bab (stempel waktu) untuk deskripsi YouTube
    const chapStart = new Map();
    timedScenes.forEach((s) => { if (Number.isInteger(s.chap) && !chapStart.has(s.chap)) chapStart.set(s.chap, s.start); });
    const chapterLines = story.chapterTitles.map((t, i) => `${fmtTs(i === 0 ? 0 : chapStart.get(i) || 0)} ${t}`);

    console.log('☁️ [4/4] Mengunggah video panjang ke Google Drive & YouTube...');
    let driveOk = false;
    try {
      const up = await uploadToGoogleDrive(mp4FullPath, mp4FileName, `JUDUL:\n${story.youtubeTitle}\n\nDESKRIPSI:\n${story.ytDescription}\n\nBAB:\n${chapterLines.join('\n')}`);
      driveOk = true;
      console.log('✅ SUKSES TERUPLOAD KE GOOGLE DRIVE!');
      console.log(`   Link Drive: ${up.webViewLink}`);
    } catch (e) {
      console.error('❌ Upload Drive gagal:', e.message);
    }
    let ytId = null;
    if (YT_UPLOAD) {
      const yt = await uploadLongToYouTube(mp4FullPath, story, thumbPath, chapterLines);
      ytId = yt.id;
      console.log(`▶️ SUKSES TERUPLOAD KE YOUTUBE (private, terjadwal | AI=${YT_SYNTHETIC_MEDIA})!`);
      console.log(`   https://youtube.com/watch?v=${yt.id}`);
    }
    saveLongHistory({ title: story.youtubeTitle, ytId, ...story.meta });
    if (driveOk) removeLocalVideo(mp4FullPath);
    if (thumbPath && !KEEP_LOCAL) { try { fs.unlinkSync(thumbPath); } catch (_) {} }
    ok = true;
  } catch (err) {
    console.error('❌ Video panjang gagal:', err.message);
  } finally {
    try {
      if (fs.existsSync(wavFullPath)) fs.unlinkSync(wavFullPath);
      if (fs.existsSync(propsFullPath)) fs.unlinkSync(propsFullPath);
    } catch (_) {}
  }
  return ok;
}

// ----------------------------------------------------------------------------
// CLI KOMENTAR (untuk video yang sudah terlanjur diunggah / posting manual cepat)
//   node auto-pilot.cjs --comments                      -> cek & posting komentar tertunda sekarang
//   node auto-pilot.cjs --comment VIDEO_ID "teks"       -> posting komentar ke video tertentu
// ----------------------------------------------------------------------------
async function runCommentCli(args) {
  if (args.includes('--comments')) {
    await flushPendingComments(true);
    return;
  }
  const idx = args.indexOf('--comment');
  const videoId = String(args[idx + 1] || '').replace(/^.*(?:shorts\/|v=|youtu\.be\/)/, '').split(/[?&#]/)[0].trim();
  const text = args.slice(idx + 2).join(' ').trim();
  if (!videoId) {
    console.log('Pemakaian: node auto-pilot.cjs --comment VIDEO_ID "teks komentar"');
    return;
  }
  const auth = buildOAuthClient(YT_TOKEN_PATH);
  if (!auth) throw new Error('youtube-token.json belum ada. Jalankan "node youtube-auth.cjs" dulu!');
  const youtube = google.youtube({ version: 'v3', auth });
  const list = loadJson(PENDING_COMMENTS_PATH, []);
  const pendingItem = list.find((x) => x.videoId === videoId);
  const finalText = text || (pendingItem && pendingItem.text) || '';
  if (!finalText) {
    console.log('Tulis teks komentarnya: node auto-pilot.cjs --comment VIDEO_ID "teks komentar"');
    return;
  }
  const ok = await postFirstComment(youtube, videoId, finalText);
  if (ok && pendingItem) {
    fs.writeFileSync(PENDING_COMMENTS_PATH, JSON.stringify(list.filter((x) => x.videoId !== videoId), null, 2));
  }
}

if (require.main === module) {
  process.on('unhandledRejection', (reason) => {
    console.error('⚠️ Unhandled rejection:', reason);
  });
  const cliArgs = process.argv.slice(2);
  if (cliArgs.includes('--check-voices')) {
    // Uji mandiri: peta suara semua karakter + 300 video acak (tanpa memanggil API)
    let bad = 0;
    console.log('Peta suara (role -> suara, gender):');
    Object.entries(ROLE_PROFILE).forEach(([role, pf]) => console.log(`  ${role.padEnd(13)} ${(pf.voice || TTS_VOICE + ' (host)').padEnd(15)} ${pf.g === 'f' ? 'CEWEK' : 'COWOK'}  sifat: ${pf.trait}`));
    const all = Object.keys(ROLE_PROFILE);
    const errs0 = validateVoicePlan(Object.fromEntries(all.map((r) => [r, voiceForSpeaker(r)])));
    if (errs0.length) { bad += errs0.length; console.log('GAGAL (peta dasar):', errs0.join('; ')); }
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(Math.random() * 6);
      const roles = ['host', ...Array.from({ length: n }, () => all[Math.floor(Math.random() * all.length)])];
      const { plan } = assignVideoVoices(roles);
      const errs = validateVoicePlan(plan);
      if (errs.length) { bad += errs.length; console.log('GAGAL:', roles.join(','), errs.join('; ')); }
      const femalePuck = Object.entries(plan).filter(([r, v]) => genderOfRole(r) === 'f' && (v === 'Puck' || genderOfVoice(v) !== 'f'));
      if (femalePuck.length) { bad++; console.log('GAGAL cewek Puck/cowok:', femalePuck); }
    }
    console.log(bad ? `❌ ${bad} masalah` : '✅ 300 video acak: tidak ada cewek bersuara Puck/cowok, tidak ada suara kembar, gender sesuai.');
    process.exit(bad ? 1 : 0);
  }
  if (cliArgs.includes('--check-long')) {
    // Dipakai GitHub Actions: lewati langkah berat bila video panjang belum waktunya
    const due = longIsDue() || cliArgs.includes('--force');
    console.log(due ? 'Video panjang: sudah waktunya.' : `Video panjang: belum waktunya (jeda ${LONG_EVERY_DAYS} hari).`);
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `due=${due ? 'true' : 'false'}\n`);
    process.exit(0);
  }
  if (cliArgs.includes('--long')) {
    runLongCycle(cliArgs.includes('--force'))
      .then((ok) => {
        console.log(ok ? '✅ Selesai.' : '❌ Video panjang gagal (akan dicoba lagi di jadwal berikutnya).');
        process.exit(ok ? 0 : 1);
      })
      .catch((err) => { console.error('❌', err.message); process.exit(1); });
  } else
  if (cliArgs.includes('--check-queue')) {
    // Dipakai GitHub Actions: kalau antrian penuh, langkah berat (apt, render) dilewati supaya run selesai ~1 menit
    queueIsFull()
      .then((full) => {
        console.log(full ? 'Antrian penuh, produksi dilewati.' : 'Antrian belum penuh, lanjut produksi.');
        if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `full=${full ? 'true' : 'false'}\n`);
        process.exit(0);
      })
      .catch((err) => {
        console.warn('Cek antrian gagal, lanjut produksi:', err.message);
        if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'full=false\n');
        process.exit(0);
      });
  } else if (cliArgs.includes('--comments') || cliArgs.includes('--comment')) {
    runCommentCli(cliArgs)
      .then(() => process.exit(0))
      .catch((err) => {
        console.error('❌', err.message);
        process.exit(1);
      });
  } else if (ONCE_MODE) {
    console.log('🤖 Mode sekali jalan (cek antrian → produksi bila perlu → keluar)');
    runSingleCycle('full')
      .then(() => {
        console.log(lastCycleOk ? '✅ Selesai.' : '❌ Siklus gagal (akan dicoba lagi di jadwal berikutnya).');
        process.exit(lastCycleOk ? 0 : 1);
      })
      .catch((err) => {
        console.error('❌', err.message);
        process.exit(1);
      });
  } else if (cliArgs.includes('--slots')) {
    const last = lastPublishSlot();
    console.log(last ? `Slot tayang terakhir yang terpakai: ${new Date(last).toLocaleString('id-ID')}` : 'Belum ada slot terpakai.');
    console.log(`Jam tayang: ${process.env.PUBLISH_TIMES || '(tidak diatur)'} | batas antrian: ${MAX_QUEUE_HOURS} jam`);
    console.log('Untuk mengosongkan antrian slot: hapus file publish_slots.json');
    process.exit(0);
  } else {
    if (PRODUCE_TIMES.length && process.env.RUN_ON_START !== 'true') {
      // Mode jadwal jam ramai: jangan langsung produksi saat dinyalakan, tunggu jam produksi berikutnya
      const nxt = nextClockTime(PRODUCE_TIMES, Date.now());
      console.log(`🕒 Mode jadwal aktif. Produksi pertama: ${new Date(nxt).toLocaleString('id-ID')} (set RUN_ON_START=true untuk langsung produksi saat start)`);
      nextFullAt = nxt;
      scheduleNext(nxt - Date.now(), 'full');
    } else {
      runSingleCycle();
    }
    // Cek komentar tertunda tiap 15 menit (tanpa menunggu siklus produksi berikutnya)
    setInterval(() => {
      flushPendingComments().catch((err) => console.warn('⚠️ Cek komentar tertunda gagal:', err.message));
    }, 15 * 60 * 1000);
  }
} else {
  module.exports = {
    buildPlan,
    pickTopic,
    topicStems,
    sharedStems,
    sanitizeStory,
    callGeminiWithFailover,
    flushPendingUploads,
    removeLocalVideo,
    generateVoiceoverPuck,
    normalizePcm,
    computeMouthData,
    flushPendingComments,
    runCommentCli,
    uploadToYouTube,
    TOPIC_BANK,
    VALID_PROPS,
  };
}
