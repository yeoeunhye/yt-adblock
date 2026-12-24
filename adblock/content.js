// content.js — 확장 프로그램 영역에서 실행됩니다.
// inject.js가 놓친 영상 광고가 재생되면: 소리 끄기 → 끝으로 건너뛰기 → '건너뛰기' 버튼 누르기.
(() => {
  'use strict';

  // 광고 중일 때 플레이어에 붙는 클래스: .ad-showing (유튜브, 유튜브 뮤직 공통)
  const PLAYER = '.html5-video-player';
  const SKIP_BUTTONS = [
    '.ytp-skip-ad-button',
    '.ytp-ad-skip-button',
    '.ytp-ad-skip-button-modern',
    '.ytp-ad-skip-button-slot button',
    'button[id^="skip-button"]',
  ].join(',');

  let mutedByUs = false;   // 우리가 소리를 껐는지 기억 (광고 끝나면 원래대로)
  let skipped = 0;

  function handleAd() {
    const player = document.querySelector(PLAYER);
    if (!player) return;
    const video = player.querySelector('video');
    if (!video) return;

    const adPlaying = player.classList.contains('ad-showing') ||
                      player.classList.contains('ad-interrupting');

    if (adPlaying) {
      // 소리 끄기
      if (!video.muted) { video.muted = true; mutedByUs = true; }
      // 광고 영상을 끝으로 보내기
      if (Number.isFinite(video.duration) && video.duration > 0 &&
          video.currentTime < video.duration - 0.1) {
        video.currentTime = video.duration;
        skipped++;
        console.debug('[YT 광고 차단] 영상 광고 넘김', skipped);
      }
      // 건너뛰기 버튼이 있으면 누르기
      document.querySelectorAll(SKIP_BUTTONS).forEach((btn) => btn.click());
    } else if (mutedByUs) {
      // 광고가 끝났으면 소리 되돌리기
      video.muted = false;
      mutedByUs = false;
    }

    // 광고 차단 경고창이 뜨면 숨기고(CSS), 멈춘 영상을 다시 재생
    const warning = document.querySelector('ytd-enforcement-message-view-model');
    if (warning && video.paused && !adPlaying) {
      warning.closest('tp-yt-paper-dialog')?.remove();
      document.querySelector('tp-yt-iron-overlay-backdrop.opened')?.remove(); // 뒤에 깔린 어두운 배경
      video.play().catch(() => {});
    }
  }

  // 페이지가 바뀔 때마다 반응하도록 감시 + 혹시 몰라 0.5초마다 한 번 더 확인
  const start = () => {
    new MutationObserver(handleAd).observe(document.documentElement, {
      subtree: true, attributes: true, attributeFilter: ['class'], childList: true,
    });
    setInterval(handleAd, 500);
    handleAd();
  };
  if (document.documentElement) start();
  else document.addEventListener('DOMContentLoaded', start);
})();
