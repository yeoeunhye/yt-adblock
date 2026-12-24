// background.js — 예약한 시간이 되면 크롬이 깨워서 실행합니다. 팝업이 닫혀 있어도 동작합니다.
import { STOP, PLAY, alarmName, parseAlarmName, keepTabLoaded, ask } from './timer.js';

const MAX_LATE_MS = 5 * 60 * 1000; // 재생 예약이 이보다 늦게 울리면 재생하지 않음

const PLAY_ERRORS = {
  'no-video': '이 탭에 재생할 영상이 없어서 재생하지 못했어요.',
  blocked: '크롬이 자동 재생을 막았어요. 영상을 한 번 재생했다가 멈춘 뒤 예약해 주세요.',
  failed: '영상을 재생하지 못했어요. 페이지를 새로고침한 뒤 다시 예약해 주세요.',
};

// 실패하면 그 탭의 아이콘에 "!"를 띄웁니다. 문구는 팝업을 열 때 보여줍니다.
async function reportProblem(tabId, text) {
  await chrome.action.setBadgeBackgroundColor({ tabId, color: '#d32027' });
  await chrome.action.setTitle({ tabId, title: text });
  await chrome.action.setBadgeText({ tabId, text: '!' });
}

async function stopVideo(tabId) {
  if (!(await ask(tabId, 'stop'))) {
    await reportProblem(tabId, '유튜브 페이지와 연결되지 않아서 정지하지 못했어요.');
  }
}

async function playVideo(tabId, scheduledTime) {
  await keepTabLoaded(tabId, false);

  // 컴퓨터가 잠들었다 깨어나면 지난 알람이 뒤늦게 울립니다. 갑자기 소리가 나지 않게 건너뜁니다.
  if (Date.now() - scheduledTime > MAX_LATE_MS) {
    await reportProblem(tabId, '예약 시간에 컴퓨터가 꺼져 있거나 잠들어 있어서 재생하지 못했어요.');
    return;
  }

  const result = await ask(tabId, 'play', 8000);
  if (!result?.ok) await reportProblem(tabId, PLAY_ERRORS[result?.reason ?? 'failed']);
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  const { kind, tabId } = parseAlarmName(alarm.name);
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab) return; // 이미 닫힌 탭
  if (kind === STOP) await stopVideo(tabId);
  if (kind === PLAY) await playVideo(tabId, alarm.scheduledTime);
});

// 탭을 닫으면 그 탭의 예약도 지웁니다.
chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.alarms.clear(alarmName(STOP, tabId));
  chrome.alarms.clear(alarmName(PLAY, tabId));
});

// 크롬을 껐다 켜면 탭 번호가 바뀌어서, 남아 있는 예약은 엉뚱한 탭을 가리킵니다.
chrome.runtime.onStartup.addListener(() => chrome.alarms.clearAll());

// 탭 구분이 없던 이전 버전의 예약을 지웁니다.
chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.clear(STOP);
  chrome.alarms.clear(PLAY);
});
