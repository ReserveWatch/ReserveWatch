// HTTP routes for the XRPL lending amendment vote status and history. Free, keyless, read only.
import type express from 'express';
import { amendmentsForPage } from './amendments.js';
import { amendmentStatusPayload, cachedVotes, historyCsv, historyWithLive, ledgerUrl } from './votes.js';

const NOTICE = 'Public ledger readings, not investment advice. The XRPL lending amendments are not enabled and no activation date exists.';

export function registerVoteRoutes(app: express.Express, dataDir: string | null) {
  app.get('/api/amendments', (_q, r) => {
    r.set('Cache-Control', 'public, max-age=60').json(amendmentStatusPayload(cachedVotes(dataDir), amendmentsForPage(dataDir)));
  });
  app.get('/api/amendments/history.json', (_q, r) => {
    const rows = historyWithLive(amendmentsForPage(dataDir));
    r.set('Cache-Control', 'public, max-age=300').json({
      disclaimer: NOTICE,
      canonicalUrl: 'https://thereservewatch.com/vaults#history',
      history: rows.map(h => ({ amendment: h.amendment, event: h.event, ledgerIndex: h.ledgerIndex > 0 ? h.ledgerIndex : null, closeTimeUtc: h.closeTimeUtc, enableAmendmentTxHash: h.txHash, ledgerUrl: ledgerUrl(h.ledgerIndex) || null, recordedFromLiveFeature: h.unrecorded, note: h.note ?? null })),
    });
  });
  app.get('/api/amendments/history.csv', (_q, r) => {
    r.set('Cache-Control', 'public, max-age=300')
      .set('Content-Disposition', 'attachment; filename="xrpl-lending-amendment-history.csv"')
      .type('text/csv; charset=utf-8')
      .send(historyCsv(historyWithLive(amendmentsForPage(dataDir))));
  });
}
