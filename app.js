let alarms = JSON.parse(localStorage.getItem('alarms') || '[]');
let audioCtx = null;
let ringingAlarmId = null;
let ringingIntervalId = null;

// ページ読み込み時にアラーム復元
window.addEventListener('load', () => {
  renderAlarms();
  updateClock();
  setInterval(updateClock, 1000);
});

// 時計の更新
function updateClock() {
  const now = new Date();

  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  document.getElementById('clock').textContent = `${h}:${m}:${s}`;

  const days = ['日', '月', '火', '水', '木', '金', '土'];
  const dateStr = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日（${days[now.getDay()]}）`;
  document.getElementById('date').textContent = dateStr;

  checkAlarms(h, m, s);
}

// アラームチェック（毎秒）
function checkAlarms(h, m, s) {
  if (ringingAlarmId !== null) return; // 鳴動中は新規チェックしない

  const currentHM = `${h}:${m}`;
  alarms.forEach(alarm => {
    if (alarm.enabled && alarm.time === currentHM && s === '00') {
      triggerAlarm(alarm);
    }
  });
}

// アラーム発火
function triggerAlarm(alarm) {
  ringingAlarmId = alarm.id;

  // モーダル表示
  document.getElementById('modal-title').textContent = alarm.time + ' のアラーム';
  document.getElementById('modal-label').textContent = alarm.label || '';
  document.getElementById('modal').classList.remove('hidden');

  // 音を鳴らす
  playBeep();
  ringingIntervalId = setInterval(playBeep, 1500);

  // リスト上でも点滅
  const item = document.querySelector(`[data-id="${alarm.id}"]`);
  if (item) item.classList.add('ringing');
}

// アラーム停止
function dismissAlarm() {
  document.getElementById('modal').classList.add('hidden');

  if (ringingIntervalId) {
    clearInterval(ringingIntervalId);
    ringingIntervalId = null;
  }

  const item = document.querySelector(`[data-id="${ringingAlarmId}"]`);
  if (item) item.classList.remove('ringing');

  ringingAlarmId = null;
}

// Web Audio API でビープ音生成
function playBeep() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    const now = audioCtx.currentTime;
    const notes = [880, 1100, 880, 1100];
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, now + i * 0.18);
      gain.gain.linearRampToValueAtTime(0.3, now + i * 0.18 + 0.02);
      gain.gain.linearRampToValueAtTime(0, now + i * 0.18 + 0.15);
      osc.start(now + i * 0.18);
      osc.stop(now + i * 0.18 + 0.15);
    });
  } catch (e) {
    // 音が鳴らない環境ではスキップ
  }
}

// アラーム追加
function addAlarm() {
  const timeInput = document.getElementById('alarm-time');
  const labelInput = document.getElementById('alarm-label');

  const time = timeInput.value;
  if (!time) {
    timeInput.focus();
    return;
  }

  const alarm = {
    id: Date.now(),
    time,
    label: labelInput.value.trim(),
    enabled: true,
  };

  alarms.push(alarm);
  alarms.sort((a, b) => a.time.localeCompare(b.time));
  saveAlarms();
  renderAlarms();

  timeInput.value = '';
  labelInput.value = '';
}

// Enterキーでも追加
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('alarm-label').addEventListener('keydown', e => {
    if (e.key === 'Enter') addAlarm();
  });
  document.getElementById('alarm-time').addEventListener('keydown', e => {
    if (e.key === 'Enter') addAlarm();
  });
});

// アラーム削除
function deleteAlarm(id) {
  alarms = alarms.filter(a => a.id !== id);
  saveAlarms();
  renderAlarms();
}

// ON/OFF切り替え
function toggleAlarm(id) {
  const alarm = alarms.find(a => a.id === id);
  if (alarm) {
    alarm.enabled = !alarm.enabled;
    saveAlarms();
  }
}

// LocalStorage に保存
function saveAlarms() {
  localStorage.setItem('alarms', JSON.stringify(alarms));
}

// アラームリストを描画
function renderAlarms() {
  const list = document.getElementById('alarm-list');
  list.innerHTML = '';

  if (alarms.length === 0) {
    list.innerHTML = '<li class="no-alarms">アラームがありません</li>';
    return;
  }

  alarms.forEach(alarm => {
    const li = document.createElement('li');
    li.className = 'alarm-item';
    li.dataset.id = alarm.id;

    li.innerHTML = `
      <div class="alarm-left">
        <span class="alarm-time-text">${alarm.time}</span>
        ${alarm.label ? `<span class="alarm-label-text">${escapeHtml(alarm.label)}</span>` : ''}
      </div>
      <div class="alarm-right">
        <label class="toggle" title="${alarm.enabled ? 'オン' : 'オフ'}">
          <input type="checkbox" ${alarm.enabled ? 'checked' : ''} onchange="toggleAlarm(${alarm.id})">
          <span class="slider"></span>
        </label>
        <button class="delete-btn" onclick="deleteAlarm(${alarm.id})" title="削除">✕</button>
      </div>
    `;

    list.appendChild(li);
  });
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
