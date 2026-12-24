// timer-content.js — 유튜브 페이지에서 실행됩니다.
// background.js가 보낸 신호를 받아 영상을 멈추거나 재생합니다. (광고 차단과는 별개)
(() => {
  'use strict';

  const HOLD_MS = 3000; // 멈춘 직후 광고 넘김이나 자동재생으로 다시 켜지는 것을 막는 시간
  let holdUntil = 0;

  const isPlaying = (video) => !video.paused && !video.ended;

  // 목록의 미리보기 영상이 아닌, 실제 플레이어 영상을 찾습니다.
  function mainVideo() {
    const players = ['#movie_player video', '#shorts-player video'];
    if (location.pathname.startsWith('/shorts')) players.reverse();
    for (const selector of players) {
      const video = document.querySelector(selector);
      if (video?.currentSrc) return video;
    }
    return null;
  }

  function stop() {
    holdUntil = Date.now() + HOLD_MS;
    const playing = [...document.querySelectorAll('video')].filter(isPlaying);
    playing.forEach((video) => video.pause());
    return { stopped: playing.length };
  }

  async function play() {
    holdUntil = 0;
    const video = mainVideo();
    if (!video) return { ok: false, reason: 'no-video' };
    try {
      // 데이터를 기다리느라 play()가 끝나지 않을 수 있어 5초까지만 기다립니다.
      await Promise.race([video.play(), new Promise((r) => setTimeout(r, 5000))]);
      return { ok: isPlaying(video), reason: 'failed' };
    } catch (e) {
      return { ok: false, reason: e.name === 'NotAllowedError' ? 'blocked' : 'failed' };
    }
  }

  document.addEventListener('play', (event) => {
    if (Date.now() < holdUntil) event.target.pause();
  }, true);

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'status') {
      sendResponse({ title: document.title.replace(/ - YouTube( Music)?$/, '') });
    } else if (message.type === 'stop') {
      sendResponse(stop());
    } else if (message.type === 'play') {
      play().then(sendResponse);
      return true; // 응답을 나중에 보낸다는 뜻
    }
  });
})();
