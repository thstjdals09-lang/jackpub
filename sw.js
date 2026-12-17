// 설치(홈 화면 추가)를 위한 최소 서비스 워커. 오래된 화면이 남지 않도록 캐시는 쓰지 않는다.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
