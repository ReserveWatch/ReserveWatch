// HTTP routes for the XRPL lending amendment vote status and history. Free, keyless, read only.
import type express from 'express';
import { amendmentsForPage } from './amendments.js';
import { amendmentStateDisclaimer, amendmentStatusPayload, cachedVotes, historyCsv, historyWithLive, ledgerUrl } from './votes.js';
import { dailyVotesCsv, loadDailyVotes } from './daily-votes.js';
import { cachedValidators } from './validators.js';
import { cachedRelated, trackedVoteNames } from './related.js';

function notice(dataDir: string | null): string {
  return amendmentStateDisclaimer(amendmentsForPage(dataDir));
}

export function registerVoteRoutes(app: express.Express, dataDir: string | null) {
  app.get('/api/amendments', (_q, r) => {
    r.set('Cache-Control', 'public, max-age=60').json(amendmentStatusPayload(cachedVotes(dataDir), amendmentsForPage(dataDir)));
  });
  app.get('/api/amendments/history.json', (_q, r) => {
    const rows = historyWithLive(amendmentsForPage(dataDir));
    r.set('Cache-Control', 'public, max-age=300').json({
      disclaimer: notice(dataDir),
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
  app.get('/api/amendments/daily-votes', (_q, r) => {
    const file = loadDailyVotes(dataDir);
    r.set('Cache-Control', 'public, max-age=300').json({
      disclaimer: notice(dataDir),
      canonicalUrl: 'https://thereservewatch.com/vaults#daily-votes',
      recordingStarted: file.recordingStarted,
      updatedAt: file.updatedAt,
      note: file.points.length ? 'Each row is a recorded reading. Days without a reading are omitted. Nothing is backfilled.' : 'No daily vote reading has been recorded yet.',
      points: file.points,
    });
  });
  app.get('/api/amendments/votes.csv', (_q, r) => {
    r.set('Cache-Control', 'public, max-age=300')
      .set('Content-Disposition', 'attachment; filename="xrpl-amendment-daily-votes.csv"')
      .type('text/csv; charset=utf-8')
      .send(dailyVotesCsv(loadDailyVotes(dataDir)));
  });
  app.get('/api/amendments/validators', (_q, r) => {
    const reading = cachedValidators();
    if (reading.origin !== 'live') {
      r.status(503).set('Cache-Control', 'no-store').json({
        disclaimer: notice(dataDir),
        available: false,
        error: 'The validator vote table is unavailable. The public XRPScan validator registry did not answer, or UNL membership could not be determined.',
      });
      return;
    }
    r.set('Cache-Control', 'public, max-age=60').json({
      disclaimer: notice(dataDir),
      available: true,
      asOf: reading.asOf,
      source: reading.source,
      amendments: reading.amendments,
      yesCounts: reading.yesCounts,
      validators: reading.rows,
      note: 'These are the UNL-listed validators whose votes make up the tally. A validator is included when XRPScan lists it on unl.xrplf.org or vl.ripple.com.',
      tracked: trackedVoteNames(cachedRelated(dataDir)),
    });
  });
}
