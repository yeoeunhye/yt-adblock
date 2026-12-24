// timer.js — background.js와 popup.js가 함께 쓰는 부분입니다.

export const STOP = 'timer-stop'; // 정지 예약
export const PLAY = 'timer-play'; // 재생 예약

// 예약은 탭마다 따로 있습니다. 알람 이름에 탭 번호를 붙여 구분합니다. (예: timer-stop:123)
export const alarmName = (kind, tabId) => `${kind}:${tabId}`;

export function parseAlarmName(name) {
  const [kind, id] = name.split(':');
  return { kind, tabId: Number(id) };
}

// 재생을 기다리는 탭을 크롬의 메모리 절약 기능이 비우지 않게 합니다.
export const keepTabLoaded = (tabId, keep) =>
  chrome.tabs.update(tabId, { autoDiscardable: !keep }).catch(() => {});

// 탭에 있는 timer-content.js에 메시지를 보냅니다.
// 유튜브가 아닌 탭이거나 응답이 없으면 null을 돌려줍니다.
export function ask(tabId, type, timeout = 3000) {
  return Promise.race([
    chrome.tabs.sendMessage(tabId, { type }).catch(() => null),
    new Promise((resolve) => setTimeout(resolve, timeout, null)),
  ]);
}
