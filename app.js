'use strict';
/* JACKPUB ONLINE 웹앱. 화면은 전부 이 파일에서 그린다(빌드 과정 없음). */
const $ = (s, r = document) => r.querySelector(s);
const jget = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const S = {
  token: localStorage.getItem('jp_token') || '', me: null, lobby: null, tour: null, tables: {}, tid: null,
  set: Object.assign({ four: true, bb: false, snd: true, vib: true }, jget('jp_set', {})),
  pre: null, raise: null, foldArm: 0, tourTab: 'info', tourFilter: 'all', cashN: 8,
  hist: null, stats: null, rank: null, hand: null, authMode: 'login', skew: 0, replaced: false, actKey: '',
};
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
function toast(msg, isErr) {
  const d = document.createElement('div'); d.className = 'toast' + (isErr ? ' err' : ''); d.textContent = msg;
  $('#toasts').appendChild(d); setTimeout(() => d.remove(), 3200);
  while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
}
function saveSet() { localStorage.setItem('jp_set', JSON.stringify(S.set)); document.body.classList.toggle('two', !S.set.four); }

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
  ws = new WebSocket((SERVER || location.origin).replace(/^http/, 'ws') + '/ws?token=' + encodeURIComponent(S.token));
  ws.onopen = () => { wsRetry = 0; $('#net').hidden = true; if (S.tid) send({ t: 'open', table: S.tid }); const r = cur(); if (r.name === 'tour') send({ t: 'tour_info', id: r.arg }); };
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } try { onMsg(m); } catch (x) { console.error(x); } };
  ws.onclose = () => { if (!S.token || S.replaced) return; $('#net').hidden = false; wsTimer = setTimeout(connect, Math.min(5000, 500 * 2 ** wsRetry++)); };
}
function send(m) { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } toast('연결이 끊겼습니다. 다시 연결하는 중…', true); return false; }

function onMsg(m) {
  const r = cur();
  switch (m.t) {
    case 'auth': if (!m.ok) logout(true); break;
    case 'me': S.me = m; if (r.name === 'table') tableRender(); else render(); break;
    case 'lobby':
      S.lobby = m; S.skew = m.now - Date.now() / 1000;
      if (['lobby', 'tours', 'cash'].includes(r.name) && !sheetOpen()) render();
      if (r.name === 'tour' && S.tour && S.tour.state !== 'done') send({ t: 'tour_info', id: r.arg });
      break;
    case 'table': onTable(m.s, m.ev || []); break;
    case 'tour': S.tour = m.d; if (r.name === 'tour' && r.arg === m.d.id) render(); break;
    case 'toast': toast(m.msg); break;
    case 'hud': if (r.name === 'table' && m.d.table === S.tid) openSheet(hudHtml(m.d)); break;
    case 'err': toast(m.msg, true); break;
    case 'joined': closeSheet(); go('table/' + m.table); break;
    case 'left':
      if (m.amt == null) { toast('이번 핸드가 끝나면 자리에서 일어납니다.'); break; }
      delete S.tables[m.table];
      toast(m.why === 'idle' ? `오래 자리를 비워 테이블에서 나왔습니다. 잭칩 ${fmt(m.amt)} 반환` : `잭칩 ${fmt(m.amt)} 을(를) 지갑으로 돌려받았습니다.`);
      if (S.tid === m.table) { closeSheet(); go('cash'); }
      break;
    case 'busted': if (S.tid === m.table) rebuySheet(m.table, m.min, m.max, true); else toast('칩이 모두 떨어진 테이블이 있습니다.'); break;
    case 'moved': delete S.tables[m.from]; toast(`${m.name}(으)로 자리를 옮깁니다.`); if (S.tid === m.from || r.name !== 'table') go('table/' + m.to, true); break;
    case 'closed': delete S.tables[m.table]; if (S.tid === m.table) go(m.tour ? 'tour/' + m.tour : 'lobby', true); break;
    case 'tour_start': toast(`${m.name} 시작!`); if (r.name !== 'table' || !(S.tables[S.tid] && S.tables[S.tid].st.me >= 0)) go('table/' + m.table); break;
    case 'tour_out': outSheet(m); break;
    case 'replaced': S.replaced = true; openSheet(`<h3>다른 기기에서 접속했습니다</h3><p>같은 계정은 한 곳에서만 플레이할 수 있습니다.</p><div style="height:16px"></div><a class="btn p" data-a="reconnect">여기서 다시 연결</a>`, true); break;
  }
}

/* ---------- 이동 ---------- */
function cur() { const h = location.hash.replace(/^#\/?/, '') || 'lobby'; const i = h.indexOf('/'); return i < 0 ? { name: h, arg: '' } : { name: h.slice(0, i), arg: h.slice(i + 1) }; }
function go(path, replace) { if (replace) location.replace('#/' + path); else location.hash = '#/' + path; }
window.addEventListener('hashchange', onRoute);
function onRoute() {
  const r = cur();
  closeSheet();
  if (S.tid && (r.name !== 'table' || r.arg !== S.tid)) { const T = S.tables[S.tid]; if (T && T.st.me < 0) { send({ t: 'close', table: S.tid }); delete S.tables[S.tid]; } S.tid = null; }
  if (r.name === 'table') { S.tid = r.arg; S.raise = null; S.actKey = ''; send({ t: 'open', table: r.arg }); }
  if (r.name === 'tour') { if (!S.tour || S.tour.id !== r.arg) S.tour = null; send({ t: 'tour_info', id: r.arg }); }
  if (r.name === 'history') loadHistory();
  if (r.name === 'my') loadStats();
  if (r.name === 'hand') { S.hand = null; api('/api/hand/' + r.arg).then(d => { S.hand = d.hand || false; render(); }); }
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
  const tb = $('#table');
  if (!authed) { tb.hidden = true; $('#main').innerHTML = authHtml(); return; }
  const base = { tour: 'tours', hand: 'history' }[r.name] || r.name;
  $('#tabs').innerHTML = NAV.map(n => `<a class="${n[0] === base ? 'on' : ''}" href="#/${n[0]}">${ic(n[2])}${n[1]}</a>`).join('');
  const w = S.me ? S.me.wallet : {};
  $('#side').innerHTML = `<div class="brand lg"><img src="img/logo.svg" alt="JACKPUB"><small>ONLINE</small></div>` + NAV.map(n => `<a class="nv ${n[0] === base ? 'on' : ''}" href="#/${n[0]}">${ic(n[2])}${n[1]}</a>`).join('') +
    (S.me ? `<div class="sw2"><small>보유 잭칩</small><b class="num"><span class="coin"></span>${fmt(w.chip)}</b><a class="btn p sm" style="width:100%" data-a="shop">+ 충전</a></div>
    <div class="who">${av(S.me.user.nick, S.me.user.av)}<span>${esc(S.me.user.nick)}</span></div>` : '');
  if (r.name === 'table') { tb.hidden = false; tableRender(); return; }
  tb.hidden = true; tb.innerHTML = ''; tb.dataset.id = '';
  const f = { lobby: lobbyHtml, tours: toursHtml, tour: tourHtml, cash: cashHtml, history: historyHtml, hand: handHtml, my: myHtml }[r.name] || lobbyHtml;
  $('#main').innerHTML = `<div class="page">${S.me && S.lobby ? f(r.arg) : '<div class="empty">불러오는 중…</div>'}</div>`;
  tickClock();
}

/* ---------- 로그인 ---------- */
function authHtml() {
  const reg = S.authMode === 'reg';
  return `<div class="auth"><div class="logo"><img src="img/logo.svg" alt="JACKPUB"><b>ONLINE</b><span>토너먼트 · NLH · 싯앤고</span></div>
  <form class="box" id="authf" onsubmit="return false">
    <h2>${reg ? 'Join' : 'Login'}<i>.</i></h2>
    <input class="in" name="login_id" placeholder="ID" autocomplete="username" autocapitalize="off" maxlength="20">
    <input class="in" name="password" type="password" placeholder="비밀번호" autocomplete="${reg ? 'new-password' : 'current-password'}">
    ${reg ? '<input class="in" name="nickname" placeholder="닉네임 (2~10자)" maxlength="10">' : ''}
    <div class="msg" id="authmsg"></div>
    <button class="btn p" data-a="auth">${reg ? '가입하고 시작하기' : '로그인'}</button>
    <a class="btn s" style="margin-top:10px;font-size:14.5px;color:var(--mut);border-style:dashed" data-a="jl">잭랜드 계정으로 계속하기 <span class="tag n" style="margin-left:8px">연동 예정</span></a>
    <div class="alt" data-a="authmode">${reg ? '이미 계정이 있으신가요? 로그인' : '계정이 없으신가요? 가입하기'}</div>
    <div class="hint">게임 안의 잭칩과 이용권은 모두 가상 재화입니다. 브라우저 메뉴의 "홈 화면에 추가"를 누르면 앱처럼 실행됩니다.</div>
  </form></div>`;
}
async function doAuth() {
  const f = $('#authf'); if (!f) return;
  const body = { login_id: f.login_id.value.trim(), password: f.password.value, nickname: f.nickname ? f.nickname.value.trim() : undefined };
  const d = await api(S.authMode === 'reg' ? '/api/register' : '/api/login', body);
  if (!d.ok) { $('#authmsg').textContent = d.msg || '실패했습니다.'; return; }
  setToken(d.token);
}
function setToken(t) { S.token = t; S.replaced = false; localStorage.setItem('jp_token', t); connect(); if (cur().name === 'login') go('lobby'); render(); }
function logout(silent) {
  if (S.token && !silent) api('/api/logout', {});
  S.token = ''; S.me = null; S.tables = {}; S.tid = null; localStorage.removeItem('jp_token');
  if (ws) { ws.onclose = null; try { ws.close(); } catch (e) {} ws = null; }
  $('#net').hidden = true; closeSheet(); go('lobby'); render();
}

/* ---------- 로비 ---------- */
function tourTag(t) {
  if (t.state === 'reg') return '<span class="tag b">등록 중</span>';
  if (t.state === 'running') return t.late ? '<span class="tag o">레이트 레지</span>' : '<span class="tag g">진행 중</span>';
  return `<span class="tag n">${t.state === 'cancelled' ? '취소' : '종료'}</span>`;
}
function tourRow(t) {
  const sng = t.type === 'sng';
  const when = sng ? `<b>상시</b><small>${t.seats}인</small>` : `<b class="num">${hm(t.start)}</b><small>${t.state === 'running' ? '진행' : t.state === 'reg' ? dayLabel(t.start) : '종료'}</small>`;
  let sub = buyinHtml(t.buyin) + ' · ';
  if (t.state === 'running') sub += `${t.alive}/${t.entries}명 남음 · Lv.${t.level}`;
  else if (t.state === 'reg') sub += sng ? `${t.entries}/${t.max}명 대기` : `${t.entries}명 등록` + (t.gtd ? ` · 보장 ${fmt(t.gtd)}` : '');
  else sub += t.winner ? `우승 ${esc(t.winner)}` : `${t.entries}명`;
  let end = '';
  if (t.state === 'reg' && !sng) end = `<small class="num" data-cd="${t.start}"></small>`;
  else if (t.state === 'running') end = `<small class="num">상금 ${short(t.pool)}</small>`;
  else if (sng && t.state === 'reg') end = `<small>가득 차면 시작</small>`;
  const mine = S.me.tours.some(x => x.id === t.id);
  return `<a class="row" href="#/tour/${t.id}"><div class="when">${when}</div><div class="mid"><b>${esc(t.name)}${mine ? ' <span class="tag o">내 대회</span>' : ''}</b><small>${sub}</small></div><div class="end">${tourTag(t)}${end}</div></a>`;
}
function balHtml() { return `<a class="bal num" data-a="shop"><i class="chipi"></i>${fmt(S.me.wallet.chip)}<em>+</em></a>`; }
function barHtml(title) {
  return `<div class="top bar"><div class="brand hide-d"><img src="img/icon.webp" alt="">JACKPUB <small>ONLINE</small></div><span></span>${balHtml()}</div><h1 class="ptl">${title}</h1>`;
}
function pcardHtml() {
  // 잭랜드 홈의 프로필 카드와 같은 구성: 위는 프로필, 아래는 보유 재화 4칸
  const u = S.me.user, w = S.me.wallet;
  const it = (icon, n, label) => `<div><span class="icn">${icon}</span><b>${fmt(n)}</b><small>${label}</small></div>`;
  return `<div class="pcard"><div class="pt"><a data-a="avatar">${av(u.nick, u.av)}</a><div class="nm"><b>${esc(u.nick)}</b><small>${esc(u.branch || 'JACKPUB ONLINE')} · ${tierIc(u.tier)}<i>${esc(u.tier)}</i></small></div><a class="btn s sm" data-a="shop">충전</a></div>
    <div class="wallet num">${it('<i class="chipi lg"></i>', w.chip, '잭칩')}${it('<i class="tk2"></i>', w.ticket_d || 0, '데일리 이용권')}${it('<i class="tk2 f"></i>', w.ticket_f || 0, '무료 이용권')}${it('<i class="tk2 b"></i>', w.ticket_b || 0, '빅토너 이용권')}</div></div>`;
}
function myCards() {
  let h = '';
  for (const tb of S.me.tables) {
    const T = S.tables[tb.id], st = T && T.st, s = st && st.me >= 0 ? st.seats[st.me] : null;
    const turn = st && st.act === st.me && st.me >= 0;
    h += `<a class="mine" href="#/table/${tb.id}"><span class="tag o">${tb.kind === 'tour' ? '내 대회 · 플레이 중' : '내 테이블'}</span>${turn ? ' <span class="tag g">내 차례</span>' : ''}
      <b>${esc(tb.name)}</b><div class="ln"><span>${st && st.tour ? `순위 <b style="display:inline;color:var(--tx)" class="num">${st.tour.rank}</b> / ${st.tour.alive}` : (tb.kind === 'cash' ? 'NLH' : '')}</span>
      <span>${s ? '스택 ' + fmt(s.stack) : ''}</span><i>테이블로 ›</i></div></a>`;
  }
  return h;
}
function lobbyHtml() {
  const L = S.lobby, w = S.me.wallet;
  const reg = L.tours.filter(t => t.state === 'reg' && t.type === 'mtt');
  const feat = reg.slice(0, 4).sort((a, b) => b.gtd - a.gtd)[0];
  const open = L.tours.filter(t => t.state === 'reg' || (t.state === 'running' && t.late)).sort((a, b) => (a.type === 'sng') - (b.type === 'sng') || (a.start || 0) - (b.start || 0)).slice(0, 7);
  const run = L.tours.filter(t => t.state === 'running').length, regn = L.tours.filter(t => t.state === 'reg').length;
  const ct = L.cash.reduce((a, c) => a + c.tables, 0);
  const sngWait = L.tours.filter(t => t.type === 'sng' && t.state === 'reg').reduce((a, t) => a + t.entries, 0);
  const hbar = `<div class="hbar"><div class="brand hide-d"><img src="img/icon.webp" alt="">JACKPUB <small>ONLINE</small></div></div>`;
  const art = `<div class="art" style="background-image:url(${heroImg(feat)})"></div>`;
  const hero = feat ? `<div class="hero">${art}${hbar}<small>${dayLabel(feat.start)} ${hm(feat.start)} · ${feat.late_levels ? `레이트 레지 Lv.${feat.late_levels}까지` : '레이트 레지 없음'}</small>
      <h1>${esc(feat.name)}</h1><div class="gtd num">${fmt(feat.gtd || feat.pool)}<i>GTD</i></div>
      <div class="cta"><a class="btn p sm" href="#/tour/${feat.id}">등록하기</a><a class="btn s sm" href="#/tour/${feat.id}">대회 정보</a><div class="cnt">시작까지<b class="num" data-cd="${feat.start}"></b></div></div></div>`
    : `<div class="hero">${art}${hbar}<small>JACKPUB ONLINE</small><h1>지금 바로 플레이</h1><div class="gtd">NLH · 싯앤고 상시 진행</div></div>`;
  return `<div class="cols"><div>${hero}${pcardHtml()}
    <div class="modes">
      <a data-a="quick"><em>♠</em>빠른 참가<i>›</i></a>
      <a href="#/cash"><em>♦</em>NLH<i>›</i></a>
      <a data-a="filter" data-f="sng"><em>♣</em>싯앤고<i>›</i></a>
    </div>
    <div class="livebar num"><span>${fmt(L.playing)}명 플레이 중</span><i>대회 진행 ${run} · 등록 ${regn}</i><i>NLH ${ct} 테이블</i><i>싯앤고 대기 ${sngWait}명</i></div></div>
  <div>${myCards()}<div class="sec"><h3>다가오는 대회</h3><a href="#/tours"><span>전체 일정 ›</span></a></div>
    ${open.map(tourRow).join('') || '<div class="empty">곧 새 대회가 열립니다.</div>'}</div></div>`;
}

/* ---------- 토너먼트 ---------- */
function toursHtml() {
  const F = [['all', '전체'], ['mtt', 'MTT'], ['sng', '싯앤고'], ['free', '프리롤'], ['mine', '내 대회']];
  const f = S.tourFilter;
  const mineIds = new Set(S.me.tours.map(t => t.id));
  let ts = S.lobby.tours.filter(t => f === 'all' || (f === 'mtt' && t.type === 'mtt') || (f === 'sng' && t.type === 'sng') || (f === 'free' && !t.buyin.amt) || (f === 'mine' && mineIds.has(t.id)));
  const g = st => ts.filter(st);
  const sec = (title, sub, arr) => arr.length ? `<div><div class="sec"><h3>${title}</h3><span>${sub}</span></div>${arr.map(tourRow).join('')}</div>` : '';
  const body = sec('진행 중', '레이트 레지 · 관전', g(t => t.state === 'running')) + sec('등록 중', '곧 시작', g(t => t.state === 'reg' && t.type === 'mtt')) +
    sec('싯앤고', '인원이 차면 바로 시작', g(t => t.state === 'reg' && t.type === 'sng')) + sec('종료', '', g(t => t.state === 'done' || t.state === 'cancelled'));
  return `${barHtml('토너먼트')}
    <div class="chips">${F.map(x => `<a class="chip ${x[0] === f ? 'on' : ''}" data-a="filter" data-f="${x[0]}">${x[1]}</a>`).join('')}</div>
    ${myCards()}<div class="cols2">${body || '<div class="empty">해당하는 대회가 없습니다.</div>'}</div>`;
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
    if (me.alive) foot = `<a class="btn p" href="#/table/${me.table}">내 테이블로</a>`;
    else if (d.late && me.count <= d.reentry) foot = `${cost}<a class="btn p" data-a="reg" data-id="${d.id}">${me.in ? '리엔트리' : '레이트 등록'}</a>`;
    else if (d.tables.length) foot = `<a class="btn s" href="#/table/${d.tables[0].id}">관전하기</a>`;
  }
  const k3 = d.state === 'running' ? `<div><small>레벨 ${d.level}</small><b class="num" style="color:var(--or)" data-end="${Date.now() / 1000 + d.left}"></b></div>`
    : d.state === 'reg' && !sng ? `<div><small>시작까지</small><b class="num" style="color:var(--or)" data-cd="${d.start}"></b></div>`
    : `<div><small>상태</small><b>${d.state === 'reg' ? `${d.entries}/${d.max} 대기` : d.state === 'done' ? '종료' : '취소'}</b></div>`;
  return `<div class="top"><a href="#/tours">${ic('back')}</a><div class="sub">대회 정보</div><span style="width:22px"></span></div>
    <div class="dhead" style="--bn:url(${heroImg(d)})">${tourTag(d)} <span class="tag n">NLH · ${d.seats}인</span> ${d.tag ? `<span class="tag n">${esc(d.tag)}</span>` : ''} ${d.reentry ? '<span class="tag n">리엔트리</span>' : ''}
      <h1>${esc(d.name)}</h1><p>${sng ? `${d.max}명이 모이면 바로 시작합니다.` : `${dayLabel(d.start)} ${hm(d.start)} 시작` + (d.late_levels ? ` · 레이트 레지 Lv.${d.late_levels}까지` : '')}${d.winner ? ` · 우승 ${esc(d.winner)}` : ''}</p>
      <div class="kpi"><div><small>${d.gtd > d.entries * 1 && !d.final ? '보장 상금' : '총 상금'}</small><b class="num">${fmt(d.pool)}</b></div>
        <div><small>${d.state === 'running' ? '남은 인원' : '등록'}</small><b class="num">${d.state === 'running' ? d.alive + ' / ' + d.entries : d.entries + '명'}</b></div>${k3}</div></div>
    <div class="seg">${tabs.map(t => `<a class="${t[0] === tab ? 'on' : ''}" data-a="ttab" data-tab="${t[0]}">${t[1]}</a>`).join('')}</div>
    <div>${body}</div>${foot ? `<div class="foot">${foot}</div>` : ''}`;
}

/* ---------- 캐시 ---------- */
function cashHtml() {
  const n = S.cashN;
  const rows = S.lobby.cash.filter(c => c.n === n);
  return `${barHtml('NLH')}
    <div class="chips"><a class="chip ${n === 8 ? 'on' : ''}" data-a="cashn" data-n="8">NLH 8인</a><a class="chip ${n === 6 ? 'on' : ''}" data-a="cashn" data-n="6">NLH 6인</a></div>
    ${myCards()}<div class="stakes">${rows.map(c => `<div class="stake" data-a="buyin" data-id="${c.id}"><div class="bb"><b class="num">${short(c.sb)}/${short(c.bb)}</b><small>${c.label}</small></div>
      <div class="mid">바이인 <i class="num">${fmt(c.min)}–${fmt(c.max)}</i><br>${c.tables} 테이블 · ${c.players}명${c.avg ? ` · 평균 팟 <i class="num">${fmt(c.avg)}</i>` : ''}</div><div class="go">입장</div></div>`).join('')}</div>
    <p class="empty" style="padding:18px 0 0">블라인드만 고르면 빈 자리가 있는 테이블로 자동 착석합니다.<br>레이크 5% (최대 3BB, 플랍을 본 팟만)</p>`;
}
function buyinSheet(id) {
  const c = S.lobby.cash.find(x => x.id === id && x.n === S.cashN); if (!c) return;
  const chip = S.me.wallet.chip;
  if (chip < c.min) return openSheet(`<h3>잭칩이 부족합니다</h3><p>이 테이블의 최소 바이인은 ${fmt(c.min)} 입니다. 보유 ${fmt(chip)}</p><div style="height:16px"></div><a class="btn p" data-a="shop">무료 충전 받기</a>`);
  const max = Math.min(c.max, Math.floor(chip / c.bb) * c.bb), def = Math.min(max, Math.max(c.min, c.bb * 100));
  S.buy = { id, n: c.n, amt: def, auto: false, bb: c.bb };
  openSheet(`<h3>NLH ${c.n}인 · <i class="num">${fmt(c.sb)}/${fmt(c.bb)}</i></h3><p>보유 잭칩 ${fmt(chip)} · 빈 자리 있는 테이블로 자동 착석</p>
    <div class="amt num" id="buyamt">${fmt(def)}<small>${Math.round(def / c.bb)} BB</small></div>
    <input type="range" id="buyr" min="${c.min}" max="${max}" step="${c.bb}" value="${def}" style="--p:${max > c.min ? (def - c.min) / (max - c.min) * 100 : 100}%">
    <div class="slx num"><span>최소 ${fmt(c.min)}</span><span>최대 ${fmt(max)}</span></div>
    <div class="opt" style="padding-bottom:18px" data-a="buyauto"><span>칩이 떨어지면 같은 금액으로 자동 리바이</span><span class="sw" id="buysw"></span></div>
    <a class="btn p" data-a="sit">착석하기</a>`);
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
  openSheet(`<h3>충전</h3><p>잭칩과 이용권은 게임 안에서만 쓰는 가상 재화입니다.</p>
    <div class="panel" style="margin-top:14px"><div class="kv" style="border:0;padding:0"><span>보유 잭칩</span><b class="num"><span class="coin"></span>${fmt(w.chip)}</b></div></div>
    <div style="height:12px"></div>
    <a class="btn p" data-a="bonus" ${S.me.bonus ? '' : 'disabled'}>${S.me.bonus ? '오늘의 무료 충전 받기 (잭칩 20,000 + 데일리 이용권 1장)' : '오늘의 무료 충전은 이미 받았습니다'}</a>
    <div style="height:8px"></div><a class="btn d" disabled>결제 충전 — 연동 준비 중</a>`);
}
function outSheet(m) {
  const win = m.place === 1;
  openSheet(`<h3>${win ? '🏆 우승!' : `<i>${m.place}위</i>로 마감`}</h3><p>${esc(m.name)} · 총 ${m.total}명 참가</p>
    <div class="amt num">${m.prize ? '+' + fmt(m.prize) : '입상 실패'}<small>${m.prize ? '상금이 지갑에 들어왔습니다' : (m.reentry ? '레이트 레지 중이라 다시 참가할 수 있습니다' : '다음 대회에서 다시 도전하세요')}</small></div><div style="height:14px"></div>
    ${m.reentry ? `<a class="btn p" data-a="reg" data-id="${m.id}">리엔트리 (${buyinHtml(m.buyin)})</a><div style="height:8px"></div>` : ''}
    <a class="btn s" data-a="tourpage" data-id="${m.id}">대회 결과 보기</a><div style="height:8px"></div><a class="btn d" data-a="tolobby">로비로</a>`, true);
}

/* ---------- 기록 · MY ---------- */
function profHtml() {
  const u = S.me.user, st = S.stats || {};
  return `<div class="prof"><a data-a="avatar">${av(u.nick, u.av)}</a><div><b>${esc(u.nick)}</b><small>${u.branch ? esc(u.branch) + ' · ' : ''}${tierIc(u.tier)}<i>${esc(u.tier)}</i> · 온라인 RP ${fmt(st.rp)}</small></div></div>`;
}
function historyHtml() {
  const st = S.stats || {}, hs = S.hist;
  const pct = k => st.hands ? Math.round(st[k] / st.hands * 100) + '%' : '-';
  const wk = st.week || []; let acc = 0; const pts = wk.map(d => (acc += d.net));
  const total = acc, lo = Math.min(0, ...pts), hi = Math.max(0, ...pts), span = (hi - lo) || 1;
  const xy = pts.map((v, i) => `${pts.length > 1 ? i / (pts.length - 1) * 320 : 160} ${76 - (v - lo) / span * 68}`);
  const col = total >= 0 ? '#4ade80' : '#ff6b6b';
  const graph = pts.length ? `<svg viewBox="0 0 320 84" style="width:100%;margin-top:8px"><path d="M0 ${76 - (0 - lo) / span * 68}H320" stroke="#ffffff18" stroke-dasharray="3 4"/>
      <path d="M${pts.length > 1 ? xy.join(' L') : '0 ' + xy[0].split(' ')[1] + ' L320 ' + xy[0].split(' ')[1]}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round"/></svg>` : '<div class="empty" style="padding:18px 0">최근 7일간 NLH 기록이 없습니다.</div>';
  const list = hs == null ? '<div class="empty">불러오는 중…</div>' : hs.length ? hs.map(h => {
    const cs = h.hole ? h.hole.split(' ') : [];
    return `<a class="hh" href="#/hand/${h.id}"><div class="cs">${cs.map(c => card(c)).join('')}</div><div class="mid"><b>${esc(h.summary || '핸드')}</b><small>${h.kind === 'cash' ? 'NLH' : '토너먼트'} · ${ago(h.at)}</small></div>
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
function handHtml() {
  const h = S.hand;
  const top = `<div class="top"><a href="#/history">${ic('back')}</a><div class="sub">핸드 다시 보기</div><span style="width:22px"></span></div>`;
  if (h == null) return top + '<div class="empty">불러오는 중…</div>';
  if (!h) return top + '<div class="empty">핸드를 찾을 수 없습니다.</div>';
  const nm = {}; h.players.forEach(p => nm[p.seat] = p.name);
  const myId = S.me.user.id;
  const ST = { pre: ['프리플랍', 0, 0], flop: ['플랍', 0, 3], turn: ['턴', 3, 4], river: ['리버', 4, 5] };
  let body = `<div class="panel"><div class="kv" style="padding-top:0"><span>${esc(h.name)}</span><b class="num">#${h.hand} · ${fmt(h.sb)}/${fmt(h.bb)}${h.ante ? ' (' + fmt(h.ante) + ')' : ''}</b></div>` +
    h.players.map(p => `<div class="kv" style="align-items:center"><span>${esc(p.name)}${p.seat === h.button ? ' <span class="tag n">D</span>' : ''}${p.uid === myId ? ' <span class="tag o">나</span>' : ''} <i style="font-style:normal" class="num">${fmt(p.start)}</i></span>
      <b style="display:flex;gap:6px;align-items:center"><span class="hh" style="border:0;padding:0"><span class="cs" style="width:auto">${(p.hole || []).map(c => card(c)).join('')}</span></span><span class="num ${p.net > 0 ? 'pos' : p.net < 0 ? 'neg' : ''}">${p.net > 0 ? '+' : ''}${fmt(p.net)}</span></b></div>`).join('') + '</div><div class="replay">';
  for (const k of ['pre', 'flop', 'turn', 'river']) {
    const acts = h.actions.filter(a => a[0] === k), cs = h.board.slice(ST[k][1], ST[k][2]);
    if (!acts.length && !cs.length) continue;
    body += `<h4>${ST[k][0]} ${cs.map(c => card(c)).join('')}</h4>` + acts.map(a => `<div>${esc(nm[a[1]])} <i>${SAY[a[2]]}</i>${a[3] ? ' <b class="num">' + fmt(a[3]) + '</b>' : ''}</div>`).join('');
  }
  body += `<h4>결과</h4>` + h.winners.map(w => `<div>${w.seats.map(s => esc(nm[s])).join(', ')} <i>${w.hand ? esc(w.hand) + '(으)로' : ''} 팟</i> <b class="num">${fmt(w.amt)}</b> <i>획득</i></div>`).join('') + (h.rake ? `<div><i>레이크 ${fmt(h.rake)}</i></div>` : '') + '</div>';
  return top + body;
}
function myHtml() {
  const w = S.me.wallet, rk = S.rank || [];
  const sw = (k, label) => `<a data-a="set" data-k="${k}"><span>${label}</span><span class="sw ${S.set[k] ? 'on' : ''}"></span></a>`;
  const pd = (r, no, cls) => r ? `<div class="pd ${cls}"><div class="pav">${av(r.nickname, r.avatar)}<span class="no">${no}</span></div><b>${esc(r.nickname)}</b><small class="num">${fmt(r.rp)} RP</small><div class="st"></div></div>` : '<div class="pd"></div>';
  const podium = rk.length >= 3 ? `<div class="podium">${pd(rk[1], 2, '')}${pd(rk[0], 1, 'first')}${pd(rk[2], 3, 'third')}</div>` : '';
  const rest = podium ? rk.slice(3) : rk, off = podium ? 4 : 1;
  return `${barHtml('MY')}<div class="cols"><div>${pcardHtml()}
    <div class="sec"><h3>설정</h3></div><div class="menu">
      ${sw('four', '4색 카드 (♦ 파랑 · ♣ 초록)')}${sw('bb', '칩을 BB 단위로 표시')}${sw('snd', '내 차례 효과음')}${sw('vib', '내 차례 진동')}
      <a data-a="nick"><span>닉네임 변경</span><small>${esc(S.me.user.nick)} ›</small></a>
      <a data-a="avatar"><span>아바타 변경</span><small>›</small></a>
      <a data-a="jl"><span>잭랜드 계정 연동</span><small>연동 예정</small></a>
      <a data-a="install"><span>홈 화면에 추가</span><small>앱처럼 실행 ›</small></a>
      <a class="warn" data-a="logout"><span>로그아웃</span></a></div></div>
  <div><div class="sec"><h3>온라인 랭킹</h3><span>토너먼트 RP</span></div>
    ${rk.length ? podium + rest.map((r, i) => `<div class="rk"><span class="no">${i + off}</span>${av(r.nickname, r.avatar)}<span class="mid">${esc(r.nickname)}${r.branch ? `<small>${esc(r.branch)}</small>` : ''}</span><span class="rp num">${fmt(r.rp)} RP</span></div>`).join('')
      : '<div class="empty">아직 랭킹이 없습니다.<br>토너먼트에 참가하면 순위에 따라 RP를 받습니다.</div>'}
    <p class="empty" style="padding-top:18px">JACKPUB ONLINE · 게임 내 재화는 모두 가상 재화입니다.</p></div></div>`;
}

/* ---------- 시트 ---------- */
let sheetModal = false;
const sheetOpen = () => !$('#sheet').hidden;
function openSheet(html, modal) { sheetModal = !!modal; $('#sheet').innerHTML = html; $('#sheet').hidden = false; $('#dim').hidden = false; }
function closeSheet() { $('#sheet').hidden = true; $('#dim').hidden = true; $('#sheet').innerHTML = ''; sheetModal = false; }
$('#dim').addEventListener('click', () => { if (!sheetModal) closeSheet(); });

/* ---------- 테이블 ---------- */
const LAY = {
  P: { 2: [[50, 84], [50, 10]], 6: [[50, 84], [11, 66], [11, 28], [50, 9], [89, 28], [89, 66]],
    8: [[50, 84], [11, 67], [9, 43], [18, 19], [50, 9], [82, 19], [91, 43], [89, 67]],
    9: [[50, 84], [11, 69], [9, 48], [11, 27], [31, 9], [69, 9], [89, 27], [91, 48], [89, 69]] },
  L: { 2: [[50, 82], [50, 13]], 6: [[50, 82], [13, 66], [13, 28], [50, 12], [87, 28], [87, 66]],
    8: [[50, 82], [22, 80], [7, 47], [23, 15], [50, 12], [77, 15], [93, 47], [78, 80]],
    9: [[50, 82], [24, 81], [7, 56], [11, 24], [35, 12], [65, 12], [89, 24], [93, 56], [76, 81]] },
};
function onTable(st, evs) {
  const T = S.tables[st.id] || (S.tables[st.id] = {});
  const prevAct = T.st ? T.st.act === T.st.me && T.st.me >= 0 : false;
  T.st = st; T.at = performance.now();
  const myTurn = st.me >= 0 && st.act === st.me && !!st.legal;
  if (myTurn && S.pre && S.pre.table === st.id && S.pre.hand === st.hand) {      // 예약 액션
    const p = S.pre; S.pre = null;
    if (p.type === 'cf') { send({ t: 'act', table: st.id, a: st.legal.check ? 'check' : 'fold', hand: st.hand }); return; }
    if (p.type === 'call' && st.legal.call === p.amt) { send({ t: 'act', table: st.id, a: 'call', hand: st.hand }); return; }
    if (p.type === 'check' && st.legal.check) { send({ t: 'act', table: st.id, a: 'check', hand: st.hand }); return; }
    if (p.type === 'any') { send({ t: 'act', table: st.id, a: st.legal.check ? 'check' : 'call', hand: st.hand }); return; }
  }
  if (S.pre && S.pre.table === st.id && S.pre.hand !== st.hand) S.pre = null;
  if (myTurn && !prevAct) { buzz(); if (S.tid !== st.id) toast('다른 테이블에서 내 차례입니다.'); }
  if (!myTurn && S.tid === st.id) { S.raise = null; }
  if (S.tid === st.id) { tableRender(); for (const e of evs) tableEvent(st, e); }
  else if (cur().name !== 'table') { if (['lobby', 'tours', 'cash'].includes(cur().name) && !sheetOpen() && myTurn !== prevAct) render(); }
  else swRender();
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
    if (p.py < 22) return { x: p.x + sg * sw * 0.3, y: p.y + sw * 0.5 + 19, dx: p.x + sg * sw * 0.66, dy: p.y + sw * 0.34 };
    if (p.py < 30) return { x: p.x + sg * sw * 1.02, y: p.y + sw * 0.15, dx: p.x + sg * sw * 0.72, dy: p.y - sw * 0.42 };
    if (p.py > 62) return { x: p.x + sg * sw * 1.02, y: p.y - sw * 0.3, dx: p.x + sg * sw * 0.66, dy: p.y + sw * 0.38 };
    return { x: p.x + sg * sw * 0.78, y: p.y + sw * 0.8, dx: p.x + sg * sw * 0.66, dy: p.y + sw * 0.3 };
  }
  const dx = cx - p.x, dy = cy - p.y;
  const col = p.hero && !g.rowme;
  const hw = (col ? sw * 0.86 : p.hero ? sw * 1.45 : sw / 2) + 40, hh = col ? sw * 0.71 + 22 : sw / 2 + (p.hero ? 30 : 21);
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
  el.innerHTML = tabs.map(tb => { const T = S.tables[tb.id], st = T && T.st; const turn = st && st.me >= 0 && st.act === st.me;
    return `<a class="${tb.id === S.tid ? 'on' : ''} ${turn && tb.id !== S.tid ? 'turn' : ''}" href="#/table/${tb.id}">${esc(tb.kind === 'tour' ? tb.name : tb.name.replace('NLH ', ''))}${turn ? ' ●' : ''}</a>`; }).join('');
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
    el.innerHTML = `<div class="ttop"><div class="l"><a data-a="tback">${ic('back')}</a></div><div class="nm" id="t-nm">테이블 여는 중…</div><div class="r"><a data-a="addchips" id="t-add" hidden>${ic('plus')}</a><a data-a="tmenu">${ic('menu')}</a></div></div>
      <div class="tabsw" id="t-sw" hidden></div><div class="hud num" id="t-hud" hidden></div>
      <div class="tbl" id="t-tbl"><div class="rail"><i></i><i></i><i></i></div><div class="felt"><img class="logo" src="img/logo.svg" alt=""></div><div id="t-dyn"></div><div id="t-fx"></div>
        <div class="tools"><a data-a="chat">${ic('smile')}</a></div><div class="tools r"><a data-a="bbtoggle" id="t-bb">BB</a></div></div>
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
  const tb = $('#t-tbl'); tb.classList.toggle('land', g.land); tb.classList.toggle('rowme', g.rowme); tb.style.setProperty('--sw', g.sw + 'px'); tb.style.setProperty('--cw', Math.round(g.sw * 0.55) + 'px');
  $('#t-nm').innerHTML = `${esc(st.tour ? st.tour.name : st.name)}<small>${st.tour ? esc(st.name) + ' · ' : ''}${st.hand ? '핸드 #' + fmt(st.hand) : '대기 중'}${st.me < 0 ? ' · 관전' : ''}</small>`;
  $('#t-add').hidden = !(st.kind === 'cash' && st.me >= 0);
  $('#t-bb').style.color = S.set.bb ? 'var(--or)' : '';
  const hud = $('#t-hud');
  if (st.tour) {
    const t = st.tour; hud.hidden = false;
    hud.innerHTML = `<div><small>레벨 ${t.level}</small><b>${short(st.sb)}/${short(st.bb)}${st.ante ? '<span style="color:var(--mut);font-weight:500"> (' + short(st.ante) + ')</span>' : ''}</b></div>
      <div><small>다음 ${short(t.next[0])}/${short(t.next[1])}</small><b class="o" data-end="${Date.now() / 1000 + t.left}"></b></div>
      <div><small>${t.rank ? '순위' : '남은 인원'}</small><b>${t.rank ? t.rank + ' / ' + t.alive : t.alive + ' / ' + t.total}</b></div>
      <div><small>평균 스택</small><b>${chipsTxt(t.avg, st.bb)}</b></div>`;
  } else hud.hidden = true;
  const tnow = performance.now(), left = Math.max(0, (st.left || 0) - (tnow - T.at) / 1000);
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
  const rbc = i => i >= st.board.length ? 'rb ' : '';
  if (full.length) put('comm', 'comm', '', [0, 1, 2, 3, 4].map(i => !full[i] ? card(null) : boardNew && i >= T.bnFrom ? card(full[i], rbc(i) + 'new', `animation-delay:${(i - T.bnFrom) * 90}ms`) : card(full[i], rbc(i))).join(''));
  else if (!st.street) put('wait', 'wait', '', st.seats.filter(Boolean).length < 2 ? '상대를 기다리는 중…' : '곧 다음 핸드가 시작됩니다');
  if (st.canrabbit) put('rbb', 'rbb', `top:calc(42% + ${Math.round(g.sw * 0.55 * 0.7 + 12)}px)`, '<a data-a="rabbit">🐇 래빗 헌팅</a>');
  if (st.pot > 0) put('pot', 'pot', `top:calc(42% + ${Math.round(g.sw * 0.55 * 0.7 + 10)}px)`, `<span><i class="chipi"></i>팟<b class="num">${chipsTxt(st.pot, st.bb)}</b></span>`);
  if (st.street === 'show' && st.winners.length) {
    const w = st.winners[0], names = w.seats.map(i => st.seats[i] ? st.seats[i].name : '').join(', ');
    const amt = st.winners.reduce((a, x) => a + (x.seats.some(s => w.seats.includes(s)) ? x.amt / x.seats.length : 0), 0);
    put('banner', 'banner', '', `${esc(names)} ${w.hand ? '· ' + esc(w.hand) : ''} <span class="num">+${fmt(amt)}</span>`);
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
    if (isMe) {
      const cs = s.cards ? s.cards.map((c, k) => card(c, holeNew ? 'new' : '', holeNew ? `animation-delay:${k * 120}ms` : '')).join('') : '';
      put('s' + i, cls, pos, `${say}<div class="hc">${cs}</div><div class="pl" data-a="hud" data-seat="${i}"><small><span>${esc(s.name)}</span><i id="t-sec" class="num"></i></small><b class="num">${stack}</b>${acting ? `<span class="bar ${st.bank ? 'bank' : ''}"></span>` : ''}</div>
        ${st.myhand && !s.fold ? `<span class="hn">${esc(st.myhand)}</span>` : ''}`);
    } else {
      const hidden = s.cards && s.cards[0] === '';
      const open = s.cards && !hidden ? `<div class="open">${s.cards.map(c => card(c)).join('')}</div>` : '';
      put('s' + i, cls, pos, `${say}${open}<div class="avw" data-a="hud" data-seat="${i}">${av(s.name, s.av)}${acting ? `<span class="ring ${st.bank ? 'bank' : ''}"></span>` : ''}${hidden ? `<div class="mini">${card('')}${card('')}</div>` : ''}${s.bot ? '<span class="ai">AI</span>' : ''}</div><div class="pl" data-a="hud" data-seat="${i}"><small>${esc(s.name)}</small><b class="num">${stack}</b></div>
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
    d.className = 'bubble' + (e.t === 'emo' ? ' e' : ''); d.textContent = e.t === 'emo' ? e.e : e.text; d.style.left = p.x + 'px'; d.style.top = p.y + 'px';
    $('#t-fx').appendChild(d); setTimeout(() => d.remove(), 2600);
  } else if (e.t === 'level') toast(`레벨 ${e.level} · 블라인드 ${fmt(e.sb)}/${fmt(e.bb)}${e.ante ? ' · 앤티 ' + fmt(e.ante) : ''}`);
  else if (e.t === 'rabbit') { const n = st.seats[e.seat]; toast(`🐇 ${n ? n.name + ' 님이 ' : ''}래빗 헌팅`); }
  else if (e.t === 'bust') toast(`${e.name} 탈락 (${e.place}위)${e.prize ? ' · 상금 ' + fmt(e.prize) : ''}`);
}
function hudHtml(d) {
  // 허드: 상대(또는 나)의 플레이 성향 통계
  const v = (x, u = '%') => x == null ? '–' : x + u;
  const it = (k, val, tip) => `<div><small>${k}</small><b class="num">${val}</b><i>${tip}</i></div>`;
  return `<div class="hudh">${av(d.name, d.av)}<div><b>${esc(d.name)}</b><small>${d.bot ? '<span class="tag n">AI</span>' : tierIc(d.tier) + esc(d.tier || '')} · 스택 <span class="num">${fmt(d.stack)}</span></small></div><span class="hn2 num">${fmt(d.hands)}<small>핸드</small></span></div>
    <div class="hudg">${it('VPIP', v(d.vpip), '참여율')}${it('PFR', v(d.pfr), '프리플랍 레이즈')}${it('3BET', v(d.tb), '3벳')}${it('AF', v(d.af, ''), '공격성')}
      ${it('WTSD', v(d.wtsd), '쇼다운 진출')}${it('W$SD', v(d.wsd), '쇼다운 승률')}${it('WIN', v(d.win), '핸드 승률')}${it('성향', d.hands < 20 || d.vpip == null ? '–' : (d.vpip >= 35 ? '루즈' : d.vpip <= 18 ? '타이트' : '보통') + (d.af != null && d.af >= 2 ? '·공격' : d.af != null && d.af < 1 ? '·수비' : ''), '플레이 스타일')}</div>
    ${d.hands < 20 ? '<p>아직 핸드 수가 적어 수치가 정확하지 않습니다.</p>' : ''}`;
}
function presets(st) {
  const L = st.legal, s = st.seats[st.me], maxBet = Math.max(...st.seats.map(x => x ? x.bet : 0));
  const clamp = v => Math.max(L.min, Math.min(L.max, Math.round(v)));
  const potTo = f => clamp(s.bet + L.call + f * (st.pot + L.call));
  const arr = st.street === 'pre' ? [['2.5x', clamp(maxBet * 2.5)], ['3x', clamp(maxBet * 3)], ['4x', clamp(maxBet * 4)], ['팟', potTo(1)]]
    : [['1/3', potTo(1 / 3)], ['1/2', potTo(0.5)], ['2/3', potTo(2 / 3)], ['팟', potTo(1)]];
  arr.push(['올인', L.max]);
  return arr;
}
function actRender(st, left) {
  // 액션바는 어떤 상태든 [윗줄 + 아랫줄] 두 줄로 높이가 같다 → 테이블 크기가 흔들리지 않는다.
  const el = $('#t-act'); if (!el) return;
  const me = st.me, s = me >= 0 ? st.seats[me] : null, L = st.legal;
  const myTurn = !!(s && st.act === me && L);
  const key = JSON.stringify([st.id, st.hand, st.street, me, myTurn, L, S.raise, s && [s.out, s.away, s.in, s.fold, s.allin, s.stack === 0], S.pre, S.foldArm === st.hand, st.pot, S.set.bb]);
  if (key === S.actKey) return;
  if (myTurn && document.activeElement && document.activeElement.id === 't-rin') return;      // 금액을 직접 입력하는 중에는 다시 그리지 않는다
  S.actKey = key;
  const A = (cls, a, label, sub, extra = '') => `<a class="${cls}" data-a="${a}" ${extra}>${label}${sub ? `<small class="num">${sub}</small>` : ''}</a>`;
  const note = t => `<div class="note">${t}</div>`;
  let h = '';
  if (!s) h = note('관전 중입니다') + `<div class="acts">${A('g', 'tback', '로비로')}</div>`;
  else if (s.out || (st.kind === 'tour' && s.away)) h = note(`자리비움 상태입니다${st.kind === 'cash' && s.stack === 0 ? ' · 칩이 없습니다' : ''}`) + `<div class="acts">${st.kind === 'cash' && s.stack === 0 ? A('r', 'addchips', '칩 채우기') : A('r', 'back', '게임에 복귀')}${st.kind === 'cash' ? A('g', 'leave', '나가기', '', `data-id="${st.id}"`) : ''}</div>`;
  else if (myTurn) {
    const anyBet = st.seats.some(x => x && x.bet > 0), rl = anyBet ? '레이즈' : '벳';
    const ps = L.raise ? presets(st) : [];
    const open = !!(S.raise && S.raise.open), sel = S.raise ? S.raise.amt : 0;
    // 금액 버튼: 위에는 크기(1/2 팟 등), 아래에는 실제로 나가는 금액
    const chips = cls => `<div class="pre ${cls}">${ps.map(p => `<a class="${p[1] === sel ? 'on' : ''}" data-a="${open ? 'rset' : 'rpick'}" data-v="${p[1]}"><b>${p[0]}</b><small class="num">${chipsTxt(p[1], st.bb)}</small></a>`).join('')}</div>`;
    if (open) {
      const a = S.raise.amt, step = Math.max(1, st.sb);
      h = chips('fl') + `<div class="rzs"><a class="pm" data-a="rstep" data-d="-1">−</a>
        <input type="range" id="t-range" min="${L.min}" max="${L.max}" step="${step}" value="${a}" style="--p:${L.max > L.min ? (a - L.min) / (L.max - L.min) * 100 : 100}%"><a class="pm" data-a="rstep" data-d="1">+</a></div>
        <div class="acts">${A('x', 'rcancel', '취소')}<label class="rin"><input id="t-rin" class="num" inputmode="${bbOn(st) ? 'decimal' : 'numeric'}" autocomplete="off" maxlength="12" value="${rinVal(st, a)}"><small class="num" id="t-rgo">${rsub(st, a)}</small></label>
        <a class="r" data-a="rgo"><span id="t-rlab">${a >= L.max ? '올인' : rl}</span><small class="num" id="t-ramt">${chipsTxt(a, st.bb)}</small></a></div>`;
    } else {
      h = (ps.length ? chips('') : note(L.check ? '체크하거나 폴드할 수 있습니다' : '콜하거나 폴드할 수 있습니다')) +
        `<div class="acts">${A('f', 'fold', S.foldArm === st.hand ? '한 번 더' : '폴드', S.foldArm === st.hand ? '체크 가능' : '')}` +
        (L.check ? A('c', 'check', '체크') : A('c', 'call', L.call >= s.stack ? '올인 콜' : '콜', chipsTxt(L.call, st.bb))) +
        (L.raise ? (sel ? A('r', 'rgo', sel >= L.max ? '올인' : rl, chipsTxt(sel, st.bb)) : A('r', 'ropen', rl, '금액 조절')) : '') + '</div>';
    }
  } else if (s.in && !s.fold && !s.allin && st.street && st.street !== 'show') {
    // 예약 액션: 내 차례가 오면 자동으로 실행된다
    const maxBet = Math.max(...st.seats.map(x => x ? x.bet : 0)), call = Math.min(s.stack, maxBet - s.bet);
    const p = S.pre && S.pre.table === st.id && S.pre.hand === st.hand ? S.pre : null;
    const T = (type, label, extra = '') => A('t' + (p && p.type === type ? ' on' : ''), 'pre', label, '', `data-type="${type}" ${extra}`);
    h = note('상대 차례입니다 · 미리 골라 둘 수 있습니다') + `<div class="acts">${T('cf', call > 0 ? '폴드' : '체크/폴드')}` +
      (call > 0 ? T('call', '콜 ' + chipsTxt(call, st.bb), `data-amt="${call}"`) : T('check', '체크')) + T('any', '콜 애니') + '</div>';
  } else {
    const n = st.seats.filter(Boolean).length;
    const msg = s.allin && s.in && st.street !== 'show' ? '올인 — 결과를 기다리는 중' : st.street === 'show' ? '핸드 종료' : s.in && s.fold ? '폴드했습니다 · 다음 핸드를 기다리는 중' : !st.street ? (n < 2 ? '상대를 기다리는 중…' : '곧 시작합니다') : '다음 핸드부터 참여합니다';
    h = note(msg) + `<div class="acts">${A('g', 'sitout', '자리비움')}${st.kind === 'cash' ? A('g', 'addchips', '칩 추가') + A('g', 'leave', '나가기', '', `data-id="${st.id}"`) : A('g', 'tourpage', '대회 정보', '', `data-id="${st.tour ? st.tour.id : ''}"`)}</div>`;
  }
  el.className = 'in2' + (S.raise && S.raise.open && myTurn ? ' rzmode' : '');
  el.innerHTML = h;
}
// BB 표시를 켜면 금액 입력칸도 BB 단위로 보여 주고 BB 단위로 받는다 (예: 2.5 → 2.5BB)
const bbOn = st => !!(S.set.bb && st.bb);
const rinVal = (st, v) => bbOn(st) ? String(Math.round(v / st.bb * 100) / 100) : String(v);
const rinParse = (st, t) => bbOn(st) ? Math.round((parseFloat(t.replace(/[^\d.]/g, '')) || 0) * st.bb) : +t.replace(/\D/g, '');
function rsub(st, a) { const s = st.seats[st.me], L = st.legal, u = bbOn(st) ? 'BB · ' : ''; if (a >= L.max) return u + '올인'; const base = st.pot + L.call; return base > 0 ? u + '팟 ' + Math.round((a - s.bet - L.call) / base * 100) + '%' : (Math.round(a / st.bb * 10) / 10) + 'BB'; }
function setRaise(v, typing) {
  // typing: 숫자를 직접 치는 중 — 입력칸은 건드리지 않고(최소 금액 보정은 입력이 끝난 뒤) 나머지만 맞춘다
  const T = S.tables[S.tid]; if (!T || !T.st.legal || !S.raise) return;
  const L = T.st.legal; v = Math.max(typing ? 0 : L.min, Math.min(L.max, Math.round(v) || 0)); S.raise.amt = v;
  const sv = Math.max(L.min, v);
  const r = $('#t-range'); if (r) { r.value = sv; r.style.setProperty('--p', (L.max > L.min ? (sv - L.min) / (L.max - L.min) * 100 : 100) + '%'); }
  const set = (id, t) => { const e = $(id); if (e) e.textContent = t; };
  const inp = $('#t-rin'); if (inp && !typing) inp.value = rinVal(T.st, v);
  set('#t-ramt', chipsTxt(sv, T.st.bb)); set('#t-rgo', rsub(T.st, sv)); set('#t-rlab', sv >= L.max ? '올인' : (T.st.seats.some(x => x && x.bet > 0) ? '레이즈' : '벳'));
  S.actKey = '';
}
document.addEventListener('change', e => { if (e.target.id === 't-rin' && S.tables[S.tid]) setRaise(rinParse(S.tables[S.tid].st, e.target.value)); });
document.addEventListener('input', e => {
  if (e.target.id === 't-range') setRaise(+e.target.value);
  if (e.target.id === 't-rin' && S.tables[S.tid]) setRaise(rinParse(S.tables[S.tid].st, e.target.value), true);
  if (e.target.id === 'buyr' && S.buy) { const v = +e.target.value, r = e.target; S.buy.amt = v; r.style.setProperty('--p', (r.max > r.min ? (v - r.min) / (r.max - r.min) * 100 : 100) + '%'); $('#buyamt').innerHTML = `${fmt(v)}<small>${Math.round(v / S.buy.bb)} BB</small>`; }
});
function act(a, amt) { const T = S.tables[S.tid]; if (!T) return; S.raise = null; S.actKey = ''; send({ t: 'act', table: S.tid, a, amt, hand: T.st.hand }); }

/* ---------- 버튼 동작 ---------- */
const ACT = {
  auth: doAuth,
  authmode() { S.authMode = S.authMode === 'reg' ? 'login' : 'reg'; render(); },
  jl() { toast('잭랜드 계정 연동은 준비 중입니다. 연결되면 이 버튼으로 바로 로그인됩니다.'); },
  logout() { logout(); },
  reconnect() { S.replaced = false; closeSheet(); connect(); },
  shop: shopSheet,
  async bonus() { const d = await api('/api/bonus', {}); toast(d.msg || '', !d.ok); closeSheet(); },
  filter(d) { S.tourFilter = d.f; if (cur().name !== 'tours') go('tours'); else render(); },
  ttab(d) { S.tourTab = d.tab; render(); },
  reg(d) { closeSheet(); send({ t: 'tour_reg', id: d.id }); },
  unreg(d) { send({ t: 'tour_unreg', id: d.id }); },
  tourpage(d) { closeSheet(); if (d.id) go('tour/' + d.id); },
  tolobby() { closeSheet(); go('lobby'); },
  cashn(d) { S.cashN = +d.n; render(); },
  buyin(d) { buyinSheet(d.id); },
  buyauto() { S.buy.auto = !S.buy.auto; $('#buysw').classList.toggle('on', S.buy.auto); },
  sit() { const b = S.buy; send({ t: 'cash_join', stake: b.id, n: b.n, buyin: b.amt, auto: b.auto }); },
  rebuy() { const b = S.buy; if (send({ t: 'rebuy', table: b.table, amt: b.amt })) closeSheet(); },
  quick() {
    const chip = S.me.wallet.chip, rows = S.lobby.cash.filter(c => c.n === 8);
    const ok = rows.filter(c => c.min * 4 <= chip).pop() || rows.find(c => c.min <= chip) || rows[0];
    S.cashN = 8; buyinSheet(ok.id);
  },
  tback() { go(history.length > 1 && document.referrer === '' ? 'lobby' : 'lobby'); },
  tmenu() {
    const T = S.tables[S.tid], st = T && T.st; if (!st) return;
    const s = st.me >= 0 ? st.seats[st.me] : null;
    const sw = (k, label) => `<a data-a="set" data-k="${k}"><span>${label}</span><span class="sw ${S.set[k] ? 'on' : ''}"></span></a>`;
    openSheet(`<h3>${esc(st.tour ? st.tour.name : st.name)}</h3><div class="menu" style="margin-top:8px">
      ${s ? `<a data-a="${s.out || s.away ? 'back' : 'sitout'}"><span>${s.out || s.away ? '게임에 복귀' : '자리비움'}</span><small>${s.out || s.away ? '' : '다음 핸드부터'}</small></a>` : ''}
      ${s && st.kind === 'cash' ? '<a data-a="addchips"><span>칩 추가</span><small>›</small></a>' : ''}
      ${st.tour ? `<a data-a="tourpage" data-id="${st.tour.id}"><span>대회 정보 · 순위</span><small>›</small></a>` : ''}
      ${sw('four', '4색 카드')}${sw('bb', 'BB 단위 표시')}${sw('snd', '효과음')}
      <a href="#/history"><span>핸드 기록</span><small>›</small></a>
      ${s && st.kind === 'cash' ? `<a class="warn" data-a="leave" data-id="${st.id}"><span>테이블 나가기</span><small>칩은 지갑으로</small></a>` : ''}</div>`);
  },
  addchips() { const T = S.tables[S.tid]; if (!T) return; const c = S.lobby.cash.find(x => x.sb === T.st.sb && x.bb === T.st.bb); if (c) rebuySheet(S.tid, c.min, c.max, false); },
  leave(d) { closeSheet(); send({ t: 'leave', table: d.id || S.tid }); },
  sitout() { closeSheet(); send({ t: 'sitout', table: S.tid, on: true }); toast('다음 핸드부터 자리비움으로 바뀝니다.'); },
  back() { closeSheet(); send({ t: 'sitout', table: S.tid, on: false }); },
  bbtoggle() { S.set.bb = !S.set.bb; saveSet(); S.actKey = ''; tableRender(); },
  set(d, el) { S.set[d.k] = !S.set[d.k]; saveSet(); const s = $('.sw', el); if (s) s.classList.toggle('on', S.set[d.k]); if (cur().name === 'table') { S.actKey = ''; tableRender(); } },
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
  rset(d) { setRaise(+d.v); const T = S.tables[S.tid]; if (T) actRender(T.st, 0); },
  rstep(d) { const T = S.tables[S.tid]; if (T && S.raise) setRaise(S.raise.amt + (+d.d) * (bbOn(T.st) ? T.st.bb / 2 : T.st.bb)); },
  rcancel() { const T = S.tables[S.tid]; S.raise = null; S.actKey = ''; if (T) actRender(T.st, 0); },
  rgo() { const T = S.tables[S.tid], L = T && T.st.legal; if (S.raise && L) act('raise', Math.max(L.min, Math.min(L.max, S.raise.amt))); },
  rabbit() { send({ t: 'rabbit', table: S.tid }); },
  hud(d) { send({ t: 'hud', table: S.tid, seat: +d.seat }); },
  pre(d) {
    const T = S.tables[S.tid], st = T && T.st; if (!st) return;
    const same = S.pre && S.pre.table === st.id && S.pre.hand === st.hand && S.pre.type === d.type;
    S.pre = same ? null : { table: st.id, hand: st.hand, type: d.type, amt: +d.amt || 0 }; S.actKey = ''; actRender(st, 0);
  },
  avatar() { openSheet(`<h3>아바타 선택</h3><div class="avs">${AVC.map((c, i) => `<a data-a="setav" data-i="${i}">${av(S.me.user.nick, i, i === S.me.user.av ? 'on' : '')}</a>`).join('')}</div>`); },
  async setav(d) { await api('/api/profile', { avatar: +d.i }); closeSheet(); },
  nick() { openSheet(`<h3>닉네임 변경</h3><p>공백·특수기호 없이 2~10자</p><input class="in" id="nickin" maxlength="10" value="${esc(S.me.user.nick)}"><div style="height:14px"></div><a class="btn p" data-a="setnick">변경하기</a>`); },
  async setnick() { const d = await api('/api/profile', { nickname: $('#nickin').value.trim() }); if (d.ok) { closeSheet(); toast('닉네임을 변경했습니다.'); } else toast(d.msg || '실패했습니다.', true); },
  async install() { if (S.install) { S.install.prompt(); S.install = null; } else toast('브라우저 메뉴에서 "홈 화면에 추가"를 눌러 주세요.'); },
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
    const T = S.tables[S.tid], st = T && T.st; if (!st || !st.legal || st.act !== st.me) return;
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
let rz = 0;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (cur().name === 'table') { S.actKey = ''; tableRender(); } }, 80); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.token && (!ws || ws.readyState > 1)) connect(); });

/* ---------- 시작 ---------- */
async function boot() {
  saveSet();
  const q = new URLSearchParams(location.search), jl = q.get('jl');
  if (jl && jl.includes('.')) {                 // 잭랜드에서 넘어온 서명된 로그인 링크
    const [payload, sig] = jl.split('.');
    const d = await api('/api/link/jackland', { payload, sig });
    history.replaceState(null, '', location.pathname + location.hash);
    if (d.ok) { S.token = d.token; localStorage.setItem('jp_token', d.token); } else toast(d.msg || '연동에 실패했습니다.', true);
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (S.token) connect();
  onRoute();
}
boot();
