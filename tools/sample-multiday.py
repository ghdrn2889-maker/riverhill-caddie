# -*- coding: utf-8 -*-
"""출근 전광판(F) 샘플 — 배포본 앱(git HEAD 의 public/index.html·app.js) + 전광판 부품(public/board-f.css·board-f.js) 그대로.
서버 자리만 가짜 장부(진짜 /api/today 와 같은 모양: 라운드마다 state 없이 칸만)로 바꾼다.
  python tools/sample-multiday.py [내보낼 파일]"""
import io, os, re, sys, json, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '_sample_multiday.html')

def head_file(p):   # 배포본(마지막 커밋) — 아직 안 올린 고침이 샘플에 섞이지 않게
    return subprocess.run(['git', 'show', 'HEAD:' + p], cwd=ROOT, capture_output=True, check=True).stdout.decode('utf-8')
def rd(*p):
    return io.open(os.path.join(ROOT, *p), encoding='utf-8').read()

html = head_file('public/index.html')
if os.environ.get('INDEX_FILE'):   # 아직 안 올린 index.html 고침을 샘플로 먼저 볼 때
    html = io.open(os.environ['INDEX_FILE'], encoding='utf-8').read()
appjs = head_file('public/app.js')
if os.environ.get('APPJS_FILE'):   # 아직 안 올린 app.js 고침을 샘플로 먼저 볼 때(골라 낸 조각 파일)
    appjs = io.open(os.environ['APPJS_FILE'], encoding='utf-8').read()
bfcss = rd('public', 'board-f.css')
bfjs = rd('public', 'board-f.js')
if os.environ.get('BF_HEAD'):   # 비교용: 배포본(마지막 커밋)의 전광판 부품
    bfcss = head_file('public/board-f.css'); bfjs = head_file('public/board-f.js')
if os.environ.get('BF_NONE'):   # 비교용: 전광판 부품 없이 배포본 앱만
    bfcss = bfjs = ''
# 전체 배치표 새 판(board-fb.*) — 승인 전 샘플용. FBX=1 이면 넣는다(조작판 '지금 판과 비교'로 바꿔 본다).
FBX = bool(os.environ.get('FBX'))
fbcss = rd('public', 'board-fb.css') if FBX else ''
fbjs = rd('public', 'board-fb.js') if FBX else ''
card = json.loads(rd('sandbox', 'heroday-F', 'card2.json'))
head = html.split('<head>', 1)[1].split('</head>', 1)[0]
body = html.split('<body>', 1)[1].rsplit('</body>', 1)[0]
head = re.sub(r'<link rel="manifest"[^>]*>', '', head)
head = re.sub(r'<link rel="apple-touch-icon"[^>]*>', '', head)
head = re.sub(r'<link rel="stylesheet" href="/board-f.css">', '', head)
head = re.sub(r'<title>[^<]*</title>', '<title>출근 전광판</title>', head)
body = re.sub(r'<script src="/html2pdf[^"]*"></script>', '', body)
body = re.sub(r'<script src="/board-f.js"></script>', '', body)
assert '<script src="/app.js"></script>' in body

BAR = r"""
<style>
.smp { position:sticky; top:0; z-index:90; background:#1d2129; color:#fff; padding:9px 14px 11px; font-family:inherit; }
.smp .t { font-size:10px; font-weight:800; letter-spacing:.05em; opacity:.62; }
.smp .r { display:flex; align-items:center; gap:7px; margin-top:7px; flex-wrap:wrap; }
.smp button { border:0; border-radius:8px; padding:6px 10px; font:inherit; font-size:12px; font-weight:800; background:#323844; color:#cfd6e2; cursor:pointer; }
.smp button.on { background:#3fd9ad; color:#0c2a20; }
.smp button:focus-visible { outline:2px solid #3fd9ad; outline-offset:2px; }
.smp .now { font-size:17px; font-weight:900; font-variant-numeric:tabular-nums; margin-left:auto; }
body .vback { top:150px; }
</style>
<div class="smp">
  <div class="t">샘플 전용 조작판 · 진짜 앱에는 없습니다</div>
  <div class="r" id="smpCase">
    <button data-c="13">1·3부</button>
    <button data-c="23">2·3부</button>
    <button data-c="54">54 (1·2·3부)</button>
    <button data-c="1s">1부 + 2부 스페어</button>
    <button data-c="3">3부만</button>
    <button data-c="sp">스페어</button>
    <button data-c="db">단부제 근무</button>
    <button data-c="dbs">단부제 스페어</button>
    <button data-c="dbw">대바 적은 뒤(나 9→스페어 12)</button>
    <button data-c="dbp">대바 상대 화면(송민지)</button>
    <button data-c="dbx">자리 뺏긴 사람 화면(곽호완)</button>
    <button data-c="dba">관리자 화면(10번에 박수현 적은 뒤)</button>
    <button data-c="dbg">관리자 화면(22번에 곽호완도 적은 뒤)</button>
    <button data-c="dbq">관리자가 고친 회원 화면(박수현)</button>
    <button data-c="dt">당번</button>
    <button data-c="bd">벌당</button>
    <button data-c="of">오늘 근무 · 내일 휴무</button>
    <button data-c="ov">오늘 근무 · 내일 휴가</button>
    <button data-c="os">오늘 근무 · 내일 병가</button>
    <button id="smpPend">마지막 부 티오프 아직 없음</button>
    <button id="smpNarrow">예전 폭으로 보기</button>
    <button id="smpBoard">전체 배치표 열기</button>
    <button id="smpFbx">지금 판과 비교</button>
  </div>
  <div class="r" id="smpTimes"></div>
</div>
"""

FAKE = r"""<script>
(function () {
  var RD = Date, SHIFT = 0;
  function setClock(min) { var n = new RD(); SHIFT = (min - (n.getHours() * 60 + n.getMinutes())) * 60000 - n.getSeconds() * 1000; }
  window.Date = new Proxy(RD, {
    construct: function (t, a) { return a.length ? Reflect.construct(RD, a) : new RD(RD.now() + SHIFT); },
    get: function (t, k) { return k === 'now' ? function () { return RD.now() + SHIFT; } : Reflect.get(t, k); },
  });
  window.__SAMPLE_F = !/[?&]off=1/.test(location.search); window.__SAMPLE_TODAY = '2026-12-01';
  function toM(x) { var m = String(x || '').match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; }
  function hm(m) { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  var COMMUTE = 40;
  function cm(tee) { var T = toM(tee); return { tee: tee, standby: hm(T - 50), arrive: hm(T - 60), leave: hm(T - 60 - COMMUTE), backWaitMin: 50, arriveBeforeMin: 10, commuteMin: COMMUTE }; }
  // 경우마다 부·티오프·코스·순번 — 3부 시즌 기준(1부 새벽, 2부 한낮, 3부 늦은 오후)
  var CASES = {
    '13': { parts: [['1', '07:14', 'OUT', 6], ['3', '16:32', 'IN', 13]],
            times: [['05:20', '출발 전'], ['05:50', '가는 길'], ['09:10', '1부 도는 중'], ['12:40', '쉬는 시간'], ['15:55', '3부 백대기'], ['18:30', '3부 도는 중']] },
    '23': { parts: [['2', '11:51', 'IN', 18], ['3', '16:46', 'OUT', 22]],
            times: [['09:50', '출발 전'], ['11:20', '백대기'], ['13:30', '2부 도는 중'], ['16:30', '넘어가는 틈'], ['18:40', '3부 도는 중']] },
    '54': { parts: [['1', '06:52', 'OUT', 3], ['2', '11:44', 'IN', 15], ['3', '16:53', 'IN', 27]],
            times: [['05:00', '출발 전'], ['09:00', '1부 도는 중'], ['11:30', '1→2부 틈'], ['14:00', '2부 도는 중'], ['16:30', '2→3부 틈'], ['19:00', '3부 도는 중']] },
    '1s': { parts: [['1', '06:52', 'OUT', 3], ['2', '12:47', 'IN', 25, '12:10']],
            times: [['05:00', '출발 전'], ['09:00', '1부 도는 중'], ['11:40', '1부 끝 · 2부 스페어'], ['12:20', '2부 불려 들어감'], ['14:30', '2부 도는 중']] },
    '3':  { parts: [['3', '16:32', 'IN', 13]],
            times: [['14:20', '출발 전'], ['15:00', '가는 길'], ['15:50', '백대기'], ['18:00', '도는 중'], ['21:40', '끝난 뒤']] },
    'dt': { duty: { kind: '당번', part: '2', start: '10:00', end: '17:00', hours: 7, label: '2부 당번' }, parts: [],
            times: [['08:30', '출근 전'], ['13:10', '당번 중'], ['17:30', '끝난 뒤']] },
    'bd': { duty: { kind: '벌당', part: '', start: '06:30', end: '', hours: null, label: '벌당' }, parts: [],
            times: [['05:10', '출근 전'], ['12:00', '벌당 중'], ['20:30', '저녁']] },
    // 오늘 근무하고, 저녁에 온 내일 배치표가 휴무·휴가·병가 — 카드는 내일 것(dayOffset 1)
    'of': { offTmr: 'off', parts: [], times: [['18:30', '저녁'], ['21:30', '밤']] },
    'ov': { offTmr: 'vacation', parts: [], times: [['18:30', '저녁'], ['21:30', '밤']] },
    'os': { offTmr: 'sick', parts: [], times: [['18:30', '저녁'], ['21:30', '밤']] },
    // 단부제 날(부 하나뿐 · 2부 시간대) — 앱은 '2부'가 아니라 '단부제'라고 부른다(12/14)
    'db': { danbu: true, parts: [['2', '11:02', 'IN', 9]],
            times: [['09:00', '출발 전'], ['10:20', '백대기'], ['13:00', '도는 중'], ['16:00', '끝난 뒤']] },
    // 회원이 적은 대바(12/14) — 배치표 9번 '윤형수(김홍구)'·10번 송민지·스페어 12번 곽호완. 김홍구가 '스페어 12번 · 상대 송민지'로 적음
    'dbw': { danbu: true, swap: 'me', spare: true, parts: [], times: [['10:30', '스페어 대기']] },
    'dbp': { danbu: true, swap: 'partner', parts: [], times: [['10:20', '백대기']] },
    'dbx': { danbu: true, swap: 'lost', spare: true, parts: [], times: [['10:30', '스페어 대기']] },
    'dbr': { danbu: true, swap: 'me', real: true, spare: true, parts: [], times: [['12:45', '대표는 3부 · 2부 스페어']] },
    'dba': { danbu: true, swap: 'me', real: true, admin: true, placed: true, spare: true, parts: [], times: [['13:20', '관리자 · 2부 스페어']] },
    'dbg': { danbu: true, swap: 'me', real: true, admin: true, placed: true, gwak: true, spare: true, parts: [], times: [['13:30', '관리자 · 곽호완 22번']] },
    'dbq': { danbu: true, swap: 'placed', placed: true, parts: [], times: [['10:20', '백대기']] },
    'dbs': { danbu: true, spare: true, parts: [],
            times: [['10:30', '스페어 대기']] },
    'sp': { spare: true, parts: [],
            times: [['10:30', '스페어 대기'], ['12:27', '스페어 · 1부 나간 뒤']] },
  };
  var C = '13', TI = 3, PEND = false, SPPOS = 25;
  try { var Q = new URLSearchParams(location.search); if (CASES[Q.get('c')]) C = Q.get('c'); if (Q.get('ti')) TI = +Q.get('ti'); if (Q.get('p')) PEND = true; if (Q.get('pos')) SPPOS = +Q.get('pos'); } catch (e) {}
  TI = Math.min(TI, CASES[C].times.length - 1);
  window.__SAMPLE_FBX = !/[?&]fbold=1/.test(location.search);
  setClock(toM(CASES[C].times[TI][0]));
  var CARD = @@CARD@@;
  // 대바 적기 경우들의 배치표 — 나는 9번(윤형수 자리 대바), 10번 송민지, 스페어 12번 곽호완
  function swapRoster() {
    var rr = (CARD.roster3 || []).slice(), me = rr.indexOf('김홍구'), cut = Number(CARD.cutLine) || 17;
    var slots = [8, 9, cut + 11], keep = slots.map(function (i) { return rr[i]; }).concat(me >= 0 ? [] : []), k = 0;
    rr.forEach(function (c, i) { if (slots.indexOf(i) < 0 && /^(김홍구|윤형수|송민지|곽호완|박선하|박수현)/.test(String(c))) rr[i] = keep[k++] || ('대기' + i); });
    rr[8] = '윤형수(김홍구)'; rr[9] = '송민지'; rr[cut + 11] = '곽호완'; rr[21] = '박선하(박수현)';
    return rr;
  }
  // 관리자가 10번에 박수현을 적은 경우(12/14) — 배치표엔 22번 '박선하(박수현)'
  function swapList(cs) {
    var l = [{ name: '김홍구', from: 9, to: (Number(CARD.cutLine) || 17) + 12, partner: '송민지', at: 1 }];
    if (cs && cs.placed) l.push({ name: '박수현', from: 22, to: 10, partner: '', admin: true, at: 2 });
    if (cs && cs.gwak) l.push({ name: '곽호완', from: (Number(CARD.cutLine) || 17) + 12, to: 22, partner: '', admin: true, at: 3 });
    return l;
  }
  function whoOf(cs) { return cs.swap === 'partner' ? '송민지' : cs.swap === 'lost' ? '곽호완' : cs.swap === 'placed' ? '박수현' : '김홍구'; }
  function swapCase(cs) {
    var cut = Number(CARD.cutLine) || 17, rr = swapRoster(), st = JSON.parse(JSON.stringify(CARD));
    var swaps = { '2': swapList(cs) };
    st.roster3 = rr; st.part = '2부';
    var who = whoOf(cs);
    st.name = who;
    if (cs.swap === 'me') { st.status = 'spare'; st.myPosition = cut + 12; st.teeTime = ''; st.course = ''; st._selfPos = { dk: '12-01', pos: cut + 12, orig: { myPosition: 9 } }; }
    else if (cs.swap === 'partner') { var g = (st.teeGrid || []).filter(function (x) { return Number(x.pos) === 9; })[0] || {};
      st.status = 'assigned'; st.myPosition = 9; st.teeTime = g.time || '11:02'; st.course = g.course || 'IN'; st._selfPos = { dk: '12-01', pos: 9, orig: { myPosition: 10 }, by: 1, byName: '김홍구' }; }
    else if (cs.swap === 'placed') { var g2 = (st.teeGrid || []).filter(function (x) { return Number(x.pos) === 10; })[0] || {};
      st.status = 'assigned'; st.myPosition = 10; st.teeTime = g2.time || '11:09'; st.course = g2.course || 'OUT'; st._selfPos = { dk: '12-01', pos: 10, orig: { myPosition: 22 }, by: 1, byName: '김홍구', admin: true }; }
    else { st.status = 'spare'; st.myPosition = cut + 12; st.teeTime = ''; st.course = ''; }
    var work = st.status === 'assigned';
    var r = { part: '2', kind: work ? 'work' : 'spare', status: st.status, teeTime: st.teeTime, course: st.course, myPosition: st.myPosition,
      cutLine: st.cutLine || null, cutoffName: st.cutoffName || null, roster3: rr, teeGrid: st.teeGrid || null, date: st.date, commute: work ? cm(st.teeTime) : null };
    // 12/14 실제 모양: 대표는 3부(대바로 빠진 빈 카드), 2부는 라운드로만 온다(state 없음·_selfPos 없음)
    if (cs.real) return { ok: true, date: st.date, dayOffset: 0, primaryPart: '3', danbu: true, swaps: swaps, duty: null, summary: '',
      state: { part: '3부', status: 'unknown', myPosition: null, teeTime: '', course: '', date: st.date, _swappedOut: true }, commute: null,
      rounds: [r], roundsSummary: { workParts: [], holes: 0 }, round2: null, dayPlan: null, ownerName: who };
    return { ok: true, date: st.date, dayOffset: 0, primaryPart: '2', danbu: true, swaps: swaps, duty: null, summary: '', state: st, commute: r.commute,
      rounds: [r], roundsSummary: { workParts: work ? ['2'] : [], holes: work ? 18 : 0 }, round2: null, dayPlan: null, ownerName: who };
  }
  function today() {
    var cs = CASES[C], now = toM(CASES[C].times[TI][0]);
    if (cs.swap) return swapCase(cs);
    if (cs.duty) {   // 당번·벌당 — 순번 근무 없음(배치표상 휴무), 그날의 역할만
      var ds = JSON.parse(JSON.stringify(CARD)); ds.status = 'off'; ds.myPosition = null; ds.teeTime = ''; ds.course = '';
      return { ok: true, date: ds.date, dayOffset: 0, primaryPart: cs.duty.part, duty: cs.duty, summary: '', state: ds, commute: null,
        rounds: [], roundsSummary: { workParts: [], holes: 0 }, round2: null, dayPlan: null, ownerName: '김홍구' };
    }
    if (cs.offTmr) {
      var os2 = JSON.parse(JSON.stringify(CARD)); os2.status = 'off'; os2.offType = cs.offTmr; os2.myPosition = null; os2.teeTime = ''; os2.course = '';
      os2.date = '2026년 12월 02일';
      return { ok: true, date: os2.date, dayOffset: 1, primaryPart: '3', duty: null, summary: '', state: os2, commute: null,
        rounds: [], roundsSummary: { workParts: [], holes: 0 }, round2: null, dayPlan: null, ownerName: '김홍구' };
    }
    if (cs.spare) {   // 스페어 — 원래 F 스페어 판(줄 서서 차례 기다리는 안내판) 그대로
      var SPP = SPPOS, ss = JSON.parse(JSON.stringify(CARD)), rr = (ss.roster3 || []).slice(), me = rr.indexOf('김홍구');
      if (me >= 0 && rr.length >= SPP) { var tp = rr[SPP - 1]; rr[SPP - 1] = rr[me]; rr[me] = tp; }
      ss.roster3 = rr; ss.status = 'spare'; ss.myPosition = SPP; ss.teeTime = ''; ss.course = '';
      return { ok: true, date: ss.date, dayOffset: 0, primaryPart: '2', danbu: !!cs.danbu, duty: null, summary: '', state: ss, commute: null,
        rounds: [{ part: '2', kind: 'spare', status: 'spare', myPosition: SPP, state: ss, commute: null }],
        roundsSummary: { workParts: [], holes: 0 }, round2: null, dayPlan: null, ownerName: '김홍구' };
    }
    var rounds = cs.parts.map(function (p, i) {
      var pend = PEND && i === cs.parts.length - 1;
      var st = JSON.parse(JSON.stringify(CARD));
      if (p[4] && now < toM(p[4])) {   // 아직 스페어
        var rr = (st.roster3 || []).slice(), me = rr.indexOf('김홍구'); if (me >= 0 && rr.length > 24) { var tp = rr[24]; rr[24] = rr[me]; rr[me] = tp; }
        st.roster3 = rr; st.status = 'spare'; st.myPosition = 25; st.teeTime = ''; st.course = '';
        return { part: p[0], kind: 'spare', status: 'spare', myPosition: 25, state: st, commute: null };
      }
      st.status = pend ? 'work' : 'assigned'; st.teeTime = pend ? '' : p[1]; st.course = pend ? '' : p[2]; st.myPosition = p[3];
      return { part: p[0], kind: 'work', status: st.status, teeTime: st.teeTime, course: st.course, myPosition: p[3], state: st, commute: pend ? null : cm(p[1]) };
    });
    rounds.forEach(function (r) { if (r.state) r.state.part = r.part + '부'; });
    var focus = rounds.filter(function (r) { return !r.teeTime || now < toM(r.teeTime) + 270; })[0] || rounds[rounds.length - 1];
    var fst = focus.state;
    // 진짜 /api/today 처럼: 라운드엔 칸만(state 없음)
    rounds = rounds.map(function (r) { var s = r.state || {}; var o = {}; for (var k in r) if (k !== 'state') o[k] = r[k];
      o.cutLine = s.cutLine || null; o.cutoffName = s.cutoffName || null; o.roster3 = s.roster3 || null; o.teeGrid = s.teeGrid || null; o.date = s.date; return o; });
    return { ok: true, date: CARD.date, dayOffset: 0, primaryPart: focus.part, danbu: !!cs.danbu, duty: null, summary: '',
      state: fst, commute: focus.commute, rounds: rounds,
      roundsSummary: { workParts: rounds.map(function (r) { return r.part; }), tang: rounds.length, holes: rounds.length * 18 },
      round2: null, dayPlan: null, ownerName: '김홍구' };
  }
  var ROUTES = {
    '/api/me': function () { return { ok: true, authed: true, status: 'active', user: { id: 1, role: CASES[C].admin ? 'admin' : 'member', name: '김홍구' }, profile: { boardName: (CASES[C].swap ? whoOf(CASES[C]) : '김홍구'), part: '3', caddieType: 'house', commuteMin: COMMUTE } }; },
    '/api/today': today,
    // 전체 배치표(옆 부 구경용 판독 정본) — 가짜 장부의 2부 명단·티오프를 1·2부에 그대로
    '/api/boards': function (o, u) {
      // ?date= — 전날 배치표(칠판). 샘플에선 명단을 몇 칸 돌리고 팀 수를 줄여 '다른 날'처럼 보이게 한다.
      var pd = (String(u || '').match(/[?&]date=(\d{4}-\d{2}-\d{2})/) || [])[1];
      if (pd) { if (window.__SAMPLE_NOPREV) return { ok: true, date: pd, past: true, parts: [] };
        var r0 = (CARD.roster3 || []).slice(), k = 7, rr = r0.slice(k).concat(r0.slice(0, k)), pc = Math.max(1, (Number(CARD.cutLine) || 17) - 4);
        var lbl = pd.replace(/^(\d{4})-(\d{2})-(\d{2})$/, function (m, y, mo, d) { return y + '년 ' + Number(mo) + '월 ' + Number(d) + '일'; });
        return { ok: true, date: pd, past: true, parts: ['1', '2'].map(function (p) { return { part: p, danbu: false, dateLabel: lbl, targetISO: pd, swaps: [], interns: [],
          roster: p === '1' ? rr.slice(0, 9) : rr, teeGrid: (CARD.teeGrid || []).filter(function (g) { return Number(g.pos) <= (p === '1' ? 9 : pc); }),
          cut: p === '1' ? 9 : pc, cutoffName: p === '1' ? rr[8] : rr[pc - 1], teamCount: p === '1' ? 9 : pc }; }) }; }
      var dan = !!CASES[C].danbu, sw = !!CASES[C].swap; return { ok: true, parts: (dan ? ['2'] : ['1', '2']).map(function (p) { return { part: p, danbu: dan, date: CARD.date, dateLabel: CARD.date,
      swaps: sw ? swapList(CASES[C]) : [],
      roster: sw ? swapRoster() : CARD.roster3, teeGrid: CARD.teeGrid, cutLine: CARD.cutLine, cutoffName: CARD.cutoffName, teamCount: CARD.cutLine }; }) }; },
    '/api/annc': function () { return { ok: true, items: [
      { src: 'kakao', level: 'must', text: '오늘부터 동복 착용 · 춘추복 입고 오면 근무 배정 안 됩니다', from: '주임님 카톡' },
      { src: 'board', text: '카트사고·타구사고 주의 · 안전멘트 꼭 해주세요' } ] }; },
    // 근무 일지 — 오늘(12/1)은 2부 근무한 날
    '/api/journal': function () { return { ok: true, days: [{ date: '2026-12-01', kind: 'work', effParts: ['2'], rounds: { '2': { teeTime: '11:51' } } }] }; },
    '/api/my-position': function () { return { ok: true }; },
    '/api/admin/place': function (o) { var b = {}; try { b = JSON.parse(o && o.body || '{}'); } catch (x) {} return { ok: true, member: b.name === '박수현', card: b.name === '박수현', name: b.name, pos: b.pos || null, undo: !!b.undo }; },
    '/api/weather': function () { return { ok: true, current: { code: 1, temp: 3, pop: 10, feels: 0 }, summary: { hi: 7, lo: -3 }, hours: [] }; },
  };
  var realFetch = window.fetch;
  window.fetch = function (url, opt) {
    var u = String(url && url.url ? url.url : url), p = u.split('?')[0].replace(/^https?:\/\/[^/]+/, '');
    var fn = ROUTES[p];
    if (!fn && p.indexOf('/api/') !== 0) return realFetch.apply(window, arguments);
    var o = fn ? fn(opt, u) : { ok: true };
    return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve(JSON.parse(JSON.stringify(o))); }, text: function () { return Promise.resolve(JSON.stringify(o)); } });
  };
  if (navigator.serviceWorker) { try { navigator.serviceWorker.register = function () { return Promise.reject(new Error('샘플')); }; } catch (e) {} }
  ['replaceState', 'pushState'].forEach(function (k) {
    var f = history[k].bind(history);
    history[k] = function (s, t, u) { try { return f(s, t, u); } catch (e) { return f(s, t); } };
  });
  function paintBar() {
    document.querySelectorAll('#smpCase [data-c]').forEach(function (b) { b.classList.toggle('on', b.dataset.c === C); });
    document.getElementById('smpPend').classList.toggle('on', PEND);
    var tw = document.getElementById('smpTimes');
    tw.innerHTML = CASES[C].times.map(function (t, i) { return '<button data-ti="' + i + '" class="' + (i === TI ? 'on' : '') + '">' + t[0] + ' ' + t[1] + '</button>'; }).join('') + '<span class="now">' + CASES[C].times[TI][0] + '</span>';
    tw.querySelectorAll('[data-ti]').forEach(function (b) { b.onclick = function () { TI = +b.dataset.ti; go(); }; });
  }
  function go() {
    setClock(toM(CASES[C].times[TI][0]));
    paintBar();
    var sl = document.getElementById('boardSlot'); if (sl) { sl._h = ''; sl._vx = ''; }
    if (window.loadToday) window.loadToday();
  }
  window.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('#smpCase [data-c]').forEach(function (b) { b.onclick = function () { C = b.dataset.c; TI = Math.min(TI, CASES[C].times.length - 1); go(); }; });
    document.getElementById('smpPend').onclick = function () { PEND = !PEND; go(); };
    document.getElementById('smpNarrow').onclick = function () { var on = document.documentElement.classList.toggle('bfnarrow'); this.classList.toggle('on', on); var sl = document.getElementById('boardSlot'); if (sl) { sl._h = ''; sl._vx = ''; } if (window.loadToday) window.loadToday(); };
    var sb = document.getElementById('smpBoard'); if (sb) sb.onclick = function () { var on = !document.body.classList.contains('on-board'); if (window.showView) window.showView(on ? 'board' : 'home'); this.classList.toggle('on', on); };
    var sf = document.getElementById('smpFbx'); if (sf) { sf.classList.toggle('on', !window.__SAMPLE_FBX); sf.onclick = function () { window.__SAMPLE_FBX = !window.__SAMPLE_FBX; this.classList.toggle('on', !window.__SAMPLE_FBX); if (window.renderFullBoard) window.renderFullBoard(); if (window.applyBoardSky) window.applyBoardSky(); }; }
    paintBar();
  });
})();
</script>"""

FAKE = FAKE.replace('@@CARD@@', json.dumps(card, ensure_ascii=False))
head += '<style>\n' + bfcss + '\n' + fbcss + '\n</style>'
body = BAR + body.replace('<script src="/app.js"></script>', FAKE + '<script>\n' + appjs + '\n</script>\n<script>\n' + bfjs + '\n</script>' + ('<script>\n' + fbjs + '\n</script>' if fbjs else ''))
if not FBX:
    body = body.replace('<button id="smpFbx">지금 판과 비교</button>', '')
page = '<!doctype html><html lang="ko"><head>' + head + '</head><body>' + body + '</body></html>'
io.open(OUT, 'w', encoding='utf-8').write(page)
sys.stdout.write('%s  %d bytes\n' % (OUT, os.path.getsize(OUT)))
