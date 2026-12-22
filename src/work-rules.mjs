import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { advise, agentEnabled } from './didi-counsel.mjs';

// Explicitly pin the edition. Later, unreviewed snapshots may change page order.
const edition = '31101-20261222-153620';
const stamp = 1797921380490;
const base = '/api/work-rules/31101';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const indexDigest = 'a3ba89201c133696760e485ff334eba47ec11d723e438cca30f25ad9795d7bb5';

export function registerWorkRules(app, {dataDir, requireAuth, latestSnapshot}) {
  const archive = join(dataDir, 'rules-archive', edition);
  async function readIndex() {
    const bytes = await readFile(join(dataDir, 'reader-' + edition + '.json'));
    if (sha(bytes) !== indexDigest) throw Error('Unrecognized work rules index');
    const index = JSON.parse(bytes);
    if (index.edition !== stamp || index.hashes.length !== 12) throw Error('Unexpected edition');
    return index;
  }
  function members(req, res, next) {
    res.set({'Cache-Control':'private, no-store','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'});
    if (req.user?.status !== 'active' || req.user.role === 'tester') return res.sendStatus(403);
    next();
  }
  const agent='/api/didi/rules-agent';
  app.get(agent,requireAuth,members,(_req,res)=>res.json({enabled:agentEnabled()}));
  app.post(agent,requireAuth,members,async(req,res)=>{
    if(!req.is('application/json')||req.get('sec-fetch-site')==='cross-site')return res.sendStatus(400);
    const {question,topics,facts,local}=req.body||{};
    if(typeof question!=='string'||!question.trim()||question.length>240||
      (facts!==undefined&&(!Array.isArray(facts)||facts.length>8||facts.some(t=>typeof t!=='string'||t.length>24)))||
      (topics!==undefined&&(!Array.isArray(topics)||topics.length>6||topics.some(t=>typeof t!=='string'||t.length>24))))return res.sendStatus(400);
    if(!agentEnabled())return res.status(410).json({answer:'수칙 상담을 중지했어요. 일반 디디를 이용해 주세요.'});
    try{
      const index=await readIndex();
      if(latestSnapshot('31101')?.dir!==edition)return res.json({answer:'공지 보관본이 달라져 해석을 보류했어요. 근무 수칙에서 최신 공지를 확인해 주세요.',context:{topics:[]}});
      const reply=await advise({index,question,previous:{topics,facts},id:req.user.id,local:local===true});
      if(!agentEnabled())return res.status(410).json({answer:'수칙 상담을 중지했어요.'});
      if(latestSnapshot('31101')?.dir!==edition)return res.json({answer:'답변 중 공지가 변경됐어요. 최신 공지를 확인해 주세요.'});
      res.json(reply);
    }catch{res.status(503).json({answer:'수칙 자료를 확인할 수 없어 답변을 보류했어요. 잠시 후 다시 시도해 주세요.'});}
  });
  app.get(base, requireAuth, members, async (req, res) => {
    try {
      const index = await readIndex();
      const current = latestSnapshot('31101');
      res.json({chapters:index.chapters, changed:current?.dir !== edition});
    } catch { res.sendStatus(503); }
  });
  app.get(base + '/page/:page', requireAuth, members, async (req, res) => {
    const page = req.params.page;
    if (!/^(?:[1-9]|1[0-2])$/.test(page)) return res.sendStatus(404);
    try {
      const index = await readIndex();
      const bytes = await readFile(join(archive, page.padStart(2, '0') + '.jpg'));
      if (sha(bytes) !== index.hashes[Number(page)-1]) return res.sendStatus(503);
      res.type('image/jpeg').send(bytes);
    } catch { res.sendStatus(503); }
  });
}
