import { registerNews } from './news.mjs';
import { clipFollows } from './clip-follows.mjs';
import { youtubeWriter } from './youtube-writer.mjs';
import { clipReview } from './clip-review.mjs';
import { userForSession as youtubeSession } from './users.mjs';
// 서버: PWA 파일 서빙 + 구독 API + 크롤러 구동 + 새 일정글 발생 시 푸시.
import { loadEnv, ROOT_DIR } from './env.mjs';
loadEnv();

import express from 'express';
import compression from 'compression';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { addSubscription, broadcast, broadcastOps, flushDeferred, initPush, pushReachable } from './push.mjs';
import { getPrefs, updatePrefs, fillText, customLead } from './prefs.mjs';
import { startCrawler } from './crawler.mjs';
import { isScheduleWriter, PERSONAL_REQUEST_RE, looksLikeBoardPost } from './analyzer.mjs';
import { fetchArticle } from './naverArticle.mjs';
import { registerWorkRules } from './work-rules.mjs';
import { startRuleWatch, latestSnapshot } from './rulewatch.mjs';   // 수칙 글 판본 감시(12/22) — 고쳐지거나 지워져도 판마다 보관
import { analyzeTurn, analyzeSchedule, analyzeReceipt } from './gemini.mjs';
import { judge, interpretForMember, relocateOnRoster, decide, commuteInfo, scheduleHint, cheapRelevance, partWindow, dayWordFor, dutyToParts, crossPartWorkMap, gridLooksRownumbered, parseCutoffText, partSegment } from './judge.mjs';
import { loadToday, saveToday, applyVerdict, statusKo, applyAdminLock, applySelfPos, clearTodayPart, dayKey } from './today.mjs';
import * as worklog from './worklog.mjs';
import * as wd from './workday.mjs';
import { recordRollCall, currentBoard as rollcallBoard } from './rollcall.mjs';
import { danbuPartOn, markDanbuDay, clearDanbuDay } from './danbudays.mjs';
import { dayKind as dayKindOf } from './daykind.mjs';
import { getSwap, recordSwap, swapsFor, swapsOfDay, bareName } from './selfswap.mjs';
import { compose as composeNotify, contextOf as notifyContextOf, partLabel as notifyPartLabel, trophyNotice, danbuMsg } from './notifytext.mjs';
import * as cartcheck from './cartcheck.mjs';
import * as weather from './weather.mjs';
import * as journal from './journal.mjs';
import * as ledger from './ledger.mjs';
import * as workincome from './workincome.mjs';
import * as trophy from './trophy.mjs';
import * as dutyMod from './duty.mjs';
import { analyzeReceiptLocal } from './ollama.mjs';
import * as cheer from './cheer.mjs';
import { loadJSON, saveJSON, loadUserJSON, saveUserJSON, migratePrimaryToUserStore, appendJSONL, DATA_DIR } from './store.mjs';
import { recordVisit, recordBoardRead, recordPresence } from './analytics.mjs';
import { scoreCards } from './cardscore.mjs';
import { chalkSync } from './chalk.mjs';
import * as yearwork from './yearwork.mjs';
import { seedPrimaryUser, getProfile, setProfile, activeMembers, boardNameTaken, adminUserIds, allUserIds, setUserStatus, listMembersForAdmin, isTestCaddieName, markTestAccount } from './users.mjs';
import { isKnownCaddie, seedOfficial, retireOfficial, caddieStats } from './roster.mjs';
import { OFFICIAL_ROSTER, OFFICIAL_RETIRED } from './roster-official.mjs';
import { pendingFor as noticePendingFor, markSeen as noticeMarkSeen } from './notices.mjs';
import { raiseBoardIssue } from './boardalert.mjs';
import { occupant as _occOf, teeCompare as _teeCmp, queueEdit, replayEdits, verifyEdit, giveCells, missingAssigned } from './tee-edits.mjs';
import { noteFromText as noteProvisional, boardIsProvisional, holdOn as provisionalHoldOn, allNotices as provisionalNotices } from './provisional.mjs';
import { checkPending, keyFromLabel } from './boardpending.mjs';
import { kakaoAssist, assistOn, markBoardNoshow } from './kakaobridge.mjs';
import { internTeesFor, setManual as setInternTees, clearManual as clearInternTees, toggle as toggleInternTee, manualFor as internManualFor, clearIfBoardChanged as clearInternsOnNewBoard } from './interns.mjs';
import { tick as kakaoGolfTick, kakaoOn, bookingDashOnly, bookingSource } from './kakaogolf.mjs';
import { crossTick as teeCrossTick } from './teescross.mjs';
import { fetchOpen as teeFetchOpen, teescannerOn } from './teescanner.mjs';
import { buildBoardsView, boardsOfDay } from './boardsview.mjs';
import { withBoardTimes } from './boardtimes.mjs';
import { sampleBoards } from './kakaobench.mjs';
import { recordDay as recordKakaoScore } from './kakaoscore.mjs';
import { reqReady, listMine, addMine, cancelMine } from './dayoffreq.mjs';
import { sendLost, dropLost, lostKey } from './lostreq.mjs';
import { alertBoardNews } from './boardnews.mjs';
import { onClaudeAuthLost, claudeBudgetLeft } from './claudereader.mjs';
import { dabaOn, carryDatesOfArticle, carryArticlesAfter, carryMissing, reapplyCarry } from './daba.mjs';
import { noteClosures, isPartClosed, isDayClosed, reopenAfter, closedDaysIn, nextClosedView } from './closure.mjs';
import { attachUser, requireAuth, requireAdmin, beginNaverLogin, naverCallback, beginGoogleLogin, googleCallback, logout, soloMode, authConfigured, naverConfigured, googleConfigured, startLoginHandoff, pollLoginHandoffRoute, exchangeLoginHandoff, testerEnter } from './auth.mjs';
import { noteFromBoard, untilVerdict, withUntil, untilNameIn, loadUntil, saveUntil, posNear, cutOfRaw } from './until.mjs';
import { setBoardPart, loadBoardPartsStore, saveBoardPartsStore, boardScope } from './boardparts.mjs';
import { readPart, readParts } from './partboard.mjs';
import { parseLooseJSON } from './loosejson.mjs';
import { auditPart, auditHome, auditNames, auditPhones, confirmMismatches, compareNameCheck } from './memberaudit.mjs';
import { effectivePart3Verdict } from './analytics.mjs';
import { minorReadFrozen, keptCount } from './minorfreeze.mjs';
import { resolvePrimary, buildMemberRounds, minorPartActive } from './rounds.mjs';
import { processMemberRound, setMemberRoundDeps, offNotified, markOffNotified } from './memberround.mjs';   // ★회원 카드·알림 — 모든 부 같은 절차(12/9)
import { dayPlanFor, planCommute } from './dayplan.mjs';
import { collectPartRosters, buildCrossPartSwaps, swapBare, cellOwnerSub } from './crossparts.mjs';
import { useClaudeReader, claudeMonitorParts, claudeDutyList, claudeHeadcount, claudeBoardParts, claudeBoardDate, claudeBoardDanbu, claudeBoardCrewAll, teeGaps, nameCheckBoard } from './boardreader.mjs';
import { didiHandler, didiChat } from './didi.mjs';
import { createSwapSafety } from './didi-daba-safety.mjs';
import { createSwapDirectory } from './didi-swap-contacts.mjs';
import { createDidiVoice } from './didi-ai.mjs';
import { createLab } from './didi-v2-lab.mjs';
import { createWindowStore } from './didi-window.mjs';
import { createDialogue } from './didi-dialogue.mjs';
import { mainReadActive } from './boardreader.mjs';
import { createInterpreter } from './didi-semantic.mjs';
import { createLearning } from './didi-learning.mjs';
import { startDidiChecks } from './didi-self-check.mjs';
import { guardProposals } from './didi-probe.mjs';
import { db as didiDB } from './db.mjs';
import { ingestProvisional, provisionalCardFor, provisionalBoardFor, realBoardFor as provisionalHasRealBoard } from './gaboard.mjs';
import { forecastFor } from './forecast.mjs';
import { setQuota } from './applyposts.mjs';
import { ingestVerdict as dayboardIngest, summarize as dayboardSummary, overlayDayboardOnVerdict } from './dayboard.mjs';
import { extractChangeSet, changeSetHasContent } from './changeset.mjs';

// 피드는 흘려보낸다: 오래된 소식은 자동 정리(기본 36시간 = 어젯밤~오늘).
const FEED_KEEP_MS = Number(process.env.FEED_KEEP_HOURS ?? 36) * 3600 * 1000;
const freshFeed = (arr) => (arr || []).filter((x) => (Date.now() - (x.detectedAt || 0)) < FEED_KEEP_MS);

seedOfficial(OFFICIAL_ROSTER);   // ★정본 캐디 명단(관리자 확정) → 이름 사전에 강확정 시드(멱등). 판독 스냅 기준.
retireOfficial(OFFICIAL_RETIRED);   // ★나간 캐디는 정본에서 내림(12/8) — 스냅 후보에서 빠진다(멱등).
try { const cs = caddieStats(); console.log(`[roster] 정본 시드 완료 — 정본 ${cs.official}명 / 사전 총 ${cs.total}명(확정 ${cs.confirmed})`); } catch { /* noop */ }
seedPrimaryUser();               // 1번 회원(김홍구) 보장 — 회원제 도입 전 '나'를 그대로 이관
migratePrimaryToUserStore();     // 전역 데이터(today/worklog/cart/journal/photos) → data/users/1/ (crawler 시작 전)
initPush();                      // VAPID + subscriptions.json → SQLite 이관
console.log(`🔐 인증 모드: ${soloMode() ? '솔로(로그인 없이 1번 회원)' : '회원제(네이버 로그인)'}${authConfigured() ? '' : ' · 네이버 미설정'}`);

const app = express();
// ★테스터 킷 — 별도 인스턴스 없이 '테스터 계정'(role='tester')으로만 켜진다(팀장·테스터 시연용).
//  실제 캐디/회원은 전혀 영향 없음(activeMembers에서 제외). 테스터는 배치표 대시보드를 고른 회원 기준으로 본다(읽기전용).
const isTester = (u) => !!(u && u.role === 'tester');
// ★압축 — 이게 없어서 앱을 열 때마다 745KB를 통째로 받고 있었다(index.html 364KB + app.js 381KB).
//  둘 다 텍스트라 gzip이면 208KB로 준다(3.6배). 폰 데이터로 여는 사람에겐 이게 곧 대기 시간이다.
//  express.json보다 앞에 둔다 — 뒤에 두면 이미 보내진 응답은 못 줄인다.
app.use(compression());
// ★카톡 포워더 원문은 느슨하게 읽는다(12/14) — 여러 줄·큰따옴표 카톡이 '올바르지 않은 JSON'으로 튕겨
//  판독기에 닿지도 못하고 사라졌다(오류 기록 514건). 이 길(/api/ingest)만 글자로 받아 src/loosejson.mjs로 읽는다.
app.use('/api/ingest', express.text({ type: ['application/json', 'text/*'], limit: '1mb' }), (req, res, next) => {
  if (typeof req.body !== 'string') return next();
  const { body, how } = parseLooseJSON(req.body);
  if (how === 'escaped' || how === 'keys') console.log(`💬 [ingest] 원문이 올바른 JSON이 아니어서 고쳐 읽음(${how === 'escaped' ? '줄바꿈' : '큰따옴표'})`);
  if (how === 'fail') console.warn(`⚠️ [ingest] 원문을 못 읽음(${req.body.length}자) — 포워더 형식 확인 필요`);
  req.body = body;
  next();
});
app.use(express.json({ limit: '12mb' }));         // 계기판 사진(base64) 업로드 허용
app.use(express.urlencoded({ extended: true })); // 폼 전송(MacroDroid 등) 지원
app.use(attachUser);                              // req.user 채움(세션 쿠키 or 솔로 폴백)

// ★캐시 스톨 방지: index.html은 항상 새로 받게(no-cache) + app.js에 '수정시각' 버전을 자동 주입.
//  → 새 배포가 즉시 반영됨(예전엔 브라우저가 /app.js 옛 버전을 붙들어 수정이 안 내려가던 문제).
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
// ── 앱 판본(12/14) ── 회원 화면을 그리는 파일들의 내용 지문. index.html에 심어 폰이 '내가 어떤 판본인지' 알게 하고,
//  하트비트 응답으로 '서버 판본'을 알려 준다. 다르면 폰이 다시 볼 때 스스로 새로 연다(app.js noteServerBuild).
const BUILD_FILES = ['fc.js', 'app.js', 'index.html', 'board-f.js', 'board-f.css', 'board-d.js', 'board-fb.js', 'board-ga.js', 'didi-present.js', 'didi-chat.js', 'didi-chat.css', 'news.js', 'news.css'];
let _build = { key: '', id: '', since: Date.now() };
function appBuild() {
  let key = '';
  for (const f of BUILD_FILES) { try { const st = fs.statSync(path.join(PUBLIC_DIR, f)); key += `${f}:${st.size}:${Math.floor(st.mtimeMs)};`; } catch { key += `${f}:-;`; } }
  if (key === _build.key) return _build;
  const h = crypto.createHash('sha1');
  for (const f of BUILD_FILES) { try { h.update(fs.readFileSync(path.join(PUBLIC_DIR, f))); } catch { /* 없는 파일은 건너뜀 */ } }
  const id = h.digest('hex').slice(0, 10);
  _build = { key, id, since: (_build.id && _build.id !== id) ? Date.now() : _build.since };
  return _build;
}
// 켜 둔 폰이 알려 온 것: id → { at, build, shown } (메모리만 — 재시작하면 30초 안에 다시 찬다)
const _phones = new Map();
function notePhone(uid, body) {
  const b = body || {};
  const sh = b.shown && typeof b.shown === 'object' ? b.shown : null;
  const str = (v, n) => String(v ?? '').slice(0, n);
  _phones.set(uid, { at: Date.now(), build: str(b.build, 20),
    shown: sh ? { kind: str(sh.kind, 10), iso: sh.date ? (worklog.labelToISO(String(sh.date)) || str(sh.date, 20)) : '', status: str(sh.status, 16), title: str(sh.title, 40) } : null });
}
function serveIndex(req, res) {
  try {
    let html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
    html = html.replace('</head>', `<meta name="app-build" content="${appBuild().id}"></head>`);
    // Keep the board and chat scripts in sync with their shell across PWA updates.
    for (const file of ['app.js', 'board-d.js', 'board-fb.js', 'board-ga.js', 'didi-present.js', 'didi-chat.js', 'didi-chat.css', 'news.js', 'news.css']) {
      try {
        const ver = Math.floor(fs.statSync(path.join(PUBLIC_DIR, file)).mtimeMs);
        html = html.replace(`"/${file}"`, `"/${file}?v=${ver}"`);
      } catch { /* Leave the plain URL intact if the asset is unavailable. */ }
    }
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.type('html').send(html);
  } catch (e) { res.status(500).send('index load error'); }
}
app.get(['/', '/index.html'], serveIndex);

// ── Play Store(TWA) Digital Asset Links — 앱↔웹 인증 파일. express.static은 점(.)폴더를 무시하므로 명시 라우트로 서빙.
//  빌드 후 서명키 SHA-256 지문을 public/.well-known/assetlinks.json 에 채우면 즉시 반영(재배포 불필요).
app.get('/.well-known/assetlinks.json', (req, res) => {
  res.type('application/json');
  res.sendFile(path.join(ROOT_DIR, 'public', '.well-known', 'assetlinks.json'), (err) => { if (err) res.status(404).json([]); });
});

app.use(express.static(path.join(ROOT_DIR, 'public')));

// ── 인증(네이버 로그인) ──
app.get('/api/auth/naver', beginNaverLogin);
app.get('/api/auth/naver/callback', naverCallback);
app.get('/api/auth/google', beginGoogleLogin);
const reviewGate=clipReview({session:youtubeSession});
const clipWriter=youtubeWriter({session:youtubeSession,membersEnabled:reviewGate.enabled});
app.get('/clip-review',reviewGate.page);
app.get('/api/auth/google/callback', (req,res)=>typeof req.query.state==='string'&&req.query.state.startsWith('yt_')
  ?clipWriter.callback(req,res):googleCallback(req,res));
app.post('/api/logout', (req,res)=>{
  clipWriter.logout(req);
  if(req.user?.id)didiDialogue.logout(req.user.id);
  return logout(req,res);
});
// ★설치형 PWA 로그인 핸드오프(비로그인 통과 — 게이트 앞에 등록). 앱이 nonce로 시작→폴링→교환.
app.post('/api/login/start', startLoginHandoff);
app.get('/api/login/poll', pollLoginHandoffRoute);
app.post('/api/login/exchange', exchangeLoginHandoff);
// ★무인증 '테스터 체험' 진입(비공개 링크 ?tester=<토큰> 전용, 게이트 앞 통과). OAuth 없이 데모 테스터 세션 발급.
app.post('/api/tester/enter', testerEnter);
// ── 업적(성장 공간) ────────────────────────────────────────
//  ★'처음 열어본 날'만 적는다. 화면을 몇 번 봤는지는 남기지 않는다 —
//   업적은 캐디 본인의 자부심 공간이지, 누가 얼마나 앱을 쓰는지 보는 창이 아니다.
const FIRST_VIEWS = ['board', 'journal', 'settle', 'profile'];
app.post('/api/first-view', (req, res) => {
  if (!req.user) return res.json({ ok: false });
  const what = String((req.body || {}).what || '');
  if (!FIRST_VIEWS.includes(what)) return res.json({ ok: false });
  let fresh = false;
  try { fresh = trophy.markFirst(req.user.id, what); } catch { /* noop */ }
  res.json({ ok: true, fresh });
});

// 성장 공간 한 판 — 진열장·등급·XP. new[]는 '지난번 본 뒤에 새로 열린 것'.
//  ★처음 조회하는 회원은 지금까지 딴 걸 전부 '본 것'으로 덮는다(소급분으로 축하가 열 몇 개씩 터지지 않게).
app.get('/api/trophies', (req, res) => {
  if (!req.user) return res.status(401).json({ ok: false });
  // ★잠김 — 판정 자체를 돌리지 않는다. 빈 결과를 그리는 게 아니라 화면이 아예 안 열린다.
  if (!trophy.trophyOn()) return res.json({ ok: true, locked: true, new: [] });
  try {
    const prof = getProfile(req.user.id) || {};
    const r = trophy.sweep(req.user.id);
    // ★대기(pending)를 여기서 비우지 않는다 — 화면이 축하를 다 보여준 뒤 /api/trophies/ack 로 지운다.
    //  조회하자마자 비우면, 축하가 뜨기 전에 앱이 꺼졌을 때 그 순간이 영영 사라진다.
    res.json({ ok: true, name: prof.board_name || '', ...r.growth, new: r.pending, backfilled: r.backfilled });
  } catch (e) {
    console.error('[업적] 조회 실패:', e.message);
    res.status(500).json({ ok: false, error: e.message });
  }
});

// 축하 화면을 다 보여줬다 — 그 트로피들을 대기에서 지운다.
app.post('/api/trophies/ack', (req, res) => {
  if (!req.user) return res.status(401).json({ ok: false });
  if (!trophy.trophyOn()) return res.json({ ok: true, cleared: 0, locked: true });
  const ids = Array.isArray((req.body || {}).ids) ? req.body.ids : [];
  let n = 0;
  try { n = trophy.ackCelebrated(req.user.id, ids); } catch { /* noop */ }
  res.json({ ok: true, cleared: n });
});

// ── 앱을 안 켜도 가는 업적 알림 ────────────────────────────
//  ★트로피는 '근무를 마친 뒤'에 열린다(배치표가 올라온 밤이 아니라). 그래서 판정 시점이
//   회원의 앱 사용과 무관하다 — 주기적으로 서버가 대신 봐야 한다.
//  ★한 회원이 한 번에 여러 개를 달성해도 알림은 한 통이다. 트로피마다 울리면
//   축하가 성가심이 된다(방금 걷어낸 '중구난방'으로 되돌아가는 길).
//  ★조용시간이면 push.mjs가 아침 대기열로 돌린다(bypassQuiet 안 켠다) — 급한 알림이 아니다.
// ── 전원 대조 ──────────────────────────────────────────────
//  정본 87명을 세우고 각자 오늘 상태를 하나씩 요구한다. 아무것도 고치지 않는다 — 재기만 한다.
//  ★설명률(87명 중 몇 명이 설명되나)은 기록만 하고 알리지 않는다.
//   지금은 근태 칸이 캡처에 안 들어와 매일 낮게 나온다 — 그걸 매일 알리면 알림이 배경음이 된다.
//   알리는 건 '셀 수 있고 반드시 틀린' 둘뿐이다: 근무자 수 ≠ 팀 수, 정본에 없는 이름.
// ── 회원 카드 전원 대조(12/8) ─────────────────────────────────────────────
//  배치표 기록(1·2부 store, 3부 lastboard)과 회원 카드를 '전원'(1번 포함) 같은 잣대로 맞춰 본다.
//  두 번 연속(3분 이상) 같은 어긋남이 보이면 관리자에게 알린다. 고치지는 않는다(src/memberaudit.mjs).
let _auditBusy = false;
async function runMemberAudit(reason = '') {
  if (_auditBusy) return null;
  _auditBusy = true;
  try {
    const nowISO = todayISOKST();
    const tmrISO = new Date(Date.parse(nowISO) + 86400000).toISOString().slice(0, 10);
    const live = (iso) => iso === nowISO || iso === tmrISO;   // 지난 배치표는 대조하지 않는다
    const members = activeMembers().map((m) => ({ id: m.id, name: m.board_name }));
    // ★부 차별 없는 읽기 문(12/8) — 세 부 같은 잣대(같은 커트 식, 티오프까지 대조).
    //  예전엔 3부만 티오프 대조를 뺐다(3부 판이 회원 카드 티오프를 거꾸로 얹어서). 같은 값을 보는 건 해가 없고,
    //  3부 판이 공용 저장소로 옮겨지면(2c) 진짜 대조가 된다.
    const boards = [];
    for (const b of Object.values(readParts())) {
      if (!live(String(b.targetISO || ''))) continue;
      boards.push({ part: b.part, iso: b.targetISO, roster: b.roster, cut: b.cut, teeGrid: b.teeGrid, crewDuty: b.crewDuty || {}, checkTee: true });
    }
    const list = [];
    for (const b of boards) {
      list.push(...auditPart(b, members, (id) => { try { return loadToday(id, b.part); } catch { return null; } }));
    }
    // ★홈 화면 대조 — 카드가 맞아도 홈이 그 날을 못 보면 회원에겐 틀린 것이다(12/14).
    const viewOf = (id) => resolvePrimary({ uid: id, minorPartOn: minorPartActive(), todayISO: nowISO });
    list.push(...auditHome(boards, members, viewOf));
    // ★이름 오독 — 회원 이름이 배치표에 없고 비슷한 수상한 이름이 있으면(12/14). 위 두 대조는 이 사람을 건너뛴다.
    list.push(...auditNames(boards, members, { official: OFFICIAL_ROSTER, retired: OFFICIAL_RETIRED }));
    // ★폰 화면 — 켜 둔 폰이 알려 온 화면이 서버가 지금 보낼 내용과 같은가, 옛 앱이 남았나(12/14).
    const bd = appBuild();
    list.push(...auditPhones(_phones, members, { build: bd.id, buildSince: bd.since, viewOf }));
    const state = loadJSON('member-audit.json', {}) || {};
    const fresh = confirmMismatches(list, state);
    const openPhones = [..._phones].filter(([, p]) => p.at && Date.now() - p.at < 2 * 60 * 1000)
      .map(([id, p]) => ({ id, build: p.build, kind: p.shown ? p.shown.kind : '', iso: p.shown ? p.shown.iso : '' }));
    state.last = { at: Date.now(), reason, checked: boards.map((b) => `${b.part}부 ${b.iso}`), members: members.length, build: bd.id, phones: openPhones, list };
    saveJSON('member-audit.json', state);
    const KIND = { 홈: '홈', 이름: '이름', 폰: '폰', 앱: '앱' };
    const where = (x) => (KIND[x.part] || `${x.part}부`);
    if (list.length) console.warn(`🔎 [전원 카드 대조] ${list.length}건 어긋남(${reason}): ${list.map((x) => `${where(x)} ${x.name}`).join(', ')}`);
    if (fresh.length) {
      const line = (x) => (x.part === '홈' ? `${x.name} — ${x.why} (배치표 ${x.iso} · ${x.got})`
        : x.part === '이름' ? `${x.name} — ${x.why} (배치표 ${x.iso})`
          : (x.part === '폰' || x.part === '앱') ? `${x.name} — ${x.why} (${x.want} · ${x.got})`
            : `${x.name} ${x.part}부 — 배치표 ${x.want} · 카드 ${x.got}`);
      const lines = fresh.slice(0, 6).map(line);
      if (fresh.length > 6) lines.push(`외 ${fresh.length - 6}명`);
      const kinds = new Set(fresh.map((x) => (KIND[x.part] ? x.part : '카드')));
      const n = fresh.length;
      const TITLE = {
        홈: `회원 ${n}명 홈 화면이 새 배치표 날짜를 못 보여 줍니다`,
        이름: `회원 ${n}명 이름을 배치표에서 잘못 읽었을 수 있습니다`,
        폰: `회원 ${n}명 폰 화면이 서버와 다릅니다`,
        앱: `회원 ${n}명 폰에 옛 앱이 떠 있습니다`,
        카드: `회원 카드 ${n}장이 배치표와 다릅니다`,
      };
      const title = kinds.size === 1 ? TITLE[[...kinds][0]] : `회원 카드·화면 ${n}건이 배치표와 다릅니다`;
      await broadcastAdmins({ title, body: lines.join('\n'), url: '/', level: 'check' });
    }
    return { checked: boards.length, mismatches: list.length, alerted: fresh.length };
  } catch (e) { console.error('[전원 카드 대조] 오류:', e.message); return null; }
  finally { _auditBusy = false; }
}

// ── 이름별 1대1 확인(12/8) ───────────────────────────────────────────────
//  배치표 사진 한 장마다 Claude를 한 번 더 불러, 회원 전원(1번 포함)의 이름을 하나씩 찾게 한다.
//  본 판독과 순번이 다르면 그 회원의 그 부 카드는 이번 글로 바꾸지 않고(보류) 관리자에게 알린다.
//  ★확인을 못 하면(상한·고장·색 띠 없는 그림) 아무것도 보류하지 않는다 — 확인은 덤이지 관문이 아니다.
//  끄기: touch data/no-name-check (재시작 없이)
const nameCheckOn = () => !['0', 'false', 'no', 'off'].includes(String(process.env.NAME_CHECK ?? '1').toLowerCase())
  && !fs.existsSync(path.join(DATA_DIR, 'no-name-check'));
const _nameCheckMemo = new Map();   // 그림 주소 → 결과(같은 그림을 다시 확인하지 않는다)
async function runNameCheck(full) {
  const src = (full && full.images && full.images[0]) || '';
  if (!src || !nameCheckOn() || !useClaudeReader()) return null;
  if (_nameCheckMemo.has(src)) return _nameCheckMemo.get(src);
  if (claudeBudgetLeft() < 10) { console.warn(`[이름 확인] Claude 남은 횟수 ${claudeBudgetLeft()} — 본 판독 몫을 남기려고 건너뜀`); return null; }
  const members = activeMembers();
  const names = [...new Set(members.map((m) => String(m.board_name || '').replace(/\s/g, '')).filter(Boolean))];
  let nc = null;
  try { nc = await nameCheckBoard(full, names); } catch (e) { console.error('[이름 확인] 오류:', e.message); }
  if (!nc) { console.log(`·  [이름 확인] 이번 그림은 확인하지 못함 — 보류 없이 진행: ${String(full.subject || '').slice(0, 30)}`); return null; }
  const diffs = compareNameCheck(nc);
  const hold = new Map();
  for (const d of diffs) {
    for (const m of members) {
      if (String(m.board_name || '').replace(/\s/g, '') !== d.name) continue;
      hold.set(`${m.id}|${d.part}`, d);
    }
  }
  appendJSONL('namecheck.jsonl', { at: Date.now(), id: String(full.id || ''), parts: nc.parts, names: names.length,
    agree: names.length * nc.parts.length - diffs.length, diffs });
  if (diffs.length) {
    const fmt = (a) => (a.length ? a.map((n) => `${n}번`).join('·') : '없음');
    const lines = diffs.slice(0, 6).map((d) => `${d.name} ${d.part}부 — 판독 ${fmt(d.main)} · 이름 확인 ${fmt(d.found)}`);
    if (diffs.length > 6) lines.push(`외 ${diffs.length - 6}건`);
    console.warn(`🔎 [이름 확인] 본 판독과 다름 ${diffs.length}건 → 그 회원 카드 보류: ${lines.join(' / ')}`);
    try {
      await broadcastAdmins({ title: `이름 확인이 판독과 다릅니다 — ${diffs.length}건 카드 보류`,
        body: `${lines.join('\n')}\n검수에서 확인해 주세요. 고치면 그 회원 카드도 다시 계산됩니다.`, url: '/', level: 'check' });
    } catch (e) { console.error('[이름 확인] 알림 오류:', e.message); }
  } else {
    console.log(`·  [이름 확인] 회원 ${names.length}명 · ${nc.parts.join('·')}부 — 본 판독과 모두 같음`);
  }
  const res = { hold, diffs };
  _nameCheckMemo.set(src, res);
  if (_nameCheckMemo.size > 8) _nameCheckMemo.delete(_nameCheckMemo.keys().next().value);
  return res;
}

async function runRollCall(article = null, dayISO = '') {   // dayISO = 이 배치표의 근무일(12/9 — 한 날의 부만 센다)
  // ★배치표가 스스로 적어둔 인원 요약(총원·가용·제외인원)을 채점표로 쓴다.
  //  추가 Claude 호출 0 — 판독 때 이미 읽어 캐시에 있다. 없으면(부분 크롭) 채점만 건너뛴다.
  let hc = null;
  try { hc = article ? await claudeHeadcount(article) : null; } catch { /* 채점은 있으면 좋은 것이지 필수가 아니다 */ }
  // ★근무표 전원(근무칸 글자) — '동반'·'喪中' 같은 칸을 전원 대조가 보게. 없으면 그날 기억해 둔 것을 쓴다.
  let crewAll = null;
  try { crewAll = article ? await claudeBoardCrewAll(article) : null; } catch { crewAll = null; }
  const rc = recordRollCall(rollcallBoard(dayISO), hc, crewAll);
  for (const x of rc.partCheck) {
    if (!x.ok && x.cut > 0) await raiseBoardIssue({ kind: 'part_count_mismatch', part: Number(x.part), cut: x.cut, workers: x.workers });
  }
  if (rc.strangers.length) await raiseBoardIssue({ kind: 'unknown_names', names: rc.strangers.slice(0, 8) });
  // ★배치표 총원 중 자리를 못 찾아준 사람이 여럿이면 알린다 — 명단 한 덩이가 통째로 안 읽힌 것이다.
  //  몇 명 차이로는 안 알린다: 당번·배치 같은 역할은 가용/제외 경계에서 정상적으로 논다.
  if (rc.score && rc.score.alert) {
    await raiseBoardIssue({ kind: 'headcount_mismatch', gap: rc.score.gap,
      declared: rc.declared.total, counted: rc.score.counted.placed,
      misses: rc.score.misses.filter((l) => l.key !== '설명' && l.key !== '총원').slice(0, 4) });
  }
  return rc;
}

let _trophyBusy = false;
async function sweepTrophies({ notify = true } = {}) {
  if (!trophy.trophyOn()) return { checked: 0, notified: 0, locked: true };   // ★잠김: 판정도 알림도 없다
  if (_trophyBusy) return { checked: 0, notified: 0 };
  _trophyBusy = true;
  let checked = 0, notified = 0;
  try {
    for (const m of activeMembers()) {
      try {
        const r = trophy.sweep(m.id);
        checked++;
        if (r.first) { console.log(`[업적] 회원 ${m.id} 첫 판정 — ${r.backfilled}개 소급(알리지 않음)`); continue; }
        if (!notify || !r.fresh.length) continue;
        const msg = trophyNotice(r.fresh);
        if (!msg) continue;
        await broadcast({ ...msg, bypassQuiet: false }, m.id);
        notified++;
        console.log(`[업적] 회원 ${m.id} — ${r.fresh.map((e) => e.label || e.name).join(', ')}`);
      } catch (e) { console.error(`[업적] 회원 ${m.id} 판정 오류:`, e.message); }
    }
  } finally { _trophyBusy = false; }
  return { checked, notified };
}

// 현재 로그인한 회원 + 프로필 (앱 부팅 시 조회).
app.get('/api/me', (req, res) => {
  const base = { ok: true, solo: soloMode(), naverEnabled: naverConfigured(), googleEnabled: googleConfigured(),
    trophyOn: trophy.trophyOn() };
  if (!req.user) return res.json({ ...base, authed: false });
  recordVisit(req.user.id, { role: req.user.role, status: req.user.status }); // 방문(앱 오픈) 기록 — 10분 스로틀
  //  ★'처음 온 날'만 남긴다 — 몇 번 왔는지는 세지 않는다(업적은 자부심의 공간이지 감시 장부가 아니다).
  try { trophy.markFirst(req.user.id, 'app'); } catch { /* 업적은 앱을 멈추게 하지 않는다 */ }
  recordPresence(req.user.id); // 접속 상태(마지막 활동) 갱신
  const prof = getProfile(req.user.id) || {};
  const needsOnboarding = !prof.board_name;
  const pending = req.user.status !== 'active'; // 승인 대기/차단 → 프론트가 '승인 대기' 화면 표시
  res.json({ ...base, authed: true, pending, status: req.user.status,
    blockReason: req.user.status === 'disabled' ? (req.user.block_reason || 'other') : null,
    user: { id: req.user.id, role: req.user.role },
    profile: { boardName: prof.board_name, part: prof.part,
      caddieType: prof.caddie_type || (String(prof.part) === '3' ? 'part3' : 'house'),
      homeKm: prof.home_km, commuteMin: prof.commute_min, carNo: prof.car_no,
      workplace: prof.workplace, kmPerL: prof.km_per_l, stationId: prof.station_id, fuelEnabled: !!prof.fuel_enabled },
    prefs: getPrefs(req.user.id),
    needsOnboarding });
});
// 알림 설정 저장(앱 '설정' 화면) — 출발·티오프 미리 알림, 밤 알림 모아 받기, 근무 날 알림 문구.
//  보낸 값만 바꾼다. texts의 값이 null이면 그 알림은 기본 문구로 돌아간다.
app.post('/api/prefs', requireAuth, (req, res) => {
  const r = updatePrefs(req.user.id, req.body);
  if (!r.ok) return res.status(400).json(r);
  res.json(r);
});
// 접속 하트비트 — 앱이 열려 있는 동안 주기적으로 호출. 마지막 활동 시각만 갱신(운영 모니터의 접속중/나감 판별).
//  게이트 앞에 둬서 로그인만 돼 있으면(대기 회원 포함) 접속 상태가 잡힌다. 비로그인은 그냥 통과.
app.post('/api/ping', (req, res) => {
  if (req.user) {
    recordPresence(req.user.id, { leaving: !!req.query.leave }); // ?leave=1 → 앱 닫힘(즉시 나감)
    if (req.query.leave) { const ph = _phones.get(req.user.id); if (ph) ph.at = 0; }   // 화면을 내렸다 = 지금 보는 폰 아님
    else notePhone(req.user.id, req.body);
  }
  res.json({ ok: true, build: appBuild().id });
});
// 프로필 저장(온보딩·수정). 로그인 필수(솔로 모드에선 1번 회원).
app.post('/api/profile', requireAuth, (req, res) => {
  const b = req.body || {};
  const boardName = String(b.boardName || '').trim();
  if (!boardName) return res.status(400).json({ ok: false, error: '배치표에 뜨는 실명을 입력해주세요.' });
  // ★테스트캐디 — 가입 성공 애니메이션 확인 전용. 실제 가입·저장·승인·관리자알림·소급 없이 approved만 반환.
  //  계정은 role='test'로 격리(회원목록·활성회원·알림 제외) + 프로필 이름 비워 늘 초기화(온보딩 반복 가능).
  if (isTestCaddieName(boardName)) {
    markTestAccount(req.user.id);
    console.log(`🧪 [테스트캐디] #${req.user.id} 가입 애니메이션(미저장·미기록·초기화)`);
    return res.json({ ok: true, approved: true, test: true,
      profile: { boardName: '', part: '', caddieType: 'part3', homeKm: 0, commuteMin: 0, carNo: '' } });
  }
  // ★테스터 체험 — 실제 가입과 동일한 온보딩(이름·소요시간 입력)을 거치되, 명부 대조·이름 중복·관리자 알림·소급 없이
  //  입력값만 저장하고 항상 approved 반환(환영 연출로 진행). role='tester'라 실제 캐디/알림엔 안 섞인다.
  if (isTester(req.user)) {
    const ct = ['house', 'part3'].includes(String(b.caddieType)) ? String(b.caddieType) : 'part3';
    const pt = ct === 'part3' ? '3' : (['1', '2'].includes(String(b.part)) ? String(b.part) : '1');
    const prof = setProfile(req.user.id, {
      board_name: boardName, part: pt, caddie_type: ct, home_km: b.homeKm, commute_min: b.commuteMin, car_no: b.carNo,
    });
    return res.json({ ok: true, approved: true, boardName: prof.board_name,
      profile: { boardName: prof.board_name, part: prof.part, caddieType: prof.caddie_type, homeKm: prof.home_km, commuteMin: prof.commute_min, carNo: prof.car_no } });
  }
  const existing = getProfile(req.user.id) || {};
  // ★캐디 구분(하우스/3부). 없으면 기존값·part에서 유추. part는 호환 위해 유지: 3부→'3', 하우스→기존 1·2부(없으면 '1').
  const caddieType = ['house', 'part3'].includes(String(b.caddieType)) ? String(b.caddieType)
    : (existing.caddie_type || (String(existing.part) === '3' ? 'part3' : 'house'));
  const part = caddieType === 'part3' ? '3'
    : (['1', '2'].includes(String(b.part)) ? String(b.part) : (['1', '2'].includes(String(existing.part)) ? String(existing.part) : '1'));
  // 이름 유일 강제(부 무관) — 이미 가입된 이름이면 어느 부로 넣든 중복 차단(계정 2개로 알림 2번 방지).
  if (boardNameTaken(boardName, part, req.user.id)) {
    return res.status(409).json({ ok: false,
      error: `이미 등록된 이름이에요 (${boardName}). 본인 계정이라면 그 계정으로 로그인하세요. 동명이인이면 관리자에게 문의해주세요.` });
  }
  const prof = setProfile(req.user.id, {
    board_name: boardName, part, caddie_type: caddieType, home_km: b.homeKm, commute_min: b.commuteMin, car_no: b.carNo,
  });
  // ★자동 승인 게이트 — 현재 '가입 대기(pending)'인 신규가 명부(확정 캐디 사전)에 있으면 즉시 active + 관리자 알림.
  //  저장된 caddies.json 조회일 뿐(배치표 재판독 아님). 미매칭이면 pending 유지 → 프론트가 '대기' 안내.
  //  프로필 '수정'(이미 active)엔 걸리지 않음(pending 조건). 관리자는 알림 받고 모니터에서 사후 차단 가능.
  let approved = false;
  if (req.user.status === 'pending') {
    if (isKnownCaddie(boardName)) {
      setUserStatus(req.user.id, 'active');
      approved = true;
      console.log(`✅ [가입] #${req.user.id} ${boardName} 명부 매칭 → 자동 승인(active)`);
      let past = 0; try { past = yearwork.pastDays(boardName); } catch (e) { console.error('[전원 장부] 지난 날 세기:', e.message); }
      broadcastAdmins({ title: '새 캐디 가입', body: `${boardName}님이 명부 확인되어 자동 가입했습니다. ${past ? `지난 기록 ${past}일은 잠겨 있어요. 본인이 맞으면 운영 모니터 회원 카드에서 열어 주세요.` : '문제가 있으면 회원관리에서 차단해주세요.'}`, url: '/', bypassQuiet: false }).catch(() => {});
    } else {
      console.log(`⏳ [가입] #${req.user.id} ${boardName} 명부 미매칭 → 가입 대기(pending)`);
    }
  }
  // 가입/이름 변경 직후 현재 배치표를 즉시 소급 반영(백대기 중간 가입 등으로 상황판이 비는 빈틈 방지).
  backfillFromBoards(req.user.id, { name: prof.board_name, home: String(prof.part || '3'), commuteMin: Number(prof.commute_min) });
  try { yearwork.fillMembers({ only: req.user.id }); } catch (e) { console.error('[전원 장부] 가입 채우기:', e.message); }   // 이 이름을 쓰기 시작한 날을 적는다. 그 전 날들은 관리자가 확인해야 열린다
  res.json({ ok: true, approved, boardName: prof.board_name, profile: { boardName: prof.board_name, part: prof.part, caddieType: prof.caddie_type, homeKm: prof.home_km, commuteMin: prof.commute_min, carNo: prof.car_no } });
});

// 기기·알림 상태 텔레메트리 — iOS/안드 비율·설치·권한·구독을 회원별로 기록(최신 상태 유지).
app.post('/api/telemetry', requireAuth, (req, res) => {
  const b = req.body || {};
  const rec = loadJSON('telemetry.json', {}) || {};
  const prof = getProfile(req.user.id) || {};
  rec[req.user.id] = {
    name: prof.board_name || '', part: prof.part || '',
    platform: String(b.platform || '').slice(0, 16),
    standalone: !!b.standalone,
    perm: String(b.perm || '').slice(0, 16),
    subscribed: !!b.subscribed,
    browser: String(b.browser || '').slice(0, 16),
    ua: String(b.ua || '').slice(0, 200),
    updatedAt: Date.now(),
  };
  saveJSON('telemetry.json', rec);
  res.json({ ok: true });
});
// ── 화면 크기 점검 — 앱이 화면을 꽉 채우는지(12/9 아이폰 아래 빈 띠). 회원별 최신 1건 + 모자란 경우만 기록 파일에 ──
app.post('/api/screen-check', requireAuth, (req, res) => {
  const b = req.body || {};
  const num = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v) * 100) / 100 : null);
  const prof = getProfile(req.user.id) || {};
  const s = {
    uid: req.user.id, name: prof.board_name || '',
    platform: String(b.platform || '').slice(0, 16), ios: String(b.ios || '').slice(0, 8),
    standalone: !!b.standalone, portrait: !!b.portrait,
    screenW: num(b.screenW), screenH: num(b.screenH), innerW: num(b.innerW), innerH: num(b.innerH),
    vvH: num(b.vvH), bodyH: num(b.bodyH), docH: num(b.docH), dpr: num(b.dpr),
    safeTop: num(b.safeTop), safeBottom: num(b.safeBottom), ref: num(b.ref), gap: b.gap == null ? null : num(b.gap),
    at: Date.now(),
  };
  const all = loadJSON('screen-check.json', {}) || {};
  all[req.user.id] = s;
  saveJSON('screen-check.json', all);
  if (s.standalone && s.gap != null && Math.abs(s.gap) > 2) {
    try { fs.appendFileSync(path.join(DATA_DIR, 'screen-check.jsonl'), JSON.stringify(s) + '\n'); } catch { /* 기록 실패 무시 */ }
  }
  res.json({ ok: true });
});

// ── API 인증 게이트 ──
//  회원제(SOLO_MODE=0)에서 비로그인 요청이 데이터에 접근하지 못하게 차단(남의 데이터 노출 방지).
//  ★솔로 모드에선 req.user 가 항상 1번 회원이라 게이트는 열려 있음 → 지금 동작 무변화.
//  공개 엔드포인트(설정키·헬스·카톡 인그레스·인증 자체)는 통과.
//  ★/duty — 자동 판독 전까지 관리자가 토큰으로 당번·벌당을 넣는 경로(핸들러 안에서 관리자/토큰을 직접 검사).
// ★/work-income — 바깥 회계 앱이 부르는 창구. 세션 쿠키가 아니라 전용 열쇠로
//  핸들러 안에서 스스로 인증한다(쿠키는 SameSite=Lax라 다른 출처에서 안 실린다).
//  열쇠 발급/회수(/work-income/token)는 이 목록 밖이라 로그인이 있어야 한다 — 그게 맞다.
const OPEN_API = ['/config', '/health', '/ingest', '/ingest-image', '/ingest-provisional', '/ingest-phone-photo', '/simulate', '/auth', '/me', '/logout', '/duty'];
app.use('/api', (req, res, next) => {
  const p = req.path;
  // ★정확히 이 한 경로만 열린다 — OPEN_API에 넣으면 startsWith 때문에
  //  /work-income/token(열쇠 발급)까지 같이 열린다. 발급은 로그인한 사람만 할 수 있어야 한다.
  //  조회(GET /work-income)는 세션이 아니라 전용 열쇠로 핸들러 안에서 스스로 인증한다.
  //  조회 두 곳(수입·지출)만 목록에 둔다 — 여기에 '/work-income/'을 넣으면 발급까지 열린다.
  if (p === '/work-income' || p === '/work-income/expenses') return next();
  if (OPEN_API.some((o) => p === o || p.startsWith(o + '/'))) return next();
  if (!req.user) return res.status(401).json({ error: '로그인이 필요합니다', loginUrl: '/api/auth/google' });
  // ★가입 승인 대기(pending)·차단(disabled) 회원은 데이터·기능 엔드포인트 전면 차단(외부인 배제).
  //  온보딩용 /me·/profile 은 이 게이트 앞(위)에 등록돼 있어 통과 — 이름 입력·상태 조회는 가능.
  if (req.user.status !== 'active') {
    // ★승인 대기(pending) 회원은 '알림 구독'만 허용 — 승인되는 순간 그 폰으로 알림이 가게 하기 위함.
    //  (데이터·기능은 계속 차단. 구독 정보는 회원 id에 묶여 저장되고, 승인 전엔 아무 알림도 발송되지 않음.)
    if (req.user.status === 'pending' && p === '/subscribe') return next();
    return res.status(403).json({ error: '가입 승인 대기 중입니다. 관리자 확인 후 이용할 수 있어요.', pending: true });
  }
  next();
});

const didiInterpreter=createInterpreter();
let receiptReaders=0;
const agentIdle=()=>!mainReadActive()&&!_auditBusy&&!recheckBusy&&!receiptReaders;
app.get('/api/admin/clip-review',requireAdmin,reviewGate.status);
app.post('/api/admin/clip-review',requireAdmin,reviewGate.change);
registerNews(app, { requireAuth, requireAdmin, clipWriter, follows:clipFollows(didiDB), localIdle:agentIdle, idle: () => agentIdle() && claudeBudgetLeft() >= 10,
  ready: () => broadcastOps({ bypassQuiet:false, title: '캐디 뉴스', body: '검토할 새 초안이 있어요.', url: '/?news=1', level: 'normal' }) });
registerWorkRules(app, {dataDir: DATA_DIR, requireAuth, latestSnapshot,
  localPlan:input=>didiInterpreter.rules(input,agentIdle),memberNames:()=>activeMembers().map(m=>m.board_name)});

// 프로젝트 허브(다른 AI·사람 공유용 단일 진실 소스) — 마크다운 원문 서빙.
//  https://…/project/PROJECT.md 등으로 브라우징 되는 AI가 링크만으로 열람.
app.use('/project', express.static(path.join(ROOT_DIR, 'hub'), {
  setHeaders: (res, p) => { if (p.endsWith('.md')) res.setHeader('Content-Type', 'text/markdown; charset=utf-8'); },
}));
app.get('/project', (req, res) => res.redirect('/project/PROJECT.md'));

// PWA 가 구독할 때 필요한 공개키
app.get('/api/config', (req, res) => {
  res.json({ vapidPublicKey: process.env.VAPID_PUBLIC_KEY });
});

// 폰에서 '알림 켜기' 누르면 이 구독 정보가 저장됨
app.post('/api/subscribe', (req, res) => {
  if (!req.body?.endpoint) return res.status(400).json({ error: '잘못된 구독 정보' });
  addSubscription(req.body, req.user?.id || 1);
  res.json({ ok: true });
});

// 앱 화면에 보여줄 최근 감지 목록 (오래된 소식은 자동 제외 — 항상 최근만 깔끔하게).
app.get('/api/recent', (req, res) => {
  res.json(freshFeed(loadUserJSON(req.user?.id || 1, 'recent.json', [])));
});

// 일일 근무 일지 (근무/스페어/휴무 하루하루 기록): ?year=2026&month=7
app.get('/api/journal', (req, res) => {
  const year = req.query.year ? Number(req.query.year) : undefined;
  const month = req.query.month ? Number(req.query.month) : undefined;
  const uid = req.user?.id || 1;
  const days = journal.listJournal({ year, month }, uid).map((d) => {
    // ★근무 판정은 서버가 한 번만 한다 — 화면이 제각기 세면 또 갈라진다(일지 30일 · 정산 29일).
    const f = { work: wd.isWorkDay(d), settled: wd.isWorkDone(d), upcoming: wd.isUpcomingWork(d), payable: wd.isPayable(d) };
    // ★유효 부 조합(정산과 동일 소스) + 수동보정 여부를 얹어 일지가 조합·탕수를 표시/수정하게 함.
    if (!f.work) return { ...d, ...f };
    const eff = ledger.effPartsFor(d.date, uid) || ['3'];
    return { ...d, ...f, effParts: eff, partsOverride: ledger.hasDayPartsOverride(d.date, uid) };
  }).map((d) => (danbuPartOn(d.date) ? { ...d, danbu: true } : d));   // ★단부제 날 = 화면에 '단부제'
  const sum = journal.summary({ year, month }, uid);
  sum.work = days.filter((x) => x.settled).length;        // 근무 확정(마친 근무)
  sum.upcomingWork = days.filter((x) => x.upcoming).length; // 아직 안 한 근무 — 같이 세지 않고 따로 알린다
  // 통째 휴장인 날 — 기록이 없어도 달력에 '휴장'으로. 본인 휴무 수에는 안 섞는다.
  const closed = year ? closedDaysIn(month ? `${year}-${String(month).padStart(2, '0')}` : `${year}-`) : [];
  // 내가 서던 부가 모두 휴장이 된 날도 '휴무'가 아니라 '휴장'
  for (const x of days) { const ps = Object.keys(x.rounds || {}); if (x.kind === 'off' && ps.length && ps.every((p) => isPartClosed(x.date, p)) && !closed.includes(x.date)) closed.push(x.date); }
  sum.off = Math.max(0, sum.off - days.filter((x) => closed.includes(x.date) && x.kind === 'off' && (!x.offType || x.offType === 'off') && !x.excluded && !x.userKind).length);
  res.json({ ok: true, days, summary: sum, closed });
});

// 일일 근무 일지 수동 보정 — 그날 분류 직접 지정(근무/스페어/휴무/휴가/순번 제외, 또는 auto 복귀).
app.post('/api/journal/kind', (req, res) => {
  const { date, kind } = req.body || {};
  const uid = req.user?.id || 1;
  const day = journal.setDayKind(date, kind, uid);
  res.json({ ok: true, day });
});
// 그날의 당번·벌당 지정(일지 수동 보정) — kind 빈값이면 해제. 순번 근무 상태는 안 건드린다.
app.post('/api/journal/duty', (req, res) => {
  const { date, kind, part } = req.body || {};
  const uid = req.user?.id || 1;
  const k = String(kind || '').trim();
  if (k && !dutyMod.DUTY_KINDS.includes(k)) return res.status(400).json({ error: '종류는 당번 또는 벌당' });
  const day = journal.setDayDuty(date, k ? { kind: k, part } : null, uid);
  // 히어로용 duty 저장소도 함께 맞춘다(일지에서 고쳤는데 홈은 그대로이던 어긋남 방지).
  //  ★예전엔 '오늘'일 때만 맞췄다 — 저장소가 하루치뿐이라 어쩔 수 없었다. 이제 날짜별이라 앞날도 그대로 들어간다.
  if (date) dutyMod.saveDuty(uid, date, k, part || '', 'admin');
  res.json({ ok: true, day });
});
// 그날의 한 줄 메모·기분(mood) 저장 — 근무 상태는 안 건드리고 memo/mood만 병합(비파괴적).
app.post('/api/journal/note', (req, res) => {
  const { date, memo, mood } = req.body || {};
  const uid = req.user?.id || 1;
  const day = journal.setDayNote(date, { memo, mood }, uid);
  res.json({ ok: true, day });
});
// 일일 근무 일지 기록 삭제(캘린더에서 잘못 넣은 날 제거) — 정산 부(部) 보정도 함께 클리어.
app.post('/api/journal/remove', (req, res) => {
  const { date } = req.body || {};
  const uid = req.user?.id || 1;
  const ok = journal.removeDay(date, uid);
  if (ok) yearwork.noteRemoved(date, uid);   // 지운 날을 전원 장부가 다시 채우지 않게
  ledger.setDayParts(date, [], uid);
  res.json({ ok });
});

// ══ 신청(휴무·휴가·병가·54·1,3·2,3) ══════════════════════════════
//  ★장부는 경기과 배치표 프로그램에 있다. 앱은 캐디 대신 두드리기만 한다(dayoffreq.mjs).
//   이름은 여기서 붙인다 — 폰이 적어 보낸 이름은 한 번도 쓰지 않는다.
const myBoardName = (req) => String((getProfile(req.user.id) || {}).board_name || '').trim();

// 내 신청 + 이 달 재료. 신청 기능이 아직 안 이어졌으면 ready:false 로 조용히 알린다.
app.get('/api/request', requireAuth, async (req, res) => {
  if (!reqReady()) return res.json({ ok: true, ready: false, list: [] });
  const name = myBoardName(req);
  if (!name) return res.json({ ok: true, ready: false, list: [], needName: true });
  const r = await listMine(name, req.query.month);
  const ym = String(req.query.month || todayISOKST().slice(0, 7)).replace(/\D/g, '').slice(0, 6);
  res.status(r.ok ? 200 : 502).json({ ...r, ready: true, closed: closedDaysIn(`${ym.slice(0, 4)}-${ym.slice(4, 6)}`).map((x) => x.replace(/-/g, '')) });
});

// ★담은 것을 통째로 받는다(items). 옛 꼴(date·kind 하나)도 그대로 받는다 —
//  폰이 새 화면으로 다 갈아타기 전에도 옛 앱이 계속 돌아야 한다.
app.post('/api/request', requireAuth, async (req, res) => {
  const name = myBoardName(req);
  const { items, date, kind, why } = req.body || {};
  const r = await addMine(name, { items, date, kind, why });
  if (r.ok) console.log(`📝 [신청] ${name} · ${(r.recs || [r.rec]).map((x) => `${x.kind} ${x.date}`).join(' · ')}`);
  res.status(r.ok ? 200 : 400).json(r);
});

app.post('/api/request/cancel', requireAuth, async (req, res) => {
  const name = myBoardName(req);
  const r = await cancelMine(name, (req.body || {}).id);
  res.status(r.ok ? 200 : 400).json(r);
});

// 관리자 전용 알림 — 이제 '운영 통로'(push.mjs broadcastOps)로 나간다.
//  ★받는 사람은 전과 같다(관리자뿐). 달라진 건 장부와 대기열이다:
//   운영 알림이 회원 알림 장부(sent-push.jsonl)에 섞이면 모니터의 회원 피드가 잡음으로 덮이고,
//   발송 관문의 '오늘 이미 N건 보냄'도 그 숫자를 세서 관리자가 자기 회원 알림을 못 본다.
//  ★bypassQuiet 기본값은 부르는 쪽이 정한다 — 급한 것(판독 손상)은 밤에도, 아닌 것(쿠키 만료)은 아침에.
const broadcastAdmins = (msg) => broadcastOps(msg);

// 테스트용(관리자 전용): 관리자 폰으로 알림 한 번 쏴보기
app.post('/api/test', requireAdmin, async (req, res) => {
  await broadcastAdmins({ title: '테스트 알림', body: '알림이 정상 작동합니다.', url: '/' });
  res.json({ ok: true });
});

// ── 인턴 티오프(관리자 전용) — 자동 판독(노란 칸)이 놓치면 손으로 지정한다 ──────────
//  인턴은 티오프 칸을 차지하되 정규 순번을 안 먹는다. 하나만 틀려도 그 뒤 전원의 티오프가 밀린다.
//  ★수동이 자동을 이긴다(관리자는 원본을 보고 있다). 빈 배열 저장 = '인턴 없음'을 명시한 것.
function _autoInternTees(dateKey, part = '3') {
  // 그 날짜 그 부의 배치표 판독이 잡은 노란 칸 — 수동 지정이 없을 때의 기본값이자, 편집 화면의 출발점.
  //  ★부마다 티오프표가 따로다. 3부는 lastboard, 1·2부는 board-parts-store에 있다.
  // ★한 문(12/8) — 모니터의 같은 함수와 같은 규칙(그 날짜 배치표가 아니면 빈 목록).
  try {
    const b = readPart(part);
    if (!b) return [];
    const iso = String(b.targetISO || '').replace(/\D/g, '').slice(0, 8);
    if (iso && iso !== dateKey) return [];
    return b.internTees;
  } catch { /* noop */ }
  return [];
}
app.get('/api/admin/intern-tees', requireAdmin, (req, res) => {
  const date = String(req.query.date || '').replace(/\D/g, '').slice(0, 8);
  const part = String(req.query.part || '3');
  if (!date) return res.status(400).json({ ok: false, error: 'date(YYYYMMDD) 필요' });
  if (!['1', '2', '3'].includes(part)) return res.status(400).json({ ok: false, error: 'part는 1·2·3 중 하나' });
  const auto = _autoInternTees(date, part);
  const man = internManualFor(date, part);
  res.json({ ok: true, date, part, auto, manual: man ? man.tees : null, effective: internTeesFor(date, auto, part),
    source: man ? '수동' : '자동', at: man?.at || 0, by: man?.by || '' });
});
app.post('/api/admin/intern-tees', requireAdmin, async (req, res) => {
  const date = String(req.body?.date || '').replace(/\D/g, '').slice(0, 8);
  const part = String(req.body?.part || '3');
  if (!date) return res.status(400).json({ ok: false, error: 'date(YYYYMMDD) 필요' });
  if (!['1', '2', '3'].includes(part)) return res.status(400).json({ ok: false, error: 'part는 1·2·3 중 하나' });
  const by = String(req.user?.name || req.user?.id || '관리자');
  const sigOf = (a) => (a || []).map((t) => t.time + '|' + t.course).sort().join(' ');
  const before = sigOf(internTeesFor(date, _autoInternTees(date, part), part));
  try {
    if (req.body?.clear) { clearInternTees(date, by, part); }
    else if (req.body?.toggle) {
      const { time, course } = req.body.toggle;
      toggleInternTee(date, time, course, _autoInternTees(date, part), { by, part });
    } else if (Array.isArray(req.body?.tees)) {
      setInternTees(date, req.body.tees, { by, part, note: String(req.body?.note || '') });
    } else return res.status(400).json({ ok: false, error: 'tees[] 또는 toggle{time,course} 또는 clear:true 필요' });
  } catch (e) { return res.status(400).json({ ok: false, error: e.message }); }
  const auto = _autoInternTees(date, part);
  const man = internManualFor(date, part);
  const eff = internTeesFor(date, auto, part);
  // ★인턴이 실제로 달라졌으면 그 부 회원 카드를 다시 센다.
  //  예전엔 저장만 하고 끝났다 — 관리자가 인턴을 고쳐도 회원 판정은 옛 인턴 수로 굳어 있었다.
  //  (카드의 티오프 자체는 사진의 teeGrid에서 온다. 여기서 달라지는 건 근무선 산출의 마지막 보루
  //   'N팀 − 인턴수'와, 그 값을 읽는 대조판·카카오 계산이다.)
  let recomputed = 0;
  const changed = before !== sigOf(eff);
  if (changed) {
    try { recomputed = await recomputeInternPart(part, date, eff, { by }); }
    catch (e) { console.error('[인턴] 재계산 오류:', e.message); }
  }
  res.json({ ok: true, date, part, auto, manual: man ? man.tees : null, effective: eff,
    source: man ? '수동' : '자동', changed, recomputed });
});

// 인턴이 달라진 그 부의 회원 카드를 다시 센다 — 저장소의 인턴 값을 고치고 회원별로 재판정한다.
//  ★알림은 보내지 않는다(noPush). 인턴 정정은 사람이 배치표를 다시 본 결과지 새 사건이 아니다.
async function recomputeInternPart(part, dateKey, effTees, { by = '' } = {}) {
  const p = String(part);
  const tees = (effTees || []).map((t) => ({ time: t.time, course: t.course }));
  let vp = null, dateLabel = '';
  if (p === '3') {
    const lb = loadJSON('lastboard.json', {}) || {};
    const v = lb.rawVerdict;
    if (!v || keyFromLabel(v.dateLabel || lb.dateLabel || '') !== dateKey) return 0;   // 다른 날 배치표 — 손대지 않는다
    v.internTees = tees; v.internCount = tees.length;
    try { saveJSON('lastboard.json', lb); } catch (e) { console.error('[인턴] lastboard 저장 실패:', e.message); }
    vp = v; dateLabel = v.dateLabel || lb.dateLabel || '';
  } else {
    const bp = loadBoardPartsStore();
    const d = bp && bp.parts && bp.parts[p];
    if (!d) return 0;
    const iso = String(d._targetISO || bp.targetISO || '').replace(/\D/g, '').slice(0, 8);
    if (iso && iso !== dateKey) return 0;
    d.internTees = tees; d.internCount = tees.length;
    try { saveBoardPartsStore(bp); } catch (e) { console.error('[인턴] store 저장 실패:', e.message); }
    dateLabel = d.dateLabel || bp.dateLabel || '';
    vp = { part: p, category: '배치표', relevant: true, rosterReliable: !!d.rosterReliable,
      dateLabel, part3Roster: (d.roster || []).slice(),
      teeGrid: Array.isArray(d.teeGrid) ? d.teeGrid.slice() : [],
      teeTimes: Array.isArray(d.teeTimes) ? d.teeTimes.slice() : [],
      teamCount: Number(d.teamCount) || 0,
      cutoffPosition: Number(d.cutLine || d.cutoffPosition) || 0,
      cutoffName: d.cutoffName || '', internTees: tees, internCount: tees.length,
      crewDuty: { ...(d.crewDuty || {}) } };
    vp = untilVerdict(vp, String(d._targetISO || ''), p);
  }
  const pseudo = { id: 'intern-' + dateKey + '-' + p + '-' + Date.now(),
    subject: p + '부 인턴 정정(' + (by || '관리자') + ')', text: '', writeDate: Date.now(), images: [] };
  const win = partWindow(p);
  let n = 0;
  for (const m of activeMembers()) {
    try {
      const mp = { name: m.board_name, part: p, commuteMin: Number(m.commute_min), teeMin: win.min, teeMax: win.max };
      const mo = interpretForMember(pseudo, JSON.parse(JSON.stringify(vp)), mp, loadToday(m.id, p));
      // ★부 사이 이동으로 짧아진 명단은 오독이 아니다 — 표식이 없으면 프레임보호가 옛 명단을 지켜
      //  순번만 바뀌고 카드 속 명단은 옛것으로 남는다(12/7 2부 맨 앞 정민철).
      if (mo.rawVerdict && by === '1부 이동') { mo.rawVerdict._relAdjusted = true; mo.rawVerdict.rosterReliable = true; }
      await processMemberRound(m.id, { ...mp, home: String(m.part || '3') }, mo, pseudo, { noPush: true, crewDuty: vp.crewDuty });   // ★모든 부 같은 절차(12/9)
      n++;
    } catch (e) { console.error('[인턴] ' + p + '부 회원 ' + m.id + ' 재계산 오류:', e.message); }
  }
  console.log('🟡 [인턴] ' + dateKey + ' ' + p + '부 ' + tees.length + '칸으로 재계산 — 회원 ' + n + '명 (알림 없음)');
  try { reconcileCrossPartConsistency(dateLabel); } catch { /* 무해 */ }
  return n;
}

// ── 회원 관리(관리자 전용) — 외부인 배제: 신규 가입은 pending, 관리자가 승인해야 active ──
app.get('/api/admin/members', requireAdmin, (req, res) => {
  res.json({ ok: true, members: listMembersForAdmin() });
});
app.post('/api/admin/user-status', requireAdmin, (req, res) => {
  const id = Number(req.body?.id);
  const status = String(req.body?.status || '');
  const reason = String(req.body?.reason || '') || null;   // 차단 사유(roster|other)
  if (!id || !['active', 'pending', 'disabled'].includes(status)) return res.status(400).json({ ok: false, error: 'id·status(active|pending|disabled) 필요' });
  if (id === req.user.id) return res.status(400).json({ ok: false, error: '본인 계정 상태는 바꿀 수 없어요.' });
  const u = setUserStatus(id, status, reason);
  if (!u) return res.status(404).json({ ok: false, error: '회원을 찾을 수 없어요.' });
  console.log(`👤 [admin] 회원 #${id} 상태 → ${status}${status === 'disabled' ? `(${u.block_reason})` : ''} (by #${req.user.id})`);
  res.json({ ok: true, id, status, blockReason: u.block_reason || null });
});

// 외부 메시지 수신(카톡 단톡방 등) → 카페 글과 동일한 judge 파이프라인으로 처리.
//  폰의 알림 포워더(MacroDroid/Tasker/커스텀앱)가 단톡방 메시지를 여기로 POST 한다.
//  보안: 공개 URL이므로 INGEST_TOKEN(.env) 이 있으면 x-token 헤더/쿼리로 검사(위조 방지).
// ★소스간 신선도 경보 — 카톡의 '더 새 배치표 사진'을 (읽진 못해도) 감지해 낡음 표식.
//  현재 배치표(lastboard.at)보다 나중 사진일 때만. 5분내 중복 억제. 감시 클로드가 anomaly를 잡아 관리자 알림.
//  data/board-stale.json = { since, source, boardAt, note } — 카페 새 배치표 처리 시 rememberBoard가 해제.
function flagStaleBoardPhoto(src) {
  try {
    const now = Date.now();
    // ★한 문(12/8) — '현재 배치표' = 어느 부든 가장 최근에 기록된 배치표(예전엔 3부 기록 시각만 봤다).
    const boardAt = Math.max(0, ...Object.values(readParts()).map((b) => Number(b.boardAt) || 0));
    if (boardAt && now <= boardAt) return;                         // 사진이 현재 배치표보다 이전이면 무시
    const prev = loadJSON('board-stale.json', null);
    if (prev && prev.since && now - prev.since < 5 * 60 * 1000) return; // 중복 경보 억제(5분)
    const rec = { since: now, source: String(src || ''), boardAt, note: '카톡에 더 새 배치표 사진 — 카톡 알림엔 이미지가 없어 판독 불가, 수동 확인(ingest-image) 필요' };
    saveJSON('board-stale.json', rec);
    appendJSONL('dayboard-anomaly.jsonl', { at: now, kind: 'stale_board_kakao_photo', source: rec.source, boardAt, note: rec.note });
    const ago = boardAt ? `${Math.round((now - boardAt) / 60000)}분 뒤` : '(현 배치표 없음)';
    console.warn(`⚠️ [신선도] 카톡(${rec.source})에 현재 배치표보다 ${ago} 새 사진 감지 — 이미지 없어 판독불가, 낡음 경보(수동 확인 필요)`);
  } catch (e) { console.error('[신선도 경보]', e.message); }
}

async function handleIngest(req, res) {
  const b = req.body || {};
  const q = req.query || {};
  const text = String(b.text || q.text || '').trim();
  const token = req.get('x-token') || q.token || b.token;
  console.log(`💬 [ingest] 수신됨: text="${text.slice(0, 30)}"(${text.length}자) token=${token ? '있음' : '없음'} room=${b.room || q.room || '-'}`);
  // ★브릿지(카톡 포워더) 정체 파악용 — 이 앱이 사진 파일도 보낼 수 있는지 판단하려면 뭔지 알아야 한다.
  //  다음 인입의 User-Agent + 바디 키를 남겨 어떤 포워더인지 식별(1회 진단용, 사진 첨부 여부도 함께 확인).
  try {
    const ua = req.get('user-agent') || '(없음)';
    const bodyKeys = Object.keys(b || {}).join(',') || '(빈바디)';
    const hasImageLike = !!(b.image || b.img || b.photo || b.picture || b.attachment || b.media || b.base64 || b.file);
    console.log(`🔎 [브릿지식별] UA="${ua}" | body키=[${bodyKeys}] | 이미지필드=${hasImageLike ? '있음(!)' : '없음'}`);
  } catch { /* noop */ }
  if (!text) return res.status(400).json({ error: 'text 필요 (알림 내용이 비어있음)' });
  if (process.env.INGEST_TOKEN && token !== process.env.INGEST_TOKEN) {
    return res.status(401).json({ error: '인증 실패' });
  }
  const source = b.source || q.source || '카톡';
  const roomName = b.room || q.room || '';
  const sender = b.sender || q.sender || '';
  // ★소스간 신선도 감지(사장님 지적) — 배치표 작성자(정용만 등)/주임이 카톡에 '사진'을 올렸는데, 그 시각이
  //  현재 배치표(카페 최신)보다 나중이면 = '더 새 배치표가 카톡에 올라왔다'는 강한 신호. 카톡 알림엔 이미지가
  //  없어 판독은 못 하지만, 옛 배치표를 조용히 최신인 양 두지 않고 '낡음' 경보를 남긴다(감시 클로드→관리자).
  //  필터(화이트리스트/일정단서)로 버려지기 '전에' 신호를 살린다. 카페에 같은 배치표가 뜨면 rememberBoard가 해제.
  if (/사진(을)?\s*보냈습니다|^\s*사진\s*$/.test(text) && (isScheduleWriter(sender) || isScheduleWriter(roomName) || /주임|번호표/.test(`${roomName} ${sender}`))) {
    flagStaleBoardPhoto(roomName || sender);
    try { saveJSON('ga-photo-hint.json', { at: Date.now(), from: String(roomName || sender).slice(0, 30) }); } catch { /* noop */ }   // 휴대폰 원본 가배치 사진의 문(아래 ingest-phone-photo) — 재시작해도 남게 파일로
  }
  // ★가배치 예고는 화이트리스트보다 먼저 잡는다 — 이건 '누가 말했나'보다 '말이 나왔나'가 중요하다.
  //  놓치면 참고용 배치표가 정본을 덮는다. 발신자 필터에 걸려 버려지기 전에 신호부터 살린다.
  try { noteProvisional(text, { source: `카톡${roomName ? `·${roomName}` : ''}`, id: String(q.id || '') }); } catch { /* noop */ }
  // ★휴장도 화이트리스트보다 먼저(12/10) — 경기과 류동기 대리님의 "1부 휴장입니다"가 '받을 사람 목록 밖'으로 버려졌다.
  //  11/22 "금일 3부 휴장입니다."(허웅진)도 같은 길로 샜다. 휴장 말은 누가 했든 잡는다(묻는 말·정기 휴장 안내는 closure.mjs가 거른다).
  //  같은 말이 아래 notifyForArticle에서 또 보여도 이미 기록된 것은 바뀜 없음으로 지나간다.
  try {
    const cfull = { id: `ingest-${q.id || Date.now()}`, subject: '', text, menuName: '카톡', writeDate: Date.now() };
    const ch = noteClosures(cfull, `카톡${roomName ? `·${roomName}` : ''}`);
    if (ch.length) await applyClosures(ch, cfull);
  } catch (e) { console.error('[휴장] 오류:', e.message); }
  // 카톡 그룹 알림은 제목({not_title})에 '방 이름'이 아니라 '보낸 사람'이 담겨 오므로
  // 방 이름으로 거를 수 없다 → 내용 기반 판독기(judge)가 3부 관련성으로 거른다(무관 메시지는 피드에만·숨김).
  // (선택) ALLOWED_SENDERS 를 설정하면 그 발신자만 통과시키는 화이트리스트로 동작(사생활 강화).
  const allowSenders = (process.env.ALLOWED_SENDERS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (allowSenders.length && !allowSenders.some((a) => `${roomName} ${sender}`.includes(a))) {
    console.log(`💬 [ingest] 발신자 '${roomName || sender}' 화이트리스트 밖 → 무시`);
    return res.json({ ok: true, skipped: true, reason: 'sender_not_allowed' });
  }
  const room = roomName ? ` · ${roomName}` : '';
  const pseudo = {
    id: `ingest-${req.query.id || Date.now()}`,
    subject: `[${source}${room}] ${text.slice(0, 40)}`,
    text, writer: sender, menuId: '', menuName: source,
    images: [], writeDate: '', url: '/',
  };
  // ★잡담/사진/광고 사전 필터: 일정 단서가 전혀 없으면 Gemini 호출 없이 '완전 무시'.
  //  (개인정보 보호: 카톡 잡담·개인 메시지·광고는 소식 피드에 남기지 않는다. Gemini도 생략)
  if (!scheduleHint(text)) {
    console.log(`💬 [ingest] 일정 단서 없음 → 무시(피드에도 안 남김): "${text.slice(0, 25)}"`);
    return res.json({ ok: true, skipped: true, reason: 'no_schedule_hint' });
  }
  try {
    const out = await notifyForArticle(pseudo, {}, {});
    res.json({ ok: true, pushed: !!out.pushed, push: out.push, body: out.body });
    // ★섀도우: 범용 변경셋 추출(순번교환·당추·휴무·티오프변경까지) — 로그만, 회원/칠판 무영향.
    //  모니터에서 현 정규식 판독과 대조해 검증되면 칠판 이벤트로 스위치. 응답 후 비동기(응답 지연 없음).
    shadowChangeSet(pseudo, text, out).catch(() => {});
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

// 섀도우 변경셋 추출 — 관련 구두 메시지에 한해 클로드로 구조화, changeset-shadow.jsonl 에 기록(대조용).
async function shadowChangeSet(pseudo, text, out) {
  try {
    const lb = loadJSON('lastboard.json', null);
    const roster = lb?.rawVerdict?.part3Roster || [];
    const cs = await extractChangeSet(text, { roster });
    if (!cs) return;
    const rvSig = { teamCount: out?.rawVerdict?.teamCount || 0, cutoffPosition: out?.rawVerdict?.cutoffPosition || 0, relevant: !!out?.relevant };
    appendJSONL('changeset-shadow.jsonl', {
      at: Date.now(), text: String(text).slice(0, 200), articleId: pseudo.id,
      changeset: cs, hasContent: changeSetHasContent(cs), regex: rvSig,
    });
    if (changeSetHasContent(cs)) {
      const parts = [];
      if (cs.cut) parts.push(`컷${cs.cut}`);
      if (cs.swaps?.length) parts.push(`교환${cs.swaps.length}`);
      if (cs.adds?.length) parts.push(`당추${cs.adds.length}`);
      if (cs.duties?.length) parts.push(`근태${cs.duties.length}`);
      if (cs.tees?.length) parts.push(`티오프${cs.tees.length}`);
      console.log(`🧪 [변경셋 섀도우] "${String(text).slice(0, 24)}" → ${parts.join(' ')}`);
    }
  } catch (e) { console.error('[변경셋 섀도우]', e.message); }
}
app.post('/api/ingest', handleIngest);
app.get('/api/ingest', handleIngest); // 폰 브라우저·간단 포워더용(쿼리 파라미터로도 수신)

// 라이브 테스트용: 특정 글을 실제로 분석해서 폰으로 푸시 (?id=26231)
app.post('/api/simulate', async (req, res) => {
  const id = req.body?.id || req.query.id;
  if (!id) return res.status(400).json({ error: 'id 필요 (예: /api/simulate?id=26231)' });
  // 인증: 로그인 세션(관리자) 또는 INGEST_TOKEN(자동화·관리자 재처리 트리거). /api/ingest와 동일 보안.
  const token = req.get('x-token') || req.query.token || req.body?.token;
  if (!req.user && process.env.INGEST_TOKEN && token !== process.env.INGEST_TOKEN) {
    return res.status(401).json({ error: '인증 실패(로그인 또는 토큰 필요)' });
  }
  // ★nopush=1 : 상태·상황판·검수·저널은 모두 갱신하되 회원 기기 발송만 억제(관리자 재판독/대시보드 새로고침).
  //  minor=1 : 이 재판독 동안에만 1·2부 회원 처리도 수행(today1/2 갱신) — MINOR_PART_PUSH env와 무관하게 강제.
  const noPush = ['1', 'true', 'yes'].includes(String(req.query.nopush || req.body?.nopush || '').toLowerCase());
  const minorOverride = ['1', 'true', 'yes'].includes(String(req.query.minor || req.body?.minor || '').toLowerCase());
  try {
    const full = await fetchArticle(id);
    const out = await notifyForArticle(full, { hits: [], priority: 'high' }, { force: true, noPush, minorOverride });
    res.json({ ok: true, writer: full.writer, menuId: full.menuId, menuName: full.menuName, ...out });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ★카톡/업로드 배치표 '이미지' 인그레스 — 네이버 폴링 밖(카톡 이미지 등)에서 온 배치표를 서버가 직접 판독·반영.
//  근본 공백 해소: 카톡 인그레스가 텍스트만 받아 이미지 배치표(조하빈 티오프 등)를 못 읽던 문제.
//  자동적용+사후검수: 기존 오케스트레이터(notifyForArticle) 재사용 → 프레임보호·검수·푸시·저널 전부 그대로.
//  인증: 로그인(관리자) 또는 INGEST_TOKEN. body: { image: dataURL|base64, source?, comments?[], subject?, nopush? }
//
// ── 같은 그림 재판독 차단(이미지 지문) ──────────────────────────────────────────
// 카톡 자동캡처는 화면이 안 바뀌어도 같은 사진을 주기적으로 다시 보낸다.
// 실측(2026-08-16): 들어온 10장 중 8장이 바이트까지 동일한 파일(10:11~12:03, 645,070B 9회).
// 한 장 판독이 ~30콜이라 이 중복만으로 일일 캡(150)을 두 배 넘겨 태웠고, 정작 저녁 정본
// 배치표는 '예산 부족(0<6) → 재시도 중단' + '캡 도달 — 열경계 스킵'으로 반쪽 판독이 됐다.
// 즉 중복 재판독이 우리가 쫓던 판독 오류의 원인 중 하나였다.
// 진짜 바뀐 배치표는 바이트가 달라져 그대로 통과한다 — '같은 그림'과 '바뀐 그림'은 스스로 갈린다.
const INGEST_SEEN_FILE = 'ingest-image-seen.json';
const INGEST_SEEN_TTL = 18 * 3600 * 1000; // 배치표는 하루살이 — 다음 날 같은 그림이면 다시 읽는다
const INGEST_SEEN_MAX_TRY = 2;            // 지난 판독이 실패였으면 딱 한 번 더 준다(복구 경로 보존)
function ingestSeenAll() {
  const all = loadJSON(INGEST_SEEN_FILE, {}) || {};
  const cut = Date.now() - INGEST_SEEN_TTL;
  let dirty = false;
  for (const [k, v] of Object.entries(all)) if (!v || (v.at || 0) < cut) { delete all[k]; dirty = true; }
  if (dirty) saveJSON(INGEST_SEEN_FILE, all);
  return all;
}
// 이 그림을 또 읽어야 하나? — 성공 판독이 있으면 안 읽는다. 실패였으면 한 번은 더 준다.
function ingestSeenBlocker(hash) {
  const rec = ingestSeenAll()[hash];
  if (!rec) return null;
  if (rec.ok) return rec;
  return (rec.tries || 1) >= INGEST_SEEN_MAX_TRY ? rec : null;
}
function ingestSeenPut(hash, patch) {
  const all = ingestSeenAll();
  const prev = all[hash] || {};
  all[hash] = { ...prev, ...patch, tries: (prev.tries || 0) + 1, at: Date.now() };
  saveJSON(INGEST_SEEN_FILE, all);
}
function ingestSeenBump(hash) { // 차단된 중복도 '방금 봤다'로 갱신 — 도배되는 동안 지문이 안 만료되게
  const all = ingestSeenAll();
  if (!all[hash]) return;
  all[hash] = { ...all[hash], at: Date.now(), dups: (all[hash].dups || 0) + 1 };
  saveJSON(INGEST_SEEN_FILE, all);
}
app.post('/api/ingest-image', async (req, res) => {
  const token = req.get('x-token') || req.query.token || req.body?.token;
  if (!req.user && process.env.INGEST_TOKEN && token !== process.env.INGEST_TOKEN) {
    return res.status(401).json({ error: '인증 실패(로그인 또는 토큰 필요)' });
  }
  try {
    const raw = String(req.body?.image || '');
    const dm = raw.match(/^data:(image\/\w+);base64,([\s\S]+)$/);
    const b64 = dm ? dm[2] : (/^[A-Za-z0-9+/=\s]+$/.test(raw) && raw.length > 100 ? raw.replace(/\s/g, '') : '');
    if (!b64) return res.status(400).json({ error: 'image(dataURL 또는 base64) 필요' });
    const ext = (dm ? dm[1].split('/')[1] : 'png') || 'png';
    const ts = Date.now();
    const noPush = ['1', 'true', 'yes'].includes(String(req.query.nopush || req.body?.nopush || '').toLowerCase());
    const source = req.body?.source || '카톡';
    // ★같은 그림이면 여기서 끝 — 파일도 안 쓰고 판독도 안 한다(관리자는 force=1로 강제 재판독).
    const buf = Buffer.from(b64, 'base64');
    const hash = crypto.createHash('sha1').update(buf).digest('hex');
    const force = ['1', 'true', 'yes'].includes(String(req.query.force || req.body?.force || '').toLowerCase());
    const dup = force ? null : ingestSeenBlocker(hash);
    if (dup) {
      const agoMin = Math.round((Date.now() - (dup.at || ts)) / 60000);
      console.log(`🖼 [ingest-image] 같은 그림 재수신 → 판독 건너뜀(${hash.slice(0, 8)}, ${agoMin}분 전 #${dup.id || '?'} 판독분, 중복 ${(dup.dups || 0) + 1}회) — 약 30콜 절약`);
      ingestSeenBump(hash);
      appendJSONL('ingest-dedupe.jsonl', { at: ts, hash: hash.slice(0, 12), of: dup.id || '', agoMin, source, subject: String(req.body?.subject || '') });
      return res.json({ ok: true, duplicate: true, of: dup.id || '', at: dup.at || 0, note: '같은 이미지 — 재판독 안 함' });
    }
    const dir = path.join(DATA_DIR, 'ingest-images');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `img_${ts}.${ext}`);
    fs.writeFileSync(file, buf);
    const comments = Array.isArray(req.body?.comments)
      ? req.body.comments.map((c) => ({ content: String(c || ''), nick: String(source), date: ts })).filter((c) => c.content) : [];
    // ★관리자가 올릴 때 '무슨 배치표인지' 골랐으면 그대로 제목에 못박는다.
    //  올리는 사람은 100% 아는 사실인데 지금까지 버리고 이미지에서 다시 추측했다 —
    //  그 추측이 범위(scope)와 부별 판독 스킵 판단의 근거라, 틀리면 멀쩡한 부가 통째로 빠졌다.
    //  제목에 박아두면 boardScope(범위)와 단독 부 라우팅이 둘 다 정확해진다(추가 판독 비용 0).
    const declared = String(req.body?.part || '').trim();
    const partWord = declared === 'all' ? '전체 배치표' : ['1', '2', '3'].includes(declared) ? `${declared}부 배치표` : '';
    const autoSubject = partWord ? `[${source}] ${partWord}` : `[${source}] 배치표 이미지`;
    const full = {
      id: `img-${ts}`, subject: req.body?.subject || autoSubject,
      text: String(req.body?.text || ''), writer: String(req.body?.sender || source),
      menuId: '2', menuName: '배치 시간표', images: [file], writeDate: ts, url: '/', comments,
    };
    console.log(`🖼 [ingest-image] 수신 ${path.basename(file)} (${Math.round(b64.length * 0.75 / 1024)}KB) 지문 ${hash.slice(0, 8)} noPush=${noPush}`);
    let out;
    try {
      out = await notifyForArticle(full, { relevant: true, priority: 'high' }, { force: true, noPush });
    } finally {
      // 판독이 '구조까지 읽혔나'를 지문에 남긴다 — 성공이면 재수신 무시, 실패면 다음 장에 한 번 더 기회.
      const v = out && out.rawVerdict;
      const ok = !!(out && (out.standalonePart || (v && (Number(v.teamCount) > 0 || Number(v.cutoffPosition) > 0))));
      ingestSeenPut(hash, { id: full.id, ok, subject: full.subject });
    }
    res.json({ ok: true, id: full.id, file: path.basename(file), noPush, pushed: !!out.pushed, body: out.body, teamCount: out.teamCount, cutLine: out.cutLine });
  } catch (e) { console.error('[ingest-image]', e.message); res.status(500).json({ error: e.message }); }
});

// ── 가배치(내일 맛보기) 사진 받기 ──────────────────────────────────────────────
//  노트북 카톡 감시가 '리버힐 컨트리클럽' 방의 가배치표 사진을 보낸다.
//  ★ingest-image(본배치 길)와 완전히 다른 길이다 — notifyForArticle을 안 거친다.
//   근무 기록·수입·알림·배치표 저장소·검수 어디에도 안 닿고, 오직 data/provisional-board.json(gaboard.mjs)만 쓴다.
//  판독은 몇 분 걸려서 받자마자 답하고 뒤에서 읽는다. 인증은 ingest-image와 같다(로그인 또는 INGEST_TOKEN).
app.post('/api/ingest-provisional', (req, res) => {
  const token = req.get('x-token') || req.query.token || req.body?.token;
  if (!req.user && process.env.INGEST_TOKEN && token !== process.env.INGEST_TOKEN) {
    return res.status(401).json({ error: '인증 실패(로그인 또는 토큰 필요)' });
  }
  const raw = String(req.body?.image || '');
  const dm = raw.match(/^data:(image\/\w+);base64,([\s\S]+)$/);
  const b64 = dm ? dm[2] : (/^[A-Za-z0-9+/=\s]+$/.test(raw) && raw.length > 100 ? raw.replace(/\s/g, '') : '');
  if (!b64) return res.status(400).json({ error: 'image(dataURL 또는 base64) 필요' });
  const buf = Buffer.from(b64, 'base64');
  const source = String(req.body?.source || '카톡 컨트리클럽');
  const force = ['1', 'true', 'yes'].includes(String(req.query.force || req.body?.force || '').toLowerCase());
  // ★노트북 미리보기(카톡 말풍선 약 310px)는 앱에 안 올린다(12/17 사용자) — 이름을 남의 이름으로 잘못 읽어
  //  엉뚱한 회원에게 자리가 뜬다. 가배치는 휴대폰 원본(/api/ingest-phone-photo)만 쓴다. 되살리기: GA_LAPTOP=1.
  if (/컨트리클럽/.test(source) && !['1', 'true', 'yes'].includes(String(process.env.GA_LAPTOP || '').toLowerCase())) {
    console.log(`·  [가배치] 노트북 미리보기 사진 받음(${Math.round(buf.length / 1024)}KB) — 앱에 안 올림(휴대폰 원본만 씀)`);
    return res.json({ ok: true, accepted: false, why: '노트북 미리보기는 안 씀' });
  }
  console.log(`📋 [가배치] 사진 수신 (${Math.round(buf.length / 1024)}KB, ${source}) — 뒤에서 읽음`);
  ingestProvisional(buf, { source, force })
    .finally(didiLab.busy())
    .then((r) => { if (r.skipped) console.log(`·  [가배치] 건너뜀 — ${r.why}`); else if (!r.ok) console.warn(`⚠️ [가배치] ${r.why}`); })
    .catch((e) => console.error('[가배치] 판독 오류:', e.message));
  res.json({ ok: true, accepted: true });
});

// ── 휴대폰 원본 사진 받기(12/17) ─────────────────────────────────────────────
//  가배치 사진이 오면 사용자가 휴대폰 카톡에서 '저장'을 누른다 → 갤러리 KakaoTalk 앨범에 원본이 생긴다
//  → 매크로드로이드가 그 파일을 그대로(바이트) 여기로 올린다. 노트북 미리보기(약 310px)보다 훨씬 선명하다.
//  ★그 앨범엔 개인 사진도 들어갈 수 있다. 그래서 최근 12시간 안에 '가배치입니다' 예고가 있을 때만 가배치로 읽고,
//   아니면 저장하지 않고 바로 버린다. 본배치 길(ingest-image)로는 절대 보내지 않는다.
const PHONE_GA_WINDOW_MS = 12 * 3600 * 1000;
// ★가배치 알림(12/18 사용자: "올라오긴 했는데 알림이 안 왔어") — 가배치에 이름이 있는 회원에게 내 자리 한 줄.
//  참고용이라 문구에 '본배치에서 바뀔 수 있어요'를 늘 붙인다. 같은 날짜·같은 자리는 다시 안 보낸다
//  (다시 읽어 자리가 바뀌면 그때만 또). 회원 알림 임시 차단(push-admin-only)·조용시간은 broadcast 가 그대로 지킨다.
function notifyProvisional(iso) {
  let sent = {};
  try { sent = loadJSON('ga-notified.json', {}) || {}; } catch { sent = {}; }
  for (const k of Object.keys(sent)) if (k.split('|')[0] < iso) delete sent[k];   // 지난 날짜는 지운다
  let n = 0;
  for (const m of activeMembers()) {
    let c = null;
    try { c = provisionalCardFor(m.board_name); } catch { c = null; }
    if (!c || c.date !== iso) continue;
    const sig = `${c.part}|${c.pos}|${c.cut}|${c.tee}`, key = `${iso}|${m.id}`;
    if (sent[key] === sig) continue;
    const again = !!sent[key];
    sent[key] = sig;
    const title = `${c.dateShort} 가배치${again ? ' 바뀜' : ''} · ${c.part} ${c.pos}번`;
    const body = c.status === 'spare'
      ? `가배치대로면 대기 ${c.spareRank}번째예요(근무선 ${c.cut}번). 본배치에서 바뀔 수 있어요.`
      : `가배치대로면 근무예요${c.tee ? ` · ${c.tee}${c.course ? ' ' + c.course : ''}` : ''}. 본배치에서 바뀔 수 있어요.`;
    broadcast({ title, body, url: '/', level: 'normal' }, m.id).catch((e) => console.error('[가배치] 알림 오류:', e.message));
    n++;
  }
  try { saveJSON('ga-notified.json', sent); } catch { /* noop */ }
  console.log(`📮 [가배치] ${iso} 알림 ${n}명`);
}
// ★12/18 — 주임님이 "가배치입니다" 말 없이 사진만 보내고("본배치 1부추가시 …" 같은 말만 붙임) 사용자가 저장한
//  가배치 원본이 '예고 없음'으로 버려졌다. 배치표 쓰는 사람·주임님이 사진을 보낸 지 12시간 안이어도 문을 연다.
//  그림 머리말 날짜가 오늘 이전이거나 그 날 본배치가 이미 있으면 ingestProvisional 이 어차피 안 올린다.
const lastBoardPhotoAt = () => { try { return Number((loadJSON('ga-photo-hint.json', {}) || {}).at) || 0; } catch { return 0; } };
app.post('/api/ingest-phone-photo', express.raw({ type: ['image/*', 'application/octet-stream'], limit: '25mb' }), (req, res) => {
  const token = req.get('x-token') || req.query.token || (req.body && !Buffer.isBuffer(req.body) ? req.body.token : '');
  if (!req.user && process.env.INGEST_TOKEN && token !== process.env.INGEST_TOKEN) {
    console.log(`·  [휴대폰 사진] 거절 — 토큰이 없거나 틀림(${req.get('content-type') || '형식 없음'})`);
    return res.status(401).json({ error: '인증 실패(토큰 필요)' });
  }
  let buf = Buffer.isBuffer(req.body) ? req.body : null;
  if (!buf && req.body && typeof req.body.image === 'string') {
    const m = req.body.image.match(/^(?:data:image\/\w+;base64,)?([A-Za-z0-9+/=\s]+)$/);
    if (m && m[1].length > 100) buf = Buffer.from(m[1].replace(/\s/g, ''), 'base64');
  }
  const isImg = buf && buf.length > 1000 && ((buf[0] === 0xff && buf[1] === 0xd8) || (buf[0] === 0x89 && buf[1] === 0x50));
  if (!isImg) {
    console.log(`·  [휴대폰 사진] 거절 — 사진이 아님(형식 ${req.get('content-type') || '없음'}, ${Buffer.isBuffer(req.body) ? req.body.length : 0}바이트)`);
    return res.status(400).json({ error: 'JPG/PNG 사진이 필요합니다' });
  }
  const now = Date.now();
  // ★그 날짜 본배치가 이미 올라왔으면 그 예고는 끝난 것이다 — 다음 가배치 예고가 올 때까지 사진을 읽지 않는다.
  const _iso = (d) => /^\d{8}$/.test(String(d || '')) ? `${String(d).slice(0, 4)}-${String(d).slice(4, 6)}-${String(d).slice(6, 8)}` : '';
  const recent = Object.values(provisionalNotices() || {}).some((n) => n && now - (n.at || 0) <= PHONE_GA_WINDOW_MS && !(n.date && _iso(n.date) && provisionalHasRealBoard(_iso(n.date))));
  const photoHint = now - lastBoardPhotoAt() <= PHONE_GA_WINDOW_MS;
  if (!recent && !photoHint) {
    console.log(`·  [휴대폰 사진] 받았지만 버림 — 최근 12시간 안에 가배치 예고·주임님 사진이 없거나 그 날 본배치가 이미 나옴(${Math.round(buf.length / 1024)}KB, 저장 안 함)`);
    return res.json({ ok: true, used: false, why: '가배치 예고 없음 — 버림' });
  }
  console.log(`📋 [가배치] 휴대폰 원본 사진 수신 (${Math.round(buf.length / 1024)}KB${recent ? '' : ', 예고 말 없이 주임님 사진만 옴'}) — 뒤에서 읽음`);
  ingestProvisional(buf, { source: '휴대폰 원본' })
    .finally(didiLab.busy())
    .then((r) => { if (r.skipped) console.log(`·  [가배치] 건너뜀 — ${r.why}`); else if (!r.ok) console.warn(`⚠️ [가배치] ${r.why}`); else notifyProvisional(r.iso); })
    .catch((e) => console.error('[가배치] 판독 오류:', e.message));
  res.json({ ok: true, used: true });
});

// 내 가배치 카드 — 홈 '내일 가배치' 장. 가배치가 없거나 그 날짜 본배치가 들어왔으면 card:null(장이 숨는다).
app.get('/api/provisional', (req, res) => {
  try {
    const prof = getProfile(req.user.id) || {};
    res.json({ ok: true, card: provisionalCardFor(prof.board_name || '') });
  } catch (e) { console.error('[가배치] 카드 오류:', e.message); res.json({ ok: true, card: null }); }
});

const didiChecks=startDidiChecks({directory:DATA_DIR});
const didiLearning=createLearning({db:didiDB,canPractice:didiChecks.allowed});
const didiWindows=createWindowStore(didiDB);
const didiDialogue=createDialogue(didiWindows);
setInterval(()=>didiWindows.prune(Date.now()),60000).unref();
const didiLab=createLab({db:didiDB,canPractice:didiChecks.allowed,
  idle:()=>!mainReadActive()&&!_auditBusy&&!recheckBusy});
const didiNames=new Set([...OFFICIAL_ROSTER,...OFFICIAL_RETIRED]);
const didiData = {
  isDidiName:name=>didiNames.has(name),
  swapSafety:createSwapSafety({official:OFFICIAL_ROSTER, retired:OFFICIAL_RETIRED, loadJSON, swapsOfDay, readParts}),
  swapDirectory:createSwapDirectory({official:OFFICIAL_ROSTER, retired:OFFICIAL_RETIRED, loadJSON}),
  dialogue:didiDialogue,
  lab:didiLab,
  hold:didiChecks.hold,
  learning:didiLearning,
  requestList:(name,month)=>reqReady()?listMine(name,month):null,
  understand:guardProposals(didiInterpreter,didiChecks.hold),
  wd, journal, worklog, danbuPartOn, dutyForToday:dutyMod.dutyForToday,
  ledger, cartcheck, workSettings:worklog.getSettings, rounds:journal.getDay, retainDays:()=>ROUNDCHECK_RETAIN_DAYS,
  getProfile, forecastFor, provisionalCardFor, labelToISO: worklog.labelToISO, weather,
  commute: (date, part, tee, minutes) => planCommute(dayPlanFor(date, part), minutes)
    || (tee ? commuteInfo(tee, minutes, date) : null)
};
app.get('/api/didi/me', requireAuth, didiHandler(didiData));
app.post('/api/didi/chat', requireAuth, didiChat(didiData, createDidiVoice({db:didiDB,plansOnly:true}), myBoardName));
app.post('/api/didi/feedback', requireAuth, didiLearning.feedback);

// 순번 계산기(회원 메뉴) — 예약 수로 앞으로 며칠 내 차례를 어림한다. 참고용, 근무 기록·알림과 무관.
// 배치표 계산기 이름 누르면 전화·문자(12/21 사용자 — 번호는 전원에게 보임). 가입 승인된 회원만(위 /api 관문).
//  정본 명단(나간 사람 빼고)에 있는 번호만, 숫자만 내보낸다. 번호 원본은 서버 전용 data/roster-phones.json.
app.get('/api/contacts', (req, res) => {
  try {
    const ph = loadJSON('roster-phones.json', {}), out = {};
    for (const n of OFFICIAL_ROSTER) { const v = String(ph[n] || '').replace(/\D/g, ''); if (v.length >= 9) out[n] = v; }
    res.set('Cache-Control', 'no-store').json({ ok: true, phones: out });
  } catch (e) { console.error('[연락처] 오류:', e.message); res.json({ ok: false, phones: {} }); }
});
app.get('/api/forecast/me', async (req, res) => {
  try {
    const prof = getProfile(req.user.id) || {};
    // 날마다 골프장 예보(12/19 사용자) — 못 받으면 날씨 칸만 비운다. 0~3일 뒤 비·눈·한파면 계산에도 반영(12/20 사용자)
    const wx = await weather.getDaily().catch((e) => { console.error('[순번 계산기] 날씨:', e.message); return null; });
    const out = forecastFor(String(prof.board_name || ''), { labelToISO: worklog.labelToISO, wx });
    if (out && req.user.role === 'admin') out.admin = true;   // 그달 휴무·조출 한도 적는 칸
    if (out?.mine?.work && out.boardISO) out.trip = planCommute(dayPlanFor(out.boardISO,out.mine.part),prof.commute_min) ||
      commuteInfo(out.mine.tee,prof.commute_min,out.boardISO);
    if (out) out.wx = wx;
    if (out) out.commute = Number(prof.commute_min) || 0;   // 브리핑 '집에서 출발' 시각(12/21)
    res.set('Cache-Control', 'no-store').json(out);
  } catch (e) { console.error('[순번 계산기] 회원 화면 오류:', e.message); res.json({ ok: false }); }
});
// 그달 휴무·조출 한도 — 달마다 바뀌어 관리자가 소식 듣고 적는다(12/18 사용자). 계산기 귀띔에만 쓴다.
app.post('/api/forecast/quota', requireAdmin, (req, res) => {
  try { res.json({ ok: true, quota: setQuota(String((req.body && req.body.ym) || ''), req.body || {}) }); }
  catch (e) { res.status(400).json({ ok: false, error: e.message }); }
});

// 가배치 전체 — 참고용 표 한 장(순번·근무선·티오프). 근무 기록·알림과 무관.
app.get('/api/provisional/board', (req, res) => {
  try {
    const prof = getProfile(req.user.id) || {};
    const board = provisionalBoardFor(prof.board_name || '');
    res.json({ ok: true, board: board && { ...board, parts: withBoardTimes(board.parts, board.date) } });
  } catch (e) { console.error('[가배치] 전체 오류:', e.message); res.json({ ok: true, board: null }); }
});

// 새 두뇌(judge) 검증용: 글을 통합 판단기로만 돌려 결과 확인 (푸시 안 함, 라이브 흐름 무관).
app.post('/api/judge', async (req, res) => {
  const id = req.body?.id || req.query.id;
  if (!id) return res.status(400).json({ error: 'id 필요 (예: /api/judge?id=26299)' });
  try {
    const full = await fetchArticle(id);
    const out = await judge(full, loadToday(), undefined, { frame: frameOf('3') });
    res.json({ ok: true, subject: full.subject, writer: full.writer, menuId: full.menuId,
      push: out.push, title: out.title, body: out.body, verdict: out.rawVerdict });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// heartbeat: 감시가 살아있는지 (앱 상단에 "마지막 감시 N초 전" 표시용).
app.get('/api/health', (req, res) => {
  const h = loadJSON('health.json', {});
  const now = Date.now();
  const ageMs = h.lastPollAt ? now - h.lastPollAt : null;
  // 최근 5분 안에 폴링했고 쿠키에러 아니면 정상.
  const alive = ageMs != null && ageMs < 5 * 60 * 1000 && (h.failStreak || 0) < 2;
  res.json({ ok: true, alive, lastPollAt: h.lastPollAt || null, ageSec: ageMs != null ? Math.round(ageMs / 1000) : null,
    failStreak: h.failStreak || 0, lastError: h.lastError || null });
});

// 한국시각(Asia/Seoul) 기준 오늘 'YYYY-MM-DD'. 서버 TZ와 무관하게 안전.
function todayISOKST() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  return parts; // en-CA → 'YYYY-MM-DD'
}

// 오늘의 상황판 조회 (온디맨드 요약 / 디버깅).
// ★테스터 킷 — 프로필 버튼 회원 선택기용 회원 목록(테스터 계정 전용). 실제 캐디/회원에겐 노출 안 됨.
app.get('/api/tester/members', (req, res) => {
  if (!isTester(req.user)) return res.status(403).json({ ok: false });
  const members = activeMembers().map((m) => ({ id: m.id, name: m.board_name, part: m.part }));
  res.json({ ok: true, members });
});
app.get('/api/today', (req, res) => {
  let uid = req.user?.id || 1;
  // ★테스터 킷(TESTER_KIT=1) 전용 — 프로필 버튼에서 고른 회원 기준으로 배치표 대시보드를 읽기전용 표시.
  //  실앱(플래그 꺼짐)에선 asMember를 완전히 무시 → 동작 100% 동일. 유효 회원만 허용.
  if (isTester(req.user) && req.query.asMember) {
    const asId = Number(req.query.asMember);
    if (Number.isFinite(asId) && activeMembers().some((m) => m.id === asId)) uid = asId;
  }
  const nowISO = todayISOKST();
  // ★당번·벌당 — 순번 근무와 별개인 그날의 역할. 배치표가 없어도(명단 밖이어도) 떠야 하므로 여기서 먼저 읽어
  //  아래 모든 응답 경로에 함께 실어 보낸다.
  //  ★일단 오늘 것으로 잡고, 아래에서 화면이 보는 날짜(tISO)가 정해지면 그 날짜 것으로 바꾼다.
  //   저녁엔 대시보드가 내일 배치표를 보고 있는데 당번만 오늘 것을 물어, 내일 당번이 어느 화면에도
  //   못 뜨던 문제(2026-08-23 홍준표 2부 당번). 화면과 당번이 같은 날을 봐야 한다.
  let duty = dutyMod.dutyForToday(uid, nowISO);
  // ★대표부(홈 베이스)·라운드 해석은 공용 모듈(rounds.mjs)로 — 모니터 user-dash와 '같은 로직'을 써 화면이 갈라지지 않게.
  //  (1·2부 섀도 게이트·순수 1/2부날 대표선정 규칙 전부 resolvePrimary 안에 있음. 앱 출력 100% 동일.)
  const minorPartOn = minorPartActive();
  const { base: t, primaryPart, tISO, stale: viewStale } = resolvePrimary({ uid, minorPartOn, todayISO: nowISO });
  if (tISO && tISO !== nowISO) duty = dutyMod.dutyForToday(uid, tISO) || null;   // 화면 날짜의 당번으로 교체
  // ★앞날 당번 — 당번·벌당은 순번 명단 밖이라 그 사람 카드는 내일로 안 넘어간다(화면은 오늘이나 지난 카드에 머문다).
  //  이미 올라온 배치표 날짜(내일)에 내 당번이 있으면 그 당번을 그 날짜로 띄운다(12/10 김홍구 내일 2부 당번이 안 뜸).
  let dutyOff = null;
  if (!duty) {
    try {
      let tgt = '';
      for (const p of Object.values(loadBoardPartsStore()?.parts || {})) { const x = String(p?._targetISO || ''); if (x > tgt) tgt = x; }
      if (tgt && tgt >= nowISO && (!tISO || tgt > tISO)) {
        const d = dutyMod.dutyForToday(uid, tgt);
        if (d) { duty = d; dutyOff = Math.round((Date.parse(tgt) - Date.parse(nowISO)) / 86400000); }
      }
    } catch { /* 당번은 덧붙임 — 못 찾으면 예전대로 */ }
  }
  // ★최신 배치표 — 화면이 기댈 카드가 없거나 지난 것일 때, 이미 온 더 새 배치표가 있으면 날짜와 '그 표에 내 이름이 있나'를 함께.
  //  예전엔 '오늘 배치표를 확보하지 못했어요'라고 했다 — 표는 왔고 내 이름이 없는 것인데(12/10 최재영·서동환).
  let latestBoard = null;
  try {
    const parts = Object.values(loadBoardPartsStore()?.parts || {});
    let tgt = ''; for (const p of parts) { const x = String(p?._targetISO || ''); if (x > tgt) tgt = x; }
    if (tgt && tgt >= nowISO && (!tISO || tgt > tISO)) {
      const bare = (x) => String(x || '').replace(/\(.*?\)/g, '').replace(/\s/g, '');
      const me = bare(getProfile(uid)?.board_name);
      const onBoard = !!me && parts.some((p) => String(p?._targetISO || '') === tgt && (p.roster || []).some((n) => bare(n) === me));
      // ★그날 내 카드가 모두 '대바로 넘김'(또는 배치 휴무)뿐이면 줄 밖으로 나온 날이다 — '확인 중'이 아니라 배치 휴무(12/22 사용자).
      //  넘긴 카드는 '미상'이라 홈 대표 카드로 안 뽑혀, 이 덧붙임 없이는 '내 자리 확인 중'만 떴다.
      let lineOut = null;
      try {
        const cards = ['1', '2', '3'].map((q) => loadToday(uid, q)).filter((c) => c && worklog.labelToISO(c.date || '') === tgt);
        const live = cards.some((c) => ['work', 'assigned', 'your_turn', 'spare', 'waiting', 'near'].includes(c.status));
        if (!live && cards.some((c) => c._swappedOut || (c.status === 'off' && c._boardOff))) {
          lineOut = { gaveTo: String(cards.map((c) => c._selfPos && c._selfPos.placedFor).find(Boolean) || '') };
        }
      } catch { lineOut = null; }
      latestBoard = { iso: tgt, dayOffset: Math.round((Date.parse(tgt) - Date.parse(nowISO)) / 86400000), onBoard, ...(lineOut ? { lineOut } : {}) };
    }
  } catch { /* 덧붙임 — 못 구하면 예전 문구 */ }
  const closed = isDayClosed(nowISO) ? { iso: nowISO, reopen: reopenAfter(nowISO) } : null;   // 오늘이 통째 휴장(홈 '휴장')
  // ★내일이 휴장 — 오늘 일이 끝나면 홈이 내일 휴장 화면으로 넘어간다. 이미 앞날 배치표를 보고 있으면 그대로 둔다.
  let nextClosed = null;
  try {
    if (!(tISO && tISO > nowISO) && !(latestBoard && latestBoard.iso > nowISO) && dutyOff == null) {
      const k = new Date(Date.now() + 9 * 3600000);
      const lastTees = Object.values(loadBoardPartsStore()?.parts || {}).filter((p) => String(p?._targetISO || '') === nowISO)
        .flatMap((p) => (Array.isArray(p.teeGrid) ? p.teeGrid : []).map((g) => g && g.time));
      const myTees = ['1', '2', '3'].map((q) => loadToday(uid, q))
        .filter((c) => c && ['work', 'assigned', 'your_turn'].includes(c.status) && worklog.labelToISO(c.date || '') === nowISO).map((c) => c.teeTime);
      nextClosed = nextClosedView({ todayISO: nowISO, nowMin: k.getUTCHours() * 60 + k.getUTCMinutes(), lastTees: duty ? [...lastTees, '18:00'] : lastTees, myTees });
    }
  } catch { /* 덧붙임 — 못 구하면 예전 화면 */ }
  if (!t) return res.json({ ok: true, empty: true, closed, nextClosed, duty, ...(dutyOff != null ? { dayOffset: dutyOff } : {}), latestBoard, message: '아직 오늘 파악된 상황이 없어요.' });

  // ── 낡은 상태 가드 ── 오늘 이후로 말하는 카드가 하나도 없고 소속 부 카드가 지난 것일 때(rounds.mjs pickHomeView)
  if (viewStale) {
    return res.json({
      ok: true, empty: true, stale: true, closed, nextClosed, staleDate: t.date, duty, ...(dutyOff != null ? { dayOffset: dutyOff } : {}), latestBoard,
      message: '오늘 배치표를 아직 확보하지 못했어요. (마지막 확인: ' + t.date + ')',
    });
  }

  const prof = getProfile(uid) || {};
  // ★샷건처럼 그날 그 부만 시간표가 다른 날 — 대표부도 티오프 역산을 버리고 고정 시간표를 따른다.
  //  rounds.mjs와 같은 근거(dayplan.mjs)를 써야 히어로와 카드가 갈라지지 않는다.
  const primaryPlan = dayPlanFor(tISO, primaryPart);
  const primaryWork = ['assigned', 'work', 'your_turn'].includes(t.status);
  const pc = (primaryWork && primaryPlan) ? planCommute(primaryPlan, prof.commute_min) : null;
  const tv = pc ? { ...t, teeTime: pc.tee, course: '' } : t;   // 배치표의 티오프 칸은 그날 인원 줄세우기일 뿐
  const p = [];
  if (tv.myPosition) p.push(`순번 ${tv.myPosition}번`);
  p.push(statusKo(tv.status));
  if (tv.teeTime) p.push(`티오프 ${tv.teeTime}${tv.course ? `(${tv.course})` : ''}`);
  if (tv.cutoffName) p.push(`${tv.cutoffName}님까지 확정`);
  const commute = pc || (tv.teeTime ? commuteInfo(tv.teeTime, prof.commute_min, tISO) : null);
  // 근무 대상일이 며칠 뒤인지(0=오늘, 1=내일…). 저녁에 뜬 '내일 배치표'를 오늘로 오인하지 않게.
  let dayOffset = 0;
  if (tISO) dayOffset = Math.round((Date.parse(tISO) - Date.parse(nowISO)) / 86400000);

  // ── 다중 라운드(조출·2탕·세 탕) — 같은 날 1·2·3부 활성 라운드. 공용 모듈로 조립(모니터와 동일 로직). ──
  const rounds = buildMemberRounds({ uid, primaryPart, base: t, minorPartOn, tISO, todayISO: nowISO, commuteMin: prof.commute_min });
  const workParts = rounds.filter((r) => r.kind === 'work').map((r) => r.part);
  const roundsSummary = { workParts, tang: workParts.length, holes: workParts.length * 18 };
  // 하위호환: 기존 프론트가 쓰는 round2(2부 근무일 때만)
  const r2 = rounds.find((r) => r.part === '2' && r.kind === 'work');
  const round2 = r2 ? { status: r2.status, teeTime: r2.teeTime, course: r2.course, myPosition: r2.myPosition, commute: r2.commute } : null;
  // (앞날 당번은 화면이 그날을 못 볼 때만 — 오늘 카드가 살아 있으면 오늘 화면이 먼저다)
  res.json({ ok: true, date: t.date, dayOffset, nextClosed, primaryPart, danbu: !!(tISO && danbuPartOn(tISO)), swaps: tISO ? swapsOfDay(tISO) : {}, duty: dutyOff != null ? null : duty, summary: `${tv.name || ''} — ${p.join(' · ')}`, state: tv, commute, rounds, roundsSummary, round2,
    dayPlan: primaryPlan ? { part: primaryPlan.part, kind: primaryPlan.kind, note: primaryPlan.note || '' } : null,
    ownerName: prof.board_name || '' });
});

// ── ★내 순번 고치기 — 백대기 중 맞바꿈·경기과 변경을 회원이 직접 반영(2026-12-01). ──
//  body { part:'1'|'2'|'3', pos:N }  → 그날 그 부 내 순번을 N번으로. pos:null 이면 배치표대로 되돌린다.
//  ★본인 카드만 바뀐다(남의 카드·배치표 정본은 그대로). 근무·스페어·티오프는 그 부 확정선·티오프표로 다시 정한다.
//  ★알림은 보내지 않는다 — 본인이 한 일이다.
app.post('/api/my-position', requireAuth, (req, res) => {
  const uid = req.user.id;
  const part = ['1', '2', '3'].includes(String(req.body?.part)) ? String(req.body.part) : '3';
  const t = loadToday(uid, part);
  if (!t || !t.date) return res.status(400).json({ ok: false, error: '아직 이 부 배치표가 없어요.' });
  const raw = req.body?.pos;
  const undo = raw == null || raw === '';
  const pos = undo ? 0 : Math.floor(Number(raw));
  if (!undo && !(pos >= 1 && pos <= 200)) return res.status(400).json({ ok: false, error: '순번은 1~200 사이 숫자로 적어 주세요.' });
  const cur = (t._selfPos && dayKey(t._selfPos.dk) === dayKey(t.date)) ? t._selfPos : null;
  const orig = cur ? cur.orig : { myPosition: t.myPosition ?? null, status: t.status || '', teeTime: t.teeTime || '', course: t.course || '' };
  // ★대바 상대(12/14 사용자 결정 '상대 이름까지 적기') — 내 자리에 들어간 사람. 회원이면 그 사람 표도 같이 바꾼다.
  const iso = worklog.labelToISO(t.date) || '';
  const myName = bareName((getProfile(uid) || {}).board_name);
  const withName = bareName(req.body?.with);
  if (withName && !/^[가-힣]{2,4}$/.test(withName)) return res.status(400).json({ ok: false, error: '대바 상대 이름을 한글로 적어 주세요.' });
  if (withName && withName === myName) return res.status(400).json({ ok: false, error: '대바 상대에 내 이름을 적었어요.' });
  const prevSwap = getSwap(iso, part, uid);
  const fromPos = prevSwap ? Number(prevSwap.from) || 0 : (Number(t.myPosition) || 0);   // 다시 고쳐도 '떠난 자리'는 처음 자리
  const partnerRevert = (pid) => {   // 전에 내가 적어 바꾼 상대 표를 되돌린다(그 사람이 직접 고친 건 안 건드림)
    try {
      const pt = loadToday(pid, part);
      if (!pt || !pt._selfPos || Number(pt._selfPos.by) !== Number(uid)) return;
      const back = { ...pt, ...(pt._selfPos.orig || {}), updatedAt: Date.now() }; delete back._selfPos;
      saveToday(back, pid, part);
    } catch (e) { console.error('[대바 적기] 상대 되돌리기 실패:', e.message); }
  };
  let next;
  if (undo) {
    if (!cur) return res.json({ ok: true, unchanged: true, state: t });
    next = { ...t, ...orig };
    delete next._selfPos;
  } else if (Number(orig.myPosition) === pos) {
    // 배치표 순번으로 되돌리는 것과 같다 — 잠금을 남기지 않는다.
    next = { ...t, ...orig };
    delete next._selfPos;
  } else {
    next = { ...t, _selfPos: { dk: dayKey(t.date), pos, orig, at: Date.now() } };
    applySelfPos(next, next);
  }
  next.updatedAt = Date.now();
  saveToday(next, uid, part);
  if (prevSwap && prevSwap.partnerId) partnerRevert(prevSwap.partnerId);
  let partnerId = null;
  if (!next._selfPos) recordSwap(iso, part, uid, null);
  else {
    if (withName && fromPos > 0) {
      const pm = activeMembers().find((m) => bareName(m.board_name) === withName);
      const pt = pm ? loadToday(pm.id, part) : null;
      if (pt && dayKey(pt.date) === dayKey(t.date)) {
        const pc = (pt._selfPos && dayKey(pt._selfPos.dk) === dayKey(pt.date)) ? pt._selfPos : null;
        const porig = pc ? pc.orig : { myPosition: pt.myPosition ?? null, status: pt.status || '', teeTime: pt.teeTime || '', course: pt.course || '' };
        const pn = { ...pt, _selfPos: { dk: dayKey(pt.date), pos: fromPos, orig: porig, at: Date.now(), by: uid, byName: myName }, updatedAt: Date.now() };
        applySelfPos(pn, pn);
        saveToday(pn, pm.id, part);
        partnerId = pm.id;
        console.log(`✋ [대바 적기] 회원 #${uid}(${myName})가 적음 → 회원 #${pm.id}(${withName}) ${part}부 ${pt.myPosition ?? '-'}번 → ${fromPos}번`);
      }
    }
    recordSwap(iso, part, uid, { name: myName, from: fromPos, to: next.myPosition, partner: withName, partnerId });
  }
  appendJSONL('self-position.jsonl', { at: Date.now(), uid, part, date: t.date, from: t.myPosition ?? null, to: next.myPosition ?? null, boardPos: orig.myPosition ?? null, status: next.status, undo, with: withName || undefined, partnerId: partnerId || undefined });
  console.log(`✋ [순번 고침] 회원 #${uid} ${part}부 ${t.date}: ${t.myPosition ?? '-'}번 → ${next.myPosition ?? '-'}번 (${statusKo(next.status)}${next.teeTime ? ' ' + next.teeTime : ''})${next._selfPos ? '' : ' · 배치표대로'}`);
  res.json({ ok: true, state: next, selfPos: next._selfPos || null, partnerMoved: !!partnerId });
});

// ── ★관리자가 대신 고치기(12/14 사용자 결정) — 전체 배치표에서 줄을 눌러 '이 자리에 실제로 선 사람'을 적는다. ──
//  · 회원이고 그날 그 부 카드가 있으면: 그 사람 카드를 그 자리로(본인 순번 고치기와 같은 _selfPos, by=관리자).
//    본인이 다시 고치거나 '배치표대로 되돌리기'로 언제든 바꿀 수 있다.
//  · 회원이 아니면(또는 그 부 카드가 없으면): 전체 배치표에만 얹는다(self-swaps 에 이름 열쇠로).
//  · 배치표 정본은 안 건드린다. 알림 없음.
//  body { part, pos, name }  · 되돌리기 { part, name, undo:true }
app.post('/api/admin/place', requireAdmin, (req, res) => {
  const part = ['1', '2', '3'].includes(String(req.body?.part)) ? String(req.body.part) : '';
  if (!part) return res.status(400).json({ ok: false, error: '어느 부인지 몰라요.' });
  const name = bareName(req.body?.name);
  if (!/^[가-힣]{2,4}$/.test(name)) return res.status(400).json({ ok: false, error: '이름을 한글로 적어 주세요.' });
  const undo = !!req.body?.undo;
  const pos = undo ? 0 : Math.floor(Number(req.body?.pos));
  if (!undo && !(pos >= 1 && pos <= 200)) return res.status(400).json({ ok: false, error: '순번은 1~200 사이 숫자예요.' });
  let bv = null;
  try { bv = buildBoardsView({ labelToISO: worklog.labelToISO }).find((b) => String(b.part) === part) || null; } catch { /* 표 없으면 오늘 */ }
  const iso = (bv && bv.targetISO) || todayISOKST();
  const roster = (bv && Array.isArray(bv.roster)) ? bv.roster : [];
  const occ = (c) => { const m = String(c || '').match(/\(([^)]*)\)/); return bareName(m ? m[1] : c); };
  const adminName = bareName((getProfile(req.user.id) || {}).board_name) || '관리자';
  const m = activeMembers().find((x) => bareName(x.board_name) === name) || null;
  const t = m ? loadToday(m.id, part) : null;
  const hasCard = !!(t && t.date && worklog.labelToISO(t.date) === iso);
  let to = pos, from = 0;
  // ★그 칸에 서 있던 회원(자리 주인)도 같이 바꾼다(12/22 사용자 "대바를 넣었는데 앱에 전체적으로 반영이 안 된다").
  //  예전엔 들어온 사람만 적어서, 자리를 내준 회원 카드는 '근무 7번 11:09'로 남았다(홈·일지·근무 기록·출근 알림 전부).
  //  · 들어온 사람이 줄 안에서 왔으면 → 주인은 그 사람이 떠난 자리로(맞바꿈)
  //  · 줄 밖(순번밖·휴무 칸)에서 왔으면 → 주인은 이 부를 넘김 — 댓글 대바로 넘긴 것과 같게 카드를 비우고 근무 기록을 뺀다
  //  · 주인이 직접 고친 순번은 건드리지 않는다. 이 이름을 다시 옮기거나 되돌리면 주인도 원래대로 돌린다.
  const holderBack = () => {
    for (const hm of activeMembers()) {
      if (m && hm.id === m.id) continue;
      const ht = loadToday(hm.id, part);
      const sp = ht && ht._selfPos;
      if (!sp || !sp.admin || sp.placedFor !== name || worklog.labelToISO(ht.date || '') !== iso) continue;
      const back = { ...ht, ...(sp.orig || {}), updatedAt: Date.now() }; delete back._selfPos;
      if (sp.out) delete back._swappedOut;
      saveToday(back, hm.id, part);
      recordSwap(iso, part, hm.id, null);
      if (sp.out && ['assigned', 'work', 'your_turn'].includes(back.status)) {
        try { worklog.recordWorkDay(iso, { teeTime: back.teeTime || '', course: back.course || '', articleId: back.articleId || null, part }, hm.id); } catch { /* 무해 */ }
      }
      console.log(`✋ [관리자 고침] 자리 주인 되돌림 → 회원 #${hm.id} ${part}부 ${iso} ${back.myPosition ?? '-'}번`);
    }
  };
  const holderMove = (fromPos) => {
    const hn = occ(roster[pos - 1]);
    if (!hn || hn === name) return '';
    const hm = activeMembers().find((x) => bareName(x.board_name) === hn);
    if (!hm || (m && hm.id === m.id)) return '';
    const ht = loadToday(hm.id, part);
    if (!ht || !ht.date || worklog.labelToISO(ht.date) !== iso) return '';
    const hcur = (ht._selfPos && dayKey(ht._selfPos.dk) === dayKey(ht.date)) ? ht._selfPos : null;
    if (hcur && !hcur.admin) return '';   // 본인이 고친 순번 — 그 사람 손이 이긴다
    const horig = hcur ? hcur.orig : { myPosition: ht.myPosition ?? null, status: ht.status || '', teeTime: ht.teeTime || '', course: ht.course || '' };
    if (Number(horig.myPosition) !== pos) return '';   // 그 칸 주인이 아니다(카드와 표가 다름) — 짐작하지 않는다
    const out = !(fromPos > 0);
    const hn2 = { ...ht, _selfPos: { dk: dayKey(ht.date), pos: out ? 0 : fromPos, out, orig: horig, at: Date.now(), by: req.user.id, byName: adminName, admin: true, placedFor: name } };
    applySelfPos(hn2, hn2);
    hn2.updatedAt = Date.now();
    saveToday(hn2, hm.id, part);
    recordSwap(iso, part, hm.id, { name: hn, from: pos, to: out ? 0 : (Number(hn2.myPosition) || 0), partner: name, partnerId: m ? m.id : null, admin: true });
    if (out) { try { worklog.unrecordWorkDay(iso, part, hm.id); } catch { /* 무해 */ } }
    console.log(`✋ [관리자 고침] 자리 주인 회원 #${hm.id} ${part}부 ${iso}: ${pos}번 → ${out ? '대바로 이 부 넘김(카드 비움)' : fromPos + '번(맞바꿈)'}`);
    return out ? 'out' : 'swap';
  };
  holderBack();
  if (hasCard) {
    const cur = (t._selfPos && dayKey(t._selfPos.dk) === dayKey(t.date)) ? t._selfPos : null;
    const orig = cur ? cur.orig : { myPosition: t.myPosition ?? null, status: t.status || '', teeTime: t.teeTime || '', course: t.course || '' };
    from = Number(orig.myPosition) || 0;
    if (undo && !cur) return res.json({ ok: true, unchanged: true, member: true, card: true, name });
    let next;
    if (undo || from === pos) { next = { ...t, ...orig }; delete next._selfPos; }
    else { next = { ...t, _selfPos: { dk: dayKey(t.date), pos, orig, at: Date.now(), by: req.user.id, byName: adminName, admin: true } }; applySelfPos(next, next); }
    next.updatedAt = Date.now();
    saveToday(next, m.id, part);
    to = Number(next.myPosition) || 0;
    recordSwap(iso, part, m.id, next._selfPos ? { name, from, to, partner: '', partnerId: null, admin: true } : null);
  } else {
    const key = m ? m.id : 'n:' + name;
    if (undo) recordSwap(iso, part, key, null);
    else {
      const prev = getSwap(iso, part, key);
      from = prev ? Number(prev.from) || 0 : (roster.findIndex((c) => occ(c) === name) + 1);
      if (from === pos) recordSwap(iso, part, key, null);
      else recordSwap(iso, part, key, { name, from, to: pos, partner: '', partnerId: null, admin: true });
    }
  }
  let holder = '';
  if (!undo && pos >= 1 && from !== pos) { try { holder = holderMove(from); } catch (e) { console.error('[관리자 고침] 자리 주인 반영 실패:', e.message); } }
  appendJSONL('self-position.jsonl', { at: Date.now(), uid: m ? m.id : null, name, part, iso, from, to: undo ? null : to, undo, admin: req.user.id, holder: holder || undefined });
  console.log(`✋ [관리자 고침] #${req.user.id}(${adminName}) → ${name}${m ? ' #' + m.id : '(회원 아님)'} ${part}부 ${iso}: ${undo ? '되돌림' : (from || '-') + '번 → ' + pos + '번'}${hasCard ? ' · 카드도' : ' · 배치표에만'}${holder ? ' · 자리 주인 ' + (holder === 'out' ? '넘김' : '맞바꿈') : ''}`);
  res.json({ ok: true, member: !!m, card: hasCard, name, pos: undo ? null : pos, undo, holder: holder || '' });
});

// ── ★전 부 배치표(1·2·3부) — 회원이 자기 부가 아닌 부의 순번표도 볼 수 있게. ──
//  ★소스는 각 부의 '정본' 그대로: 3부=lastboard, 1·2부=board-parts-store(모니터 검수가 고치는 바로 그 파일).
//   여기서 새로 계산하거나 다른 저장소를 만들지 않는다 — 앱에 보이는 표와 모니터 검수 표가 갈라지면
//   어느 쪽이 맞는지 아무도 모르게 된다(1·2부 판독이 3부와 갈라졌던 것과 같은 함정).
//  ★내 부는 이 API를 쓰지 않는다 — 대시보드가 쓰는 today(회원별 교정·잠금 반영본)가 우선.
//   여긴 '옆 부 구경'용이라 회원별 해석 없이 판독 정본을 그대로 내려보낸다.
app.get('/api/boards', requireAuth, (req, res) => {
  // ★계산은 src/boardsview.mjs 한 곳에만 있다 — 라우트 안에 두면 확인할 방법이 눈밖에 없다.
  // ?date=YYYY-MM-DD — 지난 날 배치표(칠판에 남은 그날 마지막 모습, 보기 전용). 오늘·앞날은 안 준다.
  const qd = String(req.query.date || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(qd)) {
    if (qd > todayISOKST()) return res.json({ ok: true, date: qd, parts: [] });
    return res.json({ ok: true, date: qd, past: true, parts: withBoardTimes(boardsOfDay(qd), qd)
      .map((b) => ({ ...b, danbu: !!danbuPartOn(b.targetISO), swaps: swapsFor(b.targetISO, b.part) })) });
  }
  res.json({ ok: true, today: todayISOKST(), parts: withBoardTimes(buildBoardsView({ labelToISO: worklog.labelToISO }))
    .map((b) => ({ ...b, danbu: !!danbuPartOn(b.targetISO), swaps: swapsFor(b.targetISO, b.part) })) });   // 회원이 적은 대바(12/14)   // ★단부제 날 = 화면에 '단부제'
});

// 골프장 날씨 — 근무 확정이면 티오프~+6시간, 아니면 낮(9~18시) 예보. 회원의 상황판(티오프)에 맞춰 창을 잡는다.
app.get('/api/weather', async (req, res) => {
  try {
    const uid = req.user?.id || 1;
    const wx = await weather.getHourly();
    const t = loadToday(uid);
    const todayI = todayISOKST();
    const tISO = t && worklog.labelToISO(t.date);
    const target = (tISO && tISO >= todayI) ? tISO : todayI;               // 오늘~미래 배치일이면 그 날
    const teeH = (String(t?.teeTime || '').match(/(\d{1,2}):/) || [])[1];
    const confirmed = !!(t && ['assigned', 'work', 'your_turn'].includes(t.status) && teeH != null && tISO === target);
    let startH, endH, label;
    if (confirmed) {
      startH = Number(teeH); endH = Math.min(23, startH + 6);
      label = `라운드 날씨 (${t.teeTime} ~ +6시간)`;
    } else {
      startH = 9; endH = 18;
      label = (target === todayI ? '오늘' : (tISO === worklog.labelToISO(t?.date) ? t.date : '해당일')) + ' 낮 날씨';
    }
    const full = wx.hours.filter((h) => h.date === target && h.hour >= startH && h.hour <= endH);
    const hours = weather.windowFor(wx, target, startH, endH, 8);
    // 대시보드 배경용 '현재 날씨'(지금 이 시각 기준). 서버는 KST.
    const nowH = new Date().getHours();
    const cur = wx.hours.find((h) => h.date === todayI && h.hour === nowH)
      || wx.hours.find((h) => h.date === todayI && h.hour >= nowH)
      || wx.hours.find((h) => h.date === todayI);
    const current = cur ? { code: cur.code, temp: cur.temp, feels: cur.feels, pop: cur.pop, day: cur.day } : null;
    // ?date=YYYY-MM-DD&hour=H — 그 날 그 시각 한 칸(홈 가배치 장 배경: 내일 내 티오프 시간대 날씨, 12/19). 예보는 오늘·내일만.
    const qd = String(req.query.date || ''), qh = Number(req.query.hour);
    const atRow = /^\d{4}-\d\d-\d\d$/.test(qd) && Number.isInteger(qh) ? wx.hours.find((h) => h.date === qd && h.hour === qh) : null;
    const at = atRow ? { date: atRow.date, hour: atRow.hour, code: atRow.code, temp: atRow.temp, feels: atRow.feels, pop: atRow.pop, day: atRow.day } : null;
    res.json({ ok: true, updatedAt: wx.updatedAt, course: '리버힐 · 안동', date: target, label,
      confirmed, current, hours, summary: weather.summarize(full), at });
  } catch (e) {
    console.error('날씨 조회 오류:', e.message);
    res.json({ ok: false, error: e.message });
  }
});

// 응원 한 줄 — 지금 회원 상황에 맞춘 존댓말 한마디 풀(장면 바뀔 때만 생성·캐시). 앱 열 때 클라가 그중 하나를 표시.
app.get('/api/cheer', async (req, res) => {
  try {
    const uid = req.user?.id || 1;
    const out = await cheer.getCheer(uid);
    res.json({ ok: true, scene: out.scene, key: out.key, lines: out.lines });
  } catch (e) {
    console.error('응원 생성 오류:', e.message);
    res.json({ ok: false, lines: [] });
  }
});

// ── 근무일지/세무 증빙 ──────────────────────────────────
// 조회: ?year=2026&month=7 (없으면 전체). { days, summary, settings }
app.get('/api/worklog', (req, res) => {
  const year = req.query.year ? Number(req.query.year) : undefined;
  const month = req.query.month ? Number(req.query.month) : undefined;
  const uid = req.user?.id || 1;
  res.json({ ok: true, days: worklog.listDays({ year, month }, uid),
    summary: worklog.summary({ year, month }, uid), settings: worklog.getSettings(uid) });
});
// 실제 근무 여부 확인: { date:'YYYY-MM-DD', worked:true|false|null }
app.post('/api/worklog/confirm', (req, res) => {
  const { date, worked } = req.body || {};
  if (!date) return res.status(400).json({ error: 'date 필요' });
  res.json({ ok: true, day: worklog.confirmWorkDay(date, worked, req.user?.id || 1) });
});
// 수동 추가: { date, teeTime?, course?, note? }
app.post('/api/worklog/add', (req, res) => {
  const { date, teeTime, course, note } = req.body || {};
  if (!date) return res.status(400).json({ error: 'date 필요 (YYYY-MM-DD)' });
  res.json({ ok: true, day: worklog.addWorkDay(date, { teeTime, course, note }, req.user?.id || 1) });
});
// 설정: { homeGolfKmOneway?, workplace?, fuelEnabled?, kmPerL?, fuelPrice? }
app.post('/api/worklog/settings', (req, res) => {
  res.json({ ok: true, settings: worklog.setSettings(req.body || {}, req.user?.id || 1) });
});
// 계기판 사진 업로드: { date, leg:'start|work|home', image:'data:image/jpeg;base64,...' }
app.post('/api/worklog/photo', (req, res) => {
  const { date, leg, image } = req.body || {};
  if (!date || !leg || !image) return res.status(400).json({ error: 'date, leg, image 필요' });
  const day = worklog.savePhoto(date, leg, image, req.user?.id || 1);
  if (!day) return res.status(400).json({ error: '잘못된 이미지 형식' });
  res.json({ ok: true, day });
});
// 계기판 숫자(선택): { date, odo:{start,work,home} }
app.post('/api/worklog/odo', (req, res) => {
  const { date, odo } = req.body || {};
  if (!date) return res.status(400).json({ error: 'date 필요' });
  res.json({ ok: true, day: worklog.saveOdo(date, odo || {}, req.user?.id || 1) });
});
// 왕복 횟수 수동 보정(떨어진 조합의 실제 귀가 여부는 사용자만 앎). trips=null이면 자동값 복귀.
app.post('/api/worklog/trips', (req, res) => {
  const { date, trips } = req.body || {};
  if (!date) return res.status(400).json({ error: 'date 필요' });
  res.json({ ok: true, day: worklog.setTrips(date, trips, req.user?.id || 1) });
});
// 계기판 사진 보기: /api/worklog/photo/2026-07-14_start.jpg
app.get('/api/worklog/photo/:fname', (req, res) => {
  const fname = req.params.fname;
  if (!/^[\w.-]+\.(jpg|png)$/.test(fname)) return res.status(400).end();
  res.sendFile(worklog.photoPath(fname, req.user?.id || 1), (err) => { if (err) res.status(404).end(); });
});
// CSV 내보내기(차량운행일지): ?year=2026 (엑셀/세무사 제출용)
app.get('/api/worklog/export.csv', (req, res) => {
  const year = req.query.year ? Number(req.query.year) : undefined;
  const month = req.query.month ? Number(req.query.month) : undefined;
  const csv = worklog.toCSV({ year, month }, req.user?.id || 1);
  const name = `운행일지_${year || '전체'}${month ? '-' + month : ''}.csv`;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(name)}`);
  res.send(csv);
});
// 제출용 증빙 문서(사진 포함 HTML) — 인쇄→PDF 저장하면 단일 제출파일: ?year=2026&month=7
app.get('/api/worklog/report.html', (req, res) => {
  const year = req.query.year ? Number(req.query.year) : undefined;
  const month = req.query.month ? Number(req.query.month) : undefined;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(worklog.reportHTML({ year, month }, req.user?.id || 1));
});

// ── 당번·벌당 수동 지정 ──
//  ★배치표 하단 '당번/벌당' 섹션 자동 판독은 아직 없다(레이아웃 확정 대기). 그때까지 관리자가 직접 넣는 경로.
//   자동 판독이 붙으면 같은 저장소(duty.mjs)에 쓰기만 하면 되고 회원 화면은 그대로 동작한다.
//   body: { userId, kind:'당번'|'벌당', part:'1'|'2'|'3', date? }  · kind 빈값이면 해제.
app.post('/api/duty', (req, res) => {
  const token = req.get('x-token') || req.query.token || req.body?.token;
  if (!req.user?.admin && process.env.INGEST_TOKEN && token !== process.env.INGEST_TOKEN) {
    return res.status(401).json({ error: '인증 실패(관리자 또는 토큰 필요)' });
  }
  const uid = Number(req.body?.userId || req.query.userId) || 0;
  if (!uid) return res.status(400).json({ error: 'userId 필요' });
  const date = String(req.body?.date || req.query.date || todayISOKST());
  const kind = String(req.body?.kind ?? req.query.kind ?? '');
  const part = String(req.body?.part ?? req.query.part ?? '');
  const rec = dutyMod.saveDuty(uid, date, kind, part);
  res.json({ ok: true, duty: rec ? dutyMod.dutyForToday(uid, date) : null, saved: rec });
});
app.get('/api/duty', (req, res) => {
  // ★게이트(OPEN_API)를 통과하는 경로라 여기서 직접 막는다 — 남의 당번 여부가 새지 않게.
  //  다른 회원 조회는 관리자·토큰만. 본인 조회는 로그인만 있으면 된다.
  const token = req.get('x-token') || req.query.token;
  const priv = !!req.user?.admin || (process.env.INGEST_TOKEN && token === process.env.INGEST_TOKEN);
  const asked = Number(req.query.userId) || 0;
  if (asked && asked !== req.user?.id && !priv) return res.status(403).json({ error: '권한 없음' });
  const uid = asked || req.user?.id;
  if (!uid) return res.status(401).json({ error: '로그인이 필요합니다' });
  res.json({ ok: true, duty: dutyMod.dutyForToday(uid, todayISOKST()) });
});

// ── 바깥 회계 앱 창구 ── { date, count, amount } 세 필드, 읽기 전용.
//
//  ★왜 세션 쿠키를 안 쓰나: 이 앱 쿠키는 SameSite=Lax다. 다른 출처(정적 웹앱)의 요청에는
//   브라우저가 아예 안 실어 보낸다. 실리게 하려면 SameSite=None으로 내려야 하는데
//   그건 이 앱 전체의 CSRF 방어를 낮추는 일이다 — 창구 하나 열자고 문 전체를 헐 수는 없다.
//   그래서 이 창구에만 쓰는 열쇠를 따로 판다(회원 한 명 · 용도 하나 · 읽기만).
//
//  ★CORS도 이 경로에만 건다. 앱 전체에 열면 다음 사람이 그걸 기본값으로 알고 넓혀 간다.
const _wiCors = (req, res) => {
  const origin = String(req.headers.origin || '');
  if (!workincome.allowedOrigins().includes(origin)) return false;
  res.set('Access-Control-Allow-Origin', origin);
  res.set('Vary', 'Origin');
  res.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.set('Access-Control-Max-Age', '600');
  // ★자격증명(쿠키)은 허용하지 않는다 — 열쇠로만 들어온다. 쿠키가 안 실리면 CSRF도 성립하지 않는다.
  return true;
};
// 열쇠 → 회원. 헤더가 정석이고 ?k= 는 급할 때의 뒷문이다(URL은 로그·히스토리에 남는다).
const _wiUser = (req) => {
  const bearer = String(req.headers.authorization || '').replace(/^Bearer[ \t]+/i, '').trim();
  return workincome.userForToken(bearer || String(req.query.k || ''));
};
app.options('/api/work-income', (req, res) => { _wiCors(req, res); res.status(204).end(); });
app.options('/api/work-income/expenses', (req, res) => { _wiCors(req, res); res.status(204).end(); });
app.get('/api/work-income', (req, res) => {
  _wiCors(req, res);
  const uid = _wiUser(req);
  // ★왜 401에 힌트를 안 주나 — 열쇠가 틀렸는지 없는지 말해주면 그게 곧 대조 도구가 된다.
  if (!uid) return res.status(401).json({ error: '열쇠가 필요합니다' });
  try {
    const rows = workincome.incomeRows(uid, {
      from: String(req.query.from || ''), to: String(req.query.to || ''),
      tip: String(req.query.tip || '1') !== '0',
    });
    // ★계약대로 '객체의 배열' 그대로 — 감싸지 않는다. 바깥 앱이 res.ok로 성패를 가른다.
    res.set('Cache-Control', 'no-store').json(rows);
  } catch (e) {
    console.error('[work-income] 조회 오류:', e.message);
    res.status(500).json({ error: '조회 실패' });
  }
});
// 지출(영수증) — 건별. 하루에 여러 건이 있을 수 있어 합치지 않는다.
//  ★사진은 안 내보낸다. 파일이고, 계약에 없고, 회계 앱이 쓸 데도 없다.
app.get('/api/work-income/expenses', (req, res) => {
  _wiCors(req, res);
  const uid = _wiUser(req);
  if (!uid) return res.status(401).json({ error: '열쇠가 필요합니다' });
  try {
    const rows = workincome.expenseRows(uid, {
      from: String(req.query.from || ''), to: String(req.query.to || ''),
    });
    res.set('Cache-Control', 'no-store').json(rows);
  } catch (e) {
    console.error('[work-income] 지출 조회 오류:', e.message);
    res.status(500).json({ error: '조회 실패' });
  }
});
// 열쇠 발급·조회·회수 — 로그인한 본인만. 원문은 발급 응답에 딱 한 번 나오고 어디에도 안 남는다.
app.get('/api/work-income/token', (req, res) => {
  const uid = req.user?.id || 1;
  res.json({ ok: true, tokens: workincome.listTokens(uid), origins: workincome.allowedOrigins() });
});
app.post('/api/work-income/token', (req, res) => {
  const uid = req.user?.id || 1;
  const token = workincome.issueToken(uid, String(req.body?.note || '회계 앱'));
  console.log(`[work-income] 회원 ${uid} 열쇠 발급 — 원문은 기록하지 않음`);
  res.json({ ok: true, token, note: '이 값은 다시 볼 수 없습니다. 지금 회계 앱에 넣어주세요.' });
});
app.delete('/api/work-income/token', (req, res) => {
  const uid = req.user?.id || 1;
  const n = workincome.revokeAll(uid);
  console.log(`[work-income] 회원 ${uid} 열쇠 ${n}개 회수`);
  res.json({ ok: true, revoked: n });
});

// ── 정산(회계) — 수익 자동 산정 + 팁 + 지출/영수증 + 수익계산서(PDF/Word) ──
app.get('/api/ledger', (req, res) => {
  const year = req.query.year ? Number(req.query.year) : undefined;
  const month = req.query.month ? Number(req.query.month) : undefined;
  const uid = req.user?.id || 1;
  const wl = worklog.getSettings(uid);
  const profile = { name: wl.driverName || '', workplace: wl.workplace || '리버힐CC' };
  res.json({ ok: true, summary: ledger.summary({ year, month }, uid), profile });
});
app.post('/api/ledger/tip', (req, res) => {
  const { date, amount } = req.body || {};
  res.json({ ok: true, tip: ledger.setTip(date, amount, req.user?.id || 1) });
});
app.post('/api/ledger/dayparts', (req, res) => {
  const { date, parts } = req.body || {};
  res.json({ ok: true, day: ledger.setDayParts(date, parts, req.user?.id || 1) });
});
app.post('/api/ledger/holesettle', (req, res) => {
  const { date, part, state } = req.body || {};
  res.json({ ok: true, day: ledger.setHoleSettle(date, part, state, req.user?.id || 1) });
});
app.post('/api/ledger/goal', (req, res) => {
  const { year, month, amount } = req.body || {};
  res.json({ ok: true, goal: ledger.setGoal(year, month, amount, req.user?.id || 1) });
});
app.post('/api/ledger/expense', (req, res) => {
  res.json({ ok: true, expense: ledger.addExpense(req.body || {}, req.user?.id || 1) });
});
app.post('/api/ledger/expense/:id', (req, res) => {
  res.json({ ok: true, expense: ledger.updateExpense(req.params.id, req.body || {}, req.user?.id || 1) });
});
app.delete('/api/ledger/expense/:id', (req, res) => {
  res.json({ ok: ledger.deleteExpense(req.params.id, req.user?.id || 1) });
});
app.post('/api/ledger/expense/:id/photo', (req, res) => {
  const { image } = req.body || {};
  const row = ledger.saveExpensePhoto(req.params.id, image, req.user?.id || 1);
  res.json({ ok: !!row, expense: row });
});
// AI 영수증 판독 — 사진(base64) 올리면 날짜·금액·상호·항목 추출(사용자 확인 후 저장).
//  ★로컬(Ollama qwen2.5-VL, 크레딧 0) 우선. 로컬 실패 시 Gemini 폴백은 env(LEDGER_SCAN_GEMINI_FALLBACK)로만.
app.post('/api/ledger/scan', async (req, res) => {
  const { image } = req.body || {};
  console.log(`🧾 [scan] 요청 도달 uid=${req.user?.id ?? '?'} imageLen=${(image || '').length}`);
  if (!image) return res.status(400).json({ ok: false, error: 'no image' });
  try {
    receiptReaders++;
    let parsed;
    try{parsed=await analyzeReceiptLocal(image).finally(didiLab.busy());}
    finally{receiptReaders--;}
    let source = parsed ? 'local' : null;
    const fbOn = ['1', 'true', 'yes'].includes(String(process.env.LEDGER_SCAN_GEMINI_FALLBACK || '').toLowerCase());
    if (!parsed && fbOn) { parsed = await analyzeReceipt(image); source = parsed ? 'gemini' : null; }
    console.log(`🧾 [scan] 결과 source=${source} parsed=${JSON.stringify(parsed)}`);
    res.json({ ok: !!parsed, parsed, source });
  } catch (e) { console.error('🧾 [scan] 오류:', e.message); res.json({ ok: false, error: e.message }); }
});
app.get('/api/ledger/photo/:fname', (req, res) => {
  const fname = path.basename(req.params.fname);
  res.sendFile(ledger.expensePhotoPath(fname, req.user?.id || 1), (err) => { if (err) res.status(404).end(); });
});
// 수익계산서 — HTML(인쇄→PDF) / Word(.doc). ?rev=1&tips=1&exp=1&photos=1&fmt=doc
app.get('/api/ledger/report', (req, res) => {
  const year = req.query.year ? Number(req.query.year) : undefined;
  const month = req.query.month ? Number(req.query.month) : undefined;
  const on = (v) => v === '1' || v === 'true';
  const include = { revenue: on(req.query.rev), tips: on(req.query.tips), expenses: on(req.query.exp) };
  if (!include.revenue && !include.expenses) include.revenue = true; // 최소 하나
  const isWord = req.query.fmt === 'doc' || req.query.fmt === 'word';
  const uid = req.user?.id || 1;
  const html = ledger.incomeReportHTML({ year, month, include, photos: on(req.query.photos), forWord: isWord }, uid);
  //  발급을 남긴다 — '돌아보기'는 그달 근무 10일 조건이, '반년의 장부'는 여섯 달 조건이 붙어 있다.
  try {
    const s = ledger.summary({ year, month }, uid) || {};
    const ym = year && month ? `${year}-${String(month).padStart(2, '0')}` : '';
    trophy.markFirst(uid, 'report', undefined, { ym, days: Number(s.workedDays) || 0 });
  } catch { /* noop */ }
  if (isWord) {
    const fn = `수익계산서_${year || ''}${month ? '-' + month : ''}.doc`;
    res.setHeader('Content-Type', 'application/msword; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(fn)}`);
  } else {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
  }
  res.send(html);
});

// ── 카트 점검 ─────────────────────────────────────────
//  근무일마다 카트 정리 증거(시작사진·종료체크·빈카트사진·발견물)를 남긴다.
//  date 미지정이면 KST 오늘.
app.get('/api/cartcheck', (req, res) => {
  const uid = req.user?.id || 1;
  const date = req.query.date && cartcheck.getDay(req.query.date, uid) ? req.query.date : todayISOKST();
  const t = loadToday(uid);
  const tISO = t && worklog.labelToISO(t.date);
  const isWorkToday = !!(t && tISO === date && ['assigned', 'work', 'your_turn'].includes(t.status));
  // ★부마다 티오프 시각 — 앱이 '타는 중'을 스스로 판정하는 근거.
  //  캐디한테 타는 중을 누르라고 하면 놓친다. 앱이 이미 아는 것을 사람에게 묻지 않는다.
  let tees = [];
  try {
    const rounds = (journal.getDay(date, uid) || {}).rounds || {};
    tees = Object.values(rounds)
      .filter((r) => r && r.teeTime && /^\d{1,2}:\d{2}/.test(String(r.teeTime)))
      .map((r) => ({ part: String(r.part || '').replace(/부$/, '') + '부', teeTime: String(r.teeTime).slice(0, 5) }));
  } catch (e) { tees = []; }
  if (!tees.length && isWorkToday && t.teeTime) tees = [{ part: String(t.part || '3부'), teeTime: String(t.teeTime).slice(0, 5) }];
  res.json({ ok: true, date, today: todayISOKST(), items: cartcheck.getItems(uid), day: cartcheck.getDay(date, uid), tees,
    work: { isWorkToday, teeTime: (isWorkToday && t.teeTime) || '', course: (isWorkToday && t.course) || '', cartNo: (t && tISO === date && t.cartNo) || '' } });
});
// 지난 반납 기록 찾기 — 유예기간 내 기록 있는 날 목록(최신순, 완료여부·카트#·사진수). 프런트에서 날짜 검색으로 좁힘.
app.get('/api/cartcheck/records', (req, res) => {
  const uid = req.user?.id || 1;
  res.json({ ok: true, today: todayISOKST(), records: cartcheck.returnRecords(uid, isoDaysAgo(ROUNDCHECK_RETAIN_DAYS - 1)) });
});
// 지난 카트 점검 기록 목록(최근 2주치) — 날짜를 넘겨보며 열람.
app.get('/api/cartcheck/history', (req, res) => {
  const uid = req.user?.id || 1;
  res.json({ ok: true, today: todayISOKST(), days: cartcheck.recentDays(uid, 14, todayISOKST()) });
});
// 유예기간(보관일수) 내 기록 요약 — 상단 날짜 선택바용. 다른 달은 어차피 삭제되므로 최근 N일만.
app.get('/api/cartcheck/recent', (req, res) => {
  const uid = req.user?.id || 1;
  const retain = ROUNDCHECK_RETAIN_DAYS;
  res.json({ ok: true, today: todayISOKST(), retainDays: retain, days: cartcheck.recordsSince(uid, isoDaysAgo(retain - 1)) });
});
// 체크리스트 항목 편집(추가/이름변경/삭제/복원) — 개인 목록으로 저장.
app.post('/api/cartcheck/items/add', (req, res) => {
  const label = (req.body || {}).label;
  if (!label) return res.status(400).json({ error: 'label 필요' });
  res.json({ ok: true, items: cartcheck.addItem(label, req.user?.id || 1) });
});
app.post('/api/cartcheck/items/rename', (req, res) => {
  const { key, label } = req.body || {};
  if (!key || !label) return res.status(400).json({ error: 'key, label 필요' });
  res.json({ ok: true, items: cartcheck.renameItem(key, label, req.user?.id || 1) });
});
app.post('/api/cartcheck/items/remove', (req, res) => {
  const key = (req.body || {}).key;
  if (!key) return res.status(400).json({ error: 'key 필요' });
  res.json({ ok: true, items: cartcheck.removeItem(key, req.user?.id || 1) });
});
app.post('/api/cartcheck/items/reset', (req, res) => {
  res.json({ ok: true, items: cartcheck.resetItems(req.user?.id || 1) });
});
app.post('/api/cartcheck/items/recommend', (req, res) => {
  res.json({ ok: true, items: cartcheck.recommendItems(req.user?.id || 1) });
});
app.post('/api/cartcheck/cart', (req, res) => {
  const { date, cartNo } = req.body || {};
  if (!date) return res.status(400).json({ error: 'date 필요' });
  res.json({ ok: true, day: cartcheck.setCartNo(date, cartNo, req.user?.id || 1) });
});
// ── 오늘 탄 카트 칸 ────────────────────────────────────
//  중복 근무자는 라운드마다 카트를 바꿔 탄다. 칸은 캐디가 직접 늘린다 —
//  앱이 부를 보고 알아서 늘리면, 안 바꾼 날에도 빈 칸이 생겨 사람이 헷갈린다.
app.post('/api/cartcheck/cart/set', (req, res) => {
  const { date, i, no, chg, bad, note } = req.body || {};
  if (!date) return res.status(400).json({ error: 'date 필요' });
  const patch = {};
  if (no !== undefined) patch.no = no;
  if (chg !== undefined) patch.chg = !!chg;
  if (bad !== undefined) patch.bad = !!bad;
  if (note !== undefined) patch.note = note;
  res.json({ ok: true, day: cartcheck.setCart(date, Number(i) || 0, patch, req.user?.id || 1) });
});
app.post('/api/cartcheck/cart/add', (req, res) => {
  const { date } = req.body || {};
  if (!date) return res.status(400).json({ error: 'date 필요' });
  res.json({ ok: true, day: cartcheck.addCart(date, req.user?.id || 1) });
});
app.post('/api/cartcheck/cart/remove', (req, res) => {
  const { date, i } = req.body || {};
  if (!date) return res.status(400).json({ error: 'date 필요' });
  res.json({ ok: true, day: cartcheck.removeCart(date, Number(i) || 0, req.user?.id || 1) });
});
app.post('/api/cartcheck/club/add', (req, res) => {
  const { date } = req.body || {};
  if (!date) return res.status(400).json({ error: 'date 필요' });
  res.json({ ok: true, day: cartcheck.addClub(date, req.user?.id || 1) });
});
app.post('/api/cartcheck/club/remove', (req, res) => {
  const { date, i } = req.body || {};
  if (!date) return res.status(400).json({ error: 'date 필요' });
  res.json({ ok: true, day: cartcheck.removeClub(date, Number(i) || 0, req.user?.id || 1) });
});
app.post('/api/cartcheck/check', (req, res) => {
  const { date, key, done } = req.body || {};
  if (!date || !key) return res.status(400).json({ error: 'date, key 필요' });
  res.json({ ok: true, day: cartcheck.toggleCheck(date, key, !!done, req.user?.id || 1) });
});
// 경기팀 반납 4종 토글(배터리·태블릿·무전기·유도키) — 사진 없이 탭 체크.
app.post('/api/cartcheck/return', (req, res) => {
  const { date, key, done } = req.body || {};
  if (!date || !key) return res.status(400).json({ error: 'date, key 필요' });
  res.json({ ok: true, day: cartcheck.toggleReturn(date, key, !!done, req.user?.id || 1) });
});
app.post('/api/cartcheck/stamp', (req, res) => {
  const { date, stamped } = req.body || {};
  if (!date) return res.status(400).json({ error: 'date 필요' });
  const day = cartcheck.setStamp(date, !!stamped, req.user?.id || 1);
  res.json({ ok: !day?.stampError, day });
});
app.post('/api/cartcheck/photo', (req, res) => {
  const { date, leg, image } = req.body || {};
  if (!date || !leg || !image) return res.status(400).json({ error: 'date, leg, image 필요' });
  const day = cartcheck.savePhoto(date, leg, image, req.user?.id || 1);
  if (!day) return res.status(400).json({ error: '잘못된 이미지/구분' });
  res.json({ ok: true, day });
});
app.post('/api/cartcheck/photo/remove', (req, res) => {
  const { date, leg, fname } = req.body || {};
  if (!date || !leg) return res.status(400).json({ error: 'date, leg 필요' });
  res.json({ ok: true, day: cartcheck.removePhoto(date, leg, fname, req.user?.id || 1) });
});
app.get('/api/cartcheck/photo/:fname', (req, res) => {
  const fname = req.params.fname;
  if (!/^[\w.-]+\.(jpg|png)$/.test(fname)) return res.status(400).end();
  res.sendFile(cartcheck.photoPath(fname, req.user?.id || 1), (err) => { if (err) res.status(404).end(); });
});
// 고객 분실물 로그 — 이름(제목) + 선택 사진. 완료 6칸과 독립.
//  ★올리는 순간 경기과 배치표 프로그램으로 같이 간다. 거기서 단추가 달아오른다.
//   어느 카트 · 몇 부인지는 캐디가 안 적는다 — 앱이 아는 것을 붙여 보낸다.
//  ★경기과에 못 닿아도 앱은 멈추지 않는다. 캐디 화면엔 그대로 남고
//   '아직 못 알림'으로 뜬다(sendFail). 다시 올리면 다시 두드린다.
function lostWhere(uid, dateISO) {
  const day = cartcheck.getDay(dateISO, uid) || {};
  const carts = (day.carts || []).filter((c) => c.no);
  const cart = carts.length ? carts[carts.length - 1].no : '';
  // 지금 도는 라운드가 그 물건이 나온 라운드다. 없으면 오늘 첫 라운드.
  let part = '';
  try {
    const rounds = (journal.getDay(dateISO, uid) || {}).rounds || {};
    const now = new Date(), cur = now.getHours() * 60 + now.getMinutes();
    const mins = (t) => { const m = String(t || '').match(/^(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; };
    const past = Object.values(rounds).filter((r) => mins(r.teeTime) >= 0 && mins(r.teeTime) <= cur)
      .sort((a, b) => mins(a.teeTime) - mins(b.teeTime));
    const r = past.length ? past[past.length - 1] : Object.values(rounds)[0];
    if (r && r.part) part = String(r.part).replace(/부$/, '') + '부';
  } catch (e) { part = ''; }
  return { cart, part };
}
app.post('/api/cartcheck/lost/add', async (req, res) => {
  const { date, name, image } = req.body || {};
  if (!date || !name) return res.status(400).json({ error: 'date, name 필요' });
  const uid = req.user?.id || 1;
  let day = cartcheck.addLostItem(date, name, image || null, uid);
  const its = day.lostItems || [];
  const it = its[its.length - 1];
  if (it) {
    const who = myBoardName(req);
    const { cart, part } = lostWhere(uid, date);
    let sent = { ok: false };
    if (who) {
      try {
        sent = await sendLost(who, { appId: lostKey(uid, date, it.id), what: it.name, cart, part, image: image || null });
      } catch (e) { sent = { ok: false }; }
    }
    if (sent.ok) console.log(`[분실물] ${who} · ${it.name} · ${part} ${cart}번 카트 → 경기과`);
    else console.warn(`[분실물] 경기과에 못 알림 — ${who || '이름없음'} · ${it.name}`);
    day = cartcheck.markLostSent(date, it.id, !!sent.ok, uid);
  }
  res.json({ ok: true, day });
});
app.post('/api/cartcheck/lost/remove', async (req, res) => {
  const { date, id } = req.body || {};
  if (!date || !id) return res.status(400).json({ error: 'date, id 필요' });
  const uid = req.user?.id || 1;
  const who = myBoardName(req);
  let held = null;
  if (who) {
    // 경기과가 이미 받아 두었으면 앱에서 지워도 장부는 안 지운다 — 물건이 거기 있다.
    try { const r = await dropLost(who, lostKey(uid, date, id)); if (!r.ok) held = r.error || ''; }
    catch (e) { held = ''; }
  }
  const day = cartcheck.removeLostItem(date, id, uid);
  res.json({ ok: true, day, held });
});
// 카트 소유자 매핑(번호→이름) — 팝업의 '이 카트 주인' 표시용. data/cart-owners.json(수정 가능), mtime 캐시.
let _cartOwners = null, _cartOwnersMtime = -1;
app.get('/api/cart-owners', (req, res) => {
  try {
    const p = path.join(DATA_DIR, 'cart-owners.json');
    const st = fs.statSync(p);
    if (!_cartOwners || st.mtimeMs !== _cartOwnersMtime) { _cartOwners = JSON.parse(fs.readFileSync(p, 'utf8')); _cartOwnersMtime = st.mtimeMs; }
    res.json({ ok: true, owners: _cartOwners });
  } catch { res.json({ ok: true, owners: {} }); }
});

const PORT = Number(process.env.PORT || 3000);
// HOST 기본값은 '0.0.0.0'(기존과 동일 — 홈서버·Tailscale Funnel 무영향). Lightsail 공존 배치에선
//  .env에 HOST=127.0.0.1 로 두어 Apache 리버스 프록시 뒤 로컬 전용 바인딩(외부 직결 차단).
const HOST = process.env.HOST || '0.0.0.0';
// ── 관리자 공지(팩스 출력지) — 회원 앱이 열릴 때 미열람 공지 1건을 '출력 연출'로 표시 ──
//  audience 'admin'이면 관리자 회원에게만(테스트). 'all'이면 전체. 열람하면 seen 기록 → 다시 안 뜸.
app.get('/api/notice/pending', requireAuth, (req, res) => {
  try {
    const uid = Number(req.user.id);
    const isAdmin = adminUserIds().map(Number).includes(uid);
    res.json({ ok: true, notice: noticePendingFor(uid, isAdmin) });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});
app.post('/api/notice/seen', requireAuth, (req, res) => {
  try { const id = String(req.body?.id || ''); if (id) noticeMarkSeen(Number(req.user.id), id); res.json({ ok: true }); }
  catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

// ★한 시간마다 업적을 본다 — 3부는 밤늦게 끝나고 배치표는 그 전에 올라오므로,
//  배치표 한 번만으로는 '오늘 마친 근무'를 놓친다. 새 게 없으면 아무 일도 안 일어난다.
setInterval(() => { sweepTrophies().catch(() => {}); }, 60 * 60 * 1000);
// ★회원 카드 전원 대조 — 5분마다. 검수 교정·카카오·댓글 등 배치표 글 밖에서 카드가 바뀐 것도 잡는다.
setInterval(() => { runMemberAudit('정기').catch(() => {}); comparePart3Shadow('정기'); }, 5 * 60 * 1000);
// 회원 카드 정답률(12/19) — 읽기만, 한 시간에 한 줄 data/card-score.jsonl
setInterval(() => { try { scoreCards(); } catch (e) { console.error('[카드 점수]', e.message); } }, 60 * 60 * 1000);
// ★칠판 v2 그림자(12/19) — 1분마다 기존 배치표 저장소를 읽어 바뀐 부만 data/chalk/날짜.json 에 시각순으로 옮겨 적는다.
//  읽기만 한다(기존 저장소·카드·알림 무영향). 끄기: .env CHALK_SHADOW=0. 설명은 src/chalk.mjs 맨 위.
setTimeout(() => { try { chalkSync(); } catch (e) { console.error('[칠판]', e.message); } }, 20 * 1000);
setInterval(() => { try { chalkSync(); } catch (e) { console.error('[칠판]', e.message); } }, 60 * 1000);
// ★전원 근무 장부(12/31) — 1분마다 그날 배치표에 선 사람 전부를 data/year-work/날짜.json 에, 10분마다 회원 일지의 빈 날을 채운다. 설명은 src/yearwork.mjs 맨 위.
const yearObserve = () => { try { yearwork.observe(); } catch (e) { console.error('[전원 장부]', e.message); } };
const yearFill = () => { try { yearwork.fillMembers(); } catch (e) { console.error('[전원 장부] 채우기:', e.message); } };
setTimeout(yearObserve, 25 * 1000); setInterval(yearObserve, 60 * 1000);
setTimeout(yearFill, 90 * 1000); setInterval(yearFill, 10 * 60 * 1000);
let yearOpenAt = yearwork.openStamp();   // 모니터에서 '지난 기록 열기'를 누르면 10분을 안 기다리고 채운다
setInterval(() => { const t = yearwork.openStamp(); if (t !== yearOpenAt) { yearOpenAt = t; yearFill(); } }, 15 * 1000);
setTimeout(() => { runMemberAudit('시작').catch(() => {}); }, 60 * 1000);
setTimeout(() => { sweepTrophies({ notify: false }).catch(() => {}); }, 20 * 1000);  // 기동 직후 1회는 조용히(재시작 스팸 방지)

app.listen(PORT, HOST, () => console.log(`🌐 서버 실행: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`));

function saveRecent(article, result, ai) {
  const recent = loadJSON('recent.json', []);
  recent.unshift({
    ...article,
    hits: result.hits,
    priority: result.priority,
    aiMessage: ai?.message || null,
    status: ai?.status || null,
    detectedAt: Date.now(),
  });
  saveJSON('recent.json', recent.slice(0, 100));
}

// 본문을 보고 '나(김홍구)'가 글/본문에 직접 언급됐는지.
function mentionsMe(full) {
  const name = (process.env.MY_NAME || '').trim();
  const blob = `${full.subject}\n${full.head || ''}\n${full.text || ''}`;
  return !!(name && blob.includes(name));
}

// 내 부(3부) 티오프 시간대 (이 시간대의 추가/변동만 나와 관련). 기본: 3부=15시 이후.
function myPartHours() {
  const part = (process.env.MY_PART || '3').trim();
  const def = part === '1' ? [5, 10] : part === '2' ? [10, 15] : [15, 24];
  const s = Number(process.env.PART_START_HOUR ?? def[0]);
  const e = Number(process.env.PART_END_HOUR ?? def[1]);
  return [s, e];
}

// 내 부(3부)와 관련된 글인지 판단.
//  - 내 이름/내 부(3부) 언급 → 관련(true)
//  - 다른 부(1·2·4·5부)만 언급 → 무관(false)
//  - 티오프 시간이 있는데 전부 내 부 시간대 밖 → 무관(false)  (예: 아침 6:30 추가 = 1부)
//  - 그 외(부/시간 정보 없음 = 전체 공지 등) → 관련(true)
function partRelevant(full) {
  const part = (process.env.MY_PART || '').trim();
  if (!part) return true;
  const name = (process.env.MY_NAME || '').trim();
  const blob = `${full.subject}\n${full.head || ''}\n${full.text || ''}`;
  if (name && blob.includes(name)) return true;
  if (blob.includes(`${part}부`)) return true;

  const others = ['1부', '2부', '3부', '4부', '5부'].filter((p) => p !== `${part}부`);
  if (others.some((p) => blob.includes(p))) return false; // 다른 부만 언급

  // 티오프 시간대 판별 (HH:MM 들이 있는데 내 부 시간대가 하나도 없으면 무관)
  const [startH, endH] = myPartHours();
  const hours = [...blob.matchAll(/(\d{1,2}):(\d{2})/g)].map((m) => Number(m[1]));
  if (hours.length && !hours.some((h) => h >= startH && h < endH)) return false;

  return true; // 부/시간 단서 없음 → 전체 공지로 보고 통과
}

// 번호표 이미지에서 읽은 순번 명단을 baseline 에 저장 (이후 텍스트-only 변동 계산에 재사용).
function saveRoster(nameList) {
  const b = loadJSON('baseline.json', {}) || {};
  b.spareList = nameList;
  b.rosterAt = Date.now();
  saveJSON('baseline.json', b);
  console.log(`[명단 저장] 번호표에서 ${nameList.length}명 순번 확보`);
}

// 배치표 조 표시(dayStatus)로 role 을 코드가 확정 (Gemini role 오판 방지) + 메시지 정리.
function deriveScheduleRole(ai) {
  const name = (process.env.MY_NAME || '').trim();
  const part = (process.env.MY_PART || '').trim();
  const ds = ai.dayStatus || '';
  const d = ai.dateLabel || '';
  let role = ai.role || 'unknown';
  if (/휴무|휴가|병가/.test(ds)) role = 'off';
  else if (/\b54\b|54/.test(ds)) role = 'work';
  else if (new RegExp(`${part}부`).test(ds) || /2\s*[,、]\s*3/.test(ds)) role = 'spare';
  const offKind = /병가/.test(ds) ? '병가' : /휴가/.test(ds) ? '휴가' : '휴무';
  const message = role === 'off' ? (offKind === '휴무' ? `${name}님, ${d} 휴무입니다. 편히 쉬세요` : `${name}님, ${d} ${offKind}로 확인됐어요. 편히 쉬세요`)
    : role === 'work' ? `${name}님, ${d} 근무입니다 (출근 확정)`
    : role === 'spare' ? `${name}님, ${d} ${part}부 스페어(대기)입니다.`
    : (ai.message || `${name}님, ${d} 배치표 확인하세요`);
  return { ...ai, role, status: role, message };
}

// 배치표에서 뽑은 '오늘의 김홍구 기준점 + 3부 스페어 명단'을 저장.
function saveBaseline(full, ai) {
  const baseline = {
    date: ai.dateLabel || full.writeDate || '',
    name: (process.env.MY_NAME || '').trim(),
    part: ai.part || `${(process.env.MY_PART || '').trim()}부`,
    role: ai.role || ai.status || '',
    dayStatus: ai.dayStatus || '',
    spareList: Array.isArray(ai.spareList) ? ai.spareList : [],
    myIndex: ai.myIndex ?? null,
    articleId: full.id,
    savedAt: Date.now(),
  };
  saveJSON('baseline.json', baseline);
  console.log(`[기준점 저장] ${baseline.date} ${baseline.role} (스페어 ${baseline.myIndex ?? '-'}/${baseline.spareList.length}명)`);
}

// (구) 순번/티오프 계산 헬퍼(turnResult/computeTurnFromRoster/refineTurn)는 judge.mjs 로 대체되어 제거함.
//     이전 버전은 git tag backup-pre-redesign-2026-07-14 에 보존.

// (미사용) AI 결과 시그니처 — 현재 dedup 은 notifyForArticle 이 글번호 기반으로 직접 처리.
function stateSig(full, ai) {
  if (!ai || ai.found === false) return null;
  const d = ai.dateLabel || full.writeDate || '';
  if (ai.role) return `${full.id}|sch|${d}|${ai.role}|${ai.teeTime || ''}`;
  if (ai.status) return `${full.id}|turn|${d}|${ai.status}|${ai.remaining ?? ''}|${ai.cutoffName || ''}|${ai.teeTime || ''}`;
  return null;
}

const CHANGE_MENU_ID = process.env.CHANGE_MENU_ID || '13';     // 당일 변동사항
const SCHEDULE_MENU_ID = process.env.SCHEDULE_MENU_ID || '2';  // 배치 시간표(배치표)

// (알림 제목 스위치는 여기 있었지만 아무도 부르지 않는 죽은 코드였다 — 그래서 judge.mjs 쪽과
//  조용히 갈라져 있었다. 제목은 이제 notifytext.mjs의 statusTitle 한 곳에서만 짓는다.)

// 피드에 저장할 항목 (관련·무관 모두 — 데이터는 절대 안 버린다). 회원별 피드.
function saveRecentV2(full, out, userId = 1) {
  const v = out.rawVerdict || {};
  // 같은 글(id)이 재처리되면 중복 행을 만들지 않고 최신 것으로 교체(맨 위로).
  const recent = freshFeed(loadUserJSON(userId, 'recent.json', [])).filter((x) => x.id !== full.id);
  recent.unshift({
    id: full.id, subject: full.subject, writer: full.writer, url: full.url,
    menuId: full.menuId, menuName: full.menuName, writeDate: full.writeDate,
    aiMessage: out.relevant ? out.body : (v.summary || null),
    status: out.status || null,
    category: v.category || null,
    relevant: !!out.relevant,
    push: out.push,
    part: out.part || null,
    priority: out.push === 'high' ? 'high' : 'info',
    detectedAt: Date.now(),
  });
  saveUserJSON(userId, 'recent.json', recent.slice(0, 100));
}

// 카톡(단톡방 포워더)發 글인가? — 소식 피드에서 원문·방이름을 숨기고 '배치표 변동'으로만 표기하기 위한 판별.
const isKakaoSource = (full) => String(full?.id || '').startsWith('ingest-') || full?.menuName === '카톡';
setMemberRoundDeps({ saveRecent: saveRecentV2, isKakao: isKakaoSource });

// 배치표 판정에서 '오늘 내 기준(부/역할/순번/티오프)'을 뽑아 저장 → 다음 글 판단 앵커.
function saveBaselineFromVerdict(full, v) {
  const s = v.myStatus;
  const role = (s === 'work' || s === 'assigned' || s === 'your_turn') ? 'work'
    : s === 'off' ? 'off' : (s === 'spare' || s === 'waiting') ? 'spare' : '';
  const baseline = {
    date: v.dateLabel || full.writeDate || '',
    name: (process.env.MY_NAME || '').trim(),
    part: `${(process.env.MY_PART || '').trim()}부`,
    role, myPosition: v.myPosition ?? null, teeTime: v.teeTime || '',
    articleId: full.id, savedAt: Date.now(),
  };
  saveJSON('baseline.json', baseline);
  console.log(`[기준표] ${baseline.date} ${role || '?'} pos=${baseline.myPosition ?? '-'} tee=${baseline.teeTime || '-'}`);
}

// 새 두뇌(judge)로 '오늘 상황판'에 비추어 판단 → 피드-우선 저장 → 상황판 갱신
// → 번복 감지 + 확신도 라우팅으로 푸시.  push: 'high' | 'check' | 'low'
const envMember = () => {
  const p = getProfile(1) || {};
  return {
    name: (process.env.MY_NAME || '김홍구').trim(),
    part: (process.env.MY_PART || '3').trim(),
    commuteMin: Number.isFinite(Number(p.commute_min)) ? Number(p.commute_min) : Number(process.env.COMMUTE_MIN ?? 60),
  };
};

// ── 배치표 '조용한 수정'(같은 글의 이미지만 교체) 감지 ─────────────────
//  네이버는 글을 수정해도 목록 맨 위로 올리지 않아, 새 글만 보는 크롤러는 못 본다.
//  → 현재 배치표 글을 주기적으로 다시 읽어, 첨부 이미지가 바뀌면 재판독.
//    회원 본인의 티오프가 바뀌었으면 ⚠️ 강한 알림(변경됐어요!)이 그대로 나간다.
//    (이미지가 그대로면 Gemini를 호출하지 않으므로 비용 낭비 없음)
const BOARD_WATCH_FILE = 'boardwatch.json';
let boardWatch = loadJSON(BOARD_WATCH_FILE, null); // { id, fp, dateLabel, at } — 3부 정본 감시(단일)
// ★1·2부 단독 배치표 수정 감지 — 3부 boardWatch(단일)로는 1/2부를 못 봐서 '1·2부 수정본이 게시글로
//  올라와도 모니터 판독이 안 바뀌던' 문제(사용자 지적). 부별로 최신 단독 배치표를 감시해 이미지 교체 시 재판독.
const PART_BOARD_WATCH_FILE = 'partboardwatch.json';
let partBoardWatch = loadJSON(PART_BOARD_WATCH_FILE, {}); // { '1': {id,fp,dateLabel,at}, '2': {...} }
// 이미지 지문 — URL 경로 + 콘텐츠 서명(길이·최종수정)으로 '조용한 수정(같은 글 이미지 교체)'을 잡는다.
//  네이버는 재업로드 시 보통 URL도 바뀌지만(그건 경로로 잡힘), 같은 URL로 바이트만 갈리는 경우·CDN 캐시
//  엣지케이스까지 HEAD의 content-length·last-modified로 함께 본다(본문 다운로드 없음 → 무비용·무LLM).
//  HEAD 실패 시 URL 경로만으로 폴백 → 기존 동작 보존(회귀 0). ETag은 네이버가 안 줌 → 길이+최종수정 사용.
const IMG_FP_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Referer': 'https://cafe.naver.com/',
};
async function imageContentSig(u) {
  const base = String(u).split('?')[0];
  try {
    const res = await fetch(u, { method: 'HEAD', headers: IMG_FP_HEADERS, signal: AbortSignal.timeout(8000) });
    const sig = [res.headers.get('etag'), res.headers.get('content-length'), res.headers.get('last-modified')].filter(Boolean).join(',');
    return sig ? `${base}#${sig}` : base;
  } catch { return base; }
}
async function imgFingerprint(full) {
  const urls = full.images || [];
  if (!urls.length) return '';
  return (await Promise.all(urls.map(imageContentSig))).join('|');
}
// '전체(정본) 배치표' 판독인지 — 순번표 신뢰 + 날짜 + (팀수 또는 커트) + 최소 순번수.
//  '금일 변동 사항입니다' 류 부분 글은 teeGrid는 있어도 dateLabel·teamCount·cutoff가 비어,
//  이걸로 정본을 덮으면 배치표 검수·판독 스냅샷(lastboard)이 옛/부분 표로 오염된다.
function isAuthoritativeBoard(v) {
  if (!v || v.rosterReliable !== true) return false;
  if (!String(v.dateLabel || '').trim()) return false;
  if (!(Number(v.teamCount) > 0 || Number(v.cutoffPosition) > 0)) return false;
  return Array.isArray(v.part3Roster) && v.part3Roster.length >= 9;
}

async function rememberBoard(full, out) {
  const v = out && out.rawVerdict;
  const isBoardGrid = (full.images || []).length && v && Array.isArray(v.teeGrid) && v.teeGrid.length;
  if (!isBoardGrid) return; // 티오프표(teeGrid)를 실제로 읽은 '본배치표'만 감시 대상
  // (가배치 보류는 notifyForArticle 한 곳에서만 판단한다 — 거기서 걸리면 여기까지 오지 않는다.
  //  두 군데서 물어보면 '한 장만 붙잡는' 계수가 어긋난다.)
  const newImg = (full.images || [])[0] || '';
  // ★약한 변동 판독이 정본 배치표를 덮지 않도록 가드(board 스냅샷 보호 — 회원 처리·푸시엔 무관).
  //  기존이 정본이고 이번이 정본이 아니면 구조 데이터는 유지. 단, 날짜가 명백히 다른 '새 날짜 배치표'는 통과.
  const prev = loadJSON('lastboard.json', null);
  if (prev && isAuthoritativeBoard(prev.rawVerdict) && !isAuthoritativeBoard(v)) {
    const pd = String(prev.dateLabel || '').trim(), nd = String(v.dateLabel || '').trim();
    const newDay = pd && nd && pd !== nd;
    // ★검수가 '본배치표에서 얼고 이후 변동엔 안 움직이던' 문제 해소 —
    //  비정본이어도 '쪼그라들지 않고(명단·티오프 기존 이상) 날짜를 잃지 않는' 완전한 변동/당추 판독은
    //  검수를 갱신한다(대시보드·알림과 동행). 약한 부분 재크롭(줄어들거나 날짜 소실)만 정본 보호로 막는다.
    const prevRoster = (prev.rawVerdict?.part3Roster || []).filter(Boolean).length;
    const newRoster = (v.part3Roster || []).filter(Boolean).length;
    const prevGrid = (prev.rawVerdict?.teeGrid || []).length;
    const newGrid = (v.teeGrid || []).length;
    const shrank = newRoster < prevRoster || newGrid < prevGrid;       // 명단·티오프가 줄어듦 = 약한 재크롭
    // ★카톡 자동캡처 배치표는 '날짜 헤더'가 크롭 밖이라 dateLabel이 비어 non-authoritative가 된다.
    //  그러나 명단·티오프가 완전(신뢰·비축소)한 '같은 날 라이브 배치표'는 정본 구조를 갱신해야 한다 —
    //  안 그러면 오후 당추 성장분이 아침 카페 정본에 얼어붙어 '읽고도 안 올라감'(프리즈). prev 날짜를 상속해 authoritative 유지.
    const datelessLiveBoard = !newDay && !nd && !shrank
      && v.rosterReliable === true
      && Array.isArray(v.part3Roster) && v.part3Roster.length >= 9
      && (Number(v.teamCount) > 0 || Number(v.cutoffPosition) > 0);
    if (datelessLiveBoard) {
      v.dateLabel = pd;   // 같은 날 → 정본 날짜 상속(이제 authoritative) → 아래 정상 저장 경로로 구조 반영
      // ★관리자 교정 보존 — 오늘 검수로 고친 '같은 크기' 배치표의 카톡 재캡처면, 자동 오독이 교정 이름을
      //  되돌리지 않게 교정 이름·근태·표식을 유지한다. (명단수가 늘어난 성장분은 새 판독 채택 —
      //   당추 중간삽입은 순번이 밀리므로 위치기반 복사가 오염을 낳음 → 동일 명단수일 때만 보존.)
      const pv = prev.rawVerdict;
      if (pv && pv._adminCorrected && prevRoster === newRoster && Array.isArray(pv.part3Roster) && pv.part3Roster.length) {
        // ★사람이 고친 칸만 지킨다 — 명단을 통째로 되쓰지 않는다.
        //  통째로 되쓰면 새 배치표의 진짜 변경(대바)까지 같이 막힌다. 2026-08-23 #27554에서
        //  10번 조하빈↔16번 오동현 대바가 15:06 교정본에 막혀 앱에 끝내 안 떴다.
        //  '오독으로부터 교정을 지킨다'와 '새 사실을 막는다'는 다르다.
        // ★목록이 '있으면' 그 목록이 전부다 — 비어 있으면 지킬 게 없다는 뜻이지 전부 지키라는 뜻이 아니다.
        //  (없을 때만 옛 교정본으로 보고 통째로 지킨다.)
        const kept = (pv._adminCorrected && pv._adminCorrected.names) || null;
        if (kept) {
          const hit = [];
          for (const [posStr, nm] of Object.entries(kept)) {
            const i = Number(posStr) - 1;
            if (i < 0 || i >= v.part3Roster.length) continue;
            if (String(v.part3Roster[i] || '') === String(nm || '')) continue;   // 이미 같다 — 손댈 것 없음
            hit.push(`${i + 1}번 ${v.part3Roster[i] || '(빈칸)'}→${nm}`);
            v.part3Roster[i] = nm;
          }
          if (hit.length) console.log(`·  [교정보존] 사람이 고친 ${hit.length}칸만 지킴: ${hit.slice(0, 6).join(' · ')}${hit.length > 6 ? ` 외 ${hit.length - 6}` : ''}`);
        } else {
          // 옛 교정본(고친 칸 목록이 없다) — 종전대로 명단을 통째로 지킨다. 다음 교정부터 칸 단위가 된다.
          v.part3Roster = pv.part3Roster.slice();
          console.log('·  [교정보존] 고친 칸 목록이 없는 옛 교정본 — 명단 통째로 유지(다음 교정부터 칸 단위)');
        }
        if (pv.crewDuty) v.crewDuty = pv.crewDuty;
        v._adminCorrected = pv._adminCorrected;
        console.log(`·  lastboard 갱신 — 카톡 라이브(#${full.id}) 구조 반영 + 관리자 교정 이름 보존(동일 명단수 ${newRoster})`);
      } else {
        console.log(`·  lastboard 갱신 — 카톡 라이브 배치표(#${full.id}) 날짜 상속(${pd}) → 정본 구조 반영(명단 ${newRoster}·티 ${newGrid}·컷 ${v.cutoffPosition || v.teamCount})`);
      }
    } else {
      const weak = shrank || !nd;   // 줄어듦 또는 (불완전한데)날짜 소실 = 약한 판독
      if (!newDay && weak) {
        // ★구조(순번·커트)는 정본 유지하되 '원본 배치표'로 띄울 최신 3부 이미지는 갱신 —
        //  당추가 그려진 변동본 이미지가 옛 기본 이미지에 가려지지 않게(검수·판독의 원본 이미지 신선도).
        if (newImg && String(prev.latestImageId || prev.id) !== String(full.id)) {
          prev.latestImage = newImg; prev.latestImageId = String(full.id); prev.latestImageAt = Date.now();
          saveJSON('lastboard.json', prev);
          console.log(`·  lastboard 구조 유지 + 최신 3부 이미지 갱신(#${full.id}) — 정본 #${prev.id}`);
        } else {
          console.log(`·  lastboard 유지 — 약한 변동 판독(#${full.id})이 정본 배치표(#${prev.id})를 덮지 않음`);
        }
        return;
      }
    }
  }
  boardWatch = { id: String(full.id), fp: await imgFingerprint(full), dateLabel: v.dateLabel || '', at: Date.now() };
  saveJSON(BOARD_WATCH_FILE, boardWatch);
  // ★관리자 교정 보존 — 같은 배치표(같은 id·같은 날) 재판독이면, 검수에서 고친 이름(part3Roster)·근태·교정표식을
  //  유지한다. 자동 판독이 다시 '서동명'으로 읽어도 관리자가 '서동환'으로 고친 걸 되돌리지 않게. (다른 글/다른 날이면 정상 갱신.)
  if (prev && prev.rawVerdict && prev.rawVerdict._adminCorrected && String(prev.id) === String(full.id)) {
    const pv = prev.rawVerdict;
    const pd = String(prev.dateLabel || '').trim(), nd = String(v.dateLabel || '').trim();
    if (!(pd && nd && pd !== nd)) {   // 같은 날
      if (Array.isArray(pv.part3Roster) && pv.part3Roster.length) v.part3Roster = pv.part3Roster.slice();
      if (pv.crewDuty) v.crewDuty = pv.crewDuty;
      v._adminCorrected = pv._adminCorrected;
      console.log(`·  lastboard 재판독(#${full.id}) — 관리자 교정 이름·표식 보존`);
    }
  }
  // ★새 본배치표면 인턴 수동지정을 버린다 — 지정은 '그 배치표의 그 칸'이지 '그 날짜'가 아니다.
  //  같은 글 재판독(#같음)이면 그대로 둔다. 그게 "수동이 자동을 이긴다"가 원래 지키려던 경우다.
  //  ★여기서 지워야 아래 회원 처리·검수가 새 배치표의 자동 판독을 그대로 쓴다. 순서가 곧 규칙이다.
  if (prev && String(prev.id) !== String(full.id)) {
    try {
      const r = clearInternsOnNewBoard(keyFromLabel(v.dateLabel || '') || '', '3', String(full.id));
      if (r && r.cleared) {
        console.log(`·  [인턴] 새 본배치표 #${full.id} — 이전 배치표(#${r.fromBoard}) 기준 수동 지정 ${r.cleared.length}칸을 버렸습니다(자동 판독을 따릅니다).`);
        // ★알림은 '버릴 게 실제로 있었을 때'만. 빈 지정('인턴 없음'이라고 못박아둔 것)을 지우는 건
        //  관리자가 할 일이 생기지 않는 일이다 — 그걸 폰으로 보내면 다음부터 이 알림을 안 읽는다.
        //  (2026-08-27 #27618에서 0칸짜리 알림이 실제로 나갔다.)
        if (r.cleared.length) {
          raiseBoardIssue({ kind: 'intern_reset', part: 3, articleId: full.id,
            from: r.fromBoard, tees: r.cleared.map((t) => `${t.time}${t.course}`) });
        }
      }
    } catch (e) { console.error('인턴 지정 초기화 실패:', e.message); }
  }
  // ★가입 소급용: 이 배치표의 판독결과(rawVerdict)+원문을 저장 → 중간 가입 회원이 Gemini 재호출 없이 반영받게.
  //  latestImage* = '원본 배치표' 표시 이미지 추적(정본 판독이면 자기 이미지가 곧 최신).
  saveJSON('lastboard.json', { id: String(full.id), dateLabel: v.dateLabel || '', article: full, rawVerdict: v, at: Date.now(),
    latestImage: newImg, latestImageId: String(full.id), latestImageAt: Date.now() });
  // ★카페가 새 배치표를 실제 판독·기록함 → 카톡 '낡음' 경보 해제(카페가 따라잡음). 카톡 전용이면 경보 유지.
  try { const st = loadJSON('board-stale.json', null); if (st && st.since) { saveJSON('board-stale.json', null); console.log('·  [신선도] 카페 새 배치표 기록 — 카톡 낡음 경보 해제'); } } catch { /* noop */ }
}

// ★짧은 수정본 막기(프레임 보호)의 '정본 틀' — 그 부 배치표 기록(판독 순간 기록). 모든 부 같은 출처(12/8).
//  예전엔 1번 회원 카드의 명단(today.roster3)을 틀로 썼고 3부에만 걸었다 — 회원 카드가 배치표의 기준이 되는 거꾸로 된 구조.
function frameOf(part) {
  try {
    const b = readPart(part, { snapshot: true });
    if (!b || !b.roster.length) return null;
    // 근무일은 부별 도장(targetISO)이 가장 정확하다 — 저장소 맨 위 날짜라벨은 다른 부의 것일 수 있다.
    const iso = String(b.targetISO || '');
    const dl = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일` : (b.dateLabel || '');
    // 근무선(cut)은 지금 값(live)으로 — 글로 온 커트 이동이 반영된 선이어야 "○○님까지"의 같은 이름 두 자리 중 맞는 쪽을 고른다.
    let cut = 0; try { cut = Number(readPart(part)?.cut) || Number(b.cut) || 0; } catch { cut = Number(b.cut) || 0; }
    return { roster: b.roster, teeGrid: b.teeGrid, dateLabel: dl, cut };
  } catch { return null; }
}

// ★검수 교정 소급 — 모든 부 같은 규칙(12/8 3단계). 예전엔 3부(lastboard)만 이 보호가 있어서, 1·2부는 검수에서
//  고쳐 놓아도 같은 날 다음 사진이 오면 판독기의 옛 오독으로 되돌아갔다.
//  규칙(3부에서 실사고로 다듬어진 것 그대로):
//   · 이 부 배치표가 검수에서 교정됐고(_adminCorrected), 같은 날이며,
//   · 같은 글을 다시 읽었거나 이번 판독이 정본만 못하면(약한 변동·부분 크롭) → 교정 명단·근태·티오프를 얹는다.
//   · 단 '더 많이 읽은' 판독은 덮지 않는다 — 교정본이 짧다는 건 그 교정이 옛 배치표의 것이라는 뜻(8/26 사고).
//   · 덮은 뒤 근무선 안 티오프 구멍을 다시 세어 관리자에게 알린다.
//  돌려주는 값: 얹었으면 true.
function carryCorrection(v, full, part) {
  if (!v) return false;
  const c = readPart(part, { snapshot: true });
  if (!c || !c.adminCorrected) return false;
  // ★대바는 사진에 찍히지 않는다. 관리자가 검수에서 사람을 바꿔 넣어도 원본 사진엔 옛 이름이 그대로라,
  //  그 사진을 다시 읽는 순간 언제나 교정 전으로 돌아간다(8/21 #27496: 조하빈↔김홍구 대바가 1분 만에 되돌아감).
  const sameArticle = String(c.partArticleId || '') === String(full.id || '');
  const weaker = !isAuthoritativeBoard(v);
  if (!(sameArticle || weaker)) return false;
  const isoC = String(c.targetISO || ''), isoV = worklog.labelToISO(v.dateLabel || '') || '';
  if (isoC && isoV && isoC !== isoV) return false;   // 같은 날만
  const tag = `${part}부`;
  const newRoster = Array.isArray(v.part3Roster) ? v.part3Roster : [];
  if (c.roster.length && c.roster.length >= newRoster.length) v.part3Roster = c.roster.slice();
  else if (c.roster.length) console.log(`·  [교정소급 ${tag}] 명단은 안 덮음 — 이번 판독이 더 길다(교정 ${c.roster.length}명 < 판독 ${newRoster.length}명)`);
  if (c.crewDuty && Object.keys(c.crewDuty).length) v.crewDuty = { ...c.crewDuty };
  const newTees = Array.isArray(v.teeGrid) ? v.teeGrid : [];
  if (c.teeGrid.length && c.teeGrid.length >= newTees.length) v.teeGrid = c.teeGrid.slice();
  else if (c.teeGrid.length) console.log(`·  [교정소급 ${tag}] 티오프는 안 덮음 — 이번 판독이 더 많다(교정 ${c.teeGrid.length}칸 < 판독 ${newTees.length}칸)`);
  v._adminCorrected = c.adminCorrected;
  console.log(`·  [교정소급 ${tag}] #${full.id} 검수 교정 명단/티오프를 회원 처리에 적용(검수·대시보드·알림 일치)`);
  // ★덮은 뒤에 다시 센다 — 소급이 표를 바꿔놓고도 아무도 다시 안 세던 자리.
  const cutNow = Number(v.cutLine) || Number(v.cutoffPosition) || 0;
  const gapNow = teeGaps(v.teeGrid || [], cutNow);
  if (gapNow.length) {
    console.warn(`⚠️ [교정소급 ${tag}] 근무선 ${cutNow}번까지인데 티오프가 없는 순번 ${gapNow.slice(0, 8).join('·')}${gapNow.length > 8 ? ` 외 ${gapNow.length - 8}개` : ''} — 검수에서 확인이 필요합니다.`);
    raiseBoardIssue({ kind: 'grid_short', part: Number(part) || 3,
      teeMax: (v.teeGrid || []).reduce((m, t) => Math.max(m, Number(t.pos) || 0), 0),
      cut: cutNow, miss: gapNow.slice(0, 20), articleId: full.id });
  }
  return true;
}

// ★부 차별 없는 저장 2단계(12/8) — 3부도 1·2부와 '같은 저장소·같은 모양·같은 규칙'으로 기록한다.
//  지금까지 3부는 lastboard.json(따로 모양·따로 덮어쓰기 규칙)에만 있었고, 그 기록이 자주 얼어서 빈틈을
//  '가장 최근 3부 회원 카드'로 메웠다(effectivePart3Verdict) — 배치표가 회원 카드에 기대는 거꾸로 된 구조.
//  ★이 단계는 '나란히 기록'만 한다: 회원 카드·화면은 아직 lastboard를 읽는다. 두 기록이 어디서 갈리는지
//   data/part3-shadow.jsonl에 남겨, 읽는 쪽을 하나씩 옮길 때 근거로 쓴다(숫자로 확인 후 전환).
//  규칙은 1·2부 저장(부별 판독 루프의 setBoardPart)과 한 글자도 다르지 않게 — 범위·옛 배치표 막기·같은 날 나중 글 우선·
//  수정본 명단 반토막 막기. 단 섀도 기간엔 관리자 알림을 띄우지 않는다(같은 일이 lastboard 쪽에서 이미 알린다).
function recordPart3InCommonStore(full, out, readParts, isBoardWithPart3) {
  const vp = out && out.rawVerdict;
  if (!vp || !Array.isArray(vp.part3Roster) || !vp.part3Roster.length) return;
  if ((full.images || []).length && !isBoardWithPart3) return;   // 3부 표가 없는 사진
  const boardTables = Array.isArray(vp.boardTables) ? vp.boardTables : [];
  const isFullBoard = /전체|전부/.test(full.subject || '') || boardTables.length >= 2 || (readParts || []).length >= 2;
  const nISO = worklog.labelToISO(vp.dateLabel || '') || '';
  if (!isFullBoard) {
    const prev = (loadBoardPartsStore()?.parts || {})['3'] || null;
    const prevN = (prev?.roster || []).filter((x) => String(x || '').trim()).length;
    if (prev && prevN >= 5 && String(prev._targetISO || '') === nISO && vp.part3Roster.length < prevN * 0.6) {
      console.warn(`⚠️ [3부 공용 저장] 수정본 명단 ${prevN}명 → ${vp.part3Roster.length}명 — 못 읽은 것으로 보고 예전 그대로 둡니다(1·2부와 같은 규칙)`);
      return;
    }
  }
  const scope = boardScope(full, vp, null, readParts);
  setBoardPart(full.id, { at: Date.now(), dateLabel: vp.dateLabel || '', subject: full.subject || '',
    image: (full.images && full.images[0]) || '', url: full.url || '', scope: scope.parts, scopeSource: scope.source }, full, '3', {
    roster: vp.part3Roster.slice(),
    teeGrid: Array.isArray(vp.teeGrid) ? vp.teeGrid : [],
    teeTimes: Array.isArray(vp.teeTimes) ? vp.teeTimes : [],
    teamCount: Number(vp.teamCount) || 0,
    internTees: Array.isArray(vp.internTees) ? vp.internTees : [],
    internCount: Number(vp.internCount) || 0,
    cutoffPosition: Number(vp.cutoffPosition) || null,
    cutoffName: vp.cutoffName || '',
    crewDuty: vp.crewDuty || {},
    rosterReliable: !!vp.rosterReliable,
    uncertain: vp._uncertain || '',
    ...(vp._adminCorrected ? { _adminCorrected: vp._adminCorrected } : {}),
    ...(vp._gridFlaw ? { _gridFlaw: vp._gridFlaw } : {}),
  });
  comparePart3Shadow('board');
}

// 3부 두 기록(옛 lastboard 최신본 vs 공용 저장소)이 갈리는 곳을 남긴다 — 바뀔 때만 한 줄.
let _p3ShadowSig = '';
function comparePart3Shadow(reason) {
  try {
    const st = loadBoardPartsStore();
    const p3 = st?.parts?.['3'];
    const lb = loadJSON('lastboard.json', null);
    if (!p3 || !lb || !lb.rawVerdict) return;
    const ev = effectivePart3Verdict(lb) || {};
    const isoA = worklog.labelToISO(ev.dateLabel || lb.dateLabel || '') || '';
    const isoB = String(p3._targetISO || '');
    const nk = (x) => String(x || '').replace(/\s/g, '');
    const A = (ev.part3Roster || []).map(nk), B = (p3.roster || []).map(nk);
    const nameDiff = [];
    for (let i = 0; i < Math.max(A.length, B.length); i++) if ((A[i] || '') !== (B[i] || '')) nameDiff.push(`${i + 1}:${A[i] || '-'}/${B[i] || '-'}`);
    const tees = (g) => new Set((g || []).filter((t) => t && t.time).map((t) => `${t.pos}@${t.time}${/IN/i.test(t.course) ? 'I' : 'O'}`));
    const ta = tees(ev.teeGrid), tb = tees(p3.teeGrid);
    const teeDiff = [...ta].filter((x) => !tb.has(x)).map((x) => `옛만 ${x}`).concat([...tb].filter((x) => !ta.has(x)).map((x) => `새만 ${x}`));
    const cutA = Number(ev.cutoffPosition) || 0, cutB = Number(p3.cutoffPosition) || 0;
    const same = isoA === isoB && !nameDiff.length && !teeDiff.length && cutA === cutB;
    const sig = same ? `same|${isoA}` : `${isoA}/${isoB}|${nameDiff.join(',')}|${teeDiff.join(',')}|${cutA}/${cutB}`;
    if (sig === _p3ShadowSig) return;
    _p3ShadowSig = sig;
    appendJSONL('part3-shadow.jsonl', { at: Date.now(), reason, same, day: { old: isoA, new: isoB },
      cut: { old: cutA, new: cutB }, names: nameDiff.slice(0, 40), tees: teeDiff.slice(0, 40),
      oldId: String(ev._effArticleId || lb.id || ''), newId: String(p3._articleId || '') });
    console.log(`·  [3부 두 기록 비교] ${same ? '같음' : `다름 — 날짜 ${isoA}/${isoB} · 이름 ${nameDiff.length}칸 · 티오프 ${teeDiff.length} · 커트 ${cutA}/${cutB}`}`);
  } catch (e) { console.error('[3부 두 기록 비교 오류]', e.message); }
}

// 가입/프로필 저장 직후: 지금 배치표(모든 부)를 이 회원 하나에만 다시 적용한다. 알림 없음. 오늘·미래 날짜만.
//  (백대기 도중 가입 등, 배치표 처리가 끝난 뒤 들어온 회원의 상황판이 비어 보이는 빈틈 방지 — 판독 재호출 없음)
//  ★모든 부 한 벌(12/9) — 예전엔 3부(lastboard·18시간 이내·카드 직접 덮기)와 1·2부(공용 저장소·오늘 이후·회원 처리)
//   두 벌이었다. 이제 같은 읽기 문(readParts)·같은 날짜 기준·같은 회원 처리(processMemberRound)로.
async function backfillFromBoards(userId, member) {
  let n = 0;
  try {
    const todayK = todayISOKST();
    const all = readParts();
    for (const p of ['1', '2', '3']) {
      const b = all[p];
      if (!b || !b.roster.length) continue;
      const iso = b.targetISO || worklog.labelToISO(b.dateLabel || '') || '';
      if (!iso || iso < todayK) continue;                       // 지난 날 배치표는 소급 안 함
      const cut = Number(b.cut) || 0;
      const vp = { part: p, category: '배치표', relevant: true, rosterReliable: !!b.rosterReliable,
        dateLabel: b.dateLabel || '', part3Roster: b.roster.slice(), teeGrid: b.teeGrid.slice(), teeTimes: b.teeTimes.slice(),
        teamCount: Number(b.teamCount) || 0, cutoffPosition: cut,
        cutoffName: b.cutoffName || String(b.roster[cut - 1] || '').replace(/\(.*?\)/g, '').trim(), crewDuty: { ...(b.crewDuty || {}) } };
      if (b.internTees.length) { vp.internTees = b.internTees.slice(); vp.internCount = b.internTees.length; }
      const pseudo = { id: 'signup-' + iso + '-' + p + '-' + Date.now(), subject: p + '부 가입 소급', text: '', writeDate: Date.now(), images: [] };
      const win = partWindow(p);
      const mp = { name: member.name, part: p, home: String(member.home || '3'), commuteMin: Number(member.commuteMin), teeMin: win.min, teeMax: win.max };
      const mo = interpretForMember(pseudo, vp, mp, loadToday(userId, p));
      await processMemberRound(userId, mp, mo, pseudo, { noPush: true, crewDuty: vp.crewDuty });
      const t = loadToday(userId, p);
      if (t && Number(t.myPosition) > 0) { n++; console.log(`↩️  회원 ${userId}(${member.name}) 가입 소급: ${p}부 ${t.date} ${t.myPosition}번 ${statusKo(t.status)}`); }
    }
  } catch (e) { console.error('가입 소급 오류:', e.message); }
  return n;
}

// ── ★단독 부-배치표 라우터(1·2부) ── "2부배치표입니다"처럼 특정 부만 온 배치표를 3부 판독경로에 넣으면
//  3부로 오독해 정본(lastboard)·3부 회원을 오염시킨다. 제목의 명시 부를 감지해 3부 코드에 진입시키지 않고,
//  '그 부'만 판독→모니터(board-parts) 저장 + 그 부 회원 처리(모든 부 같은 processMemberRound).
function detectDeclaredBoardPart(full) {
  const s = String(full?.subject || '');
  const m = s.match(/([123])\s*부\s*(?:배치표|번호표|시간표)/);
  if (m) return m[1];       // '1'|'2'|'3' 명시 배치표
  // ★1·2부 '수정/변동' 글: 부와 '배치표' 사이에 다른 말(수정 등)이 껴서 위 정규식이 놓치던 케이스.
  //  제목에 '1부'/'2부'가 있고(3부 언급은 없음) 배치·변동 키워드가 함께면 그 부로 라우팅
  //  (예: "2부 수정 배치표", "2부 대바 반영", "2부 커트 변동"). 3부 언급 있으면 기존 3부 경로 유지(불변).
  const pm = s.match(/([12])\s*부/);
  if (pm && !/3\s*부/.test(s) && /(배치|번호표|시간표|수정|변동|추가|대바|대기\s*바꿈|커트|컷|마감|재배치|순번|스페어)/.test(s)) return pm[1];
  return null;              // 전체/불명확 → 기존 3부 경로
}

// ★시스템 전체 관련성 — '회원#1 3부'가 아니라 '어느 부·어느 회원에게든 일정 영향'이 있으면 true.
//  다중 부 방향 반영: 남의 부 배치표·텍스트 당추도 아래 1·2부 감지 블록(부별 흡수)에 닿게 통과시킨다.
//  cheapRelevance(3부 1인 기준, 남의 부·창 밖이면 폐기)를 대체하는 게이트. 순수 잡담/사진/광고/타인 개인근태만 false.
function systemRelevant(full) {
  const t = `${full?.subject || ''} ${full?.text || ''}`;
  if (Array.isArray(full?.images) && full.images.length && /배치표|번호표|시간표/.test(full?.subject || '')) return true; // 배치표 이미지(어느 부든)
  if (/[123]\s*부/.test(t)) return true;                                    // 부 명시(1·2·3)
  // ★'당일 변동사항' 게시판에 사진이 붙은 글은 배치표다 — 12/16 #30924 '13팀 그대로~ 시간변동만 있습니다'(사진)가
  //  아래 말들에 안 걸려 통째로 버려졌고, 바뀐 티오프가 앱에 안 들어갔다(사용자 지적).
  if (Array.isArray(full?.images) && full.images.length && /변동/.test(`${full?.menuName || ''}`)) return true;
  if (/당추|당일\s*추가|추가|커트|컷|취소|변경|변동|캔슬|배정|콜|님\s*까지|순번|스페어|대기\s*바꿈|대바|\d+\s*팀|시간|티오프/.test(t)) return true; // 변동 신호
  try { for (const m of activeMembers()) if (m.board_name && t.includes(m.board_name)) return true; } catch { /* noop */ } // 활성 회원 이름
  return false;
}

// ★크로스파트 대바 정합(범용) — 배치표(어느 부든) 처리가 끝날 때 전 부의 canonical 명단(store)을 모아 스왑을
//  판정하고, 대바로 '다른 부에 들어간' 회원(sub)이 원래 부에 남긴 '스테일 스페어'를 정리한다. 모니터 표시
//  (reflectCrossPartSwaps)와 '같은 스왑 판정'(crossparts.mjs)을 써 표시-상태가 갈라지지 않게 한다.
//  예) 2부 "박선하(연승준)" → 연승준은 2부 근무(대바로 들어옴) → 연승준의 3부 스페어 잔재 제거(중복 근무 방지).
//  ★단독 2부 배치표(3부 재판독 없음)에서도 3부 잔재를 정리하려고 '현재 부 로스터'가 아닌 '전 부 store'를 읽는다.
//  안전장치: ①스페어(spare/waiting/near)만 정리 — 근무/assigned은 진짜 두 부 근무일 수 있어 절대 불변.
//           ②부내 상호 맞바꿈(A(B)&B(A))은 크로스파트 아님 → 제외. ③같은 날짜만. ④활성 회원만.
//  3부(today.json)는 삭제 불가(clearTodayPart는 1·2부 전용) → status='unknown' 강등(off는 primaryOff가 2부
//   근무 카드까지 지워버려 안 됨). _adminLock 필드는 안 건드림(관리자 교정 보존).
// ★당번·벌당 반영 — 판독한 배정표를 회원 duty.json에 쓴다(이름 대조).
//  본배치표(이미지)에만 적용. 배정이 바뀌면 그 날짜의 기존 값을 덮고, 이름이 빠지면 해제한다.
//  ★판독이 아예 실패(null)면 아무것도 건드리지 않는다 — 실패를 '오늘 당번 없음'으로 오해하면 안 되니까.
async function applyDutyList(article, boardISO = '') {
  let rows;
  try { rows = await claudeDutyList(article); } catch { return; }
  if (!Array.isArray(rows)) return;                     // 판독 실패·미판독 → 기존 유지
  // ★그 배치표가 말하는 날짜에 쓴다. 3부 배치표는 밤에 '내일치'로 올라오는데
  //  오늘 칸에 쓰면 내일 당번이 오늘 얹히고, 정작 내일은 비어 있게 된다(2026-08-23 홍준표 건과 같은 뿌리).
  //  날짜를 못 읽었으면 오늘로 — 예전과 같은 행동이라 회귀가 없다.
  const today = boardISO || todayISOKST();
  const key = (s) => String(s || '').replace(/\([^)]*\)/g, '').replace(/\s/g, '').trim();
  const byName = new Map(rows.map((r) => [key(r.name), r]));
  let set = 0, cleared = 0;
  for (const m of activeMembers()) {
    const nm = key(m.board_name || m.name);
    if (!nm) continue;
    // ★관리자가 모니터에서 확정한 값은 그날 자동판독이 건드리지 않는다(수동 교정이 재판독에 지워지던 문제).
    if (dutyMod.isFirmSet(m.id, today)) continue;
    const hit = byName.get(nm);
    const cur = dutyMod.loadDuty(m.id, today);
    if (hit) {
      if (cur && cur.kind === hit.kind && cur.part === hit.part) continue;   // 변화 없음
      dutyMod.saveDuty(m.id, today, hit.kind, hit.part, 'board'); set += 1;
      console.log(`·  [당번] ${m.name} → ${hit.part}부 ${hit.kind}`);
    } else if (cur) {
      dutyMod.saveDuty(m.id, today, '', '', 'board'); cleared += 1;           // 배정표에서 빠짐 → 해제
      console.log(`·  [당번] ${m.name} 해제(배정표에서 빠짐)`);
    }
  }
  if (set || cleared) console.log(`·  [당번] 반영 ${set}명 · 해제 ${cleared}명`);
}

// ★단부제 배치 휴무 — 근무표에 이름이 있고 근무칸이 빈 회원 중 순번에 없는 사람에게 휴무 카드(소속 부 카드).
//  · 근태칸 휴무·휴가·병가는 따로 '[근태 카드]'가 만든다(본인 휴무). 동반·프리·당번 등 근무칸에 뭔가 적힌 사람은 다른 일로 근무 → 건드리지 않는다.
//  · 근무표에 아예 없는 회원은 그날 이 배치표와 무관 → 건드리지 않는다.
//  · 순번(대바 칸 포함)에 이름이 있으면 배치 휴무 카드를 걷는다 — 대바로 자리를 받은 경우.
// ★단부제 날, 이 글이 '다른 부'로 남긴 판·카드를 걷는다(12/22 #31090 — 부 표만 올린 단부제 수정본이 띠 색 때문에
//  1부로 읽혀 1부 판과 회원 1부 카드가 생겼다 · #31096 도 같음). 단부제 날엔 그 부 말고 다른 부 순번이 없으므로
//  그날 다른 부의 판과 근무·대기 카드는 모두 잘못 든 것이다. ★단 배치 휴무 카드(소속 부 카드, applyDanbuBoardOff)는 그대로 둔다.
//  3부 카드(today.json)는 clearTodayPart 대상이 아니라 건드리지 않는다.
function dropWrongPartOfArticle(full, iso, dp) {
  const aid = String(full?.id || '');
  if (!/^\d+$/.test(aid)) return;
  try {
    const st = loadBoardPartsStore();
    const gone = [];
    for (const q of Object.keys(st?.parts || {})) {
      const e = st.parts[q];
      if (q !== String(dp) && String(e?._targetISO || '') === iso) { delete st.parts[q]; gone.push(q); }
    }
    if (gone.length) { saveBoardPartsStore(st); console.log(`·  [단부제] #${aid} 처리 중 ${iso}의 ${gone.join('·')}부 판 걷음(그날은 ${dp}부 하나뿐)`); }
  } catch (e) { console.error('[단부제 잘못 든 부 판 정리 오류]', e.message); }
  let n = 0;
  for (const m of activeMembers()) {
    for (const q of ['1', '2']) {
      if (q === String(dp)) continue;
      try {
        const c = loadToday(m.id, q);
        if (!c || worklog.labelToISO(c.date || '') !== iso) continue;
        if (c.status === 'off' || c._boardOff || c._swappedOut) continue;   // 배치 휴무·대바로 비운 소속 부 카드
        if (clearTodayPart(m.id, q)) n++;
      } catch { /* 정리는 부가기능 */ }
    }
  }
  if (n) console.log(`·  [단부제] #${aid} 처리 중 ${iso}의 다른 부 근무·대기 카드 ${n}장 걷음(그날은 ${dp}부 하나뿐)`);
}

async function applyDanbuBoardOff(full, danbu, opts = {}) {
  const p = String(danbu.part || '');
  const pd = (loadBoardPartsStore()?.parts || {})[p];
  const dl = (await claudeBoardDate(full)) || pd?.dateLabel || '';
  const iso = worklog.labelToISO(dl);
  if (!pd || !iso || String(pd._targetISO || '') !== iso) { console.log(`·  [단부제] ${p}부 기록이 이 배치표(${iso || '날짜 모름'}) 것이 아니라 배치 휴무를 안 만듭니다`); return; }
  const crewAll = danbu.crewAll;
  if (!crewAll || !Object.keys(crewAll).length) { console.log('·  [단부제] 근무표를 못 읽어 배치 휴무를 안 만듭니다(누가 빈 칸인지 모름)'); return; }
  // ★같은 날 다른 부 기록 걷기 — 단부제 날엔 다른 부가 없다. 예전 판독이 이 그림을 1부로 읽어 남긴 판(12/14 17:18)이
  //  2부 판과 겹쳐 전체 배치표·모니터에 유령 1부가 보였다.
  try {
    const st = loadBoardPartsStore();
    const gone = [];
    for (const q of Object.keys(st?.parts || {})) if (q !== p && String(st.parts[q]?._targetISO || '') === iso) { delete st.parts[q]; gone.push(q); }
    if (gone.length) { saveBoardPartsStore(st); console.log(`·  [단부제] 같은 날(${iso}) 다른 부 판 걷음: ${gone.join('·')}부`); }
  } catch (e) { console.error('[단부제 다른 부 판 정리 오류]', e.message); }
  const nk = (x) => String(x || '').replace(/\s/g, '');
  const inLine = new Set();
  // 대바 칸 'a(b)'는 b가 그 자리에 선 것 — a는 자리를 넘겼다(다른 칸에 또 있으면 거기서 잡힌다).
  for (const c of pd.roster || []) { const { owner, sub } = cellOwnerSub(c); if (sub) inLine.add(sub); else if (owner) inLine.add(owner); }
  // ★순번 밖 빈 칸 사람을 그날 판의 근무칸에 '순번밖'으로 적는다 — 전원 대조가 이들을 '설명 안 됨'으로 세어
  //  관리자에게 '인원 N명을 못 찾았다' 헛경보가 갔다(12/13 시험). ★'휴무'라는 글자는 쓰지 않는다 — 근태 휴무로 오인되면
  //  나중에 대바로 순번에 들어와도 휴무 게이트가 막는다.
  try {
    const st2 = loadBoardPartsStore(); const pp = st2?.parts?.[p];
    if (pp && String(pp._targetISO || '') === iso) {
      const cd = { ...(pp.crewDuty || {}) }; let n = 0;
      for (const k of Object.keys(cd)) if (cd[k] === '순번밖' && inLine.has(k)) { delete cd[k]; n++; }
      for (const [nm, d] of Object.entries(crewAll)) if (!d && !inLine.has(nm) && !cd[nm]) { cd[nm] = '순번밖'; n++; }
      if (n) { pp.crewDuty = cd; saveBoardPartsStore(st2); }
    }
  } catch (e) { console.error('[단부제 순번밖 표시 오류]', e.message); }
  const made = [], lifted = [], cleared = [];
  for (const m of activeMembers()) {
    const nm = nk(m.board_name);
    if (!nm) continue;
    // 같은 날 다른 부(1·2부) 카드도 걷는다 — 그날 그 부는 없다.
    for (const q of ['1', '2']) {
      if (q === p) continue;
      const tq = loadToday(m.id, q);
      if (tq && worklog.labelToISO(tq.date || '') === iso && clearTodayPart(m.id, q)) {
        try { worklog.unrecordWorkDay(iso, q, m.id); } catch { /* 무해 */ }
        cleared.push(`${m.board_name}(${q}부)`);
      }
    }
    const hp = String(m.part || '3');
    const cur = loadToday(m.id, hp);
    const curISO = cur ? worklog.labelToISO(cur.date || '') : '';
    if (inLine.has(nm)) {
      if (cur && cur._boardOff && curISO === iso) {
        if (hp === '1' || hp === '2') clearTodayPart(m.id, hp);
        // 3부 기본 카드는 지울 수 없어 대바 넘김과 같은 표식으로 비운다 — 표식 없이 '미상'만 남기면
        //  일지에 그 부 휴무가 근무와 같이 남았다(12/14 김홍구: 2부 9번 근무 + 3부 휴무).
        else saveToday({ ...cur, status: 'unknown', offType: '', _boardOff: false, boardOffNote: '', myPosition: null, teeTime: '', course: '', updatedAt: Date.now(), _swappedOut: true }, m.id, hp);
        try { journal.recordDayStatus(iso, { status: 'unknown', part: hp, swappedOut: true }, m.id); } catch { /* 무해 */ }
        lifted.push(m.board_name);
      }
      continue;
    }
    if (!(nm in crewAll) || crewAll[nm]) continue;              // 근무표에 없음 / 근무칸에 무언가 적힘
    if (cur && curISO === iso && cur.status && cur.status !== 'unknown' && !cur._boardOff) continue;   // 그날 다른 근거로 이미 카드가 있음
    try {
      const hw = partWindow(hp);
      const member = { name: m.board_name, part: hp, home: hp, commuteMin: Number(m.commute_min), teeMin: hw.min, teeMax: hw.max };
      const shared = { relevant: true, part: hp, category: '배치표', dateLabel: dl, crewDuty: { [nm]: '휴무' }, part3Roster: [], boardTables: [] };
      const mout = interpretForMember(full, shared, member, loadToday(m.id, hp));
      if (mout.status !== 'off') continue;
      await processMemberRound(m.id, member, mout, full, opts);
      const t = loadToday(m.id, hp);
      if (t && t.status === 'off' && worklog.labelToISO(t.date || '') === iso) {
        saveToday({ ...t, _boardOff: true, boardOffNote: '배치 휴무 — 본인 휴무 아님, 대바로 들어갈 수 있음' }, m.id, hp);
        made.push(m.board_name);
      }
    } catch (e) { console.error(`[단부제 배치 휴무 회원${m.id} 오류]`, e.message); }
  }
  console.log(`·  [단부제] ${dl} 배치 휴무 ${made.length}명${made.length ? `: ${made.join(', ')}` : ''}${lifted.length ? ` · 대바로 순번에 들어와 배치 휴무 걷음: ${lifted.join(', ')}` : ''}${cleared.length ? ` · 없는 부 카드 걷음: ${cleared.join(', ')}` : ''}`);
}

// ★2부제 배치 휴무(12/22 사용자 "2부제 날도 순번 제외 있어. 근무칸 빈칸이야") — 단부제와 같은 규칙을 1·2부 두 줄에 건다.
//  근무표에 이름이 있고 근무칸이 빈 회원이 1부·2부 어느 줄(대바 칸 포함)에도 없으면 '배치 휴무'(본인 휴무 아님 — 대바 가능).
//  ★3부제 날도(12/22 사용자 "3부제 날도 순번 제외 있어") — 그날 1·2·3부 판이 다 들어왔을 때만. 판매 칸에 3부가 보인 날(daykind p3)에
//   1·2부 판만 와 있으면 3부 표가 올 때까지 기다린다(3부 줄에 선 사람을 '줄 밖'으로 오인하지 않게).
//  ★3부반 회원은 그날 1·2부 줄에 3부반 회원이 섞여 섰을 때(겨울 합쳐 세우기)만 — 평소 3부반은 1·2부 줄에 안 서니 '줄 밖'이 아니다.
//  ★근무표를 덜 읽었거나(40명 미만) 줄이 그 부 팀 수보다 짧으면(명단을 덜 읽음) 아무것도 안 한다 — 헛 휴무 카드를 막는다.
//  ★그날 이미 근무·스페어·휴무 카드가 있는 회원은 건드리지 않는다(그 카드가 더 확실한 근거다).
async function applyTwoPartBoardOff(full, opts = {}) {
  const dl = (await claudeBoardDate(full)) || '';
  const iso = worklog.labelToISO(dl);
  if (!iso || danbuPartOn(iso)) return;
  const st0 = loadBoardPartsStore();
  const ps = st0?.parts || {};
  const day = ['1', '2', '3'].filter((q) => String(ps[q]?._targetISO || '') === iso);
  let dk = null; try { dk = dayKindOf(iso); } catch { dk = null; }
  if (!(day.join(',') === '1,2,3' || (day.join(',') === '1,2' && !(dk && dk.p3)))) return;
  // 근무표 — 이 글 그림에서 못 읽었으면(3부만 따로 온 그림 등) 그날 기억해 둔 근무표를 쓴다.
  let crewAll = await claudeBoardCrewAll(full);
  if (!crewAll || Object.keys(crewAll).length < 40) {
    crewAll = null;
    try {
      const L = loadJSON('board-incremental.json', null);
      for (const e of (Array.isArray(L) ? L : [L]).filter(Boolean)) {
        if (e.crewAll && Object.keys(e.crewAll).length >= 40 && worklog.labelToISO(e.dayLabel || e.dateLabel || '') === iso) { crewAll = e.crewAll; break; }
      }
    } catch { crewAll = null; }
  }
  if (!crewAll) return;
  for (const q of day) {
    const r = (ps[q].roster || []).filter(Boolean);
    const tc = Number(ps[q].teamCount) || Number(ps[q].cutoffPosition) || 0;
    if (!r.length || (tc > 0 && r.length < tc)) { console.log(`·  [2부제] ${q}부 명단이 팀 수보다 짧아(${r.length}/${tc}) 배치 휴무를 안 만듭니다`); return; }
  }
  const nk = (x) => String(x || '').replace(/\s/g, '');
  const inLine = new Set();
  for (const q of day) for (const c of ps[q].roster || []) { const { owner, sub } = cellOwnerSub(c); if (sub) inLine.add(nk(sub)); else if (owner) inLine.add(nk(owner)); }
  const members = activeMembers();
  const merged = members.some((m) => String(m.part || '3') === '3' && inLine.has(nk(m.board_name)));
  // 순번 밖 빈 칸 사람을 두 부 판의 근무칸에 '순번밖'으로 적는다(전원 대조가 '설명 안 됨'으로 세지 않게 · '휴무' 글자는 안 쓴다).
  try {
    let n = 0;
    for (const q of day) {
      const pp = st0.parts[q]; const cd = { ...(pp.crewDuty || {}) };
      for (const k of Object.keys(cd)) if (cd[k] === '순번밖' && inLine.has(nk(k))) { delete cd[k]; n++; }
      for (const [nm, d] of Object.entries(crewAll)) if (!d && !inLine.has(nk(nm)) && !cd[nm]) { cd[nm] = '순번밖'; n++; }
      pp.crewDuty = cd;
    }
    if (n) saveBoardPartsStore(st0);
  } catch (e) { console.error('[2부제 순번밖 표시 오류]', e.message); }
  const made = [], lifted = [];
  for (const m of members) {
    const nm = nk(m.board_name);
    if (!nm) continue;
    const hp = String(m.part || '3');
    if (!day.includes(hp) && !(hp === '3' && merged)) continue;   // 그날 내 부가 없으면(3부 없는 날의 3부반) 합쳐 선 날만
    const cur = loadToday(m.id, hp);
    const curISO = cur ? worklog.labelToISO(cur.date || '') : '';
    if (inLine.has(nm)) {
      // 대바로 줄에 들어온 사람 — 소속 부 카드에 남은 배치 휴무 표식을 걷는다(같은 부 줄이면 그 부 판독이 이미 근무 카드로 바꿨다).
      if (cur && cur._boardOff && cur.status === 'off' && curISO === iso) {
        if (hp === '1' || hp === '2') clearTodayPart(m.id, hp);
        else saveToday({ ...cur, status: 'unknown', offType: '', _boardOff: false, boardOffNote: '', myPosition: null, teeTime: '', course: '', updatedAt: Date.now(), _swappedOut: true }, m.id, hp);
        try { journal.recordDayStatus(iso, { status: 'unknown', part: hp, swappedOut: true }, m.id); } catch { /* 무해 */ }
        lifted.push(m.board_name);
      }
      continue;
    }
    if (!(nm in crewAll) || crewAll[nm]) continue;
    if (cur && curISO === iso && cur.status && cur.status !== 'unknown' && !cur._boardOff) continue;
    try {
      const hw = partWindow(hp);
      const member = { name: m.board_name, part: hp, home: hp, commuteMin: Number(m.commute_min), teeMin: hw.min, teeMax: hw.max };
      const shared = { relevant: true, part: hp, category: '배치표', dateLabel: dl, crewDuty: { [nm]: '휴무' }, part3Roster: [], boardTables: [] };
      const mout = interpretForMember(full, shared, member, loadToday(m.id, hp));
      if (mout.status !== 'off') continue;
      await processMemberRound(m.id, member, mout, full, opts);
      const t = loadToday(m.id, hp);
      if (t && t.status === 'off' && worklog.labelToISO(t.date || '') === iso) {
        saveToday({ ...t, _boardOff: true, boardOffNote: '배치 휴무 — 본인 휴무 아님, 대바로 들어갈 수 있음' }, m.id, hp);
        made.push(m.board_name);
      }
    } catch (e) { console.error(`[2부제 배치 휴무 회원${m.id} 오류]`, e.message); }
  }
  if (made.length || lifted.length) console.log(`·  [2부제] ${dl} 배치 휴무 ${made.length}명${lifted.length ? ` · 대바로 줄에 들어와 걷음 ${lifted.length}명` : ''}`);
}

function reconcileCrossPartConsistency(dateLabel) {
  try {
    const rosters = collectPartRosters(worklog.labelToISO(dateLabel || ''));   // ★그 근무일 부만(다른 날 대바가 넘어오지 않게)
    const swaps = buildCrossPartSwaps(rosters);
    if (!swaps.length) return;
    // 각 부에 실제 존재하는 '맨이름' 집합 — owner가 그 부로 실제 갔는지 확인용.
    const inRoster = {};
    for (const p of ['1', '2', '3']) inRoster[p] = new Set((rosters[p] || []).map((c) => swapBare(c)).filter(Boolean));
    // 대바로 어느 부엔가 '들어간'(sub) 이름 → 그 이름이 들어간 부(inParts) + 그 대바의 owner들. 부내 상호맞바꿈은 제외.
    const inByName = {}; const ownersBySub = {};
    for (const s of swaps) {
      if (swaps.some((o) => o.part === s.part && o.owner === s.sub && o.sub === s.owner)) continue;   // 부내 상호맞바꿈
      (inByName[s.sub] ||= new Set()).add(String(s.part));
      (ownersBySub[s.sub] ||= new Set()).add(s.owner);
    }
    const subs = Object.keys(inByName);
    if (!subs.length) return;
    const wantISO = worklog.labelToISO(dateLabel || '');
    for (const m of activeMembers()) {
      const nm = String(m.board_name || '').replace(/\s/g, '');
      const inParts = inByName[nm];
      if (!inParts) continue;                                        // 이 회원이 어느 부 대바 점유자(sub)가 아님
      const owners = ownersBySub[nm];
      for (const other of ['1', '2', '3']) {
        if (inParts.has(other)) continue;                            // 대바로 들어간 부 자체는 건드리지 않음
        // ★owner가 그 부에 실제로 있을 때만 정리 — owner가 sub의 그 부 자리를 넘겨받아야 sub의 스페어가 스테일.
        //  owner가 그 부에 없으면(예: 박선하가 3부로 안 가고 2부에 있음) sub(연승준)의 3부는 정상 두 부 근무 → 보존.
        if (!(owners && [...owners].some((ow) => inRoster[other].has(swapBare(ow))))) continue;
        const tp = loadToday(m.id, other);
        if (!tp || !tp.status) continue;
        if (!['spare', 'waiting', 'near'].includes(String(tp.status))) continue;   // 스페어만(근무 보호)
        const tpISO = worklog.labelToISO(tp.date);
        if (wantISO && tpISO && tpISO !== wantISO) continue;         // 같은 날만
        // ★_adminLock이 걸린 스페어도 정리한다 — 크로스파트 대바는 '그 사람이 부를 옮겼다'는 authoritative 신호라
        //  옛 확정선/순번 잠금보다 우선한다(안 그러면 잠긴 스테일 스페어가 영구 중복으로 남음). 새 상태는 잠금 해제.
        if (other === '1' || other === '2') clearTodayPart(m.id, other);
        else { const { _adminLock, ...rest } = tp; saveToday({ ...rest, status: 'unknown', myPosition: 0, teeTime: '', course: '', _swappedOut: true, updatedAt: Date.now() }, m.id, other); }
        console.log(`🔁 [대바 정합] ${m.board_name}: ${[...inParts].join('·')}부 대바 점유 → ${other}부 스페어 잔재 정리`);
      }
    }
  } catch (e) { console.error('[대바 정합 오류]', e.message); }
}

// ── 1·2부 '수정배치표' 자동 판독 잠금 (MINOR_PART_UPDATE=0) ──────────────────
//  ★관리자 요청(2026-08-19): 전날 올라오는 본배치표에서 1·2부는 그대로 읽되, 그 뒤에 올라오는
//   수정·변동 배치표가 1·2부를 다시 읽어 덮는 것만 멈춘다. 그 과정이 계속 사고를 냈다 —
//   본배치표가 2부 명단 31명을 제대로 읽어놨는데 뒤이은 "2부 8팀 시간표입니다"가 8명으로 덮었다(8/19).
//
//  판정은 추측이 아니라 계수다 — 그 부에 '이 근무일의 판독본'이 이미 있으면 이번 글은 수정본이다.
//   · 판독본 없음 / 지난 근무일  → 아직 첫 판독이다. 읽는다.
//   · 근무일이 다르다(내일 본배치표) → 새 날의 본배치표다. 읽는다.
//   · 같은 근무일에 이미 판독본  → 수정본이다. 3부만 읽고 1·2부는 그대로 둔다.
//
//  ★막는 것은 '자동 판독'뿐이다. 관리자 교정(board-correct)·대조판 반영은 이 문을 안 지나므로
//   손으로 고치는 길은 그대로 열려 있다. /api/simulate?minor=1 도 통과시킨다(일부러 다시 읽히는 길).
//  ★3부는 한 줄도 안 건드린다.
const frozenLog = (part, subject) => console.log(
  `·  [${part}부 수정배치표 잠금] 자동 판독 멈춤(MINOR_PART_UPDATE=0) — 본배치표 판독본 ${keptCount(part)}명 유지: ${String(subject || '').slice(0, 40)}`);

// ★잠금은 '카카오가 대신 갱신할 때만' — 잠가 두고 아무도 안 채우면 당일 추가가 통째로 빠진다.
//  2026-11-26 사고: 예약 수집을 앱과 끊어(11/11 꺼짐·11/23 대시보드 전용) 카카오 대신 갱신이 멈췄는데
//  수정배치표 잠금(MINOR_PART_UPDATE=0)은 그대로라 "2부 36팀입니다 김수룡님까지"가 앱에 안 들어갔다.
//  명단 반토막(시간표만 있는 글) 보호는 판독 뒤 가드가 따로 맡는다.
// ★날짜가 없는 1·2부 수정본은 '올린 날'의 것이다 — 메뉴 이름부터 '당일 변동사항'이다.
//  예전엔 날짜를 모르면 '지금 추적 중인 근무일'로 봤다. 저녁에 내일 배치표가 들어온 뒤 그날 낮 글을
//  다시 처리하면 오늘 2부(36팀)가 내일 2부(46팀)를 덮었다(11/26 시험 중 실측 — 곧바로 되돌림).
// ★수정본·변동 소식이 '어느 날' 것인가.
//  · "내일" → 다음 날, "오늘·금일·당일" → 올린 날.
//  · 그 밖엔: 내일 배치표가 이미 올라와 있고(저장소가 내일을 보고 있고) 이 글이 그 뒤에 올라왔으면 → 내일.
//    (11/27 저녁 카톡 "7시19분 1부 1팀 추가" — 내일(11/28) 얘기인데 올린 날(11/27)로 보고 버렸다.)
//  · 아니면 올린 날. 뒤에 다시 돌려도(재처리) 글 번호·시각이 그대로라 판정이 안 바뀐다.
function revisionDay(full, txt = '') {
  const t = Number(full && full.writeDate) || Date.parse((full && full.writeDate) || '') || Date.now();
  const postISO = _kstISO(t), nextISO = _kstISO(t + 86400000);
  const s0 = `${(full && full.subject) || ''} ${txt}`;
  if (/내일/.test(s0)) return nextISO;
  if (/오늘|금일|금인|당일/.test(s0)) return postISO;   // '금인' = 금일 오타(12/16 #30913)
  try {
    const s = loadBoardPartsStore();
    const tgt = String((s && s.targetISO) || '');
    if (tgt === nextISO) {
      const id = String((full && full.id) || '');
      const after = /^\d+$/.test(id) ? Number(id) > (Number(s.articleId) || Infinity) : Number(s.at || 0) <= t;
      if (after) return nextISO;
    }
  } catch { /* 저장소 없음 → 올린 날 */ }
  return postISO;
}
function fillPostDay(vp, full, part) {
  if (!vp) return;
  const subj = String((full && full.subject) || '');
  const iso = revisionDay(full);
  const [y, m, d] = iso.split('-').map(Number);
  const label = `${y}년 ${m}월 ${d}일`;
  if (!String(vp.dateLabel || '').trim()) {
    vp.dateLabel = label;
    console.log(`·  [${part}부] 날짜 없는 수정본 → ${iso}의 것으로 봅니다: ${subj.slice(0, 40)}`);
    return;
  }
  // ★제목에 날짜가 없는 수정본인데 그림 머리말이 다른 날이면 — 양식에 남은 날짜다.
  //  11/27 아침 "1부20팀입니다"(#30247)는 그림 머리말이 '11월 28일 토요일'(전날 양식 그대로)이라
  //  11/27 1부가 19→20팀으로 안 바뀌었다. 본배치표(제목에 날짜)는 여기 오지 않는다.
  const cur = worklog.labelToISO(vp.dateLabel) || '';
  if (cur && cur !== iso && !/\d{1,2}\s*월\s*\d{1,2}\s*일|\d{1,2}\s*[./]\s*\d{1,2}/.test(subj)) {
    console.log(`·  [${part}부] 그림 머리말 날짜(${cur})는 양식에 남은 것으로 봅니다 → ${iso}: ${subj.slice(0, 40)}`);
    vp.dateLabel = label;
  }
}

// ── '몇 팀 추가'만 있는 소식 — 그때만 예약 기록을 살짝 참고한다(사용자 결정 2026-11-26) ──────────
//  "내일 1부2팀 추가있습니다"에는 누가·몇 시가 없다. 예약 기록은 앱과 끊어 두었지만(대시보드 전용),
//  이렇게 '불분명한 경우'에만 묻는다: 배치표에 없는데 지금 예약이 찬 칸(판매중으로 본 적 있는 칸만 —
//  겨울 해 뜨기 전 없는 칸·보류 칸 제외)이 글의 팀 수와 '정확히' 같으면 그 칸들을 끼워 넣고
//  시각순으로 순번↔티오프를 다시 맞춘다(당추 규칙: 같은 시각은 OUT 먼저). 수가 다르거나 기록이 낡았으면
//  반영하지 않고 관리자에게 알린다.
//  ★보정은 data/rel-adds.json 에 따로 둔다 — 본배치표가 대바 댓글로 다시 처리돼도 사라지지 않게.
//   보정보다 나중에 올라온 배치표(수정본 사진)가 오면 그게 이미 담고 있다고 보고 보정을 내려놓는다.
const REL_ADDS_FILE = 'rel-adds.json';
const _pad5 = (t) => { const m = String(t || '').match(/(\d{1,2}):(\d{2})/); return m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''; };
const _kstISO = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' });
function bookingExtraKeys(dayISO, part, gridKeys) {
  let snap;
  try { snap = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'kakao-board', `${dayISO.replace(/-/g, '')}.json`), 'utf8')); }
  catch { return { err: '그날 예약 기록이 없음' }; }
  const age = Date.now() - Number(snap.at || 0);
  if (!(age >= 0 && age < 40 * 60000)) return { err: `예약 기록이 ${Math.round(age / 60000)}분 전 것이라 낡음` };
  const ever = new Set(snap.everOpenKeys || []), held = new Set(snap.held || []);
  const booked = (snap.byPart?.[part] || []).map((x) => (typeof x === 'string' ? x : `${_pad5(x.time)}|${String(x.course || '').toUpperCase()}`));
  return { keys: [...new Set(booked.filter((k) => !gridKeys.has(k) && ever.has(k) && !held.has(k)))].sort(_teeCmp) };
}
function _rebuildBoardNo(vp) {
  if (!vp.boardNo || typeof vp.boardNo !== 'object') return;
  const bn = {};
  (vp.part3Roster || []).forEach((c, i) => { const o = _occOf(c); if (o) bn[o] = i + 1; });
  vp.boardNo = bn;
}
// ── 1부로 올라간 사람 → 2부 줄에서 빼기(사진으로 온 1부 변동) ─────────────────────
//  1부 근무 줄(티오프가 있는 칸)에 새로 선 사람이 저장된 2부 줄에도 있으면, 2부에서 그 칸을 빼고 뒤 사람이 한 칸씩 당겨진다.
//  ★여러 부 표시(1,2·54 등)나 당번이 붙은 칸은 원래 두 부를 다 뛰는 사람이라 건드리지 않는다.
//  ★같은 날 1부가 이미 있었을 때만(변동) — 첫 판은 본배치표가 두 부를 함께 정하므로 끼어들지 않는다.
const PART_MOVES_FILE = 'part-moves.json';
const _isoKey = (l) => String(worklog.labelToISO(l || '') || '').replace(/\D/g, '');
const _partISO = (d, bp) => String((d && d._targetISO) || (bp && bp.targetISO) || '').replace(/\D/g, '').slice(0, 8);
const _multiTag = (c) => /\(\s*(?:\d|54|당번|벌당)/.test(String(c || ''));
function dropMovedUp(roster2, dateLabel) {
  const dk = _isoKey(dateLabel || ''); if (!dk || !Array.isArray(roster2)) return null;
  const mv = (loadJSON(PART_MOVES_FILE, {})[dk] || []).filter((x) => x.from === '2' && x.to === '1');
  if (!mv.length) return null;
  const bp = loadBoardPartsStore(), d1 = bp?.parts?.['1'];
  if (!d1 || _partISO(d1, bp) !== dk) return null;
  const cut1 = (d1.teeGrid || []).length || Number(d1.cutoffPosition) || 0;
  const work1 = new Set((d1.roster || []).slice(0, cut1).map(_occOf));
  const names = new Set(mv.map((x) => x.name).filter((n) => work1.has(n)));   // 지금도 1부 근무 줄에 있는 사람만
  const out = roster2.filter((c) => !(names.has(_occOf(c)) && !_multiTag(c)));
  if (out.length === roster2.length) return null;
  console.log(`·  [2부] 1부로 올라간 ${[...names].join('·')} — 이 2부 사진에도 있지만 빼고 당깁니다`);
  return { roster: out };
}
async function pullUpToPart1(prev1, vp1) {
  const dk = _isoKey(vp1.dateLabel || ''); if (!dk || !prev1 || _partISO(prev1, null) !== dk) return 0;
  const bp = loadBoardPartsStore(), d2 = bp?.parts?.['2'];
  if (!d2 || !Array.isArray(d2.roster) || _partISO(d2, bp) !== dk) return 0;
  const r1 = vp1.part3Roster || [], cut1 = (vp1.teeGrid || []).length || Number(vp1.cutoffPosition) || 0;
  const before1 = new Set((prev1.roster || []).map(_occOf));   // 전 1부 명단에 아예 없던 사람만(1부 스페어가 근무로 오른 건 이동이 아니다)
  // ★2부 근무 줄 앞쪽(확정선 안)에 있던 사람만 — 2부 줄 맨 뒤엔 1부 근무자들이 원래 다시 줄 서 있다.
  const cutPrev2 = Number(d2.cutoffPosition) || (d2.teeGrid || []).length || 0;
  const in2 = new Map(d2.roster.slice(0, cutPrev2).map((c) => [_occOf(c), c]));
  const moved = r1.slice(0, cut1).filter((c) => { const o = _occOf(c); return o && !before1.has(o) && in2.has(o) && !_multiTag(c) && !_multiTag(in2.get(o)); }).map(_occOf);
  if (!moved.length) return 0;
  const set = new Set(moved);
  d2.roster = d2.roster.filter((c) => !set.has(_occOf(c)));
  const cut2 = Number(d2.cutoffPosition) || (d2.teeGrid || []).length || 0;
  if (cut2 && d2.roster[cut2 - 1]) d2.cutoffName = _occOf(d2.roster[cut2 - 1]);
  d2._movedUp = [...new Set([...(d2._movedUp || []), ...moved])];
  saveBoardPartsStore(bp);
  const all = loadJSON(PART_MOVES_FILE, {});
  Object.keys(all).sort().slice(0, -10).forEach((k) => { delete all[k]; });   // 최근 열흘 치만 남긴다
  all[dk] = [...(all[dk] || []).filter((x) => !set.has(x.name)), ...moved.map((name) => ({ name, from: '2', to: '1', at: Date.now() }))];
  saveJSON(PART_MOVES_FILE, all);
  console.log(`·  [1부 변동] ${moved.join('·')} 2부 → 1부로 올라감 — 2부 줄에서 빼고 한 칸씩 당김(2부 확정선 ${cut2}번 ${d2.cutoffName || '-'})`);
  try { await recomputeInternPart('2', dk, d2.internTees || [], { by: '1부 이동' }); } catch (e) { console.error('[1부 이동 → 2부 재계산 오류]', e.message); }
  // ★올라간 사람의 2부 카드는 '휴무'가 아니라 '1부로 감'이다(모니터 고치기의 movedOut과 같은 표시).
  //  2부 명단에서 빠졌다는 이유로 off가 되면 앱이 그 사람을 오늘 쉬는 사람처럼 보여준다.
  try {
    const mk = (s) => String(s || '').replace(/\s/g, '');
    for (const m of activeMembers()) {
      if (!set.has(mk(m.board_name))) continue;
      const t2 = loadToday(m.id, '2') || {};
      const next = { ...t2, status: 'unknown', myPosition: 0, teeTime: '', course: '', cutLine: null,
        _swappedOut: { to: '1', at: Date.now(), by: '1부 이동' }, updatedAt: Date.now() };
      delete next.offType; delete next._offReason;
      saveToday(next, m.id, '2');
      console.log(`🔁 [1부 변동] ${m.board_name}: 2부 → 1부(2부 카드 비움)`);
    }
  } catch (e) { console.error('[1부 이동 → 2부 카드 정리 오류]', e.message); }
  try { reconcileCrossPartConsistency(vp1.dateLabel || ''); } catch { /* 무해 */ }
  return moved.length;
}
// ── 글로 온 1부 추가 → 2부 선발을 1부로 올리고 2부를 당긴다 ─────────────────────────
//  12/7 "1부 추가 정민철님까지 나갑니다 2부 연승준님까지 입니다" — 사진 없이 글만 왔다.
//  1부 명단에 정민철이 없으니 글 판독은 1부를 버렸고, 2부엔 정민철이 1번으로 그대로 남았다.
//  1부 스페어는 2부 줄 앞사람이다. 1부 글이 부른 '○○님까지'가 1부 줄엔 없고 2부 근무 줄 앞쪽에 있으면,
//  2부 맨 앞부터 그 사람까지가 1부로 올라간 것이다. 사진 경로와 같은 pullUpToPart1로 2부를 당긴다.
//  ★1부 명단에 이미 있는 이름이면 평범한 커트 이동이라 여기선 손대지 않는다(되풀이 처리해도 한 번만 옮겨짐).
//  ★한 번에 4명 넘게 올라가는 건 글 한 줄로는 믿지 않는다 — 관리자에게 넘긴다.
async function textMoveUpToPart1(full, txt) {
  const seg = partSegment(txt, '1');
  if (!seg || !/1\s*부|조출/.test(seg)) return 0;
  const pc = parseCutoffText({ subject: seg });
  if (!pc || !pc.holder) return 0;
  const name = pc.holder;
  const iso = revisionDay(full);
  const bp = loadBoardPartsStore(), d1 = bp?.parts?.['1'], d2 = bp?.parts?.['2'];
  if (!d1 || !d2 || !Array.isArray(d1.roster) || !Array.isArray(d2.roster)) return 0;
  if (String(d1._targetISO || '') !== iso || String(d2._targetISO || '') !== iso) return 0;
  const _base = (c) => String(c || '').replace(/\(.*$/, '').trim();
  if (d1.roster.some((c) => _occOf(c) === name || _base(c) === name)) return 0;   // 1부 안의 커트 이동
  const cut2 = Number(d2.cutoffPosition) || (d2.teeGrid || []).length || 0;
  const head2 = d2.roster.slice(0, cut2);
  const idx = head2.findIndex((c) => _occOf(c) === name || _base(c) === name);
  if (idx < 0) return 0;
  const here1 = new Set(d1.roster.map(_occOf));
  const movers = head2.slice(0, idx + 1).filter((c) => _occOf(c) && !_multiTag(c) && !here1.has(_occOf(c)));
  if (!movers.length) return 0;
  if (movers.length > 4) {
    console.warn(`⚠️ [1부 추가(글)] ${name}님까지면 2부에서 ${movers.length}명이 올라가야 합니다 — 글 한 줄로는 옮기지 않습니다: ${String(full.subject || '').slice(0, 40)}`);
    raiseBoardIssue({ kind: 'part1_text_add', part: 1, articleId: String(full.id || ''),
      note: `1부 추가 글이 '${name}님까지'인데 2부에서 ${movers.length}명이 올라가야 맞아요 — 대조판에서 확인해주세요.` });
    return 0;
  }
  const prev1 = JSON.parse(JSON.stringify(d1));
  const cut1 = Number(d1.cutoffPosition) || (d1.teeGrid || []).length || 0;
  const add = movers.map(_occOf);
  d1.roster = [...d1.roster.slice(0, cut1), ...add, ...d1.roster.slice(cut1)];
  // ★티오프는 '1부 마지막 확정 시각'으로 넣고 코스는 비운다(사용자 12/7).
  //  올라온 사람은 1부 맨 뒤에 선다 — 마지막 시각보다 늦게 나갈 수는 없으니, 이 시각에 맞추면 늦지 않는다
  //  (실제가 더 앞이면 일찍 도착할 뿐). 코스는 글에 없으니 짐작하지 않는다. est=짐작 표시 — 다음 1부 배치표가 덮는다.
  const _mins = (t) => { const m = String(t || '').match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : -1; };
  const lastTee = (d1.teeGrid || []).reduce((b, g) => (_mins(g?.time) > _mins(b) ? String(g.time).match(/\d{1,2}:\d{2}/)[0] : b), '');
  if (lastTee) {
    const keep = (d1.teeGrid || []).filter((g) => Number(g?.pos) <= cut1);
    d1.teeGrid = [...keep, ...add.map((_, i) => ({ pos: cut1 + 1 + i, time: lastTee, course: '', est: true }))];
  }
  const newCut = cut1 + add.length;
  d1.cutoffPosition = newCut; d1.teamCount = Math.max(Number(d1.teamCount) || 0, newCut); d1.cutoffName = name;
  if (d1.cutLine) d1.cutLine = newCut;
  saveBoardPartsStore(bp);
  console.log(`·  [1부 추가(글)] ${add.join('·')} 2부 → 1부 (1부 확정선 ${cut1} → ${newCut}번 ${name}) — 티오프는 1부 마지막 ${lastTee || '-'}로 예상(코스 미정) · 다음 1부 배치표가 덮습니다`);
  const [yy, mm, dd] = iso.split('-').map(Number);   // 날짜는 글이 올라온 날로 못박는다(저장소 머리 날짜는 다른 날일 수 있다)
  const moved = await pullUpToPart1(prev1, { part3Roster: d1.roster, cutoffPosition: newCut, dateLabel: `${yy}년 ${mm}월 ${dd}일` });
  try { await recomputeInternPart('1', iso.replace(/-/g, ''), d1.internTees || [], { by: '1부 이동' }); } catch (e) { console.error('[1부 추가(글) → 1부 재계산 오류]', e.message); }
  return moved || add.length;
}
// ★"○○님까지"를 장부에 적는다(src/until.mjs) — 그 사람은 근무다. 조퇴한 사람 이름이 없으면 지어내지 않는다. 차이가 너무 클 때만 운영자에게 알린다.
//  판을 저장하기 '전에' 부른다(앞 판과 견줘야 한다).
const _leaveTold = new Set();
const _postAt = (full) => Number(full?.writeDate) || Date.parse(full?.writeDate || '') || Date.now();
function noteUntilOnBoard(vp, full, part, iso) {
  try {
    if (!iso || !Array.isArray(vp?.part3Roster) || !vp.part3Roster.length) return;
    const p = String(part), st = loadBoardPartsStore()?.parts?.[p];
    const newer = st && String(st._targetISO || '') === iso && /^\d+$/.test(String(st._articleId || '')) && Number(st._articleId) > Number(full.id);
    if (newer) return;                       // 더 나중 글이 이미 이 부의 판이다
    const r = noteFromBoard({ iso, part: p, id: String(full.id || ''), at: _postAt(full),
      text: partSegment(`${full?.subject || ''} ${full?.text || ''}`, p), vp, prev: st && String(st._targetISO || '') === iso ? st : null });
    if (!r || !r.gap) return;
    const key = `${full.id}|${p}`; if (_leaveTold.has(key)) return; _leaveTold.add(key);
    if (!r.far && !r.fresh) return;
    // ★조퇴한 사람 이름은 알 길이 없다(12/24 사용자) — 묻지 않는다. 그 사람도 근무한 것으로 치고, 티오프는 두 시각 예측으로 둔다.
    if (!r.far) { console.log(`·  [님까지] ${iso} ${p}부 #${full.id} — ${r.name}님(${r.pos}번)까지 근무(사진 ${r.cut}팀, 빠진 ${r.gap}명도 근무로 침)`); return; }
    const note = `글은 ${r.name}님(${r.pos}번)까지 근무인데 사진은 ${r.cut}팀입니다. 차이가 커서 반영하지 않았습니다. 배치표를 확인해 주세요.`;
    console.warn(`⚠ [님까지] ${iso} ${p}부 #${full.id} — ${note}`);
    raiseBoardIssue({ kind: 'unnamed_leave', part: Number(p), articleId: String(full.id || ''), note });
    broadcastOps({ title: '마지막 근무자 확인이 필요합니다', body: note, url: '/', level: 'check', bypassQuiet: true }).catch(() => {});
  } catch (e) { console.error('[님까지 적기 오류]', e.message); }
}
// 사진 없이 글로만 온 "○○님까지 근무" — 지금 근무선보다 뒤 사람이면 근무로 넣는다. 넣었으면 true.
async function noteUntilText(full, txt) {
  const iso = revisionDay(full, txt), at = _postAt(full);
  if (iso < _kstISO(Date.now()) || /캔슬|취소/.test(txt)) return false;
  const parts = loadBoardPartsStore()?.parts || {};
  const named = [...new Set([...txt.matchAll(/([1-3])\s*부/g)].map((m) => m[1]))];
  const hits = [];
  for (const p of ['1', '2']) {
    const d = parts[p];
    if (!d || String(d._targetISO || '') !== iso || (named.length && !named.includes(p))) continue;
    const old = loadUntil(iso, p);
    if (old && at < old.at) continue;
    const name = untilNameIn(partSegment(txt, p), d.roster);
    if (!name) continue;
    const cut = cutOfRaw(d), pos = posNear(d.roster, name, cut);
    if (pos > cut) hits.push({ p, d, name, cut, pos, old });
  }
  const near = hits.filter((h) => h.pos - h.cut <= 4);
  if (near.length !== 1 && !named.length) {
    if (near.length > 1) console.warn(`⚠ [님까지] 어느 부인지 몰라 반영 안 함: ${txt.slice(0, 40)}`);
    return false;
  }
  let done = false;
  for (const h of near) {
    const m = txt.match(/(\d+|한|두|세|네)\s*명\s*조퇴/);
    const n = Math.min(h.pos - h.cut, m ? (_NUMK[m[1]] || Number(m[1])) : (Number(h.old?.n) || 0));
    if (h.old && h.old.name === h.name && Number(h.old.n) === n) { done = true; continue; }
    saveUntil(iso, h.p, { name: h.name, n, at, src: String(full.id || '') });
    console.log(`·  [님까지] 글 공지 — ${iso} ${h.p}부 ${h.name}님(${h.pos}번)까지 근무로 반영(사진 ${h.cut}팀)`);
    const src = String(h.d._articleId || '');
    if (/^\d+$/.test(src)) runDabaFor({ id: src }).catch((e) => console.error('[님까지 반영 오류]', e.message));
    done = true;
  }
  return done;
}
// 공지의 변동을 같은 사진에 몇 번 얹어도 결과는 같아야 한다.
// 대바와 교정까지 반영한 판에서 후보만 만든 뒤, 통과한 판만 저장·회원 처리로 넘긴다.
function applyRelAdds(iso, part, vp, full, fresh = null, opts = {}) {
  if (!iso || !vp) return true;
  const key = iso + '|' + part, id = String(full.id || '');
  const hold = reason => {
    console.warn('[팀 변동 보류]', key, id, reason);
    void raiseBoardIssue({ kind: 'tee_edit_hold', part: Number(part), articleId: id,
      note: iso + ' ' + part + '부 — ' + reason + '. 기존 배치표와 카드를 유지합니다. 수정본과 대조해 주세요.' });
    return false;
  };
  try {
    const all = loadJSON(REL_ADDS_FILE, {});
    const store = loadBoardPartsStore();
    const previous = p => {
      const d = store?.parts?.[p];
      return d?._targetISO === iso ? d : null;
    };
    const old = previous(part);
    const posted = Number(full.writeDate) || Date.parse(full.writeDate) || 0;
    const replaced = a => a && (posted > a.at ||
      (opts.replacedPhoto && String(a.articleId) === id && isAuthoritativeBoard(vp)));
    const log = all[key];
    const up = part === '2' ? all[iso + '|1'] : null;
    if (old && full.images?.length && !vp._adminCorrected) {
      const missing = missingAssigned(old, vp);
      if (missing) return hold(missing);
    }
    if (!log && !up) return true;
    if (log && replaced(log) && !vp.part3Roster?.length) return hold('수정본의 명단을 확인할 수 없습니다');
    const active = log && !replaced(log);
    const mayBorrow = up && (!up.events || up.legacy || up.events.some(e => e.fromNext));
    const borrow = mayBorrow && !replaced(up) && fresh?.['1'] && String(up.articleId) === id;
    // 보정은 새 사진이 저장된 뒤에만 내려놓는다.
    if (!active && !borrow) return true;
    if (active && log.articleId && String(log.articleId) !== id) return hold('공지의 기준 사진과 다른 글입니다');
    const verify = (p, value, entry) => verifyEdit(value, entry, previous(p), swapsFor(iso, p));
    let value = vp;
    if (borrow) {
      const first = replayEdits(fresh['1'], up, vp.part3Roster);
      if (first.reason) return hold(first.reason);
      if (first.moved.length) {
        if (active) return hold('2부 팀 변동과 1부 이동이 겹칩니다');
        const error = verify('1', first.value, up);
        if (error) return hold(error);
        const donor = giveCells(vp, first.moved);
        if (donor.reason) return hold(donor.reason);
        value = donor.value;
      }
    }
    if (active) {
      const next = part === '1' ? fresh?.['2'] : null;
      const result = replayEdits(value, log, next?.roster);
      if (result.reason) return hold(result.reason);
      if (result.moved.length) {
        if (all[iso + '|2']) return hold('2부 팀 변동과 1부 이동이 겹칩니다');
        const donor = giveCells(next, result.moved);
        if (donor.reason) return hold(donor.reason);
        const error = verify('2', donor.value, null);
        if (error) return hold(error);
      }
      value = result.value;
    }
    if (!active && value === vp) return true;
    const failure = verify(part, value, active ? log : null);
    if (failure) return hold(failure);
    if (value !== vp) {
      _rebuildBoardNo(value);
      Object.assign(vp, value);
      console.log('[팀 변동 확인]', key, id, value.teamCount, '팀');
    }
    return true;
  } catch (e) {
    console.error('[팀 변동 검사 오류]', e.message);
    return hold('변동 검사를 끝내지 못했습니다');
  }
}
function retireRelAdds(iso, part, full, opts, vp, saved) {
  if (!iso || String(saved?.parts?.[part]?._articleId) !== String(full.id)) return;
  const all = loadJSON(REL_ADDS_FILE, {}), key = iso + '|' + part, log = all[key];
  if (!log) return;
  if ((Number(full.writeDate) || Date.parse(full.writeDate) || 0) > log.at ||
      (opts.replacedPhoto && String(log.articleId) === String(full.id) && isAuthoritativeBoard(vp))) {
    delete all[key];
    saveJSON(REL_ADDS_FILE, all);
  }
}
// ── 글로 온 칸 변동 풀기 ────────────────────────────────────────────
//  "내일 1부2팀 추가있습니다" → {part:1, n:2}            (몇 시인지 없음 → 예약 기록으로 칸을 가린다)
//  "7시19분 1부 1팀 추가있습니다" → {part:1, adds:[07:19]} (코스 없음 → 그 시각에 비어 있는 쪽)
//  "아웃 8시8분 캔슬 1부29팀입니다" → {part:1, drops:[08:08 OUT], total:29}
//  못 풀면 null — 그러면 예전처럼 글 판독으로 간다.
const _NUMK = { 한: 1, 두: 2, 세: 3, 네: 4 };
function parseTeeEdit(txt) {
  const s = String(txt || '').replace(/\s+/g, ' ');
  //  ★"한팀 추가시 조출 남재권"은 '되면 이렇게'라는 예고다 — 늘어난 게 아니다.
  const rel = s.match(/([12])\s*부\s*(\d+|한|두|세|네)\s*팀\s*(?:추가(?!\s*(?:시|되면|하면|할))|당추|더)/);
  const isAdd = /추가(?!\s*(?:시|되면|하면|할))|당추/.test(s), isDrop = /캔슬|취소/.test(s);
  const times = [];
  const re = /(아웃|OUT|인|IN)?\s*(\d{1,2})\s*(?:시\s*(\d{1,2})\s*분?|:\s*(\d{2}))(?!\d)/gi;
  let m;
  while ((m = re.exec(s)) !== null) {
    const h = Number(m[2]), mi = Number(m[3] ?? m[4]);
    if (!(h >= 5 && h <= 15) || !(mi >= 0 && mi <= 59)) continue;   // 1·2부 시각만
    const c = m[1] ? (/^(아웃|out)$/i.test(m[1]) ? 'OUT' : 'IN') : '';
    times.push({ time: `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`, course: c });
  }
  //  ★코스 바로 뒤에 붙여 쓴 시각 — "인1301 추가 고하나님까지"(12/13)를 시각 없는 글로 보고 칸을 안 넣었다.
  //   코스(인·아웃)가 앞에 붙은 3~4자리 숫자만 시각으로 본다(다른 숫자와 헷갈리지 않게).
  const re2 = /(아웃|OUT|인|IN)\s*(\d{1,2})(\d{2})(?!\d)/gi;
  while ((m = re2.exec(s)) !== null) {
    const h = Number(m[2]), mi = Number(m[3]);
    if (!(h >= 5 && h <= 15) || !(mi >= 0 && mi <= 59)) continue;
    const time = `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`, c = /^(아웃|out)$/i.test(m[1]) ? 'OUT' : 'IN';
    if (!times.some((x) => x.time === time && x.course === c)) times.push({ time, course: c });
  }
  const pm = rel ? rel[1] : ((s.match(/([12])\s*부/) || [])[1] || (times.length ? (Number(times[0].time.slice(0, 2)) <= 9 ? '1' : '2') : ''));
  if (!pm) return null;
  const n = rel ? (_NUMK[rel[2]] || Number(rel[2])) : 0;
  if (!rel && !times.length) return null;            // 칸 얘기가 없다 — 글 판독으로
  if (times.length && !isAdd && !isDrop) return null;
  const tm = s.match(new RegExp(`${pm}\\s*부[^0-9,]{0,14}?(\\d{1,2})\\s*팀(?!\\s*(?:추가|당추|더|취소|캔슬))`));
  const total = tm && Number(tm[1]) >= 3 ? Number(tm[1]) : 0;
  return { part: pm, n, adds: isAdd && !isDrop ? times : [], drops: isDrop && !isAdd ? times : [],
    mixed: isAdd && isDrop && times.length > 0, total };
}
const _relAddTold = new Set();
async function noteTeeEdit(full, ed, txt) {
  const part = String(ed.part);
  const t = Number(full && full.writeDate) || Date.parse(full?.writeDate) || Date.now();
  const dayISO = revisionDay(full, txt);
  const addN = Math.max(ed.n || 0, ed.adds.length);
  const what = ed.drops.length && !addN ? `${ed.drops.length}팀 취소` : `${addN}팀 추가`;
  const tellKey = `${dayISO}|${part}|${what}|${[...ed.adds, ...ed.drops].map((x) => x.time).join(',')}`;
  const tell = async (body) => {
    console.warn(`⚠ [팀 추가 소식] "${txt.replace(/\s+/g, ' ').slice(0, 40)}" → ${body}`);
    if (_relAddTold.has(tellKey)) return;
    _relAddTold.add(tellKey);
    try { await broadcastOps({ title: `${part}부 ${what} 소식`, body, url: '/', level: 'check', bypassQuiet: true }); } catch { /* 알림 실패 무시 */ }
  };
  if (ed.mixed) return tell('추가와 취소가 한 글에 섞여 있어 자동 반영하지 않음 — 수정배치표를 기다리거나 손으로 고쳐 주세요.');
  let s = null, d = null;
  try { s = loadBoardPartsStore(); d = s && s.parts && s.parts[part]; if (d && String(d._targetISO || '') !== dayISO) d = null; } catch { /* 없음 */ }
  if (!d) return tell(`${dayISO} ${part}부 배치표를 아직 못 읽어 반영 못 함.`);
  const all = loadJSON(REL_ADDS_FILE, {});
  for (const k of Object.keys(all)) if (k.split('|')[0] < _kstISO(Date.now())) delete all[k];
  const key = dayISO + '|' + part, prev = all[key];
  const srcId = String(d._articleId || s.articleId || '');
  if (!/^\d+$/.test(srcId)) return tell('기준 배치표 글 번호를 확인할 수 없어 보류합니다.');
  if (String(s.articleId) === srcId && (Number(s.article?.writeDate) || Date.parse(s.article?.writeDate)) > t)
    return tell('이 공지보다 나중에 게시된 배치표가 있어 유지합니다.');
  const second = part === '1' && s.parts?.['2']?._targetISO === dayISO &&
    String(s.parts['2']._articleId) === srcId ? s.parts['2'] : null;
  // 앞 공지가 아직 반영 중일 수 있다. 다음 칸의 코스와 총팀 수도 그 공지 뒤의 판에서 판정한다.
  if (prev) {
    if (full.id && prev.events?.some(e => e.source === String(full.id))) return;
    const prior = replayEdits(d, prev, second?.roster);
    if (prior.reason) return tell(prior.reason + ' — 앞선 변동부터 확인해 주세요.');
    d = prior.value;
  }
  const cut = Number(d.cutoffPosition) || Number(d.teamCount) || 0;
  const gridKeys = new Set((d.teeGrid || []).map((x) => `${_pad5(x.time)}|${String(x.course || '').toUpperCase()}`));
  if (gridKeys.size !== cut) return tell(`${part}부 티오프 칸(${gridKeys.size})과 팀 수(${cut})가 달라 손대지 않음 — 수정배치표를 기다립니다.`);
  // 빠지는 칸 — 코스가 없으면 그 시각에 칸이 하나뿐일 때만
  const drops = [];
  for (const x of ed.drops) {
    const c = [...gridKeys].filter((k) => k.startsWith(`${x.time}|`) && (!x.course || k.endsWith(`|${x.course}`)));
    if (c.length !== 1) return tell(`${x.time}${x.course ? ` ${x.course}` : ''} 칸을 배치표에서 ${c.length ? '하나로 못 골라(인·아웃 둘 다 있음)' : '못 찾아'} 반영 안 함.`);
    drops.push(c[0]);
  }
  // 느는 칸 — 시각이 있으면 그 시각에 비어 있는 쪽, 둘 다 비면 예약 기록으로
  const adds = [], needBook = [];
  for (const x of ed.adds) {
    if (x.course) {
      const k = `${x.time}|${x.course}`;
      if (gridKeys.has(k)) return tell(`${k} 칸은 이미 배치표에 있어 반영 안 함.`);
      adds.push(k); continue;
    }
    const has = ['OUT', 'IN'].filter((c) => gridKeys.has(`${x.time}|${c}`));
    if (has.length === 1) { adds.push(`${x.time}|${has[0] === 'OUT' ? 'IN' : 'OUT'}`); continue; }
    if (has.length === 2) return tell(`${x.time} 인·아웃이 이미 다 차 있어 어느 칸이 늘었는지 몰라 반영 안 함.`);
    needBook.push(x.time);
  }
  const rest = addN - adds.length;
  if (rest > 0) {
    const b = bookingExtraKeys(dayISO, part, gridKeys);
    if (b.err) return tell(`${b.err} — 어느 칸이 늘었는지 몰라 반영 안 함. 수정배치표가 오면 자동 반영.`);
    let pool = b.keys.filter((k) => !adds.includes(k));
    if (needBook.length) pool = pool.filter((k) => needBook.includes(k.split('|')[0]));
    if (pool.length !== rest) return tell(`예약 기록엔 배치표에 없는 찬 칸이 ${pool.length}개(${pool.join(', ') || '없음'})라 글의 ${rest}팀과 안 맞아 반영 안 함.`);
    adds.push(...pool);
  }
  if (new Set(adds).size !== adds.length || new Set(drops).size !== drops.length)
    return tell('같은 시각·코스가 공지에 여러 번 나와 중복 반영하지 않습니다.');
  const newN = cut - drops.length + adds.length;
  if (ed.total && ed.total !== newN) return tell(`글에는 ${ed.total}팀인데 지금 배치표 ${cut}팀에서 계산하면 ${newN}팀이라 반영 안 함 — 수정배치표를 기다립니다.`);
  if (!adds.length && !drops.length) return;
  if (part === '2' && all[dayISO + '|1']?.events?.some(e => e.fromNext))
    return tell('1부로 옮긴 인원이 있습니다. 두 부를 함께 확인해 주세요.');
  const slack = withUntil(d, dayISO, part)?.leaveGap?.n || 0;   // 줄에 남아 있는 '빠진 사람' 수만큼 '님까지'가 뒤에 있다
  const result = queueEdit(prev, d, {
    source: String(full.id || ''), at: t, articleId: srcId, keys: adds, drops, until: ed.until || '', slack,
    msg: txt.replace(/\s+/g, ' ').slice(0, 80)
  }, second?.roster, swapsFor(dayISO, part));
  if (result.reason) return tell(result.reason + ' — 기존 배치표를 유지합니다.');
  if (result.moved.length) {
    if (all[dayISO + '|2']) return tell('2부 팀 변동과 1부 이동이 겹칩니다. 두 부를 함께 확인해 주세요.');
    const donor = giveCells(second, result.moved);
    const error = donor.reason || verifyEdit(donor.value, null, second, swapsFor(dayISO, '2'));
    if (error) return tell(error + ' — 기존 배치표를 유지합니다.');
  }
  all[key] = result.log;
  saveJSON(REL_ADDS_FILE, all);
  if (ed.until && slack) saveUntil(dayISO, part, { name: ed.until, n: slack, at: t, src: String(full.id || '') });
  await tell('팀 변동을 접수했습니다. ' + cut + '팀 → ' + result.value.teamCount + '팀. 최종 명단과 대조 후 반영합니다.');
  runDabaFor({ id: srcId }).catch((e) => console.error('[팀 변동 반영 오류]', e.message));
  return true;
}

function partFrozen(part, iso, opts) {
  if (!minorReadFrozen(part, iso, opts)) return false;
  if (assistOn(String(part))) return true;
  console.log(`·  [${part}부 수정배치표] 예약 수집이 앱과 끊겨 있어 잠그지 않고 사진으로 반영합니다`);
  return false;
}

async function handleStandalonePartBoard(full, part, opts = {}) {
  const primary = envMember();
  const minorPartOn = true;   // ★1·2부 회원 처리 스위치(MINOR_PART_PUSH) 폐지(12/9) — 모든 부 같은 절차. 기록용 값만 남김.
  // ★판독(judge) 앞에서 막는다 — 뒤에서 막으면 크레딧은 이미 쓴 뒤다.
  if (partFrozen(part, '', opts)) {
    const kept = keptCount(part);
    frozenLog(part, full.subject);
    try { appendJSONL('part-detect.jsonl', { at: Date.now(), kind: 'standalone_board_frozen', part,
      articleId: String(full.id || ''), subject: String(full.subject || '').slice(0, 40), kept }); } catch { /* noop */ }
    return { pushed: false, push: 'low', relevant: true, title: '', body: full.subject || '', standalonePart: part, frozen: true };
  }
  const win = partWindow(part);
  const mp = { name: primary.name, part, commuteMin: primary.commuteMin, teeMin: win.min, teeMax: win.max };
  const outP = await judge(full, loadToday(1, part), mp, { frame: frameOf(part) });   // 그 부로만 판독(3부 판독 안 함) · 틀=그 부 배치표 기록(12/8)
  outP.rawVerdict = { ...(outP.sharedVerdict || outP.rawVerdict || {}) };   // ★공용 판(12/8)
  try { carryCorrection(outP.rawVerdict, full, String(part)); } catch (e) { console.error(`[교정소급 ${part}부 오류]`, e.message); }   // ★모든 부 같은 보호(12/8)
  const vp = outP.rawVerdict || {};
  fillPostDay(vp, full, part);   // ★날짜 없는 수정본 = 올린 날(11/26)
  const crewDuty = vp.crewDuty || {};
  const okRoster = Array.isArray(vp.part3Roster) && vp.part3Roster.length > 0;
  // ★제목은 1부인데 그림은 2부 표인 글 — 11/28 "1부 권미영님 순번까지 나갔습니다"(#30283)는 2부 시간표(42팀)를
  //  실었다. 1부 표가 없다고 그냥 넘겨 2부 변동까지 버렸다. 그림에 실린 다른 부가 하나면 그 부로 처리한다.
  if (!okRoster && !opts._rerouted) {
    let ps = null;
    try { ps = await claudeBoardParts(full); } catch { /* 모름 */ }
    const other = (ps || []).filter((p) => p !== String(part) && (p === '1' || p === '2'));
    if (other.length === 1) {
      console.log(`·  [단독 ${part}부 배치표] 그림엔 ${part}부 표가 없고 ${other[0]}부 표가 있습니다 → ${other[0]}부로 처리: ${full.subject}`);
      return handleStandalonePartBoard(full, other[0], { ...opts, _rerouted: true });
    }
  }
  // ★시간표만 있는 글이 명단을 통째로 덮지 못하게 한다 ─────────────────────────────
  //  실사고 2026-08-19 2부: 본배치표가 명단 31명을 제대로 읽어놨는데, 그 뒤 올라온
  //  "2부 8팀 시간표입니다"가 명단을 8명으로 덮었다. 근무 순번엔 엉뚱한 이름이 앉고
  //  스페어는 통째로 사라졌다. 시간표 글은 티오프를 말하지 명단을 말하지 않는다.
  //  ★같은 날 명단이 반토막 나는 일은 없다 — 명단은 그 부에 배정된 캐디 전원이라 하루 새 절반이
  //   사라질 수 없다. 그러면 그건 '줄었다'가 아니라 '못 읽었다'다. 판단이 아니라 계수다.
  //  ★그래도 티오프는 받는다 — 그게 이 글이 실제로 들고 온 새 사실이다.
  //   [[board-snapshot-clobber-guard]] 정본 가드와 같은 종류(약한 글이 정본을 덮던 문제).
  let keepRoster = null;
  if (okRoster) {
    try {
      const prev = (loadBoardPartsStore()?.parts || {})[String(part)] || null;
      const prevN = (prev?.roster || []).filter((x) => String(x || '').trim()).length;
      const sameDay = prev && dayKey(prev.dateLabel || '') && dayKey(prev.dateLabel || '') === dayKey(vp.dateLabel || '');
      if (sameDay && prevN >= 5 && vp.part3Roster.length < prevN * 0.6) {
        keepRoster = prev.roster.slice();
        console.warn(`⚠️ [단독 ${part}부 배치표] 명단 ${prevN}명 → ${vp.part3Roster.length}명은 줄어든 게 아니라 못 읽은 것으로 봅니다`
          + ` — 명단은 그대로 두고 티오프만 갱신합니다(시간표 글 추정).`);
        raiseBoardIssue({ kind: 'roster_shrink', part: Number(part), was: prevN, now: vp.part3Roster.length,
          articleId: String(full.id || ''), note: `${part}부 명단이 ${prevN}명에서 ${vp.part3Roster.length}명으로 줄어 보입니다. 명단은 지키고 티오프만 갱신했어요 — 대조판에서 확인해주세요.` });
      }
    } catch (e) { console.error('[단독부 명단 보호 검사 오류]', e.message); }
  }
  // ★1부로 올라간 사람은 2부 줄에서 빠진다 — 1부에 팀이 늘면 2부 선발(줄 앞)이 1부로 넘어간다(12/6 문태익).
  //  1부 변동표를 읽고도 2부를 '범위 밖'이라 보존만 해서, 같은 사람이 1부·2부 두 줄에 다 서 있었다.
  //  옛 2부 사진이 나중에 다시 읽혀도 그 사람을 되살리지 않도록, 옮긴 기록(part-moves)으로 걸러 낸다.
  let prevPart1 = null;
  if (okRoster && String(part) === '1') { try { prevPart1 = JSON.parse(JSON.stringify((loadBoardPartsStore()?.parts || {})['1'] || null)); } catch { /* 없음 */ } }
  if (okRoster && String(part) === '2' && !keepRoster) {
    try { const left = dropMovedUp(vp.part3Roster, vp.dateLabel || ''); if (left) { vp.part3Roster = left.roster; const c2 = Number(vp.cutoffPosition) || (vp.teeGrid || []).length || 0; if (c2 && vp.part3Roster[c2 - 1]) vp.cutoffName = _occOf(vp.part3Roster[c2 - 1]); } } catch (e) { console.error('[1부 이동 거르기 오류]', e.message); }
  }
  const editDay = worklog.labelToISO(vp.dateLabel || '') || '';
  if (okRoster && !keepRoster) keepCarryOn(vp, full, String(part), editDay);
  if (!applyRelAdds(editDay, String(part), vp, full, null, opts))
    return { pushed: false, push: 'low', relevant: true, adminOnly: true, editHeld: true, standalonePart: part };
  if (okRoster && !keepRoster) noteUntilOnBoard(vp, full, String(part), editDay);
  if (okRoster) {
    try {
      const partData = {
        roster: (keepRoster || vp.part3Roster).slice(), teeGrid: Array.isArray(vp.teeGrid) ? vp.teeGrid : [],
        teeTimes: Array.isArray(vp.teeTimes) ? vp.teeTimes : [],   // ★칸 전체 티오프 시각(검수 드롭다운용)
        teamCount: Number(vp.teamCount) || 0, internTees: Array.isArray(vp.internTees) ? vp.internTees : [],
        internCount: Number(vp.internCount) || 0, cutoffPosition: Number(vp.cutoffPosition) || null,
        cutoffName: vp.cutoffName || '', crewDuty, rosterReliable: !!vp.rosterReliable, uncertain: vp._uncertain || '',
        ...(vp._adminCorrected ? { _adminCorrected: vp._adminCorrected } : {}),   // ★교정 표식을 지켜야 다음 글에도 소급된다
        ...(vp._gridFlaw ? { _gridFlaw: vp._gridFlaw } : {}),   // ★티오프표 자가검산 경고 — 3부처럼 검수 화면에 뜨게(12/8)
      };
      // 명단을 지킨 경우 커트도 그 명단의 것이어야 한다 — 8명짜리 커트를 31명 명단에 얹으면 또 어긋난다.
      if (keepRoster) {
        const prev = (loadBoardPartsStore()?.parts || {})[String(part)] || {};
        partData.cutoffName = prev.cutoffName || partData.cutoffName;
        partData.rosterReliable = false;             // 사람이 한 번 봐야 한다
      }
      // ★범위를 명시해 넘긴다 — 이 글은 '이 부'만 담은 배치표다. 저장소는 이 범위 밖 부를 절대 건드리지 않는다
      //  (단독 2부 수정본이 멀쩡한 1부를 지우던 사고의 근본 차단).
      const scope = boardScope(full, vp, part);
      const saved = setBoardPart(full.id, { at: Date.now(), dateLabel: vp.dateLabel || '', subject: full.subject || '',
        image: (full.images && full.images[0]) || '', url: full.url || '', scope: scope.parts, scopeSource: scope.source }, full, part, partData);
      retireRelAdds(editDay, String(part), full, opts, vp, saved);
      // ★단부제 날이면 같은 날 다른 부로 잘못 든 판·카드를 걷는다(12/22 #31096 — 이 길로 왔다)
      try {
        const _iso4 = String(saved?.parts?.[String(part)]?._targetISO || '');
        if (_iso4 && danbuPartOn(_iso4) === String(part)) dropWrongPartOfArticle(full, _iso4, String(part));
        if (_iso4) checkCarryHeld(full, _iso4, String(part), saved?.parts?.[String(part)]?.roster || []);
      } catch (e) { console.error('[단부제 잘못 든 부 정리 오류]', e.message); }
      const kept = Object.keys(saved.parts || {}).filter((k) => k !== String(part));
      console.log(`·  [단독 ${part}부 배치표] 모니터 반영: ${(keepRoster || vp.part3Roster).length}명 (컷 ${vp.cutoffPosition || '-'})`
        + `${keepRoster ? ` · ★명단 보호(판독 ${vp.part3Roster.length}명 무시)` : ''}${kept.length ? ` · 보존 부: ${kept.join(',')}부` : ''}`);
      // ★부별 배치표 감시 등록 — 같은 글의 이미지 교체(수정본) 감지용(recheckPartBoards가 지문 비교 후 재판독).
      try { partBoardWatch[String(part)] = { id: String(full.id), fp: await imgFingerprint(full), dateLabel: vp.dateLabel || '', at: Date.now() }; saveJSON(PART_BOARD_WATCH_FILE, partBoardWatch); } catch { /* noop */ }
    } catch (e) {
      console.error('[단독부 board-parts 저장 오류]', e.message);
      return { pushed: false, push: 'low', relevant: true, adminOnly: true, editHeld: true, standalonePart: part };
    }
  } else {
    console.log(`·  [단독 ${part}부 배치표] 판독 명단 없음 → 모니터 스킵: ${full.subject}`);
  }
  if (okRoster && String(part) === '1' && !keepRoster) {
    try { await pullUpToPart1(prevPart1, vp); } catch (e) { console.error('[1부 이동 반영 오류]', e.message); }
  }
  // ★회원 처리 — 명단을 읽었으면 언제나(12/9 1·2부 스위치 폐지).
  if (okRoster) {
    try {
      // ★회원 전원(1번 포함) 같은 절차(12/8).
      const _ms = activeMembers();
      if (!_ms.some((m) => m.id === 1)) _ms.unshift({ id: 1, board_name: primary.name, commute_min: primary.commuteMin });
      const _nh = await runNameCheck(full);   // ★이름별 1대1 확인(12/8)
      const cardV = untilVerdict(vp, editDay, part);   // ★'○○님까지'를 얹은 판(12/24)
      for (const m of _ms) {
        if (_nh?.hold?.has(`${m.id}|${part}`)) { console.log(`·  [이름 확인] ${m.board_name} ${part}부 카드 보류 — 본 판독과 이름 확인이 다름`); continue; }
        const memberP = { name: m.board_name, part, home: String(m.part || '3'), commuteMin: Number(m.commute_min), teeMin: win.min, teeMax: win.max };
        const moutP = interpretForMember(full, cardV, memberP, loadToday(m.id, part));
        await processMemberRound(m.id, memberP, moutP, full, { ...opts, crewDuty, crossPart: null });
      }
      reconcileCrossPartConsistency(vp.dateLabel || '');   // ★대바 점유자의 다른 부 스페어 잔재 정리(전 부 store 기준)
    } catch (e) { console.error(`[단독 ${part}부 회원 처리 오류]`, e.message); }
  }
  try { appendJSONL('part-detect.jsonl', { at: Date.now(), kind: 'standalone_board', part, minorPartOn,
    articleId: String(full.id || ''), subject: String(full.subject || '').slice(0, 40),
    roster: (vp.part3Roster || []).length, cut: Number(vp.cutoffPosition) || 0, reliable: !!vp.rosterReliable }); } catch { /* noop */ }
  return { pushed: false, push: 'low', relevant: true, title: '', body: full.subject || '', standalonePart: part };
}

// 크롤러 진입점: board를 ★한 번만★ 읽고(Gemini 1회), 회원마다 코드로 재해석해 각자 처리.
// ★이 네 함수는 최상위에 있어야 한다 — 5분 틱(kakaoUpdateMinorTick)이 모듈 최상위에서 부른다.
//  예전엔 notifyForArticle 안에 있어서, 글이 올라올 때 부르는 길만 동작하고
//  스스로 도는 길은 5분마다 ReferenceError로 죽었다(실서버 로그로 확인).
// ── 카카오 보조 · 그 부 판독에 얹기 ────────────────────────────────
//  판독한 그 부의 티오프표를 카카오 예약과 맞춰 본다. 그 부가 켜져 있으면(assistOn) 실제로 얹고,
//  꺼져 있으면 기록만 남긴다. 얹으면 회원 카드·알림까지 그대로 따라간다 — 그게 '맡긴다'는 뜻이다.
//  ★1·2부에도 두 탕((1,3)·(2,3)) 회원이 있다(8/23 실측 6명). 맡긴다는 건 그 사람들 카드도 맡긴다는 것이다.
async function kakaoForPart(vp, part, dateISO) {
  if (!vp || !dateISO) return null;
  try {
    const a = await kakaoAssist({
      dateISO, part,
      boardOk: Array.isArray(vp.teeGrid) && vp.teeGrid.length > 0,
      teeGrid: vp.teeGrid || [], roster: vp.part3Roster || [],
      cut: Number(vp.cutoffPosition) || 0,
      internTees: internTeesFor(dateISO, vp.internTees || [], part),
    });
    if (a.mode === 'augment') {
      const who = (a.promoted || []).map((x) => `${x.pos}번 ${x.name}`).join(', ');
      console.log(`⛳ [보조 ${part}부] ${a.why} — ${a.applied ? '적용' : '관측만'}${who ? ` · 승격 ${who}` : ''}`);
      if (a.applied) {
        vp.teeGrid = a.teeGrid;
        vp.cutoffPosition = a.cut;
        vp.teamCount = a.cut;
        vp._kakaoAssist = { added: a.added, prevCut: a.prevCut, cut: a.cut };
      }
    } else if (a.mode === 'substitute') {
      console.warn(`⛳ [보조 ${part}부] ${a.why} — ${a.applied ? '적용(이름 없음·팀 수만)' : '관측만'}`);
      if (a.applied && !(vp.teeGrid || []).length) {
        vp.teamCount = a.teamCount;   // 이름은 못 만든다 — 팀 수만 넣는다
        vp._kakaoAssist = { substitute: true, teamCount: a.teamCount };
      }
    } else if (a.mode === 'conflict' || a.mode === 'refuse') {
      console.warn(`⛳ [보조 ${part}부] 손대지 않음 — ${a.why}`);
    }
    return a;
  } catch (e) { console.error(`[보조 ${part}부] 오류:`, e.message); return null; }
}

// ── 카카오가 1·2부 '업데이트'를 맡는다 ──────────────────────────────
//  ★역할 분담(관리자 확정 2026-08-23):
//    · 본배치표(전체) = 사진 판독. 순번·가용/비가용 인원이 거기에만 있다. 베이스는 사진이 만든다.
//    · 그 뒤 변동     = 카카오. 1·2부 수정배치표 자동 판독은 멈춰 있고(MINOR_PART_UPDATE=0),
//                      그 빈자리를 카카오가 대신한다. 사진을 다시 읽지 않는다(크레딧 0).
//  베이스(board-parts-store)를 판정 한 장으로 세우고, 카카오가 더 본 칸만 얹어 다시 저장한다.
//  바뀐 게 없으면 아무 일도 하지 않는다 — 5분마다 도는 자리라 '변화 없음'이 대부분이어야 정상이다.
async function kakaoUpdatePart(part, dateISO, { reason = '', opts = {} } = {}) {
  const p = String(part);
  if (!assistOn(p)) return false;                       // 그 부를 맡기지 않았으면 손대지 않는다
  let store = null;
  try { store = loadBoardPartsStore(); } catch { return false; }
  const d = (store && store.parts && store.parts[p]) || null;
  const roster = (d && Array.isArray(d.roster) ? d.roster : []).filter((x) => String(x || '').trim());
  if (!roster.length) return false;                     // 베이스가 없다 — 카카오는 이름을 만들지 못한다
  const iso = String(d._targetISO || store.targetISO || '');
  if (!iso) return false;                               // 어느 날 베이스인지 모르면 손대지 않는다
  if (dateISO && iso !== dateISO) return false;         // 다른 날 베이스
  if (iso < todayISOKST()) return false;                // 지나간 날은 갱신하지 않는다
  // ★오늘이면 그 부가 아직 안 끝났을 때만 — 1부는 아침에 끝난다.
  //  오후 3시에 1부를 고치고 '근무 배정'을 보내면 이미 끝난 라운드 이야기다.
  if (iso === todayISOKST()) {
    const nowH = Number(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul', hour: '2-digit', hour12: false }));
    const w = partWindow(p);
    if (Number.isFinite(nowH) && Number(w.max) > 0 && nowH >= Number(w.max)) return false;
  }

  // 베이스를 판정 한 장으로 세운다(사진 판독 없이).
  const vp = {
    part: p, category: '배치표', relevant: true, rosterReliable: !!d.rosterReliable,
    dateLabel: store.dateLabel || '', part3Roster: d.roster.slice(),
    teeGrid: Array.isArray(d.teeGrid) ? d.teeGrid.slice() : [],
    teeTimes: Array.isArray(d.teeTimes) ? d.teeTimes.slice() : [],
    teamCount: Number(d.teamCount) || 0,
    cutoffPosition: Number(d.cutLine || d.cutoffPosition) || 0,
    cutoffName: d.cutoffName || '',
    internTees: Array.isArray(d.internTees) ? d.internTees.slice() : [],
    internCount: Number(d.internCount) || 0,
    crewDuty: { ...(d.crewDuty || {}) },
  };
  const before = { cut: Number(vp.cutoffPosition) || 0, tees: (vp.teeGrid || []).length };
  const a = await kakaoForPart(vp, p, iso);
  if (!a || !a.applied || a.mode !== 'augment') return false;
  const after = { cut: Number(vp.cutoffPosition) || 0, tees: (vp.teeGrid || []).length };
  if (after.cut === before.cut && after.tees === before.tees) return false;   // 실제로 바뀐 게 없다

  console.log(`⛳ [카카오 갱신 ${p}부] ${iso} 커트 ${before.cut} → ${after.cut} · 칸 ${before.tees} → ${after.tees}${reason ? ` (${reason})` : ''}`);
  try {
    setBoardPart(`kakao-${iso}-${p}-${Date.now()}`, {
      at: Date.now(), dateLabel: vp.dateLabel || '', subject: `${p}부 예약 변동(카카오)`,
      image: '', url: '', scope: [p], scopeSource: 'kakao',
    }, { id: `kakao-${iso}-${p}`, subject: `${p}부 예약 변동(카카오)`, images: [] }, p, {
      roster: vp.part3Roster.slice(), teeGrid: vp.teeGrid || [], teeTimes: vp.teeTimes || [],
      teamCount: Number(vp.teamCount) || 0, internTees: vp.internTees || [],
      internCount: Number(vp.internCount) || 0, cutoffPosition: Number(vp.cutoffPosition) || null,
      cutoffName: vp.cutoffName || '', crewDuty: vp.crewDuty || {},
      rosterReliable: !!vp.rosterReliable, uncertain: '',
    });
  } catch (e) { console.error(`[카카오 갱신 ${p}부] 저장 오류:`, e.message); return false; }

  // 회원 카드·알림까지 따라간다 — 그게 '맡긴다'는 말의 나머지 절반이다.
  const pseudo = { id: `kakao-${iso}-${p}-${Date.now()}`, subject: `${p}부 예약 변동(카카오)`,
    text: '', writeDate: Date.now(), images: [] };
  const win = partWindow(p);
  for (const m of activeMembers()) {
    try {
      const memberP = { name: m.board_name, part: p, home: String(m.part || '3'), commuteMin: Number(m.commute_min), teeMin: win.min, teeMax: win.max };
      const moutP = interpretForMember(pseudo, JSON.parse(JSON.stringify(vp)), memberP, loadToday(m.id, p));
      await processMemberRound(m.id, memberP, moutP, pseudo, { ...opts, crewDuty: vp.crewDuty });
    } catch (e) { console.error(`[카카오 갱신 ${p}부] 회원 ${m.id} 오류:`, e.message); }
  }
  try { reconcileCrossPartConsistency(vp.dateLabel || ''); } catch { /* 무해 */ }
  return true;
}

// 5분마다 — 예약이 차는 건 글이 올라오는 것과 무관하게 일어난다.
async function kakaoUpdateMinorTick() {
  for (const p of ['1', '2']) {
    try { await kakaoUpdatePart(p, '', { reason: '예약 관측' }); }
    catch (e) { console.error(`[카카오 갱신 ${p}부] 오류:`, e.message); }
  }
}

// ── 옛 배치표 판독 끄기 스위치 ──────────────────────────────────────────
//  ★경기과 프로그램이 배치표를 직접 들고 오면, 사진 판독은 정본을 덮을 상대가 된다.
//   그래서 통째로 쉬게 하는 스위치를 둔다 — push-disabled 와 같은 모양이다.
//   켜는 법: data/board-read-off 파일을 만든다(또는 env BOARD_READ_OFF=1).
//   끄는 법: 그 파일을 지운다. 둘 다 재시작 없이 바로 듣는다.
//  쉬는 것: 글 판독(notifyForArticle) · 주기 재판독 · 카카오/티스캐너 관측 ·
//            부 날짜 엇갈림 감시 · 끝점 검사. 전부 사진 판독을 받침으로 사는 것들이다.
//  그대로 도는 것: 경기과 문(/api/ops-board) · 회원 화면 · 정산 · 근무 일지 ·
//            시간표 알림(이미 받은 배치표 기준) · 카페 감시 자체(판독만 안 한다)
function boardReadOff() {
  if (['1', 'true', 'yes'].includes(String(process.env.BOARD_READ_OFF || '').toLowerCase())) return 'BOARD_READ_OFF';
  try { return fs.existsSync(path.join(DATA_DIR, 'board-read-off')) ? 'board-read-off 파일' : ''; } catch { return ''; }
}
let _offSaidAt = 0;
function boardReadOffSay(what) {                 // 매 틱마다 적지 않는다 — 10분에 한 번만
  const why = boardReadOff();
  if (!why) return '';
  if (Date.now() - _offSaidAt > 10 * 60 * 1000) {
    _offSaidAt = Date.now();
    console.log(`⏸ [옛 배치표 판독 꺼짐(${why})] ${what} — 경기과 프로그램이 보내는 배치표만 받습니다`);
  }
  return why;
}

// ── 카카오 보조 · 1·2부 관측(그 부를 이번에 판독하지 않은 날) ────────
//  판독 경로를 안 탄 부는 store에 있는 마지막 판독으로 재기만 한다. 여기서는 절대 얹지 않는다.
async function observeMinorKakao(dateISO) {
  if (!dateISO) return;
  let store = null;
  try { store = loadBoardPartsStore(); } catch { return; }
  const parts = (store && store.parts) || {};
  for (const p of ['1', '2']) {
    const d = parts[p];
    if (!d || !Array.isArray(d.roster) || !d.roster.length) continue;
    // 그 부 배치표가 이 날짜의 것일 때만 잰다 — 어제 명단으로 오늘 카카오를 재면 숫자가 통째로 거짓이 된다.
    //  ★날짜는 부 안이 아니라 store 맨 위(targetISO·dateLabel)와 부의 _targetISO에 있다.
    //   d.dateLabel만 보면 언제나 빈 값이라 가드가 걸린 적이 없다 — 가드가 아니라 장식이 된다.
    //  ★모르면 재지 않는다. 재는 일에서 '아마 오늘 것'은 재지 않는 것만 못하다.
    const dISO = String(d._targetISO || store.targetISO || '')
      || worklog.labelToISO(store.dateLabel || '') || '';
    if (!dISO) { console.log(`·  [보조·관측 ${p}부] 배치표 날짜를 몰라 재지 않음`); continue; }
    if (dISO !== dateISO) continue;
    try {
      const a = await kakaoAssist({
        dateISO, part: p, observeOnly: true,
        boardOk: Array.isArray(d.teeGrid) && d.teeGrid.length > 0,
        teeGrid: d.teeGrid || [], roster: d.roster || [],
        cut: Number(d.cutLine || d.cutoffPosition) || 0,
        internTees: internTeesFor(dateISO, d.internTees || [], p),   // ★그 부의 인턴만 — 3부 인턴이 1부 계산에 새던 자리
      });
      const what = a.mode === 'augment'
        ? `커트 ${a.prevCut} → ${a.cut}${(a.promoted || []).length ? ` · 승격 후보 ${a.promoted.map((x) => `${x.pos}번 ${x.name}`).join(', ')}` : ''}`
        : (a.why || a.mode);
      console.log(`⛳ [보조·관측 ${p}부] ${a.mode} — ${what} (관측만 · 회원 반영 없음)`);
    } catch (e) { console.error(`[보조·관측 ${p}부] 오류:`, e.message); }
  }
}

// 휴장/재개를 회원 카드에 바로 반영하고 관리자에게 알린다.
//  닫힘: 그 날짜 카드가 있는 회원은 saveToday 길목에서 휴무(휴장)로 바뀐다.
//  다시 엶: 카드를 억지로 되돌리지 않는다 — 다음 배치표 판독이 제자리로 채운다(알림으로 사람이 알게).
async function applyClosures(changes, full) {
  const ids = [...new Set([1, ...activeMembers().map((m) => m.id)])];
  // 기간 공지는 날×부만큼 바뀐다 — 관리자에게는 한 번만 묶어 알린다(카드 반영은 똑같이)
  const span = changes.filter((c) => c.period);
  if (span.length) {
    const shut = [...new Set(span.filter((c) => !c.open).map((c) => c.iso))].sort(), re = [...new Set(span.filter((c) => c.open).map((c) => c.iso))];
    const md = (x) => `${+x.slice(5, 7)}/${+x.slice(8)}`;
    console.log(`🚫 [휴장] 기간 공지 — 휴장 ${shut.length}일, 다시 연 날 ${re.length}일`);
    broadcastOps({ title: '기간 휴장 공지 반영', body: `${shut.length ? `${md(shut[0])}~${md(shut[shut.length - 1])} 사이 ${shut.length}일을 휴장으로 넣었어요.` : ''}${re.length ? ` ${re.length}일은 다시 영업일로 바꿨어요.` : ''} 근무 예측에서 확인해 주세요.`, url: '/', level: 'check', bypassQuiet: true }).catch(() => {});
  }
  for (const c of changes) {
    const names = [];
    if (!c.open) {
      for (const uid of ids) {
        const rec = loadToday(uid, c.part);
        if (!rec || worklog.labelToISO(rec.date || '') !== c.iso || rec.status === 'off') continue;
        saveToday(rec, uid, c.part);
        names.push(String(rec.name || uid));
      }
    }
    if (c.period) continue;
    const [, mo, d] = c.iso.split('-').map(Number);
    const what = c.open ? '휴장 취소(다시 엶)' : '휴장';
    console.log(`🚫 [휴장] ${mo}/${d} ${c.part}부 ${what} — 카드 ${names.length}명 휴무로 · "${String(full.text || full.subject || '').slice(0, 30)}"`);
    try {
      await broadcastOps({
        title: `${mo}월 ${d}일 ${c.part}부 ${what} 반영`,
        body: c.open
          ? `${c.part}부를 다시 열었습니다. 다음 배치표 판독 때 순번이 채워집니다.`
          : `${c.part}부 카드 ${names.length}명을 휴무로 바꿨습니다${names.length ? `(${names.slice(0, 6).join(', ')}${names.length > 6 ? ' 외' : ''})` : ''}. 출처: ${isKakaoSource(full) ? '카톡' : '카페'} "${String(full.text || full.subject || '').slice(0, 30)}"`,
        url: '/', level: 'check', bypassQuiet: true,
      });
    } catch { /* 알림 실패가 반영을 막지 않는다 */ }
  }
}

async function notifyForArticle(full, result = {}, opts = {}) {
  // ★부 휴장은 판독 스위치와 상관없이 먼저 — 사진 판독을 꺼 둔 날에도 휴장 말은 글자라 읽을 수 있다.
  try {
    const ch = noteClosures(full, isKakaoSource(full) ? '카톡' : '카페');
    if (ch.length) await applyClosures(ch, full);
  } catch (e) { console.error('[휴장] 오류:', e.message); }
  // ★스위치가 꺼져 있으면 여기서 끝난다.
  //   빈 것을 돌려줘야 크롤러가 봤다고 넣고 다시 안 매달린다
  if (boardReadOff()) {
    boardReadOffSay(`#${full && full.id} ${String((full && full.subject) || '').slice(0, 24)}`);
    return {};
  }
  const primary = envMember(); // 1번 회원(김홍구)
  // ★가배치 예고 수집 — 카페 글·댓글도 같은 입구를 쓴다("내일가배치입니다 비가용67명…" 실측 8/16).
  //  배치표 그림엔 가배치 표시가 없으므로, 이 말이 유일한 단서다.
  try {
    const t = [full.subject, full.text, ...((full.comments || []).map((c) => c.content))].filter(Boolean).join(' ');
    noteProvisional(t, { source: isKakaoSource(full) ? '카톡' : '카페', id: String(full.id || ''), at: Number(full.writeDate) || Date.now() });
  } catch { /* noop */ }
  // ★부 휴장 — "3부휴장입니다" 한 줄이면 그 날 그 부 카드를 바로 휴무로(배치표를 기다리지 않는다). → 맨 위로 옮김(판독 스위치보다 먼저)

  // ★단독 부-배치표 라우팅(1·2부) — 3부 경로에 넣으면 오독·정본오염 → 감지 시 전용 처리 후 종료(3부 코드 미진입).
  const _declaredPart = detectDeclaredBoardPart(full);
  if (_declaredPart && _declaredPart !== '3' && full.images && full.images.length) {
    console.log(`·  [단독 ${_declaredPart}부 배치표 감지] 3부 경로 우회 → 전용 처리: ${full.subject}`);
    return await handleStandalonePartBoard(full, _declaredPart, opts);
  }

  // ★비용절감 사전필터 완화(2026-08-06) — Claude 정액 판독이라 '남의 부'라고 읽기 전에 버리지 않는다.
  //  기존 cheapRelevance(3부 1인 기준)는 2부 배치표·텍스트 당추(12~13시)를 '창 밖'이라 폐기해서
  //  아래 1·2부 감지 블록(부별 흡수)에 닿지도 못했다. 이제 '시스템 전체 관련성'으로 판단:
  //  일정 영향 있으면 어느 부든 통과(3부 judge는 남의 부를 '무관' 반환 → 3부 불변), 순수 잡담만 버림.
  //  RELEVANCE_FILTER_OFF=0 으로 옛 동작 복귀. Claude 판독 OFF면 자동으로 옛 필터(비용보호) 사용.
  const _relText = `${full.subject || ''} ${full.text || ''}`;
  const _filterRelax = useClaudeReader() && !['0', 'false', 'no'].includes(String(process.env.RELEVANCE_FILTER_OFF ?? '').toLowerCase());
  if (!opts.force) {
    if (_filterRelax) {
      const _sysRel = systemRelevant(full);
      // 섀도우 관찰: 옛 필터라면 버렸을 걸 이제 통과시킨 건수·내용을 기록(정확도·과통과 점검용).
      if (cheapRelevance(_relText, primary) === 'other') {
        try { fs.appendFileSync(path.join(DATA_DIR, 'filter-relax.jsonl'), JSON.stringify({ at: Date.now(), id: String(full.id || ''), subject: full.subject || '', hasImg: !!(full.images && full.images.length), pass: _sysRel }) + '\n'); } catch { /* noop */ }
      }
      if (!_sysRel) {
        console.log(`·  (사전필터[완화]: 일정신호 없음 → 무시) ${full.subject}`);
        return { pushed: false, push: 'low', relevant: false, title: '', body: full.subject || '' };
      }
    } else if (cheapRelevance(_relText, primary) === 'other') {
      console.log(`·  (사전필터: 남의 부/개인근태 → 무시·Gemini 생략) ${full.subject}`);
      return { pushed: false, push: 'low', relevant: false, title: '', body: full.subject || '' };
    }
  }

  // ── 카카오 보조 · 1·2부 관측(1단계) ──────────────────────────────────
//  재기만 한다. 결과를 어디에도 얹지 않는다 — 회원 카드도 알림도 이 함수를 통과하지 않는다.
//  ★왜 재기부터 하나: 일주일 계측에서 카카오가 "커트를 올려라"고 한 22건이 전부 3부였다.
//   1·2부는 표본이 0건이다. 0에서 판단할 수는 없어서, 켜기 전에 먼저 센다.
//  ★1·2부라고 무주공산이 아니다 — (1,3)·(2,3) 두 탕을 뛰는 회원이 그 부 카드를 들고 있다
//   (2026-08-23 실측 6명). 그래서 이 단계에서는 절대 반영하지 않는다.
// ★board 1회 읽기(비싼 부분) — 1번 회원 기준. 이 rawVerdict를 다른 회원이 재사용.
  const out = await judge(full, loadToday(1), primary, { frame: frameOf('3') });   // 틀=3부 배치표 기록(회원 카드 아님, 12/8)
  // ★공용 판 — 1번 회원 이름으로 마무리된 판정 대신, 회원 판단 전의 '배치표 전체의 사실'만 넘긴다.
  //  아래 교정소급·칠판·카카오 보정도 이 공용 판에 얹히고, 전원(1번 포함)이 같은 절차로 카드를 뽑는다(12/8).
  if (out.sharedVerdict) out.rawVerdict = out.sharedVerdict;

  // ★내일 예고(통합) 판단 — '전체 배치표'가 그 날짜로 처음 판독되면 previewMode:
  //  개별 부 알림을 억제하고, 아래에서 판독된 전 회원에게 통합 예고 1건씩. (재판독은 dedup으로 재발송 안 함.)
  const boardISO = worklog.labelToISO(out.rawVerdict?.dateLabel || '');
  const _isBoardImg = looksLikeBoardPost(full);   // 공용 판정(제목 키워드+번호표작성자+부표기) — judge.isBoard와 동일 기준
  const _boardTables = Array.isArray(out.rawVerdict?.boardTables) ? out.rawVerdict.boardTables : [];
  // ★단부제(그날 부 하나뿐인 하루치 전체 배치표)도 본배치표다 — 표가 하나라고 수정본으로 접으면 안 된다(12/14 첫 실물).
  let _danbu = null; try { _danbu = _isBoardImg ? await claudeBoardDanbu(full) : null; } catch { _danbu = null; }
  if (_danbu) console.log(`·  [단부제] 그날 부가 ${_danbu.part}부 하나뿐인 배치표 — 본배치표로 봅니다: ${String(full.subject || '').slice(0, 40)}`);
  const _isFullBoard = /전체|전부/.test(full.subject || '') || _boardTables.length >= 2 || !!_danbu;
  // ★앱이 그날을 'N부' 대신 '단부제'라고 부르게 날짜를 적어 둔다. 부가 둘 이상 실린 배치표가 오면 걷는다.
  //  ★날짜는 boardISO(3부 틀 판독의 날짜)만 믿으면 안 된다 — 단부제 표엔 3부가 없어 그 날짜가 비고,
  //   그래서 12/16 단부제가 적히지 않아 전체 배치표·알림이 '2부'로 나왔다(12/15 사용자 지적). 머리말 날짜·제목 날짜로 메운다.
  try {
    if (_isBoardImg) {
      let _dISO = boardISO;
      if (!_dISO) { try { _dISO = worklog.labelToISO(String((await claudeBoardDate(full)) || '')); } catch { _dISO = ''; } }
      if (!_dISO) _dISO = worklog.labelToISO((String(full.subject || '').match(/\d{4}년\s*\d{1,2}\s*월\s*\d{1,2}\s*일/) || [])[0] || '');
      if (_dISO) { if (_danbu) markDanbuDay(_dISO, _danbu.part); else if (_boardTables.length >= 2) clearDanbuDay(_dISO); }
      const _dp = _dISO ? danbuPartOn(_dISO) : '';
      if (_dp) dropWrongPartOfArticle(full, _dISO, _dp);
    }
  } catch (e) { console.error('[단부제 날 표시 오류]', e.message); }
  const previewMode = !!(_isBoardImg && _isFullBoard && boardISO && out.rawVerdict?.rosterReliable && !isPreviewSent(boardISO));
  opts = { ...opts, previewMode, boardISO };
  if (previewMode) console.log(`📢 본배치표 최초(${boardISO}) — 개별 알림 억제 · 통합 예고 발송 예정: ${full.subject}`);

  // ★관리자 교정 소급(회원까지) — 이 배치표가 검수에서 교정된 정본(_adminCorrected·같은 글)이면,
  //  회원 처리 '전에' 교정 명단·근태·티오프를 out.rawVerdict에 얹는다. (기존엔 교정이 lastboard=검수만
  //  지키고 회원은 매번 새 판독(같은 오독)으로 처리돼, 검수에서 고친 걸 회원 알림이 무시하던 문제.)
  try {
    if (carryCorrection(out.rawVerdict, full, '3')) {
      {
        // ★명단을 갈았으면 '내 자리'도 그 명단에서 다시 뽑는다.
        //  1번 회원은 이 out.rawVerdict가 곳 자기 판정이라, 명단만 바꾸면 순번은 판독 당시(교정 전) 값에 멈췄다.
        //  실측 2026-08-21 #27498: 명단 27번은 김홍구인데 myPosition은 옛 30 → 순번표는 근무,
        //  히어로만 '스페어 · 30번째'. 다른 회원(interpretForMember)은 명단에서 매번 다시 뽑아 멀지 않았다.
        //  ★커트는 그대로 둔다 — 관리자가 검수에서 손으로 정한 근무선을 명단 순서로 재해석하면 안 된다.
        //  ★공용 판이면 할 일이 없다 — 1번 회원도 아래에서 명단으로 다시 뽑는다(12/8).
        if (!out.sharedVerdict) try {
          const _p0 = Number(out.rawVerdict.myPosition) || 0, _s0 = String(out.rawVerdict.myStatus || '');
          relocateOnRoster(out.rawVerdict, primary, loadToday(1));
          const _p1 = Number(out.rawVerdict.myPosition) || 0, _s1 = String(out.rawVerdict.myStatus || '');
          if (_p1 !== _p0 || _s1 !== _s0) {
            // 알림 문구도 교정 명단 기준으로 다시 쓴다(카드는 근무인데 푸시는 스페어인 엇갈림 방지).
            Object.assign(out, decide(full, out.rawVerdict, primary));
            console.log(`·  [교정소급] 내 자리 재설정: 순번 ${_p0 || '?'}→${_p1 || '?'} · ${_s0 || '?'}→${_s1 || '?'}`);
          }
        } catch (e) { console.error('[교정소급 자리재설정 오류]', e.message); }
      }
    }
  } catch (e) { console.error('[교정소급 오류]', e.message); }

  // ★근본 수정(재발 방지) — '배치표 이미지인데 티오프표를 못 읽은' 판독 실패를 크롤러에 신호로 돌려준다.
  //  crawler가 이 신호를 보면 seen 을 찍지 않고 다음 폴링에 재시도한다(실패=종결이던 구조 폐기).
  //  성공하면 서명이 바뀌어 정상 알림, 재시도 중 check 는 dedup(unknown|)으로 한 번만 나가 스팸 없음.
  //  ★_boardReadFailed(재시도 신호)는 '원판독' 기준으로 아래 칠판 오버레이보다 먼저 확정 — 칠판이 옛 티오프를
  //   덧씌워 실패를 가려 재시도를 막지 않도록(재시도 정직성 유지).
  const _boardReadFailed = _isBoardImg
    && !(out.rawVerdict?.rosterReliable === true && Array.isArray(out.rawVerdict?.teeGrid) && out.rawVerdict.teeGrid.length > 0);

  // ── 칠판(단일 진실원) 스위치 ── 회원 처리 '전에' 이 판독을 칠판에 먼저 기록(ingest)하고, 그 칠판(누적된
  //  텍스트·구두 컷/티오프 변동 포함)을 out.rawVerdict에 덧씌운다. 그러면 대시보드·알림이 검수와 '같은 칠판'에서
  //  파생돼 100% 동행한다. 단일 이미지 날은 칠판 teeGrid == 이미지 teeGrid 라 무변화(회귀 0).
  // ★★가배치 차단선 — 여기서 막지 않으면 참고용 배치표가 회원 화면·알림·칠판에 그대로 나간다.
  //  가배치표에는 아무 표시가 없다(사용자 확인). 사람이 남긴 "가배치" 한 마디가 유일한 단서라,
  //  예고가 살아 있는 동안 그 날짜 배치표는 회원에게 반영하지 않는다.
  //  ★같은 날짜의 '다음' 배치표는 본배치로 본다 — 가배치 뒤엔 반드시 본배치가 온다(provisional.mjs 참조).
  //  ★부 차별 없음(12/8) — 예전엔 3부 티오프표를 읽었을 때만 물었다. 3부 없는 날(겨울·1·2부만) 가배치는
  //   그대로 통과했다. 이제 어느 부든 배치표 사진이면 묻고, 막으면 그 글 전체(모든 부)를 막는다(원래도 그랬다).
  if (_isBoardImg && (full.images || []).length) {
    const _v = out.rawVerdict || {};
    let _dl = String(_v.dateLabel || '').trim();
    if (!_dl && provisionalHoldOn()) { try { _dl = String((await claudeBoardDate(full)) || '').trim(); } catch { /* 날짜 모르면 못 묻는다 */ } }
    const _prov = _dl ? boardIsProvisional(_dl, `${full.subject || ''} ${full.text || ''}`, String(full.id || '')) : null;
    if (_prov) {
      console.warn(`⚠️ [가배치] ${_dl} 배치표 보류 — 회원 반영·알림 안 함(모든 부, 예고: "${_prov.text.slice(0, 30)}", #${full.id})`);
      raiseBoardIssue({ kind: 'provisional_hold', part: 0, dateLabel: _dl, notice: _prov.text.slice(0, 60) });
      return { pushed: false, push: 'low', relevant: true, title: '', body: full.subject || '', provisionalHeld: true, rawVerdict: _v };
    }
  }
  const dbISO = worklog.labelToISO(out.rawVerdict?.dateLabel || '') || new Date().toISOString().slice(0, 10);
  try { dayboardIngest(dbISO, full, out.rawVerdict || {}); } catch (e) { console.error('[칠판 피드]', e.message); }
  try { if (out.rawVerdict && !out.rawVerdict._adminCorrected) overlayDayboardOnVerdict(out.rawVerdict, dbISO); }
  catch (e) { console.error('[칠판 오버레이]', e.message); }

  // ── 카카오골프 보조 판독 다리 ────────────────────────────────────────────
  //  사용자 확정 경계: 메인은 네이버(사진 판독), 카카오는 보조.
  //   사진이 읽었으면 → 빠진 칸만 채운다(당추 보강). 사진이 실패했으면 → 팀 수만 준다(대체).
  //   ★기본은 관측이다. 회원에게 반영하려면 관리자가 켜야 한다(touch data/use-kakao-assist).
  //   켜지 않아도 '켰다면 무엇을 했을지'는 전부 기록되고, 어긋남은 무조건 관리자에게 간다.
  // ★본배치표를 제대로 읽었으면 카카오·티스캐너를 얹지 않는다 — 그날의 정답은 본배치표다.
  //  예약처가 다르게 말하면 그건 본배치표가 틀린 게 아니라, 예약처가 취소·노쇼를 못 보기 때문이다.
  //  (본배치표 판독이 실패했을 때만 예약처가 대신 선다 — 그때는 비어 있는 것보다 낫다.)
  const _mainBoardWins = _isBoardImg && _isFullBoard && !_boardReadFailed;
  if (_mainBoardWins) {
    console.log(`·  [보조] 본배치표가 기준입니다 — 카카오·티스캐너를 얹지 않습니다: ${String(full.subject || '').slice(0, 40)}`);
  }
  if ((full.images || []).length && !_mainBoardWins) {
    try {
      const _v = out.rawVerdict || {};
      const a = await kakaoAssist({
        dateISO: dbISO, part: '3', boardOk: !_boardReadFailed,
        teeGrid: _v.teeGrid || [], roster: _v.part3Roster || [], cut: Number(_v.cutoffPosition) || 0,
        // ★인턴 칸은 티오프를 차지하되 정규 순번을 안 먹는다 — 안 넘기면 인턴 하나당 그 뒤 전원이 밀린다.
        //  관리자가 손으로 지정했으면 그게 전부다(판독의 노란 칸 검출을 이긴다).
        internTees: internTeesFor(dbISO, _v.internTees || [], '3'),
      });
      if (a.mode === 'augment') {
        const tag = a.applied ? '적용' : '관측만(끄면 이대로)';
        console.log(`⛳ [보조] ${a.why} — ${tag}${a.promoted?.length ? ` · 승격 ${a.promoted.map((p) => `${p.pos}번 ${p.name}`).join(', ')}` : ''}`);
        if (a.applied && out.rawVerdict) {
          out.rawVerdict.teeGrid = a.teeGrid;
          out.rawVerdict.cutoffPosition = a.cut;
          out.rawVerdict.teamCount = a.cut;
          out.rawVerdict._kakaoAssist = { added: a.added, prevCut: a.prevCut, cut: a.cut };
        }
      } else if (a.mode === 'substitute') {
        console.warn(`⛳ [보조] ${a.why} — ${a.applied ? '적용(이름 없음·팀 수만)' : '관측만'}`);
        if (a.applied && out.rawVerdict && !(out.rawVerdict.teeGrid || []).length) {
          out.rawVerdict.teamCount = a.teamCount;   // 이름은 못 만든다 — 팀 수만 넣는다
          out.rawVerdict._kakaoAssist = { substitute: true, teamCount: a.teamCount };
        }
      } else if (a.mode === 'conflict' || a.mode === 'refuse') {
        console.warn(`⛳ [보조] 손대지 않음 — ${a.why}`);
      }
    } catch (e) { console.error('[보조] 오류:', e.message); }
  }

  // ★회원 전원(1번 포함) — 같은 공용 판에서 같은 절차로(12/8 사용자 원칙: 차별 없이 같은 정확성·같은 정보).
  //  전엔 1번만 judge()의 꼼꼼한 판정을 받고, 나머지는 그걸 옮겨 적었다(명단 신뢰 표시·본인 취소 글 감지가 빠지고,
  //  1번 이름 기준 '확인 필요'·'관련 없음'이 전원에게 묻었다).
  let primaryRet = null;
  // ★이 배치표에 실제로 실린 부(部) 목록 — 판독기가 이미 부별로 읽어 둔 것을 캐시에서 꺼낸다(추가 호출 0).
  //  주회원(3부) verdict만 보고 판단하면, 3부가 없는 날 배치표 전체를 못 읽은 것으로 오해한다.
  //  ★회원 처리 앞에서 꺼낸다(12/9) — 아래 두 부 교차확인을 모든 부 회원 처리에 같이 넘기려고.
  let readParts = null;
  if (_isBoardImg) {
    try { readParts = await claudeBoardParts(full); }
    catch (e) { console.error('[부 목록 조회 오류]', e.message); }
  }
  // ★이름 중복 교차확인(두 부 근무) — board당 1회. 각 부 근무자 집합(순번≤팀수)을 교차해 '이름→뛰는 부' 맵.
  //  ★모든 부 회원 처리에 같은 맵(12/9) — 예전엔 1·2부만 받았다. 전체·다부 배치표에서만(비용).
  let crossPart = null;
  {
    const _bt = Array.isArray(out.rawVerdict?.boardTables) ? out.rawVerdict.boardTables : [];
    const _img = !!(full.images && full.images.length)
      && (/배치표|시간표|번호표/.test(full.subject || '') || (Array.isArray(readParts) && readParts.length > 0));
    const _fullB = /전체|전부/.test(full.subject || '') || _bt.length >= 2 || (readParts || []).length >= 2;
    if (_img && (_fullB || _bt.length >= 2)) {
      try {
        crossPart = await crossPartWorkMap(full);
        if (crossPart?.twoRounds?.length) console.log(`🔁 두 탕 감지(교차확인): ${crossPart.twoRounds.map((nm) => `${nm}(${crossPart.byName[nm].duty})`).join(', ')}`);
      } catch (e) { console.error('[교차확인 오류]', e.message); }
    }
  }
  // ★이름별 1대1 확인 — 사진 배치표면 회원 전원의 이름을 하나씩 다시 찾아 본 판독과 맞춰 본다(12/8).
  const _nameHold = _isBoardImg ? await runNameCheck(full) : null;
  {
    const readerRan = out.readerRan !== false;
    const members = activeMembers();
    if (!members.some((m) => m.id === 1)) members.unshift({ id: 1, board_name: primary.name, part: primary.part, commute_min: primary.commuteMin });
    for (const m of members) {
      if (_nameHold?.hold?.has(`${m.id}|3`)) { console.log(`·  [이름 확인] ${m.board_name} 3부 카드 보류 — 본 판독과 이름 확인이 다름`); continue; }
      try {
        // ★이 라운드는 3부다 — 회원 소속(프로필 부)이 아니다. 예전엔 소속이 '1부'인 회원은 3부 표에 이름이 있어도
        //  '내 부 아님'으로 빠졌다(12/9). 소속은 home으로 따로 넘긴다(근태 휴무를 어느 카드에 적을지).
        const w3 = partWindow('3');
        const member = { name: m.board_name, part: '3', home: String(m.part || '3'), commuteMin: Number(m.commute_min), teeMin: w3.min, teeMax: w3.max };
        const mout = interpretForMember(full, out.rawVerdict, member, loadToday(m.id), { readerRan });
        const r = await processMemberRound(m.id, member, mout, full, { ...opts, crewDuty: out.rawVerdict?.crewDuty || null, crossPart });
        if (m.id === 1) primaryRet = r;
      } catch (e) { console.error(`[회원 ${m.id} 판독 처리 오류]`, e.message); }
    }
    if (!primaryRet) primaryRet = { pushed: false, push: 'low', relevant: !!out.relevant, title: '', body: full.subject || '' };
  }
  // ★'3부가 없는 배치표'와 '배치표를 못 읽음'은 다르다.
  //  2026-08-25 청송 군수배는 샷건이라 3부가 아예 없었다(1부 13팀·2부 44팀).
  //  판독기는 1·2부·근태·역할·인원요약까지 멀쩡히 읽었는데, 3부 verdict가 없다는 이유로
  //  '판독 실패' 처리되어 6번 재시도하고 대기표에 쌓이고 관리자 폰을 울렸다 — 실패한 건 아무것도 없었다.
  const _noPart3 = _isBoardImg && Array.isArray(readParts) && readParts.length > 0 && !readParts.includes('3');
  if (_noPart3) console.log(`·  [3부 없음] 이 배치표엔 3부 표가 없습니다(실린 부: ${readParts.join('·')}부) — 판독 실패가 아닙니다`);
  if (primaryRet && typeof primaryRet === 'object') {
    primaryRet.adminOnly = !!out.adminOnly && !_noPart3;
    primaryRet.boardReadFailed = _boardReadFailed && !_noPart3;
    // ★대기표가 '어느 날짜 배치표인가'를 알아야 반영 확인이 된다. 판독이 실패해 날짜조차 못 읽었으면
    //  제목에서 뽑는다("2026년 8월 17일 월요일 배치표입니다.") — 실패했을 때일수록 이 값이 필요하다.
    primaryRet.dateLabel = out.rawVerdict?.dateLabel || full.subject || '';
    if (_boardReadFailed && !_noPart3) {
      const _v = out.rawVerdict || {};
      primaryRet.boardReadReason = _v.rosterReliable === false ? '명단 신뢰 불가'
        : !Array.isArray(_v.teeGrid) || !_v.teeGrid.length ? '티오프표를 못 읽음' : '판독 불완전';
    }
  }

  // ★3부 표가 없는 날에도 휴무는 휴무다 — 근태칸(휴무·휴가·병가)을 회원 카드에 적는다.
  //  휴무 카드는 지금까지 3부 판독 길에서만 만들어졌다. 겨울(11/23~) 3부 표가 없어지자 그 길이 통째로 안 돌아,
  //  휴무인 날 앱이 '배치표 확인 중'만 띄웠다(사용자 11/30 — 11/28·29 김홍구 휴무, 12/1 연승준 휴무 카드 없음).
  //  근태는 1·2부와 같은 판에서 이미 읽어 두었다(추가 호출 0). 근태칸에 적힌 회원만, 그 날짜로.
  if (_noPart3) {
    try {
      const mp12 = await claudeMonitorParts(full, ['1', '2']);
      const any = mp12 && (mp12['1'] || mp12['2']);
      const crewDuty = (any && any.crewDuty) || {};
      const dl = (await claudeBoardDate(full)) || ((String(full.subject || '').match(/\d{4}년\s*\d{1,2}월\s*\d{1,2}일/) || [])[0] || '');
      const offRe = /휴무|휴가|병가|격리|연차|반차|월차/;
      if (dl && Object.values(crewDuty).some((x) => offRe.test(String(x || '')))) {
        const shared = { relevant: true, part: '3', category: '배치표', dateLabel: dl, crewDuty, part3Roster: [], boardTables: [] };
        const nk = (x) => String(x || '').replace(/\s/g, '');
        const done = [];
        for (const m of activeMembers()) {
          if (!offRe.test(String(crewDuty[nk(m.board_name)] || ''))) continue;
          try {
            // ★근태는 사람 단위 — 회원 소속 부 카드에 적는다(12/9). 예전엔 3부 길로만 돌아 소속 1부 회원은 빠졌다.
            const hp = String(m.part || '3'), hw = partWindow(hp);
            const member = { name: m.board_name, part: hp, home: hp, commuteMin: Number(m.commute_min), teeMin: hw.min, teeMax: hw.max };
            const mout = interpretForMember(full, { ...JSON.parse(JSON.stringify(shared)), part: hp }, member, loadToday(m.id, hp));
            if (mout.status !== 'off') continue;
            await processMemberRound(m.id, member, mout, full, opts);
            done.push(`${m.board_name}(${crewDuty[nk(m.board_name)]})`);
          } catch (e) { console.error(`[근태 카드 회원${m.id} 오류]`, e.message); }
        }
        if (done.length) console.log(`·  [근태 카드] 3부 표 없는 날 — ${dl} 휴무 카드: ${done.join(', ')}`);
      }
    } catch (e) { console.error('[근태 카드 오류]', e.message); }
  }
  // ★못 읽은 글은 관리자에게만, 그것도 회원 수와 무관하게 한 번만 알린다.
  //  ★'판독 실패'라고 부르지 않는다 — 판독기가 아예 안 도는 경우도 여기로 오기 때문이다.
  //   무엇을 못 했는지가 아니라 무엇이 안 됐는지를 적는다: 이 글에서 반영할 값을 못 뽑았다.
  //   (판독기가 안 돌았고 반영할 값도 없는 잡담은 애초에 여기 오지 않는다 — judge.decide가 거른다.)
  //  ★3부 없는 날(3부 휴장·샷건)은 못 읽은 게 아니다 — 1·2부는 멀쩡히 읽었다(11/2 #29569 헛경보).
  if (out.adminOnly && !_noPart3 && !opts.noPush && !opts.previewMode) {
    try {
      await broadcastAdmins({ title: '못 읽은 글 — 확인 필요',
        body: `${full.subject || '새 글'} — 이 글에서 반영할 값을 읽지 못했습니다. 회원에게는 보내지 않았습니다.`,
        url: '/', level: 'check' });
    } catch (e) { console.error('판독 실패 관리자 알림 오류:', e.message); }
  }
  await rememberBoard(full, out); // 이 글이 본배치표면, 이후 '조용한 수정'을 감시하도록 기록
  try { recordPart3InCommonStore(full, out, readParts, _isBoardImg && !_noPart3); } catch (e) { console.error('[3부 공용 저장 오류]', e.message); }

  // ── 1·2부 감지(다중 라운드: 조출·2탕·세 탕 등) — 각 부 창으로 board를 추가 판독해 today{1,2}.json에 반영. ──
  //  ★3부(위 primary 경로)와 '완전 분리'된 평행 슬롯. 각 부: Gate C(그 부 표가 보일 때만) + 전체배치표 안전망
  //   + 텍스트-only(이미지 없이 글로 온 변동). 3부 판독의 boardTables 재사용 → "그 부 표가 있나" 판단은 추가 비용 0.
  try {
    // ★1·2부 회원 처리 스위치(MINOR_PART_PUSH)와 꺼짐 갈래는 없앴다(12/9) — 모든 부가 아래 같은 절차를 탄다.
    // ★제목에 '배치표'가 없어도 판독기가 그림에서 부 표를 읽어 냈으면 배치표 사진이다.
    //  11/27 "1부20팀입니다"(#30247)는 수정배치표 사진이었는데 제목에 그 말이 없어 사진도 글도 아닌 것으로
    //  떨어져 아무 데도 반영이 안 됐다.
    const isBoardImg = !!(full.images && full.images.length)
      && (/배치표|시간표|번호표/.test(full.subject || '') || (Array.isArray(readParts) && readParts.length > 0));
    const txt = `${full.subject || ''} ${full.text || ''}`;
    // ★'캔슬'·'N부 M팀'도 변동 신호다 — 11/28 "아웃 8시8분 캔슬 1부29팀입니다"가 아무 길에도 안 걸렸다.
    let chgKw = /당추|당일\s*추가|커트|취소|캔슬|변경|배정|콜|님\s*까지|[12]\s*부\s*\d{1,2}\s*팀/.test(txt);
    // ★사진 없이 글로만 온 '칸' 변동 — "내일 1부2팀 추가"(몇 시인지 없음) · "7시19분 1부 1팀 추가"(코스 없음) ·
    //  "아웃 8시8분 캔슬 1부29팀"(칸 빠짐). 그냥 판독에 넣으면 '2팀'을 그 부 팀 수로 읽어 거의 전원을 스페어로
    //  만든다(11/26). 그래서 글을 직접 풀어 티오프 칸을 넣고·빼고 시각순으로 다시 맞춘다. 모르는 게 있으면
    //  (예약 기록으로도 못 가리면) 반영하지 않고 관리자에게 이유를 알린다 — 조용히 버리지 않는다.
    //  ★"아웃 13시29분 추가 박태영님까지"처럼 시각+코스+'님까지'가 함께 온 글도 칸 변동이다(12/2 — 13:22 OUT·13:29 OUT
    //   두 글이 '님까지' 때문에 이 길을 건너뛰어 글 판독으로 갔고, 글 판독은 명단 없이 2부 칸을 못 늘려 둘 다 놓쳤다).
    //   이때는 시각 칸을 넣고, '님까지'의 이름이 새 마지막 근무자와 맞는지로 검산한다.
    if (!isBoardImg) {
      const until = (txt.match(/([가-힣]{2,4})\s*님\s*까지/) || [])[1] || '';
      let ed = parseTeeEdit(txt);
      if (ed && until && !(ed.adds.length && !ed.drops.length)) ed = null;   // '님까지' 글은 시각이 적힌 추가만
      if (ed && until) ed.until = until;
      if (ed) {
        chgKw = false;   // 판독(글 해석)으로는 보내지 않는다 — 위 이유
        let took = false;
        try { took = (await noteTeeEdit(full, ed, txt)) === true; } catch (e) { console.error('[팀 추가 소식 오류]', e.message); }
        //  칸을 못 맞췄어도 '○○님까지'에 적힌 사람은 근무다(12/24 사용자).
        if (!took && until) { try { await noteUntilText(full, txt); } catch (e) { console.error('[님까지 글 오류]', e.message); } }
      } else {
        try { if (await noteUntilText(full, txt)) chgKw = false; } catch (e) { console.error('[님까지 글 오류]', e.message); }
      }
    }
    const boardTables = Array.isArray(out.rawVerdict?.boardTables) ? out.rawVerdict.boardTables : [];
    if (readParts) console.log(`·  [판독된 부] ${readParts.join('·')}부 — 판독기가 실제로 읽어낸 표`);
    // ★본배치표 = 그날의 정답(2026-08-25 사장님 기준). 리버힐이 카페에 올리는 공식 표이고,
    //  다음 날 모든 근무의 출발점이다. 카카오·티스캐너가 뭐라 하든 이게 기준이다.
    //  ★제목으로 판정하지 않는다 — 제목은 사람이 적어 틀린다. 실제로 부 표가 여럿 실렸는지로 본다.
    //   (8/25 사고: 세 부가 다 실린 본배치표인데 제목에 '전체'가 없어 수정본으로 접혔다.)
    const isFullBoard = /전체|전부/.test(full.subject || '')
      || boardTables.length >= 2 || (readParts || []).length >= 2 || !!_danbu;
    // ★이 배치표의 범위 — 아래 부별 판독·저장 전부가 이 값을 근거로 움직인다(추측 금지).
    const _scope = boardScope(full, out.rawVerdict, null, readParts);
    console.log(`·  [배치표 범위] ${_scope.parts.length ? _scope.parts.join('·') + '부' : '미상'} (근거: ${_scope.source}) — 범위 밖 부는 이 배치표로 절대 안 바꿈: ${full.subject}`);
    const crewDuty = out.rawVerdict?.crewDuty || null;   // 조배치표 근무표시 맵(3부 판독에서 수확) → 부별 알림 게이트 근거
    // (두 부 교차확인 crossPart는 위 회원 처리 앞에서 한 번 계산해 모든 부가 같이 쓴다 — 12/9)
    // 부별 텍스트 게이트: '{n}부' 명시(1부는 '조출' 포함) 또는 그 부 창 시각. (1부=5~9시, 2부=10~15시)
    //  3부 시각(16시~)은 어느 게이트에도 안 걸림 → 3부 당추 텍스트가 1·2부 판독을 유발하지 않음.
    const PARTS = [
      { part: '1', word: /1\s*부|조출/.test(txt), time: /\b0?[5-9]:[0-5]\d\b/.test(txt) || /\b0?[5-9][0-5]\d\b/.test(txt) || /[5-9]\s*시/.test(txt) },
      { part: '2', word: /2\s*부/.test(txt), time: /\b1[0-5]:[0-5]\d\b/.test(txt) || /\b1[0-5][0-5]\d\b/.test(txt) || /1[0-5]\s*시/.test(txt) },
    ];
    for (const cfg of PARTS) {
      const p = cfg.part;
      const hasTable = boardTables.some((t) => String(t?.part) === p) || (readParts || []).includes(p);
      const isText = !isBoardImg && chgKw && (cfg.word || cfg.time);
      // ★단부제 날엔 다른 부가 아예 없다 — '전체 배치표 안전망'으로 없는 부를 읽으면 폴백 판독기가 헛 명단을 지어낸다.
      const run = (isBoardImg && (hasTable || (isFullBoard && !_danbu))) || isText;
      if (!run) { if (isBoardImg) console.log(`·  [${p}부] 스킵 — 이 배치표엔 ${p}부 표 없음(크레딧 절약): ${full.subject}`); continue; }
      // ★수정배치표 잠금 — 판독(judge) 앞에서 막는다. 뒤에서 막으면 크레딧은 이미 쓴 뒤다.
      //  회원 처리(today1/today2)도 이 아래에 있으므로 함께 멈춘다 — 그게 관리자가 멈추라고 한 그 과정이다.
      // ★본배치표는 잠금을 지나지 않는다 — 이건 수정본이 아니라 그날의 새 기준이다.
      //  잠금은 원래 "2부 8팀 시간표입니다" 같은 부분 수정본이 본배치표를 덮는 걸 막으려던 것이지,
      //  본배치표 자체를 막으려던 게 아니다. 8/25에 그게 뒤집혀 1·2부가 하루치 낡은 채로 남았다.
      const _wouldFreeze = partFrozen(p, worklog.labelToISO(out.rawVerdict?.dateLabel || '') || '', opts);
      if (_wouldFreeze && isFullBoard) {
        console.log(`·  [${p}부] 본배치표 — 수정배치표 잠금을 지나갑니다(그날의 새 기준): ${String(full.subject || '').slice(0, 40)}`);
      }
      if (_wouldFreeze && !isFullBoard) {
        frozenLog(p, full.subject);
        // ★멈춰둔 자리를 카카오가 대신한다 — 사진을 다시 읽지 않고, 베이스 위에 예약 변동만 얹는다.
        await kakaoUpdatePart(p, worklog.labelToISO(out.rawVerdict?.dateLabel || '') || boardISO,
          { reason: `수정배치표 #${full.id}`, opts });
        continue;
      }
      if (!hasTable && isFullBoard) console.log(`·  [${p}부] 안전망 판독 — 전체 배치표라 boardTables와 무관하게 ${p}부 확인: ${full.subject}`);
      if (isText) console.log(`·  [${p}부] 텍스트 변동 감지 — 이미지 없이 글로 온 ${p}부 변동 판독: ${full.subject}`);
      // ★글로 온 1부 추가가 2부 선발을 부르면 → 2부에서 빼서 1부로 올리고, 두 부 회원 카드를 다시 계산한다(12/7).
      //  옮겼으면 이 부의 글 판독은 건너뛴다 — 저장된 판에서 이미 다시 계산했다.
      if (p === '1' && isText) {
        let mv = 0;
        try { mv = await textMoveUpToPart1(full, txt); } catch (e) { console.error('[1부 추가(글) 오류]', e.message); }
        if (mv) continue;
      }
      const win = partWindow(p);
      const mp = { name: primary.name, part: p, commuteMin: primary.commuteMin, teeMin: win.min, teeMax: win.max };
      const outP = await judge(full, loadToday(1, p), mp, { frame: frameOf(p) });   // 공유 부 판독(비싼 부분, board당 1회) · 틀=그 부 배치표 기록(12/8)
      outP.rawVerdict = { ...(outP.sharedVerdict || outP.rawVerdict || {}) };   // ★공용 판 — 1번 이름 기준 판단을 떼어낸 것(12/8)
      try { carryCorrection(outP.rawVerdict, full, p); } catch (e) { console.error(`[교정소급 ${p}부 오류]`, e.message); }   // ★모든 부 같은 보호(12/8)
      // ★board 레벨 부별 순번표 저장 — 모니터 판독검증·배치표 검수가 3부처럼 1·2부도 보고 고치게(재판독 0).
      const vp = outP.rawVerdict || {};
      // ★이 부의 근태 = 이 부 판독이 읽은 근태 + 3부 판독이 읽은 근태(12/9). 예전엔 3부 판독 것만 넣어
      //  3부 표가 없는 겨울 내내 1·2부 기록에 근태가 비었다(전원대조·카드 점검·근무표시 게이트가 근태 없이 돌았다).
      const crewDutyP = { ...(vp.crewDuty || {}), ...(crewDuty || {}) };
      if (!isFullBoard) fillPostDay(vp, full, p);   // ★날짜 없는 수정본 = 올린 날(11/26)
      let _fresh12 = null; try { _fresh12 = await claudeMonitorParts(full, ['1', '2']); } catch { /* 없으면 부 사이 이동 안 함 */ }
      // ★수정본이 명단을 반토막 내면 못 읽은 것(시간표만 있는 글) — 이 부는 예전 그대로 둔다(8/19 "2부 8팀 시간표" 사고).
      //  잠금이 이 가드를 대신하고 있었다 — 잠금을 풀었으니(11/26) 같은 보호를 여기에도 둔다.
      if (!isFullBoard && Array.isArray(vp.part3Roster) && vp.part3Roster.length) {
        try {
          const prev = (loadBoardPartsStore()?.parts || {})[String(p)] || null;
          const prevN = (prev?.roster || []).filter((x) => String(x || '').trim()).length;
          const nISO = worklog.labelToISO(vp.dateLabel || out.rawVerdict?.dateLabel || '') || '';
          if (prev && prevN >= 5 && String(prev._targetISO || '') === nISO && vp.part3Roster.length < prevN * 0.6) {
            console.warn(`⚠️ [${p}부 수정배치표] 명단 ${prevN}명 → ${vp.part3Roster.length}명은 줄어든 게 아니라 못 읽은 것 — 이 부는 예전 그대로 둡니다`);
            raiseBoardIssue({ kind: 'roster_shrink', part: Number(p), was: prevN, now: vp.part3Roster.length, articleId: String(full.id || ''),
              note: `${p}부 수정배치표 명단이 ${prevN}명에서 ${vp.part3Roster.length}명으로 줄어 보여 반영하지 않았어요 — 대조판에서 확인해주세요.` });
            continue;
          }
        } catch (e) { console.error('[수정배치표 명단 보호 검사 오류]', e.message); }
      }
      // ★여기는 본배치표(그 근무일 첫 판독)다 — 카카오를 얹지 않는다.
      //  순번·가용/비가용 인원은 사진에만 있다. 베이스는 사진이 만들고, 그 뒤 변동만 카카오가 맡는다.
      const editDay = worklog.labelToISO(vp.dateLabel || out.rawVerdict?.dateLabel || '') || '';
      keepCarryOn(vp, full, p, editDay);
      if (!applyRelAdds(editDay, p, vp, full, _fresh12, opts)) {
        if (primaryRet) primaryRet.editHeld = true;
        continue;
      }
      noteUntilOnBoard(vp, full, p, editDay);
      if (Array.isArray(vp.part3Roster) && vp.part3Roster.length) {
        try {
          const savedPart = setBoardPart(full.id, { at: Date.now(), dateLabel: vp.dateLabel || out.rawVerdict?.dateLabel || '',
            subject: full.subject || '', image: (full.images && full.images[0]) || '', url: full.url || '',
            scope: _scope.parts, scopeSource: _scope.source }, full, p, {
            roster: vp.part3Roster.slice(),
            teeGrid: Array.isArray(vp.teeGrid) ? vp.teeGrid : [],
            teeTimes: Array.isArray(vp.teeTimes) ? vp.teeTimes : [],   // ★칸 전체 티오프 시각(검수 드롭다운용)
            teamCount: Number(vp.teamCount) || 0,
            internTees: Array.isArray(vp.internTees) ? vp.internTees : [],
            internCount: Number(vp.internCount) || 0,
            cutoffPosition: Number(vp.cutoffPosition) || null,
            cutoffName: vp.cutoffName || '',
            crewDuty: crewDutyP,
            rosterReliable: !!vp.rosterReliable,
            uncertain: vp._uncertain || '',
            ...(vp._adminCorrected ? { _adminCorrected: vp._adminCorrected } : {}),   // ★교정 표식 유지(다음 글 소급용)
            ...(vp._gridFlaw ? { _gridFlaw: vp._gridFlaw } : {}),   // ★티오프표 자가검산 경고 — 3부처럼 검수 화면에(12/8)
          });
          retireRelAdds(editDay, p, full, opts, vp, savedPart);
        } catch (e) { console.error('[board-parts 저장 오류]', e.message); continue; }
        // ★단부제 날 그 부 판을 저장했으면, 같은 날 다른 부로 잘못 든 판·카드를 걷는다 — 모든 배치표가 지나는 자리(12/22:
        //  짧은 글+사진(#31096)은 위 '배치표 글' 판정을 안 지나가 거기 둔 정리가 안 돌았다).
        try {
          const _iso3 = worklog.labelToISO(vp.dateLabel || out.rawVerdict?.dateLabel || '');
          if (_iso3 && danbuPartOn(_iso3) === String(p)) dropWrongPartOfArticle(full, _iso3, String(p));
          if (_iso3) checkCarryHeld(full, _iso3, String(p), (loadBoardPartsStore()?.parts || {})[String(p)]?.roster || []);
        } catch (e) { console.error('[단부제 잘못 든 부 정리 오류]', e.message); }
      }
      // ★member 1도 다른 회원과 '동일하게' 그 부 명단 기반으로 재해석 — 전체 배치표의 3부 섹션 본인을
      //  1·2부로 오검출하는 것을 차단(그 부 명단에 없으면 순번 없음 = 무관). (opts.boardISO=이번 배치표 날짜)
      // ★회원 전원(1번 포함) 같은 절차·같은 줄에서(12/8).
      const _ms = activeMembers();
      if (!_ms.some((m) => m.id === 1)) _ms.unshift({ id: 1, board_name: primary.name, commute_min: primary.commuteMin });
      const cardV = untilVerdict(outP.rawVerdict, editDay, p);   // ★'○○님까지'를 얹은 판(12/24)
      for (const m of _ms) {
        if (isBoardImg && _nameHold?.hold?.has(`${m.id}|${p}`)) { console.log(`·  [이름 확인] ${m.board_name} ${p}부 카드 보류 — 본 판독과 이름 확인이 다름`); continue; }
        try {
          const memberP = { name: m.board_name, part: p, home: String(m.part || '3'), commuteMin: Number(m.commute_min), teeMin: win.min, teeMax: win.max };
          const moutP = interpretForMember(full, cardV, memberP, loadToday(m.id, p), { readerRan: outP.readerRan !== false });
          await processMemberRound(m.id, memberP, moutP, full, { ...opts, crewDuty: crewDutyP, crossPart });
        } catch (e) { console.error(`[회원 ${m.id} ${p}부 처리 오류]`, e.message); }
      }
      reconcileCrossPartConsistency(vp.dateLabel || out.rawVerdict?.dateLabel || '');   // ★대바 점유자의 다른 부 스페어 잔재 정리(전 부 store 기준)
      await applyDutyList(full, worklog.labelToISO(vp.dateLabel || out.rawVerdict?.dateLabel || '') || '');   // ★당번·벌당 배정 반영(그 배치표 날짜에 · 판독 실패면 기존 유지)
    }
  } catch (e) { console.error('[1·2부 감지 오류]', e.message); }

  // ★단부제 — 순번에 없는 사람은 '배치 휴무'(사용자 12/13). 본인이 쓴 휴무(근태칸)가 아니라 팀이 적어 밀린 것이라
  //  댓글 대바로 자리를 받을 수 있다 — 그래서 표식(_boardOff)을 따로 달고, 나중에 순번에 들어오면 이 카드를 걷는다.
  if (_danbu && _isBoardImg) { try { await applyDanbuBoardOff(full, _danbu, opts); } catch (e) { console.error('[단부제 배치 휴무 오류]', e.message); } }
  // ★2부제 날도 줄 밖 빈 칸 = 배치 휴무(12/22 사용자). 1·2부 판이 다 들어온 본배치표에서만 돈다.
  if (!_danbu && _isBoardImg) { try { await applyTwoPartBoardOff(full, opts); } catch (e) { console.error('[2부제 배치 휴무 오류]', e.message); } }

  // ★내일 예고 통합 발송 — 본배치표 최초면 판독된 전 회원에게 각자 1건(위에서 개별 알림은 억제됨).
  // ★본배치표를 다 반영한 뒤, 그 순간의 '유령 칸'을 적어둔다.
  //  카카오는 찼다는데 본배치표엔 팀이 없는 칸 = 예약이 아니라 취소·노쇼다(사장님 기준 2026-08-25).
  //  이후 보조는 이 칸들을 절대 더하지 않는다 — 없는 팀 하나가 그 아래 순번을 전부 밀어버린다.
  if (_mainBoardWins && boardISO) {
    try {
      const keys = [];
      for (const t of out.rawVerdict?.teeGrid || []) if (t?.time) keys.push(`${t.time}|${String(t.course || '').toUpperCase()}`);
      const st = loadBoardPartsStore();
      for (const pp of ['1', '2']) {
        const d = st?.parts?.[pp];
        if (!d || String(d._targetISO || '') !== boardISO) continue;
        for (const t of d.teeGrid || []) if (t?.time) keys.push(`${t.time}|${String(t.course || '').toUpperCase()}`);
      }
      markBoardNoshow(boardISO.replace(/-/g, ''), keys);
    } catch (e) { console.error('[취소·노쇼 기록 오류]', e.message); }
  }
  if (opts.previewMode) { try { await sendDailyPreview(boardISO, full, opts); } catch (e) { console.error('[내일 예고 오류]', e.message); } }

  // ★배치표 한 판이 끝나면 업적을 본다 — 어제 마친 근무가 여기서 반영된다.
  //  판독 중에 끼어들지 않게 맨 끝에서 한 번만(전 회원 한 바퀴는 파일 몇 개 읽는 정도).
  // ★전원 대조 — 고치지 않고 잰다. 이 숫자가 있어야 다음에 무엇을 고쳤을 때 효과를 알 수 있다.
  try { await runRollCall(full, boardISO || ''); } catch (e) { console.error('[전원대조] 오류:', e.message); }
  try { await runMemberAudit(`글 #${full.id}`); } catch (e) { console.error('[전원 카드 대조] 오류:', e.message); }
  try { await sweepTrophies(); } catch (e) { console.error('[업적] 배치표 후 판정 오류:', e.message); }

  return primaryRet; // 호출부 호환(1번 회원 결과 반환)
}



// ── 내일 예고(통합) — 본배치표 최초 판독 시 '판독된 전 회원'에게 각자 1건씩 그날 배정 결과를 알린다. ──
//  두 탕(1·3 등)은 한 건으로 통합. 스페어는 먼 순번도 포함(형식적 확인). 날짜별 dedup(재판독 재발송 방지).
function previewDayWord(dayISO) {
  const off = Math.round((Date.parse(dayISO) - Date.parse(todayISOKST())) / 86400000);
  return off <= 0 ? '오늘' : off === 1 ? '내일' : off === 2 ? '모레'
    : `${Number(dayISO.slice(5, 7))}월 ${Number(dayISO.slice(8, 10))}일`;
}
// 그날 이 회원의 부별 슬롯(같은 날짜만) 모음.
function daySlotsForMember(userId, dayISO) {
  const slots = {};
  for (const p of ['1', '2', '3']) {
    const tp = loadToday(userId, p);
    if (!tp) continue;
    const iso = worklog.labelToISO(tp.date);
    if (iso && dayISO && iso !== dayISO) continue;
    slots[p] = tp;
  }
  return slots;
}
// 회원 1명의 예고 메시지 구성 → {title, body} 또는 null(그날 상태 파악 안 됨 = 예고 스킵).
function composePreview(userId, dayISO, dayW) {
  // ★단부제 날이면 예고의 '2부'도 '단부제'(12/14 사용자 지시)
  const msg = composePreview0(userId, dayISO, dayW);
  const dp = danbuPartOn(dayISO);
  return dp ? danbuMsg(msg, dp, dayISO) : msg;
}
function composePreview0(userId, dayISO, dayW) {
  const prof = getProfile(userId) || {};
  const name = prof.board_name || '';
  const slots = daySlotsForMember(userId, dayISO);
  const workParts = ['1', '2', '3'].filter((p) => slots[p] && ['assigned', 'work', 'your_turn'].includes(slots[p].status));
  const partLabel = (p) => (p === '1' ? '1부(조출)' : `${p}부`);
  if (workParts.length >= 2) {                                   // 두 탕(1·3 등) — 통합 1건
    const combo = workParts.map((p) => `${p}부`).join('·');
    const detail = workParts.map((p) => { const s = slots[p]; return `${p}부 ${s.teeTime || '티오프 미정'}${s.course ? `(${s.course})` : ''}`; }).join(' / ');
    return { title: `${dayW} ${combo} 근무 배정`, body: `${name}님, ${dayW} ${combo} 근무입니다.\n${detail}` };
  }
  if (workParts.length === 1) {
    const p = workParts[0], s = slots[p], pl = partLabel(p);
    // ★회원이 설정에서 고른 '근무 배정' 문구 — 첫 줄만 바꾸고 그 밑에 티오프·백대기·도착·출발 줄을 늘 붙인다(12/17).
    const lead = s.teeTime ? customLead(userId, 'work', { '이름': name, '날짜': dayW, '부': pl, '티오프 시각': s.teeTime, '코스': s.course ? String(s.course).toUpperCase() : '' }) : null;
    if (lead) {
      const c = planCommute(dayPlanFor(dayISO,p),prof.commute_min) || commuteInfo(s.teeTime, prof.commute_min,dayISO);
      const line = c ? `\n티오프 ${c.tee}${s.course ? ` (${String(s.course).toUpperCase()}코스)` : ''} · ${timeNote(c)} · 도착 ${c.arrive} · 집에서 ${c.leave} 출발` : '';
      return { title: `${dayW} ${pl} 근무 배정`, body: lead + line };
    }
    return { title: `${dayW} ${pl} 근무 배정`, body: `${name}님, ${dayW} ${pl} 근무입니다. 티오프 ${s.teeTime || '미정'}${s.course ? `(${s.course})` : ''}${s.myPosition ? ` · 순번 ${s.myPosition}번` : ''}.` };
  }
  // ★휴무는 사람 단위 — 어느 부 카드에 적혔든 본다(12/9). 예전엔 3부 카드만 봐서 소속 1부 회원 휴무는 예고가 없었다.
  //  보는 순서는 소속 부 먼저(3부반이면 예전과 같은 3→1→2).
  const home = String(prof.part || '3');
  const order = [home, ...['1', '2', '3'].filter((p) => p !== home)];
  const offP = order.find((p) => slots[p] && slots[p].status === 'off');
  if (offP) {                                                    // 휴무/휴가/병가/순번 제외
    const t0 = slots[offP];
    const kind = t0.offType === 'sick' ? '병가' : t0.offType === 'vacation' ? '휴가' : (t0.offReason === 'removed' ? '순번 제외' : t0.offReason === 'closed' ? `${offP}부 휴장` : '휴무');
    return { off: true, title: `${dayW} ${kind}`, body: `${name}님, ${dayW}은 ${kind}로 확인됐습니다.` };
  }
  for (const p of order) {                                       // 스페어(먼 순번 포함)
    const s = slots[p];
    if (s && ['spare', 'waiting', 'near'].includes(s.status) && Number(s.myPosition) > 0) {
      const pos = Number(s.myPosition) || 0, cut = Number(s.cutLine) || 0;
      const ahead = (cut && pos > cut) ? Math.max(0, pos - cut - 1) : Math.max(0, pos - 1);
      return { title: `${dayW} ${p}부 스페어`, body: `${name}님, ${dayW} ${p}부 스페어 ${ahead + 1}번이에요.${ahead ? ` 앞에 ${ahead}명 있어요.` : ''}` };
    }
  }
  return null;
}
function isPreviewSent(dayISO) {
  if (!dayISO) return true;                                      // 날짜 불명 → 예고 안 함(개별 알림 유지)
  const store = loadJSON('preview-sent.json', {});
  return Array.isArray(store[dayISO]) && store[dayISO].length > 0;
}

// 본배치표 최초 판독 시 호출 — 판독된 전 회원에게 통합 예고 1건씩(이미 받은 회원·날짜는 건너뜀).
async function sendDailyPreview(dayISO, full, opts = {}) {
  if (!dayISO) return;
  if (opts.noPush) { console.log('·  [noPush] 통합 예고 발송 억제(관리자 재판독)'); return; }
  const store = loadJSON('preview-sent.json', {});
  const today = todayISOKST();
  for (const d of Object.keys(store)) if (d < today) delete store[d];   // 지난 날짜 정리
  const sent = new Set(store[dayISO] || []);
  const dayW = previewDayWord(dayISO);
  let count = 0;
  for (const m of activeMembers()) {
    if (sent.has(m.id)) continue;
    let msg = null;
    try { msg = composePreview(m.id, dayISO, dayW); } catch (e) { console.error(`[예고 구성 오류 회원${m.id}]`, e.message); }
    // ★새 전체 배치표는 담백하게 '새로운 배치표가 올라왔어요!' 한 마디로 알린다(12/11 사용자).
    //  본문은 내 자리 한 줄(알면) — 그날 내 자리를 못 찾은 회원에게도 같은 소식이 간다(날짜만).
    if (!msg) msg = { body: `${dayW === '오늘' || dayW === '내일' || dayW === '모레' ? `${dayW}(${Number(dayISO.slice(5, 7))}월 ${Number(dayISO.slice(8, 10))}일)` : dayW} 배치표예요. 앱에서 확인해보세요.` };
    else if (msg.off && offNotified(m.id, dayISO)) { sent.add(m.id); continue; } // 이미 그날 off 알림 나감 → 재발송 안 함
    msg.title = '새로운 배치표가 올라왔어요!';
    try { await broadcast({ title: msg.title, body: msg.body, url: full.url, level: 'high' }, m.id); }
    catch (e) { console.error(`[예고 발송 오류 회원${m.id}]`, e.message); continue; }
    if (msg.off) markOffNotified(m.id, dayISO);                  // 그날 off 알림 발송 표식 → 이후 재발송 잠금
    sent.add(m.id); count++;
    console.log(`📢 [내일예고·회원${m.id}] ${msg.title} | ${msg.body.replace(/\n/g, ' ')}`);
  }
  store[dayISO] = [...sent];
  saveJSON('preview-sent.json', store);
  if (count) console.log(`📢 내일 예고 통합 발송: ${count}명 (${dayISO})`);
}


// ── 없앤 알림 두 가지(2026-08-20) ──
//  · '근무 기록 잊지 마세요'(저녁 차량기록 독촉) · '카트 정리 점검하세요'(라운드 종료 점검 독촉)
//  왜: 7일 실측에서 회원 한 사람이 하루 8건씩 받고 있었다. 알림이 흔해지면 정작 놓치면 안 되는
//   출발·티오프 알림까지 같이 안 읽힌다. 이 둘은 캐디가 이미 하는 일을 옆에서 되뇌는 알림이라
//   흔해지는 값을 치를 만하지 않다고 판단(사용자 결정).
//  데이터는 그대로다 — worklog·cartcheck 기록·화면·API는 전부 살아 있다. '재촉'만 뺐다.

// ── 라운드 점검(카트·클럽) 사진 자동 정리 — 블랙박스식 롤링 삭제 ──────────
//  기본 45일 보관 후 그 이전 날의 사진+기록을 통째 삭제(용량·프라이버시·분쟁 대비창). ★근무기록(세무)은 별개라 영향 없음.
const ROUNDCHECK_RETAIN_DAYS = Number(process.env.ROUNDCHECK_RETAIN_DAYS ?? 45);
function isoDaysAgo(n) {
  const [y, m, d] = todayISOKST().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d)); dt.setUTCDate(dt.getUTCDate() - n);
  return dt.toISOString().slice(0, 10);
}
function pruneRoundChecks() {
  try {
    const cutoff = isoDaysAgo(ROUNDCHECK_RETAIN_DAYS);
    let days = 0, files = 0;
    for (const id of allUserIds()) { const r = cartcheck.pruneOld(id, cutoff); days += r.days; files += r.files; }
    if (days || files) console.log(`🧹 라운드 점검 정리: ${cutoff} 이전 ${days}일·사진 ${files}장 삭제(보관 ${ROUNDCHECK_RETAIN_DAYS}일)`);
  } catch (e) { console.error('라운드 점검 정리 오류:', e.message); }
}
pruneRoundChecks();                                   // 부팅 시 1회
setInterval(pruneRoundChecks, 24 * 3600 * 1000);      // 이후 하루 1회

// ── 출근 타임라인 리마인더 (회원별) ─────────────────────────────
//  근무 확정(오늘·티오프 있음)인 회원에게 각자의 출발/도착/티오프 시각에 맞춰 푸시.
//  1분 간격 체크 · 회원별 중복방지 · 서버 다운 후 늦게 뜬 임계값은 스테일(GRACE 초과)로 미발송.
const TEE_REMIND_BEFORE = Number(process.env.TEE_REMIND_BEFORE_MIN ?? 15);
const LEAVE_REMIND_BEFORE = Number(process.env.LEAVE_REMIND_BEFORE_MIN ?? 10);
const REMIND_GRACE = Number(process.env.REMIND_GRACE_MIN ?? 12);
const toMinOfDay = (hhmm) => { const m = String(hhmm || '').match(/(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

import {timeNote,rulesFor} from './rules2027.mjs';
function timelineReminders(c, name, prefs) {
  const L = toMinOfDay(c.leave), A = toMinOfDay(c.arrive), T = toMinOfDay(c.tee);
  if (L == null || A == null || T == null) return [];
  // ★회원이 앱 설정에서 고른 값 — 미리 알림 분(0이면 그 알림은 안 보낸다)과 내 문구.
  const p = prefs || {};
  const lb = Number.isFinite(Number(p.leaveBefore)) ? Number(p.leaveBefore) : LEAVE_REMIND_BEFORE;
  const tb = Number.isFinite(Number(p.teeBefore)) ? Number(p.teeBefore) : TEE_REMIND_BEFORE;
  const tx = p.texts || {};
  // 고정 시간표(샷건)인 날의 가운데 지점은 '백대기'가 아니라 '출석 확인'이다 — 늦으면 벌당이라 말이 정확해야 한다.
  const midKo = c.fixed ? '출석 확인' : '백대기';
  const v = { '이름': name, '출발 시각': c.leave, '도착 시각': c.arrive, '백대기 시각': c.standby, '티오프 시각': c.tee };
  const say = (k, min, def) => (tx[k] ? fillText(tx[k], { ...v, '몇 분': min }) : def);
  const out = [
    // ★이 넷은 '행동을 요구하는' 알림이라 청유형을 남긴다(상태 알림의 서술형 규칙과 다른 이유).
    //  다만 느낌표는 뺀다 — 알림은 그 자체로 이미 다급하다. 제목의 부는 부르는 쪽이 붙인다.
    lb > 0 && { key: 'leave10', at: L - lb, level: 'check', title: '곧 출발', body: say('leave10', lb, `${name}님, ${lb}분 뒤 ${c.leave} 출발입니다. 준비해주세요.`) },
    { key: 'leave',   at: L,                       level: 'high',  title: '출발 시간', body: say('leave', '', `${name}님, 지금 출발하세요. 도착 ${c.arrive} · 티오프 ${c.tee}.`) },
    c.report ? {key:'arrive',at:A,level:'check',title:'도착·출근 보고',body:(tx.arrive?say('arrive','','')+'\n':'')+timeNote(c)} :
    { key: 'arrive',  at: A,                       level: 'check', title: `도착·${midKo}`, body: say('arrive', '', `${name}님, 골프장 도착 시간입니다. ${midKo} ${c.standby}까지 준비해주세요.`) },
    c.report && {key:'report',at:toMinOfDay(c.report),level:'check',title:'출근 보고',body:'경기팀에 출근을 보고해 주세요. 백대기 '+c.standby+'~'+c.bagEnd,grace:2},
    c.report && {key:'bag',at:toMinOfDay(c.standby),level:'check',title:'백대기 시작',body:c.bagEnd+'까지 백대기장에 있어 주세요.',grace:3},
    tb > 0 && { key: 'tee', at: T - tb, level: 'high', title: '곧 티오프', body: say('tee', tb, `${name}님, ${tb}분 뒤 ${c.tee} 티오프입니다. 코스로 이동해주세요.`) },
  ];
  return out.filter(Boolean);
}


// 한 라운드(3부=today.json 또는 2부=today2.json)의 출발/도착/티오프 리마인더 발송.
//  prefix='' 는 3부(기존 키 그대로, 동작 무변화). prefix='p2-' + roundLabel='2부' 는 2부 라운드(두 탕).
async function fireRoundReminders(mem, name, t, prefix, roundLabel, store, nowMin, todayISO) {
  if (!t || !t.teeTime) return false;
  if (!['assigned', 'work', 'your_turn'].includes(t.status)) return false;
  const tISO = worklog.labelToISO(t.date);
  if (tISO && tISO !== todayISO) return false;           // 오늘 근무만(내일 배치표는 제외)
  // ★히어로가 보는 시간표와 푸시가 보는 시간표가 다르면, 화면은 맞는데 폰만 틀리게 울린다.
  const plan = dayPlanFor(tISO || todayISO, prefix ? prefix.replace(/\D/g, '') : '3');
  const c = plan ? planCommute(plan, mem.commute_min) : commuteInfo(t.teeTime, mem.commute_min,tISO || todayISO);
  if (!c) return false;
  // ★조출(1부) 근무 알림만 조용시간(22~07시) 예외로 통과 — 새벽 출발이라 안 울리면 지각 위험.
  const bypassQuiet = prefix === 'p1-';
  let rems = timelineReminders(c, name, getPrefs(mem.id));
  // ★부는 항상 제목 맨 앞에 붙인다 — 두 탕인 날 '출발 시간'만 두 번 뜨면 어느 라운드인지 알 수 없다.
  //  키(prefix)는 그대로 둔다: 저장된 발송 기록의 키라, 바꾸면 오늘 것이 다시 울린다.
  rems = rems.map((r) => ({ ...r, key: prefix + r.key, title: `${roundLabel} ${r.title}` }));
  let changed = false;
  for (const r of rems) {
    if (r.at == null || store.sent[r.key]) continue;
    if (c.report && r.key===prefix+'arrive' && nowMin>=toMinOfDay(c.report)) continue;
    if (nowMin >= r.at) {
      if (nowMin - r.at <= (r.grace ?? REMIND_GRACE)) {               // 임계값 직후에만 발송(늦으면 조용히 통과)
        await broadcast({ title: r.title, body: r.body, url: '/', level: r.level, bypassQuiet }, mem.id);
        console.log(`[타임라인${roundLabel ? '/' + roundLabel : ''}] 회원${mem.id} ${r.key} 발송 (예정 ${r.at}분, 현재 ${nowMin}분)`);
      }
      store.sent[r.key] = Date.now();
      changed = true;
    }
  }
  return changed;
}

async function checkTimelineReminders() {
  try {
    const todayISO = todayISOKST();
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    for (const mem of activeMembers()) {
      const store = loadUserJSON(mem.id, 'timeline-remind.json', {});
      if (store.date !== todayISO) { store.date = todayISO; store.sent = {}; }
      store.sent = store.sent || {};
      const name = mem.board_name || '회원';
      // 3부(기본, 기존 키) + 1·2부(다중 라운드, p1-/p2- 키) — 각 라운드 독립적으로 출발/도착/티오프 알람.
      let changed = await fireRoundReminders(mem, name, loadToday(mem.id), '', notifyPartLabel('3'), store, nowMin, todayISO);
      changed = (await fireRoundReminders(mem, name, loadToday(mem.id, '1'), 'p1-', notifyPartLabel('1'), store, nowMin, todayISO)) || changed;
      changed = (await fireRoundReminders(mem, name, loadToday(mem.id, '2'), 'p2-', notifyPartLabel('2'), store, nowMin, todayISO)) || changed;
      if (changed) saveUserJSON(mem.id, 'timeline-remind.json', store);
    }
  } catch (e) { console.error('타임라인 리마인더 오류:', e.message); }
}
setInterval(checkTimelineReminders, 60 * 1000); // 1분마다 체크
console.log(`⏰ 출근 타임라인 리마인더: 출발 ${LEAVE_REMIND_BEFORE}분전·출발정각·도착·티오프 ${TEE_REMIND_BEFORE}분전 (1분 체크)`);

// ── 근무 마침 알림 ── 그날 수익이 정산에 잡히는 바로 그 순간, 회원에게 한 번 알린다.
//  ★수익은 따로 '기록되는' 순간이 없다. isWorkDone(티오프 + 4시간, 또는 완료 도장)이 참이 되면 그날이
//   정산의 '예정'에서 '근무 확정'으로 넘어가고, 그 순간부터 금액이 합계에 들어간다.
//   걸 이벤트가 없으니 여기서 그 문턱을 넘는 순간을 지켜본다.
//  ★두 탕이면 마지막 라운드가 끝날 때 한 번만 — settleAtMin이 이미 '마지막 티오프' 기준이고,
//   보낸 기록도 날짜 하나로만 남긴다. 라운드마다 울리면 번거롭다(관리자 요청 2026-08-23).
//  ★판정과 알림이 같은 함수를 본다(workday.isWorkDone·settleAtMin). 여기서 따로 세면
//   "기록됐다"고 알렸는데 화면에는 아직 안 잡힌 날이 생긴다.
const SETTLE_NOTIFY_ON = !['0', 'false', 'no'].includes(String(process.env.SETTLE_NOTIFY ?? '').toLowerCase());
const SETTLE_GRACE_MIN = Number(process.env.SETTLE_GRACE_MIN ?? 180);   // 이보다 늦게 발견하면 조용히 넘긴다
const manwon = (n) => {
  const v = Math.round(Number(n) || 0);
  if (!v) return '0원';
  return v % 10000 === 0 ? `${v / 10000}만원` : `${v.toLocaleString('ko-KR')}원`;
};

async function checkSettleNotices() {
  if (!SETTLE_NOTIFY_ON) return;
  try {
    const todayISO = todayISOKST();
    const kst = new Date(Date.now() + 9 * 3600 * 1000);
    const nowMin = kst.getUTCHours() * 60 + kst.getUTCMinutes();
    for (const mem of activeMembers()) {
      try {
        const store = loadUserJSON(mem.id, 'settle-notify.json', {});
        if (store.date === todayISO && store.at) continue;              // 오늘 것은 이미 보냈다
        const day = journal.getDay(todayISO, mem.id);
        if (!day || !wd.isWorkDone(day)) continue;                      // 아직 안 마쳤거나 근무가 아닌 날
        // ★완료 도장을 찍었으면 시간을 기다리지 않는다 — 찍은 그때가 마친 때다(12/17 사용자).
        const stampedNow = wd.isStamped(day) && !wd.isSettled(day.date, wd.teesOf(day));
        const at = stampedNow ? nowMin : wd.settleAtMin(day);
        if (at == null) continue;                                       // 티오프를 모르면 마쳤다고 보지 않는다
        // ★근무 라운드 중 티오프를 모르는 게 하나라도 있으면 그 하루가 언제 끝나는지 알 수 없다.
        //  기다린다 — 티오프가 채워지면 그때 제대로 알린다. 하루가 넘어가면 그냥 안 간다.
        if (!stampedNow && !wd.allWorkTeesKnown(day)) {
          if (store.date !== todayISO || !store.waiting) {
            saveUserJSON(mem.id, 'settle-notify.json', { date: todayISO, waiting: true });
            const miss = Object.entries(day.rounds || {})
              .filter(([, r]) => r && r.kind === 'work' && !r.teeTime).map(([p]) => `${p}부`).join('·');
            console.log(`·  [근무마침] 회원${mem.id} 대기 — ${miss || '대표'} 티오프를 몰라 아직 알리지 않는다`);
          }
          continue;
        }
        const late = nowMin - at;
        const mark = { date: todayISO, at: Date.now(), settleMin: at };
        if (late > SETTLE_GRACE_MIN) {
          // 서버가 오래 멈췄다가 켜진 경우 — 한참 지난 일을 지금 알리면 그게 더 이상하다.
          //  수익은 어차피 잡혀 있다. 보낸 것으로 표시만 하고 넘어간다.
          saveUserJSON(mem.id, 'settle-notify.json', { ...mark, skipped: `${late}분 지남` });
          console.log(`·  [근무마침] 회원${mem.id} ${todayISO} — ${late}분 지나 알림 생략(수익은 이미 반영됨)`);
          continue;
        }
        const info = ledger.daySettle(todayISO, mem.id);
        const _pl = info?.parts || [];
        // ★단부제 날은 '2부'가 아니라 '단부제'(12/17 사용자)
        const parts = (_pl.length === 1 && danbuPartOn(todayISO)) ? '단부제' : _pl.map((p) => notifyPartLabel(p)).join('·');
        const money = manwon(info?.revenue || 0);
        const what = parts ? `${parts} ${money}` : money;
        // ★설정의 '수익 기록 알림' 문구를 고른 회원이면 본문을 그걸로(12/17 사용자). 제목은 그대로.
        const myBody = customLead(mem.id, 'settle', { '이름': mem.board_name || '', '부': parts, '금액': money });
        // ★조용시간(22시~)이라도 보낸다 — 3부 마지막 티오프면 마치는 시각이 23시가 된다.
        //  자는 사람을 깨우는 게 아니라 방금 일을 끝낸 사람에게 보내는 것이다.
        //  다만 새벽(07시 전)은 예외로 두지 않는다 — 그 시각에 마쳐지는 라운드는 없고,
        //  있다면 뭔가 잘못된 것이므로 아침 대기열로 미루는 편이 낫다.
        const h = kst.getUTCHours();
        await broadcast({
          title: '오늘 수익이 자동 기록되었습니다',
          body: myBody || `${what} — 정확하게 기재되었는지 확인하세요.`,
          url: '/#settle', level: 'normal', bypassQuiet: h >= 7,
        }, mem.id);
        saveUserJSON(mem.id, 'settle-notify.json', { ...mark, sent: what });
        console.log(`💰 [근무마침] 회원${mem.id} ${todayISO} ${what} — 알림 발송(마침 ${Math.floor(at / 60)}:${String(at % 60).padStart(2, '0')})`);
      } catch (e) { console.error(`[근무마침] 회원${mem.id} 오류:`, e.message); }
    }
  } catch (e) { console.error('근무 마침 알림 오류:', e.message); }
}
setInterval(checkSettleNotices, 5 * 60 * 1000);         // 5분마다 — 분 단위 정확도는 필요 없다
setTimeout(checkSettleNotices, 70 * 1000);              // 기동 직후 한 번(재시작 중에 넘어간 건 없나)
console.log(SETTLE_NOTIFY_ON
  ? `💰 근무 마침 알림: 마지막 티오프 + ${wd.ROUND_MIN}분에 회원당 하루 1회 (${SETTLE_GRACE_MIN}분 지나면 생략)`
  : '💰 근무 마침 알림: 꺼짐(SETTLE_NOTIFY=0)');

// ── 브리핑 알림 네 판(12/21 사용자) ── 누르면 앱이 홈보다 먼저 브리핑을 띄운다(/?brief=1). 화면(fc.js briefEd)과 같은 판 가르기.
//  ① 아침 6:30(BRIEF_DAWN) '오늘 브리핑' — 오늘 일정 구조. 09시 넘어 발견하면 그날은 건너뛴다.
//     1부 근무로 내 백대기가 6:30과 30분 안이면 아침·백대기를 한 장으로 합쳐 한 번만(12/21 사용자 — 겹치는 시간대 보고 뒤 결정).
//  ② 내 백대기 시각(티오프-50분) '내일 브리핑' — 내일 예상 근무 환경. 오늘 근무가 없거나 스페어면 정오 정각.
//  ③ 내일 가배치가 들어오면(판독이 부마다 끝나도록 10분 뒤) '가배치 브리핑' — 내일 근무 환경 중심.
//  ④ 내일 본배치가 들어오면(15분 뒤) '본배치 브리핑' — 번호·티오프·출발 시각까지.
//  ⑤ 오늘 스페어에서 근무로 올라가면 바로 '근무로 올라갔어요'(화면은 오늘 근무로 바뀐다).
//  뒤 판이 이미 나왔으면 앞 판은 건너뛴다(가배치가 백대기보다 먼저 왔으면 가배치 브리핑만). 회원마다 판마다 한 번.
//  ★참고용 어림 — 근무 기록·수입·배치표에 안 들어간다. 회원 알림 '관리자만 받기'면 그 명단만 받는다(pushReachable).
const BRIEF_NOTIFY_ON = !['0', 'false', 'no'].includes(String(process.env.BRIEF_NOTIFY ?? '').toLowerCase());
const hhmm = (s, d) => { const m = String(s || d).match(/^(\d{1,2}):?(\d{2})$/) || String(d).match(/^(\d{1,2}):?(\d{2})$/); return +m[1] * 60 + +m[2]; };
const BRIEF_DAWN_MIN = hhmm(process.env.BRIEF_DAWN, '06:30');
const BRIEF_NOON_MIN = 12 * 60, BRIEF_MERGE_MIN = 30, BRIEF_LAST_MIN = 22 * 60 + 30;
const BRIEF_WX = { sun: '맑음', part: '구름 조금', cloud: '흐림', fog: '안개', rain: '비', snow: '눈', storm: '뇌우' };
const briefWxKind = (c) => c <= 1 ? 'sun' : c === 2 ? 'part' : c === 3 ? 'cloud' : c === 45 || c === 48 ? 'fog' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : c >= 95 ? 'storm' : (c >= 51 && c <= 67) || (c >= 80 && c <= 82) ? 'rain' : 'cloud';
const bMin = (t) => { const m = String(t || '').match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
const bHM = (n) => { n = ((n % 1440) + 1440) % 1440; return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; };
let _briefSeen = { board: { iso: '', at: 0 } };
function briefKind(d) {
  if (!d) return '';
  if (d.danbu) return '단부제';
  const ks = Object.keys(d.teams || {}).filter((q) => q === '1' || q === '2');
  return ks.length === 2 ? '1·2부' : ks.length === 1 ? `${ks[0]}부만` : '';
}
// 줄 날(본배치 전) 내 자리 — 화면 myOf와 같은 셈
function briefMine(out, d) {
  if (!d || !d.line || !Array.isArray(d.line.rows)) return null;
  let n = 0, hit = null;
  for (const r of d.line.rows) { if (hit) break; if (r.name === out.me) hit = r; else if (!r.gaOff) n++; }
  if (!hit) return null;
  if (hit.gaOff) return { off: String(hit.gaOff) };
  return { pos: d.line.gaOrder && (hit.gaPos || (hit.gaAt && hit.gaAt[0] && hit.gaAt[0][1])) || n + 1, prob: hit.prob, ga: !!d.line.gaOrder };
}
function briefTimes(out, tee) {
  const t = bMin(tee); if (t == null) return null;
  const c = Number(out.commute) || 0;
  const trip=planCommute(dayPlanFor(out.boardISO,out.mine?.part),c)||commuteInfo(bHM(t),c,out.boardISO);
  return {tee:trip.tee, sb:trip.standby, note:timeNote(trip), lv:c>0?trip.leave:''};
}
function briefWx(out, iso) { const w = out.wx && out.wx[iso]; return w ? `${BRIEF_WX[briefWxKind(w.code)]}, 최저 ${w.lo}°` : ''; }
// 판 가르기 — 화면과 같은 순서(본배치 > 가배치 > 백대기 > 아침)
function briefPick(out, today, tomorrow, nowMin) {
  const day = (iso) => (out.days || []).find((x) => x.iso === iso) || null;
  const dT = day(today), dN = day(tomorrow);
  const sb = out.boardISO === today && out.mine && out.mine.work && bMin(out.mine.tee) != null ? bMin(briefTimes(out,out.mine.tee).sb) : null;
  if (out.boardISO === tomorrow && dN) return { ed: 'main', d: dN };
  if (dN && dN.line && dN.line.gaOrder) return { ed: 'ga', d: dN, at: dN.line.gaOrder.at };
  if (dN && !dN.closed && nowMin >= (sb != null ? sb : BRIEF_NOON_MIN)) return { ed: 'standby', d: dN };
  if (dT && !dT.closed && nowMin >= BRIEF_DAWN_MIN && nowMin < 9 * 60) return { ed: sb != null && sb - BRIEF_DAWN_MIN <= BRIEF_MERGE_MIN ? 'merge' : 'dawn', d: dT };
  return null;
}
function briefMsg(out, P) {
  const d = P.d, K = briefKind(d), bits = [];
  if (P.ed === 'main' || P.ed === 'dawn' || P.ed === 'merge') {
    const when = P.ed === 'main' ? '내일' : '오늘', m = out.mine;
    if (d.isBoard && m) {
      const T = m.work ? briefTimes(out, m.tee) : null, pl = K === '1·2부' && m.part ? `${m.part}부 ` : '';
      const gm = m.ga && m.ga.pos !== m.no ? `(가배치 ${m.ga.pos}번)` : '';   // 가배치 때 번호와 달라졌으면 같이
      bits.push(m.work ? `${when} ${K ? K + ' ' : ''}${pl}${m.no}번 근무${gm}${T ? `, ${T.tee} 티오프` : ''}` : `${when} 스페어 ${Math.max(1, m.no - m.cut)}번${gm}`);
      if (T && rulesFor(out.boardISO)) bits.push(T.note);
      if (T && T.lv) bits.push(`집에서 ${T.lv} 출발`);
    } else bits.push(`${when}${K ? ' ' + K + ' 날' : ''}`);
    const w = briefWx(out, d.iso); if (w) bits.push(w);
    const title = P.ed === 'main' ? '본배치 브리핑 도착' : '오늘 브리핑 도착';
    return { title, body: bits.join('. ') };
  }
  const m = briefMine(out, d);
  if (m && m.off) bits.push(`내일 가배치 근무표에 ${m.off}`);
  else if (m) bits.push(`내일${K ? ' ' + K : ''}, ${m.ga ? `가배치 ${m.pos}번, ` : ''}근무 가능성 ${m.prob}%`);
  else bits.push(`내일${K ? ' ' + K + ' 날' : ''}`);
  const w = briefWx(out, d.iso); if (w) bits.push(w);
  return { title: P.ed === 'ga' ? '가배치 브리핑 도착' : '내일 브리핑 도착', body: bits.join('. ') };
}
async function checkBriefNotices() {
  if (!BRIEF_NOTIFY_ON) return;
  try {
    const kst = new Date(Date.now() + 9 * 3600 * 1000);
    const nowMin = kst.getUTCHours() * 60 + kst.getUTCMinutes();
    if (nowMin >= BRIEF_LAST_MIN) return;
    const today = todayISOKST();
    const tomorrow = new Date(Date.parse(today + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
    // 내일 본배치가 들어온 걸 처음 본 때부터 15분(판독이 부마다 이어서 끝나도록)
    const probe = forecastFor('', { labelToISO: worklog.labelToISO });
    if (probe && probe.boardISO === tomorrow && _briefSeen.board.iso !== tomorrow) _briefSeen.board = { iso: tomorrow, at: Date.now() };
    const boardReady = _briefSeen.board.iso === tomorrow && Date.now() - _briefSeen.board.at >= 15 * 60 * 1000;
    const wx = await weather.getDaily().catch(() => null);
    let sent = 0;
    for (const mem of activeMembers()) {
      try {
        if (!mem.board_name || !pushReachable(mem.id)) continue;
        const prof = getProfile(mem.id) || {};
        const out = forecastFor(String(mem.board_name), { labelToISO: worklog.labelToISO, wx });
        if (!out) continue;
        out.wx = wx; out.commute = Number(prof.commute_min) || 0;
        const store = loadUserJSON(mem.id, 'brief-notify.json', {});
        const keys = Array.isArray(store.keys) ? store.keys : [];
        const push = async (key, msg) => {
          await broadcast({ title: msg.title, body: `${msg.body}. 눌러서 자세히 보기`, url: '/?brief=1', level: 'normal', bypassQuiet: true }, mem.id);
          keys.push(key); sent++;
        };
        // ⑤ 스페어 → 근무(오늘 본배치일 때만 셀 수 있다)
        const nowWork = out.boardISO === today && out.mine ? (out.mine.work ? 'w' : 's') : '';
        if (nowWork === 'w' && store.today && store.today.iso === today && store.today.st === 's' && !keys.includes(`up:${today}`)) {
          const m = out.mine, T = briefTimes(out, m.tee);
          await push(`up:${today}`, { title: '근무로 올라갔어요', body: `오늘 스페어에서 ${m.no}번 근무로 올라갔어요${T ? `. ${T.tee} 티오프, ${T.note}` : ''}` });
        }
        const P = briefPick(out, today, tomorrow, nowMin);
        if (P) {
          const key = P.ed === 'ga' ? `ga:${P.d.iso}:${P.at}` : `${P.ed === 'merge' ? 'dawn' : P.ed}:${P.d.iso}`;
          const due = P.ed === 'main' ? boardReady : P.ed === 'ga' ? Date.now() - Number(P.at || 0) >= 10 * 60 * 1000 : true;
          // 뒤 판을 이미 받았으면 앞 판은 안 보낸다(가배치 받은 뒤 '내일 브리핑' 따위)
          const later = (k) => keys.some((x) => x.startsWith(k + ':' + P.d.iso));
          const stale = (P.ed === 'standby' && (later('ga') || later('main'))) || (P.ed === 'ga' && later('main'));
          if (due && !stale && !keys.includes(key)) {
            const msg=briefMsg(out,P);
            const checkKey='check:'+P.d.iso;
            if(P.ed==='ga' && !keys.includes(checkKey)){
              const check=P.d.checks?.find(x=>x.startsWith('같은 날')||x.startsWith('가배치에'));
              if(check) {msg.body=check+' '+msg.body;keys.push(checkKey);}
            }
            await push(key,msg);
            if (P.ed === 'merge') keys.push(`standby:${tomorrow}`);   // 합친 판에 내일 것도 들었다 — 백대기 때 또 안 보냄
          }
        }
        const next = { ...store, keys: keys.slice(-30), today: nowWork ? { iso: today, st: nowWork } : store.today, at: Date.now() };
        delete next.dawn; delete next.eve;
        if (JSON.stringify(next) !== JSON.stringify(store)) saveUserJSON(mem.id, 'brief-notify.json', next);
      } catch (e) { console.error(`[브리핑 알림] 회원${mem.id} 오류:`, e.message); }
    }
    if (sent) console.log(`📋 [브리핑 알림] ${sent}건 발송`);
  } catch (e) { console.error('브리핑 알림 오류:', e.message); }
}
setInterval(checkBriefNotices, 2 * 60 * 1000);   // 백대기 시각·스페어 승격을 늦지 않게 2분마다
setTimeout(checkBriefNotices, 90 * 1000);
console.log(BRIEF_NOTIFY_ON ? `📋 브리핑 알림: 아침 ${bHM(BRIEF_DAWN_MIN)} · 내 백대기(없으면 정오) 내일 · 가배치 10분 뒤 · 본배치 15분 뒤 · 스페어→근무 즉시` : '📋 브리핑 알림: 꺼짐(BRIEF_NOTIFY=0)');

// ── 아침 정정 대기열 flush ── 밤(조용시간) 동안 쌓인 회원 정정 알림을 아침 시각(기본 8시)에 한꺼번에 발송.
//  칠판(단일 진실원) 변동·야간 판독 교정이 새벽에 회원을 깨우지 않고 humane한 시각에 도착하게 한다.
const MORNING_FLUSH_HOUR = Number(process.env.MORNING_FLUSH_HOUR ?? 8);
let _lastFlushDay = '';
async function checkMorningFlush() {
  try {
    const nowKST = new Date(Date.now() + 9 * 3600 * 1000);   // 서버 TZ 무관 KST
    const h = nowKST.getUTCHours();
    const day = nowKST.toISOString().slice(0, 10);
    if (h >= MORNING_FLUSH_HOUR && _lastFlushDay !== day) {
      _lastFlushDay = day;
      const r = await flushDeferred();
      if (r && r.sent) console.log(`🌅 아침 ${MORNING_FLUSH_HOUR}시 정정 대기열 flush — ${r.sent}건 발송`);
    }
  } catch (e) { console.error('아침 flush 오류:', e.message); }
}
setInterval(checkMorningFlush, 5 * 60 * 1000); // 5분마다 체크(정확 시각 근처에 1회 발송)
console.log(`🌅 아침 정정 대기열: 매일 ${MORNING_FLUSH_HOUR}시 발송 예약`);

// ★판독기 로그인 풀림 → 관리자 폰으로. 풀린 동안은 판독마다 걸리니 6시간에 한 번만(재시작해도 이어서 센다).
onClaudeAuthLost(() => {
  const st = loadJSON('claude-auth-alert.json', {}) || {};
  if (Date.now() - (st.at || 0) < 6 * 3600 * 1000) return;
  saveJSON('claude-auth-alert.json', { at: Date.now() });
  broadcastOps({ title: '배치표 판독기 로그인이 풀렸습니다',
    body: '지금은 배치표를 못 읽습니다. Claude 대화창에 "판독기 로그인 풀렸어"라고 알려 주세요.',
    url: '/', level: 'check', bypassQuiet: true }).catch((e) => console.error('[로그인 풀림 알림]', e.message));
});

// 수칙 글 판본 감시(12/22 사용자) — 2시간마다 다시 받아 바뀌면 새 판 보관 + 관리자 알림. 판독 경로와 무관.
startRuleWatch({ onNotify: ({ title, body }) => broadcastOps({ title, body, url: '/', level: 'normal', bypassQuiet: false }).catch(() => {}) });

startCrawler({
  onMatch: async (article, result) => {
    try {
      const full = await fetchArticle(article.id);
      full.writer = full.writer || article.writer || '';
      full.writeDate = full.writeDate || article.writeDate || '';
      const r = await notifyForArticle(full, result);   // ★반환 → 크롤러가 boardReadFailed 보고 seen/재시도 판단
      // ★새 배치 소식 — 관리자 폰으로만. 앱이 읽은 '뒤에' 읽은 내용을 담아 보낸다(src/boardnews.mjs)
      await alertBoardNews(full, r, 'new');
      return r;
    } catch (e) {
      console.error('본문 분석 실패, 제목으로 알림:', e.message);
      saveRecent(article, result, null);
      const title = result.priority === 'high' ? '일정 소식' : '새 소식';
      await broadcast({ title, body: article.subject, url: article.url });
    }
  },
  onComment: async (article, prevCount, newCount) => {
    // ★댓글은 소식/알림에 '텍스트 글'로 직접 노출하지 않는다(노이즈 댓글까지 판독돼 [댓글] 항목·알림으로 뜨던 문제).
    //  대신 '배치표가 바뀌었을 수 있다'는 내부 신호로만 사용 — 지금 감시 중인 배치표 이미지를 재판독해,
    //  이미지가 실제로 바뀐 경우에만 정상 경로(피드·알림)로 반영한다(변동 없으면 조용히 무시). 상황판 오염·오알림 방지.
    try {
      // ★감시 대상 = 3부 정본(boardWatch) 또는 1·2부 최신 배치표 글(board-parts-store).
      //  예전엔 boardWatch만 봤는데, 그건 3부를 읽을 때만 채워진다 — 3부 휴장날(겨울 내내)엔 비어 있어서
      //  11/24 배치표에 대바 댓글이 줄줄이 달려도 '새 댓글'만 찍히고 아무것도 안 했다(사용자 11/23 지적).
      const watched = await applyCommentChange(article);
      if (watched) {
        // 반영함(applyCommentChange 안에서 기록)
      } else if (/배치/.test(String(article.subject || ''))) {
        // ★받아 놓고 아무 일도 안 하는 게 제일 나쁘다 — 오늘·내일 배치표 글 댓글인데 지켜보는 글이 아니면 관리자에게 한 번 알린다.
        const iso = worklog.labelToISO(String(article.subject || '')) || '';
        const todayISO = todayISOKST();
        if (iso && iso >= todayISO && !_unwatchedTold.has(String(article.id))) {
          _unwatchedTold.add(String(article.id));
          console.warn(`⚠ [댓글] #${article.id} ${iso} 배치표에 댓글이 달렸는데 지켜보는 글이 아닙니다 — 대바가 반영되지 않습니다`);
          try { await broadcastOps({ title: '배치표 댓글을 못 따라가고 있습니다', body: `${String(article.subject || '').slice(0, 40)} — 대바 댓글이 앱에 반영되지 않습니다. 확인이 필요합니다.`, url: '/', level: 'check', bypassQuiet: true }); } catch { /* 알림 실패 무시 */ }
        }
      }
    } catch (e) {
      console.error('댓글→재판독 오류:', e.message);
    }
  },
  onCafeError: async () => {
    // 운영성 알림 → 관리자(김홍구)에게만. 일반 회원(테스터)에게는 보내지 않는다.
    // 급한 알림은 아니다 — 밤에 깨울 일이 아니라 아침 운영 대기열로 보낸다.
    await broadcastAdmins({
      title: '네이버 쿠키 만료',
      body: '카페 감시가 멈췄습니다. .env 의 쿠키를 새로 갱신해주세요.',
      url: '/', bypassQuiet: false,
    });
  },
});

// ★저장 직전 대바 다시 얹기 — 표(vp)를 고치므로 이 표로 만드는 회원 카드에도 같이 들어간다(reapplyCarry 설명).
function keepCarryOn(vp, full, part, iso) {
  try {
    if (!vp || !iso || !Array.isArray(vp.part3Roster) || !vp.part3Roster.length || !/^\d+$/.test(String(full?.id || ''))) return;
    const r = reapplyCarry(iso, part, String(full.id), vp.part3Roster);
    if (!r.changed) return;
    vp.part3Roster = r.roster;
    const cut = Number(vp.cutoffPosition) || Number(vp.teamCount) || 0;
    if (cut && vp.part3Roster[cut - 1]) vp.cutoffName = _occOf(vp.part3Roster[cut - 1]);
    _rebuildBoardNo(vp);
    console.warn(`⚠ [대바 지킴] #${full.id} ${part}부 — 저장하려던 표에 그날 대바 ${r.changed}칸이 빠져 있어 다시 얹음(어느 단계에서 빠지는지 추적 중)`);
  } catch (e) { console.error('[대바 다시 얹기 오류]', e.message); }
}

// ★대바 지킴 검사(12/22) — 새로 저장한 표에 앞 배치표의 대바가 살아 있나. 대바는 댓글이 지워지지 않는 한 유효하다.
//  주인이 대바 없이 제 칸에 그대로 서 있으면 이어 얹기가 놓친 것이다 → 관리자에게 바로 알린다(같은 글·부는 한 번).
const _heldTold = new Set();
function checkCarryHeld(full, iso, part, roster) {
  try {
    const id = String(full?.id || ''); if (!/^\d+$/.test(id)) return;
    const miss = carryMissing(iso, part, id, roster);
    if (!miss.length) return;
    const k = `${iso}|${part}|${id}`;
    console.warn(`⚠ [대바 지킴] #${id} ${iso} ${part}부 — 앞 배치표 대바 ${miss.length}칸이 새 표에 없음`);
    if (_heldTold.has(k)) return; _heldTold.add(k);
    broadcastOps({ title: `${notifyPartLabel(part)} 대바 ${miss.length}칸이 새 배치표에서 빠졌습니다`,
      body: `새 배치표(#${id})에 앞 배치표의 대바가 얹히지 않았습니다: ${miss.slice(0, 6).join(', ')}님. 댓글이 지워지지 않았다면 대바는 그대로 유효합니다. 확인해 주세요.`,
      url: '/', level: 'check', bypassQuiet: true }).catch(() => {});
  } catch (e) { console.error('[대바 지킴 검사 오류]', e.message); }
}

// 이 글이 지금 배치표(최신 글)와 같은 날의 앞 배치표인가 — 대바 잇기 장부에 적힌 글이고, 그 날짜가 오늘 이후일 때.
// ★지금 판을 만든 글들 — 대표 글(articleId)만 보면 안 된다. 같은 날 수정본이 오면 대표 글은 본배치표 그대로 두고
//  부별 도장(_articleId)만 새 글로 바뀐다. 12/24 "2부 24팀 1명조퇴…"(#31152)가 그 경우라, 거기 달린 대바 댓글 2개를
//  '지켜보는 글이 아니다'며 조용히 버렸다. latest = 그중 가장 나중 글.
function partBoardIds() {
  const ids = new Set();
  let at = 0;
  try {
    const bp = loadBoardPartsStore();
    at = Number(bp?.at || 0);
    for (const v of [bp?.articleId, ...Object.values(bp?.parts || {}).map((e) => e?._articleId)]) if (/^\d+$/.test(String(v || ''))) ids.add(String(v));
  } catch { /* 없으면 3부만 */ }
  return { ids, at, latest: [...ids].sort((a, b) => Number(b) - Number(a))[0] || '' };
}
// 댓글이 늘거나·지워지거나·고쳐진 배치표 글을 반영한다. 지켜보는 글이 아니면 false.
async function applyCommentChange(article) {
  const id = String(article?.id || '');
  const isWatch3 = !!(boardWatch && boardWatch.id && String(boardWatch.id) === id);
  const { ids, latest } = partBoardIds();
  const earlier = _earlierSameDayBoard(article);
  if (!isWatch3 && !ids.has(id) && !earlier) return false;
  console.log(`💬 댓글 감지(#${id}${isWatch3 ? '' : ' · 1·2부 배치표'}) → ${isWatch3 ? '배치표 이미지 재판독으로 확인 + ' : ''}대바 반영(소식·알림엔 댓글 미노출)`);
  if (isWatch3) await recheckBoard();
  // ★대바 — 그림은 그대로여도 댓글로 순번이 바뀐다. 같은 글을 다시 처리해 바꿈을 덮어씌운다.
  //  판독은 다시 안 한다(같은 그림은 기억에서). 같은 댓글은 저장된 풀이를 쓰고, 새 댓글만 Claude 가 푼다.
  await runDabaFor(article);
  if (earlier) {
    // ★추가배치표가 나온 뒤 본배치표(앞 글) 댓글이 바뀌었다 — 대바는 그 댓글이 지워지지 않는 한 유효하다(사용자 12/22).
    //  앞 글 장부를 고친 뒤, 사이에 낀 추가배치표를 차례로, 끝으로 최신 표를 다시 처리해 이어 얹는다.
    console.log(`💬 #${id} 는 그날 앞 배치표 → 최신 표 #${latest || '-'} 에 다시 얹음`);
    for (const k of carryArticlesAfter(id).filter((k) => Number(k) < Number(latest || 0))) await runDabaFor({ id: k, writer: '' });
    if (latest && latest !== id) await runDabaFor({ id: latest, writer: '' });
  }
  return true;
}
function _earlierSameDayBoard(article) {
  try {
    const id = String(article?.id || ''); if (!/^\d+$/.test(id)) return false;
    const bp = loadBoardPartsStore(); const latest = partBoardIds().latest;
    if (!/^\d+$/.test(latest) || Number(latest) <= Number(id)) return false;
    const today = todayISOKST();
    const isos = carryDatesOfArticle(id).filter((d) => d >= today);
    return isos.some((d) => Object.values(bp?.parts || {}).some((e) => String(e?._targetISO || '') === d));
  } catch { return false; }
}

// ── 배치표 재확인 루프: 같은 글의 이미지 교체(=조용한 티오프 변경)를 잡는다 ──
//  활성 시간대에 현재 배치표 글을 다시 읽어, 이미지가 바뀐 경우에만 재판독→강한 알림.
const BOARD_RECHECK_MS = Number(process.env.BOARD_RECHECK_MS ?? 90000);
let recheckBusy = false;
const _unwatchedTold = new Set();
// ★대바 반영 — 다른 재판독이 돌고 있으면 버리지 말고 잠시 뒤 다시 한다.
//  예전엔 그 순간 바쁘면 조용히 건너뛰어서, 다음 댓글이 올 때까지 앞 댓글이 앱에 안 들어갔다.
async function runDabaFor(article, tries = 0) {
  if (!dabaOn() || boardReadOff()) return;
  if (recheckBusy) {
    if (tries < 15) setTimeout(() => { runDabaFor(article, tries + 1).catch((e) => console.error('대바 재시도 오류:', e.message)); }, 60000);
    else console.warn(`⚠ [대바] #${article.id} 15분 동안 판독이 바빠 댓글을 못 반영했습니다 — 다음 댓글 때 다시 합니다`);
    return;
  }
  recheckBusy = true;
  try {
    const full = await fetchArticle(article.id);
    full.writer = full.writer || article.writer || '';
    _rememberCmtSig(full);   // 이 댓글 상태는 반영했다 — 댓글 감시가 같은 걸 또 돌리지 않게
    await notifyForArticle(full, { relevant: true, priority: 'high' }, {});
  } finally { recheckBusy = false; }
}

// ── 저장만 되고 반영 못 한 '팀 취소·추가' 되살리기 ─────────────────────────────
//  글로 온 캔슬·추가는 rel-adds.json에 먼저 적고, 그 부 배치표를 다시 읽을 때 반영된다(applyRelAdds).
//  그 다시 읽기가 서버 재시작에 끊기면 그날 다시는 반영되지 않았다(12/21 "아웃 10시6분 캔슬" — 09:30 글,
//  09:31 재시작으로 끊겨 2부가 5팀 그대로 남음). 그래서 켜질 때 '적어 둔 것과 저장된 배치표가 다른가'를 보고,
//  다르면 그 배치표를 한 번 다시 읽게 한다. 이미 반영됐으면(칸이 맞으면) 아무것도 안 한다.
async function resumeRelAdds() {
  const all = loadJSON(REL_ADDS_FILE, {});
  const today = _kstISO(Date.now());
  let store = null;
  try { store = loadBoardPartsStore(); } catch { return; }
  const ids = new Set();
  for (const [key, a] of Object.entries(all)) {
    const [dayISO, part] = key.split('|');
    if (!a || dayISO < today) continue;
    const d = store?.parts?.[part];
    if (!d || String(d._targetISO || '') !== dayISO) continue;
    const grid = new Set((d.teeGrid || []).map((x) => `${_pad5(x.time)}|${String(x.course || '').toUpperCase()}`));
    const pending = (a.drops || []).some((k) => grid.has(k)) || (a.keys || []).some((k) => !grid.has(k));
    const src = String(a.articleId || d._articleId || '');
    if (pending && /^\d+$/.test(src)) {
      console.log(`·  [팀 변동 되살림] ${dayISO} ${part}부 — 적어 둔 ${[...(a.drops || []).map((k) => k + ' 뺌'), ...(a.keys || []).map((k) => k + ' 넣음')].join(', ')} 가 배치표에 아직 없어 #${src} 를 다시 읽습니다`);
      ids.add(src);
    }
  }
  for (const id of ids) await runDabaFor({ id });
}
setTimeout(() => { resumeRelAdds().catch((e) => console.error('[팀 변동 되살림 오류]', e.message)); }, 100 * 1000);

// ── 댓글 감시(지움·고침) — 크롤러는 댓글 '수가 늘 때'만 안다 ─────────────────
//  캐디가 댓글을 지우면 = 그 대바 취소. 고치면 = 내용이 바뀐 대바. 둘 다 수가 안 늘어 놓쳤다(사용자 11/24).
//  지켜보는 배치표 글(3부 정본·1·2부 최신)의 댓글 글자를 1분마다 대조해 달라지면 대바를 다시 얹는다.
const CMT_SIG_FILE = 'daba-cmtsig.json';
const _cmtSig = loadJSON(CMT_SIG_FILE, {});
const _cmtList = (full) => (full.comments || []).map((c) => ({ id: String(c.id ?? ''), t: String(c.content || '').trim() }));
function _rememberCmtSig(full) {
  if (!full || !full.id) return;
  _cmtSig[String(full.id)] = { at: Date.now(), list: _cmtList(full) };
  for (const k of Object.keys(_cmtSig)) if (Date.now() - (_cmtSig[k].at || 0) > 3 * 86400000) delete _cmtSig[k];
  saveJSON(CMT_SIG_FILE, _cmtSig);
}
async function dabaCommentWatch() {
  if (!dabaOn() || boardReadOff()) return;
  if (recheckBusy) return;   // 판독 중이면 다음 분에 — 기준을 안 바꿨으니 놓치지 않는다
  const ids = new Set();
  if (boardWatch && boardWatch.id && Date.now() - (boardWatch.at || 0) < 18 * 3600 * 1000) ids.add(String(boardWatch.id));
  const pb = partBoardIds();
  if (Date.now() - pb.at < 18 * 3600 * 1000) for (const id of pb.ids) ids.add(id);
  for (const id of ids) {
    let full;
    try { full = await fetchArticle(id); } catch (e) { console.error(`[댓글 감시] #${id} 조회 실패:`, e.message); continue; }
    const prev = _cmtSig[id];
    const now = _cmtList(full);
    // 처음 보는 글 — 댓글이 없으면 기준만 잡는다. 이미 달려 있으면 판독과 감시 사이에 달린 것일 수 있어 한 번 반영한다.
    if (!prev && !now.length) { _rememberCmtSig(full); continue; }
    const before = new Map((prev?.list || []).map((x) => [x.id, x.t]));
    const after = new Map(now.map((x) => [x.id, x.t]));
    const gone = [...before.keys()].filter((k) => !after.has(k)).length;
    const edited = [...after.keys()].filter((k) => before.has(k) && before.get(k) !== after.get(k)).length;
    const added = [...after.keys()].filter((k) => !before.has(k)).length;
    if (!gone && !edited && !added) continue;
    console.log(`💬 [댓글 감시] #${id} 댓글 바뀜 — 지움 ${gone} · 고침 ${edited} · 새 ${added} → 대바 다시 얹기`);
    try { await applyCommentChange(full); } catch (e) { console.error('[댓글 감시] 대바 반영 오류:', e.message); }
  }
}
setInterval(() => { dabaCommentWatch().catch((e) => console.error('[댓글 감시] 오류:', e.message)); }, Number(process.env.DABA_CMT_WATCH_MS ?? 60000));
async function recheckBoard() {
  if (boardReadOff()) return;   // ★옛 판독을 끓 때 같이 쉬는다
  if (recheckBusy) return;                                 // 재판독이 아직 진행 중이면 이번 틱은 건너뜀
  // ★3부 없는 날도 본배치표를 지킨다 — boardWatch는 3부를 읽을 때만 채워져서, 겨울(3부 휴장)엔
  //  같은 글 사진 교체도·댓글 대바도 아무도 안 봤다(11/24 대바 미반영 사고). 1·2부 최신 배치표 글로 채운다.
  if (!boardWatch || !boardWatch.id || Date.now() - (boardWatch.at || 0) > 18 * 3600 * 1000) {
    let bp = null;
    try { bp = loadBoardPartsStore(); } catch { /* 없으면 감시 없음 */ }
    const bid = bp && bp.articleId ? String(bp.articleId) : '';
    if (bid && Date.now() - Number(bp.at || 0) < 18 * 3600 * 1000 && !(boardWatch && boardWatch.id === bid)) {
      try {
        const f0 = await fetchArticle(bid);
        boardWatch = { id: bid, fp: await imgFingerprint(f0), dateLabel: bp.dateLabel || '', at: Number(bp.at) || Date.now(), from: '1·2부' };
        saveJSON(BOARD_WATCH_FILE, boardWatch);
        console.log(`👀 [배치표 감시] 3부가 없는 배치표라 1·2부 글 #${bid}을 지켜봅니다(사진 교체·댓글 대바)`);
      } catch (e) { console.error('배치표 감시 시작 실패:', e.message); }
      return;
    }
  }
  // ★더 새 배치표가 들어왔으면 그쪽으로 갈아탄다 — 옛 글을 계속 지키면 옛 글 재판독이 새 배치표를 덮는다
  //  (11/26 사고: 11/27 배치표 #30233 이 들어왔는데 감시는 11/26 #30221 에 남아 90초마다 11/26 으로 되돌렸다).
  if (boardWatch && boardWatch.id) {
    let bp = null;
    try { bp = loadBoardPartsStore(); } catch { /* 없으면 그대로 */ }
    const wISO = worklog.labelToISO(boardWatch.dateLabel || '') || '';
    const bid = bp && bp.articleId ? String(bp.articleId) : '';
    if (bid && bid !== String(boardWatch.id) && bp.targetISO && wISO && bp.targetISO > wISO) {
      try {
        const f0 = await fetchArticle(bid);
        const fp0 = await imgFingerprint(f0);
        boardWatch = { id: bid, fp: fp0, fps: [fp0], dateLabel: bp.dateLabel || '', at: Date.now(), from: '1·2부' };
        saveJSON(BOARD_WATCH_FILE, boardWatch);
        console.log(`👀 [배치표 감시] 더 새 배치표(${bp.targetISO}) #${bid} 로 갈아탑니다 — 옛 글(${wISO})은 더 안 봅니다`);
      } catch (e) { console.error('배치표 감시 갈아타기 실패:', e.message); }
      return;
    }
  }
  if (!boardWatch || !boardWatch.id) return;
  const h = new Date().getHours();
  const aStart = Number(process.env.ACTIVE_START_HOUR ?? 12);
  const aEnd = Number(process.env.ACTIVE_END_HOUR ?? 24);
  if (h < aStart || h >= aEnd) return;                     // 활성 시간대만
  if (Date.now() - (boardWatch.at || 0) > 18 * 3600 * 1000) { // 하루 지난 배치표는 감시 해제
    boardWatch = null; saveJSON(BOARD_WATCH_FILE, null); return;
  }
  let full;
  try { full = await fetchArticle(boardWatch.id); }
  catch (e) { console.error('배치표 재확인 조회 실패:', e.message); return; }
  const fp = await imgFingerprint(full);
  if (fp === boardWatch.fp) return;                        // 이미지 그대로(콘텐츠 서명 동일) → 재판독 안 함(무비용)
  // ★이미지 서버가 같은 사진을 두 판(크기·날짜 다름)으로 번갈아 준다(11/26 실측 553389 ↔ 280134) —
  //  한 번 본 서명이면 교체가 아니다. 이걸 교체로 보면 90초마다 재판독하고 감시도 영영 안 끝난다.
  const fps = Array.isArray(boardWatch.fps) ? boardWatch.fps : [boardWatch.fp].filter(Boolean);
  if (fps.includes(fp)) return;
  console.log(`🔁 배치표 이미지 교체 감지(같은 글 #${boardWatch.id}) → 재판독`);
  boardWatch.fp = fp; boardWatch.fps = [...fps, fp].slice(-8);
  saveJSON(BOARD_WATCH_FILE, boardWatch);
  recheckBusy = true;
  try {
    full.writer = full.writer || '';
    // 변동 시에만 회원별 재판독 → 본인 티오프가 바뀌었으면 ⚠️ 강한 알림. (안 바뀐 회원은 dedup이 차단)
    const r = await notifyForArticle(full, { relevant: true, priority: 'high' }, { replacedPhoto: true });
    if (!r?.editHeld) await alertBoardNews(full, r, 'revised', fp);       // 관리자에게 '배치표 수정' — 사진 지문마다 한 번
  } catch (e) { console.error('배치표 재판독 오류:', e.message); }
  finally { recheckBusy = false; }
}
// ── 1·2부 단독 배치표 재확인 루프: 부별 감시(partBoardWatch)를 돌며 같은 글 이미지 교체(수정본)를 잡는다 ──
//  3부는 위 recheckBoard(단일 boardWatch)가 담당. 여기선 1·2부 각각의 최신 단독 배치표 이미지를 지문 비교.
async function recheckPartBoards() {
  if (boardReadOff()) return;   // ★옛 판독을 끓 때 같이 쉬는다
  if (recheckBusy) return;                                 // 3부 재판독 진행 중이면 이번 틱은 건너뜀
  const h = new Date().getHours();
  const aStart = Number(process.env.ACTIVE_START_HOUR ?? 12);
  const aEnd = Number(process.env.ACTIVE_END_HOUR ?? 24);
  if (h < aStart || h >= aEnd) return;                     // 활성 시간대만
  let dirty = false;
  for (const part of ['1', '2']) {
    const w = partBoardWatch[part];
    if (!w || !w.id) continue;
    if (Date.now() - (w.at || 0) > 18 * 3600 * 1000) { delete partBoardWatch[part]; dirty = true; continue; } // 하루 지나면 감시 해제
    let full;
    try { full = await fetchArticle(w.id); }
    catch (e) { console.error(`${part}부 배치표 재확인 조회 실패:`, e.message); continue; }
    let fp;
    try { fp = await imgFingerprint(full); } catch { continue; }
    if (!fp || fp === w.fp) continue;                      // 이미지 그대로(서명 동일) → 재판독 안 함(무비용)
    const wfps = Array.isArray(w.fps) ? w.fps : [w.fp].filter(Boolean);
    if (wfps.includes(fp)) continue;                       // 한 번 본 서명(이미지 서버가 번갈아 주는 판) — 교체 아님
    console.log(`🔁 ${part}부 배치표 이미지 교체 감지(같은 글 #${w.id}) → 재판독`);
    w.fp = fp; w.fps = [...wfps, fp].slice(-8); dirty = true;
    recheckBusy = true;
    try {
      full.writer = full.writer || '';
      const r = await handleStandalonePartBoard(full, part, { replacedPhoto: true });
      if (!r?.editHeld) await alertBoardNews(full, r, 'revised', fp);
    }
    catch (e) { console.error(`${part}부 배치표 재판독 오류:`, e.message); }
    finally { recheckBusy = false; }
  }
  if (dirty) saveJSON(PART_BOARD_WATCH_FILE, partBoardWatch);
}
// ── 카카오골프 실시간 예약 관측 ──────────────────────────────────────
//  명단보다 예약이 먼저 확정된다. 그래서 배치표가 나오기 전에 '내일 몇 팀 찼나'를 먼저 알 수 있고,
//  찼던 칸이 다시 판매중으로 돌아오면 그게 캔슬이다 — 사람이 글로 알리기 전에 잡힌다.
//  ★관리자 관측 전용. 회원 화면·알림은 건드리지 않는다(테스트 기간).
//  Claude 호출 0, 인증 불필요. robots.txt가 허용하는 경로이며 요청 간 1.5초를 쉰다.
const KAKAO_TICK_MS = Number(process.env.KAKAO_TICK_MS || 5 * 60 * 1000);
if (kakaoOn()) {
  const kakaoTick = () => {
    if (boardReadOff()) return;   // ★옛 판독을 끓 때 같이 쉬는다
    const h = new Date().getHours();
    // 예약은 배치표 나오기 전 낮~밤에 몰린다. 새벽엔 굳이 두드리지 않는다.
    if (h < 7 || h >= 24) return;
    // ★카카오가 멈춘 날 관측이 통째로 비지 않게, 같은 물량을 파는 티스캐너를 대타로 넘긴다.
    //  평소엔 안 불린다 — 카카오가 실패했을 때만 그 날짜에 한 번 쓰인다.
    kakaoGolfTick({ days: h >= 12 ? 3 : 2,
      fallback: teescannerOn() ? teeFetchOpen : null, fallbackName: '티스캐너' })
      // ★관측이 끝난 다음에 갱신한다 — 방금 본 예약으로 1·2부를 고쳐야 한 틱을 벌 수 있다.
      .then(() => (bookingDashOnly() ? null : kakaoUpdateMinorTick()))
      // ★두 판매처 대조 — 카카오 스냅샷이 갓 찍힌 뒤라야 같은 순간을 견준다.
      //  대조가 실패해도 카카오 관측은 이미 끝나 있다(뒤에 붙인 이유).
      .then(() => (bookingSource() === 'teescanner' ? null : teeCrossTick({ days: 2 }).catch((e) => console.error('[티스캐너]', e.message))))
      .catch((e) => console.error('[카카오골프]', e.message));
  };
  setTimeout(kakaoTick, 20000);
  setInterval(kakaoTick, KAKAO_TICK_MS);
  // ★먼 날짜는 한 시간에 한 번만 — '한 번이라도 판매중인 걸 봤는가'를 미리 쌓아두기 위해서다.
  //  하루 전에야 처음 보면, 이미 팔린 칸과 골프장이 아예 안 내놓은 칸이 똑같이 '한 번도 안 열림'으로
  //  보인다(실측: 8/17을 8/16 저녁에 처음 봤다). 그 둘을 가르는 건 관측 기간뿐이다.
  //  요청은 시간당 4건 — Crawl-delay를 지키고도 부담이 없다.
  //  ★2026-08-17 확대(D+6 → D+11): 카카오 판매 창이 약 11일이다(실측 — D+11까지 팔고 D+20은 0칸).
  //   그리고 날이 가까워질수록 팔려서 사라진다: D+10에 92칸 보이던 게 D-1엔 60%로 준다.
  //   틀 전체가 보이는 건 예약이 막 열린 D+10~11뿐이라, 거기서부터 봐야 '그 날짜의 틀'이 모인다.
  //   (실증: 8/18의 실제 27팀이 전부 '한 번도 판매중으로 못 본 칸'이었다 — 2일 전에야 보기 시작해서다.)
  //   요청은 시간당 9건 — Crawl-delay 1.5초를 지키고도 부담이 없다.
  const kakaoFarTick = () => {
    if (boardReadOff()) return;   // ★옛 판독을 끓 때 같이 쉬는다
    const h = new Date().getHours();
    if (h < 7 || h >= 24) return;
    // ★12/18 사용자: 가장 먼 날부터 — 티스캐너는 D+14까지 판다(실측). 판매 전 날은 tick 이 알아서 건너뛴다.
    kakaoGolfTick({ from: 3, days: 16, farFirst: true, alsoKakao: true, fallback: teescannerOn() ? teeFetchOpen : null, fallbackName: '티스캐너' }).catch((e) => console.error('[카카오골프/먼날]', e.message));
  };
  setTimeout(kakaoFarTick, 90000);
  setInterval(kakaoFarTick, 60 * 60 * 1000);
  // ★판매 창의 끝(막 열리는 날)은 15분마다, 밤낮없이 — 고객이 아침 칸을 사 가기 전에 그날 틀을 봐야 한다(12/18 사용자).
  //  언제 새 날짜가 열리는지 아직 모른다. 열린 순간은 '판매가 열린 것을 처음 봤습니다' 로그와 day-kind.json 의 firstAt 에 남는다.
  //  요청은 15분에 날짜 4개 × 창구 2곳 = 8건.
  const kakaoEdgeTick = () => {
    if (boardReadOff()) return;
    kakaoGolfTick({ from: 12, days: 16, farFirst: true, alsoKakao: true, fallback: teescannerOn() ? teeFetchOpen : null, fallbackName: '티스캐너' }).catch((e) => console.error('[카카오골프/판매끝]', e.message));
  };
  setTimeout(kakaoEdgeTick, 150000);
  setInterval(kakaoEdgeTick, 15 * 60 * 1000);
  console.log(`⛳ 카카오골프 예약 관측: ${KAKAO_TICK_MS / 60000}분 간격(07~24시, 오늘+내일치) — ${bookingDashOnly() ? '순번 계산기 대시보드 전용(앱 연결 끊음)' : '관리자 관측 전용'}${bookingSource() === 'teescanner' ? ' · 티스캐너만' : ''}`);

  // ★대조 표본 — 배치표가 그 칸을 실제로 갖게 된 시각을 남긴다.
  //  카카오가 먼저 봤는지 사람이 먼저 알려줬는지는 이 두 시각을 맞대야만 알 수 있다.
  //  (사람이 올린 글을 해석해 비교하지 않는다 — 해석이 틀리면 비교가 통째로 틀리고, 그걸 알 방법이 없다.)
  // ★매일 채점 — 파라미터가 정확도를 떨어뜨리면 다음 날 숫자로 드러나게.
  //  한 시간에 한 번 오늘·내일치를 채점한다. 하루치 채점 창은 생각보다 좁다:
  //  그 날짜 배치표가 lastboard에 있는 동안만 잴 수 있고, 저녁이면 다음 날 배치표가 그 자리를 가져간다.
  //  그래서 '하루가 끝난 뒤 한 번'이 아니라 계속 재고, 마지막 기록이 그날의 성적이 된다.
  const scoreTick = () => {
    if (boardReadOff()) return;   // ★옛 판독을 끓 때 같이 쉬는다
    const now = new Date(), t = new Date(); t.setDate(t.getDate() + 1);
    const y = (x) => `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, '0')}${String(x.getDate()).padStart(2, '0')}`;
    for (const d of [y(now), y(t)]) { try { recordKakaoScore(d, { labelToISO: worklog.labelToISO }); } catch (e) { console.error('[카카오채점]', e.message); } }
  };
  setTimeout(scoreTick, 120000);
  setInterval(scoreTick, 60 * 60 * 1000);
  console.log('📊 카카오 채점: 1시간 간격 — node tools/kakaoscore.mjs --log 로 설정 변화와 함께 확인');

  const benchTick = () => { if (boardReadOff()) return; try { sampleBoards({ labelToISO: worklog.labelToISO }); } catch (e) { console.error('[대조표본]', e.message); } };
  setTimeout(benchTick, 25000);
  setInterval(benchTick, 60 * 1000);
  console.log('📏 카카오 대조 표본: 1분 간격 — node tools/kakaobench.mjs 로 확인');
}

setInterval(() => { recheckBoard().catch(() => {}).then(() => recheckPartBoards().catch(() => {})); }, BOARD_RECHECK_MS);
console.log(`🔁 배치표 재확인 루프: ${BOARD_RECHECK_MS / 1000}s 간격(활성 시간대, 3부+1·2부 이미지 변경 시에만 재판독)`);
// ★켜질 때 한 번 — 지금 사진 판독을 하는지 말아 둔다. 로그를 보고 헷짚은 곳 안 찾게
{ const _off = boardReadOff();
  console.log(_off
    ? `⏸ 옛 배치표 판독: 꺼짐(${_off}) — 경기과 프로그램이 보내는 배치표만 받습니다`
    : '✅ 옛 배치표 판독: 켜짐 — 끄려면 data/board-read-off 파일을 만드십시오(재시작 불필요)'); }

// ── 부 날짜 엇갈림 감시 ──────────────────────────────────────────────────
//  ★3부(lastboard)와 1·2부(board-parts-store)는 저장 시점이 다르다(rememberBoard 뒤에 setBoardPart).
//   그 사이에서 멈추면 한쪽만 새 날짜가 되고, 화면은 어제와 내일을 아무 표시 없이 나란히 띄운다.
//   실제로 8/18에 그렇게 됐다 — 가배치 보류가 3부만 막았고, 사용자가 눈으로 찾아냈다.
//   갈라지는 걸 막을 수는 없다(단독 부-배치표는 그 부만 갱신하는 게 옳다). 모르는 걸 막는다.
const PARTS_DATE_CHECK_MS = Number(process.env.PARTS_DATE_CHECK_MS || 10 * 60 * 1000);
function checkPartsDateSkew() {
  if (boardReadOff()) return;   // ★옛 판독을 끓 때 같이 쉬는다
  try {
    const parts = buildBoardsView({ labelToISO: worklog.labelToISO });
    const stale = parts.filter((b) => b.stale);
    if (!stale.length) return;
    const desc = stale.map((b) => `${b.part}부 ${b.targetISO}`).join(', ');
    const newest = stale[0].staleVs;
    console.warn(`⚠️ [부 날짜 엇갈림] ${desc} — 다른 부는 ${newest}. 낡은 부가 화면에 그대로 나갑니다.`);
    raiseBoardIssue({ kind: 'parts_date_skew', part: Number(stale[0].part) || 3,
      note: `${desc} (다른 부 ${newest}) — 그 부만 배치표가 안 바뀌었습니다`.slice(0, 90) });
  } catch (e) { console.error('[부 날짜 엇갈림 검사]', e.message); }
}
setTimeout(checkPartsDateSkew, 45000);
setInterval(checkPartsDateSkew, PARTS_DATE_CHECK_MS);
console.log(`📅 부 날짜 엇갈림 감시: ${PARTS_DATE_CHECK_MS / 60000}분 간격 — 한 부만 낡은 배치표면 관리자에게`);

// ── 끝점 검사 ────────────────────────────────────────────────────────────
//  ★이 시스템에 없던 단 하나 — "그래서 배치표가 회원에게 갔나?"를 묻는 곳.
//   2026-08-16: 8/17 배치표가 6번 판독 실패하고 조용히 seen 처리됐다. 사흘 동안 아무도 몰랐다.
//   가드는 부분마다 많았지만(캡·재시도·중복차단·심각부족) 전부 '멈추고 성공한 척'으로 끝났고,
//   끝에서 결과를 확인하는 곳이 없어 그 침묵이 그대로 사흘이 됐다.
//
//  판독기가 왜 실패했는지는 여기서 안 따진다. '봤다'와 '반영됐다'가 어긋난 사실만 본다 —
//  원인을 몰라도 사람은 움직일 수 있고, 원인을 따지려 들면 또 판단자가 끼어 또 놓친다.
const PENDING_CHECK_MS = Number(process.env.PENDING_CHECK_MS || 5 * 60 * 1000);
// 지금 시스템이 실제로 들고 있는 배치표 날짜들 — 여기 있으면 목적이 이뤄진 것이다.
function reflectedBoardKeys() {
  // ★한 문(12/8) — 세 부 모두. 예전 코드는 저장소 '맨 위 칸들'을 돌아 1·2부 날짜를 한 번도 못 셌다
  //  (1·2부만 있는 겨울 배치표는 3부 기록 날짜에 기대 '반영됨'으로 보였다).
  const keys = new Set();
  try {
    for (const b of Object.values(readParts())) {
      const k = String(b.targetISO || '').replace(/\D/g, '').slice(0, 8) || keyFromLabel(b.dateLabel || '');
      if (k) keys.add(k);
    }
  } catch { /* noop */ }
  return [...keys];
}
async function checkBoardPending() {
  if (boardReadOff()) return;   // ★옛 판독을 끓 때 같이 쉬는다
  try {
    const r = await checkPending(reflectedBoardKeys());
    if (r.alerted) console.warn(`📵 [끝점검사] 반영 안 된 배치표 ${r.alerted}건 → 관리자 알림 발송(대기 ${r.pending}건)`);
  } catch (e) { console.error('[끝점검사] 오류:', e.message); }
}
setTimeout(checkBoardPending, 90 * 1000);            // 부팅 직후에도 한 번(재시작 중에 놓친 건 없나)
setInterval(checkBoardPending, PENDING_CHECK_MS);
console.log(`📵 끝점 검사: ${PENDING_CHECK_MS / 60000}분 간격 — '배치표를 봤는데 반영 안 됨'이면 관리자 폰으로(조용한 실패 금지)`);
