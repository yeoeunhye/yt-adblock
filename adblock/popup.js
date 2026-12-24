// popup.js — 아이콘을 누르면 뜨는 화면입니다.
// 예약은 탭마다 따로 있고, 여기서는 지금 보고 있는 탭의 예약만 다룹니다.
// 시간은 chrome.alarms가 재고, 이 화면은 예약을 만들고 지우고 남은 시간을 보여주기만 합니다.
import { STOP, PLAY, alarmName, keepTabLoaded, ask } from './timer.js';

const $ = (id) => document.getElementById(id);
const notice = $('notice');

const [{ id: tabId }] = await chrome.tabs.query({ active: true, currentWindow: true });
const page = await ask(tabId, 'status', 1000); // 유튜브 탭이 아니면 null

function showNotice(text) {
  notice.textContent = text;
  notice.hidden = !text;
}

// 정지: 지금부터 n시간 n분 뒤
function stopTime() {
  const minutes = $('stop-hours').valueAsNumber * 60 + $('stop-minutes').valueAsNumber;
  return minutes > 0 ? Date.now() + minutes * 60_000 : null;
}

// 재생: 다음에 돌아오는 그 시각 (이미 지났으면 내일)
function playTime() {
  const [hours, minutes] = $('play-at').value.split(':').map(Number);
  const at = new Date();
  at.setHours(hours, minutes, 0, 0);
  if (at <= Date.now()) at.setDate(at.getDate() + 1);
  return at.getTime();
}

const timers = [
  { kind: STOP, name: alarmName(STOP, tabId), form: $('stop'), getTime: stopTime, verb: '정지' },
  { kind: PLAY, name: alarmName(PLAY, tabId), form: $('play'), getTime: playTime, verb: '재생' },
];

function formatLeft(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
}

function formatClock(time) {
  const at = new Date(time);
  const day = at.toDateString() === new Date().toDateString() ? '오늘' : '내일';
  return `${day} ${at.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })}`;
}

async function render() {
  const alarms = await chrome.alarms.getAll();
  for (const { name, form, verb } of timers) {
    const alarm = alarms.find((a) => a.name === name);
    form.classList.toggle('active', !!alarm);
    form.querySelectorAll('input, button[type="submit"]').forEach((el) => { el.disabled = !!alarm || !page; });
    form.querySelector('.cancel').disabled = !alarm;
    form.querySelector('.left').textContent = alarm
      ? `남은 시간 ${formatLeft(alarm.scheduledTime - Date.now())} (${formatClock(alarm.scheduledTime)} ${verb})`
      : '예약 없음';
  }
}

// 지난 예약이 실패했으면 이유를 보여주고 아이콘의 "!"를 지웁니다.
async function showLastProblem() {
  if (await chrome.action.getBadgeText({ tabId }) !== '!') return;
  showNotice(await chrome.action.getTitle({ tabId }));
  await chrome.action.setBadgeText({ tabId, text: '' });
  await chrome.action.setTitle({ tabId, title: chrome.runtime.getManifest().action.default_title });
}

for (const { kind, name, form, getTime } of timers) {
  // 마지막에 쓴 시간을 다음에도 채워 둡니다.
  const inputs = [...form.querySelectorAll('input')];
  inputs.forEach((input) => { input.value = localStorage.getItem(input.id) ?? input.value; });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const when = getTime();
    if (!when) return showNotice('1분 이상으로 정해 주세요.');
    inputs.forEach((input) => localStorage.setItem(input.id, input.value));
    showNotice('');
    await chrome.alarms.create(name, { when });
    if (kind === PLAY) await keepTabLoaded(tabId, true);
    await render();
  });

  form.querySelector('.cancel').addEventListener('click', async () => {
    await chrome.alarms.clear(name);
    if (kind === PLAY) await keepTabLoaded(tabId, false);
    showNotice('');
    await render();
  });
}

if (page) {
  $('tab-title').textContent = `이 탭: ${page.title}`;
  $('tab-title').hidden = false;
} else {
  showNotice('유튜브 탭에서 열어 주세요. 유튜브인데도 이 문구가 보이면 페이지를 새로고침해 주세요.');
}
render();
showLastProblem();
setInterval(render, 500);
