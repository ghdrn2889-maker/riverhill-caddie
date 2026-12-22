import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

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
