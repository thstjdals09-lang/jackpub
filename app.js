'use strict';
/* JACKPUB ONLINE 웹앱. 화면은 전부 이 파일에서 그린다(빌드 과정 없음). */
const $ = (s, r = document) => r.querySelector(s);
const jget = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const jget2 = k => { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } };
const S = {
  token: localStorage.getItem('jp_token') || '', me: null, lobby: null, tour: null, tables: {}, tid: null,
  set: Object.assign({ four: true, bb: false, snd: true, vib: true, rit: false, pop: true, auto: true, hud: false, felt: 'green' }, jget('jp_set', {})),
  raise: null, foldArm: 0, tourTab: 'info', tourFilter: localStorage.getItem('jp_tf') || 'all', cashK: 'nlh-8',
  favs: jget('jp_fav', []), wins: {}, rp: 0,
  hist: null, stats: null, rank: null, hand: null, authMode: 'login', skew: 0, replaced: false, actKey: '',
  legal: jget('jp_legal', null), gated: false, needOpen: false,
};
// 같은 브라우저에서 연 창들은 같은 기기로 본다(테이블을 새 창으로 띄워도 서로 끊지 않게)
const DEV = localStorage.getItem('jp_dev') || (() => { const v = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('jp_dev', v); return v; })();
const POP = new URLSearchParams(location.search).has('w');          // 테이블 새 창으로 열린 화면
const RID = Math.random().toString(36).slice(2);                    // 이 창이 보낸 요청의 답만 골라 받으려고
const isPC = () => window.matchMedia('(hover:hover) and (pointer:fine)').matches && window.innerWidth >= 700;
const GN = { nlh: 'NLH', plo: '오마하', aof: '올인폴드' };
const TAGC = ['', '#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899', '#e5e7eb'];
const TAGN = ['없음', '공격적', '블러퍼', '주의', '초보', '타이트', '콜링', '고수', '루즈', '기타'];
const AVC = [['#e11d48', '#7f1d1d'], ['#7c3aed', '#312e81'], ['#0891b2', '#164e63'], ['#ca8a04', '#713f12'], ['#16a34a', '#14532d'],
  ['#db2777', '#831843'], ['#475569', '#0f172a'], ['#ea580c', '#7c2d12'], ['#2563eb', '#1e3a8a'], ['#0d9488', '#134e4a'],
  ['#9333ea', '#581c87'], ['#65a30d', '#365314']];
const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' };
const SAY = { fold: '폴드', check: '체크', call: '콜', bet: '벳', raise: '레이즈', allin: '올인' };
const CUR = { chip: '잭칩', ticket_d: '데일리 이용권', ticket_f: '무료 이용권', ticket_b: '빅토너 이용권', candy: '캔디' };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n || 0).toLocaleString('ko-KR');
const short = n => n >= 1e7 ? (n / 1e6).toFixed(1) + 'M' : fmt(n);
const chipsTxt = (n, bb) => (S.set.bb && bb) ? (Math.round(n / bb * 10) / 10) + ' BB' : short(n);
const now = () => Date.now() / 1000 + S.skew;
const pad = n => String(n).padStart(2, '0');
function dur(s) { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' + pad(m) : pad(m)) + ':' + pad(s % 60); }
function hm(ts) { const d = new Date(ts * 1000); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function dayLabel(ts) { const a = new Date(ts * 1000), b = new Date(now() * 1000); const da = Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - new Date(b.getFullYear(), b.getMonth(), b.getDate())) / 864e5); return da === 0 ? '오늘' : da === 1 ? '내일' : (a.getMonth() + 1) + '.' + a.getDate(); }
const ic = n => `<svg class="ic"><use href="#i-${n}"/></svg>`;
const av = (name, a, cls = '') => `<div class="av ${cls}" style="background-image:url(img/av${(a || 0) % 12}.webp)"></div>`;
const TIERS = [['다이아', 5], ['플래', 4], ['골드', 3], ['실버', 2]];
const tierIc = t => { const m = TIERS.find(x => String(t || '').includes(x[0])); return `<img class="tri" src="img/tier${m ? m[1] : 1}.webp" alt="">`; };
const HERO = { '터보': 'turbo', '딥스택': 'deep', '프리롤': 'free', '메인': 'main' };
const heroImg = t => 'img/hero-' + (!t ? 'main' : t.buyin && t.buyin.cur === 'ticket_d' ? 'ticket' : HERO[t.tag] || (t.type === 'sng' ? 'turbo' : 'deep')) + '.webp';
function card(c, cls = '', style = '') {
  if (c === '') return `<span class="cd back ${cls}" style="${style}"></span>`;
  if (!c) return `<span class="cd ghost ${cls}"></span>`;
  return `<span class="cd ${c[1]} ${cls}" style="${style}"><u>${c[0] === 'T' ? '10' : c[0]}</u><i>${SUIT[c[1]]}</i><s>${SUIT[c[1]]}</s></span>`;
}
function buyinHtml(b) {
  if (!b || !b.amt) return '무료';
  if (b.cur === 'chip') return `<span class="coin"></span>${fmt(b.amt)}`;
  const k = b.cur.slice(-1);
  return `<span class="tk ${k === 'b' ? 'b' : k === 'f' ? 'f' : ''}">${k.toUpperCase()}</span>${b.amt}장`;
}
// 화면 위 알림은 방금 한 동작이 실패했을 때만 쓴다(잘 된 일은 화면이 바뀌는 것으로 충분하다)
function toast(msg) {
  const d = document.createElement('div'); d.className = 'toast err'; d.textContent = msg;
  $('#toasts').appendChild(d); setTimeout(() => d.remove(), 3200);
  while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
}
function saveSet() { localStorage.setItem('jp_set', JSON.stringify(S.set)); document.body.classList.toggle('two', !S.set.four); document.body.dataset.felt = S.set.felt || 'green'; }

/* ---------- 통신 ---------- */
// 게임 서버 주소. 비어 있으면 이 화면을 내려준 서버(같은 주소). GitHub Pages 처럼 화면만 따로 올릴 때 config.js 에서 지정.
const SERVER = (window.JP_SERVER || '').replace(/\/+$/, '');
async function api(path, body) {
  try {
    const r = await fetch(SERVER + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.token }, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 && S.token && !/login|register|link/.test(path)) logout(true);
    return d;
  } catch (e) { return { ok: false, msg: '서버에 연결할 수 없습니다.' }; }
}
let ws = null, wsRetry = 0, wsTimer = 0;
function connect() {
  clearTimeout(wsTimer);
  if (!S.token || S.replaced) return;
  if (ws) { ws.onclose = null; try { ws.close(); } catch (e) {} }
  ws = new WebSocket((SERVER || location.origin).replace(/^http/, 'ws') + '/ws?token=' + encodeURIComponent(S.token) + '&dev=' + DEV);
  ws.onopen = () => { wsRetry = 0; $('#net').hidden = true; send({ t: 'opt', rit: !!S.set.rit, hud: !!S.set.hud }); if (S.tid) send({ t: 'open', table: S.tid }); const r = cur(); if (r.name === 'tour') send({ t: 'tour_info', id: r.arg }); };
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } try { onMsg(m); } catch (x) { console.error(x); } };
  ws.onclose = () => { if (!S.token || S.replaced) return; $('#net').hidden = false; wsTimer = setTimeout(connect, Math.min(5000, 500 * 2 ** wsRetry++)); };
}
function send(m) { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } toast('연결이 끊겼습니다. 다시 연결하는 중…'); return false; }

function onMsg(m) {
  const r = cur();
  switch (m.t) {
    case 'auth': if (!m.ok) logout(true); break;
    case 'me': S.me = m; if (m.need) needSheet(); else if (S.needOpen) closeSheet();
      if (r.name === 'table') tableRender(); else render(); break;
    case 'lobby':
      S.lobby = m; S.skew = m.now - Date.now() / 1000;
      if (['lobby', 'tours', 'cash'].includes(r.name) && !sheetOpen()) render();
      if (r.name === 'tour' && S.tour && S.tour.state !== 'done') send({ t: 'tour_info', id: r.arg });
      break;
    case 'table': onTable(m.s, m.ev || []); break;
    case 'tour':
      S.tour = m.d;
      if (r.name === 'tour' && r.arg === m.d.id) render();
      else if (S.tlobby && sheetOpen()) { const T = S.tables[S.tid]; if (T && T.st.tour && T.st.tour.id === m.d.id) $('#sheet').innerHTML = tlobbyHtml(T.st); }
      break;
    case 'notice': NQ.push(m); if (!sheetOpen()) nextNotice(); break;
    case 'hud': if (m.rid === RID && r.name === 'table' && m.d.table === S.tid) { S.note = { seat: m.d.seat, tag: m.d.note ? m.d.note.tag : 0 }; openSheet(hudHtml(m.d)); } break;
    case 'err': toast(m.msg); break;
    case 'reported': if (m.rid === RID) openSheet('<h3>신고가 접수되었습니다</h3><p>운영자가 기록을 확인한 뒤 운영정책에 따라 조치합니다.</p><div style="height:16px"></div><a class="btn p" data-a="sclose">확인</a>'); break;
    case 'joined': if (m.rid && m.rid !== RID) break; closeSheet(); go('table/' + m.table); break;
    case 'left':
      if (m.amt == null) break;
      delete S.tables[m.table];
      if (POP) { if (S.tid === m.table) window.close(); break; }
      if (S.tid === m.table) { closeSheet(); go('cash'); }
      break;
    case 'busted': if (S.tid === m.table) rebuySheet(m.table, m.min, m.max, true); break;
    case 'moved':
      delete S.tables[m.from];
      if (S.tid === m.from) go('table/' + m.to, true);
      else if (!POP && !winOpen(m.tour) && r.name !== 'table') go('table/' + m.to, true);
      break;
    case 'closed': delete S.tables[m.table]; if (S.tid === m.table) go(m.tour ? 'tour/' + m.tour : 'lobby', true); break;
    case 'tour_start':
      if (POP) { if (myTour() === m.id) go('table/' + m.table, true); break; }
      if (winOpen(m.id)) break;                    // 새 창이 맡는다
      if (r.name !== 'table' || !(S.tables[S.tid] && S.tables[S.tid].st.me >= 0)) go('table/' + m.table);
      break;
    case 'tour_out': if (POP ? myTour() === m.id : !winOpen(m.id)) outSheet(m); break;
    case 'replaced': S.replaced = true; openSheet(`<h3>다른 기기에서 접속했습니다</h3><p>같은 계정은 한 곳에서만 플레이할 수 있습니다.</p><div style="height:16px"></div><a class="btn p" data-a="reconnect">여기서 다시 연결</a>`, true); break;
  }
}

// 이 창이 지금 보고 있는 대회(대회 정보 화면이거나 그 대회의 테이블)
function myTour() { const r = cur(); if (r.name === 'tour') return r.arg; const T = S.tables[S.tid]; return T && T.st && T.st.tour ? T.st.tour.id : ''; }

/* ---------- 새 창 · 타일 정렬 ---------- */
const WID = Math.random().toString(36).slice(2);
const CH = window.BroadcastChannel ? new BroadcastChannel('jp-win') : null;
function winOpen(key) { const w = S.wins[key]; return !!(w && !w.closed); }
function openWin(path, key) {
  let w = null;
  try { w = window.open(location.pathname + '?w=1#/' + path, 'jp_' + String(key).replace(/\W/g, '_'), 'popup=yes,width=520,height=800'); } catch (e) {}
  if (w) S.wins[key] = w;
  return w;
}
if (CH) CH.onmessage = e => {
  const m = e.data || {};
  if (m.t === 'who' && POP) CH.postMessage({ t: 'iam', id: WID });
  if (m.t === 'iam' && S.tileIds) S.tileIds.add(m.id);
  if (m.t === 'lay' && POP) tileSelf(m.ids);
};
function tile() {
  // 열려 있는 테이블 창들을 화면에 바둑판으로 나눠 놓는다. 각 창이 자기 자리를 찾아 스스로 움직인다.
  if (!CH) return toast('이 브라우저에서는 창 정렬을 쓸 수 없습니다.');
  S.tileIds = new Set(POP ? [WID] : []); CH.postMessage({ t: 'who' });
  setTimeout(() => {
    const ids = [...S.tileIds].sort(); S.tileIds = null;
    if (!ids.length) return toast('열려 있는 테이블 창이 없습니다.');
    CH.postMessage({ t: 'lay', ids }); if (POP) tileSelf(ids);
  }, 250);
}
function tileSelf(ids) {
  const i = ids.indexOf(WID); if (i < 0) return;
  const n = ids.length, cols = n <= 3 ? n : Math.ceil(n / 2), rows = Math.ceil(n / cols);
  const sx = screen.availLeft || 0, sy = screen.availTop || 0, w = Math.floor(screen.availWidth / cols), h = Math.floor(screen.availHeight / rows);
  try { window.resizeTo(w, h); window.moveTo(sx + (i % cols) * w, sy + Math.floor(i / cols) * h); } catch (e) {}
}
function swTable(d) {
  // 내가 플레이 중인 다른 테이블로 넘어간다
  const tabs = S.me ? S.me.tables : []; if (tabs.length < 2) return;
  const i = tabs.findIndex(t => t.id === S.tid), n = tabs[(i + d + tabs.length) % tabs.length];
  if (n && n.id !== S.tid) go('table/' + n.id, true);
}
let whT = 0;
window.addEventListener('wheel', e => {
  // PC: 좌우 스크롤(트랙패드 두 손가락, 또는 Shift+휠)로 테이블을 넘긴다
  if (cur().name !== 'table' || sheetOpen() || (e.target.closest && e.target.closest('input'))) return;
  const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
  if (Math.abs(dx) < 24 || Date.now() - whT < 450) return;
  whT = Date.now(); swTable(dx > 0 ? 1 : -1);
}, { passive: true });

/* ---------- 이동 ---------- */
function cur() { const h = location.hash.replace(/^#\/?/, '') || 'lobby'; const i = h.indexOf('/'); return i < 0 ? { name: h, arg: '' } : { name: h.slice(0, i), arg: h.slice(i + 1) }; }
function go(path, replace) { if (replace) location.replace('#/' + path); else location.hash = '#/' + path; }
window.addEventListener('hashchange', onRoute);
function onRoute() {
  const r = cur();
  if (r.name !== 'doc') showGate();              // 약관 문서만 보러 온 창에는 시작 안내를 띄우지 않는다(게임 화면으로 넘어갈 때 띄운다)
  if (S.needOpen && S.token) { render(); return; }   // 성인 확인 창은 화면을 옮겨도 닫지 않는다
  closeSheet();
  if (S.tid && (r.name !== 'table' || r.arg !== S.tid)) { const T = S.tables[S.tid]; if (T && T.st.me < 0) { send({ t: 'close', table: S.tid }); delete S.tables[S.tid]; } S.tid = null; }
  if (r.name === 'table') { S.tid = r.arg; S.raise = null; S.actKey = ''; send({ t: 'open', table: r.arg }); }
  if (r.name === 'tour') { if (!S.tour || S.tour.id !== r.arg) S.tour = null; send({ t: 'tour_info', id: r.arg }); }
  if (r.name === 'history') loadHistory();
  if (r.name === 'my') loadStats();
  if (r.name === 'hand' || r.name === 's') { S.hand = null; S.rp = 0; clearInterval(S.rpTimer); S.rpTimer = 0; api((r.name === 's' ? '/api/shared/' : '/api/hand/') + r.arg).then(d => { S.hand = d.hand || false; render(); }); }
  render();
  $('#main').scrollTop = 0;
}
function loadHistory() { api('/api/history').then(d => { S.hist = d.hands || []; if (cur().name === 'history') render(); }); loadStats(); }
function loadStats() { api('/api/stats').then(d => { if (d.ok) { S.stats = d.stats; S.rank = d.ranking; if (['history', 'my'].includes(cur().name)) render(); } }); }

/* ---------- 그리기 ---------- */
const NAV = [['lobby', '로비', 'home'], ['tours', '토너먼트', 'cup'], ['cash', 'NLH', 'chip'], ['history', '기록', 'list'], ['my', 'MY', 'me']];
function render() {
  const r = cur();
  const authed = !!S.token;
  document.body.classList.toggle('auth', !authed);
  document.body.classList.toggle('pop', POP);
  const tb = $('#table');
  if (!authed && r.name === 's') { tb.hidden = true; $('#main').innerHTML = `<div class="page">${handHtml()}</div>`; return; }   // 공유된 핸드는 로그인 없이 본다
  if (!authed && r.name === 'doc') { tb.hidden = true; $('#main').innerHTML = `<div class="page">${docHtml(r.arg)}</div>`; return; }
  if (!authed) { tb.hidden = true; $('#main').innerHTML = authHtml(); return; }
  const base = { tour: 'tours', hand: 'history', s: 'history', doc: 'my' }[r.name] || r.name;
  $('#tabs').innerHTML = NAV.map(n => `<a class="${n[0] === base ? 'on' : ''}" href="#/${n[0]}">${ic(n[2])}${n[1]}</a>`).join('');
  const w = S.me ? S.me.wallet : {};
  $('#side').innerHTML = `<div class="brand lg"><img src="img/logo.svg" alt="JACKPUB"><small>ONLINE</small></div>` + NAV.map(n => `<a class="nv ${n[0] === base ? 'on' : ''}" href="#/${n[0]}">${ic(n[2])}${n[1]}</a>`).join('') +
    (S.me ? `<div class="sw2"><small>보유 잭칩</small><b class="num"><span class="coin"></span>${fmt(w.chip)}</b><a class="btn p sm" style="width:100%" data-a="shop">+ 충전</a></div>
    <a class="nv tl" data-a="tile">${ic('list')}테이블 창 정렬</a><div class="who">${av(S.me.user.nick, S.me.user.av)}<span>${esc(S.me.user.nick)}</span></div>` : '');
  if (r.name === 'table') { tb.hidden = false; tableRender(); return; }
  tb.hidden = true; tb.innerHTML = ''; tb.dataset.id = '';
  const f = { lobby: lobbyHtml, tours: toursHtml, tour: tourHtml, cash: cashHtml, history: historyHtml, hand: handHtml, s: handHtml, my: myHtml, doc: docHtml }[r.name] || lobbyHtml;
  $('#main').innerHTML = `<div class="page">${(S.me && S.lobby) || r.name === 'doc' ? f(r.arg) : '<div class="empty">불러오는 중…</div>'}</div>`;
  tickClock();
}

/* ---------- 법정 표시(등급 · 청소년 이용불가 · 과몰입 주의) ----------
   게임산업법 시행령 별표 3: 초기화면에 이용등급(우측 상단)과 부연설명(화면 1/4 이상), 게임물내용정보를 3초 이상,
   이용 1시간마다 3초 이상 표시. 제8조의3: "과도한 게임이용은 …" 주의문구를 1시간마다 3초 이상, 이용시간 경과 표시.
   등급분류번호(S.legal.grade_no)를 받기 전에는 공식 등급 표시 대신 성인 전용 안내만 보여 준다. */
const LG = () => S.legal || {};
const rated = () => !!LG().grade_no;
const gradeBadge = () => rated() ? '<span class="gr r"><b>18</b><i>청소년이용불가</i></span>' : '<span class="gr"><b>19</b><i>성인 전용</i></span>';
const contentTags = () => rated() ? (LG().content || '사행성').split(/[,\s]+/).filter(Boolean).map(x => `<span class="ctag">${esc(x)}</span>`).join('') : '';
const NOUSE = '과도한 게임이용은 정상적인 일상생활에 지장을 줄 수 있습니다.';
function bizLine(sep = ' · ') {
  const L = LG(), it = (k, label) => L[k] ? `${label} ${esc(L[k])}` : '';
  return [it('title', '제명'), it('company', '상호'), it('ceo', '대표'), it('biz_no', '사업자등록번호'), it('mail_order_no', '통신판매업'), it('addr', '주소'),
    it('tel', '전화'), it('email', '이메일'), it('grade_no', '등급분류번호'), it('made', '제작연월일'), it('reg_no', '게임제작업 등록번호')].filter(Boolean).join(sep);
}
function gateHtml() {
  return `<div class="gtop">${gradeBadge()}</div>
    <div class="gbox"><b>청소년 이용불가</b><p>이 게임물은 ${rated() ? '청소년이용불가 게임물로' : '성인용 게임으로'}<br>19세 미만의 청소년은 이용할 수 없습니다.</p>${contentTags() ? `<div class="gct">${contentTags()}</div>` : ''}</div>
    <ul><li>게임머니(잭칩·이용권)는 게임 안에서만 쓰는 가상 재화이며, 환전하거나 현금·경품으로 바꿀 수 없습니다.</li>
    <li>게임머니나 계정을 사고파는 행위는 법으로 금지되어 있습니다.</li><li>${NOUSE}</li></ul>
    <div class="gbiz">${bizLine()}</div><i class="gbar"></i>`;
}
// 앱을 열 때마다 3초 이상 보여 준다. 메인 창에서 이미 본 뒤 띄운 테이블 새 창(세션 저장소를 물려받는다)은 생략한다.
function showGate() {
  if (S.gated) return; S.gated = true;
  if (POP && sessionStorage.getItem('jp_gate')) return;
  sessionStorage.setItem('jp_gate', '1');
  const g = $('#gate'); g.innerHTML = gateHtml(); g.hidden = false; S.gateOn = true;
  // 서버의 등급·사업자 정보를 받은 뒤(늦어도 2.5초 뒤)부터 3초를 센다. 더 늦게 와서 내용이 바뀌면 그때부터 다시 3초를 센다(이미 닫혔으면 다시 띄운다).
  Promise.race([S.legalP || Promise.resolve(), new Promise(r => setTimeout(r, 2500))]).then(gateArm);
}
function gateArm() {
  const g = $('#gate'); g.hidden = false;
  g.classList.remove('out'); g.innerHTML = gateHtml(); clearTimeout(gateArm.t); clearTimeout(gateArm.t2);
  gateArm.t = setTimeout(() => { g.classList.add('out'); gateArm.t2 = setTimeout(() => { g.hidden = true; g.classList.remove('out'); g.innerHTML = ''; }, 350); }, 3300);
}
// 이용 시간은 로그인한 뒤(이미 로그인돼 있으면 이 탭을 연 뒤)부터 센다. 새로고침해도, 여기서 띄운 새 창에서도 이어진다.
const useT0 = () => { let v = +sessionStorage.getItem('jp_t0'); if (!v) { v = Date.now(); sessionStorage.setItem('jp_t0', v); sessionStorage.setItem('jp_hr', 0); } return v; };
const useReset = () => { sessionStorage.removeItem('jp_t0'); sessionStorage.removeItem('jp_hr'); };
const useHours = () => Math.floor((Date.now() - useT0()) / 3600000);
function hourNotice(h) {
  const el = $('#hr');
  el.innerHTML = `${gradeBadge()}<div><b>게임 이용 ${h}시간 경과</b><p>${NOUSE}</p>${rated() ? `<small>청소년이용불가 ${contentTags()}</small>` : '<small>청소년 이용불가 · 게임머니는 환전할 수 없습니다</small>'}</div>`;
  el.hidden = false; clearTimeout(hourNotice.t); hourNotice.t = setTimeout(() => { el.hidden = true; }, 3600);
}
// 화면이 가려져 있을 때는 알림을 쓰지 않고, 돌아왔을 때 보여 준다
function hourTick() { if (!S.token || document.hidden) return; const h = useHours(); if (h > (+sessionStorage.getItem('jp_hr') || 0)) { sessionStorage.setItem('jp_hr', h); hourNotice(h); } }
async function loadLegal() {
  const d = await api('/api/legal'); if (!d.ok) return;
  const was = gateHtml();
  S.legal = Object.assign({}, d.legal, { invite: d.invite, ver: d.ver, verify: d.verify || null }); localStorage.setItem('jp_legal', JSON.stringify(S.legal));
  if (S.gateOn && gateArm.t && was !== gateHtml()) gateArm();        // 안내를 이미 세는 중이거나 닫은 뒤인데 표시 내용이 바뀌었다
  if (!S.token || cur().name === 'doc') { const a = document.activeElement; if (!(a && a.closest && a.closest('#authf'))) render(); }
}
function docHtml(k) {
  const D = window.JP_DOCS, name = D.names[k] ? k : 'info', L = LG();
  let body;
  if (name === 'info') {
    const kv = (a, b) => b ? `<div class="kv"><span>${a}</span><b>${b}</b></div>` : '';
    const mins = S.token ? Math.floor((Date.now() - useT0()) / 60000) : -1;
    body = `<div class="ginfo">${gradeBadge()}<div><b>${rated() ? '청소년이용불가' : '청소년 이용불가 (성인 전용)'}</b><p>19세 미만의 청소년은 이용할 수 없습니다.</p>${contentTags()}</div></div>
      <div class="panel" style="margin-top:14px">${kv('게임 이름', esc(L.title || 'JACKPUB ONLINE'))}${kv('등급분류번호', esc(L.grade_no))}${kv('등급분류일', esc(L.grade_date))}${kv('제작연월일', esc(L.made))}
        ${kv('상호', esc(L.company))}${kv('대표', esc(L.ceo))}${kv('사업자등록번호', esc(L.biz_no))}${kv('게임제작업 등록번호', esc(L.reg_no))}${kv('통신판매업 신고번호', esc(L.mail_order_no))}
        ${kv('주소', esc(L.addr))}${kv('전화', esc(L.tel))}${kv('이메일', esc(L.email))}
        ${mins >= 0 ? kv('이번 접속 이용 시간', (mins >= 60 ? Math.floor(mins / 60) + '시간 ' : '') + (mins % 60) + '분') : ''}</div>
      <p class="fine" style="text-align:left;margin-top:12px">게임머니(잭칩·이용권)는 환전하거나 현금·경품으로 바꿀 수 없는 가상 재화입니다. ${NOUSE}</p>
      <div class="menu my"><a href="#/doc/terms"><span>이용약관</span><small>›</small></a><a href="#/doc/privacy"><span><b>개인정보 처리방침</b></span><small>›</small></a><a href="#/doc/policy"><span>운영정책</span><small>›</small></a>
        ${S.token && S.me ? '<a data-a="protect"><span>이용자 보호 설정</span><small>›</small></a>' : ''}
        ${S.token ? '<a class="warn" data-a="withdrawask"><span>회원 탈퇴</span></a>' : ''}</div>`;
  } else body = `<div class="doc">${D[name](L)}</div>`;
  return `<div class="top"><a data-a="docback">${ic('back')}</a><div class="sub">${D.names[name]}</div><span style="width:22px"></span></div>${body}`;
}
// 가입할 때와, 예전에 가입한 회원이 처음 들어올 때 받는 성인 확인·약관 동의 입력란
const VF = () => LG().verify;
const ivLabel = () => S.iv ? '본인인증 완료 ✓' : '휴대폰 본인인증';
function ivPaint() { document.querySelectorAll('[data-a="ivgo"]').forEach(b => { b.textContent = ivLabel(); b.classList.toggle('ok', !!S.iv); }); }
function agreeHtml() {
  const ck = (n, label, doc) => `<div class="ck"><label><input type="checkbox" name="${n}"><span>[필수] ${label}</span></label>${doc ? `<a href="#/doc/${doc}" target="_blank" rel="noopener">보기</a>` : ''}</div>`;
  return (VF() ? `<a class="btn s ivb ${S.iv ? 'ok' : ''}" data-a="ivgo">${ivLabel()}</a>`
    : '<input class="in" name="birth_year" inputmode="numeric" maxlength="4" placeholder="출생 연도 4자리 (예: 1990)" autocomplete="bday-year">') +
    `${ck('ag1', '이용약관 동의', 'terms')}${ck('ag2', '개인정보 수집·이용 동의', 'privacy')}${ck('ag3', '19세 이상이며 청소년 이용불가 게임임을 확인했습니다')}`;
}
function agreeRead(f) {
  const out = { agree: true, ver: window.JP_DOCS.ver };
  if (VF()) { if (!S.iv) return { msg: '본인인증을 먼저 해 주세요.' }; out.iv = S.iv; out.iv_key = S.ivKey; }
  else {
    const y = f.birth_year.value.trim();
    if (!/^\d{4}$/.test(y)) return { msg: '출생 연도를 숫자 4자리로 입력해 주세요.' };
    out.birth_year = +y;
  }
  if (!(f.ag1.checked && f.ag2.checked && f.ag3.checked)) return { msg: '필수 항목에 모두 동의해 주세요.' };
  return out;
}
const loadScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
function needSheet() {
  if (S.needOpen || cur().name === 'doc') return; S.needOpen = true;
  openSheet(`<h3>성인 확인 · 약관 동의</h3><p>이 게임은 청소년이 이용할 수 없습니다. 계속하려면 ${VF() ? '본인인증을 하고' : '출생 연도를 입력하고'} 약관에 동의해 주세요. 본인 확인은 1년마다 다시 합니다.</p>
    <form id="needf" class="agf" onsubmit="return false">${agreeHtml()}<div class="msg" id="needmsg"></div>
    <a class="btn p" data-a="adultok">확인하고 계속하기</a><div style="height:8px"></div><a class="btn d" data-a="logout">로그아웃</a><a class="alt2" data-a="withdrawask">동의하지 않고 탈퇴하기</a></form>`, true);
}

/* ---------- 로그인 ---------- */
function authHtml() {
  const reg = S.authMode === 'reg';
  return `<div class="auth"><div class="logo"><img src="img/logo.svg" alt="JACKPUB"><b>ONLINE</b><span>토너먼트 · NLH · 싯앤고</span></div>
  <form class="box" id="authf" onsubmit="return false">
    <h2>${reg ? 'Join' : 'Login'}<i>.</i></h2>
    <input class="in" name="login_id" placeholder="ID" autocomplete="username" autocapitalize="off" maxlength="20" value="${esc((S.ivForm || {}).login_id || '')}">
    <input class="in" name="password" type="password" placeholder="비밀번호" autocomplete="${reg ? 'new-password' : 'current-password'}">
    ${reg ? `<input class="in" name="nickname" placeholder="닉네임 (2~10자)" maxlength="10" value="${esc((S.ivForm || {}).nickname || '')}">` + (LG().invite ? '<input class="in" name="invite" placeholder="초대 코드" autocapitalize="off">' : '') + agreeHtml() : ''}
    <div class="msg" id="authmsg"></div>
    <button class="btn p" data-a="auth">${reg ? '가입하고 시작하기' : '로그인'}</button>
    <div class="alt" data-a="authmode">${reg ? '이미 계정이 있으신가요? 로그인' : '계정이 없으신가요? 가입하기'}</div>
    <div class="lfoot"><div class="lg1">${gradeBadge()}<p><b>청소년 이용불가</b> · 19세 미만의 청소년은 이용할 수 없습니다.<br>게임머니(잭칩·이용권)는 환전하거나 현금·경품으로 바꿀 수 없는 가상 재화입니다.</p></div>
      <div class="ll"><a href="#/doc/terms">이용약관</a><a href="#/doc/privacy"><b>개인정보 처리방침</b></a><a href="#/doc/policy">운영정책</a><a href="#/doc/info">게임 정보</a></div>
      <small>${bizLine()}</small></div>
  </form></div>`;
}
async function doAuth() {
  const f = $('#authf'); if (!f) return;
  const body = { login_id: f.login_id.value.trim(), password: f.password.value, nickname: f.nickname ? f.nickname.value.trim() : undefined };
  if (S.authMode === 'reg') {
    const a = agreeRead(f); if (a.msg) { $('#authmsg').textContent = a.msg; return; }
    Object.assign(body, a, { invite: f.invite ? f.invite.value.trim() : undefined });
  }
  const d = await api(S.authMode === 'reg' ? '/api/register' : '/api/login', body);
  if (d.reauth) { S.iv = null; ivPaint(); }
  if (!d.ok) { $('#authmsg').textContent = d.msg || '실패했습니다.'; return; }
  S.iv = null; setToken(d.token);
}
function setToken(t) { S.token = t; S.replaced = false; localStorage.setItem('jp_token', t); useReset(); useT0(); connect(); if (cur().name === 'login') go('lobby'); render(); }
function logout(silent) {
  if (S.token && !silent) api('/api/logout', {});
  S.token = ''; S.me = null; S.tables = {}; S.tid = null; S.needOpen = false; localStorage.removeItem('jp_token'); useReset();
  if (ws) { ws.onclose = null; try { ws.close(); } catch (e) {} ws = null; }
  $('#net').hidden = true; closeSheet(); go('lobby'); render();
}

/* ---------- 로비 ---------- */
function tourTag(t) {
  if (t.state === 'reg') return '<span class="tag b">등록 중</span>';
  if (t.state === 'running') return t.late ? '<span class="tag o">레이트 레지</span>' : '<span class="tag g">진행 중</span>';
  return `<span class="tag n">${t.state === 'cancelled' || t.state === 'cancelling' ? '취소' : '종료'}</span>`;
}
function tourRow(t) {
  // 한 줄에 시작 시각 · 이름 · 바이인/보장/인원 · 남은 시간과 원탭 등록 버튼
  const sng = t.type === 'sng', mine = S.me.tours.some(x => x.id === t.id);
  const when = sng ? `<b>상시</b><small>${t.seats}인</small>` : `<b class="num">${hm(t.start)}</b><small>${t.state === 'running' ? '진행' : t.state === 'reg' ? dayLabel(t.start) : '종료'}</small>`;
  let sub = buyinHtml(t.buyin) + ' · ';
  if (t.state === 'running') sub += `${t.alive}/${t.entries}명 남음 · Lv.${t.level}` + (t.mult ? ` · 상금 ${t.mult}배` : '') + (t.brk ? ' · 휴식 중' : '');
  else if (t.state === 'reg') sub += sng ? `${t.entries}/${t.max}명 대기` + (t.spin ? ' · 상금 최대 25배' : '') : (t.gtd ? `보장 ${short(t.gtd)} · ` : '') + `${t.entries}명 등록`;
  else sub += t.winner ? `우승 ${esc(t.winner)}` : `${t.entries}명`;
  const rb = label => `<i class="rb" data-a="regask" data-id="${t.id}">${label}</i>`;
  let end;
  if (t.state === 'reg') end = (mine ? '<span class="tag o">등록됨</span>' : rb('등록')) + (sng ? '<small>가득 차면 시작</small>' : `<small class="num" data-cd="${t.start}"></small>`);
  else if (t.state === 'running') end = t.late && !mine ? rb('참가') + '<small>레이트 레지</small>' : `${mine ? '<span class="tag o">내 대회</span>' : tourTag(t)}<small class="num">상금 ${short(t.pool)}</small>`;
  else end = tourTag(t);
  const star = t.tpl ? `<i class="star ${S.favs.includes(t.tpl) ? 'on' : ''}" data-a="fav" data-tpl="${t.tpl}">★</i>` : '';
  return `<a class="row" href="#/tour/${t.id}"><div class="when">${when}</div><div class="mid"><b>${esc(t.name)}</b><small>${sub}</small></div><div class="end">${end}</div>${star}</a>`;
}
function balHtml() { return `<a class="bal num" data-a="shop"><i class="chipi"></i>${fmt(S.me.wallet.chip)}<em>+</em></a>`; }
function barHtml(title) {
  return `<div class="top bar"><div class="brand hide-d"><img src="img/icon.webp" alt="">JACKPUB <small>ONLINE</small></div><span></span>${balHtml()}</div><h1 class="ptl">${title}</h1>`;
}
function pcardHtml() {
  // 잭랜드 홈의 프로필 카드와 같은 구성: 위는 프로필, 아래는 보유 재화 4칸
  const u = S.me.user, w = S.me.wallet;
  const it = (icon, n, label, c) => `<div ${c ? `data-a="tkgo" data-c="${c}"` : 'data-a="shop"'}><span class="icn">${icon}</span><b>${fmt(n)}</b><small>${label}</small></div>`;
  return `<div class="pcard"><div class="pt"><a data-a="avatar">${av(u.nick, u.av)}</a><div class="nm"><b>${esc(u.nick)}</b><small>${esc(u.branch || 'JACKPUB ONLINE')} · ${tierIc(u.tier)}<i>${esc(u.tier)}</i></small></div><a class="btn s sm" data-a="shop">충전</a></div>
    <div class="wallet num">${it('<i class="chipi lg"></i>', w.chip, '잭칩')}${it('<i class="tk2"></i>', w.ticket_d || 0, '데일리 이용권', 'ticket_d')}${it('<i class="tk2 f"></i>', w.ticket_f || 0, '무료 이용권', 'ticket_f')}${it('<i class="tk2 b"></i>', w.ticket_b || 0, '빅토너 이용권', 'ticket_b')}</div></div>`;
}
function myCards() {
  // 플레이 중인 테이블로 돌아가는 한 줄 막대
  let h = '';
  for (const tb of S.me.tables) {
    const T = S.tables[tb.id], st = T && T.st, s = st && st.me >= 0 ? st.seats[st.me] : null;
    const turn = !!(st && st.act === st.me && st.me >= 0);
    const info = [tb.kind === 'tour' ? '대회' : GN[tb.game] || 'NLH', st && st.tour ? `순위 ${st.tour.rank} / ${st.tour.alive}` : '', s ? '스택 ' + chipsTxt(s.stack, st.bb) : ''].filter(Boolean).join(' · ');
    h += `<a class="mine ${turn ? 'turn' : ''}" href="#/table/${tb.id}"><u></u><span class="nm"><b>${esc(tb.name)}</b><small class="num">${info}</small></span>${turn ? '<span class="tag g">내 차례</span>' : ''}<em>이어하기 ›</em></a>`;
  }
  return h ? `<div class="mines">${h}</div>` : '';
}
function lobbyHtml() {
  const L = S.lobby;
  const reg = L.tours.filter(t => t.state === 'reg' && t.type === 'mtt');
  const feat = reg.slice(0, 4).sort((a, b) => b.gtd - a.gtd)[0];
  const open = L.tours.filter(t => t.state === 'reg' || (t.state === 'running' && t.late)).sort((a, b) => (a.type === 'sng') - (b.type === 'sng') || (a.start || 0) - (b.start || 0)).slice(0, 7);
  const run = L.tours.filter(t => t.state === 'running' && t.type === 'mtt').length;
  const wait = f => L.tours.filter(t => t.type === 'sng' && t.state === 'reg' && f(t)).reduce((a, t) => a + t.entries, 0);
  const cg = g => L.cash.filter(c => (c.game || 'nlh') === g).reduce((a, c) => [a[0] + c.tables, a[1] + c.players], [0, 0]);
  const cs = g => { const v = cg(g); return `${v[0]} 테이블 · ${v[1]}명`; };
  const hbar = `<div class="hbar"><div class="brand hide-d"><img src="img/icon.webp" alt="">JACKPUB <small>ONLINE</small></div></div>`;
  const art = `<div class="art" style="background-image:url(${heroImg(feat)})"></div>`;
  const hero = feat ? `<div class="hero">${art}${hbar}<small>${dayLabel(feat.start)} ${hm(feat.start)} · ${feat.late_levels ? `레이트 레지 Lv.${feat.late_levels}까지` : '레이트 레지 없음'}</small>
      <h1>${esc(feat.name)}</h1><div class="gtd num">${fmt(feat.gtd || feat.pool)}<i>GTD</i></div>
      <div class="cta"><a class="btn p sm" href="#/tour/${feat.id}">등록하기</a><a class="btn s sm" href="#/tour/${feat.id}">대회 정보</a><div class="cnt">시작까지<b class="num" data-cd="${feat.start}"></b></div></div></div>`
    : `<div class="hero">${art}${hbar}<small>JACKPUB ONLINE</small><h1>지금 바로 플레이</h1><div class="gtd">NLH · 싯앤고 상시 진행</div></div>`;
  // 게임 종류를 큰 카드로: 누르면 바로 그 게임 목록으로 간다
  const gc = (attr, sym, name, sub) => `<a ${attr}><em>${sym}</em><b>${name}</b><small class="num">${sub}</small></a>`;
  return `<div class="cols"><div>${hero}${myCards()}
    <div class="modes">
      ${gc('data-a="gamego" data-k="nlh-8"', '♠', 'NLH', cs('nlh'))}
      ${gc('data-a="gamego" data-k="plo-6"', '♥', '오마하', cs('plo'))}
      ${gc('data-a="gamego" data-k="aof-4"', '♦', '올인폴드', cs('aof'))}
      ${gc('data-a="filter" data-f="mtt"', '♣', '토너먼트', `등록 ${reg.length} · 진행 ${run}`)}
      ${L.spin ? gc('data-a="filter" data-f="spin"', '★', '픽앤고', '상금 최대 25배') : gc('data-a="filter" data-f="free"', '★', '프리롤', '무료 참가 대회')}
      ${gc('data-a="filter" data-f="sng"', '◆', '싯앤고', `대기 ${wait(t => !t.spin)}명`)}
    </div>
    ${protBan()}<div class="qrow"><a class="btn p" data-a="quick">빠른 참가</a><a class="btn s" data-a="missions">출석 · 미션${S.me.bonus ? '<u class="dot"></u>' : ''}</a></div>
    <div class="livebar num"><span>${fmt(L.playing)}명 플레이 중</span></div>${pcardHtml()}</div>
  <div><div class="sec"><h3>다가오는 대회</h3><a href="#/tours"><span>전체 일정 ›</span></a></div>
    ${open.map(tourRow).join('') || '<div class="empty">곧 새 대회가 열립니다.</div>'}</div></div>`;
}

/* ---------- 토너먼트 ---------- */
function toursHtml() {
  const F = [['all', '전체'], ['fav', '★ 관심'], ['mtt', 'MTT'], ['sng', '싯앤고'], ['spin', '픽앤고'], ['turbo', '터보'], ['tk', '이용권'], ['free', '프리롤'], ['mine', '내 대회']].filter(x => x[0] !== 'spin' || S.lobby.spin);
  const f = F.some(x => x[0] === S.tourFilter) ? S.tourFilter : 'all';
  const mineIds = new Set(S.me.tours.map(t => t.id));
  let ts = S.lobby.tours.filter(t => f === 'all' || (f === 'mtt' && t.type === 'mtt') || (f === 'sng' && t.type === 'sng') || (f === 'spin' && !!t.spin) || (f === 'free' && !t.buyin.amt) || (f === 'mine' && mineIds.has(t.id)) ||
    (f === 'fav' && S.favs.includes(t.tpl)) || (f === 'turbo' && t.level_sec <= 240) || (f === 'tk' && t.buyin.amt && t.buyin.cur.startsWith('ticket')));
  const g = st => ts.filter(st);
  const sec = (title, sub, arr) => arr.length ? `<div><div class="sec"><h3>${title}</h3><span>${sub}</span></div>${arr.map(tourRow).join('')}</div>` : '';
  const body = sec('진행 중', '레이트 레지 · 관전', g(t => t.state === 'running')) + sec('등록 중', '곧 시작', g(t => t.state === 'reg' && t.type === 'mtt')) +
    sec('싯앤고', '인원이 차면 바로 시작', g(t => t.state === 'reg' && t.type === 'sng')) + sec('종료', '', g(t => t.state === 'done' || t.state === 'cancelled'));
  return `${barHtml('토너먼트')}
    <div class="chips">${F.map(x => `<a class="chip ${x[0] === f ? 'on' : ''}" data-a="filter" data-f="${x[0]}">${x[1]}</a>`).join('')}</div>
    ${myCards()}<div class="cols2">${body || `<div class="empty">${f === 'fav' ? '대회 이름 옆의 ★ 을 누르면 관심 대회로 모아 볼 수 있습니다.' : '해당하는 대회가 없습니다.'}</div>`}</div>`;
}
function tourHtml(id) {
  const d = S.tour;
  if (!d || d.id !== id) return `<div class="top"><a href="#/tours">${ic('back')}</a><div class="sub">대회 정보</div><span style="width:22px"></span></div><div class="empty">불러오는 중…</div>`;
  const sng = d.type === 'sng';
  const tab = S.tourTab;
  const tabs = [['info', '구조'], ['blind', '블라인드'], ['prize', '상금'], ['players', `참가자 ${d.entries}`]];
  let body = '';
  if (tab === 'info') {
    const bb = d.levels[0][1];
    body = [['바이인', buyinHtml(d.buyin) + (d.buyin.cur !== 'chip' && d.buyin.amt ? ' ' + CUR[d.buyin.cur] : '')], ['시작 칩', `${fmt(d.stack)} (${Math.round(d.stack / bb)}BB)`],
      ['레벨 시간', `${Math.round(d.level_sec / 60 * 10) / 10}분`], ['테이블', `${d.seats}인`],
      ['레이트 레지', d.late_levels ? `Lv.${d.late_levels}까지` : '없음'], ['리엔트리', d.reentry ? `${d.reentry}회` : '없음'],
      ...(d.early ? [['얼리버드', `시작 전에 등록하면 칩 +${d.early}%${d.me.early ? ' (적용됨)' : ''}`]] : []),
      ...(d.addon ? [['애드온', `레이트 레지 마감 뒤 휴식 때 칩 +${fmt(d.addon)} (바이인과 같은 값)`]] : []),
      ...(d.spin ? [['픽앤고', '시작할 때 상금 배수 추첨 (2 · 3 · 5 · 10 · 25배) · 1등이 모두 가져갑니다']] : []),
      ['액션 시간', '15초 + 타임뱅크 30초'], ['입상', `${d.prizes.length}명`], ['보장 상금', d.gtd ? fmt(d.gtd) : '없음']]
      .map(k => `<div class="kv"><span>${k[0]}</span><b>${k[1]}</b></div>`).join('');
  } else if (tab === 'blind') {
    body = `<div class="bl h"><span>레벨</span><span>블라인드</span><span>앤티</span><span>시간</span></div>` + d.levels.map((l, i) =>
      `<div class="bl num ${d.state === 'running' && i + 1 === d.level ? 'now' : ''}"><span>${i + 1}</span><span>${fmt(l[0])} / ${fmt(l[1])}</span><span>${l[2] ? fmt(l[2]) : '-'}</span><span>${Math.round(d.level_sec / 60 * 10) / 10}분</span></div>`).join('');
  } else if (tab === 'prize') {
    body = `<div class="kv"><span>총 상금</span><b class="num">${fmt(d.pool)}${d.final ? '' : ' (예상)'}</b></div>` +
      (d.results ? d.results.map(r => `<div class="kv"><span>${r.place}위 · ${esc(r.name)}</span><b class="num">${r.prize ? fmt(r.prize) : '-'}</b></div>`).join('')
        : d.prizes.map((p, i) => `<div class="kv"><span>${i + 1}위</span><b class="num">${fmt(p)}</b></div>`).join(''));
  } else {
    body = d.players.length ? d.players.map((p, i) => `<div class="kv"><span>${d.state === 'running' && p.alive ? (i + 1) + '. ' : ''}${esc(p.name)}${p.bot ? ' <span class="tag n">AI</span>' : ''}</span>
      <b class="num">${d.state === 'running' ? (p.alive ? fmt(p.stack) : '탈락') : '등록'}${p.alive && p.table ? ` <a class="tag n" href="#/table/${p.table}">관전</a>` : ''}</b></div>`).join('') : '<div class="empty">아직 등록한 사람이 없습니다.</div>';
  }
  const me = d.me;
  let foot = '';
  const cost = `<div class="cost">바이인<b>${buyinHtml(d.buyin)}</b></div>`;
  if (d.state === 'reg') foot = me.in ? `${cost}<a class="btn d" data-a="unreg" data-id="${d.id}">등록 취소</a>` : `${cost}<a class="btn p" data-a="reg" data-id="${d.id}">등록하기</a>`;
  else if (d.state === 'running') {
    if (me.alive) foot = (d.hud && d.hud.addon ? `<a class="btn s" data-a="addon" data-id="${d.id}">애드온 +${short(d.hud.addon.chips)}</a>` : '') + `<a class="btn p" href="#/table/${me.table}">내 테이블로</a>`;
    else if (d.late && me.count <= d.reentry) foot = `${cost}<a class="btn p" data-a="reg" data-id="${d.id}">${me.in ? '리엔트리' : '레이트 등록'}</a>`;
    else if (d.tables.length) foot = `<a class="btn s" href="#/table/${d.tables[0].id}">관전하기</a>`;
  }
  const k3 = d.state === 'running' ? `<div><small>레벨 ${d.level}</small><b class="num" style="color:var(--or)" data-end="${Date.now() / 1000 + d.left}"></b></div>`
    : d.state === 'reg' && !sng ? `<div><small>시작까지</small><b class="num" style="color:var(--or)" data-cd="${d.start}"></b></div>`
    : `<div><small>상태</small><b>${d.state === 'reg' ? `${d.entries}/${d.max} 대기` : d.state === 'done' ? '종료' : '취소'}</b></div>`;
  return `<div class="top"><a href="#/tours">${ic('back')}</a><div class="sub">대회 정보</div><span style="width:22px"></span></div>
    <div class="dhead" style="--bn:url(${heroImg(d)})">${tourTag(d)} <span class="tag n">NLH · ${d.seats}인</span> ${d.tag ? `<span class="tag n">${esc(d.tag)}</span>` : ''} ${d.reentry ? '<span class="tag n">리엔트리</span>' : ''} ${d.addon ? '<span class="tag n">애드온</span>' : ''} ${d.mult ? `<span class="tag o">상금 ${d.mult}배</span>` : ''} ${d.tpl ? `<i class="star ${S.favs.includes(d.tpl) ? 'on' : ''}" data-a="fav" data-tpl="${d.tpl}">★</i>` : ''}
      <h1>${esc(d.name)}</h1><p>${sng ? `${d.max}명이 모이면 바로 시작합니다.` : `${dayLabel(d.start)} ${hm(d.start)} 시작` + (d.late_levels ? ` · 레이트 레지 Lv.${d.late_levels}까지` : '')}${d.winner ? ` · 우승 ${esc(d.winner)}` : ''}</p>
      <div class="kpi"><div><small>${d.gtd > d.entries * 1 && !d.final ? '보장 상금' : '총 상금'}</small><b class="num">${fmt(d.pool)}</b></div>
        <div><small>${d.state === 'running' ? '남은 인원' : '등록'}</small><b class="num">${d.state === 'running' ? d.alive + ' / ' + d.entries : d.entries + '명'}</b></div>${k3}</div></div>
    <div class="seg">${tabs.map(t => `<a class="${t[0] === tab ? 'on' : ''}" data-a="ttab" data-tab="${t[0]}">${t[1]}</a>`).join('')}</div>
    <div>${body}</div>${foot ? `<div class="foot">${foot}</div>` : ''}`;
}

/* ---------- 캐시 ---------- */
function cashHtml() {
  const K = [['nlh-8', 'NLH 8인'], ['nlh-6', 'NLH 6인'], ['plo-6', '오마하 6인'], ['aof-4', '올인폴드 4인']], k = S.cashK, game = k.split('-')[0];
  const rows = S.lobby.cash.filter(c => (c.game || 'nlh') + '-' + c.n === k);
  const tip = { nlh: '블라인드만 고르면 빈 자리가 있는 테이블로 자동 착석합니다.', plo: '팟 리밋 오마하: 카드 4장을 받고, 그중 정확히 2장과 보드 3장으로 족보를 만듭니다. 베팅은 팟 크기까지.',
    aof: '올인 아니면 폴드: 바이인 10BB 고정, 프리플랍에 올인하거나 폴드만 할 수 있습니다.' }[game];
  return `${barHtml('NLH')}
    <div class="chips">${K.map(x => `<a class="chip ${x[0] === k ? 'on' : ''}" data-a="cashn" data-k="${x[0]}">${x[1]}</a>`).join('')}</div>
    ${myCards()}<div class="stakes">${rows.map(c => `<div class="stake" data-a="buyin" data-id="${c.id}"><div class="bb"><b class="num">${short(c.sb)}/${short(c.bb)}</b><small>${c.label}</small></div>
      <div class="mid">바이인 <i class="num">${fmt(c.min)}–${fmt(c.max)}</i><br>${c.tables} 테이블 · ${c.players}명${c.avg ? ` · 평균 팟 <i class="num">${fmt(c.avg)}</i>` : ''}</div><div class="go">입장</div></div>`).join('')}</div>
    <p class="empty" style="padding:18px 0 0">${tip}<br>레이크 5% (최대 3BB, 플랍을 본 팟만)</p>`;
}
function buyinSheet(id) {
  const c = S.lobby.cash.find(x => x.id === id && (x.game || 'nlh') + '-' + x.n === S.cashK); if (!c) return;
  const chip = S.me.wallet.chip;
  if (chip < c.min) return openSheet(`<h3>잭칩이 부족합니다</h3><p>이 테이블의 최소 바이인은 ${fmt(c.min)} 입니다. 보유 ${fmt(chip)}</p><div style="height:16px"></div><a class="btn p" data-a="shop">무료 충전 받기</a>`);
  const max = Math.min(c.max, Math.floor(chip / c.bb) * c.bb), def = Math.min(max, Math.max(c.min, c.bb * 100));
  S.buy = { id, n: c.n, game: c.game || 'nlh', amt: def, bb: c.bb };
  openSheet(`<h3>${GN[c.game] || 'NLH'} ${c.n}인 · <i class="num">${fmt(c.sb)}/${fmt(c.bb)}</i></h3><p>보유 잭칩 ${fmt(chip)} · 빈 자리 있는 테이블로 자동 착석</p>
    <div class="amt num" id="buyamt">${fmt(def)}<small>${Math.round(def / c.bb)} BB</small></div>
    <input type="range" id="buyr" min="${c.min}" max="${max}" step="${c.bb}" value="${def}" style="--p:${max > c.min ? (def - c.min) / (max - c.min) * 100 : 100}%">
    <div class="slx num"><span>최소 ${fmt(c.min)}</span><span>최대 ${fmt(max)}</span></div>
    <div style="height:18px"></div><a class="btn p" data-a="sit">착석하기</a>`);
}
function rebuySheet(tid, min, max, bust) {
  const T = S.tables[tid]; if (!T) return;
  const st = T.st, s = st.seats[st.me]; if (!s) return;
  const curS = s.stack + (st.pending || 0), chip = S.me.wallet.chip;
  const room = Math.min(max - curS, Math.floor(chip / st.bb) * st.bb);
  const lo = curS === 0 ? min : st.bb;
  if (room < lo) return openSheet(`<h3>${bust ? '칩이 모두 떨어졌습니다' : '칩 추가'}</h3><p>${chip < lo ? '잭칩이 부족합니다.' : '이미 최대 바이인만큼 칩이 있습니다.'}</p><div style="height:16px"></div>
    ${chip < lo ? '<a class="btn p" data-a="shop">무료 충전 받기</a>' : ''}<div style="height:8px"></div><a class="btn s" data-a="leave" data-id="${tid}">테이블 나가기</a>`);
  const def = Math.min(room, Math.max(lo, st.bb * 100 - curS));
  S.buy = { table: tid, amt: def, bb: st.bb };
  openSheet(`<h3>${bust ? '칩이 모두 떨어졌습니다' : '칩 추가'}</h3><p>보유 잭칩 ${fmt(chip)} · ${bust ? '다시 채우면 바로 다음 핸드부터 참여합니다.' : '핸드 중이면 다음 핸드부터 반영됩니다.'}</p>
    <div class="amt num" id="buyamt">${fmt(def)}<small>${Math.round(def / st.bb)} BB</small></div>
    <input type="range" id="buyr" min="${lo}" max="${room}" step="${st.bb}" value="${def}" style="--p:${room > lo ? (def - lo) / (room - lo) * 100 : 100}%">
    <div class="slx num"><span>최소 ${fmt(lo)}</span><span>최대 ${fmt(room)}</span></div><div style="height:18px"></div>
    <a class="btn p" data-a="rebuy">칩 채우기</a><div style="height:8px"></div><a class="btn s" data-a="leave" data-id="${tid}">테이블 나가기</a>`);
}
function shopSheet() {
  const w = S.me.wallet;
  openSheet(`<h3>충전</h3><p>잭칩과 이용권은 게임 안에서만 쓰는 가상 재화이며, 환전하거나 현금·경품으로 바꿀 수 없습니다.</p>
    <div class="panel" style="margin-top:14px"><div class="kv" style="border:0;padding:0"><span>보유 잭칩</span><b class="num"><span class="coin"></span>${fmt(w.chip)}</b></div></div>
    <div style="height:12px"></div>
    <a class="btn p" data-a="bonus" ${S.me.bonus ? '' : 'disabled'}>${S.me.bonus ? '오늘의 출석 보상 받기' : '오늘의 출석 보상은 이미 받았습니다'}</a>
    <div style="height:8px"></div><a class="btn s" data-a="missions">출석판 · 오늘의 미션 보기</a>
    <p class="fine" style="text-align:left">잭칩은 출석·미션으로만 받을 수 있고, 판매하지 않습니다.</p>`);
}
async function missionSheet() {
  if (!sheetOpen()) openSheet('<h3>출석 · 미션</h3><div class="empty">불러오는 중…</div>');
  const d = await api('/api/missions'); if (!d.ok || !sheetOpen()) return;
  const rw = r => Object.entries(r).map(([k, v]) => k === 'chip' ? `잭칩 ${short(v)}` : `${CUR[k]} ${v}장`).join(' + ');
  const a = d.attend;
  openSheet(`<h3>출석 · 미션</h3><p>매일 접속해 출석 보상을 받으세요. 하루라도 거르면 1일차로 돌아갑니다.</p>
    <div class="att">${a.rewards.map((r, i) => `<div class="${i + 1 < a.day || (i + 1 === a.day && a.done) ? 'got' : i + 1 === a.day ? 'now' : ''}"><small>${i + 1}일</small><b class="num">${r.chip / 1000}K</b><i>${r.ticket_b ? '빅토너' : (r.ticket_f ? '무료+' : '') + '이용권'}</i></div>`).join('')}</div>
    <a class="btn p" data-a="bonus" ${a.done ? 'disabled' : ''}>${a.done ? '오늘 출석 완료' : `${a.day}일차 받기 · ${rw(a.rewards[a.day - 1])}`}</a>
    <div class="sec" style="margin-top:16px"><h3>오늘의 미션</h3><span>자정에 초기화</span></div>
    ${d.missions.map(m => `<div class="ms"><div><b>${m.title}</b><small>${rw(m.reward)}</small><span class="pg"><i style="width:${Math.round(m.prog / m.goal * 100)}%"></i></span></div>
      ${m.claimed ? '<a class="btn sm d" disabled>완료</a>' : m.prog >= m.goal ? `<a class="btn sm p" data-a="mclaim" data-key="${m.key}">받기</a>` : `<a class="btn sm s num" disabled>${m.prog} / ${m.goal}</a>`}</div>`).join('')}`);
}
function outSheet(m) {
  const win = m.place === 1;
  openSheet(`<h3>${win ? '🏆 우승!' : `<i>${m.place}위</i>로 마감`}</h3><p>${esc(m.name)} · 총 ${m.total}명 참가</p>
    <div class="amt num">${m.prize ? '+' + fmt(m.prize) : '입상 실패'}<small>${m.prize ? '상금이 지갑에 들어왔습니다' : (m.reentry ? '레이트 레지 중이라 다시 참가할 수 있습니다' : '다음 대회에서 다시 도전하세요')}</small></div><div style="height:14px"></div>
    ${m.reentry ? `<a class="btn p" data-a="reg" data-id="${m.id}">리엔트리 (${buyinHtml(m.buyin)})</a><div style="height:8px"></div>` : ''}
    <a class="btn s" data-a="tourpage" data-id="${m.id}">대회 결과 보기</a><div style="height:8px"></div><a class="btn d" data-a="tolobby">${POP ? '창 닫기' : '로비로'}</a>`, true);
}

/* ---------- 기록 · MY ---------- */
function profHtml() {
  const u = S.me.user, st = S.stats || {};
  return `<div class="prof"><a data-a="avatar">${av(u.nick, u.av)}</a><div><b>${esc(u.nick)}</b><small>${u.branch ? esc(u.branch) + ' · ' : ''}${tierIc(u.tier)}<i>${esc(u.tier)}</i> · 온라인 RP ${fmt(st.rp)}</small></div></div>`;
}
function netGraph(days, empty) {
  // 날짜별 손익을 누적 곡선으로 그린다
  let acc = 0; const pts = (days || []).map(d => (acc += d.net));
  const total = acc, lo = Math.min(0, ...pts), hi = Math.max(0, ...pts), span = (hi - lo) || 1;
  const xy = pts.map((v, i) => `${pts.length > 1 ? i / (pts.length - 1) * 320 : 160} ${76 - (v - lo) / span * 68}`);
  const col = total >= 0 ? '#4ade80' : '#ff6b6b';
  const graph = pts.length ? `<svg viewBox="0 0 320 84" style="width:100%;margin-top:8px"><path d="M0 ${76 - (0 - lo) / span * 68}H320" stroke="#ffffff18" stroke-dasharray="3 4"/>
      <path d="M${pts.length > 1 ? xy.join(' L') : '0 ' + xy[0].split(' ')[1] + ' L320 ' + xy[0].split(' ')[1]}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round"/></svg>` : `<div class="empty" style="padding:18px 0">${empty}</div>`;
  return { graph, total };
}
function historyHtml() {
  const st = S.stats || {}, hs = S.hist;
  const pct = k => st.hands ? Math.round(st[k] / st.hands * 100) + '%' : '-';
  const { graph, total } = netGraph(st.week, '최근 7일간 NLH 기록이 없습니다.');
  const list = hs == null ? '<div class="empty">불러오는 중…</div>' : hs.length ? hs.map(h => {
    const cs = h.hole ? h.hole.split(' ') : [];
    return `<a class="hh" href="#/hand/${h.id}"><div class="cs">${cs.map(c => card(c)).join('')}</div><div class="mid"><b>${esc(h.summary || '핸드')}</b><small>${h.kind === 'cash' ? '링 게임' : '토너먼트'} · ${ago(h.at)}</small></div>
      <div class="pl num ${h.net > 0 ? 'pos' : h.net < 0 ? 'neg' : ''}">${h.net > 0 ? '+' : ''}${fmt(h.net)}</div></a>`;
  }).join('') : '<div class="empty">아직 플레이한 핸드가 없습니다.<br>NLH나 싯앤고에 참가해 보세요.</div>';
  const res = (st.results || []).slice(0, 6).map(r => `<div class="kv"><span>${esc(r.name || r.id)}</span><b class="num">${r.place}위${r.entries ? ' / ' + r.entries : ''}${r.prize ? ' · +' + fmt(r.prize) : ''}</b></div>`).join('');
  return `${barHtml('기록')}<div class="cols"><div>${profHtml()}
    <div class="stats num"><div><b>${fmt(st.hands)}</b><small>핸드</small></div><div><b>${pct('vpip')}</b><small>VPIP</small></div><div><b>${pct('pfr')}</b><small>PFR</small></div><div><b>${st.itm || 0}회</b><small>입상</small></div></div>
    <div class="graph"><div class="gh"><span>최근 7일 NLH 손익</span><b class="num ${total >= 0 ? 'pos' : 'neg'}">${total > 0 ? '+' : ''}${fmt(total)}</b></div>${graph}</div>
    ${res ? `<div class="sec"><h3>대회 성적</h3><span>최근</span></div>${res}` : ''}</div>
    <div><div class="sec"><h3>핸드 기록</h3><span>최근 40개</span></div>${list}</div></div>`;
}
function ago(ts) { const s = Date.now() / 1000 - ts; return s < 60 ? '방금' : s < 3600 ? Math.floor(s / 60) + '분 전' : s < 86400 ? Math.floor(s / 3600) + '시간 전' : Math.floor(s / 86400) + '일 전'; }
function rpSteps(h) {
  // 핸드 기록을 한 단계씩 되짚는다: 블라인드 → 액션 하나하나 → 보드 → 결과
  if (h._steps) return h._steps;
  const P = {}; h.players.forEach(p => P[p.seat] = { stack: p.start, bet: 0, fold: false, last: '' });
  let pot = 0; const steps = [], NB = { pre: 0, flop: 3, turn: 4, river: 5 }, SN = { pre: '프리플랍', flop: '플랍', turn: '턴', river: '리버' };
  const snap = (txt, n, who, extra) => steps.push(Object.assign({ txt, board: h.board.slice(0, n), who, pot: pot + Object.values(P).reduce((a, p) => a + p.bet, 0), P: JSON.parse(JSON.stringify(P)) }, extra));
  const putTo = (s, to) => { const p = P[s]; if (!p) return; const d = Math.max(0, Math.min(p.stack, to - p.bet)); p.stack -= d; p.bet += d; };
  const collect = () => { for (const k in P) { pot += P[k].bet; P[k].bet = 0; if (!P[k].fold) P[k].last = ''; } };
  if (h.ante) for (const k in P) { const a = Math.min(h.ante, P[k].stack); P[k].stack -= a; pot += a; }
  if (h.sbi != null && h.sbi >= 0) { putTo(h.sbi, h.sb); if (P[h.sbi]) P[h.sbi].last = 'SB'; putTo(h.bbi, h.bb); if (P[h.bbi]) P[h.bbi].last = 'BB'; }
  snap('블라인드', 0, -1);
  let street = 'pre';
  const nm = {}; h.players.forEach(p => nm[p.seat] = p.name);
  for (const a of h.actions) {
    if (a[0] !== street) { collect(); street = a[0]; snap(SN[street], NB[street], -1); }
    const p = P[a[1]]; if (!p) continue;
    if (a[2] === 'fold') p.fold = true; else if (a[3]) putTo(a[1], a[3]);
    p.last = SAY[a[2]];
    snap(`${nm[a[1]]} ${SAY[a[2]]}${a[3] ? ' ' + fmt(a[3]) : ''}`, NB[street], a[1]);
  }
  collect();
  for (const k of ['flop', 'turn', 'river']) if (NB[k] > NB[street] && h.board.length >= NB[k]) { street = k; snap(SN[k], NB[k], -1); }
  h.players.forEach(p => { P[p.seat].stack = p.start + p.net; P[p.seat].last = p.net > 0 ? '+' + fmt(p.net) : ''; });
  pot = 0;
  snap('결과 · ' + h.winners.map(w => `${w.run ? w.run + '차 ' : ''}${w.seats.map(s => nm[s]).join(', ')} +${fmt(w.amt)}`).join(' / '), h.board.length, -1, { board2: h.board2 && h.board2.length ? h.board2 : null, end: true });
  return (h._steps = steps);
}
function rpHtml(h) {
  const steps = rpSteps(h), i = Math.max(0, Math.min(steps.length - 1, S.rp)), x = steps[i], myId = h.me != null ? h.me : S.me.user.id;
  const rows = h.players.map(p => { const q = x.P[p.seat];
    return `<div class="rpp ${q.fold ? 'fold' : ''} ${x.who === p.seat ? 'on' : ''}"><span class="nm">${esc(p.name)}${p.seat === h.button ? ' <span class="tag n">D</span>' : ''}${p.uid === myId ? ` <span class="tag o">${h.me != null ? '공유' : '나'}</span>` : ''}</span>
      <span class="cs">${(p.hole && p.hole.length ? p.hole : ['', '']).map(c => card(c)).join('')}</span><span class="lt">${q.last || ''}</span><b class="num">${q.bet ? fmt(q.bet) : ''}</b><i class="num">${fmt(q.stack)}</i></div>`; }).join('');
  return `<div class="rp"><div class="rpb">${[0, 1, 2, 3, 4].map(k => card(x.board[k] || null)).join('')}</div>${x.board2 ? `<div class="rpb">${x.board2.map(c => card(c)).join('')}</div>` : ''}
    <div class="rpt"><span class="num">팟 ${fmt(x.pot)}</span><b>${esc(x.txt)}</b><small class="num">${i + 1} / ${steps.length}</small></div>${rows}
    <div class="rpc"><a data-a="rp" data-d="first">⏮</a><a data-a="rp" data-d="-1">◀</a><a data-a="rp" data-d="play" class="pl">${S.rpTimer ? '❚❚ 멈춤' : '▶ 재생'}</a><a data-a="rp" data-d="1">▶</a><a data-a="rp" data-d="last">⏭</a></div></div>`;
}
function handHtml() {
  const h = S.hand, shared = cur().name === 's';
  const top = shared ? `<div class="top"><a href="#/lobby">${ic('back')}</a><div class="sub">공유된 핸드</div><span style="width:22px"></span></div>`
    : `<div class="top"><a href="#/history">${ic('back')}</a><div class="sub">핸드 다시 보기</div><a class="shr" data-a="share">공유</a></div>`;
  if (h == null) return top + '<div class="empty">불러오는 중…</div>';
  if (!h) return top + '<div class="empty">핸드를 찾을 수 없습니다.</div>';
  const nm = {}; h.players.forEach(p => nm[p.seat] = p.name);
  const myId = h.me != null ? h.me : S.me.user.id;
  const ST = { pre: ['프리플랍', 0, 0], flop: ['플랍', 0, 3], turn: ['턴', 3, 4], river: ['리버', 4, 5] };
  let body = `<div class="panel"><div class="kv" style="padding-top:0"><span>${esc(h.name)}</span><b class="num">#${h.hand} · ${fmt(h.sb)}/${fmt(h.bb)}${h.ante ? ' (' + fmt(h.ante) + ')' : ''}</b></div>` + rpHtml(h) + '</div><div class="panel" style="margin-top:12px">' +
    h.players.map(p => `<div class="kv hp" style="align-items:center"><span>${esc(p.name)}${p.seat === h.button ? ' <span class="tag n">D</span>' : ''}${p.uid === myId ? ` <span class="tag o">${h.me != null ? '공유' : '나'}</span>` : ''} <i style="font-style:normal" class="num">${fmt(p.start)}</i></span>
      <b style="display:flex;gap:6px;align-items:center"><span class="hh" style="border:0;padding:0"><span class="cs" style="width:auto">${(p.hole || []).map(c => card(c)).join('')}</span></span><span class="num ${p.net > 0 ? 'pos' : p.net < 0 ? 'neg' : ''}">${p.net > 0 ? '+' : ''}${fmt(p.net)}</span></b></div>`).join('') + '</div><div class="replay">';
  for (const k of ['pre', 'flop', 'turn', 'river']) {
    const acts = h.actions.filter(a => a[0] === k), cs = h.board.slice(ST[k][1], ST[k][2]);
    if (!acts.length && !cs.length) continue;
    body += `<h4>${ST[k][0]} ${cs.map(c => card(c)).join('')}</h4>` + acts.map(a => `<div>${esc(nm[a[1]])} <i>${SAY[a[2]]}</i>${a[3] ? ' <b class="num">' + fmt(a[3]) + '</b>' : ''}</div>`).join('');
  }
  if (h.board2 && h.board2.length) body += `<h4>두 번째 보드 ${h.board2.map(c => card(c)).join('')}</h4>`;
  body += `<h4>결과</h4>` + h.winners.map(w => `<div>${w.run ? w.run + '차 · ' : ''}${w.seats.map(s => esc(nm[s])).join(', ')} <i>${w.hand ? esc(w.hand) + '(으)로' : ''} 팟</i> <b class="num">${fmt(w.amt)}</b> <i>획득</i></div>`).join('') + (h.rake ? `<div><i>레이크 ${fmt(h.rake)}</i></div>` : '') + '</div>';
  if (h.seed) body += `<div class="panel vf" style="margin-top:14px"><b>셔플 검증</b><p>해시 <span>${h.commit}</span></p><p>시드 <span>${h.seed}</span></p>
    <small>핸드를 시작할 때 해시를 먼저 정해 두고, 끝난 뒤 시드를 공개합니다. 시드의 SHA-256 값이 해시와 같으면 카드 순서가 중간에 바뀌지 않았다는 뜻입니다. (파이썬 random.Random(시드).shuffle(정렬된 덱) 으로 같은 순서를 다시 만들 수 있습니다.)</small></div>`;
  else if (h.commit) body += `<div class="panel vf" style="margin-top:14px"><b>셔플 검증</b><p>해시 <span>${h.commit}</span></p>
    <small>핸드를 시작할 때 카드 순서의 해시를 먼저 정해 둡니다. 시드를 알면 폴드한 사람의 패까지 알 수 있어서, 모든 패가 공개된 핸드에서만 시드를 함께 보여 드립니다. 이 핸드에 이의가 있으면 운영자에게 확인을 요청할 수 있습니다.</small></div>`;
  if (shared && !S.token) body += '<div style="height:16px"></div><a class="btn p" href="#/lobby">JACKPUB ONLINE 시작하기</a>';
  return top + body;
}
function rankHtml() {
  const rk = S.rank || [];
  const pd = (r, no, cls) => r ? `<div class="pd ${cls}"><div class="pav">${av(r.nickname, r.avatar)}<span class="no">${no}</span></div><b>${esc(r.nickname)}</b><small class="num">${fmt(r.rp)} RP</small><div class="st"></div></div>` : '<div class="pd"></div>';
  const podium = rk.length >= 3 ? `<div class="podium">${pd(rk[1], 2, '')}${pd(rk[0], 1, 'first')}${pd(rk[2], 3, 'third')}</div>` : '';
  const rest = podium ? rk.slice(3) : rk, off = podium ? 4 : 1;
  return rk.length ? podium + rest.map((r, i) => `<div class="rk"><span class="no">${i + off}</span>${av(r.nickname, r.avatar)}<span class="mid">${esc(r.nickname)}${r.branch ? `<small>${esc(r.branch)}</small>` : ''}</span><span class="rp num">${fmt(r.rp)} RP</span></div>`).join('')
    : '<div class="empty">아직 랭킹이 없습니다.<br>토너먼트에 참가하면 순위에 따라 RP를 받습니다.</div>';
}
const FELTS = [['green', '그린', '#1f7a55'], ['blue', '블루', '#1f4f9c'], ['red', '레드', '#8a1f2c'], ['gray', '그레이', '#4a4d57']];
function gameSetHtml() {
  // 게임 설정은 한곳에 모아 둔다(MY 와 테이블 메뉴에서 같은 창을 연다)
  const sw = (k, label, sub) => `<a data-a="set" data-k="${k}"><span>${label}${sub ? `<small class="sub">${sub}</small>` : ''}</span><span class="sw ${S.set[k] ? 'on' : ''}"></span></a>`;
  return `<h3>게임 설정</h3><div class="menu" style="margin-top:8px">
    ${sw('four', '4색 카드', '♦ 파랑 · ♣ 초록')}${sw('bb', 'BB 단위로 표시', '칩과 베팅 금액을 BB 로')}${sw('snd', '내 차례 효과음')}${sw('vib', '내 차례 진동')}
    ${sw('rit', '두 번 깔기 동의', '링 게임에서 올인했을 때 · 모두 동의해야 적용')}${sw('hud', '간단 허드', '상대 명패에 VPIP / PFR 숫자 표시')}
    ${sw('auto', '내 차례 테이블로 자동 이동', '여러 테이블을 칠 때')}${isPC() ? sw('pop', '대회를 새 창으로 열기', '등록하면 테이블 전용 창이 뜹니다') : ''}
    <a data-a="presets"><span>금액 버튼 설정</span><small>›</small></a>
    <div class="feltrow"><span>테이블 색</span><span class="felts">${FELTS.map(c => `<a data-a="felt" data-c="${c[0]}" class="${(S.set.felt || 'green') === c[0] ? 'on' : ''}" style="background:${c[2]}" title="${c[1]}"></a>`).join('')}</span></div></div>`;
}
function myHtml() {
  // MY: 프로필 카드 아래에 꼭 필요한 항목만. 세부 설정은 "게임 설정" 창 안으로 모았다.
  const u = S.me.user, g = netGraph((S.stats || {}).month, '최근 30일간 NLH 기록이 없습니다.');
  const row = (a, label, right = '›') => `<a data-a="${a}"><span>${label}</span><small>${right}</small></a>`;
  return `${barHtml('MY')}<div class="cols"><div>${pcardHtml()}
    <a class="graph" href="#/history" style="display:block"><div class="gh"><span>최근 30일 NLH 손익</span><b class="num ${g.total >= 0 ? 'pos' : 'neg'}">${g.total > 0 ? '+' : ''}${fmt(g.total)}</b></div>${g.graph}</a>
    <div class="menu my">
      ${row('missions', '출석 · 오늘의 미션', S.me.bonus ? '<i class="dot"></i> 받을 보상 ›' : '›')}
      <a class="only-m" data-a="ranksheet"><span>온라인 랭킹</span><small>›</small></a>
      ${row('gameset', '게임 설정')}
      ${row('protect', '이용자 보호 설정', protSum() + ' ›')}
      ${row('profile', '프로필', esc(u.nick) + ' ›')}
      ${row('install', '홈 화면에 추가')}
      <a href="#/doc/info"><span>게임 정보 · 약관</span><small>›</small></a>
      <a class="warn" data-a="logout"><span>로그아웃</span></a></div>
    <p class="fine">JACKPUB ONLINE · 청소년 이용불가 · 게임머니는 환전할 수 없는 가상 재화입니다.</p></div>
  <div class="only-d"><div class="sec"><h3>온라인 랭킹</h3><span>토너먼트 RP</span></div>${rankHtml()}</div></div>`;
}

/* ---------- 이용자 보호: 자가 이용 제한 · 하루 이용 시간 한도 · 하루 손실 한도 ---------- */
const P_LIMIT = [0, 60, 120, 180, 240, 360], P_LOSS = [0, 20000, 50000, 100000, 300000, 1000000];
const PR = () => (S.me && S.me.protect) || {};
const mdhm = ts => { const d = new Date(ts * 1000); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const minTxt = m => m ? (m >= 60 ? Math.floor(m / 60) + '시간' + (m % 60 ? ' ' + m % 60 + '분' : '') : m + '분') : '없음';
const protOver = () => { const p = PR(); return !!p.limit && p.used >= p.limit; };
function protSum() { const p = PR(); return p.block ? '이용 제한 중' : p.limit || p.loss_limit ? '한도 설정됨' : '설정 안 함'; }
function protBan() {
  const p = PR();
  const t = p.block ? `이용 제한 중 · ${mdhm(p.block)}까지 게임에 참가할 수 없습니다` : protOver() ? '오늘 정해 둔 이용 시간을 모두 썼습니다 · 내일 다시 참가할 수 있습니다'
    : p.loss_limit && p.loss >= p.loss_limit ? '오늘 정해 둔 손실 한도에 닿았습니다 · 내일 다시 참가할 수 있습니다' : '';
  return t ? `<a class="pban" data-a="protect">${t}</a>` : '';
}
function protectSheet() {
  const p = PR();
  const opts = (act, list, cur, txt) => `<div class="tgs popt">${list.map(v => `<a data-a="${act}" data-v="${v}" class="${v === cur ? 'on' : ''}">${txt(v)}</a>`).join('')}</div>`;
  const next = (v, txt) => v == null ? '' : `<p class="pn">내일부터 "${txt(v)}"(으)로 바뀝니다.</p>`;
  openSheet(`<h3>이용자 보호 설정</h3><p>과도한 이용을 스스로 막을 수 있게 돕는 설정입니다. 한도를 줄이는 것은 바로 적용되고, 늘리거나 없애는 것은 다음 날부터 적용됩니다.</p>
    <div class="panel" style="margin-top:14px"><div class="kv" style="border:0;padding:0"><span>오늘 게임 이용 시간</span><b class="num">${minTxt(p.used || 0) === '없음' ? '0분' : minTxt(p.used)}${p.limit ? ' / ' + minTxt(p.limit) : ''}</b></div>
      <div class="kv" style="border:0;padding:8px 0 0"><span>오늘 손실</span><b class="num">${fmt(p.loss || 0)}${p.loss_limit ? ' / ' + fmt(p.loss_limit) : ''}</b></div></div>
    <div class="sec" style="margin-top:16px"><h3>하루 이용 시간 한도</h3></div>${opts('plimit', P_LIMIT, p.limit || 0, minTxt)}${next(p.limit_next, minTxt)}
    <div class="sec" style="margin-top:16px"><h3>하루 손실 한도 (잭칩)</h3></div>${opts('ploss', P_LOSS, p.loss_limit || 0, v => v ? short(v) : '없음')}${next(p.loss_next, v => v ? short(v) : '없음')}
    <div class="sec" style="margin-top:16px"><h3>이용 제한</h3></div>
    ${p.block ? `<p class="pn">${mdhm(p.block)}까지 게임에 참가할 수 없습니다. 기간 중에는 풀 수 없습니다.</p>` : '<p class="pn" style="color:var(--mut)">정한 기간 동안 게임에 참가할 수 없게 합니다. 한 번 정하면 기간이 끝날 때까지 풀 수 없습니다.</p>'}
    <div class="tgs popt">${[1, 7, 30].map(d => `<a data-a="pblockask" data-v="${d}">${d}일</a>`).join('')}</div>
    <p class="fine" style="text-align:left">이용 시간 한도에 닿거나 이용 제한을 걸면 앉아 있던 테이블에서 일어나고, 시작 전 대회는 등록이 취소되며, 진행 중인 대회는 자리 비움으로 바뀝니다. 손실 한도에 닿으면 칩을 더 넣거나 새로 참가할 수 없습니다(하던 게임은 마칠 수 있습니다).</p>`);
}
async function protSet(body) {
  const d = await api('/api/protect', body);
  if (!d.ok) return toast(d.msg || '실패했습니다.');
  if (S.me) S.me.protect = d.protect;
  protectSheet(); if (cur().name === 'my' || cur().name === 'lobby') render();
}

/* ---------- 시트 ---------- */
let sheetModal = false;
const sheetOpen = () => !$('#sheet').hidden;
function openSheet(html, modal) { const keep = S.tlobby && html.includes('data-a="tourpage"'); S.tlobby = keep; sheetModal = !!modal; $('#sheet').innerHTML = html; $('#sheet').hidden = false; $('#dim').hidden = false; }
function closeSheet() {
  S.tlobby = false; S.needOpen = false; $('#sheet').hidden = true; $('#dim').hidden = true; $('#sheet').innerHTML = ''; sheetModal = false;
  if (S.token && S.me && S.me.need) { setTimeout(() => { if (!sheetOpen() && S.token && S.me && S.me.need) needSheet(); }, 0); return; }   // 확인 전에는 다른 창을 닫으면 확인 창으로 돌아온다
  if (NQ.length) setTimeout(() => { if (!sheetOpen()) nextNotice(); }, 300); }
// 서버 안내(대회 취소 등)는 열려 있는 창을 덮지 않고, 그 창이 닫힌 뒤에 차례로 보여 준다
const NQ = [];
function nextNotice() { const m = NQ.shift(); if (m) openSheet(`<h3>${esc(m.title)}</h3><p>${esc(m.msg)}</p><div style="height:16px"></div><a class="btn d" data-a="sclose">확인</a>`); }
$('#dim').addEventListener('click', () => { if (!sheetModal) closeSheet(); });

/* ---------- 테이블 ---------- */
const LAY = {
  P: { 2: [[50, 84], [50, 10]], 3: [[50, 84], [11, 32], [89, 32]], 4: [[50, 84], [10, 46], [50, 9], [90, 46]], 6: [[50, 84], [11, 66], [11, 28], [50, 9], [89, 28], [89, 66]],
    8: [[50, 84], [11, 67], [9, 43], [18, 19], [50, 9], [82, 19], [91, 43], [89, 67]],
    9: [[50, 84], [11, 69], [9, 48], [11, 27], [31, 9], [69, 9], [89, 27], [91, 48], [89, 69]] },
  L: { 2: [[50, 82], [50, 13]], 3: [[50, 82], [14, 30], [86, 30]], 4: [[50, 82], [8, 47], [50, 12], [92, 47]], 6: [[50, 82], [13, 66], [13, 28], [50, 12], [87, 28], [87, 66]],
    8: [[50, 82], [22, 80], [7, 47], [23, 15], [50, 12], [77, 15], [93, 47], [78, 80]],
    9: [[50, 82], [24, 81], [7, 56], [11, 24], [35, 12], [65, 12], [89, 24], [93, 56], [76, 81]] },
};
function onTable(st, evs) {
  const T = S.tables[st.id] || (S.tables[st.id] = {});
  const prevAct = T.st ? T.st.act === T.st.me && T.st.me >= 0 : false;
  T.st = st; T.at = performance.now(); T.wall = Date.now() / 1000;
  // 예약 액션은 서버가 맡아 실행한다(화면을 꺼 두거나 다른 앱에 가 있어도 풀리지 않는다)
  const myTurn = st.me >= 0 && st.act === st.me && !!st.legal && !st.pre;
  if (myTurn && !prevAct) buzz();
  if (!myTurn && S.tid === st.id) { S.raise = null; }
  if (S.tid === st.id) { tableRender(); for (const e of evs) tableEvent(st, e); }
  else if (cur().name !== 'table') { if (['lobby', 'tours', 'cash'].includes(cur().name) && !sheetOpen() && myTurn !== prevAct) render(); }
  else swRender();
  autoHop();
}
let actx = null;
function buzz() {
  if (S.set.vib && navigator.vibrate) navigator.vibrate(60);
  if (!S.set.snd) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain(); o.connect(g); g.connect(actx.destination);
    o.frequency.value = 880; g.gain.setValueAtTime(0.08, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.18);
    o.start(); o.stop(actx.currentTime + 0.2);
  } catch (e) {}
}
function geo() {
  const el = $('#t-tbl'); if (!el) return null;
  const W = el.clientWidth, H = el.clientHeight, land = W > H * 1.2;
  const sw = Math.round(land ? Math.max(46, Math.min(W * 0.086, H * 0.2, 104)) : Math.max(50, Math.min(W * 0.19, H * 0.135, 110)));
  return { W, H, land, sw, rowme: land && H < 520 };   // rowme: 낮은 가로 화면에서는 내 카드를 명패 옆에 둔다
}
function seatPos(st, i, g) {
  // 화면 방향별 좌석 배치(%)를 픽셀로 바꾸고, 어떤 화면에서도 테이블 밖으로 나가지 않게 가둔다.
  // 내 자리는 카드(위) + 명패(아래)라 더 크게 잡는다.
  const n = st.n, d = st.me >= 0 ? (i - st.me + n) % n : i;
  const L = LAY[g.land ? 'L' : 'P'][n] || LAY[g.land ? 'L' : 'P'][9];
  const p = L[d] || [50, 50], hero = st.me >= 0 && d === 0, sw = g.sw;
  const col = hero && !g.rowme;
  const mx = col ? sw * 0.9 : hero ? sw * 1.5 : sw / 2 + 3;
  const top = col ? sw * 0.71 + 10 : sw / 2 + 14, bot = col ? sw * 0.71 + 30 : sw / 2 + (hero ? 22 : 4);
  return { x: Math.max(mx, Math.min(g.W - mx, p[0] / 100 * g.W)), y: Math.max(top, Math.min(g.H - bot, p[1] / 100 * g.H)), px: p[0], py: p[1], hero };
}
function betPos(p, g) {
  // 베팅칩 위치와 딜러 버튼 위치. 자기 좌석·보드 카드와 겹치지 않는 자리를 고른다.
  const sw = g.sw, cx = g.W / 2, cy = g.H * 0.46;
  if (!g.land && Math.abs(p.px - 50) > 30) {       // 세로 화면의 옆자리
    const sg = p.px < 50 ? 1 : -1;
    if (p.py < 22) return { x: p.x + sg * sw * 0.3, y: p.y + sw * 0.5 + 19 + (g.hx || 0), dx: p.x + sg * sw * 0.66, dy: p.y + sw * 0.34 };
    if (p.py < 30) return { x: p.x + sg * sw * 1.02, y: p.y + sw * 0.15, dx: p.x + sg * sw * 0.72, dy: p.y - sw * 0.42 };
    if (p.py > 62) return { x: p.x + sg * sw * 1.02, y: p.y - sw * 0.3, dx: p.x + sg * sw * 0.66, dy: p.y + sw * 0.38 };
    return { x: p.x + sg * sw * 0.78, y: p.y + sw * 0.8, dx: p.x + sg * sw * 0.66, dy: p.y + sw * 0.3 };
  }
  const dx = cx - p.x, dy = cy - p.y;
  const col = p.hero && !g.rowme;
  const hw = (col ? sw * 0.86 : p.hero ? sw * 1.45 : sw / 2) + 40, hh = col ? sw * 0.71 + 22 : sw / 2 + (p.hero ? 30 : 21 + (g.hx || 0));   // hx: 간단 허드를 켜면 명패가 한 줄 높아진다
  const tx = Math.abs(dx) > 1 ? hw / Math.abs(dx) : 1e9, ty = Math.abs(dy) > 1 ? hh / Math.abs(dy) : 1e9, t = Math.min(tx, ty, 0.8);
  let x = p.x + dx * t, y = p.y + dy * t;
  const cw = sw * 0.55, by = g.H * 0.42, potY = by + cw * 0.7 + 22;
  const hitBoard = Math.abs(x - cx) < cw * 2.6 + 44 && Math.abs(y - by) < cw * 0.7 + 15;
  const hitPot = Math.abs(x - cx) < 84 && Math.abs(y - potY) < 27;
  if (hitBoard || hitPot) {   // 낮은 화면: 보드 카드나 팟 표시와 겹치면 좌석 옆으로
    const sg = p.x < cx - 1 ? -1 : p.x > cx + 1 ? 1 : -1;
    x = p.x + sg * (hw + 2); y = p.y + sw * (col ? 0.3 : 0.22);
    return { x, y, dx: x + sg * 48, dy: y };
  }
  // 내 자리(카드가 위에 있는 배치)는 딜러 버튼을 카드 옆으로 더 빼서 카드 모서리를 가리지 않게 한다
  return ty <= tx ? { x, y, dx: x - (col ? sw * 0.95 + 8 : 50), dy: y + (col ? 14 : 0) } : { x, y, dx: x, dy: y - 27 };
}
function swRender() {
  const el = $('#t-sw'); if (!el) return;
  const tabs = S.me ? S.me.tables : [];
  el.hidden = tabs.length < 2;
  // 여러 테이블을 칠 때: 테이블마다 내 패와 차례를 한눈에 보여 준다
  el.innerHTML = tabs.map(tb => { const T = S.tables[tb.id], st = T && T.st; const turn = st && st.me >= 0 && st.act === st.me;
    const me = st && st.me >= 0 ? st.seats[st.me] : null, cs = me && me.cards && !me.fold ? me.cards.filter(Boolean).map(c => `<u class="${c[1]}">${c[0] === 'T' ? '10' : c[0]}${SUIT[c[1]]}</u>`).join('') : '';
    return `<a class="${tb.id === S.tid ? 'on' : ''} ${turn && tb.id !== S.tid ? 'turn' : ''}" href="#/table/${tb.id}">${esc(tb.kind === 'tour' ? tb.name : tb.name.replace(/ · .*/, ''))}${cs ? `<span>${cs}</span>` : ''}${turn ? ` ●<i class="tm" style="animation-duration:${st.total || 15}s;animation-delay:-${Math.max(0, (st.total || 15) - Math.max(0, (st.left || 0) - (performance.now() - T.at) / 1000)).toFixed(1)}s"></i>` : ''}</a>`; }).join('');
}
function autoHop() {
  // 여러 테이블을 칠 때: 지금 테이블에서 할 일이 없고 다른 테이블이 내 차례면 그 테이블로 옮긴다
  if (!S.set.auto || POP || cur().name !== 'table' || sheetOpen() || !S.me || S.me.tables.length < 2) return;
  const turn = id => { const T = S.tables[id], st = T && T.st; return !!(st && st.me >= 0 && st.act === st.me && st.legal && !st.pre); };
  const c = S.tables[S.tid];
  if (!c || !c.st || c.st.me < 0 || turn(S.tid)) return;
  const nx = S.me.tables.find(tb => tb.id !== S.tid && turn(tb.id));
  if (nx) go('table/' + nx.id, true);
}
function patch(box, items) {
  // 바뀐 요소만 고친다. 통째로 다시 그리면 칩·카드 애니메이션이 매번 다시 재생돼 화면이 튄다.
  const m = box._m || (box._m = new Map()), seen = new Set();
  for (const it of items) {
    seen.add(it.k);
    let e = m.get(it.k);
    if (!e) { e = document.createElement('div'); m.set(it.k, e); box.appendChild(e); }
    if (e._c !== it.c) { e.className = it.c; e._c = it.c; }
    if (e._s !== it.s) { e.style.cssText = it.s; e._s = it.s; }
    if (e._h !== it.h) { e.innerHTML = it.h; e._h = it.h; }
  }
  for (const [k, e] of m) if (!seen.has(k)) { e.remove(); m.delete(k); }
}
function tableRender() {
  const el = $('#table'), T = S.tables[S.tid];
  if (el.dataset.id !== S.tid) {
    el.dataset.id = S.tid || '';
    el.innerHTML = `<div class="ttop"><div class="l"><a data-a="tback">${ic('back')}</a></div><div class="nm" id="t-nm">테이블 여는 중…</div><div class="r"><a data-a="tile" class="pconly" title="테이블 창 정렬">▦</a><a data-a="addchips" id="t-add" hidden>${ic('plus')}</a><a data-a="tmenu">${ic('menu')}</a></div></div>
      <div class="tabsw" id="t-sw" hidden></div>
      <div class="tbl" id="t-tbl"><div class="rail"><i></i><i></i><i></i></div><div class="felt"><img class="logo" src="img/logo.svg" alt=""></div><div class="tinfo num" id="t-info" data-a="tlobby"></div><div id="t-dyn"></div><div id="t-fx"></div>
        <div class="tools"><a data-a="tlobby" class="tx">로비</a><a data-a="chat">${ic('smile')}</a></div><div class="tools r"><a data-a="bbtoggle" id="t-bb">BB</a></div><div id="t-rz" hidden></div></div>
      <div class="actbar"><div class="in2" id="t-act"></div></div>`;
    S.actKey = '';
    if (window.ResizeObserver) {                 // 화면 회전·창 크기 변경 때만 좌석 위치를 다시 계산
      if (S.ro) S.ro.disconnect();
      let last = '';
      S.ro = new ResizeObserver(() => { const t = $('#t-tbl'); if (!t) return; const k = t.clientWidth + 'x' + t.clientHeight; if (k !== last) { last = k; requestAnimationFrame(() => { if (cur().name === 'table') tableRender(); }); } });
      S.ro.observe($('#t-tbl'));
    }
  }
  swRender();
  if (!T || !T.st) return;
  const st = T.st, g = geo(); if (!g) return;
  g.hx = S.set.hud && st.hs ? Math.round(g.sw * 0.17) : 0;
  const tb = $('#t-tbl'); tb.classList.toggle('land', g.land); tb.classList.toggle('rowme', g.rowme); tb.style.setProperty('--sw', g.sw + 'px'); tb.style.setProperty('--cw', Math.round(g.sw * 0.55) + 'px');
  $('#t-nm').innerHTML = `${esc(st.tour ? st.tour.name : st.name)}<small>${st.tour ? esc(st.name) + ' · ' : ''}${st.hand ? '핸드 #' + fmt(st.hand) : '대기 중'}${st.me < 0 ? ' · 관전' : ''}</small>`;
  $('#t-add').hidden = !(st.kind === 'cash' && st.me >= 0);
  $('#t-bb').style.color = S.set.bb ? 'var(--or)' : '';
  // 대회·테이블 정보는 펠트 위에 글자로만 적는다(자세한 내용은 "로비" 버튼)
  const tnow = performance.now(), left = Math.max(0, (st.left || 0) - (tnow - T.at) / 1000);
  const wall = T.wall || Date.now() / 1000, gone = Date.now() / 1000 - wall;
  let info;
  if (st.tour) {
    const t = st.tour;
    info = `<b>Lv.${t.level} · ${short(st.sb)}/${short(st.bb)}${st.ante ? ' (' + short(st.ante) + ')' : ''} · ${t.brk != null ? '휴식 중' : `<i data-end="${Math.round(wall + t.left)}">${dur(t.left - gone)}</i>`}</b>
      <span>${t.rank ? '순위 ' + t.rank + ' / ' + t.alive : '남은 인원 ' + t.alive + ' / ' + t.total}${t.mult ? ' · 상금 ' + t.mult + '배' : ''} ›</span>`;
  } else info = `<b>${GN[st.game] || 'NLH'} ${st.n}인</b><span>${short(st.sb)}/${short(st.bb)}${st.myrit ? ' · 두 번 깔기 동의' : ''}</span>`;
  const ti = $('#t-info'); if (ti._h !== info) { ti.innerHTML = info; ti._h = info; }
  if (T.hk !== st.hand) { T.hk = st.hand; T.bn = 0; T.bnFrom = 0; T.bnAt = 0; T.dealtAt = 0; S.foldArm = 0; }
  // 새로 깔린 카드만 0.7초 동안 'new'. 그 사이에 다시 그려도 HTML이 같아서 애니메이션이 끊기지 않는다.
  const full = st.rabbit ? st.board.concat(st.rabbit) : st.board;       // 래빗 헌팅으로 공개된 카드는 보드 뒤에 이어 붙인다
  if (full.length > T.bn) { T.bnFrom = T.bn; T.bnAt = tnow; }
  T.bn = full.length;
  const boardNew = tnow - T.bnAt < 700;
  const mine = st.me >= 0 ? st.seats[st.me] : null;
  if (mine && mine.cards && !T.dealtAt) T.dealtAt = tnow;
  const holeNew = !!T.dealtAt && tnow - T.dealtAt < 700;
  const items = [], put = (k, c, s, h) => items.push({ k, c, s, h });
  const rbc = i => i >= st.board.length ? 'rbt ' : '';      // 래빗 헌팅 카드. 'rb'는 대회 등록 버튼 클래스라 쓰면 안 된다
  const cw = g.sw * 0.55, two = !!st.board2, by = two ? 35 : 42;      // 두 번 깔면 보드를 조금 올리고 아래에 한 줄 더
  // 세로 화면에서 보드 높이에 옆자리가 있는 배치(6인 제외)는 보드 5장이 옆자리와 닿지 않게 살짝 줄인다
  const bk = !g.land && st.n !== 6 && st.n !== 2 ? Math.min(1, (g.W - 2 * (g.sw + 6)) / (cw * 5.5 + 20)) : 1, bsc = bk < 1 ? `transform:translateY(-50%) scale(${bk.toFixed(3)});` : '';
  if (full.length) put('comm', 'comm', bsc + (two ? 'top:35%' : ''), [0, 1, 2, 3, 4].map(i => !full[i] ? card(null) : boardNew && i >= T.bnFrom ? card(full[i], rbc(i) + 'new', `animation-delay:${(i - T.bnFrom) * 90}ms`) : card(full[i], rbc(i))).join(''));
  else if (!st.street) {
    const t = st.tour;
    put('wait', 'wait', '', t && t.brk != null ? `휴식 중 <b class="num" data-end="${Math.round(wall + t.brk)}">${dur(t.brk - gone)}</b>` + (t.addon ? `<br><a class="adb" data-a="addon" data-id="${t.id}">애드온 받기 · 칩 +${fmt(t.addon.chips)} (${buyinHtml(t.addon.buyin)})</a>` : '')
      : (st.ready != null ? st.ready : st.seats.filter(Boolean).length) < 2 ? '상대를 기다리는 중…' : '곧 다음 핸드가 시작됩니다');
  }
  if (two) put('comm2', 'comm c2', `${bsc}top:calc(35% + ${Math.round(cw * 1.4 + 6)}px)`, st.board2.map((c, i) => card(c, i < st.board.length && c === st.board[i] ? 'dim' : 'new', `animation-delay:${i * 70}ms`)).join(''));
  const under = `top:calc(${by}% + ${Math.round(cw * (two ? 2.1 : 0.7) + (two ? 16 : 10))}px)`;
  if (st.canrabbit) put('rbb', 'rbb', st.pot > 0 ? `top:calc(${by}% + ${Math.round(cw * 0.7 + 10 + 38)}px)` : under, '<a data-a="rabbit">🐇 래빗 헌팅</a>');
  if (st.pot > 0) put('pot', 'pot', under, `<span><i class="chipi"></i>팟<b class="num">${chipsTxt(st.pot, st.bb)}</b></span>${st.rit && !two ? '<em>두 번 깔기</em>' : ''}`);
  if (st.street === 'show' && st.winners.length) {
    const line = w => { const names = w.seats.map(i => st.seats[i] ? st.seats[i].name : '').join(', ');
      const amt = st.winners.reduce((a, x) => a + (x.run === w.run && x.seats.some(s => w.seats.includes(s)) ? x.amt / x.seats.length : 0), 0);
      return `${w.run ? w.run + '차 ' : ''}${esc(names)} ${w.hand ? '· ' + esc(w.hand) : ''} <span class="num">+${fmt(amt)}</span>`; };
    const w2 = st.winners.find(x => x.run === 2);
    let txt;
    if (w2) txt = line(st.winners[0]) + '<br>' + line(w2);
    else {
      const ids = [...new Set(st.winners.flatMap(x => x.seats))].filter(i => st.seats[i]), h = st.winners[0].hand;
      txt = ids.length === 1 ? `${esc(st.seats[ids[0]].name)} ${h ? '· ' + esc(h) : ''} <span class="num">+${fmt(st.seats[ids[0]].won)}</span>`
        : ids.map(i => `${esc(st.seats[i].name)} <span class="num">+${fmt(st.seats[i].won)}</span>`).join(', ') + (h ? ' · ' + esc(h) : '');
    }
    put('banner', 'banner' + (w2 ? ' two' : ''), '', txt);
  }
  const timers = [];
  st.seats.forEach((s, i) => {
    const p = seatPos(st, i, g), pos = `left:${Math.round(p.x)}px;top:${Math.round(p.y)}px`;
    if (!s) { if (st.kind === 'cash') put('s' + i, 'seat empty', pos, '<div class="avw"><div class="av">빈 자리</div></div>'); return; }
    const isMe = i === st.me, acting = i === st.act;
    const cls = ['seat', isMe ? 'me' : '', s.in && s.fold ? 'fold' : '', (!s.in && st.street) || s.out ? 'idle' : '', acting ? 'act' : '', s.won > 0 && st.street === 'show' ? 'won' : '',
      p.x < g.sw * 0.9 ? 'el' : p.x > g.W - g.sw * 0.9 ? 'er' : ''].join(' ').replace(/\s+/g, ' ').trim();   // el/er: 화면 가장자리 좌석(족보 이름표를 안쪽으로 정렬)
    let say = '';
    if (s.won > 0 && st.street === 'show') say = `<span class="say s-allin" style="background:var(--gold);color:#221a05">+${short(s.won)}</span>`;
    else if (s.out || s.away) say = '<span class="say s-out">자리비움</span>';
    else if (s.last && s.in) say = `<span class="say s-${s.last}">${SAY[s.last]}</span>`;
    const stack = s.allin && s.stack === 0 && s.in ? '올인' : chipsTxt(s.stack, st.bb);
    const eq = s.eq != null ? `<span class="eq num">${s.eq}%</span>` : '';
    const tg = st.tags && st.tags[i] ? `<i class="tg" style="background:${TAGC[st.tags[i]] || '#9ca3af'}"></i>` : '';
    const c4 = s.cards && s.cards.length > 2 ? ' c4' : '';
    if (isMe) {
      const cs = s.cards ? s.cards.map((c, k) => card(c, holeNew ? 'new' : '', holeNew ? `animation-delay:${k * 120}ms` : '')).join('') : '';
      put('s' + i, cls, pos, `${say}${eq}<div class="hc${c4}">${cs}</div><div class="pl" data-a="hud" data-seat="${i}"><small><span>${esc(s.name)}</span><i id="t-sec" class="num"></i></small><b class="num">${stack}</b>${acting ? `<span class="bar ${st.bank ? 'bank' : ''}"></span>` : ''}</div>
        ${st.myhand && !s.fold ? `<span class="hn">${esc(st.myhand)}</span>` : ''}`);
    } else {
      const hidden = s.cards && s.cards[0] === '';
      const open = s.cards && !hidden ? `<div class="open${c4}">${s.cards.map(c => card(c)).join('')}</div>` : '';
      put('s' + i, cls, pos, `${say}${open}${eq}<div class="avw" data-a="hud" data-seat="${i}">${av(s.name, s.av)}${acting ? `<span class="ring ${st.bank ? 'bank' : ''}"></span>` : ''}${hidden ? `<div class="mini">${s.cards.map(() => card('')).join('')}</div>` : ''}${s.bot ? '<span class="ai">AI</span>' : ''}${tg}</div><div class="pl" data-a="hud" data-seat="${i}"><small>${esc(s.name)}</small><b class="num">${stack}</b>${S.set.hud && st.hs && st.hs[i] ? `<em class="hs num">${st.hs[i][0]} / ${st.hs[i][1]}</em>` : ''}</div>
        ${s.hname && st.street === 'show' ? `<span class="hn">${esc(s.hname)}</span>` : ''}`);
    }
    if (acting) timers.push('s' + i);
    if (s.bet > 0) { const b = betPos(p, g); put('b' + i, 'bet num', `left:${Math.round(b.x)}px;top:${Math.round(b.y)}px`, `<i class="chipi"></i>${chipsTxt(s.bet, st.bb)}`); }
  });
  if (st.street && st.button >= 0 && st.seats[st.button]) { const d = betPos(seatPos(st, st.button, g), g); put('dbtn', 'dbtn', `left:${Math.round(d.dx)}px;top:${Math.round(d.dy)}px`, 'D'); }
  const dyn = $('#t-dyn');
  patch(dyn, items);
  // 차례 타이머: 차례가 바뀔 때만 애니메이션을 새로 건다(다시 그려도 이어서 흐르게)
  const tk = [st.hand, st.street, st.act, st.bank ? 1 : 0, st.total].join('|');
  for (const k of timers) {
    const e = dyn._m.get(k), t = e && e.querySelector('.ring, .bar');
    if (t && t._k !== tk) {
      t._k = tk; t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
      t.style.animationDuration = st.total + 's'; t.style.animationDelay = -Math.max(0, st.total - left) + 's';
    }
  }
  const sec = $('#t-sec'); if (sec) sec.textContent = mine && st.act === st.me ? Math.ceil(left) + '초' : '';
  actRender(st, left);
}
function tableEvent(st, e) {
  const g = geo(); if (!g) return;
  if (e.t === 'chat' || e.t === 'emo') {
    const p = seatPos(st, e.seat, g), d = document.createElement('div');
    d.className = 'bubble' + (e.t === 'emo' ? ' e' : ''); d.textContent = e.t === 'emo' ? e.e : e.text; // 카드를 가리지 않는 자리에 띄운다: 내 자리는 카드 왼쪽, 상대는 아바타 왼쪽 위(카드는 오른쪽에 있다)
    const sw = g.sw; let x, y, tf;
    if (p.hero) { x = p.x - (g.rowme ? sw * 1.5 : sw * 0.9) - 6; y = p.y - (g.rowme ? 0 : sw * 0.35); tf = 'translate(-100%,-50%)'; if (x < 70) { x = p.x; y = p.y - (g.rowme ? sw / 2 + 22 : sw * 1.42 + 14); tf = 'translate(-50%,-100%)'; } }
    else { x = Math.max(24, p.x - sw * 0.28); y = p.y - sw / 2 + 6; tf = 'translate(-50%,-100%)'; }
    d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.transform = tf;
    $('#t-fx').appendChild(d); setTimeout(() => d.remove(), 2600);
  }
}
function hudHtml(d) {
  // 허드: 상대(또는 나)의 플레이 성향 통계
  const v = (x, u = '%') => x == null ? '–' : x + u;
  const it = (k, val, tip) => `<div><small>${k}</small><b class="num">${val}</b><i>${tip}</i></div>`;
  return `<div class="hudh">${av(d.name, d.av)}<div><b>${esc(d.name)}</b><small>${d.bot ? '<span class="tag n">AI</span>' : tierIc(d.tier) + esc(d.tier || '')} · 스택 <span class="num">${fmt(d.stack)}</span></small></div><span class="hn2 num">${fmt(d.hands)}<small>핸드</small></span></div>
    <div class="hudg">${it('VPIP', v(d.vpip), '참여율')}${it('PFR', v(d.pfr), '프리플랍 레이즈')}${it('3BET', v(d.tb), '3벳')}${it('AF', v(d.af, ''), '공격성')}
      ${it('WTSD', v(d.wtsd), '쇼다운 진출')}${it('W$SD', v(d.wsd), '쇼다운 승률')}${it('WIN', v(d.win), '핸드 승률')}${it('성향', d.hands < 20 || d.vpip == null ? '–' : (d.vpip >= 35 ? '루즈' : d.vpip <= 18 ? '타이트' : '보통') + (d.af != null && d.af >= 2 ? '·공격' : d.af != null && d.af < 1 ? '·수비' : ''), '플레이 스타일')}</div>
    ${d.hands < 20 ? '<p>아직 핸드 수가 적어 수치가 정확하지 않습니다.</p>' : ''}
    ${d.note ? `<div class="sec" style="margin-top:14px"><h3>내 메모</h3><span>나만 볼 수 있습니다</span></div>
      <div class="tgs">${TAGC.map((c, i) => `<a data-a="ntag" data-t="${i}" class="${i === d.note.tag ? 'on' : ''}"><i style="background:${c || 'transparent'}"></i>${TAGN[i]}</a>`).join('')}</div>
      <textarea class="in memo" id="memo" maxlength="200" placeholder="이 상대에 대한 메모 (200자)">${esc(d.note.memo)}</textarea>
      <a class="btn p" data-a="nsave">메모 저장</a>${d.bot ? '' : '<a class="alt2" data-a="reportask">부정 이용 신고</a>'}` : ''}`;
}
function tlobbyHtml(st) {
  // 테이블의 "로비" 버튼: 대회(또는 테이블)의 자세한 정보
  const me = st.me >= 0 ? st.seats[st.me] : null, kv = (k, v) => `<div class="kv"><span>${k}</span><b class="num">${v}</b></div>`;
  if (!st.tour) {
    const c = S.lobby && S.lobby.cash.find(x => (x.game || 'nlh') === (st.game || 'nlh') && x.n === st.n && x.bb === st.bb);
    return `<h3>${esc(st.name)}</h3><p>${{ nlh: '노리밋 홀덤', plo: '팟 리밋 오마하 · 손패 2장 + 보드 3장', aof: '올인 아니면 폴드 · 바이인 10BB 고정' }[st.game] || ''}</p>
      <div style="margin-top:10px">${kv('블라인드', fmt(st.sb) + ' / ' + fmt(st.bb))}${c ? kv('바이인', fmt(c.min) + (c.max > c.min ? ' – ' + fmt(c.max) : '')) : ''}${kv('레이크', '5% (최대 3BB, 플랍을 본 팟만)')}
      ${kv('핸드', st.hand ? '#' + fmt(st.hand) : '대기 중')}${me ? kv('내 스택', fmt(me.stack) + ' (' + Math.round(me.stack / st.bb * 10) / 10 + 'BB)') : ''}
      ${kv('두 번 깔기', st.myrit ? '동의함' : '동의 안 함')}${st.commit ? kv('셔플 해시', '<span style="font-size:11px;font-weight:500">' + st.commit + '…</span>') : ''}</div>
      <div class="sec" style="margin-top:14px"><h3>플레이어</h3><span>${st.seats.filter(Boolean).length} / ${st.n}</span></div>
      ${st.seats.map((s, i) => s ? `<div class="kv"><span>${esc(s.name)}${s.bot ? ' <span class="tag n">AI</span>' : ''}${i === st.me ? ' <span class="tag o">나</span>' : ''}</span><b class="num">${fmt(s.stack)}</b></div>` : '').join('')}
      <p>셔플 해시는 이번 핸드의 카드 순서를 미리 고정해 둔 값입니다. 핸드가 끝나면 기록 화면에서 시드를 확인해 대조할 수 있습니다.</p>`;
  }
  const t = st.tour, d = S.tour && S.tour.id === t.id ? S.tour : null, gone = Date.now() / 1000 - ((S.tables[st.id] || {}).wall || Date.now() / 1000);
  let h = `<h3>${esc(t.name)}</h3><p>${esc(st.name)} · 핸드 #${fmt(st.hand)}</p>
    <div class="stats num" style="margin-top:12px"><div><b>${t.rank || '-'}<small style="display:inline"> / ${t.alive}</small></b><small>내 순위</small></div><div><b>Lv.${t.level}</b><small>레벨</small></div>
      <div><b ${t.brk != null ? '' : `data-end="${Math.round(Date.now() / 1000 - gone + t.left)}"`}>${t.brk != null ? '휴식' : dur(t.left - gone)}</b><small>다음 레벨까지</small></div><div><b>${short(t.pool)}</b><small>총 상금</small></div></div>
    <div style="margin-top:6px">${kv('블라인드', fmt(st.sb) + ' / ' + fmt(st.bb) + (st.ante ? ' (앤티 ' + fmt(st.ante) + ')' : ''))}${kv('다음 블라인드', fmt(t.next[0]) + ' / ' + fmt(t.next[1]) + (t.next[2] ? ' (앤티 ' + fmt(t.next[2]) + ')' : ''))}
    ${kv('남은 인원', t.alive + ' / ' + t.total)}${kv('평균 스택', fmt(t.avg) + ' (' + Math.round(t.avg / st.bb * 10) / 10 + 'BB)')}${me ? kv('내 스택', fmt(me.stack) + ' (' + Math.round(me.stack / st.bb * 10) / 10 + 'BB)') : ''}
    ${kv('입상', t.paid + '명' + (t.late ? ' (예상 · 레이트 레지 중)' : ''))}${t.mult ? kv('픽앤고 배수', t.mult + '배') : ''}</div>`;
  if (d) {
    h += `<div class="sec" style="margin-top:14px"><h3>상금</h3><span>${d.final ? '확정' : '예상'}</span></div>` + d.prizes.slice(0, 6).map((p, i) => kv((i + 1) + '위', fmt(p))).join('') +
      `<div class="sec" style="margin-top:14px"><h3>칩 순위</h3><span>상위 8명</span></div>` + d.players.filter(p => p.alive).slice(0, 8).map((p, i) => `<div class="kv"><span>${i + 1}. ${esc(p.name)}${p.bot ? ' <span class="tag n">AI</span>' : ''}</span><b class="num">${fmt(p.stack)}</b></div>`).join('');
  } else h += '<div class="empty" style="padding:14px 0">상금과 순위를 불러오는 중…</div>';
  return h + `<div style="height:14px"></div>${t.addon ? `<a class="btn p" data-a="addon" data-id="${t.id}">애드온 받기 · 칩 +${fmt(t.addon.chips)}</a><div style="height:8px"></div>` : ''}<a class="btn s" data-a="tourpage" data-id="${t.id}">대회 페이지 전체 보기</a>`;
}
// 금액 버튼(프리셋) 설정. 링 게임과 토너먼트를 따로 둔다. u: 프리플랍 단위(x = 현재 베팅의 배수, bb = BB)
const PS_DEF = { cash: { u: 'x', pre: [2.5, 3, 4], post: [33, 50, 67] }, tour: { u: 'x', pre: [2.2, 2.5, 3], post: [33, 50, 67] } };
const psOf = k => Object.assign({}, PS_DEF[k], (S.set.ps || {})[k]);
function presetSheet(k) {
  k = S.psK = k || S.psK || 'cash'; const p = S.psEdit && S.psEdit.k === k ? S.psEdit : (S.psEdit = Object.assign({ k }, psOf(k)));
  const inp = (g, i) => `<input class="in psi num" inputmode="decimal" data-g="${g}" data-i="${i}" value="${p[g][i]}">`;
  openSheet(`<h3>금액 버튼 설정</h3><p>베팅할 때 뜨는 금액 버튼을 내 스타일에 맞게 바꿉니다. 링 게임과 토너먼트를 따로 저장합니다.</p>
    <div class="chips" style="margin-top:12px"><a class="chip ${k === 'cash' ? 'on' : ''}" data-a="pstab" data-k="cash">링 게임</a><a class="chip ${k === 'tour' ? 'on' : ''}" data-a="pstab" data-k="tour">토너먼트 · 싯앤고</a></div>
    <div class="sec" style="margin-top:14px"><h3>프리플랍</h3><span><a class="chip sm ${p.u === 'x' ? 'on' : ''}" data-a="psunit" data-u="x">배수(x)</a> <a class="chip sm ${p.u === 'bb' ? 'on' : ''}" data-a="psunit" data-u="bb">BB</a></span></div>
    <div class="psr">${inp('pre', 0)}${inp('pre', 1)}${inp('pre', 2)}</div>
    <p>${p.u === 'x' ? '배수: 지금 걸린 가장 큰 베팅의 몇 배로 올릴지 (2.5 → 2.5배)' : 'BB: 아무도 올리지 않았을 때 몇 BB 로 열지 (2.5 → 2.5BB). 누가 올린 뒤에는 그 베팅의 배수로 계산합니다.'}</p>
    <div class="sec" style="margin-top:14px"><h3>플랍 이후</h3><span>팟의 %</span></div>
    <div class="psr">${inp('post', 0)}${inp('post', 1)}${inp('post', 2)}</div>
    <p>팟 버튼과 올인 버튼은 항상 함께 나옵니다.</p><div style="height:14px"></div>
    <a class="btn p" data-a="pssave">저장</a><div style="height:8px"></div><a class="btn s" data-a="psreset">기본값으로</a>`);
}
function psRead() {
  const p = S.psEdit; if (!p) return;
  document.querySelectorAll('.psi').forEach(e => { const v = parseFloat(e.value); if (v > 0) p[e.dataset.g][+e.dataset.i] = Math.min(e.dataset.g === 'post' ? 500 : 100, Math.round(v * 100) / 100); });
}
function presets(st) {
  const L = st.legal, s = st.seats[st.me], maxBet = Math.max(...st.seats.map(x => x ? x.bet : 0));
  const clamp = v => Math.max(L.min, Math.min(L.max, Math.round(v)));
  const potTo = f => clamp(s.bet + L.call + f * (st.pot + L.call));
  const p = psOf(st.kind === 'cash' ? 'cash' : 'tour'), opened = maxBet > st.bb;
  const arr = st.street === 'pre' ? p.pre.map(v => p.u === 'bb' && !opened ? [v + 'BB', clamp(st.bb * v)] : [v + 'x', clamp(maxBet * v)])
    : p.post.map(v => [v + '%', potTo(v / 100)]);
  arr.push(['팟', potTo(1)]);
  if (!L.cap) arr.push(['올인', L.max]);
  return arr;
}
function actRender(st, left) {
  // 액션바는 어떤 상태든 높이가 같다 → 테이블 크기가 흔들리지 않는다. 안내 문구 없이 버튼만 둔다.
  const el = $('#t-act'); if (!el) return;
  const me = st.me, s = me >= 0 ? st.seats[me] : null, L = st.legal;
  const myTurn = !!(s && st.act === me && L && !st.pre);
  rzRender(st, myTurn);
  const key = JSON.stringify([st.id, st.hand, st.street, me, myTurn, L, S.raise, s && [s.out, s.away, s.in, s.fold, s.allin, s.stack === 0], st.pre, S.foldArm === st.hand, st.pot, S.set.bb, S.set.ps]);
  if (key === S.actKey) return;
  if (myTurn && document.activeElement && document.activeElement.id === 't-rin' && isPC()) return;      // 금액을 직접 입력하는 중에는 다시 그리지 않는다
  S.actKey = key;
  const A = (cls, a, label, sub, extra = '') => `<a class="${cls}" data-a="${a}" ${extra}>${label}${sub ? `<small class="num">${sub}</small>` : ''}</a>`;
  const gap = '<div class="pre"></div>';
  const foldBtn = () => A('f', 'fold', S.foldArm === st.hand ? '한 번 더' : '폴드', S.foldArm === st.hand ? '체크 가능' : '');
  let h = '';
  if (!s) h = '';
  else if (s.out || (st.kind === 'tour' && s.away)) h = gap + `<div class="acts">${st.kind === 'cash' && s.stack === 0 ? A('r', 'addchips', '칩 채우기') : A('r', 'back', '게임에 복귀')}</div>`;
  else if (myTurn && L.aof) {
    // 올인 아니면 폴드
    h = gap + `<div class="acts">${foldBtn()}${L.check ? A('c', 'check', '체크') : ''}${A('r', 'allin', '올인', chipsTxt(L.raise ? L.max : L.call, st.bb))}</div>`;
  } else if (myTurn) {
    const anyBet = st.seats.some(x => x && x.bet > 0), rl = anyBet ? '레이즈' : '벳', top = L.cap ? '팟' : '올인';
    const ps = L.raise ? presets(st) : [];
    const open = !!(S.raise && S.raise.open), sel = S.raise ? S.raise.amt : 0;
    // 금액 버튼: 위에는 크기(1/2 팟 등), 아래에는 실제로 나가는 금액
    const chips = cls => `<div class="pre ${cls}">${ps.map(p => `<a class="${p[1] === sel ? 'on' : ''}" data-a="${open ? 'rset' : 'rpick'}" data-v="${p[1]}"><b>${p[0]}</b><small class="num">${chipsTxt(p[1], st.bb)}</small></a>`).join('')}</div>`;
    if (open) {
      // 금액 조절: 금액 버튼 한 줄 + (테이블 오른쪽) 세로 슬라이더. 금액 칸을 누르면 숫자판이 뜬다.
      const a = S.raise.amt, kp = !!S.raise.kp, pc = isPC();
      h = chips('') + `<div class="acts">${A('x', 'rcancel', '취소')}<label class="rin ${kp ? 'kp' : ''}" ${pc ? '' : 'data-a="rkp"'}><input id="t-rin" class="num" ${pc ? `inputmode="${bbOn(st) ? 'decimal' : 'numeric'}"` : 'readonly inputmode="none"'} autocomplete="off" maxlength="12" value="${kp && S.raise.buf != null ? S.raise.buf : rinVal(st, a)}"><small class="num" id="t-rgo">${rsub(st, Math.max(L.min, a))}</small></label>
        <a class="r" data-a="rgo"><span id="t-rlab">${a >= L.max ? top : rl}</span><small class="num" id="t-ramt">${chipsTxt(Math.max(L.min, a), st.bb)}</small></a></div>`;
    } else {
      h = (ps.length ? chips('') : gap) +
        `<div class="acts">${foldBtn()}` +
        (L.check ? A('c', 'check', '체크') : A('c', 'call', L.call >= s.stack ? '올인 콜' : '콜', chipsTxt(L.call, st.bb))) +
        (L.raise ? (sel ? A('r', 'rgo', sel >= L.max ? top : rl, chipsTxt(sel, st.bb)) : A('r', 'ropen', rl, '금액 조절')) : '') + '</div>';
    }
  } else if (s.in && !s.fold && !s.allin && st.street && st.street !== 'show' && !st.runout && st.game !== 'aof') {
    // 예약 액션: 서버에 맡겨 두면 내 차례가 왔을 때 바로 실행된다. 칩을 거는 행동(콜·벳·레이즈)은 예약할 수 없다.
    const maxBet = Math.max(...st.seats.map(x => x ? x.bet : 0)), call = Math.min(s.stack, maxBet - s.bet);
    const T = (type, label) => A('t' + (st.pre === type ? ' on' : ''), 'pre', label, '', `data-type="${type}"`);
    h = gap + `<div class="acts">${T('cf', call > 0 ? '폴드' : '체크/폴드')}${call > 0 ? '' : T('check', '체크')}</div>`;
  }
  el.className = 'in2';
  el.innerHTML = h;
}
// 레이즈 금액 조절용 오버레이(테이블 위): 오른쪽 세로 슬라이더와 숫자판
const VS = 13;       // 슬라이더 손잡이 반지름
const vsP = (L, v) => L.max > L.min ? Math.sqrt(Math.max(0, Math.min(1, (v - L.min) / (L.max - L.min)))) : 1;   // 작은 금액 쪽을 넓게 쓴다
function rzRender(st, myTurn) {
  const rz = $('#t-rz'); if (!rz) return;
  const L = st.legal, on = !!(myTurn && S.raise && S.raise.open && L && L.raise && !L.aof);
  const k = on ? [L.min, L.max, !!S.raise.kp, bbOn(st)].join('|') : '';
  if (rz._k !== k) {
    rz._k = k; rz.hidden = !on;
    const keys = ['1', '2', '3', '4', '5', 'del', '6', '7', '8', '9', '0', bbOn(st) ? '.' : '00'];
    rz.innerHTML = !on ? '' : `<div class="vsl"><a data-a="rstep" data-d="1">+</a><div class="trk" id="t-range"><u></u><i></i><b></b></div><a data-a="rstep" data-d="-1">−</a></div>` +
      (S.raise.kp ? `<div class="kpad num">${keys.map(x => `<a data-a="kp" data-k="${x}">${x === 'del' ? '⌫' : x}</a>`).join('')}</div>` : '');
  }
  if (on) { const t = $('#t-range'); if (t) t.style.setProperty('--p', vsP(L, Math.max(L.min, S.raise.amt))); }
}
let vsDrag = false;
function vsSet(e) {
  const t = $('#t-range'), T = S.tables[S.tid]; if (!t || !T || !T.st.legal || !S.raise) return;
  const r = t.getBoundingClientRect(), L = T.st.legal, step = Math.max(1, T.st.sb);
  const p = Math.max(0, Math.min(1, (r.bottom - VS - e.clientY) / Math.max(1, r.height - VS * 2)));
  S.raise.buf = null;
  setRaise(p >= 0.985 ? L.max : L.min + Math.round((L.max - L.min) * p * p / step) * step);
}
document.addEventListener('pointerdown', e => { const t = e.target.closest && e.target.closest('#t-range'); if (!t) return; e.preventDefault(); vsDrag = true; try { t.setPointerCapture(e.pointerId); } catch (x) {} vsSet(e); });
document.addEventListener('pointermove', e => { if (vsDrag) vsSet(e); });
['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, () => { vsDrag = false; }));
// BB 표시를 켜면 금액 입력칸도 BB 단위로 보여 주고 BB 단위로 받는다 (예: 2.5 → 2.5BB)
const bbOn = st => !!(S.set.bb && st.bb);
const rinVal = (st, v) => bbOn(st) ? String(Math.round(v / st.bb * 100) / 100) : String(v);
const rinParse = (st, t) => bbOn(st) ? Math.round((parseFloat(t.replace(/[^\d.]/g, '')) || 0) * st.bb) : +t.replace(/\D/g, '');
function rsub(st, a) { const s = st.seats[st.me], L = st.legal, u = bbOn(st) ? 'BB · ' : ''; if (a >= L.max) return u + (L.cap ? '팟' : '올인'); const base = st.pot + L.call; return base > 0 ? u + '팟 ' + Math.round((a - s.bet - L.call) / base * 100) + '%' : (Math.round(a / st.bb * 10) / 10) + 'BB'; }
function setRaise(v, typing) {
  // typing: 숫자를 직접 치는 중 — 입력칸은 건드리지 않고(최소 금액 보정은 입력이 끝난 뒤) 나머지만 맞춘다
  const T = S.tables[S.tid]; if (!T || !T.st.legal || !S.raise) return;
  const L = T.st.legal; v = Math.max(typing ? 0 : L.min, Math.min(L.max, Math.round(v) || 0)); S.raise.amt = v;
  const sv = Math.max(L.min, v);
  const r = $('#t-range'); if (r) r.style.setProperty('--p', vsP(L, sv));
  const set = (id, t) => { const e = $(id); if (e) e.textContent = t; };
  const inp = $('#t-rin'); if (inp && !typing) inp.value = rinVal(T.st, v);
  set('#t-ramt', chipsTxt(sv, T.st.bb)); set('#t-rgo', rsub(T.st, sv)); set('#t-rlab', sv >= L.max ? (L.cap ? '팟' : '올인') : (T.st.seats.some(x => x && x.bet > 0) ? '레이즈' : '벳'));
  S.actKey = '';
}
document.addEventListener('change', e => { if (e.target.id === 't-rin' && S.tables[S.tid]) setRaise(rinParse(S.tables[S.tid].st, e.target.value)); });
document.addEventListener('input', e => {
  if (e.target.id === 't-rin' && S.tables[S.tid]) setRaise(rinParse(S.tables[S.tid].st, e.target.value), true);
  if (e.target.id === 'buyr' && S.buy) { const v = +e.target.value, r = e.target; S.buy.amt = v; r.style.setProperty('--p', (r.max > r.min ? (v - r.min) / (r.max - r.min) * 100 : 100) + '%'); $('#buyamt').innerHTML = `${fmt(v)}<small>${Math.round(v / S.buy.bb)} BB</small>`; }
});
function act(a, amt) { const T = S.tables[S.tid]; if (!T) return; S.raise = null; S.actKey = ''; send({ t: 'act', table: S.tid, a, amt, hand: T.st.hand }); }

/* ---------- 버튼 동작 ---------- */
const ACT = {
  auth: doAuth,
  authmode() { S.authMode = S.authMode === 'reg' ? 'login' : 'reg'; render(); },
  logout() { logout(); },
  docback() { if (history.length > 1) history.back(); else go('lobby'); },
  async adultok() {
    const f = $('#needf'); if (!f) return;
    const a = agreeRead(f); if (a.msg) { $('#needmsg').textContent = a.msg; return; }
    const d = await api('/api/adult', a);
    if (d.reauth) { S.iv = null; ivPaint(); }
    if (!d.ok) { $('#needmsg').textContent = d.msg || '실패했습니다.'; return; }
    S.iv = null; if (S.me) S.me.need = false; closeSheet(); if (!ws || ws.readyState > 1) connect(); onRoute();
  },
  // 본인인증 창(포트원). 서버가 발급한 번호로만 인증하고, 결과는 서버가 업체에 직접 조회한다.
  async ivgo() {
    const v = VF(); if (!v || S.iv) return;
    const say = t => { const m = $('#needmsg') || $('#authmsg'); if (m) m.textContent = t; };
    if (!v.ready) return say('본인인증을 준비하고 있습니다. 잠시 후 다시 시도해 주세요.');
    const d = await api('/api/verify/start', {}); if (!d.ok) return say(d.msg || '실패했습니다.');
    try { if (!window.PortOne) await loadScript('https://cdn.portone.io/v2/browser-sdk.js'); } catch (e) { return say('본인인증 창을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'); }
    const f = $('#authf');
    sessionStorage.setItem('jp_iv', JSON.stringify({ id: d.id, key: d.key, login_id: f && f.login_id ? f.login_id.value : '', nickname: f && f.nickname ? f.nickname.value : '', reg: !S.token }));
    let r;
    try { r = await window.PortOne.requestIdentityVerification({ storeId: v.store_id, identityVerificationId: d.id, channelKey: v.channel_key, redirectUrl: location.origin + location.pathname + '?ivr=1' }); }
    catch (e) { r = { code: 'error', message: '' }; }
    sessionStorage.removeItem('jp_iv');
    if (!r || r.code !== undefined) return say((r && r.message) || '본인인증을 끝내지 못했습니다.');
    S.iv = d.id; S.ivKey = d.key; say(''); ivPaint();
  },
  withdrawask() {
    S.needOpen = false;
    openSheet(`<h3>회원 탈퇴</h3><p>탈퇴하면 계정 정보는 바로 삭제되고, 보유한 잭칩·이용권과 기록은 복구할 수 없습니다.</p>
      <input class="in" id="wdpw" type="password" placeholder="비밀번호" autocomplete="current-password" style="margin-top:14px"><div class="msg" id="wdmsg" style="color:#ff8080;font-size:13px;min-height:18px;margin-top:8px"></div>
      <div class="qrow"><a class="btn d" data-a="sclose">취소</a><a class="btn p" data-a="withdraw">탈퇴하기</a></div>`);
  },
  async withdraw() {
    const d = await api('/api/withdraw', { password: $('#wdpw') ? $('#wdpw').value : '' });
    if (!d.ok) { if ($('#wdmsg')) $('#wdmsg').textContent = d.msg || '실패했습니다.'; return; }
    logout(true);
  },
  reconnect() { S.replaced = false; closeSheet(); connect(); },
  shop: shopSheet,
  async bonus() { const d = await api('/api/bonus', {}); if (!d.ok) toast(d.msg || '실패했습니다.'); missionSheet(); },
  missions() { missionSheet(); },
  async mclaim(d) { const r = await api('/api/mission', { key: d.key }); if (!r.ok) toast(r.msg || '실패했습니다.'); missionSheet(); },
  filter(d) { S.tourFilter = d.f; localStorage.setItem('jp_tf', d.f); if (cur().name !== 'tours') go('tours'); else render(); },
  tkgo() { ACT.filter({ f: 'tk' }); },
  fav(d) {
    const i = S.favs.indexOf(d.tpl); if (i >= 0) S.favs.splice(i, 1); else S.favs.push(d.tpl);
    localStorage.setItem('jp_fav', JSON.stringify(S.favs)); render();
  },
  ttab(d) { S.tourTab = d.tab; render(); },
  regask(d) {
    const t = S.lobby && S.lobby.tours.find(x => x.id === d.id); if (!t) return;
    const late = t.state === 'running';
    openSheet(`<h3>${esc(t.name)}</h3><p>${late ? '진행 중인 대회에 참가합니다.' : '이 대회에 등록합니다.'}</p>
      <div class="kv"><span>바이인</span><b class="num">${buyinHtml(t.buyin)}</b></div>
      <div class="kv"><span>시작</span><b class="num">${late ? `진행 중 · Lv.${t.level}` : t.type === 'sng' ? `${t.max}명이 모이면 시작` : `${dayLabel(t.start)} ${hm(t.start)}`}</b></div>
      <div class="qrow" style="margin-top:18px"><a class="btn d" data-a="sclose">취소</a><a class="btn p" data-a="reg" data-id="${t.id}" data-st="${t.state}">${late ? '참가' : '등록'}</a></div>`);
  },
  sclose() { closeSheet(); },
  reg(d) {
    // 확인 창이 떠 있는 사이 대회 상태가 바뀌었으면(시작됨 등) 바뀐 내용으로 다시 확인받는다
    if (d.st) { const t = S.lobby && S.lobby.tours.find(x => x.id === d.id); if (!t || t.state !== d.st) { if (t && (t.state === 'reg' || t.late)) ACT.regask(d); else closeSheet(); return; } }
    closeSheet(); if (!send({ t: 'tour_reg', id: d.id })) return;
    // PC: 등록하면 그 대회 전용 창을 띄운다(대회가 시작되면 그 창이 테이블로 바뀐다)
    if (isPC() && !POP && S.set.pop && !winOpen(d.id) && !openWin('tour/' + d.id, d.id)) toast('팝업이 차단되어 이 창에서 진행합니다. 주소창의 팝업 허용을 눌러 주세요.');
  },
  addon(d) { send({ t: 'tour_addon', id: d.id }); if (S.tlobby) closeSheet(); },
  tile() { closeSheet(); tile(); },
  popout() { const id = S.tid; closeSheet(); if (openWin('table/' + id, id)) go('lobby'); else toast('팝업이 차단되었습니다. 주소창의 팝업 허용을 눌러 주세요.'); },
  tlobby() {
    const T = S.tables[S.tid], st = T && T.st; if (!st) return;
    S.tlobby = true; if (st.tour) send({ t: 'tour_info', id: st.tour.id });
    openSheet(tlobbyHtml(st));
  },
  presets() { S.psEdit = null; presetSheet(); },
  pstab(d) { psRead(); S.psEdit = null; presetSheet(d.k); },
  psunit(d) { psRead(); S.psEdit.u = d.u; presetSheet(); },
  pssave() {
    psRead(); const p = S.psEdit; S.set.ps = Object.assign({}, S.set.ps, { [p.k]: { u: p.u, pre: p.pre, post: p.post } }); saveSet();
    S.psEdit = null; closeSheet(); S.actKey = ''; if (cur().name === 'table') tableRender();
  },
  psreset() { const k = S.psK; if (S.set.ps) delete S.set.ps[k]; saveSet(); S.psEdit = null; presetSheet(k); S.actKey = ''; },
  ntag(d, el) { if (!S.note) return; S.note.tag = +d.t; document.querySelectorAll('.tgs a').forEach(e => e.classList.toggle('on', e === el)); },
  nsave() { if (!S.note) return; send({ t: 'note', table: S.tid, seat: S.note.seat, tag: S.note.tag, memo: $('#memo') ? $('#memo').value : '' }); closeSheet(); },
  allin() { act('allin'); },
  rp(d) {
    // 핸드 다시 보기: 한 단계씩 넘기거나 자동 재생
    const n = S.hand ? rpSteps(S.hand).length : 0, stop = () => { clearInterval(S.rpTimer); S.rpTimer = 0; };
    if (d.d === 'play') {
      if (S.rpTimer) stop();
      else { if (S.rp >= n - 1) S.rp = 0; S.rpTimer = setInterval(() => { const on = ['hand', 's'].includes(cur().name); if (!on || S.rp >= n - 1) stop(); else S.rp++; if (on) render(); }, 1100); }
    } else { stop(); S.rp = d.d === 'first' ? 0 : d.d === 'last' ? n - 1 : Math.max(0, Math.min(n - 1, S.rp + (+d.d))); }
    render();
  },
  unreg(d) { send({ t: 'tour_unreg', id: d.id }); },
  tourpage(d) { closeSheet(); if (d.id) go('tour/' + d.id); },
  tolobby() { closeSheet(); if (POP) window.close(); else go('lobby'); },
  cashn(d) { S.cashK = d.k; render(); },
  buyin(d) { buyinSheet(d.id); },
  sit() { const b = S.buy; send({ t: 'cash_join', stake: b.id, n: b.n, game: b.game, buyin: b.amt, rid: RID }); },
  rebuy() { const b = S.buy; if (send({ t: 'rebuy', table: b.table, amt: b.amt })) closeSheet(); },
  quick() {
    const chip = S.me.wallet.chip, rows = S.lobby.cash.filter(c => c.n === 8 && (c.game || 'nlh') === 'nlh');
    const ok = rows.filter(c => c.min * 4 <= chip).pop() || rows.find(c => c.min <= chip) || rows[0];
    S.cashK = 'nlh-8'; buyinSheet(ok.id);
  },
  tback() { if (POP) window.close(); else go('lobby'); },
  tmenu() {
    const T = S.tables[S.tid], st = T && T.st; if (!st) return;
    const s = st.me >= 0 ? st.seats[st.me] : null;
    const sw = (k, label) => `<a data-a="set" data-k="${k}"><span>${label}</span><span class="sw ${S.set[k] ? 'on' : ''}"></span></a>`;
    openSheet(`<h3>${esc(st.tour ? st.tour.name : st.name)}</h3><div class="menu" style="margin-top:8px">
      ${s ? (st.sitnext ? '<a data-a="back"><span>자리비움 예약됨</span><small>취소</small></a>'
        : `<a data-a="${s.out || s.away ? 'back' : 'sitout'}"><span>${s.out || s.away ? '게임에 복귀' : '자리비움'}</span><small>${s.out || s.away ? '' : '다음 핸드부터'}</small></a>`) : ''}
      ${s && st.kind === 'cash' ? '<a data-a="addchips"><span>칩 추가</span><small>›</small></a>' : ''}
      ${st.tour ? `<a data-a="tourpage" data-id="${st.tour.id}"><span>대회 정보 · 순위</span><small>›</small></a>` : ''}
      <a data-a="gameset"><span>게임 설정</span><small>카드 색 · BB · 소리 · 두 번 깔기 · 금액 버튼 ›</small></a>
      ${isPC() && !POP ? '<a data-a="popout"><span>이 테이블을 새 창으로</span><small>›</small></a>' : ''}${isPC() ? '<a data-a="tile"><span>테이블 창 타일 정렬</span><small>›</small></a>' : ''}
      ${POP ? '' : '<a href="#/history"><span>핸드 기록</span><small>›</small></a>'}
      ${s && st.kind === 'cash' ? `<a class="warn" data-a="leave" data-id="${st.id}"><span>테이블 나가기</span><small>칩은 지갑으로</small></a>` : ''}</div>`);
  },
  addchips() { const T = S.tables[S.tid]; if (!T) return; const st = T.st, c = S.lobby.cash.find(x => (x.game || 'nlh') === (st.game || 'nlh') && x.n === st.n && x.bb === st.bb); if (c) rebuySheet(S.tid, c.min, c.max, false); },
  leave(d) { closeSheet(); send({ t: 'leave', table: d.id || S.tid }); },
  sitout() { closeSheet(); send({ t: 'sitout', table: S.tid, on: true }); },
  back() { closeSheet(); send({ t: 'sitout', table: S.tid, on: false }); },
  bbtoggle() { S.set.bb = !S.set.bb; saveSet(); S.actKey = ''; tableRender(); },
  set(d, el) {
    S.set[d.k] = !S.set[d.k]; saveSet(); const s = $('.sw', el); if (s) s.classList.toggle('on', S.set[d.k]);
    if (d.k === 'rit' || d.k === 'hud') send({ t: 'opt', rit: !!S.set.rit, hud: !!S.set.hud });
    if (cur().name === 'table') { S.actKey = ''; tableRender(); }
  },
  chat() {
    const E = ['👍', '😂', '😎', '😱', '😡', '🙏', '🔥', '💰', '🤔', '😭', 'GG', 'NH'], Q = ['나이스 핸드!', '굿 게임', '빨리요~', '블러프죠?', '운이 좋네요', '감사합니다'];
    openSheet(`<h3>이모지 · 한마디</h3><div class="emo">${E.map(e => `<a data-a="emo" data-e="${e}">${e}</a>`).join('')}</div><div class="quick">${Q.map(q => `<a data-a="say" data-q="${q}">${q}</a>`).join('')}</div>`);
  },
  emo(d) { closeSheet(); send({ t: 'emo', table: S.tid, e: d.e }); },
  say(d) { closeSheet(); send({ t: 'chat', table: S.tid, text: d.q }); },
  fold() {
    const T = S.tables[S.tid], st = T && T.st; if (!st || !st.legal) return;
    if (st.legal.check && S.foldArm !== st.hand) { S.foldArm = st.hand; S.actKey = ''; actRender(st, 0); return; }
    act('fold');
  },
  check() { act('check'); },
  call() { act('call'); },
  ropen() { const T = S.tables[S.tid]; if (!T || !T.st.legal) return; S.raise = { open: true, amt: T.st.legal.min }; S.actKey = ''; actRender(T.st, 0); },
  rpick(d) { const T = S.tables[S.tid]; if (!T) return; const v = +d.v; S.raise = S.raise && S.raise.amt === v ? null : { open: false, amt: v }; S.actKey = ''; actRender(T.st, 0); },
  rset(d) { if (S.raise) S.raise.buf = null; setRaise(+d.v); const T = S.tables[S.tid]; if (T) actRender(T.st, 0); },
  rkp() {
    // 금액 칸을 누르면 숫자판을 열고 닫는다(휴대폰 자판이 화면을 밀어 올리지 않게 직접 그린 숫자판)
    const T = S.tables[S.tid]; if (!T || !S.raise) return;
    S.raise.kp = !S.raise.kp; S.raise.buf = null; if (!S.raise.kp) setRaise(S.raise.amt);
    S.actKey = ''; actRender(T.st, 0);
  },
  kp(d) {
    const T = S.tables[S.tid]; if (!T || !S.raise) return;
    let b = S.raise.buf == null ? '' : S.raise.buf;          // 처음 누르는 숫자는 기존 금액을 지우고 새로 적는다
    if (d.k === 'del') b = b.slice(0, -1);
    else if (d.k === '.') { if (!b.includes('.')) b += b ? '.' : '0.'; }
    else if (b.length + d.k.length <= 9 && !(d.k === '00' && !b)) b = (b === '0' ? '' : b) + d.k;
    S.raise.buf = b; const inp = $('#t-rin'); if (inp) inp.value = b;
    setRaise(rinParse(T.st, b), true);
  },
  gamego(d) { S.cashK = d.k; go('cash'); },
  felt(d) { S.set.felt = d.c; saveSet(); openSheet(gameSetHtml()); },
  async share(d, el) {
    const r = await api('/api/share/' + cur().arg); if (!r.ok) { toast(r.msg || '공유 링크를 만들지 못했습니다.'); return; }
    const url = location.origin + location.pathname + '#/s/' + r.code;
    if (navigator.share) { try { await navigator.share({ title: 'JACKPUB ONLINE 핸드', url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); if (el) { el.textContent = '복사됨'; setTimeout(() => { if (el.isConnected) el.textContent = '공유'; }, 1600); } }
    catch (e) { openSheet(`<h3>핸드 공유 링크</h3><p>아래 주소를 복사해 보내면 로그인 없이 이 핸드를 볼 수 있습니다.</p><input class="in" readonly value="${esc(url)}" onfocus="this.select()">`); }
  },
  rstep(d) { const T = S.tables[S.tid]; if (T && S.raise) S.raise.buf = null; if (T && S.raise) setRaise(S.raise.amt + (+d.d) * (bbOn(T.st) ? T.st.bb / 2 : T.st.bb)); },
  rcancel() { const T = S.tables[S.tid]; S.raise = null; S.actKey = ''; if (T) actRender(T.st, 0); },
  rgo() { const T = S.tables[S.tid], L = T && T.st.legal; if (S.raise && L) act('raise', Math.max(L.min, Math.min(L.max, S.raise.amt))); },
  rabbit() { send({ t: 'rabbit', table: S.tid }); },
  hud(d) { send({ t: 'hud', table: S.tid, seat: +d.seat, rid: RID }); },
  pre(d) {
    const T = S.tables[S.tid], st = T && T.st; if (!st) return;
    const same = st.pre === d.type; st.pre = same ? null : d.type;
    send({ t: 'pre', table: st.id, hand: st.hand, type: same ? '' : d.type }); S.actKey = ''; actRender(st, 0);
  },
  gameset() { openSheet(gameSetHtml()); },
  protect() { protectSheet(); },
  plimit(d) { protSet({ limit_min: +d.v }); },
  ploss(d) { protSet({ loss_limit: +d.v }); },
  pblockask(d) {
    openSheet(`<h3>${d.v}일 동안 이용 제한</h3><p>지금부터 ${d.v}일 동안 게임에 참가할 수 없습니다. 앉아 있던 테이블에서는 일어나고, 진행 중인 대회는 자리 비움으로 바뀝니다. <b>기간이 끝나기 전에는 풀 수 없습니다.</b></p>
      <div class="qrow" style="margin-top:18px"><a class="btn d" data-a="protect">취소</a><a class="btn p" data-a="pblock" data-v="${d.v}">이용 제한 걸기</a></div>`);
  },
  pblock(d) { protSet({ block_days: +d.v }); },
  reportask() {
    const R = [['collusion', '짬짜미 · 칩 밀어주기'], ['trade', '게임머니·계정 거래, 환전 권유'], ['abuse', '욕설 · 비매너'], ['etc', '그 밖의 부정 이용']];
    openSheet(`<h3>부정 이용 신고</h3><p>신고한 내용은 운영자만 볼 수 있습니다. 해당 핸드 기록과 함께 확인합니다.</p>
      <textarea class="in memo" id="rpmemo" maxlength="200" placeholder="어떤 일이 있었는지 적어 주세요 (선택, 200자)"></textarea>
      <div class="menu" style="margin-top:8px">${R.map(r => `<a data-a="report" data-r="${r[0]}"><span>${r[1]}</span><small>신고 ›</small></a>`).join('')}</div>`);
  },
  report(d) { if (!S.note) return; send({ t: 'report', table: S.tid, seat: S.note.seat, reason: d.r, memo: $('#rpmemo') ? $('#rpmemo').value.trim() : '', rid: RID }); },
  ranksheet() { openSheet(`<h3>온라인 랭킹</h3><p>토너먼트 순위에 따라 받는 RP 순서입니다.</p><div style="height:6px"></div>${rankHtml()}`); },
  profile() {
    const u = S.me.user;
    openSheet(`<h3>프로필</h3><div class="menu" style="margin-top:8px"><a data-a="nick"><span>닉네임 변경</span><small>${esc(u.nick)} ›</small></a><a data-a="avatar"><span>아바타 변경</span><small>›</small></a></div>`);
  },
  avatar() { openSheet(`<h3>아바타 선택</h3><div class="avs">${AVC.map((c, i) => `<a data-a="setav" data-i="${i}">${av(S.me.user.nick, i, i === S.me.user.av ? 'on' : '')}</a>`).join('')}</div>`); },
  async setav(d) { await api('/api/profile', { avatar: +d.i }); closeSheet(); },
  nick() { openSheet(`<h3>닉네임 변경</h3><p>공백·특수기호 없이 2~10자</p><input class="in" id="nickin" maxlength="10" value="${esc(S.me.user.nick)}"><div style="height:14px"></div><a class="btn p" data-a="setnick">변경하기</a>`); },
  async setnick() { const d = await api('/api/profile', { nickname: $('#nickin').value.trim() }); if (d.ok) closeSheet(); else toast(d.msg || '실패했습니다.'); },
  async install() { if (S.install) { S.install.prompt(); S.install = null; } else openSheet('<h3>홈 화면에 추가</h3><p>브라우저 메뉴에서 "홈 화면에 추가"를 눌러 주세요.</p>'); },
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  if (el.hasAttribute('disabled')) return;
  const f = ACT[el.dataset.a]; if (f) { e.preventDefault(); f(el.dataset, el, e); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.closest('#authf')) { e.preventDefault(); doAuth(); }
  if (e.key === 'Enter' && e.target.id === 'nickin') ACT.setnick();
  if (e.key === 'Escape' && sheetOpen() && !sheetModal) closeSheet();
  if (cur().name === 'table' && !sheetOpen() && !e.target.closest('input')) {       // PC 단축키: F 폴드, C 체크/콜, R 레이즈
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { swTable(e.key === 'ArrowRight' ? 1 : -1); return; }
    const T = S.tables[S.tid], st = T && T.st; if (!st || !st.legal || st.act !== st.me || st.pre) return;
    const k = e.key.toLowerCase();
    if (k === 'f') ACT.fold(); else if (k === 'c') act(st.legal.check ? 'check' : 'call'); else if (k === 'r' && st.legal.raise) { if (S.raise) ACT.rgo(); else ACT.ropen(); }
  }
});
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.install = e; });
// 아이폰 사파리는 user-scalable=no 를 무시한다 → 테이블 화면에서 두 손가락 확대를 막는다.
document.addEventListener('gesturestart', e => { if (cur().name === 'table') e.preventDefault(); });

/* ---------- 시계 ---------- */
function tickClock() {
  const n = now(), real = Date.now() / 1000;
  document.querySelectorAll('[data-cd]').forEach(e => { const v = +e.dataset.cd - n; e.textContent = v > 0 ? dur(v) : '곧 시작'; });
  document.querySelectorAll('[data-end]').forEach(e => { e.textContent = dur(+e.dataset.end - real); });
  const T = S.tables[S.tid], sec = $('#t-sec');
  if (sec && T && T.st.act === T.st.me && T.st.me >= 0) sec.textContent = Math.ceil(Math.max(0, T.st.left - (performance.now() - T.at) / 1000)) + '초';
}
setInterval(tickClock, 500);
setInterval(hourTick, 20000);
let rz = 0;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (cur().name === 'table') { S.actKey = ''; tableRender(); } }, 80); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.token && (!ws || ws.readyState > 1)) connect(); hourTick(); });

/* ---------- 시작 ---------- */
async function boot() {
  saveSet();
  const q = new URLSearchParams(location.search), jl = q.get('jl');
  if (jl && jl.includes('.')) {                 // 잭랜드에서 넘어온 서명된 로그인 링크
    const [payload, sig] = jl.split('.');
    const d = await api('/api/link/jackland', { payload, sig });
    history.replaceState(null, '', location.pathname + location.hash);
    if (d.ok) { S.token = d.token; localStorage.setItem('jp_token', d.token); useReset(); } else toast(d.msg || '연동에 실패했습니다.');
  }
  if (q.get('ivr')) {
    const w = jget2('jp_iv'); sessionStorage.removeItem('jp_iv');
    history.replaceState(null, '', location.pathname + location.hash);
    if (w && w.id === q.get('identityVerificationId') && !q.get('code')) { S.iv = w.id; S.ivKey = w.key; if (w.reg) { S.authMode = 'reg'; S.ivForm = w; } }
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  S.legalP = loadLegal();
  if (S.token) { useT0(); connect(); }
  onRoute();
}
boot();
