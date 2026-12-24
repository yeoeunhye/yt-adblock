// inject.js — 페이지 자체(MAIN world)에서 실행됩니다.
// 유튜브가 영상 정보(플레이어 응답)를 받을 때, 그 안의 "광고 일정" 항목을 지워서
// 플레이어가 애초에 광고를 틀지 않게 하는 것이 목표입니다.
// 유튜브가 구조를 자주 바꾸기 때문에, 안 먹히는 날이 있어도 content.js가 2차로 광고를 넘깁니다.
(() => {
  'use strict';

  // 지울 항목 이름들 (유튜브 내부 데이터의 광고 관련 키)
  const AD_KEYS = ['adPlacements', 'adSlots', 'playerAds', 'adBreakHeartbeatParams'];

  // 지금까지 지운 광고 항목 수 (페이지 콘솔에서 __ytAdblock.stats.removed 로 확인 가능)
  const stats = { removed: 0 };

  // 객체 안에서 광고 키를 찾아 지웁니다. 플레이어 응답은 보통 최상위나
  // playerResponse 아래, 또는 배열 안에 있으므로 두 단계까지만 봅니다.
  function prune(obj, depth = 0) {
    if (!obj || typeof obj !== 'object' || depth > 2) return obj;
    for (const key of AD_KEYS) {
      if (key in obj) { delete obj[key]; stats.removed++; }
    }
    if (obj.playerResponse) prune(obj.playerResponse, depth + 1);
    if (Array.isArray(obj)) obj.forEach((item) => prune(item, depth + 1));
    return obj;
  }

  // 1) 처음 페이지를 열 때 HTML 안에 박혀 오는 ytInitialPlayerResponse 가로채기
  let initial;
  try {
    Object.defineProperty(window, 'ytInitialPlayerResponse', {
      configurable: true,
      get() { return initial; },
      set(value) { initial = prune(value); },
    });
  } catch (e) { /* 이미 정의돼 있으면 건너뜀 */ }

  // 2) 페이지 안에서 다른 영상으로 넘어갈 때 오는 JSON 응답 가로채기
  //    (유튜브는 fetch 응답을 JSON.parse / response.json() 으로 읽습니다)
  const looksLikePlayer = (o) =>
    o && typeof o === 'object' &&
    (o.playabilityStatus || o.playerResponse || o.adPlacements || o.playerAds ||
     (Array.isArray(o) && o.some((x) => x && x.playerResponse)));

  const origParse = JSON.parse;
  JSON.parse = function (...args) {
    const result = origParse.apply(this, args);
    return looksLikePlayer(result) ? prune(result) : result;
  };

  const origJson = Response.prototype.json;
  Response.prototype.json = function (...args) {
    return origJson.apply(this, args).then((result) =>
      looksLikePlayer(result) ? prune(result) : result
    );
  };

  // 확인용으로 노출
  window.__ytAdblock = { prune, stats };
})();
