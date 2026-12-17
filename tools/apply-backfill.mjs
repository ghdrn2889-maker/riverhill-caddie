// 근태 신청 게시판을 거슬러 읽어 data/apply-posts.json 을 채운다(한 번 돌리는 도구).
//  node --env-file=.env tools/apply-backfill.mjs [쪽수=6]   — 한 쪽 50글, 쪽 사이 1.5초 쉼
import { fetchLatestArticles } from '../src/naverCafe.mjs';
import { recordApplyPosts, APPLY_MENU } from '../src/applyposts.mjs';
const pages = Number(process.argv[2]) || 6;
let total = 0;
for (let p = 1; p <= pages; p++) {
  const a = await fetchLatestArticles(50, { menuId: APPLY_MENU(), page: p });
  if (!a.length) break;
  const n = recordApplyPosts(a);
  total += n;
  const t = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(5, 16);
  console.log(`${p}쪽 ${a.length}글 (${t(a[a.length - 1].ts)} ~ ${t(a[0].ts)}) 새로 ${n}`);
  await new Promise((r) => setTimeout(r, 1500));
}
console.log('합계', total);
