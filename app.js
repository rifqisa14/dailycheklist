const groups = [
  ["Pagi", [
    {id:"wake", name:"Wake Up", time:"04:15"},
    {id:"fajr", name:"Fajr Prayer", prayer:"Fajr"},
    {id:"charity", name:"Fajr Charity", time:"Setelah Subuh"},
    {id:"training", name:"Training", time:"Target 05:00 · fleksibel setelah Subuh"},
    {id:"shower", name:"Shower", time:"07:00"},
    {id:"breakfast", name:"Breakfast", time:"07:45"}
  ]],
  ["Kerja & Siang", [
    {id:"work", name:"Work", time:"08:00"},
    {id:"lunch", name:"Lunch", time:"12:00"},
    {id:"dhuhr", name:"Dhuhr Prayer", prayer:"Dhuhr"},
    {id:"asr", name:"Asr Prayer", prayer:"Asr"}
  ]],
  ["Sore & Malam", [
    {id:"maghrib", name:"Maghrib Prayer", prayer:"Maghrib"},
    {id:"dinner", name:"Dinner", time:"19:00"},
    {id:"isha", name:"Isha Prayer", prayer:"Isha"},
    {id:"prepare", name:"Prepare for Tomorrow", time:"19:30"},
    {id:"winddown", name:"Wind Down", time:"20:00"},
    {id:"sleep", name:"Sleep", time:"20:30"}
  ]]
];
const tasks = groups.flatMap(group => group[1]);
const dateKey = () => new Date().toLocaleDateString('en-CA');
let checks = {};
let prayerTimings = {};

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem('daily-routine') || '{}');
    checks = saved.date === dateKey() ? (saved.checks || {}) : {};
    const prayerCache = JSON.parse(localStorage.getItem('prayer-cache') || '{}');
    prayerTimings = prayerCache.date === dateKey() ? (prayerCache.timings || {}) : {};
  } catch (_) {
    checks = {};
    prayerTimings = {};
  }
}
function save() {
  localStorage.setItem('daily-routine', JSON.stringify({date:dateKey(), checks}));
}
function timeFor(task) {
  return task.prayer ? (prayerTimings[task.prayer] || 'Waktu salat') : task.time;
}
function progress() {
  const done = tasks.filter(task => checks[task.id]).length;
  const pct = Math.round(done / tasks.length * 100);
  document.querySelector('#pct').textContent = pct + '%';
  document.querySelector('#bar').style.width = pct + '%';
  document.querySelector('#count').textContent = `${done} dari ${tasks.length} aktivitas selesai`;
}
function render() {
  document.querySelector('#today').textContent = new Date().toLocaleDateString('id-ID', {weekday:'long', day:'numeric', month:'long', year:'numeric'});
  const root = document.querySelector('#tasks');
  root.innerHTML = '';
  groups.forEach(([groupName, items]) => {
    const heading = document.createElement('h2');
    heading.textContent = groupName;
    root.append(heading);
    items.forEach(task => {
      const row = document.createElement('label');
      row.className = 'row';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = !!checks[task.id];
      const name = document.createElement('span');
      name.className = 'task' + (checkbox.checked ? ' done' : '');
      name.textContent = task.name;
      const time = document.createElement('span');
      time.className = 'time';
      time.textContent = timeFor(task);
      checkbox.addEventListener('change', () => {
        checks[task.id] = checkbox.checked;
        save();
        name.classList.toggle('done', checkbox.checked);
        progress();
      });
      row.append(checkbox, name, time);
      root.append(row);
    });
  });
  progress();
}

const prayerNames = [
  ['Fajr','Fajr Prayer'], ['Dhuhr','Dhuhr Prayer'], ['Asr','Asr Prayer'],
  ['Maghrib','Maghrib Prayer'], ['Isha','Isha Prayer']
];
async function prayerTimes(lat, lon) {
  const url = `https://api.aladhan.com/v1/timings/${Math.floor(Date.now()/1000)}?latitude=${lat}&longitude=${lon}&method=20`;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Prayer-time API error');
  const json = await response.json();
  return json.data;
}
function renderPrayerCard(timings) {
  const root = document.querySelector('#prayers');
  root.innerHTML = '';
  prayerNames.forEach(([key, label]) => {
    const row = document.createElement('div');
    row.className = 'row';
    const name = document.createElement('span');
    name.className = 'task';
    name.textContent = label;
    const time = document.createElement('b');
    time.textContent = (timings[key] || '--:--').slice(0,5);
    row.append(name, time);
    root.append(row);
  });
}
function applyPrayerTimes(timings) {
  prayerTimings = {};
  prayerNames.forEach(([key]) => prayerTimings[key] = (timings[key] || '').slice(0,5));
  renderPrayerCard(prayerTimings);
  render(); // Checklist prayer times always mirror the prayer card above.
}
async function locate() {
  const status = document.querySelector('#prayerStatus');
  if (!navigator.geolocation) {
    status.textContent = 'Browser tidak mendukung GPS.';
    return;
  }
  status.textContent = 'Mengambil lokasi dan jadwal salat…';
  navigator.geolocation.getCurrentPosition(async position => {
    try {
      const {latitude, longitude} = position.coords;
      const data = await prayerTimes(latitude, longitude);
      document.querySelector('#place').textContent = `GPS aktif · ${data.meta.timezone}`;
      status.textContent = 'Jadwal dihitung dari koordinat GPS. Metode perhitungan: Singapore (method 20); cocokkan dengan jadwal resmi Kemenag/masjid setempat bila ada selisih.';
      applyPrayerTimes(data.timings);
      localStorage.setItem('prayer-cache', JSON.stringify({date:dateKey(), timings:prayerTimings, timezone:data.meta.timezone}));
    } catch (_) {
      status.textContent = 'Jadwal belum berhasil diambil. Periksa koneksi internet lalu coba lagi.';
    }
  }, error => {
    status.textContent = 'Izin lokasi belum diberikan. Aktifkan izin lokasi untuk menyesuaikan jadwal secara otomatis.';
  }, {enableHighAccuracy:true, timeout:15000, maximumAge:600000});
}

document.querySelector('#locate').onclick = locate;
document.querySelector('#notif').onclick = async () => {
  if (!('Notification' in window)) return alert('Browser tidak mendukung notifikasi.');
  const permission = await Notification.requestPermission();
  alert(permission === 'granted' ? 'Izin notifikasi aktif. Catatan: pengingat lokal tidak dijamin berjalan saat aplikasi ditutup.' : 'Izin notifikasi belum diberikan.');
};
document.querySelector('#reset').onclick = () => {
  if (confirm('Reset semua checklist hari ini?')) { checks = {}; save(); render(); }
};
let installPrompt;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  document.querySelector('#install').hidden = false;
});
document.querySelector('#install').onclick = async () => {
  if (installPrompt) { installPrompt.prompt(); installPrompt = null; }
  else alert('Di Chrome: menu ⋮ → Add to Home screen / Install app.');
};
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
load();
render();
if (Object.keys(prayerTimings).length) renderPrayerCard(prayerTimings);
locate();
