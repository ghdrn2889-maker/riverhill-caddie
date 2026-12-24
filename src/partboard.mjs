// ★부 차별 없는 배치표 읽기 문(2026-12-08) — 1·2·3부 모두 이 함수 하나로, 같은 모양으로 읽는다.
//
//  왜 있나: 화면·검사 15곳이 저마다 "3부면 lastboard.json을 이렇게, 1·2부면 board-parts-store를 저렇게"
//   갈림길을 들고 있었다. 갈림길마다 커트·날짜·서명 계산이 조금씩 달라(3부만 수동 인턴을 얹는다든지,
//   3부만 다른 날짜 인턴을 돌려준다든지) 같은 배치표가 화면마다 다르게 보였다.
//   사용자 원칙: 1·2·3부·단부제 전부 같은 수준(부 차별 금지).
//
//  지금(2b): 3부의 '진짜 기록'은 아직 lastboard(+최신 회원 카드로 메운 최신본, effectivePart3Verdict)다.
//   이 문은 그 차이를 '안에' 가두고 밖으로는 같은 모양만 내보낸다. 3부 기록이 공용 저장소로 옮겨지면(2c)
//   이 파일 한 곳만 바꾸면 된다 — 읽는 15곳은 그대로.
//
//  모양(모든 부 동일):
//   { part, roster[], teeGrid[], teeTimes[], teamCount, cutoffPosition, cutLine, cut, cutoffName,
//     internTees[], internCount, crewDuty{}, rosterReliable, uncertain, swaps[],
//     dateLabel, targetISO, at, boardAt, articleId, adminCorrected, syncSig, freshAt,
//     article, image, latestImage, url, subject, gridFlaw }
//   cut = 지금 근무선(확정선 cutLine이 있으면 그것, 없으면 판독 커트) — 모든 부 같은 식.
import { loadJSON } from './store.mjs';
import { loadBoardPartsStore } from './boardparts.mjs';
import { effectivePart3Verdict } from './analytics.mjs';
import { labelToISO } from './worklog.mjs';
import { withUntil } from './until.mjs';
import { withBoardTimes } from './boardtimes.mjs';
import { internTeesFor } from './interns.mjs';
import { loadPolicy, projectBoard } from './verified-board.mjs';

const arr = (x) => (Array.isArray(x) ? x : []);

// 1·2부 — 공용 저장소의 그 부 칸.
function fromStore(p, bp) {
  const pd = bp && bp.parts && bp.parts[p];
  if (!pd || !Array.isArray(pd.roster)) return null;
  const corrAt = (pd._adminCorrected && pd._adminCorrected.at) || '';
  const art = bp.article || { id: bp.articleId, subject: bp.subject || '', images: bp.image ? [bp.image] : [], comments: [] };
  return {
    part: p, roster: pd.roster, teeGrid: arr(pd.teeGrid), teeTimes: arr(pd.teeTimes),
    teamCount: Number(pd.teamCount) || 0, cutoffPosition: Number(pd.cutoffPosition) || null,
    cutLine: Number(pd.cutLine) || 0, cut: Number(pd.cutLine || pd.cutoffPosition) || 0,
    cutoffName: pd.cutoffName || '', internTees: arr(pd.internTees), internCount: Number(pd.internCount) || 0,
    crewDuty: pd.crewDuty || {}, rosterReliable: !!pd.rosterReliable, uncertain: pd.uncertain || '', swaps: [],
    dateLabel: pd.dateLabel || bp.dateLabel || '', targetISO: String(pd._targetISO || ''),
    at: Number(pd._at) || Number(bp.at) || 0, boardAt: Number(bp.at) || 0, articleId: String(bp.articleId || ''),
    partArticleId: String(pd._articleId || bp.articleId || ''),
    adminCorrected: pd._adminCorrected || null,
    syncSig: `${bp.at || ''}|${corrAt}`,
    freshAt: Math.max(Number(corrAt) || 0, Number(pd._at) || 0, Number(bp.at) || 0),
    article: art, image: bp.image || '', latestImage: '', url: bp.url || '', subject: bp.subject || '',
    gridFlaw: (pd._gridFlaw && pd._gridFlaw.text) || '',
  };
}

// 3부 — lastboard. live=대시보드와 같은 최신본, snapshot=판독 그 순간의 기록(글 요약처럼 '그 글이 말한 것'이 필요할 때).
function fromLastboard(lb, snapshot) {
  if (!lb || !lb.rawVerdict) return null;
  const v = snapshot ? lb.rawVerdict : (effectivePart3Verdict(lb) || {});
  if (!Array.isArray(v.part3Roster)) return null;
  const corrAt = (v._adminCorrected && v._adminCorrected.at) || '';
  const art = lb.article || {};
  const dateLabel = v.dateLabel || lb.dateLabel || '';
  return {
    part: '3', roster: v.part3Roster, teeGrid: arr(v.teeGrid), teeTimes: arr(v.teeTimes),
    teamCount: Number(v.teamCount) || 0, cutoffPosition: Number(v.cutoffPosition) || null,
    cutLine: Number(v.cutLine) || 0, cut: Number(v.cutLine || v.cutoffPosition) || 0,
    cutoffName: v.cutoffName || '', internTees: arr(v.internTees), internCount: Number(v.internCount) || 0,
    crewDuty: v.crewDuty || {}, rosterReliable: !!v.rosterReliable, uncertain: v._uncertain || '', swaps: arr(v._swaps),
    dateLabel, targetISO: labelToISO(dateLabel) || '',
    at: Number(lb.at) || 0, boardAt: Number(lb.at) || 0, articleId: String((!snapshot && v._effArticleId) || lb.id || ''),
    partArticleId: String(lb.id || ''),
    adminCorrected: v._adminCorrected || null,
    syncSig: `${(!snapshot && v._t1Sig) || ''}|${corrAt}`,
    freshAt: Math.max(Number(corrAt) || 0, Number(lb.at) || 0),
    article: art, image: (Array.isArray(art.images) && art.images[0]) || lb.latestImage || '',
    latestImage: lb.latestImage || '', url: art.url || '', subject: art.subject || '',
    gridFlaw: (v._gridFlaw && v._gridFlaw.text) || '',
  };
}

// 한 부. opts.snapshot: 3부를 '판독 순간 기록'으로(1·2부는 저장소가 곧 기록이라 같다).
//  raw: '○○님까지' 공지를 얹기 전 사진 그대로(검수 화면 — 사람이 고치는 판). snapshot 도 사진 그대로다.
export function readPart(part, { snapshot = false, raw = false, store = null, lastboard = null } = {}) {
  const p = String(part);
  try {
    const source = p === '3' ? lastboard || loadJSON('lastboard.json', null) : store || loadBoardPartsStore();
    const b = p === '3' ? fromLastboard(source, snapshot) : fromStore(p, source);
    if (!b || snapshot || raw) return b;
    const v = p === '3' ? b : withUntil(b, b.targetISO, p);
    const current = v === b ? b : { ...v, cut: v.cutoffPosition };
    // V8 only supplies empty clock labels. Never update identity, teeGrid, cut or alerts.
    try {
      const original = p === '3' ? source.rawVerdict : source.parts[p];
      if (original.locked || original.adminCorrected || original._adminCorrected ||
          original._gridFlaw || original._headerDate || original._uncertain) return current;
      const rule = loadPolicy()?.[p];
      if (!rule || internTeesFor(b.targetISO.replaceAll('-', ''), b.internTees, p).length) return current;
      // Validate the photographed grid before any later "until" notice.
      // The notice (including ambiguous alternatives) always wins over the raw grid.
      const verified = projectBoard(b, rule, withBoardTimes([b])[0].teeSlots);
      if (verified === b) return current;
      if (current.teeGrid.some(t => [t.time,t.alt?.time].some(time =>
          time && !verified.teeTimes.includes(String(time).padStart(5,'0'))))) return current;
      return { ...current, teeTimes: verified.teeTimes };
    } catch { return current; }
  } catch (e) { console.error(`[배치표 읽기 ${p}부 오류]`, e.message); return null; }
}

// 세 부 전부 — 있는 부만 담는다. 파일은 한 번씩만 읽는다.
export function readParts(opts = {}) {
  const store = opts.store || loadBoardPartsStore();
  const lastboard = opts.lastboard || loadJSON('lastboard.json', null);
  const out = {};
  for (const p of ['1', '2', '3']) {
    const b = readPart(p, { ...opts, store, lastboard });
    if (b) out[p] = b;
  }
  return out;
}
