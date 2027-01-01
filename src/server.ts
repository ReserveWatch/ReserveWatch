import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runSnapshot, LOW_LIQ_USD, PEG_WARN_PCT, PEG_CRIT_PCT, CONC_WARN_PCT, MAX_SPREAD_PCT, type Snapshot, type TokenReport, type Severity } from './monitor.js';
import { processAlerts, readAlerts } from './alerts.js';
import { endpointList } from './xrplClient.js';
import { isTransient } from './xrplClient.js';
import { TOKENS, COMMODITY_META, commodityMeta } from './config/tokens.js';
import { CLASS_PAGES, GROUPS, type ClassPage } from './content/commodities.js';
import { SNAPSHOTS, type WeeklySnapshot, type SnapToken } from './content/snapshots.js';
import { BRIEFS, HOW_TO_ADD, type Brief } from './content/briefs.js';
import { LEARN_GUIDES, CLAWBACK_FAQ, LEARN_REVIEWED_ISO, LEARN_REVIEWED_LINE, type LearnGuide, type LearnCtx } from './content/learn.js';
import { answerTableHtml, LEARN_DEC16_LINE, STELLAR_GOLD_LIST_SLUG, XRPL_GOLD_SLUG, XRPL_SILVER_SLUG, type LiveAnswer } from './content/learn-dec16.js';
import { XRPL_GOLD_LIST_SLUG, xrplGoldListTableHtml } from './content/learn-dec23.js';
import './content/learn-dec30.js';
import { seoHead, robotsTxt, sitemapXml, llmsTxt, orgLd, orgRef, websiteLd, datasetLd, breadcrumbLd, faqPageLd, tokenThingLd, snapshotsDatasetLd, classPublicPath, DEFAULT_DESCRIPTION, TAGLINE, SITE_URL, OG_IMAGE_PATH, type SeoMeta } from './seo.js';
import { llmsFullTxt, type LlmsPage } from './llms-full.js';
import { presentFromReport, PRESENTATION_MODEL, type PresentItem, type PresentTone } from './presentation.js';
import { renderCardShell, renderDetailLead, renderHomeCard, renderLeadShell } from './face.js';
import { activityPlain, industryTotal, isoWeek, loadActivities, pctLabel, rememberWeek, unknownActivity, VOLUME_METHOD, VOLUME_SOURCE, type VolumeWeek } from './volume.js';
import { stateAnswer, summarizeState, type StateToken } from './state.js';
import { BADGE_HEIGHT, BADGE_PAGE_DESCRIPTION, BADGE_PAGE_PATH, BADGE_PAGE_TITLE, BADGE_WIDTH, badgeEmbed, badgePageBody, factBadgeSvg, type BadgeListRow } from './badge.js';
import { LEDGER_NAME, dayBodyHtml, dayDescription, dayPath, dayTitle, neighbourDays, pointForDay, pointFromDailyReading, tokenDayRecord, tokenDaySha256, tokenDaySig, tokenDayText, validDay, type DayTokenInfo } from './cite-day.js';
import { attestationFor } from './content/attestations.js';
import { clipAtWord, dayNeighbors, describeHeadlines, latestNews, loadNews, newsAnchor, newsByLedger, newsByTag, newsDayTitle, newsDays, newsItemPath, newsLongDay, newsMonDay, newsMonths, newsRss, newsTagTitle, newsText, newsWeek, newsWeekTitle, NEWS_ARCHIVE_TITLE, NEWS_INDEX_TITLE, NEWS_LEDGERS, NEWS_TAGS, snapshotPath, weekItems, type NewsFile, type NewsItem, type NewsLedger, type NewsTag } from './content/news.js';
import { CHAIN_TOKENS, chainTokenById, chainTokenTitle, chainTokensByClass, type ChainToken } from './ledgers/registry.js';
import { readChainLedgers, CHAIN_PEG_LIQ_USD, SOLANA_ENDPOINT, HORIZON_ENDPOINT, SOROBAN_ENDPOINT, type ChainReading } from './ledgers/read.js';
import { placeholderChainReading, presentFromChain, stellarDepthSentence } from './ledgers/present.js';
import { CLAIMABLE_EXPLANATION, SOLANA_VOLUME_METHOD, STELLAR_VOLUME_METHOD, separateLedgers, type LedgerMarketActivity, type TokenMarketActivity } from './ledgers/markets.js';
import { claimableFor, claimableList, configureSolanaVolumeDir, refreshChainMarkets, solanaActivity, solanaLedgerActivity, stellarActivity, stellarLedgerActivity, type ChainMarketFact } from './ledgers/market-cache.js';
import type { ClaimableReading } from './ledgers/stellar-markets.js';
import { fmtNum, troyOz } from './ledgers/parse.js';
import { eventsRss, historySection, readEvents, readingFromChain, readingFromXrpl, recordHistory, supplyThreshold, tokenHistory } from './history.js';
import { ATTESTATION_CHECKED, ATTESTATION_DISCLAIMER, COVERAGE_RULE, NEXT_REPORT_RULE, presentAttestation, presentAttestations, presentRegistryOnly, PUBLIC_RECORD_DISCLAIMER, REPORT_GRACE_DAYS, setAttestationSupplyLookup } from './content/attestations.js';
import { CORRECTIONS_PATH, correctionsNewestFirst } from './content/corrections.js';
import { CALENDAR_API_PATH, CALENDAR_DESCRIPTION, CALENDAR_H1, CALENDAR_ICS_PATH, CALENDAR_PATH, CALENDAR_TITLE, calendarBodyHtml, calendarData, calendarIcs, registryOnlyTableHtml } from './content/attestation-calendar.js';
import { ETH_TOKENS, ethTokenById, readEthereumLedger, ethereumEndpoints, type EthReading } from './ledgers/ethereum.js';
import { KINESIS_TOKENS, emptyKinesisReading, kinesisSupplyText, kinesisTokenById, readKinesisLedger, type KinesisReading } from './ledgers/kinesis.js';
import { feedText, readKinesisReserveFeeds, readPaxgyFeed, type ReserveFeedReading } from './ledgers/reserve-feeds.js';
import { currentReportSlug, reportPath } from './content/issuer-report-archive.js';
import { evidenceFor } from './content/evidence-details.js';
import { REPORTS_ARCHIVE_PATH, reportArchiveIndexPage, reportArchiveLinksHtml, reportArchivePage } from './issuer-report-pages.js';
import { bridgeLockAmount, bridgeLockHtml } from './bridge-lock.js';
import { ETHEREUM_LEDGER_PATH, ethereumBoardCard, ethereumVolumeMarket, ethLedgerPage, ethTokenPage, publicEth, type PageParts } from './ethereum-pages.js';
import { attestationBlock, attestationsOverviewHtml, cardEvidenceHtml, chainExplorers, chainFlags, citeSummary, dgldCustodianNoteHtml, evidenceRowHtml, xrplExplorers, xrplFlags } from './evidence.js';
import { EMBED_HOWTO_DESCRIPTION, EMBED_HOWTO_TITLE, EMBED_PATH, embedDocument, embedFoldHtml, embedHowToBody, embedHowToJsonLd, embedPath, embedTitle, type EmbedReading } from './embed.js';
import { commodityEscrowRows, escrowPayload, escrowTableHtml, readAllowTrustLineLocking, rlusdEscrowRow, RLUSD_ISSUER } from './escrow.js';
import { handleMcpMessage, wantsEventStream, type McpContext } from './mcp.js';
import { aiCatalogDocument, mcpDiscoveryDocument, mcpServerCard } from './mcp-discovery.js';
import { openApiDocument } from './openapi.js';
import { sparkSection } from './sparklines.js';
import { classDailyTrendSection, dailyFromChain, dailyFromEth, dailyFromKinesis, dailyFromXrpl, dailyHistory, dailyHistoryPayload, dailyTrendSection, recordDailyLog, type ClassTrendToken, type DailyLedger } from './daily-log.js';
import { isTestNetwork, vaultsConfig, type VaultsSnapshot } from './vaults/read.js';
import { PLANNED_CHAINS, xrplAdapter } from './vaults/adapter.js';
import { brokerDetailPage, brokerPath, chainTabs, homeTile, plannedChainPage, methodNote, overviewPage, parseOverviewQuery, snapshotsIndexPage, vaultsMethodPage, tokenVaultLine, vaultDetailPage, vaultPath, vaultsPlain, VAULT_FAQ, VAULTS_PATH, OVERVIEW_DESCRIPTION, OVERVIEW_H1, type Rendered, type VaultsCtx } from './vaults/pages.js';
import { type AssetRef } from './vaults/parse.js';
import { DATE_RE, listDaily, publishDaily, readDaily, readDailySig, readingHash, signMissingDaily } from './vaults/snapshots.js';
import { NEUTRALITY, VAULTS_METHOD_PATH, VAULTS_METHOD_VERSION } from './vaults/method.js';
import { licencePageVaultsHtml, scopeLineHtml, CC_BY_URL } from './vaults/licence.js';
import { brokerPayload, calendarPayload, loansPayload, overviewPayload, snapshotsListPayload, vaultPayload, type VaultsDataCtx } from './vaults/tools.js';
import { clientIp, rateLimiter, RATE_LIMIT_PER_MIN } from './ratelimit.js';
import { paidLimitChoice } from './paid/access.js';
import { paidSurfacePath, paidTierEnabled } from './paid/config.js';
import { deliverChangeAlerts, deliverVaultStatuses } from './paid/dispatch.js';
import { mountPaidRoutes, paidTermsBlock } from './paid/routes.js';
import { developersPage, DEVELOPERS_PATH } from './developers.js';
import { amendmentsForPage, refreshAmendments, cachedAmendments } from './vaults/amendments.js';
import { cachedVotes, refreshVotes } from './vaults/votes.js';
import { cachedRelated, refreshRelated } from './vaults/related.js';
import { loadDailyVotes, recordDailyVotes } from './vaults/daily-votes.js';
import { cachedValidators, refreshValidators } from './vaults/validators.js';
import { cachedMajorityScan, refreshMajorityScan, useMajorityScanDir } from './vaults/majority-scan.js';
import { registerVoteRoutes } from './vaults/votes-routes.js';
import { statusHomeTile, vaultsStatusPage, STATUS_FAQ, LEARN_LOANS_PATH } from './vaults/status.js';
import { SNAPSHOT_KEY_PATH, snapshotPublicKeyDocument, signingKeyFromEnv } from './signing.js';
import { weeklySnapshotOf, weeklySnapshotSha256, weeklySnapshotSig, weeklySnapshotText } from './weekly-snapshots.js';
import { chainBlocksHtml, ledgerReadingLine, snapshotIndexClause, snapshotLedgerIntro } from './snapshot-build.js';
import { COMPARE_PATH, COMPARE_H1, comparePageModel, compareTableHtml, compareArticleHtml } from './content/compare-paxg-xaut.js';
import { LEARN_ATTESTATION_PATH, LEARN_ATTESTATION_SLUG, registryTableHtml, learnAttestationBody, learnAttestationJsonLd } from './content/learn-attestation.js';
import { tokenProductFaqs, attestationsFaqs, faqBlockHtml, compareFaqs, learnAttestationFaqs } from './content/token-faqs.js';
import { numbersDifferFaq, numbersDifferHtml, type NumbersDifferLive } from './content/numbers-differ.js';
import { goldProductOf } from './content/attestation-fields.js';
import { listReports, loadReport, reportPageModel, reportsIndexHtml, reportCsv, reportJsonPayload, REPORTS_PATH, REPORTS_INDEX_TITLE, REPORTS_INDEX_DESCRIPTION } from './content/reports.js';
import { alternatePaths, alternatePathsFor, hasLocaleRoute, isLocale, localizedHref, localizedPath, newsDayHasLocale, stripLocale, type Locale, type TranslatedPath } from './i18n/locales.js';
import { msg } from './i18n/messages.js';
import { languageSwitcher, legalEnglishNote, localeSectionNav, attestationsLocaleIntro, compareLocaleIntro, learnLocaleProse, disclaimersHtml, translatedStateAnswer, volumeDepthPhrases } from './i18n/pages.js';
import { fill, formatCount, formatPct, formatReadingEt, formatUsd, formatWhen, legacyStatusWord, metalOunce, ui } from './i18n/ui.js';
import { aboutHtml, applyLabels, faqItems, methodologyHtml, pageNotice, type ProseLocale } from './i18n/reference.js';
import { localeBriefCopy, localeCommodityCopy, localeLearnCopy, localeLedgerCopy, localeNewsLedgerCopy, localeNewsTagCopy, localeNewsWeekCopy, localeSnapshotCopy } from './i18n/page-titles.js';
import { analyticsAuthorized, analyticsReport, BEACON_SNIPPET, beaconSameOrigin, flushAnalytics, noteConfirmedView, noteEngagement, notePageView, parseBeaconBody, parseDays, presentedToken, selfOptOut, useAnalyticsDir } from './analytics.js';
import { hubLinks, directoryRows } from './directory.js';
import { historyCue, readingFactHtml, usdVolumeKind, type ReadingFact } from './token-facts.js';
import { homeSummaryHtml, kinesisHubHtml, type HomeSummaryInput } from './content/home-summary.js';
import { issuerTermsTableHtml } from './content/issuer-terms.js';
import { GENIUS_ACT_API_PATH, GENIUS_ACT_CSV_PATH, GENIUS_ACT_PATH } from './content/genius-act.js';
import { learnFiguresHtml } from './content/learn-figures.js';
import { geniusActCsv, geniusActHubPage, geniusActIssuerPage, geniusActIssuerPayload, geniusActPayload } from './genius-act.js';
const PORT = Number(process.env.PORT || 3000);
const POLL_SEC = Number(process.env.POLL_INTERVAL_SEC || 300);
const DATA_DIR = process.env.DATA_DIR || path.resolve('data');
useMajorityScanDir(DATA_DIR);
useAnalyticsDir(DATA_DIR);
// Last Solana volume reading. Loaded for page renders. Fetches happen on the poll schedule, not on a page request.
configureSolanaVolumeDir(DATA_DIR);
// Static brand assets (logo, favicons). Resolved relative to this file so it works from src/ (tsx) and dist/ (node).
const CONTACT_EMAIL = process.env.CONTACT_EMAIL || 'josh@thereservewatch.com';
const SITE_NAME = 'ReserveWatch';
const LEGAL_UPDATED = 'November 22, 2026';
const LEGAL_UPDATED_ISO = '2026-11-22';
/** Explanatory copy for the comparison menu (methodology, FAQ, about). Legal pages that did not change keep LEGAL_UPDATED. */
const COMPARE_UPDATED = 'November 6, 2026';
const COMPARE_UPDATED_ISO = '2026-11-06';
// Page views are counted by the first-party beacon only. No third-party analytics.
const PUBLIC_DIR = fileURLToPath(new URL('../public', import.meta.url));

let snap: Snapshot | null = null;
let chainReadings: ChainReading[] = [];
let ethReadings: EthReading[] = [];
let kinesisReadings: KinesisReading[] = [];
/** Known Kinesis ids stay listed before the background read. A missing figure is Not measured, never 0. */
function kinesisReadingOrEmpty(id: string): KinesisReading | undefined {
  const token = kinesisTokenById(id);
  if (!token) return undefined;
  return kinesisReadings.find(row => row.id === token.id) ?? emptyKinesisReading(token);
}
function kinesisPublicRows(): KinesisReading[] {
  return KINESIS_TOKENS.map(token => kinesisReadingOrEmpty(token.id)!);
}
let reserveFeeds: ReserveFeedReading[] = [];
const ETH_REFRESH_MS = Math.max(60, Number(process.env.ETHEREUM_REFRESH_SEC) || 600) * 1000;
async function refreshEthereum(): Promise<void> {
  try {
    ethReadings = await readEthereumLedger();
    recordDailyFromLive({ ethereum: ethReadings });
  } catch (e) { console.error('[ethereum] read failed', e); }
  try {
    kinesisReadings = await readKinesisLedger();
    recordDailyFromLive({ kinesis: kinesisReadings });
  } catch (e) { console.error('[kinesis] read failed', e); }
  try {
    reserveFeeds = [...await readKinesisReserveFeeds(), await readPaxgyFeed()];
  } catch (e) { console.error('[reserve-feed] read failed', e); }
}

function recordDailyFromLive(parts: { xrpl?: TokenReport[]; chain?: ChainReading[]; ethereum?: EthReading[]; kinesis?: KinesisReading[] } = {}): void {
  try {
    const readings = [
      ...(parts.xrpl ?? []).map(dailyFromXrpl),
      ...(parts.chain ?? []).map(dailyFromChain),
      ...(parts.ethereum ?? []).filter(row => row.updatedAt).map(dailyFromEth),
      ...(parts.kinesis ?? []).filter(row => row.updatedAt).map(dailyFromKinesis),
    ];
    if (readings.length) recordDailyLog(readings, { dir: DATA_DIR });
  } catch (e) { console.error('[daily-log] record failed', e); }
}

function classTrendTokens(c: ClassPage): ClassTrendToken[] {
  return [
    ...classTokens(c).map(token => ({ id: token.id, name: token.name, ledger: 'xrpl' as const })),
    ...chainTokensByClass(c.slug).map(token => ({ id: token.id, name: token.name, ledger: token.ledger })),
    ...(c.slug === 'gold' ? ETH_TOKENS.map(token => ({ id: token.id, name: token.name, ledger: 'ethereum' as const })) : []),
  ];
}

function tokenLedgerOf(id: string): DailyLedger | null {
  if (TOKENS.some(token => token.id === id)) return 'xrpl';
  const chain = chainTokenById(id);
  if (chain) return chain.ledger;
  if (ethTokenById(id)) return 'ethereum';
  if (kinesisTokenById(id)) return 'kinesis';
  return null;
}
// Report-coverage facts compare an issuer's per-network count with the same network's live supply.
setAttestationSupplyLookup(tokenId => {
  const eth = ethReadings.find(row => row.id === tokenId);
  if (eth) return { supply: eth.supply, asOf: eth.supply == null ? null : eth.updatedAt };
  const chain = chainReadings.find(row => row.id === tokenId);
  if (chain) return { supply: chain.supply, asOf: chain.supply == null ? null : chain.updatedAt };
  const kinesis = kinesisReadings.find(row => row.id === tokenId);
  if (kinesis) return { supply: kinesis.supply, asOf: kinesis.supply == null ? null : (kinesis.recordDate ?? kinesis.updatedAt) };
  return null;
});
const pageFrom = (parts: PageParts) => page({ title: parts.title, description: parts.description, path: parts.path, jsonLd: parts.jsonLd, body: parts.body });
let rlusdLock: { value: boolean | null; error?: string } | null = null;
let lastError: string | null = null;
let running = false;
let lastManualRefresh = 0;

// ---------- Vault reserves (XRPL lending vaults, XLS-65 / XLS-66). Off unless VAULTS_NETWORK is set. ----------
const VAULTS = vaultsConfig();
const XRPL_VAULTS = xrplAdapter(VAULTS);
let vaultsSnap: VaultsSnapshot | null = XRPL_VAULTS?.loadCached(DATA_DIR) ?? null;
/** Planned-chain tabs ('Not measured yet') are hidden unless VAULTS_SHOW_PLANNED=1. */
const VAULTS_SHOW_PLANNED = process.env.VAULTS_SHOW_PLANNED === '1';
let vaultsError: string | null = null;
let vaultsBusy = false;
let vaultsSha: string | null = vaultsSnap ? readingHash(vaultsSnap) : null;
/** Mainnet only: nav item, homepage tile, sitemap, llms, token-page links, and indexing. */
const vaultsPublic = () => VAULTS.network === 'mainnet';
function vaultsStatusExtras() {
  cachedMajorityScan(DATA_DIR);
  return {
    related: cachedRelated(DATA_DIR),
    daily: loadDailyVotes(DATA_DIR),
    validators: cachedValidators(),
    scan: cachedMajorityScan(DATA_DIR),
  };
}
async function refreshVoteSurfaces() {
  const votes = await refreshVotes(DATA_DIR);
  const related = await refreshRelated(DATA_DIR);
  const counts = [
    ...(votes.origin === 'live' ? votes.counts : []),
    ...(related.origin === 'live' ? related.amendments.filter(a => !a.development).map(a => a.votes) : []),
  ];
  if (counts.length) recordDailyVotes(counts, { dir: DATA_DIR });
  await refreshValidators(related);
}
/** Nav and homepage tile also show in a local test-network demo with VAULTS_PREVIEW_CHROME=1. */
const vaultsChrome = () => vaultsPublic() || (!!VAULTS.network && VAULTS.previewChrome);
/** Nav and footer: the pre-launch status page is public while the section is off; test networks stay hidden. */
const vaultsNav = () => vaultsChrome() || !VAULTS.network;
async function refreshVaults() {
  if (!VAULTS.network || vaultsBusy) return;
  vaultsBusy = true;
  try {
    vaultsSnap = await XRPL_VAULTS!.read(DATA_DIR); vaultsError = null;
    vaultsSha = readingHash(vaultsSnap);
    try { publishDaily(DATA_DIR, vaultsSnap); } catch (e) { console.warn('[vaults] daily snapshot', (e as Error).message); }
    if (paidTierEnabled()) {
      const rows = vaultsSnap.loans.map(loan => ({ id: loan.id, status: loan.status }));
      void deliverVaultStatuses(rows, DATA_DIR).catch(err => console.warn('[paid]', (err as Error).message));
    }
  }
  catch (e) { vaultsError = (e as Error).message; console.warn('[vaults]', vaultsError); }
  finally { vaultsBusy = false; }
}

// Serve the last saved snapshot immediately on boot (marked by its own updatedAt) instead of a blank page.
try { snap = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'latest.json'), 'utf8')); console.log(`[server] loaded cached snapshot from ${snap?.updatedAt}`); } catch { /* none yet */ }
if (snap?.tokens?.length) recordDailyFromLive({ xrpl: snap.tokens });

async function refresh() {
  if (running) return; running = true;
  let freshXrpl: TokenReport[] = [];
  try {
    const s = await runSnapshot();
    if (!s.tokens.length) throw new Error('snapshot returned no tokens (XRPL endpoints unreachable?)');
    // If a token's issuer could not be read because of rate limits/timeouts, keep its last good reading (marked stale).
    const prev = snap;
    s.tokens = s.tokens.map(t => {
      const failed = (t.errors ?? []).some(e => e.startsWith('account_info:') && isTransient(e));
      const old = prev?.tokens.find(x => x.id === t.id && !(x.errors ?? []).some(e => e.startsWith('account_info:')));
      return failed && old ? { ...old, errors: [...(old.errors ?? []), `stale: kept reading from ${prev!.updatedAt} (${t.errors.join('; ')})`] } : t;
    });
    snap = s; lastError = null;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(path.join(DATA_DIR, 'latest.json'), JSON.stringify(s, null, 2));
    await processAlerts(s);
    console.log(`[monitor] snapshot ok: ${s.tokens.map(t => `${t.id}=${t.status}`).join(' ')} (${s.durationMs}ms)`);
    void attachVolume(false);
    freshXrpl = s.tokens;
  } catch (e) { lastError = (e as Error).message; console.error('[monitor] snapshot failed', e); }
  let freshChain: ChainReading[] | null = null;
  try { chainReadings = await readChainLedgers(); freshChain = chainReadings; }
  catch (e) { console.error('[ledgers] read failed', e); }
  finally { running = false; }
  // Solana volume is read here, on the poll, and from POST /api/refresh. A page GET only reads the cache.
  void refreshChainMarkets(chainMarketFacts(), false).catch(e => console.error('[markets] read failed', e));
  try { rlusdLock = await readAllowTrustLineLocking(RLUSD_ISSUER); }
  catch { rlusdLock = { value: null, error: 'RPC unavailable' }; }
  try {
    const readings = [...freshXrpl.map(readingFromXrpl), ...(freshChain ?? []).map(readingFromChain)];
    if (readings.length) {
      const events = recordHistory(readings, { dir: DATA_DIR });
      if (paidTierEnabled()) void deliverChangeAlerts(events, DATA_DIR).catch(err => console.warn('[paid]', (err as Error).message));
    }
  } catch (e) { console.error('[history] record failed', e); }
  recordDailyFromLive({ xrpl: freshXrpl, chain: freshChain ?? undefined, ethereum: ethReadings });
}

let volumeBusy = false;
let volumeAt = 0;
const VOLUME_TTL_MS = 20 * 60 * 1000;
const volumeWeeksPath = () => path.join(DATA_DIR, 'volume-weeks.json');
function readVolumeWeeks(): VolumeWeek[] {
  try { const rows = JSON.parse(fs.readFileSync(volumeWeeksPath(), 'utf8')); return Array.isArray(rows) ? rows : []; } catch { return []; }
}
/** Rolling 7-day volume. Cached so the 5-minute ledger poll does not re-read every exchange list. */
async function attachVolume(force: boolean) {
  if (!snap || volumeBusy) return;
  if (!force && Date.now() - volumeAt < VOLUME_TTL_MS && snap.marketActivity) return;
  const target = snap;
  volumeBusy = true;
  try {
    const { byId } = await loadActivities(target.tokens.map(t => ({
      id: t.id, currency: t.currency, issuer: t.issuer, displayCode: t.displayCode,
      referenceUsdPerToken: t.spot?.usdPerToken ?? null,
    })), target.xrpUsd);
    if (snap !== target) return;
    const rows = snap.tokens.map(t => {
      t.activity = byId[t.id] ?? unknownActivity(t.displayCode, 'No volume reading for this token.');
      return { currency: t.currency, activity: t.activity };
    });
    const asOf = new Date().toISOString();
    let trend = readVolumeWeeks();
    const draft = industryTotal(rows, trend, asOf);
    if (draft.usdTotal != null && draft.tokensUnknown === 0 && draft.tokensUnpriced === 0) {
      trend = rememberWeek(trend, { week: isoWeek(new Date()), asOf, usdTotal: draft.usdTotal, complete: true });
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(volumeWeeksPath(), JSON.stringify(trend, null, 2));
    }
    snap.marketActivity = { ...industryTotal(rows, trend, asOf) };
    volumeAt = Date.now();
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(path.join(DATA_DIR, 'latest.json'), JSON.stringify(snap, null, 2));
    console.log(`[volume] ${snap.marketActivity.usdTotal == null ? 'not measured' : '$' + Math.round(snap.marketActivity.usdTotal)} over ${snap.marketActivity.tokensPriced} priced tokens`);
  } catch (e) { console.error('[volume] failed', e); }
  finally { volumeBusy = false; }
}

// ---------- HTML helpers ----------
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const fmt = (n: number | null | undefined, d = 2) => n == null || !Number.isFinite(n) ? '—' : n.toLocaleString('en-US', { maximumFractionDigits: d });
const usd = (n: number | null | undefined, d = 2) => n == null || !Number.isFinite(n) ? '—' : '$' + fmt(n, d);
const badge = (s: Severity) => `<span class="badge ${s}">${s.toUpperCase()}</span>`;
const acct = (a: string) => `<a href="https://xrpscan.com/account/${esc(a)}" target="_blank" rel="noopener"><code>${esc(a)}</code></a>`;

// ReserveWatch locked brand. Logo file is unchanged. Small gold text uses a darker gold so it stays readable on the paper background; #94801C remains the rule, border, and mark color.
const CSS = `:root{--rw-navy:#0B1F33;--rw-gold:#94801C;--rw-gold-ink:#5C4C0C;--rw-gold-wash:#F7F1E2;--rw-surface:#F3F0E8;--rw-card:#FFFcf8;--rw-text:#14202B;
--rw-muted:#4E5C6A;--rw-border:#E3DACA;--rw-ok:#145C38;--rw-ok-wash:#E6F3EC;--rw-warn:#7A5A10;--rw-critical:#8E2F24;--rw-gap:#3A4654;
--serif:Georgia,"Iowan Old Style",Palatino,"Palatino Linotype",serif;--sans:system-ui,-apple-system,"Segoe UI",sans-serif}
*{box-sizing:border-box}
body{font-family:var(--sans);font-size:17px;line-height:1.5;margin:0;background:var(--rw-surface);color:var(--rw-text);overflow-x:clip}
.skip{position:absolute;left:12px;top:-40px;background:#fff;color:var(--rw-navy);padding:8px 12px;z-index:5;border-radius:8px}
.skip:focus{top:12px}
header{background:#fff;border-bottom:1px solid var(--rw-border)}
header .wrap,main,footer .wrap{max-width:2200px;margin:auto;padding-left:40px;padding-right:40px}
header .wrap{display:flex;align-items:center;justify-content:space-between;gap:8px 18px;padding-top:8px;padding-bottom:8px;flex-wrap:wrap}
header a{color:var(--rw-navy);text-decoration:none}
header .brand{flex:0 0 auto;max-width:100%;line-height:0}
header .brand img{height:96px;width:auto;max-width:100%;display:block}
header .menu-btn{display:none}
header nav.primary{display:flex;flex:1 1 auto;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:4px 14px;min-width:0}
header nav.primary>a,header .more>summary{font-size:.92rem;font-weight:650;color:var(--rw-navy)}
header nav.primary>a:hover,header .more>summary:hover{color:var(--rw-gold-ink)}
header nav.primary>a[aria-current="page"]{color:var(--rw-gold-ink);box-shadow:inset 0 -2px 0 var(--rw-gold)}
header .more{position:relative}
header .more>summary{cursor:pointer;list-style:none;padding:4px 0}
header .more>summary::-webkit-details-marker{display:none}
header .more-panel{position:absolute;right:0;top:calc(100% + 6px);z-index:6;display:flex;flex-direction:column;gap:8px;min-width:12rem;padding:10px 14px;background:var(--rw-card);border:1px solid var(--rw-border);border-radius:12px;box-shadow:0 8px 24px rgba(11,31,51,.08)}
header .more-panel a{font-weight:650}
header .more-panel a[aria-current="page"]{color:var(--rw-gold-ink)}
main{padding-top:36px;padding-bottom:64px}
h1,h2,.token-card h2{font-family:var(--serif);font-weight:500;letter-spacing:-0.02em;color:var(--rw-navy)}
h1{font-size:clamp(2rem,4.4vw,3.15rem);line-height:1.12;margin:0 0 .35em}
h2{font-size:1.55rem;margin:1.4em 0 .4em}
h3{margin:0 0 8px;font-family:var(--sans);font-size:0.72rem;letter-spacing:.14em;text-transform:uppercase;color:var(--rw-gold-ink);font-weight:750}
a{color:var(--rw-navy)}a:hover{color:var(--rw-gold-ink)}
a:focus-visible,summary:focus-visible,button:focus-visible,input:focus-visible{outline:2px solid var(--rw-gold);outline-offset:3px}
.lede{font-size:1.2rem;line-height:1.45;max-width:38rem;margin:0 0 1rem;color:var(--rw-navy)}
.asof{color:var(--rw-muted);font-size:0.92rem;margin:0 0 1.1rem}
.mast{margin-bottom:8px}
.legend-row{list-style:none;display:flex;flex-wrap:wrap;gap:8px 18px;padding:0;margin:0 0 8px}
.legend-row li{display:flex;align-items:baseline;gap:8px;font-weight:650;color:var(--rw-navy)}
.legend-row li span{font-weight:450;color:var(--rw-muted)}
.swatch{width:11px;height:11px;border-radius:99px;display:inline-block;position:relative;top:1px;flex:none}
.swatch.tone-measured{background:var(--rw-ok)}.swatch.tone-feature{background:var(--rw-navy)}.swatch.tone-gap{background:#fff;border:1.5px dashed var(--rw-gap)}.swatch.tone-critical{background:var(--rw-critical)}
.commodities{display:flex;flex-wrap:wrap;gap:8px 16px;margin:18px 0 26px}
.commodities a{font-weight:650;text-decoration:none;border-bottom:1px solid transparent}
.commodities a:hover{border-bottom-color:var(--rw-gold);color:var(--rw-gold-ink)}
/* One full-width card until there is room for two wide ones. Never three or four across. */
.board{display:grid;grid-template-columns:1fr;gap:24px;margin:0 0 28px}
.token-card{background:var(--rw-card);border:1px solid var(--rw-border);border-radius:18px;padding:22px 22px 14px;display:flex;flex-direction:column;gap:14px;min-width:0}
.token-card.edge-critical{border-top:4px solid var(--rw-critical)}
.token-card.edge-warn{border-top:4px solid var(--rw-warn)}
.card-top{display:flex;justify-content:space-between;gap:16px;align-items:flex-start}
.card-top>div:first-child{flex:1;min-width:0}
.supply{flex:none}
.token-card h2{font-size:1.55rem;line-height:1.15;margin:0;overflow-wrap:break-word}
.token-card h2 a{text-decoration:none}
.card-sub{margin:.35em 0 0;color:var(--rw-muted);font-size:.92rem}
.supply{margin:0;text-align:right;font-variant-numeric:tabular-nums;min-width:0;max-width:100%}
.supply b{display:block;font-size:1.35rem;color:var(--rw-navy);font-weight:650;overflow-wrap:anywhere}
.supply span{color:var(--rw-muted);font-size:.85rem}
.groups{display:flex;flex-direction:column;gap:12px}
.readout{margin:0;font-size:1.02rem;color:var(--rw-navy);font-weight:600}
.facts{display:flex;flex-wrap:wrap;gap:6px}
.chip{display:inline-block;margin:0;padding:3px 9px;border-radius:999px;font-size:.84rem;font-weight:650;line-height:1.35;max-width:100%}
.chip .kicker{font-weight:750;margin-right:4px}
.tone-measured{background:var(--rw-ok-wash);color:var(--rw-ok);border:1px solid #B7D7C6}
.tone-feature{background:#F6F3EC;color:var(--rw-navy);border:1px solid var(--rw-border)}
.tone-gap{background:#F4F6F8;color:var(--rw-gap);border:1px dashed #8B97A4}
.tone-warn{background:var(--rw-warn);color:#fff;border:1px solid var(--rw-warn)}
.tone-critical{background:var(--rw-critical);color:#fff;border:1px solid var(--rw-critical)}
.meter,.peg{max-width:28rem}
.meter{height:8px;background:#E4DCCB;border-radius:99px;margin-top:10px;overflow:hidden}
.meter>span{display:block;height:100%;background:var(--rw-navy);border-radius:99px}
.meter.conc>span{background:var(--rw-gold)}
.meter-cap{margin:.4em 0 0;color:var(--rw-muted);font-size:.8rem;line-height:1.4}
.peg-track{position:relative;height:10px;margin-top:12px;background:#E4DCCB;border-radius:99px}
.peg-mark{position:absolute;top:-4px;width:3px;height:18px;background:var(--rw-navy);border-radius:2px;transform:translateX(-1px)}
.card-foot{display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--rw-border);padding-top:10px;margin-top:auto}
.legacy-mark{font-weight:750;font-size:.78rem;letter-spacing:.06em;background:none;color:var(--rw-muted)}
.legacy-ok{color:var(--rw-ok)}.legacy-warn{color:var(--rw-warn)}.legacy-critical{color:var(--rw-critical)}
.alert-banner{background:var(--rw-critical);color:#fff;border-radius:12px;padding:12px 14px;margin:0 0 4px}
.alert-banner.caution{background:var(--rw-warn)}
.alert-banner p{margin:0 0 8px;font-size:1rem;line-height:1.4}
.alert-banner p:last-child{margin:0}
.banner-k{display:inline-block;font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;font-weight:800;margin-right:6px}
/* Market uses the full row. Controls and identity share the next row instead of three equal columns. */
.panels{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:8px 0 18px}
.panels>.panel:first-child{grid-column:1 / -1}
.panel{background:var(--rw-card);border:1px solid var(--rw-border);border-radius:16px;padding:18px 18px 12px;min-width:0}
.panel h2{font-family:var(--sans);font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;font-weight:750;color:var(--rw-gold-ink);margin:0 0 10px}
.fold{margin:8px 0}
.fold summary{cursor:pointer;font-weight:650;color:var(--rw-navy)}
.fold-body{padding:8px 0 2px}
.fold-body p{margin:0 0 8px}
.crumb{margin:0 0 6px;font-size:.92rem}
nav.crumb a[aria-current="page"],nav.crumb span[aria-current="page"]{font-weight:700;text-decoration:none}
.stats{margin-top:8px}
table{border-collapse:collapse;width:100%;margin:8px 0;font-variant-numeric:tabular-nums}
.table-wrap{overflow-x:auto;max-width:100%}
th,td{padding:10px 12px;border-bottom:1px solid var(--rw-border);text-align:left;vertical-align:top;font-size:.92rem}
th{color:var(--rw-navy);font-size:.72rem;letter-spacing:.08em;text-transform:uppercase;font-weight:750}
code{font-size:.82rem;overflow-wrap:anywhere}
pre code{overflow-wrap:normal;white-space:pre}
.kv{min-width:0}
pre,.scrollcode{display:block;max-width:100%;overflow-x:auto}
.scrollcode{white-space:pre}
.legal,.legal-wide,main{min-width:0}
.legal-wide{max-width:100%}
.doc p,.doc li,.doc .cite-summary{max-width:68ch}
.legal img,.legal-wide img,iframe{max-width:100%;height:auto}
.badge{padding:2px 8px;border-radius:999px;font-size:.75rem;font-weight:750;color:#fff}
.ok{background:var(--rw-ok);color:#fff}.warn{background:var(--rw-warn);color:#fff}.critical{background:var(--rw-critical);color:#fff}
.muted{color:var(--rw-muted);font-size:.92rem}
.card{background:var(--rw-card);border:1px solid var(--rw-border);border-radius:16px;padding:18px;margin:16px 0}
.pill{display:inline-block;margin-left:8px;padding:1px 8px;border-radius:999px;font-size:.72rem;font-weight:750;letter-spacing:.03em;color:var(--rw-navy);background:var(--rw-gold-wash);border:1px solid #E4D7B0;vertical-align:middle;font-family:var(--sans)}
.notice{background:transparent;border:0;border-left:3px solid var(--rw-gold);padding:2px 0 2px 14px;margin:14px 0;color:var(--rw-navy)}
footer{border-top:1px solid var(--rw-border);background:#fff;margin-top:12px}
footer .wrap{padding-top:22px;padding-bottom:28px;font-size:.9rem;color:var(--rw-muted)}
footer nav{display:flex;flex-wrap:wrap;gap:8px 16px;margin-bottom:12px}
footer nav a{font-weight:650;text-decoration:none}
.legal{max-width:min(42rem,100%)}.legal p,.legal li{line-height:1.6}
.legal.legal-wide{max-width:100%}
.legal-wide a,.legal-wide li,.legal-wide p,.legal-wide code{overflow-wrap:anywhere}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px 18px}
.kv b{display:block;color:var(--rw-gold-ink);font-size:.72rem;letter-spacing:.08em;text-transform:uppercase;font-weight:750;margin-bottom:3px}
.fail{color:var(--rw-critical)}
.activity{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:8px 28px;margin:4px 0 22px}
.activity h2{font-family:var(--sans);font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;color:var(--rw-gold-ink);margin:0;width:100%;font-weight:750}
.activity-ledgers{display:flex;flex-direction:column;gap:18px;width:100%}
.activity-ledgers h3{margin:0;font-family:var(--sans);font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;color:var(--rw-gold-ink);font-weight:750}
.activity-total{margin:0;font-family:var(--serif);font-size:clamp(1.8rem,3vw,2.4rem);line-height:1.05;color:var(--rw-navy);font-weight:500}
.activity-total span,.chg{display:block;font-family:var(--sans);font-size:.95rem;color:var(--rw-muted);font-weight:450;margin-top:4px}
.volume{margin:8px 0 0;font-size:.98rem;color:var(--rw-navy)}
.answer{margin:0 0 14px;max-width:46rem;font-size:1.05rem;line-height:1.45;color:var(--rw-navy)}
.cite{margin:14px 0 0;font-size:.82rem;color:var(--rw-muted)}
.news-latest{margin:0 0 22px}
.news-latest ul{list-style:none;margin:0;padding:0}
.news-latest li{margin:0 0 8px}
.token-directory{margin:18px 0}
.token-directory summary{cursor:pointer;font-weight:650;color:var(--rw-navy)}
.news-item{border-top:1px solid var(--rw-border);padding:12px 0}
.news-item h2,.news-item h3{margin:0 0 6px;font-size:1.15rem}
.news-item p{margin:0 0 8px}
.tag{color:var(--rw-gold-ink);font-weight:650;text-decoration:none}
.news-tags{display:flex;flex-wrap:wrap;gap:8px 14px;margin:0 0 14px}
.ledger-tabs{display:flex;gap:8px;margin:0 0 14px;overflow-x:auto;flex-wrap:wrap}
.ledger-tab{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:8px 16px;border:1px solid var(--rw-border);border-radius:999px;background:#f4f7fb;color:var(--rw-navy);text-decoration:none;font-weight:700;white-space:nowrap}
.ledger-tab:hover{border-color:var(--rw-navy);background:#e7eef6}
.ledger-tab:focus-visible{outline:3px solid var(--rw-gold);outline-offset:2px}
.ledger-tab[aria-current="page"]{background:var(--rw-navy);color:#fff;border-color:var(--rw-navy)}
.ledger-dot{width:9px;height:9px;border-radius:50%;background:var(--rw-gold);flex:none}
.ledger-tab[aria-current="page"] .ledger-dot{background:#fff}
.token-card[hidden]{display:none}
.ledger-table{width:100%;border-collapse:collapse}
.ledger-table th button{background:none;border:0;font:inherit;font-weight:750;cursor:pointer;color:inherit}
.news-signup{margin:14px 0;padding:12px 14px;border:1px solid var(--rw-border);border-radius:12px;background:var(--rw-gold-wash)}
.news-signup p{margin:8px 0 0}
.mast-when{margin:0 0 12px;color:var(--rw-navy);font-size:.98rem}
.ledger-search{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0 12px;color:var(--rw-navy);font-weight:650}
.ledger-search input,.news-signup input[type="email"]{font:inherit;font-size:.95rem;color:var(--rw-navy);background:var(--rw-card);border:1px solid var(--rw-navy);border-radius:999px;padding:8px 14px;min-width:min(16rem,100%);max-width:100%}
.news-signup button,.menu-btn{font:inherit;font-weight:700;color:var(--rw-navy);background:#fff;border:1px solid var(--rw-gold);border-radius:999px;padding:8px 14px;cursor:pointer}
.news-signup button:hover,.menu-btn:hover{background:var(--rw-navy);color:#fff;border-color:var(--rw-navy)}
.spark{display:block}
.spark rect{fill:var(--rw-navy)}
.spark polyline{fill:none;stroke:var(--rw-navy);stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}
.sparks{display:flex;flex-wrap:wrap;gap:8px 28px;margin:8px 0 16px}
.sparks figure{margin:0}
.sparks figcaption{font-size:.78rem;letter-spacing:.06em;text-transform:uppercase;color:var(--rw-gold-ink);font-weight:750}
.daily-trend{margin:16px 0}
.daily-trend h2{margin:0 0 8px}
.flag-row{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:8px 0 0;padding:0;list-style:none}
ul.flag-row{align-items:flex-start}
.flag-row li{font-size:.92rem}
.cite-summary{margin:0 0 12px;max-width:48rem;font-size:1.05rem;line-height:1.45;color:var(--rw-navy)}
.langs{margin:10px 0 0;font-size:.92rem}
footer nav.langs{display:block}
.langs a[aria-current="page"]{font-weight:700;text-decoration:none}
.legal-note{max-width:42rem}

@media(max-width:720px){
header .wrap,main,footer .wrap{padding-left:16px;padding-right:16px}
header .wrap{flex-wrap:wrap;align-items:center;gap:8px;padding-top:8px;padding-bottom:8px}
header .brand{flex:1 0 auto;width:100%;max-width:min(100%,441px);min-width:0}
header .brand img{height:auto;width:100%;max-width:441px}
header .menu-btn{display:inline-flex;align-items:center;margin-left:auto;min-height:40px;flex:0 0 auto}
header nav.primary{display:none;flex:1 1 100%;flex-direction:column;align-items:flex-start;justify-content:flex-start;gap:10px;width:100%;padding:4px 0 8px}
header nav.primary.is-open{display:flex}
header .more{width:100%}
header .more-panel{position:static;box-shadow:none;border:0;padding:8px 0 0 12px;background:transparent}
main{padding-top:20px}
.card-top{flex-direction:column}
.supply{text-align:left}
.panels{grid-template-columns:1fr}
.panels>.panel:first-child{grid-column:auto}
.token-card,.panel{padding:16px}
}
@media (min-width:1100px){
.board{grid-template-columns:1fr 1fr}
}`

interface Crumb { name: string; path: string }
interface PageOpts extends SeoMeta { body: string; /** Retired. Live pages no longer reload themselves. */ refresh?: boolean; crumbs?: Crumb[] }
function chromeHome(locale: Locale): string {
  return locale === 'en' ? '/' : localizedPath(locale, '/');
}
function chromeAttestations(locale: Locale): string {
  return locale === 'en' ? '/attestations' : localizedPath(locale, '/attestations');
}
const MENU_SCRIPT = `<script>(function(){var b=document.querySelector('.menu-btn');var n=document.getElementById('site-nav');if(!b||!n)return;function set(open){b.setAttribute('aria-expanded',open?'true':'false');n.classList.toggle('is-open',open);if(open){var f=n.querySelector('a,summary,button');if(f)f.focus();}}b.addEventListener('click',function(){set(b.getAttribute('aria-expanded')!=='true');});document.addEventListener('keydown',function(e){if(e.key==='Escape'&&b.getAttribute('aria-expanded')==='true'){set(false);b.focus();}});})();</script>`;
function barePathOf(path: string | undefined): string {
  return stripLocale((path || '/').split('?')[0] || '/').path || '/';
}
function currentSection(path: string | undefined): string {
  const bare = barePathOf(path);
  if (bare === '/developers' || bare === '/embed' || bare.startsWith('/embed/')) return 'developers';
  if (bare === '/learn' || bare.startsWith('/learn/')) return 'learn';
  if (bare === '/reports' || bare.startsWith('/reports/')) return 'reports';
  if (bare === '/news' || bare.startsWith('/news/')) return 'news';
  if (bare === '/methodology') return 'methodology';
  if (bare === '/snapshots' || bare.startsWith('/snapshots/')) return 'snapshots';
  if (bare === '/attestations' || bare.startsWith('/attestations/')) return 'attestations';
  if (bare === '/faq') return 'faq';
  if (bare === '/about') return 'about';
  if (bare === '/vaults' || bare.startsWith('/vaults/')) return 'vaults';
  if (bare === '/briefs' || bare.startsWith('/briefs/')) return 'briefs';
  if (bare === '/alerts') return 'alerts';
  if (bare === '/state') return 'state';
  if (bare.startsWith('/compare/')) return 'compare';
  if (bare === '/genius-act' || bare.startsWith('/genius-act/')) return 'genius-act';
  if (bare === '/commodities' || bare.startsWith('/commodities/') || bare === '/gold' || bare === '/silver' || bare === '/platinum' || bare === '/energy' || bare === '/diamonds' || bare.startsWith('/token/')) return 'commodities';
  return '';
}
function crumbsFromLd(jsonLd?: object[]): Crumb[] | null {
  if (!jsonLd) return null;
  for (const block of jsonLd) {
    const row = block as { '@type'?: string; itemListElement?: { name?: string; item?: string }[] };
    if (row?.['@type'] !== 'BreadcrumbList' || !Array.isArray(row.itemListElement)) continue;
    const items = row.itemListElement.map(el => {
      const item = String(el.item || '');
      const path = item.startsWith(SITE_URL) ? (item.slice(SITE_URL.length) || '/') : item;
      return { name: String(el.name || ''), path };
    }).filter(el => el.name && el.path.startsWith('/'));
    return items.length ? items : null;
  }
  return null;
}
function parentCrumb(path: string, locale: Locale): Crumb | null {
  const labels = ui(locale);
  const here = (p: string) => localizedHref(locale, p);
  if (path !== '/news' && path.startsWith('/news')) return { name: labels.news, path: here('/news') };
  if (path !== '/learn' && path.startsWith('/learn/')) return { name: labels.learn, path: here('/learn') };
  if (path !== '/reports' && path.startsWith('/reports/')) return { name: labels.reports, path: here('/reports') };
  if (path !== '/snapshots' && path.startsWith('/snapshots/')) return { name: labels.weeklySnapshots, path: here('/snapshots') };
  if (path !== '/briefs' && path.startsWith('/briefs/')) return { name: labels.briefs, path: here('/briefs') };
  if (path !== '/vaults' && path.startsWith('/vaults/')) return { name: labels.vaultTitle, path: here('/vaults') };
  if (path.startsWith('/token/') || path.startsWith('/commodities/') || path === '/gold' || path === '/silver' || path === '/platinum' || path === '/energy' || path === '/diamonds') return { name: labels.commodities, path: here('/commodities') };
  return null;
}
function fallbackCrumbs(path: string, locale: Locale, title: string): Crumb[] {
  const home = { name: ui(locale).homeCrumb, path: locale === 'en' ? '/' : `/${locale}` };
  const label = title.replace(/\s*·\s*ReserveWatch\s*$/, '').trim() || path;
  const self = { name: label, path: localizedHref(locale, path) };
  const parent = parentCrumb(path, locale);
  if (parent && parent.path !== self.path && parent.name !== self.name) return [home, parent, self];
  return [home, self];
}
function crumbNav(items: Crumb[], locale: Locale): string {
  const bits = items.map((item, i) => {
    const last = i === items.length - 1;
    const inner = last ? `<span aria-current="page">${esc(item.name)}</span>` : `<a href="${esc(item.path)}">${esc(item.name)}</a>`;
    return i === 0 ? inner : ` · ${inner}`;
  }).join('');
  return `<nav class="crumb" aria-label="${esc(ui(locale).breadcrumb)}">${bits}</nav>`;
}
const MORE_SECTIONS = new Set(['methodology', 'snapshots', 'attestations', 'vaults', 'faq', 'about', 'briefs', 'alerts', 'state', 'compare']);
const page = (o: PageOpts) => {
  const locale: Locale = o.locale && isLocale(o.locale) ? o.locale : 'en';
  const copy = msg(locale);
  const labels = ui(locale);
  const home = chromeHome(locale);
  const att = chromeAttestations(locale);
  const footerDisclaimer = locale === 'en'
    ? 'Public XRPL, Solana, Stellar and Ethereum readings, plus a spot price for gold, silver, platinum, and palladium. Not investment advice and not proof of reserves. RLUSD and USDV are valued at a nominal $1. Measured is not a safety rating.'
    : copy.footerDisclaimer;
  const here = (path: string) => localizedHref(locale, path);
  const section = currentSection(o.path);
  const mark = (name: string) => section === name ? ' aria-current="page"' : '';
  const link = (href: string, text: string, name: string) => `<a href="${esc(href)}"${mark(name)}>${esc(text)}</a>`;
  const vaultLink = vaultsNav() ? link(here(VAULTS_PATH), labels.vaultTitle, 'vaults') : '';
  const primaryLinks = [
    link(here('/commodities'), labels.commodities, 'commodities'),
    link(here('/news'), labels.news, 'news'),
    link(here('/learn'), labels.learn, 'learn'),
    link(here('/reports'), labels.reports, 'reports'),
    link(here('/developers'), labels.navApi, 'developers'),
  ].join('');
  const moreLinks = [
    link(here('/methodology'), labels.methodology, 'methodology'),
    link(here('/snapshots'), labels.snapshots, 'snapshots'),
    link(att, copy.navAttestations, 'attestations'),
    link(here('/compare/paxg-vs-xaut'), copy.navCompare, 'compare'),
    vaultLink,
    link(here('/briefs'), labels.briefs, 'briefs'),
    link(here('/alerts'), labels.alerts, 'alerts'),
    link(here('/state'), labels.state, 'state'),
    link(here('/faq'), labels.faq, 'faq'),
    link(here('/about'), labels.about, 'about'),
    locale === 'en' ? link('/genius-act', 'GENIUS Act', 'genius-act') : '',
    paidNav(),
  ].join('');
  const primaryNav = `<button type="button" class="menu-btn" aria-expanded="false" aria-controls="site-nav">${esc(labels.menu)}</button><nav id="site-nav" class="primary" aria-label="${esc(labels.navPrimary)}">${primaryLinks}<details class="more"${MORE_SECTIONS.has(section) ? ' open' : ''}><summary>${esc(labels.more)}</summary><div class="more-panel">${moreLinks}</div></details></nav>`;
  const footerNav = `<nav><a href="${here('/about')}">${esc(labels.about)}</a><a href="/independent">${esc(labels.independence)}</a><a href="${here('/commodities')}">${esc(labels.commodities)}</a><a href="${here('/methodology')}">${esc(labels.methodology)}</a><a href="${here('/snapshots')}">${esc(labels.weeklySnapshots)}</a><a href="${here('/news')}">${esc(labels.news)}</a><a href="${att}">${esc(copy.navAttestations)}</a><a href="${localizedHref(locale, '/compare/paxg-vs-xaut')}">${esc(copy.navCompare)}</a><a href="${here('/reports')}">${esc(labels.reports)}</a>${vaultLink}<a href="${here('/state')}">${esc(labels.state)}</a><a href="${here('/briefs')}">${esc(labels.briefs)}</a><a href="${here('/learn')}">${esc(labels.learn)}</a><a href="${here('/faq')}">${esc(labels.faq)}</a><a href="${here('/alerts')}">${esc(labels.alerts)}</a><a href="/disclaimer">${esc(labels.disclaimer)}</a><a href="/license">${esc(labels.dataLicense)}</a><a href="/terms">${esc(labels.terms)}</a><a href="/privacy">${esc(labels.privacy)}</a><a href="/contact">${esc(labels.contact)}</a><a href="${here('/developers')}">${esc(labels.apiMcp)}</a>${locale === 'en' ? '<a href="/genius-act">GENIUS Act</a>' : ''}<a href="https://glama.ai/mcp/connectors/com.thereservewatch/reserve-watch">${esc(labels.onGlama)}</a>${paidNav()}</nav>`;
  const bare = barePathOf(o.path);
  const isHome = bare === '/';
  const fromLd = crumbsFromLd(o.jsonLd);
  const crumbs = !isHome && o.path ? (o.crumbs?.length ? o.crumbs : fromLd ?? fallbackCrumbs(bare, locale, o.title || bare)) : null;
  let jsonLd = o.jsonLd ? [...o.jsonLd] : [];
  if (crumbs?.length && !fromLd) jsonLd = [...jsonLd, breadcrumbLd(crumbs)];
  let body = o.body;
  if (crumbs?.length && !body.includes('class="crumb"')) body = crumbNav(crumbs, locale) + body;
  const logoAlt = labels.logoAlt;
  const affiliation = `© ${new Date().getFullYear()} ${SITE_NAME}. <a href="/independent">${esc(labels.independent)}</a>; ${esc(labels.notAffiliated)}`;
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${seoHead({ ...o, locale, jsonLd }) }<meta name="theme-color" content="#0B1F33">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png"><link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png"><style>${CSS}</style></head><body>
<a class="skip" href="#content">${esc(copy.skip)}</a>
<header><div class="wrap"><a href="${home}" class="brand"><img src="/logo.png" alt="${esc(logoAlt)}" width="441" height="96"></a>${primaryNav}</div></header>
<main id="content">${body}</main>
<footer><div class="wrap">${footerNav}
${languageSwitcher(locale, o.path || '/')}
${legalEnglishNote(locale)}
<p>${esc(footerDisclaimer)} <a href="/disclaimer">${esc(labels.disclaimer)}</a>.</p>
<p>${affiliation} ${esc(labels.endpoints)}: XRPL ${esc(endpointList()[0])}; Solana ${esc(SOLANA_ENDPOINT())}; Horizon ${esc(HORIZON_ENDPOINT())}; Soroban ${esc(SOROBAN_ENDPOINT())}; Ethereum ${esc(ethereumEndpoints()[0])}.</p></div></footer>${MENU_SCRIPT}${BEACON_SNIPPET}</body></html>`;
};

function etTag(iso: string | null | undefined, locale: Locale = 'en'): string {
  if (!iso) return '';
  return `<time datetime="${esc(iso)}">${esc(formatReadingEt(iso, locale))}</time>`;
}
function asOfBlock(iso: string | null | undefined, locale: Locale = 'en'): string {
  const labels = ui(locale);
  const refresh = `<a href="">${esc(labels.refreshPage)}</a>`;
  if (!iso) return `<p class="asof">${esc(labels.readingAsOf)} ${esc(labels.notMeasured)} · ${refresh}</p>`;
  return `<p class="asof">${esc(labels.readingAsOf)} ${etTag(iso, locale)} · ${refresh}</p>`;
}
function freshNote(locale: Locale = 'en'): string {
  if (!snap?.updatedAt) return '';
  const labels = ui(locale);
  return `<p class="asof">${esc(labels.updated)} ${etTag(snap.updatedAt, locale)} · <a href="">${esc(labels.refreshPage)}</a></p>`;
}
function header(locale: Locale = 'en'): string {
  const labels = ui(locale);
  if (!snap) return `<div class="card">${lastError ? `${esc(labels.snapshotError)}: ${esc(lastError)}` : esc(labels.loadingSnapshot)}</div>`;
  const src = snap.xrpUsdSource;
  const shortSrc = src.includes(' AMM ') ? src.slice(0, src.indexOf(' AMM ') + 4) : src;
  const fail = lastError ? ` · <strong class="fail">${esc(labels.refreshFailed)}: ${esc(lastError)}</strong>` : '';
  return `<p class="asof">${esc(labels.updated)} ${etTag(snap.updatedAt, locale)} · XRP/USD ${usd(snap.xrpUsd, 4)} · <span title="${esc(src)}">${esc(shortSrc)}</span> · <a href="">${esc(labels.refreshPage)}</a>${fail}</p>`;
}

const paidNav = () => paidTierEnabled() ? '<a href="/pricing">Pricing</a><a href="/account">Account</a>' : '';
const labelPill = (t: { label?: string }) => t.label ? `<span class="pill" title="Shown for transparency; not an endorsement or an allegation">${esc(t.label)}</span>` : '';

const KICKER: Record<PresentTone, string> = {
  measured: 'Measured', feature: 'Feature', gap: 'Gap', warn: 'Caution', critical: 'Critical',
};
const chipKicker = (it: PresentItem) => it.kicker ?? (it.tone === 'gap' ? (it.gapKind === 'not-confirmed' ? 'Not confirmed' : 'Not measurable') : KICKER[it.tone]);
const chip = (it: PresentItem) => `<span class="chip tone-${it.tone}" title="${esc(it.detail)}" aria-label="${esc(chipKicker(it))}: ${esc(it.label)}">${esc(it.label)}</span>`;
const chips = (items: PresentItem[]) => items.map(chip).join('') || '<span class="muted">—</span>';

function viewOf(t: TokenReport) {
  return presentFromReport(t);
}

function chainMarketFacts(): ChainMarketFact[] {
  return CHAIN_TOKENS.map(token => {
    const live = chainReadings.find(row => row.id === token.id);
    return { id: token.id, supply: live?.supply ?? null, clawback: live?.clawback ?? null };
  });
}
function tokenActivity(id: string, ledger: 'solana' | 'stellar'): TokenMarketActivity {
  return ledger === 'solana' ? solanaActivity(id) : stellarActivity(id);
}
function volumeFiguresLine(row: TokenMarketActivity): string {
  if (!row.measured || row.volumeUsd == null) return '7-day volume not measured.';
  if (row.label === 'No market / 0 issued') return 'No market / 0 issued. This is a measured zero, not a missing read.';
  if (row.volumeUsd === 0) return '7-day volume $0. Measured zero.';
  const digits = row.volumeUsd >= 100 ? 0 : 2;
  return `7-day volume ${usd(row.volumeUsd, digits)}.`;
}
function ledgerVolumeText(m: LedgerMarketActivity): string {
  if (m.label.startsWith('Partial:')) return `${m.label}.`;
  if (!m.measured || m.usdTotal == null) return '7-day volume not measured.';
  if (m.label === 'No market / 0 issued') return 'No market / 0 issued. This is a measured zero, not a missing read.';
  const digits = m.usdTotal >= 100 ? 0 : 2;
  const figure = m.usdTotal === 0 ? '$0. Measured zero.' : usd(m.usdTotal, digits);
  const extra = m.tokensUnknown ? ` ${m.tokensUnknown} not measured, left out of this figure.` : '';
  return `${figure} Rolling 7-day volume.${extra}`;
}
function chainVolumeBlock(ledger: 'solana' | 'stellar', heading: 'h2' | 'h3'): string {
  const m = ledger === 'solana' ? solanaLedgerActivity() : stellarLedgerActivity();
  const name = ledger === 'solana' ? 'Solana' : 'Stellar';
  const method = ledger === 'solana' ? SOLANA_VOLUME_METHOD : STELLAR_VOLUME_METHOD;
  const title = heading === 'h2' ? `<h2>Market activity · ${name}</h2>` : `<h3>${name}</h3>`;
  const when = m.asOf ? `<p class="chg">As of ${esc(m.asOf)}</p>` : '';
  return `<div data-ledger="${ledger}" data-volume-scope="ledger">${title}<p class="volume">${esc(ledgerVolumeText(m))}</p><p>${esc(method)}</p>${when}</div>`;
}
function marketActivityHtml(locale: Locale = 'en'): string {
  const m = snap?.marketActivity;
  const missing = locale === 'en' ? '7-day volume not measured.' : ui(locale).volumeNotMeasured;
  const inner = !m || m.usdTotal == null
    ? `<p class="volume">${esc(missing)}</p>`
    : xrplVolumeInner(m, locale);
  const heading = locale === 'en' ? 'Market activity' : ui(locale).marketActivity;
  return `<section class="activity" data-ledger="xrpl" data-volume-scope="ledger" aria-label="${esc(heading)}"><h2>${esc(heading)} · XRP Ledger</h2>${inner}</section>`;
}
function xrplVolumeInner(m: NonNullable<Snapshot['marketActivity']>, locale: Locale = 'en'): string {
  const u = locale === 'en' ? null : ui(locale);
  const money = (n: number) => locale === 'en' ? usd(n, 0) : formatUsd(n, locale, 0);
  const pctText = (n: number) => locale === 'en' ? `${pctLabel(n)}%` : formatPct(Math.abs(n), locale, 1).replace(/^\+/, '');
  const change = !u
    ? (m.direction === 'down' && m.changePct != null ? `Down ${pctLabel(m.changePct)}% vs the prior 7 days`
      : m.direction === 'up' && m.changePct != null ? `Up ${pctLabel(m.changePct)}% vs the prior 7 days`
      : m.direction === 'flat' ? 'About the same as the prior 7 days'
      : m.direction === 'up' ? 'Up from no measured trades in the prior 7 days'
      : 'Change vs the prior 7 days not measured')
    : (m.direction === 'down' && m.changePct != null ? fill(u.volDown, { pct: pctText(m.changePct) })
      : m.direction === 'up' && m.changePct != null ? fill(u.volumeUp, { pct: pctText(m.changePct).replace(/%$/, '') })
      : m.direction === 'flat' ? u.volFlatShort
      : m.direction === 'up' ? u.volUpFromZero
      : u.volChangeUnknownShort);
  const bars = m.trend.filter(p => p.complete && p.usdTotal != null);
  const max = Math.max(...bars.map(b => b.usdTotal ?? 0), 1);
  const spark = bars.length > 1 ? `<svg class="spark" role="img" aria-label="${esc(bars.map(b => `${b.week} ${money(b.usdTotal ?? 0)}`).join(', '))}" viewBox="0 0 ${bars.length * 14} 36" width="${bars.length * 14}" height="36">${bars.map((b, i) => {
    const h = Math.max(2, Math.round(((b.usdTotal ?? 0) / max) * 32));
    return `<rect x="${i * 14 + 2}" y="${34 - h}" width="8" height="${h}" rx="1"></rect>`;
  }).join('')}</svg>` : '';
  const extra = (u ? [
    m.tokensUnknown ? fill(u.volUnknown, { n: formatCount(m.tokensUnknown, locale) }) : '',
    m.tokensUnpriced ? fill(u.volNoUsd, { n: formatCount(m.tokensUnpriced, locale) }) : '',
    m.changeExcluded ? fill(u.volLeftOut, { n: formatCount(m.changeExcluded, locale) }) : '',
  ] : [
    m.tokensUnknown ? `${m.tokensUnknown} not measured` : '',
    m.tokensUnpriced ? `${m.tokensUnpriced} traded with no USD price` : '',
    m.changeExcluded ? `${m.changeExcluded} left out of the comparison` : '',
  ]).filter(Boolean).join(' · ');
  const label = u ? u.rolling7 : 'rolling 7-day volume';
  const how = u ? u.howVolume : 'How volume is measured';
  const method = u ? u.volMethod : m.method;
  const history = u ? u.volHistory : m.historyNote;
  return `<div><p class="activity-total">${money(m.usdTotal ?? 0)} <span>${label}${extra ? ` · ${esc(extra)}` : ''}</span></p><p class="chg">${esc(change)}</p></div>${spark}<details class="fold"><summary>${esc(how)}</summary><div class="fold-body"><p>${esc(method)}</p><p>${esc(history)}</p></div></details>`;
}

type LedgerTab = 'xrpl' | 'solana' | 'stellar' | 'all';
const LEDGER_TABS: { id: LedgerTab; href: string; label: string }[] = [
  { id: 'xrpl', href: '/', label: 'XRPL' },
  { id: 'solana', href: '/ledger/solana', label: 'Solana' },
  { id: 'stellar', href: '/ledger/stellar', label: 'Stellar' },
  { id: 'all', href: '/ledger/all', label: 'All' },
];
const LEDGER_COPY: Record<Exclude<LedgerTab, 'xrpl'>, { h1: string; title: string; description: string; lede: string }> = {
  solana: {
    h1: 'On-chain reserve health for Solana commodity tokens',
    title: 'Solana commodity token reserve health · ReserveWatch',
    description: 'Solana commodity token reserve health: supply, mint controls, and a thin-market price when a public quote exists. Not a vault check.',
    lede: 'Public readings for commodity tokens on Solana. Each card shows market, issuer controls, and identity. Not a buy or sell list.',
  },
  stellar: {
    h1: 'On-chain reserve health for Stellar commodity tokens',
    title: 'Stellar commodity token reserve health · ReserveWatch',
    description: 'Stellar commodity token reserve health: supply, issuer flags, and published contract controls. Not a vault check.',
    lede: 'Public readings for commodity tokens on Stellar. Each card shows market, issuer controls, and identity. Not a buy or sell list.',
  },
  all: {
    h1: 'On-chain reserve health for commodity tokens on four ledgers',
    title: 'Commodity tokens, four ledgers, separate · ReserveWatch',
    description: 'XRPL, Solana, Stellar, and Ethereum commodity tokens, each named by ledger. Figures are not added across ledgers. Not a vault check.',
    lede: 'Public readings for commodity tokens on XRPL, Solana, Stellar, and Ethereum. Each card names its ledger. Supplies and volumes are not added together. Not a buy or sell list.',
  },
};
function ledgerTabs(active: LedgerTab | 'ethereum', locale: Locale = 'en'): string {
  // Ethereum sits after Stellar and before All. The All board includes Ethereum cards; supplies are not added across ledgers.
  const allLabel = locale === 'en' ? 'All' : ui(locale).tabAll;
  const tabs: { id: LedgerTab | 'ethereum'; href: string; label: string }[] = [...LEDGER_TABS.slice(0, 3), { id: 'ethereum', href: ETHEREUM_LEDGER_PATH, label: 'Ethereum' }, ...LEDGER_TABS.slice(3)];
  const aria = locale === 'en' ? 'Ledger' : ui(locale).ledgerAria;
  const href = (path: string) => locale === 'en' ? path : localizedHref(locale, path);
  return `<nav class="ledger-tabs" role="tablist" aria-label="${esc(aria)}">${tabs.map(tab => `<a class="ledger-tab" role="tab" data-ledger="${tab.id}" href="${href(tab.href)}"${tab.id === active ? ' aria-current="page"' : ''}><span class="ledger-dot" aria-hidden="true"></span>${esc(tab.id === 'all' ? allLabel : tab.label)}</a>`).join('')}</nav>`;
}
const NEWS_TAB_LABEL: Record<NewsLedger | 'all', string> = { all: 'All', xrpl: 'XRPL', solana: 'Solana', stellar: 'Stellar', other: 'Other' };
function newsLedgerTabs(active: NewsLedger | 'all' = 'all'): string {
  const tabs: { id: NewsLedger | 'all'; href: string }[] = [{ id: 'all', href: '/news' }, ...NEWS_LEDGERS.map(name => ({ id: name, href: `/news/ledger/${name}` }))];
  return `<nav class="ledger-tabs" aria-label="News by ledger">${tabs.map(tab => `<a class="ledger-tab" href="${tab.href}"${tab.id === active ? ' aria-current="page"' : ''}><span class="ledger-dot" aria-hidden="true"></span>${NEWS_TAB_LABEL[tab.id]}</a>`).join('')}</nav>`;
}
function switchRows() {
  const xrpl = (snap?.tokens ?? []).map(t => ({
    id: t.id, ledger: 'XRPL', ledgerId: 'xrpl', name: t.name, code: t.displayCode, metal: commodityMeta(t.metal).name,
    grams: t.gramsPerToken, supply: t.supply.circulating, bridged: t.bridged === true,
    unit: commodityMeta(t.metal).name === 'electricity' ? 'MWh' : 'tokens',
    holders: String(t.holders.nonZero), href: `/token/${t.id}`,
    countInTotal: t.knownStatus !== 'unverified' && t.supply.circulating !== 0,
    pregenerated: false,
  }));
  const extra = CHAIN_TOKENS.map(token => {
    const live = chainReadings.find(row => row.id === token.id);
    const supply = live?.supply ?? null;
    return {
      id: token.id, ledger: token.ledger === 'solana' ? 'Solana' : 'Stellar', ledgerId: token.ledger,
      name: token.name, code: token.displayCode, metal: commodityMeta(token.metal).name, grams: token.gramsPerToken, unit: 'oz', supply, bridged: token.bridged,
      holders: live?.holders == null ? 'not available' : String(live.holders), href: `/token/${token.id}`,
      countInTotal: !(token.ledger === 'stellar' && supply === 0) && !token.pregenerated,
      pregenerated: !!token.pregenerated,
    };
  });
  const eth = ETH_TOKENS.map(token => {
    const live = ethReadings.find(row => row.id === token.id);
    return {
      id: token.id, ledger: 'Ethereum', ledgerId: 'ethereum', name: token.name, code: token.displayCode,
      metal: 'gold', grams: token.gramsPerToken, supply: live?.supply ?? null, bridged: false, unit: 'oz',
      holders: 'Not measured', href: `/token/${token.id}`,
      // Ethereum ounces stay off the combined gold line. They are not added to XRPL, Solana, or Stellar.
      countInTotal: false,
      pregenerated: false,
    };
  });
  return [...xrpl, ...extra, ...eth];
}
function ledgerBoard(which: LedgerTab, locale: Locale = 'en'): string {
  const showBadge = which === 'all';
  const u = locale === 'en' ? null : ui(locale);
  const xrpl = which === 'solana' || which === 'stellar' ? '' : (snap?.tokens ?? []).map(t => renderHomeCard(
    t,
    { href: `/commodities/${commodityMeta(t.metal).slug}`, name: commodityMeta(t.metal).title },
    undefined,
    showBadge ? 'XRPL' : undefined,
    locale,
  )).join('');
  const chain = which === 'xrpl' ? '' : CHAIN_TOKENS.filter(token => which === 'all' || token.ledger === which).map(token => {
    const row = chainReadings.find(item => item.id === token.id) ?? placeholderChainReading(token);
    const view = presentFromChain(row, volumeFiguresLine(tokenActivity(token.id, token.ledger)));
    const meta = commodityMeta(token.metal);
    const subName = u && meta.slug === 'gold' ? u.gold : (token.titleMetal ? token.titleMetal.charAt(0).toUpperCase() + token.titleMetal.slice(1) : meta.title);
    return renderCardShell({
      tokenHref: `/token/${token.id}`,
      name: token.name,
      pill: token.bridged ? (u ? u.bridged : 'bridged') : undefined,
      ledgerBadge: showBadge ? (token.ledger === 'solana' ? 'Solana' : 'Stellar') : undefined,
      project: token.project,
      subHref: classHref(meta.slug),
      subName,
      supplyPrimary: view.supplyPrimary,
      supplyUnit: view.supplyUnit,
      search: `${token.name} ${token.displayCode} ${meta.name} ${token.ledger} ${token.project}`,
      presentation: view.presentation,
      facts: view.facts,
      evidenceHtml: cardEvidenceHtml(token.id, undefined, locale),
      meterVoice: 'quote',
      locale,
    });
  }).join('');
  const eth = which === 'all' ? ETH_TOKENS.map(token => ethereumBoardCard(token, ethReadings.find(row => row.id === token.id))).join('') : '';
  const empty = u ? u.noTokensYet : 'No tokens in this reading yet.';
  return `<div class="board">${xrpl + chain + eth || `<p class="muted">${esc(empty)}</p>`}</div>`;
}
const LEDGER_JS = `(function(){var box=document.getElementById('ledger-search');var view=document.getElementById('ledger-view');if(!box||!view)return;var cards=[].slice.call(view.querySelectorAll('.token-card'));box.addEventListener('input',function(){var q=box.value.trim().toLowerCase();cards.forEach(function(card){var hay=(card.getAttribute('data-name')||'').toLowerCase();card.hidden=q.length>0&&hay.indexOf(q)<0;});});})();`;
function ledgerSwitch(active: LedgerTab, inner: string, locale: Locale = 'en'): string {
  const rows = switchRows();
  const shown = active === 'all' ? rows : rows.filter(row => row.ledgerId === active);
  const counted = shown.filter(row => row.countInTotal);
  const byMetal = new Map<string, number>();
  for (const row of counted) {
    if (typeof row.supply === 'number' && row.grams > 0) byMetal.set(row.metal, (byMetal.get(row.metal) ?? 0) + troyOz(row.supply, row.grams));
  }
  const metalLine = (['gold', 'silver', 'platinum', 'palladium'] as const).filter(name => byMetal.has(name)).map(name => metalOunce(locale, name, byMetal.get(name)!)).join(' · ');
  const missing = shown.filter(row => row.holders === 'not available').length;
  const zeroNote = active === 'stellar' || active === 'all' ? ' A token with 0 issued on Stellar stays listed and is left out of this total.' : '';
  const preNote = shown.some(row => row.pregenerated)
    ? ' A token whose Horizon supply includes issuer-stated pregenerated balances stays listed and is left out of this ounce total. This reading does not split those balances.'
    : '';
  const ethNote = active === 'all' ? ' Ethereum supply is on its own cards and is not included in this ounce line.' : '';
  const u = locale === 'en' ? null : ui(locale);
  const countLine = u
    ? fill(counted.length === 1 ? u.oneTokenInTotal : u.tokensInTotal, { n: formatCount(counted.length, locale) })
    : `${counted.length} ${counted.length === 1 ? 'token' : 'tokens'} in the total`;
  const missingLine = missing ? (u ? ` ${fill(u.holdersUnavailable, { n: formatCount(missing, locale) })}` : ` ${missing} with holders not available.`) : '';
  const zero = u ? (active === 'stellar' || active === 'all' ? u.stellarZero : '') : zeroNote;
  const pre = shown.some(row => row.pregenerated) ? (u ? u.stellarPregenerated : preNote) : '';
  const ethLine = u ? (active === 'all' ? u.ethSupplySeparate : '') : ethNote;
  const vaultNote = u ? u.notVaultCheck : 'Not a vault check.';
  const search = u ? u.searchTokens : 'Search tokens';
  return `${ledgerTabs(active, locale)}<label class="ledger-search">${esc(search)} <input id="ledger-search" type="search" autocomplete="off"></label><p class="muted" id="ledger-totals">${esc(countLine)}${metalLine ? `: ${metalLine}` : ''}.${missingLine}${zero}${pre}${ethLine} ${esc(vaultNote)}</p><div id="ledger-view" data-ledger="${active}">${inner}</div><script>${LEDGER_JS}</script>`;
}
function legendRow(locale: Locale = 'en'): string {
  if (locale === 'en') return `<ul class="legend-row">
<li><i class="swatch tone-measured" aria-hidden="true"></i> Measured <span>a reading, not a safety rating</span></li>
<li><i class="swatch tone-feature" aria-hidden="true"></i> Feature <span>an issuer power</span></li>
<li><i class="swatch tone-gap" aria-hidden="true"></i> Gap <span>not confirmed, or not measurable</span></li>
<li><i class="swatch tone-critical" aria-hidden="true"></i> Critical <span>an active problem, always on the card</span></li>
</ul>`;
  const u = ui(locale);
  return `<ul class="legend-row">
<li><i class="swatch tone-measured" aria-hidden="true"></i> ${esc(u.legendMeasured)} <span>${esc(u.legendMeasuredNote)}</span></li>
<li><i class="swatch tone-feature" aria-hidden="true"></i> ${esc(u.legendFeature)} <span>${esc(u.legendFeatureNote)}</span></li>
<li><i class="swatch tone-gap" aria-hidden="true"></i> ${esc(u.legendGap)} <span>${esc(u.legendGapNote)}</span></li>
<li><i class="swatch tone-critical" aria-hidden="true"></i> ${esc(u.legendCritical)} <span>${esc(u.legendCriticalNote)}</span></li>
</ul>`;
}
function labelsFold(which: LedgerTab, locale: Locale = 'en'): string {
  if (locale !== 'en') {
    const u = ui(locale);
    const gate = '$' + n0(LOW_LIQ_USD);
    const boundary = which === 'all' ? u.labelEthBoundary : which === 'stellar' ? u.labelStellarBoundary : u.labelChainBoundary;
    const extra = which === 'xrpl' ? '' : `<p>${esc(boundary)}</p>`;
    return `<details class="fold"><summary>${esc(u.labelsSummary)}</summary><div class="fold-body">
<p>${esc(fill(u.labelMeasured, { gate, warn: PEG_WARN_PCT }))}</p>
<p>${esc(u.labelFeature)}</p>
<p>${esc(u.labelGap)}</p>
<p>${esc(fill(u.labelCaution, { warn: PEG_WARN_PCT }))}</p>
<p>${esc(u.labelNominal)}</p>
${extra}</div></details>`;
  }
  const extra = which === 'xrpl' ? '' : which === 'all'
    ? `<p>On Solana, xrp-ledger.toml, AMM pools, order books, and the legacy overall are not available. On Stellar, xrp-ledger.toml and the legacy overall are not available. Classic AMM pool reserves and order-book depth are read from Horizon for a classic Stellar asset. A SEP-41 contract is not in those classic reads, so that line says Not measured. On Ethereum, AMM and DEX liquidity, peg vs spot, holders, trust lines, and 7-day volume are Not measured. A missing read is not zero. That is the ledger boundary. It is not a failed check.</p>`
    : which === 'stellar'
      ? `<p>On Stellar, xrp-ledger.toml and the legacy overall are not available. Classic AMM pool reserves and order-book depth are read from Horizon for a classic asset. A SEP-41 contract is not in those classic reads, so that line says Not measured. A missing read is not zero. That is the ledger boundary. It is not a failed check.</p>`
      : `<p>On Solana, xrp-ledger.toml, AMM pools, order books, and the legacy overall are not available on this ledger. That is the ledger boundary. It is not a failed check.</p>`;
  return `<details class="fold"><summary>What the labels mean</summary><div class="fold-body">
<p><b>Measured</b> means the reading could be taken: pool depth at or above about $${n0(LOW_LIQ_USD)}, a reliable price within ${PEG_WARN_PCT}% of spot, or an issuer listed in its own xrp-ledger.toml. It is not proof of backing.</p>
<p><b>Feature</b> means clawback, restricted access, a concentrated holder, or the ability to freeze a line. It says what holders are exposed to. It is not an adverse event, and it is not risk-free.</p>
<p><b>Gap</b> means the data is missing. No pool is not a broken peg. An unconfirmed issuer link is not a fraud finding.</p>
<p><b>Caution and Critical</b> are only for an active problem or conflicting records: Global Freeze, a discontinued token, a reliable peg at least ${PEG_WARN_PCT}% from spot, supply that is actually frozen, or issuer records that disagree with the account. Those lines stay on the card. They are not accusations.</p>
<p>Legacy OK / WARN / CRITICAL is the older worst raw check. A feature or a gap still makes it WARN. It remains the API <code>status</code> field. <a href="/methodology">Full rules</a> · <a href="/disclaimer">disclaimer</a>.</p>
<p>RLUSD and USDV are valued at a nominal $1. That is the issuer-stated peg, not a reserve check. USDV is not graded as a commodity.</p>
${extra}</div></details>`;
}
function activitySection(which: LedgerTab, locale: Locale = 'en'): string {
  if (which === 'xrpl') return marketActivityHtml(locale);
  if (which === 'solana' || which === 'stellar') {
    return `<section class="activity" aria-label="Market activity">${chainVolumeBlock(which, 'h2')}</section>`;
  }
  const xrpl = snap?.marketActivity && snap.marketActivity.usdTotal != null
    ? `<div data-ledger="xrpl" data-volume-scope="ledger"><h3>XRP Ledger</h3>${xrplVolumeInner(snap.marketActivity)}</div>`
    : `<div data-ledger="xrpl" data-volume-scope="ledger"><h3>XRP Ledger</h3><p class="volume">7-day volume not measured.</p></div>`;
  const ethereum = `<div data-ledger="ethereum" data-volume-scope="ledger"><h3>Ethereum</h3><p class="volume">7-day volume: Not measured. It is not zero, and it is not added to the other ledgers.</p></div>`;
  return `<section class="activity" aria-label="Market activity"><h2>Market activity</h2><p class="volume">Each ledger is shown on its own. These figures are not added together.</p><div class="activity-ledgers">${xrpl}${chainVolumeBlock('solana', 'h3')}${chainVolumeBlock('stellar', 'h3')}${ethereum}</div></section>`;
}
function ledgerNewsSection(which: Exclude<LedgerTab, 'xrpl'>): string {
  const items = which === 'all'
    ? newsDays(loadNews()).flatMap(day => day.items).filter(item => item.ledgers.some(name => name === 'xrpl' || name === 'solana' || name === 'stellar')).slice(0, 3)
    : newsByLedger(which).slice(0, 3);
  const more = which === 'all' ? '/news' : `/news/ledger/${which}`;
  const moreLabel = which === 'all' ? 'All news' : 'News for this ledger';
  const rows = items.length
    ? items.map(item => `<li><a href="${esc(newsItemPath(item))}">${esc(item.headline)}</a><span class="meta">${esc(item.date)} · ${esc(item.source.name)}</span></li>`).join('')
    : '<li>No items for this ledger yet.</li>';
  return `<section class="news-latest" aria-label="Latest news"><h2>Latest news</h2><ul>${rows}</ul><p><a href="${more}">${moreLabel}</a></p></section>`;
}
function todayLine(which: LedgerTab, locale: Locale = 'en'): string {
  if (locale !== 'en' && which === 'xrpl') {
    return `<p class="muted">${esc(fill(ui(locale).todayLine, { classes: trackedClassList() }))} JSON: <a href="/api/tokens">/api/tokens</a> (<code>status</code> and <code>checks</code> unchanged; <code>presentation</code> is model ${PRESENTATION_MODEL}).</p>`;
  }
  if (which === 'xrpl') return `<p class="muted">Today: ${esc(trackedClassList())}. Other classes are explained under Commodities until a public issuer can be confirmed. JSON: <a href="/api/tokens">/api/tokens</a> (<code>status</code> and <code>checks</code> unchanged; <code>presentation</code> is model ${PRESENTATION_MODEL}).</p>`;
  const href = which === 'all' ? '/api/tokens?ledger=all' : `/api/tokens?ledger=${which}`;
  const today = which === 'all' ? `XRPL ${trackedClassList()}; Solana, Stellar, and Ethereum gold` : 'gold';
  return `<p class="muted">Today: ${esc(today)}. Other classes are explained under Commodities until a public issuer can be confirmed. JSON: <a href="${href}">${esc(href)}</a> (<code>presentation</code> is model ${PRESENTATION_MODEL}).</p>`;
}
function shortHost(src: string): string {
  try { return new URL(src).host || src; } catch { return src; }
}
function goldSpotFallback(): { usd: number | null; source: string } {
  const gold = snap?.tokens.find(token => token.metal === 'XAU' && token.spot?.usdPerOz != null && token.spot.unsupported !== true);
  return { usd: gold?.spot.usdPerOz ?? null, source: gold?.spot.source ?? '' };
}
function chainClock(which: Exclude<LedgerTab, 'xrpl'>): { when: string; spotUsd: number | null; source: string } {
  const rows = chainReadings.filter(row => which === 'all' || row.ledger === which);
  const when = rows.map(row => row.updatedAt).filter(Boolean).sort().at(-1) ?? '';
  const spot = rows.find(row => row.spotUsd != null);
  const source = rows.find(row => row.spotSource)?.spotSource ?? '';
  if (spot?.spotUsd != null) return { when, spotUsd: spot.spotUsd, source: source || goldSpotFallback().source };
  const fallback = goldSpotFallback();
  return { when, spotUsd: fallback.usd, source: fallback.source };
}
function chainAsOf(which: Exclude<LedgerTab, 'xrpl'>): string {
  const clock = chainClock(which);
  const spotBit = clock.spotUsd != null
    ? `Gold spot ${usd(clock.spotUsd, 2)}/troy oz${clock.source ? ` · <span title="${esc(clock.source)}">${esc(shortHost(clock.source))}</span>` : ''}`
    : 'Gold spot not read this run';
  if (which === 'all') {
    const xrpl = snap?.updatedAt ? `XRPL updated ${etTag(snap.updatedAt)}` : 'XRPL reading not loaded';
    const chain = clock.when ? `Solana and Stellar updated ${etTag(clock.when)}` : 'Solana and Stellar reading not loaded';
    const ethWhen = ethReadings.map(row => row.updatedAt).filter(Boolean).sort().at(-1);
    const eth = ethWhen ? `Ethereum updated ${etTag(ethWhen)}` : 'Ethereum reading not loaded';
    return `<p class="asof">${xrpl} · ${chain} · ${eth} · ${spotBit}</p>`;
  }
  const when = clock.when ? `Updated ${etTag(clock.when)}` : 'No ledger reading loaded yet';
  return `<p class="asof">${when} · ${spotBit}</p>`;
}
function ledgerAnswer(which: Exclude<LedgerTab, 'xrpl'>): string {
  const rows = switchRows().filter(row => which === 'all' || row.ledgerId === which);
  const clock = chainClock(which);
  const day = (which === 'all' ? (snap?.updatedAt || clock.when) : clock.when).slice(0, 10);
  const when = /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : 'the latest reading';
  if (which === 'all') {
    return `As of ${when}, ReserveWatch listed ${rows.length} commodity tokens on XRPL, Solana, Stellar, and Ethereum. Each ledger is named on its own card. Supplies and 7-day volumes are not added together. The legacy OK, WARN, and CRITICAL overall is on XRPL cards only. It is not a buy or sell rating and not proof of reserves.`;
  }
  const name = which === 'solana' ? 'Solana' : 'Stellar';
  const volume = which === 'solana' ? SOLANA_VOLUME_METHOD : STELLAR_VOLUME_METHOD;
  return `As of ${when}, ReserveWatch listed ${rows.length} commodity tokens on ${name}. ${volume} The legacy OK, WARN, and CRITICAL overall is not available on this ledger. This is not a buy or sell rating and not proof of reserves.`;
}
function escrowSection(locale: Locale = 'en'): string {
  const flags = (snap?.tokens ?? []).map(token => ({
    id: token.id,
    name: token.name,
    issuer: token.issuer,
    allowTrustLineLocking: typeof token.flags?.allowTrustLineLocking === 'boolean' ? token.flags.allowTrustLineLocking : null,
  }));
  const rlusd = rlusdEscrowRow(rlusdLock?.value ?? null, rlusdLock?.error || 'Not read this run');
  return escrowTableHtml([...commodityEscrowRows(flags), rlusd], locale);
}
function claimableNote(note: string, locale: Locale): string {
  if (locale === 'en') return note;
  const u = ui(locale);
  const rules: [string, string][] = [
    ['This token is a SEP-41 contract, not a classic asset. Horizon claimable balances were not queried.', u.noteSep41],
    ['Measured zero. Horizon returned no open claimable balances.', u.noteClaimableZero],
    ['Claimable balances were not read, so the total is not measured.', u.noteClaimableUnread],
    ['The page cap was reached before the list ended, so the total is not measured.', u.noteClaimableCap],
    [' The issuer flag auth_clawback_enabled was enabled in this reading.', ''],
    [' The issuer flag auth_clawback_enabled was not enabled in this reading.', ''],
  ];
  let rest = note;
  let out = '';
  for (const [from, to] of rules) {
    if (!rest.includes(from)) continue;
    out += to;
    rest = rest.split(from).join('');
  }
  const count = rest.match(/(\d[\d,]*) open claimable balances\./);
  if (count) {
    out += fill(u.noteClaimableCount, { count: count[1] });
    rest = rest.replace(count[0], '');
  }
  const left = rest.replace(/\s+/g, ' ').trim();
  return `${out}${left ? ` ${left}` : ''}`.trim();
}
function claimableAmount(row: ClaimableReading, code: string, locale: Locale = 'en'): string {
  const u = locale === 'en' ? null : ui(locale);
  if (!row.measured || row.count == null || row.amount == null) return u ? u.notMeasured : 'Not measured';
  if (row.label === 'Measured zero' || (row.count === 0 && row.amount === 0)) return u ? u.measuredZero : 'Measured zero';
  const amount = locale === 'en' ? row.amount.toLocaleString('en-US', { maximumFractionDigits: 7 }) : new Intl.NumberFormat(locale, { maximumFractionDigits: 7 }).format(row.amount);
  const count = locale === 'en' ? row.count.toLocaleString('en-US') : new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(row.count);
  if (!u) return `${count} open · ${amount} ${code} held`;
  return fill(u.claimableAmount, { count, amount, code });
}
function claimableSection(locale: Locale = 'en'): string {
  const u = locale === 'en' ? null : ui(locale);
  const rows = CHAIN_TOKENS.filter(token => token.ledger === 'stellar').map(token => {
    const reading = claimableFor(token.id);
    const claw = reading.authClawbackEnabled === true
      ? (u ? ` ${u.clawOn}` : ' Issuer flag auth_clawback_enabled was enabled in this reading.')
      : reading.authClawbackEnabled === false
        ? (u ? ` ${u.clawOff}` : ' Issuer flag auth_clawback_enabled was not enabled in this reading.')
        : '';
    return `<tr><td><a href="${esc(locale === 'en' ? `/token/${token.id}` : localizedHref(locale, `/token/${token.id}`))}">${esc(token.name)}</a></td><td>${esc(claimableAmount(reading, token.displayCode, locale))}</td><td>${esc(claimableNote(reading.note, locale))}${esc(claw)}</td></tr>`;
  }).join('');
  const heading = u ? u.claimableHeading : 'Claimable balances (Stellar)';
  const intro = u ? u.claimableIntro : CLAIMABLE_EXPLANATION;
  const tokenHead = u ? u.thToken : 'Token';
  const openHead = u ? u.thOpenClaimable : 'Open claimable balances';
  const noteHead = u ? u.thNote : 'Note';
  return `<section id="claimable-balances" aria-label="${esc(heading)}"><h2>${esc(heading)}</h2>
<p class="answer">${esc(intro)}</p>
<div class="table-wrap"><table><tr><th>${esc(tokenHead)}</th><th>${esc(openHead)}</th><th>${esc(noteHead)}</th></tr>${rows}</table></div></section>`;
}
function claimableTokenSection(tokenId: string, code: string, clawback: boolean | null): string {
  const reading = claimableFor(tokenId);
  const shown = clawback === true || clawback === false ? clawback : reading.authClawbackEnabled;
  const claw = shown === true
    ? '<p>The issuer flag auth_clawback_enabled was enabled in this reading.</p>'
    : shown === false
      ? '<p>The issuer flag auth_clawback_enabled was not enabled in this reading.</p>'
      : '';
  return `<section id="claimable-balances" aria-label="Claimable balances (Stellar)"><h2>Claimable balances (Stellar)</h2>
<p>${esc(CLAIMABLE_EXPLANATION)}</p>
<p>${esc(claimableAmount(reading, code))}.</p>
${claw}
<p class="meter-cap">${esc(reading.note)}</p></section>`;
}
/** Full tables after the board and the rest of the page. Solana has neither reading. */
function bottomLedgerTables(which: LedgerTab, locale: Locale = 'en'): string {
  if (which === 'solana') return '';
  const claimable = claimableSection(locale);
  if (which === 'stellar') return claimable;
  return `${escrowSection(locale)}${claimable}`;
}
function xrplCite(t: TokenReport): [string, string] {
  const day = (t.updatedAt || new Date().toISOString()).slice(0, 10);
  const metal = commodityMeta(t.metal).name;
  const supply = t.supply.circulating == null
    ? 'circulating supply was not read this run'
    : `${fmt(t.supply.circulating, 0)} ${t.displayCode} circulating`;
  return [
    `As of ${day}, ${t.name} is a ${metal} commodity token on the XRP Ledger with ${supply} in this public reading.`,
    'ReserveWatch has not audited any vault, and the reading is not a buy or sell rating.',
  ];
}
function mastReading(locale: Locale = 'en'): string {
  const labels = ui(locale);
  const latest = SNAPSHOTS[0];
  const href = latest ? localizedHref(locale, `/snapshots/${latest.week}`) : localizedHref(locale, '/snapshots');
  const when = snap?.updatedAt ? etTag(snap.updatedAt, locale) : esc(labels.notMeasured);
  return `<p class="mast-when">${esc(labels.readingAsOf)} ${when} · <a href="${esc(href)}">${esc(labels.latestSnapshot)}</a></p>`;
}
function silverSpotFallback(): number | null {
  const silver = snap?.tokens.find(token => token.metal === 'XAG' && token.spot?.usdPerOz != null && token.spot.unsupported !== true);
  return silver?.spot.usdPerOz ?? chainReadings.find(row => row.commodity === 'XAG' && row.spotUsd != null)?.spotUsd ?? null;
}
function homeSummaryInput(): HomeSummaryInput {
  return {
    snap, chainReadings, ethReadings, kinesisReadings,
    goldSpotUsd: goldSpotFallback().usd ?? chainReadings.find(row => row.commodity === 'XAU' && row.spotUsd != null)?.spotUsd ?? null,
    silverSpotUsd: silverSpotFallback(),
  };
}
function hubUpdatedIso(): string {
  const snapDay = (snap?.updatedAt ?? '').slice(0, 10);
  const days = [snapDay, ATTESTATION_CHECKED].filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day));
  return days.sort().at(-1) ?? ATTESTATION_CHECKED;
}
function listPage() {
  return page({
    title: 'ReserveWatch · Tokenized commodity reserve health',
    description: DEFAULT_DESCRIPTION, path: '/', locale: 'en',
    alternates: alternatePaths('/'),
    jsonLd: [orgLd(CONTACT_EMAIL), websiteLd(), datasetLd(snap?.updatedAt)],
    body: `<div class="mast"><h1>${esc(TAGLINE)}</h1>
<p class="lede">Public readings for tokenized assets. XRPL is the default view. Solana, Stellar and Ethereum are the other tabs. Not a buy or sell list. A commodity token is a ledger record, not the metal itself: <a href="/learn/what-are-commodity-tokens">what commodity tokens are</a>.</p>
${mastReading('en')}
${homeSummaryHtml(homeSummaryInput())}
${newsSignupHtml()}
${homeAnswer()}</div>
<section id="xrpl-readings" class="below-fold">
<h2>XRPL token readings</h2>
<p class="muted">The cards below are the XRP Ledger token readings, including the Ctrl Alt diamond collections. Flagship cross-ledger figures are in the summary above. Supplies are not added across ledgers.</p>
${ledgerSwitch('xrpl', ledgerBoard('xrpl'))}
${header()}
${legendRow()}
${labelsFold('xrpl')}
${classStrip('xrpl')}
${hubLinks('en', directoryRows().filter(row => row.ledger === 'xrpl'))}
${activitySection('xrpl')}
${latestNewsHtml()}
${todayLine('xrpl')}
${bottomLedgerTables('xrpl')}
${vaultsChrome() ? homeTile(vaultsSnap) : !VAULTS.network ? statusHomeTile(cachedAmendments(DATA_DIR)) : ''}
</section>` });
}

const METAL_NAME: Record<string, string> = Object.fromEntries(Object.entries(COMMODITY_META).map(([k, v]) => [k, v.name]));
/** Commodity classes that have at least one tracked token, in COMMODITY_META order. */
const trackedClasses = () => Object.keys(COMMODITY_META).filter(c => TOKENS.some(t => t.metal === c));
const trackedClassList = () => { const n = trackedClasses().map(c => commodityMeta(c).name); return n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : n.join(''); };
function classStrip(which: LedgerTab = 'xrpl', locale: Locale = 'en'): string {
  const label = locale === 'en' ? 'Commodities' : ui(locale).commodities;
  if (which === 'solana' || which === 'stellar') {
    const slugs = [...new Set(CHAIN_TOKENS.filter(token => token.ledger === which).map(token => token.classSlug))];
    const links = slugs.map(slug => {
      const meta = Object.values(COMMODITY_META).find(item => item.slug === slug);
      const title = meta?.title ?? slug;
      const name = locale !== 'en' && title === 'Gold' ? ui(locale).gold : title;
      const href = locale === 'en' ? classHref(slug) : localizedHref(locale, classHref(slug));
      return `<a href="${href}">${esc(name)}</a>`;
    }).join('');
    return `<nav class="commodities" aria-label="${esc(label)}">${links}</nav>`;
  }
  const links = CLASS_PAGES.filter(p => classTokens(p).length).map(p => {
    const short = p.h1.replace(/^Tokenized /, '').replace(/ on the XRP Ledger$/, '');
    const name = locale !== 'en' && short === 'Gold' ? ui(locale).gold : short;
    const href = locale === 'en' ? classHref(p.slug) : localizedHref(locale, classHref(p.slug));
    return `<a href="${href}">${esc(name)}</a>`;
  }).join('') + `<a href="${locale === 'en' ? '/commodities' : localizedHref(locale, '/commodities')}">${esc(locale === 'en' ? 'All classes' : ui(locale).allClasses)}</a>`;
  return `<nav class="commodities" aria-label="${esc(label)}">${links}</nav>`;
}
function readingDay(): string { return (snap?.updatedAt ?? new Date().toISOString()).slice(0, 10); }
function citeLine(path: string, iso?: string, locale: Locale = 'en'): string {
  const day = (iso || new Date().toISOString()).slice(0, 10);
  const word = locale === 'en' ? 'Cite as' : ui(locale).citeAs;
  const shown = locale === 'en' ? day : formatWhen(day.length === 10 ? `${day}T00:00:00Z` : day, locale).replace(/ UTC$/, '');
  return `<p class="cite">${esc(word)}: ReserveWatch, ${esc(locale === 'en' ? day : shown)}, ${esc(SITE_URL + path)}</p>`;
}
function stateRows(): StateToken[] {
  return (snap?.tokens ?? []).map(t => ({
    id: t.id, name: t.name, issuer: t.issuer, status: t.status,
    depthUsd: t.liquidity ? t.liquidity.totalUsd : null,
    volumeUsd: t.activity?.measured && t.activity.usdPriced ? t.activity.recent.usdVolume : null,
    volumeMeasured: !!(t.activity?.measured && t.activity.usdPriced && t.activity.recent.complete),
  }));
}
const NEWS_LINE = 'Short summaries of tokenized-commodity news, written by ReserveWatch. Every item links to its source.';
const NEWS_FOOT = '<p><a href="/disclaimer">Summaries of public reporting. Not investment advice, not an audit, not proof of reserves.</a></p>';
const newsOrg = { '@id': SITE_URL + '/#organization' };
function newsMissing(urlPath: string, message: string): string {
  return page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: urlPath, noindex: true, body: `<h1>Not found</h1><p>${esc(message)} <a href="/news">See the news</a>.</p>` });
}
function ledgerLabel(href: string): string {
  if (href.startsWith('/token/')) return TOKENS.find(t => t.id === href.slice('/token/'.length))?.displayCode || href.slice('/token/'.length);
  if (href.startsWith('/snapshots/')) return href.slice('/snapshots/'.length);
  const slug = href.replace(/^\/commodities\//, '').replace(/^\//, '');
  return CLASS_PAGES.find(c => c.slug === slug)?.h1.replace(/^Tokenized /, '').replace(/ on the XRP Ledger$/, '') || href;
}
function newsCard(item: NewsItem, level: 'h2' | 'h3', locale: Locale = 'en'): string {
  const tags = item.tags.map(tag => `<a class="tag" href="${esc(localizedHref(locale, `/news/tag/${tag}`))}">#${esc(tag)}</a>`).join(' · ');
  const seeWord = locale === 'en' ? 'See' : ui(locale).newsSee;
  const seeHref = (href: string) => (hasLocaleRoute(href) ? localizedHref(locale, href) : href);
  const see = item.ledgerLinks.length ? ` · ${seeWord}: ${item.ledgerLinks.map(href => `<a href="${esc(seeHref(href))}">${esc(ledgerLabel(href))}</a>`).join(', ')}` : '';
  const corrected = item.correction ? `<p>Corrected ${esc(newsLongDay(item.correction.date))}: ${esc(item.correction.text)}</p>` : '';
  const text = newsText(item, locale);
  const why = locale === 'en' ? 'Why it matters' : ui(locale).newsWhy;
  const source = locale === 'en' ? 'Source' : ui(locale).newsSource;
  return `<article class="news-item" id="${esc(newsAnchor(item))}"><${level}>${esc(item.headline)}</${level}><p>${esc(text.summary)}</p><p><strong>${esc(why)}:</strong> ${esc(text.whyItMatters)}</p><p>${esc(source)}: <a rel="noopener" href="${esc(item.source.url)}">${esc(item.source.name)}</a> · ${esc(newsLongDay(item.date))} · ${tags}${see}</p>${corrected}</article>`;
}
function newsArticleLd(item: NewsItem) {
  return {
    '@type': 'NewsArticle', headline: item.headline, description: item.summary, datePublished: item.publishedAt,
    dateModified: item.correction?.date ?? item.publishedAt, url: SITE_URL + newsItemPath(item), author: newsOrg, publisher: orgRef(),
    isBasedOn: item.source.url, citation: item.confirmedBy.map(c => c.url), about: item.tags, isAccessibleForFree: true, inLanguage: 'en', image: SITE_URL + OG_IMAGE_PATH,
  };
}
function newsListLd(urls: string[]) {
  return { '@context': 'https://schema.org', '@type': 'CollectionPage', mainEntity: { '@type': 'ItemList', itemListElement: urls.map((url, i) => ({ '@type': 'ListItem', position: i + 1, url })) } };
}
function latestNewsHtml(locale: Locale = 'en'): string {
  const items = latestNews(loadNews(), 3);
  if (!items.length) return '';
  const rows = items.map(item => `<li><a href="${esc(localizedHref(locale, newsItemPath(item)))}">${esc(item.headline)}</a><span class="meta">${esc(item.date)} · ${esc(item.source.name)}</span></li>`).join('');
  const heading = locale === 'en' ? 'Latest news' : ui(locale).latestNews;
  const more = locale === 'en' ? 'All news' : ui(locale).allNews;
  return `<section class="news-latest" aria-label="${esc(heading)}"><h2>${esc(heading)}</h2><ul>${rows}</ul><p><a href="${esc(localizedHref(locale, '/news'))}">${esc(more)}</a></p></section>`;
}
function newsSignupHtml(locale: Locale = 'en'): string {
  const action = process.env.NEWSLETTER_FORM_ACTION?.trim();
  const name = process.env.NEWSLETTER_NAME?.trim();
  if (!action || !name) return '';
  const u = locale === 'en' ? null : ui(locale);
  const email = u ? u.newsEmail : 'Email';
  const button = u ? u.newsButton : 'Get the Friday email';
  const help = u ? u.newsHelp : 'Weekly and free. A confirmation email will be sent, and you are subscribed only after you confirm. Unsubscribe anytime. Not investment advice.';
  return `<form class="news-signup" method="post" action="${esc(action)}" name="${esc(name)}"><label>${esc(email)} <input type="email" name="email_address" required autocomplete="email"></label> <button type="submit">${esc(button)}</button><p>${esc(help)}</p></form>`;
}
function newsIndexPage(): string {
  const doc = loadNews();
  const days = newsDays(doc).slice(0, 10);
  const week = [...doc.weeks].sort((a, b) => a.date < b.date ? 1 : -1)[0];
  const tags = NEWS_TAGS.map(tag => `<a class="tag" href="/news/tag/${tag}">#${tag}</a>`).join('');
  const prefix = days[0] ? `${newsMonDay(days[0].date)}: ` : '';
  return page({
    title: NEWS_INDEX_TITLE,
    description: describeHeadlines(prefix, days.flatMap(day => day.items.map(item => item.headline))),
    path: '/news', rss: true,
    jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'News', path: '/news' }]), newsListLd(days.flatMap(day => day.items.map(item => SITE_URL + newsItemPath(item))))],
    body: `<div class="legal"><h1>Tokenized commodities news</h1>
<p class="answer">${NEWS_LINE}</p>
<nav class="news-tags" aria-label="Tags">${tags}</nav>
${newsLedgerTabs()}
${newsSignupHtml()}
${days.map(day => `<h2>${esc(newsLongDay(day.date))}</h2>${day.items.map(item => newsCard(item, 'h3')).join('')}`).join('') || '<p>No news has been published yet.</p>'}
${hubLinks('en', directoryRows())}
<p>${week ? `<a href="/news/week/${esc(week.week)}">Weekly roundups</a> · ` : ''}<a href="/news/archive">News archive</a></p>
${NEWS_FOOT}</div>`,
  });
}
function newsArchivePage(doc: NewsFile): string {
  const days = newsDays(doc);
  const months = newsMonths(doc);
  const body = months.map(month => `<h2>${esc(month.label)}</h2><ul>${month.days.map(day => `<li><a href="/news/${esc(day.date)}">${esc(newsLongDay(day.date))}</a></li>`).join('')}</ul>`).join('');
  return page({
    title: NEWS_ARCHIVE_TITLE,
    description: describeHeadlines(days[0] ? `${newsMonDay(days[0].date)}: ` : '', days.flatMap(day => day.items.map(item => item.headline))),
    path: '/news/archive', rss: true,
    jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'News', path: '/news' }, { name: 'Archive', path: '/news/archive' }]), newsListLd(days.map(day => SITE_URL + `/news/${day.date}`))],
    body: `<div class="legal"><h1>Tokenized commodities news archive</h1><p class="answer">${NEWS_LINE}</p>${newsSignupHtml()}${body || '<p>No news has been published yet.</p>'}${NEWS_FOOT}</div>`,
  });
}
function newsDayPage(doc: NewsFile, date: string): string {
  const days = newsDays(doc);
  const day = days.find(entry => entry.date === date)!;
  const { prev, next } = dayNeighbors(days, date);
  const nav = `${prev ? `<a href="/news/${esc(prev)}">Previous day</a>` : ''}${prev && next ? ' · ' : ''}${next ? `<a href="/news/${esc(next)}">Next day</a>` : ''}`;
  return page({
    title: newsDayTitle(date),
    description: describeHeadlines(`${newsMonDay(date)}: `, day.items.map(item => item.headline)),
    path: `/news/${date}`, ogType: 'article', rss: true,
    jsonLd: [
      breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'News', path: '/news' }, { name: newsLongDay(date), path: `/news/${date}` }]),
      { '@context': 'https://schema.org', '@type': 'CollectionPage', url: `${SITE_URL}/news/${date}`, mainEntity: { '@type': 'ItemList', itemListElement: day.items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, item: newsArticleLd(item) })) } },
    ],
    body: `<div class="legal"><h1>${esc(newsDayTitle(date).replace(/ · ReserveWatch$/, ''))}</h1><p class="answer">${NEWS_LINE}</p>${nav ? `<p>${nav}</p>` : ''}${day.items.map(item => newsCard(item, 'h2')).join('')}${nav ? `<p>${nav}</p>` : ''}${newsSignupHtml()}${NEWS_FOOT}</div>`,
  });
}
function newsWeekPage(doc: NewsFile, id: string): string | null {
  const week = newsWeek(id, doc);
  if (!week) return null;
  const items = weekItems(week, doc);
  const shot = snapshotPath(week);
  const h1 = newsWeekTitle(week.week).replace(/ · ReserveWatch$/, '');
  return page({
    title: newsWeekTitle(week.week),
    description: clipAtWord(`${week.title}. ${week.intro}`),
    path: `/news/week/${week.week}`, ogType: 'article', rss: true,
    jsonLd: [
      breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'News', path: '/news' }, { name: h1, path: `/news/week/${week.week}` }]),
      { '@context': 'https://schema.org', '@type': 'NewsArticle', headline: h1, description: clipAtWord(`${week.title}. ${week.intro}`), datePublished: week.date, author: newsOrg, publisher: orgRef(), hasPart: items.map(item => ({ '@type': 'NewsArticle', headline: item.headline, url: SITE_URL + newsItemPath(item) })), ...(shot ? { isBasedOn: SITE_URL + shot } : {}), isAccessibleForFree: true, inLanguage: 'en', image: SITE_URL + OG_IMAGE_PATH },
    ],
    body: `<div class="legal"><h1>${esc(h1)}</h1><p class="answer">${esc(week.intro)}</p>${items.map(item => `<article class="news-item"><h2><a href="${esc(newsItemPath(item))}">${esc(item.headline)}</a></h2><p>${esc(item.summary)}</p><p>Source: <a rel="noopener" href="${esc(item.source.url)}">${esc(item.source.name)}</a></p></article>`).join('')}<h2>On the ledger this week</h2><ul>${week.ledgerNotes.map(note => `<li>${esc(note)}</li>`).join('')}</ul>${shot ? `<p><a href="${esc(shot)}">Ledger snapshot ${esc(week.snapshot)}</a></p>` : ''}${newsSignupHtml()}${NEWS_FOOT}</div>`,
  });
}
function newsTagPage(doc: NewsFile, tag: string, pageNo: number): string | null {
  if (!(NEWS_TAGS as readonly string[]).includes(tag) || !Number.isInteger(pageNo) || pageNo < 1) return null;
  const all = newsByTag(tag, doc);
  const pages = Math.max(1, Math.ceil(all.length / 30));
  if (pageNo > pages) return null;
  const slice = all.slice((pageNo - 1) * 30, pageNo * 30);
  const urlPath = pageNo > 1 ? `/news/tag/${tag}?page=${pageNo}` : `/news/tag/${tag}`;
  const title = newsTagTitle(tag as NewsTag);
  const h1 = title.replace(/ · ReserveWatch$/, '');
  const pager = `${pageNo > 1 ? `<a href="${pageNo === 2 ? `/news/tag/${tag}` : `/news/tag/${tag}?page=${pageNo - 1}`}">Previous page</a>` : ''}${pageNo > 1 && pageNo < pages ? ' · ' : ''}${pageNo < pages ? `<a href="/news/tag/${tag}?page=${pageNo + 1}">Next page</a>` : ''}`;
  return page({
    title, description: describeHeadlines(`${h1}: `, slice.map(item => item.headline)), path: urlPath,
    // Tag filters repeat items already on /news and /news/YYYY-MM-DD.
    noindex: true, canonical: true, rss: true,
    jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'News', path: '/news' }, { name: h1, path: `/news/tag/${tag}` }]), newsListLd(slice.map(item => SITE_URL + newsItemPath(item)))],
    body: `<div class="legal"><h1>${esc(h1)}</h1><p class="answer">${NEWS_LINE}</p>${slice.map(item => newsCard(item, 'h3')).join('') || '<p>No items with this tag yet.</p>'}${pager ? `<p>${pager}</p>` : ''}${NEWS_FOOT}</div>`,
  });
}
function homeAnswer(): string {
  if (!snap) return '';
  const summary = summarizeState(stateRows(), snap.updatedAt, snap.marketActivity);
  return `<p class="answer">${esc(stateAnswer(summary))}</p>${citeLine('/', snap.updatedAt)}`;
}
type TokenMeta = { id: string; name: string; displayCode: string; metal: string };
const tokenTitle = (t: TokenMeta) => t.displayCode === 'PAXG'
  ? 'PAXG gold commodity token on XRPL · ReserveWatch'
  : `${t.displayCode} on XRPL · ReserveWatch`;
function dated(iso: string | null | undefined): string | null {
  const day = (iso || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}
function readingParagraph(id: string, fact: Omit<ReadingFact, 'changedOn' | 'historyDays'>): string {
  return readingFactHtml({ ...fact, ...historyCue(id, DATA_DIR) });
}
const tokenDescription = (t: TokenMeta) => `${t.displayCode} (${METAL_NAME[t.metal] ?? t.metal}) on XRPL: supply, holders, issuer controls, and liquidity. Not a rating or proof of reserves.`;
function otherLedgerLinks(code: string): string {
  const links = [
    ...CHAIN_TOKENS.filter(item => item.displayCode === code).map(item => `<a href="/token/${esc(item.id)}">${esc(item.displayCode)} on ${item.ledger === 'solana' ? 'Solana' : 'Stellar'}</a>`),
    ...ETH_TOKENS.filter(item => item.displayCode === code).map(item => `<a href="/token/${esc(item.id)}">${esc(item.displayCode)} on Ethereum</a>`),
  ];
  return links.length ? ` · Other ledger: ${links.join(', ')}` : '';
}

function tokenPage(t: TokenReport) {
  const flagRows = ['globalFreeze', 'noFreeze', 'allowTrustLineClawback', 'requireAuthorization', 'allowTrustLineLocking', 'disableMasterKey', 'defaultRipple', 'depositAuth']
    .map(k => `<tr><td>${k}</td><td>${t.flags[k] === undefined ? '—' : t.flags[k] ? '<b>true</b>' : 'false'}</td></tr>`).join('');
  const poolRows = t.pools.map(p => p.exists
    ? `<tr><td>${esc(p.pair)}</td><td>${acct(p.account!)}</td><td>${fmt(p.tokenAmount, 4)} ${esc(t.displayCode)} / ${fmt(p.counterAmount, 4)} ${esc(p.counterAsset)}</td><td>${usd(p.tvlUsd)}</td><td>${usd(p.impliedUsdPerToken, 4)}</td><td>${fmt(p.tradingFeePct, 3)}%</td></tr>`
    : `<tr><td>${esc(p.pair)}</td><td colspan="5" class="muted">No pool (${esc(p.error)})</td></tr>`).join('');
  const bookRows = t.books.map(b => `<tr><td>${esc(b.pair)}</td><td>${usd(b.bestBidUsd, 4)} <span class="muted">(${b.fundedBids ?? b.bidCount}/${b.bidCount} funded)</span></td><td>${usd(b.bestAskUsd, 4)} <span class="muted">(${b.fundedAsks ?? b.askCount}/${b.askCount} funded)</span></td><td>${b.spreadPct == null ? '—' : fmt(b.spreadPct, 1) + '%'}</td></tr>`).join('');
  const holderRows = t.holders.topHolders.map(h => `<tr><td>${acct(h.account)}${h.label ? ` <span class="muted">(${esc(h.label)})</span>` : ''}</td><td>${fmt(h.balance, 4)}</td><td>${fmt(h.pct, 2)}%</td></tr>`).join('');
  const checks = t.checks.map(c => `<tr><td>${badge(c.severity)}</td><td>${esc(c.key)}</td><td>${esc(c.message)}</td></tr>`).join('');
  const productFaqs = tokenProductFaqs(t.id, readingDay());
  return page({
    title: tokenTitle(t), description: tokenDescription(t), path: `/token/${t.id}`,
    jsonLd: [
      breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'XRPL', path: '/' }, { name: commodityMeta(t.metal).title, path: classHref(commodityMeta(t.metal).slug) }, { name: t.name, path: `/token/${t.id}` }]),
      ...(productFaqs.length ? [faqPageLd(productFaqs)] : []),
      tokenThingLd({
        id: t.id, name: t.name, description: tokenDescription(t),
        properties: [
          { name: 'Circulating supply', value: t.supply.circulating == null ? 'Not measured' : String(t.supply.circulating) },
          ...(t.ethereumLock ? [{ name: 'Ethereum lock (not added to XRPL supply)', value: bridgeLockAmount(t.ethereumLock.balance, t.displayCode) }] : []),
          { name: 'Holders', value: String(t.holders.nonZero) },
          { name: '7-day volume', value: t.activity ? activityPlain(t.activity) : '' },
          { name: 'Legacy worst check', value: `${t.status}. The worst raw check. Not a credit rating or a buy or sell signal.` },
        ],
      }),
    ],
    body: `<h1>${esc(t.name)}${t.bridged ? ' <span class="pill">bridged</span>' : ''}${labelPill(t)}</h1>
${asOfBlock(t.updatedAt, 'en')}
${readingParagraph(t.id, { locale: 'en', name: t.name, code: t.displayCode, ledger: 'XRPL', metal: t.metal, supply: t.supply.circulating, holders: t.holders.nonZero, asOf: dated(t.updatedAt), volume: usdVolumeKind(!!(t.activity?.measured && t.activity.recent.complete && t.activity.usdPriced), t.activity?.recent.usdVolume) })}
${citeSummary(xrplCite(t))}
${attestationBlock(t.id)}
${renderDetailLead(t)}
<div class="card stats grid">
<div class="kv"><b>Issuer</b><span class="scrollcode">${acct(t.issuer)}</span></div>
<div class="kv"><b>Currency code</b><span class="scrollcode"><code>${esc(t.currency)}</code>${t.displayCode === t.currency ? '' : ` (${esc(t.displayCode)})`}</span></div>
<div class="kv"><b>Commodity class</b><a href="/commodities/${esc(commodityMeta(t.metal).slug)}">${esc(commodityMeta(t.metal).title)}</a>${t.tokenization === 'represented' ? '<div class="muted">represented asset (issuer-held record)</div>' : ''}</div>
<div class="kv"><b>Unit</b>${t.gramsPerToken > 0 ? `1 token = ${fmt(t.gramsPerToken, 4)} g ${esc(METAL_NAME[t.metal] ?? t.metal)}` : esc(t.unitText ?? 'Not published by the issuer')}</div>
<div class="kv"><b>Domain (on-ledger)</b>${esc(t.domain ?? '—')}<div class="muted">${t.domainVerified === true ? '✔ verified via xrp-ledger.toml' : t.domainVerified === false ? '✖ not verified' : 'no domain claim'}</div></div>
<div class="kv"><b>Raw obligations</b>${fmt(t.supply.rawObligations, 4)}</div>
<div class="kv"><b>Treasury excluded</b>${fmt(t.supply.treasury, 4)}</div>
<div class="kv"><b>Circulating</b>${t.supply.circulating == null ? 'Not measured' : `${fmt(t.supply.circulating, 4)} ${esc(t.displayCode)}`}</div>
${t.ethereumLock ? bridgeLockHtml({ balance: t.ethereumLock.balance, holder: t.ethereumLock.holder, token: t.ethereumLock.token, code: t.displayCode, sourceUrl: t.ethereumLock.sourceUrl }) : ''}
<div class="kv"><b>Implied value @ spot</b>${usd(t.supply.circulating != null && t.spot.usdPerToken != null ? t.supply.circulating * t.spot.usdPerToken : null, 0)}</div>
<div class="kv"><b>Spot ${esc(METAL_NAME[t.metal] ?? t.metal)}</b>${t.spot.unsupported ? `<span class="muted">No public spot reference used for ${esc(METAL_NAME[t.metal] ?? t.metal)} — price vs spot not measured</span>` : `${usd(t.spot.usdPerOz)}/${esc(t.spot.unitLabel ?? commodityMeta(t.metal).unitLabel)} → ${usd(t.spot.usdPerToken)}/token<div class="muted">${esc(t.spot.source)}</div>`}</div>
<div class="kv"><b>On-ledger price</b>${usd(t.peg.referenceUsd, 4)} <div class="muted">${esc(t.peg.source ?? 'none')}</div></div>
<div class="kv"><b>Peg deviation</b>${t.peg.deviationPct == null ? '—' : t.peg.reliable ? fmt(t.peg.deviationPct, 2) + '%' : `<span class="muted">not meaningful (raw ${fmt(t.peg.deviationPct, 1)}%)</span>`}${t.peg.note ? `<div class="muted">${esc(t.peg.note)}</div>` : ''}</div>
<div class="kv"><b>Transfer fee</b>${fmt(t.transferFeePct, 3)}%</div>
<div class="kv"><b>Trust lines / holders</b>${fmt(t.holders.trustlines, 0)} / ${fmt(t.holders.nonZero, 0)}</div>
<div class="kv"><b>Frozen lines</b>${fmt(t.holders.frozenLines, 0)} (${fmt(t.holders.frozenBalance, 4)} tokens)</div>
<div class="kv"><b>Ledger</b>${esc(t.ledgerIndex ?? '—')}</div>
</div>
${evidenceRowHtml(t.id, xrplFlags(t.flags), xrplExplorers(t.issuer))}
${sparkSection(t.id, DATA_DIR)}
${dailyTrendSection(t.id, 'xrpl', 'en', DATA_DIR)}
<details class="fold"><summary>Raw automated checks</summary><div class="fold-body">
<p class="muted">These severities are the legacy model. They are not relabeled. One WARN still makes the legacy overall WARN, including a feature or a gap. The comparison above is a separate reading of the same facts. Historical snapshots keep the legacy labels they were published with.</p>
<div class="table-wrap"><table>${checks}</table></div></div></details>
<details class="fold"><summary>Issuer control flags</summary><div class="fold-body"><div class="table-wrap"><table><tr><th>Flag</th><th>Value</th></tr>${flagRows}</table></div></div></details>
<details class="fold"><summary>Pools, order book, and holders</summary><div class="fold-body">
<h3>AMM pools</h3><p class="muted">Pools against XRP, RLUSD and USDV (Valtorum USD) are read and added together for depth${t.liquidity ? ` — total ${usd(t.liquidity.totalUsd, 0)}${t.liquidity.quoteAssets.length ? ` via ${esc(t.liquidity.quoteAssets.join(' + '))}` : ''}` : ''}. RLUSD and USDV are valued at a nominal $1; the on-ledger price is TVL-weighted across live pools.</p><div class="table-wrap"><table><tr><th>Pair</th><th>AMM account</th><th>Reserves</th><th>TVL</th><th>Implied $/token</th><th>Fee</th></tr>${poolRows}</table></div>
<h3>DEX order book</h3><div class="table-wrap"><table><tr><th>Pair</th><th>Best bid</th><th>Best ask</th><th>Spread</th></tr>${bookRows}</table></div>
<h3>Top holders, excluding treasury</h3><div class="table-wrap"><table><tr><th>Account</th><th>Balance</th><th>% of non-treasury</th></tr>${holderRows}</table></div>
</div></details>
<details class="fold"><summary>Notes</summary><div class="fold-body"><ul>${t.notes.map(n => `<li>${esc(n)}</li>`).join('')}${t.website ? `<li>Issuer info: <a href="${esc(t.website)}" target="_blank" rel="noopener">${esc(t.website)}</a></li>` : ''}</ul></div></details>
${t.errors.length ? `<h3>Fetch errors</h3><ul>${t.errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
<details class="fold"><summary>Embed this reading</summary><div class="fold-body"><p>The image links back to this page. It is a measured line, not a rating.</p><img src="/badge/${esc(t.id)}.svg" alt="${esc(t.name)} on ReserveWatch" width="${BADGE_WIDTH}" height="${BADGE_HEIGHT}"><pre><code>${esc(badgeEmbed({ pageUrl: SITE_URL + '/token/' + t.id, imageUrl: SITE_URL + '/badge/' + t.id + '.svg', name: t.name, symbol: t.displayCode }))}</code></pre></div></details>
${embedFoldHtml(t.id)}
${vaultsPublic() ? tokenVaultLine(vaultsSnap, t.issuer, t.currency) : ''}
<p class="muted">JSON: <a href="/api/tokens/${esc(t.id)}">/api/tokens/${esc(t.id)}</a> · More ${esc(METAL_NAME[t.metal] ?? t.metal)} tokens: <a href="${classHref(commodityMeta(t.metal).slug)}">${esc(commodityMeta(t.metal).title)} on XRPL</a>${otherLedgerLinks(t.displayCode)} · <a href="/methodology">How checks work</a></p>
${historySection(t.id, DATA_DIR)}
${productFaqs.length ? faqBlockHtml(productFaqs) : ''}
${citeLine('/token/' + t.id, t.updatedAt)}` });
}

// ---------- Legal / info pages (plain-language; not legal advice — have counsel review before relying on them) ----------
const legalPage = (title: string, path: string, description: string, html: string, updated = LEGAL_UPDATED) => page({
  title: `${title} · ReserveWatch`, description, path,
  body: `<div class="legal"><h1>${esc(title)}</h1><p class="muted">Last updated ${updated}</p>${html}</div>` });
const mail = () => `<a href="mailto:${esc(CONTACT_EMAIL)}">${esc(CONTACT_EMAIL)}</a>`;

const DISCLAIMER = `
<p><b>${SITE_NAME} publishes automated readings of public XRPL, Solana, Stellar, and Ethereum data. Supplies are listed per ledger and never added together. It is not investment, financial, legal, accounting, or tax advice, and it is not a recommendation to buy, sell, or hold any token.</b></p>
<ul>
<li><b>On-ledger data only.</b> Supply, holders, issuer flags, AMM pools, and order books come from public XRPL servers. Spot prices for gold, silver, platinum and palladium come from a public third-party price API; other commodity classes are not compared with a spot price. ${SITE_NAME} does not audit, inspect, or attest to any vault, custodian, or reserve, and on-ledger supply is not proof of reserves.</li>
<li><b>Labels are automated readings, not recommendations.</b> The comparison separates measured facts, issuer features (such as clawback or restricted access), and information gaps from active problems. The legacy "OK", "WARN", and "CRITICAL" overall is the worst raw check. A measured reading is not a statement that a token is safe or fully backed. None of these are credit ratings, buy or sell signals, opinions on solvency, or statements about anyone's conduct.</li>
<li><b>No endorsement, no accusation.</b> Listing a token does not mean ${SITE_NAME} endorses it. "Records conflict" means the project's published list does not include the account. "Issuer link not confirmed" means the project has not published a listing. Neither is an allegation of fraud or of anyone's conduct.</li>
<li><b>Accuracy.</b> Data can be delayed, incomplete, or wrong (for example when public servers or the price API are unavailable). Always confirm with the issuer's own documentation and an independent explorer before acting.</li>
<li><b>Independence.</b> ${SITE_NAME} is independent and is not affiliated with Ripple, the XRPL Foundation, or any issuer shown. Trademarks and token names belong to their owners and are used only to identify the tokens.</li>
<li><b>Your risk.</b> Digital assets can lose all value. You are responsible for your own decisions; consider speaking with a licensed professional.</li>
</ul>
<p>Issuers who believe a reading is wrong can reach us at ${mail()}; see <a href="/contact">Contact</a>.</p>`;

const TERMS = `
<p>By using ${SITE_NAME} (the website and its JSON API) you agree to these terms. If you do not agree, please do not use the site.</p>
<ol>
<li><b>Informational service.</b> The site provides automated, informational readings of public blockchain data as described in the <a href="/disclaimer">Disclaimer</a>. Nothing on the site is an offer, solicitation, or advice of any kind.</li>
<li><b>No warranty.</b> The site and data are provided "as is" and "as available", without warranties of any kind, express or implied, including accuracy, completeness, availability, or fitness for a particular purpose.</li>
<li><b>Limitation of liability.</b> To the fullest extent permitted by law, ${SITE_NAME} and its operators are not liable for any loss or damage arising from use of, or reliance on, the site or its data.</li>
<li><b>Acceptable use.</b> Do not attempt to disrupt the service, bypass rate limits, or overload it with automated requests. Reasonable use of the public JSON API is welcome; please cache responses and attribute "${SITE_NAME}" when you republish readings.</li>
<li><b>Third-party links and data.</b> Links to explorers, issuers, and other sites are for convenience. We do not control and are not responsible for third-party content.</li>
<li><b>No accounts, no wallets.</b> The site never asks for wallet seeds, private keys, or payments. Anyone asking for them in our name is not us.</li>
<li><b>Changes.</b> We may update the site, its checks, or these terms at any time; the "last updated" date above will change when we do.</li>
</ol>
<p>Questions about these terms: ${mail()}.</p>`;

const CONTACT = `
<p>Email: ${mail()}</p>
<ul>
<li><b>Issuers and projects:</b> to correct a reading, confirm which XRPL issuer accounts are yours, or have an "Unverified listing" reviewed, please include the issuer address and a link to your official documentation or <code>xrp-ledger.toml</code>.</li>
<li><b>Data or bug reports:</b> include the token page URL and what you expected to see.</li>
<li><b>Press and partnerships:</b> general inquiries welcome.</li>
</ul>
<p class="muted">We never ask for seeds, private keys, or payments by email. We aim to reply within a few business days.</p>`;

// ---------- Methodology / About (plain language; describes the real rules in monitor.ts) ----------
const n0 = (n: number) => n.toLocaleString('en-US');
const METHODOLOGY = () => `
<p class="notice"><b>Short version:</b> ${SITE_NAME} reads public data from the XRP Ledger and compares each commodity token it tracks (today ${trackedClassList()}) on three questions: what the market shows, what the issuer can do, and whether public records confirm the account. It is <b>not an audit</b>, <b>not proof of reserves</b>, and <b>not investment advice</b>. Nothing on the comparison is a buy or no-buy rating.</p>

<h2 id="readings">How a reading is taken</h2>
<p>${SITE_NAME} is run by Josh Smith, independently. It is not affiliated with Ripple, the XRPL Foundation, the Stellar Development Foundation, or any issuer it lists. The same rules apply to every token. Who publishes the site: <a href="/about">About</a>.</p>
<p>A reading is an automated pull of public data, plus fields derived from those numbers under the rules on this page. The sources are:</p>
<ul>
<li><b>XRP Ledger.</b> Public mainnet servers: account info, gateway balances, trust lines, AMM pools, and order books. Issuer settings such as freeze, clawback, and Allow Trust Line Locking are read from the account.</li>
<li><b>Solana.</b> A public RPC: <code>getTokenSupply</code> and <code>getAccountInfo</code> for supply and mint or freeze authority. How it works: <a href="/learn/solana-commodity-token-supply">Solana token supply</a>.</li>
<li><b>Stellar.</b> Horizon for a classic asset, and a public Soroban RPC <code>total_supply</code> for a SEP-41 contract. How the Stellar gold figures are built: <a href="/learn/stellar-gold-supply">Stellar gold supply</a>.</li>
<li><b>Ethereum.</b> Public JSON-RPC: <code>totalSupply</code>, <code>decimals</code>, and the issuer controls the contract exposes. Each contract address comes from the issuer's own published list. How it works: <a href="/learn/ethereum-commodity-token-supply">Ethereum token supply</a>.</li>
<li><b>Metal prices.</b> A public spot price per troy ounce for gold, silver, platinum, and palladium, converted by the weight the issuer says one token represents. Other commodities are not compared with a guessed spot price.</li>
<li><b>Issuer reports.</b> The <a href="/attestations">registry</a> stores dates, the engagement type in the report's words, the firm, and the PDF with its SHA-256. A custodian list, when one is on file, is labeled as a custodian document and does not replace the independent report.</li>
</ul>
<p>Live ledger readings refresh about every ${Math.round(POLL_SEC / 60)} minutes. A weekly <a href="/snapshots">snapshot</a> freezes one copy and is not rewritten. The registry shows the date it was last checked. A newer issuer PDF is published only after a person reads it.</p>
<h3>Limits of what is measured</h3>
<ul>
<li>The ledger count is tokens. It does not show that a commodity exists, is in a vault, or can be redeemed.</li>
<li>A missing figure is not measured. It is not stored as zero, and it is not a finding about the issuer.</li>
<li>Supplies and dollar totals are listed per ledger and are not added together.</li>
<li>A thin pool, or no pool, is not a broken peg. The peg rules are below.</li>
<li>An issuer flag is a control the account has. It is not, by itself, an event that has happened.</li>
<li>XRPL lending loans, when those amendments are enabled, have no collateral asset on the ledger. <a href="/learn/xrpl-lending-loans-collateral">That limit</a> and the <a href="/learn/xrpl-lending-vault-glossary">vault glossary</a>.</li>
</ul>
<p>Vault reserve readings, when they are published, are licensed CC BY 4.0. The terms are on the <a href="/license">data licence page</a> (<a href="/license#vaults">vault section</a>). Commodity-token readings, weekly snapshots, news, and page text follow the <a href="/license#reuse-note">reuse note</a> on that same page. Credit ${SITE_NAME} and link the page a figure came from. A one-token frame with that credit is at <a href="${EMBED_PATH}">/embed</a>.</p>

<h2>The comparison</h2>
<p>The home page, each token page, and each commodity page lead with three categories. Every fact in a category keeps its own label. A missing measurement does not hide a measured fact, and an issuer power is not painted as an active problem.</p>
<ul>
<li><b>Market, liquidity and peg.</b> Whether an AMM pool exists, how much value it holds, and — only when that pool is deep enough — how far the on-ledger price sits from spot.</li>
<li><b>Issuer controls.</b> Powers and structure: clawback, RequireAuth, the ability to freeze, holder concentration, and whether a freeze is actually on.</li>
<li><b>Identity and verification.</b> Whether the issuer's own website lists the account, whether a project link is simply unpublished, or whether the project's records disagree with the account.</li>
</ul>
<h3>What the labels mean</h3>
<ul>
<li><span class="chip tone-measured"><span class="kicker">Measured</span></span> — a reading we could take. Examples: AMM liquidity at or above about $${n0(LOW_LIQ_USD)}, a reliable price within ${PEG_WARN_PCT}% of spot, two-way confirmation in <code>xrp-ledger.toml</code>, or NoFreeze set. <b>Measured is not "safe"</b> and not a backing guarantee. It means this particular fact was observed.</li>
<li><span class="chip tone-feature"><span class="kicker">Feature</span></span> — an issuer power or holder structure that is on: clawback, restricted access (RequireAuth), a concentrated holder, or the retained ability to freeze lines. The chip explains the holder implication. It is not an adverse event. It is also not risk-free. A few measured non-events use the same neutral style with the kicker <b>Noted</b> (frozen lines that hold none of the supply, a transfer fee above 1%, zero circulating supply).</li>
<li><span class="chip tone-gap"><span class="kicker">Not measurable</span></span> or <span class="chip tone-gap"><span class="kicker">Not confirmed</span></span> — the data is missing. <b>No pool is not a broken peg.</b> A thin pool is not a graded peg break. <b>An unconfirmed issuer link is not a fraud finding.</b> A domain file that does not list the account is not the same thing as a project token list that leaves the account out.</li>
<li><span class="chip tone-warn"><span class="kicker">Caution</span></span> and <span class="chip tone-critical"><span class="kicker">Critical</span></span> — reserved for a specific active problem or for conflicting public records. They are not accusations of conduct.</li>
</ul>
<h3>What is allowed to show Caution or Critical</h3>
<ul>
<li><b>Critical — Global Freeze is on</b>, so the token cannot move between holders.</li>
<li><b>Critical — Discontinued.</b> The issuer has publicly said the token is not redeemable.</li>
<li><b>Critical — Issuer account not found</b> on the ledger.</li>
<li><b>Critical — Most of the supply is frozen</b> on individual trust lines (more than half of circulating).</li>
<li><b>Caution — a measurable slice of supply is frozen</b> (more than a dust balance, up to half). Lines that hold about none of the supply stay Noted, and the raw check below still records them.</li>
<li><b>Caution or Critical — a reliable peg gap.</b> Only when AMM pools hold at least about $${n0(LOW_LIQ_USD)}. From ${PEG_WARN_PCT}% up to ${PEG_CRIT_PCT}% is Caution. ${PEG_CRIT_PCT}% or more is Critical. A large raw print from a thin pool is <b>not measurable</b>, not Critical.</li>
<li><b>Critical — records conflict.</b> The project's published token list or <code>xrp-ledger.toml</code> does not include the account the issuer points at. Identity and backing could not be confirmed from those sources. That is conflicting evidence. It is not a fraud finding, and it does not by itself state that the token is unbacked.</li>
</ul>
<p>The rules live in <code>src/presentation.ts</code> (model <code>${PRESENTATION_MODEL}</code>). Thresholds are the same constants the raw checks use (<code>LOW_LIQUIDITY_USD</code>, <code>PEG_WARN_PCT</code>, <code>PEG_CRIT_PCT</code>, <code>CONCENTRATION_WARN_PCT</code>). The comparison does not invent prices, supplies, or issuers.</p>

<h2>Legacy overall: OK, WARN, CRITICAL</h2>
<p>Each token still gets the raw checks in the table at the bottom of its page. Every check is marked ${badge('ok')}, ${badge('warn')} or ${badge('critical')}. The <b>legacy overall</b> is the <b>worst</b> of those checks. One WARN check makes the legacy overall WARN, even when the comparison calls that same fact a feature or a gap. One CRITICAL check makes it CRITICAL.</p>
<p>That overall is what <code>/api/tokens</code> returns as <code>status</code>, what the <a href="/alerts">alert log</a> follows, and what <a href="/snapshots">weekly snapshots</a> and dated <a href="/briefs">briefs</a> were published with. This change does not rewrite those severities and does not relabel a past snapshot. The comparison is an added <code>presentation</code> object on the live JSON. Old clients that read only <code>status</code> and <code>checks</code> see the same aggregate as before.</p>
<ul>
<li>${badge('ok')} — none of the raw checks tripped. It does <b>not</b> mean the token is safe, fully backed, or a good buy.</li>
<li>${badge('warn')} — a raw check tripped. On the comparison, that same fact may be a feature (clawback, concentration), a gap (no pool, peg not measurable, issuer link not confirmed), or a real caution (a reliable peg gap, a material freeze).</li>
<li>${badge('critical')} — a raw check for an active limit or for conflicting issuer records. The comparison shows that same fact as Critical.</li>
</ul>
<h3>Raw checks that still make the legacy overall CRITICAL</h3>
<ul>
<li><b>Unverified listing.</b> The issuer account does not appear on the published token list of the project it points to, so we could not confirm who issued it.</li>
<li><b>Discontinued.</b> The issuer has publicly said the token is discontinued (no longer redeemable).</li>
<li><b>Issuer account not found</b> on the ledger.</li>
<li><b>Global Freeze is on</b>, which means the token cannot move between holders.</li>
<li><b>More than half</b> of the circulating supply sits in individually frozen trust lines.</li>
<li><b>Price far from spot:</b> the on-ledger price is ${PEG_CRIT_PCT}% or more away from the spot metal price, measured from an AMM pool deep enough to trust (see below).</li>
</ul>
<h3>Raw checks that still make the legacy overall WARN</h3>
<p>These severities are unchanged. The comparison reads the same facts and may label them Feature, Noted, or Not measurable / Not confirmed instead of a warning badge. The raw row is still WARN, so the legacy overall stays WARN.</p>
<ul>
<li><b>Issuer link unconfirmed.</b> Third-party registries attribute the account to a project, but the project publishes no <code>xrp-ledger.toml</code> or official page listing it. (Different from "Unverified listing", where the project's own list contradicts the account.)</li>
<li><b>Clawback is enabled</b> — the issuer can take tokens back from holders. This is WARN, not CRITICAL, because some regulated issuers use it on purpose.</li>
<li>Some trust lines are individually frozen (but 50% of supply or less).</li>
<li>The issuer's website (the on-ledger Domain) does not confirm the issuer in its <code>xrp-ledger.toml</code> file.</li>
<li>A transfer fee above 1%.</li>
<li>No circulating supply outside the issuer and its known treasury wallets.</li>
<li>No AMM pool against XRP, RLUSD or USDV, or pools holding less than about $${n0(LOW_LIQ_USD)} in total.</li>
<li>The price is ${PEG_WARN_PCT}% or more (but under ${PEG_CRIT_PCT}%) from spot, or the price <b>cannot be measured</b> at all.</li>
<li>The spot metal price could not be loaded, or the commodity has no public spot reference (oil, energy, diamonds, crops and similar), so price vs spot is not measured.</li>
<li>One holder (not counting the issuer, treasury, or AMM pools) owns ${CONC_WARN_PCT}% or more of the supply.</li>
</ul>
<h3>Raw checks shown as OK for context</h3>
<p>Some facts are listed as OK on the raw table because they are normal and useful to know: the issuer can still freeze lines, holders must be authorized (RequireAuth), the master key is disabled, a small transfer fee, a verified domain, and a price within ${PEG_WARN_PCT}% of spot. The comparison still shows RequireAuth as a <b>Feature</b> (restricted access) and a verified domain as <b>Measured</b> (identity confirmed). An OK raw check is not a safety rating.</p>

<h2>XRPL basics: trust lines, freeze and clawback</h2>
<ul>
<li><b>Trust line.</b> On the XRP Ledger, you must open a "trust line" to an issuer before you can hold its token. The issuer's total outstanding tokens are the sum of all those lines. We subtract balances held by the issuer's known treasury wallets to get <b>circulating supply</b>.</li>
<li><b>Freeze.</b> An issuer can freeze one holder's trust line, or turn on a <b>Global Freeze</b> that stops the token from moving between holders. <b>NoFreeze</b> permanently gives up individual freeze and deep freeze. It does not stop the issuer from turning Global Freeze on, and then the issuer cannot turn Global Freeze off. Deep freeze is a stricter freeze on one line. <a href="/learn/clawback-freeze-trust-lines">Details and the other ledgers</a>.</li>
<li><b>Clawback.</b> If the issuer turned on <code>allowTrustLineClawback</code>, it can pull tokens back out of a holder's account. This can be used for legal or compliance reasons, but it means holders do not have final control of their balance.</li>
<li><b>RequireAuth.</b> The issuer must approve each trust line before it can hold tokens.</li>
</ul>
<p>These are settings on the issuer's account. We read them directly from the ledger; we do not judge why an issuer chose them.</p>

<h2 id="peg">How peg vs spot is measured</h2>
<ol>
<li><b>Spot price.</b> For gold, silver, platinum and palladium we load the spot price per troy ounce from a public price API, then convert it to a price per token using how many grams each token claims to represent. Other commodities (oil, natural gas, electricity, uranium, copper, diamonds, timber, crops) have no single public spot price that maps onto a token, so we do not compare them with spot — their pages say "price vs spot not measured" rather than guess. Each <a href="/commodities">commodity page</a> explains why.</li>
<li><b>On-ledger price.</b> We look at the token's AMM pools against XRP, RLUSD and USDV (Valtorum USD — many Assetiko pairs trade against it) and add their depth together. The price is a TVL-weighted average across the live pools, so deeper pools count more, and the token page names which pools contributed. RLUSD and USDV are valued at a nominal $1 each; we do not check those stablecoins' own reserves, and USDV is never graded as a commodity. If there is no AMM pool, we look at the DEX order book and use the middle of the best bid and best ask, but only if the gap between them is ${MAX_SPREAD_PCT}% or less.</li>
<li><b>Deviation.</b> We compare the two: how many percent above or below spot the on-ledger price is.</li>
</ol>
<h3>When the peg cannot be measured</h3>
<p>A small pool can show a price far from spot simply because nobody has traded it back into line. That is not the same as a broken peg. So we only <b>grade</b> the deviation when the price comes from an AMM pool holding at least about $${n0(LOW_LIQ_USD)}. A DEX order book mid-price is never treated as reliable, because we do not measure its depth.</p>
<p>In those cases the comparison says <b>Peg not measurable</b> (a gap, not a Caution or Critical). The raw check still reads "Peg not measurable" and is still ${badge('warn')}, which can make the legacy overall WARN. The same gap is used when there is no pool and no usable two-sided order book, or when the spot price is unavailable. No pool is not a broken peg.</p>
<p>Even a reliable reading only says what the token <i>trades</i> for on the ledger. It says nothing about whether metal, or any other commodity, exists in a vault or warehouse.</p>
<h3>Represented assets</h3>
<p>Some commodity tokens (for example energy and diamond collections) are what RWA.xyz calls <b>represented</b> assets: record-keeping tokens held on the issuer's own platform, often by one inventory account, rather than tokens sold to the public. For these, a single dominant holder and no AMM pool are expected. We still run every check and show the result; the token page marks the asset as represented.</p>

<h2>What "Unverified listing" means — and does not mean</h2>
<p><b>It means:</b> public records disagree. The issuer account points to a project, but that project's published token list does not include this issuer. Identity and backing could not be confirmed from those sources. The comparison shows this as <span class="chip tone-critical"><span class="kicker">Critical</span>Records conflict</span>. The raw check is still CRITICAL, so the legacy overall stays CRITICAL.</p>
<p><b>"Issuer link unconfirmed" is different.</b> Third-party registries attribute the account to a project, but the project publishes no page or <code>xrp-ledger.toml</code> listing it. Nothing in our reading contradicts the link. The comparison shows <span class="chip tone-gap"><span class="kicker">Not confirmed</span>Issuer link not confirmed</span>. The raw check is still WARN. Not confirmed is not a fraud finding.</p>
<p><b>Neither label</b> is an accusation, a solvency opinion, or a statement that a token is unbacked. A token without the label is not thereby safe or fully backed. If you run the issuer, <a href="/contact">contact us</a> with proof and we will review the listing.</p>
<p>A domain file that is missing is its own gap ("Domain not confirmed"). It is not, by itself, the records-conflict caution. Longer explainer: <a href="/learn/unverified-listings">what the labels mean</a>. Peg details: <a href="/learn/peg-vs-spot">peg vs spot</a>. Terms: <a href="/learn/glossary">glossary</a>.</p>

<h2>Where the data comes from and how often</h2>
<p>All ledger data comes from public XRPL mainnet servers (account info, gateway balances, trust lines, AMM info and order books). We refresh about every ${Math.round(POLL_SEC / 60)} minutes. When a token's label changes, the change and its reasons are saved in the <a href="/alerts">alert log</a>. The raw readings are free as JSON at <a href="/api/tokens">/api/tokens</a>. Data can be late, missing or wrong if a server or the price API has problems.</p>

<h2>Trading volume</h2>
<p>A separate reading, not a health label. For each tracked commodity token, ReserveWatch counts DEX fills and AMM swaps against XRP, RLUSD, and USDV over the last 7 days and the 7 days before that. The count comes from XRPL Meta's exchange list, which is indexed from public ledger history. Each row's size is the quote amount and its price is quote per token, so the token amount is quote ÷ price. Dollars are that quote amount times the quote's USD price: the current XRP/USD for an XRP leg, and a nominal $1 for RLUSD and USDV. Those stables are not added as commodity tokens. Where a spot price per token exists, a fill more than 5× away from spot is left out. If the left-out fills are larger than the fills kept, that week is not measured. The week-over-week change adds only tokens with a dollar figure for both weeks, so a week that is not measured cannot set it. If the list is cut off inside the window, the total is <b>not measured</b> rather than shown as zero. A complete list with no fills is a measured zero, and that is not a warning. Weekly snapshots saved before this reading do not contain volume, and those weeks were not reconstructed.</p>

<h2>What this is not</h2>
<ul>
<li><b>Not an audit.</b> We do not visit, inspect or verify any vault, custodian, or bank account.</li>
<li><b>Not proof of reserves.</b> On-ledger supply shows how many tokens exist, not how much metal or other commodity backs them.</li>
<li><b>Not investment advice.</b> Comparison labels and the legacy overall are not ratings, recommendations, or opinions on solvency. Do your own research and confirm with the issuer and an independent explorer. See the full <a href="/disclaimer">disclaimer</a>.</li>
</ul>
<p>Short answers to common questions are on the <a href="/faq">FAQ</a>.</p>

<h2>Solana and Stellar</h2>
<p>The home page defaults to the XRP Ledger. Solana and Stellar are separate readings. A failed read on one ledger does not change the others.</p>
<p><b>Solana.</b> Supply and mint or freeze authority come from a public Solana RPC (<code>getTokenSupply</code> and <code>getAccountInfo</code>). Holder count is not available on this ledger yet when the public endpoint does not return it. That gap is not a penalty. A mint or freeze authority is an issuer control, the same kind of fact as an XRPL flag. It is not an event.</p>
<p><b>Stellar.</b> A classic asset is read from Horizon: supply, trustlines, and the issuer flags AUTH_REQUIRED, AUTHORIZATION_REVOCABLE, and CLAWBACK. A SEP-41 contract supply is a Soroban <code>total_supply</code> call. Published contract controls, such as a blocklist, forced transfer, and named roles, are shown as issuer features. They are not an event. Trustlines are accounts, not proof of metal.</p>
<p><b>Price vs spot</b> uses a public quote when the endpoint returns one. A thin quote is shown and is not graded. Solana does not publish an AMM table or an order book. On Stellar, a classic asset shows Horizon AMM pool reserves and order-book depth. A SEP-41 contract is not in those classic reads, so that line says Not measured. A missing read is not zero. 7-day volume is a separate labeled figure for each ledger. ${SOLANA_VOLUME_METHOD} Stellar sums Horizon SDEX trade aggregations against USD stables. Aqua volume is not included. A classic asset with 0 issued is labeled "No market / 0 issued". Those totals are not added to the XRP Ledger total or to each other. A missing read is not measured, not zero. A Solana total is shown only when every Solana token was measured. Bridged tokens are labeled bridged. None of these readings is a vault check, an audit, or a reason to buy or sell.</p>
<p>Claimable balances are Stellar's built-in way to lock tokens for a named recipient, optionally with time conditions. ReserveWatch counts open claimable balances and the amount held for each classic Stellar asset. That is not XRPL trust-line locking. Solana has no such line on these pages.</p>

<h2 id="ethereum">Ethereum</h2>
<p>PAXG and XAUT on Ethereum are read through public JSON-RPC, with fallback endpoints: <code>totalSupply</code>, <code>decimals</code>, and the issuer controls the contract exposes, such as a pause function, an owner role, an address freeze or blocklist function, and the upgradeable proxy admin. Those are issuer controls, not events. Each contract address comes from the issuer's own published list. The page shows on-chain supply compared with the issuer's attested token count. Ethereum supply is not added to any other network.</p>

<h2 id="attestations">Issuer reports</h2>
<p>The <a href="/attestations">attestation registry</a> stores the reserve date, the report signed date, the engagement type in the report's words, the firm, and the source PDF with its SHA-256 as separate fields. ${esc(NEXT_REPORT_RULE)} ${esc(COVERAGE_RULE)} Corrections are listed in the <a href="${CORRECTIONS_PATH}">corrections log</a>.</p>${vaultsChrome() ? `
<h2 id="vaults">Vault reserves (XRPL lending vaults)</h2>
${methodNote()}
<p><b>Neutrality policy.</b> ${NEUTRALITY.slice(0, 4).map(n => esc(n.k)).join(' · ')}. Full text, corrections policy and versioned changelog (${esc(VAULTS_METHOD_VERSION)}): <a href="${VAULTS_METHOD_PATH}#neutrality">Vault reserves methodology</a>.</p>
<p>Readings: <a href="${VAULTS_PATH}">Vault reserves</a> · <a href="${VAULTS_PATH}/snapshots">daily snapshots</a>.</p>` : !VAULTS.network ? `
<h2 id="vaults">Vault reserves (XRPL lending vaults)</h2>
<p>This section is not live yet. A public status page at <a href="${VAULTS_PATH}">/vaults</a> reports amendment majority and the earliest activation times, which hold only if the majority holds. XRPL lending loans carry no on-ledger collateral: <a href="${LEARN_LOANS_PATH}">explainer</a>.</p>` : ''}`;

const ABOUT = () => `
<p><b>${SITE_NAME}. ${TAGLINE}.</b> It reads public XRPL, Solana, Stellar, and Ethereum data for tokenized commodities — on the XRP Ledger today ${trackedClassList()} — and compares issuer controls, liquidity, and public verification. Supplies are listed per ledger and never added together. The legacy OK / WARN / CRITICAL overall is still published, separately, as the worst raw check.</p>

<h2>What it watches</h2>
<p>Right now ${SITE_NAME} tracks tokenized commodities on XRPL, Solana, Stellar, and Ethereum. Supplies are listed per ledger and never added together. The XRP Ledger list has ${TOKENS.length} tokens:</p>
<ul>${TOKENS.map(t => `<li><a href="/token/${esc(t.id)}">${esc(t.name)}</a> <span class="muted">— ${esc(METAL_NAME[t.metal] ?? t.metal)}${t.label ? ` · ${esc(t.label)}` : ''}</span></li>`).join('')}</ul>
<p>Solana and Stellar commodity tokens have their own pages. Gold is linked from <a href="/gold">gold</a>. Stellar silver, platinum, palladium, and zinc are linked from their class pages. No silver commodity token is tracked on Solana. A Solana or Stellar reading is not a vault check.</p>
<ul>${CHAIN_TOKENS.map(t => `<li><a href="/token/${esc(t.id)}">${esc(t.name)}</a> <span class="muted">— ${t.ledger === 'solana' ? 'Solana' : 'Stellar'}${t.bridged ? ' · bridged' : ''}</span></li>`).join('')}</ul>
<p>Every other commodity class — palladium, oil, natural gas, uranium, copper, timber, wheat, soybeans, corn, cotton and more — has a plain-language <a href="/commodities">commodity page</a> that says honestly whether any public XRPL issuer exists yet. An XRPL token is added only when its issuer account can be confirmed on XRPL mainnet. A Solana or Stellar token is added only when the issuer or a public token list names that mint, contract, or classic asset.</p>
<p>On the XRP Ledger, each token page shows circulating supply, issuer control settings (freeze, clawback, authorization), AMM pool liquidity, DEX order books, on-ledger price compared with spot price (metals only), holder concentration, and whether the issuer's website confirms the issuer. Solana and Stellar pages show supply and the issuer controls that ledger returns. Fields that ledger does not return stay "Not available on this ledger". How each check works is explained on the <a href="/methodology">methodology</a> page.</p>

<h2>What it does not do</h2>
<ul>
<li>It does <b>not</b> audit vaults or custodians, and it is <b>not</b> proof of reserves.</li>
<li>It does <b>not</b> give investment, financial, legal or tax advice, and it does not tell anyone to buy, sell or hold a token.</li>
<li>It does <b>not</b> endorse or accuse any issuer. Listing a token is not an endorsement.</li>
<li>It does <b>not</b> hold funds, run wallets, or ask for seeds, private keys or payments.</li>
</ul>

<h2>Who runs it</h2>
<p>${SITE_NAME} is run by Josh Smith, working independently. Josh Smith is not affiliated with Ripple, the XRPL Foundation, the Stellar Development Foundation, or any issuer the site lists. No issuer pays for a listing or a label. The same published rules apply to every token. The one-page summary is <a href="/independent">what ReserveWatch is — and is not</a>.</p>

<h2>How readings are taken</h2>
<p>A reading is an automated pull from public XRPL servers, a public Solana RPC, Stellar Horizon and Soroban, and public Ethereum JSON-RPC, plus a public spot price for gold, silver, platinum, and palladium. Issuer-published PDFs are stored in the <a href="/attestations">registry</a> as the report states them. Live ledger readings refresh about every ${Math.round(POLL_SEC / 60)} minutes. Weekly snapshots are frozen copies. A missing figure stays not measured. Supplies are listed per ledger and are not added together. The full rules, including what is outside the measurement, are on the <a href="/methodology">methodology</a> page.</p>
<p>Vault reserve readings, when published, are licensed CC BY 4.0 on the <a href="/license">data licence page</a>. Other readings follow the <a href="/license#reuse-note">reuse note</a> there. A supply figure with a credit link can be embedded from <a href="${EMBED_PATH}">/embed</a>.</p>

<h2>Contact</h2>
<p>Issuers, data users and press can reach us at ${mail()}. See the <a href="/contact">contact page</a> for what to include with a correction or verification request.</p>`;

const INDEPENDENT = () => `
<p class="notice"><b>${SITE_NAME}. ${TAGLINE}.</b> We read public XRPL, Solana, Stellar, and Ethereum data about tokenized commodities and explain what it shows, in plain language. Supplies are listed per ledger and never added together. We are <b>not a custodian, not an issuer, not a vault auditor, and not investment advice.</b></p>

<h2>What we are</h2>
<ul>
<li><b>A monitor.</b> We check public ledger facts for gold, silver, platinum and other commodity tokens: supply, issuer settings, liquidity and price, and whether the issuer's website confirms the issuer.</li>
<li><b>Independent.</b> We are not affiliated with Ripple, the XRPL Foundation, Valtorum, or any token issuer we list. No issuer pays for a listing or a label.</li>
<li><b>Even-handed.</b> The same published rules apply to every token. You can read every rule on the <a href="/methodology">methodology</a> page.</li>
</ul>

<h2>What we are not</h2>
<ul>
<li><b>Not a custodian.</b> We never hold tokens, metal, cash or keys. We will never ask for a seed phrase, private key or payment.</li>
<li><b>Not an issuer.</b> We do not create, sell, redeem or market any token.</li>
<li><b>Not a vault auditor.</b> We do not visit or inspect vaults, warehouses or bank accounts. On-ledger supply shows how many tokens exist — it is not proof of reserves.</li>
<li><b>Not investment advice.</b> Comparison labels and the legacy OK / WARN / CRITICAL overall are automated readings of ledger checks. They are not ratings, recommendations, or opinions on anyone's solvency or conduct. Measured does not mean safe.</li>
</ul>

<h2>How we stay useful</h2>
<ul>
<li>Every reading comes from public XRPL servers you can check yourself, and the raw data is free at <a href="/api/tokens">/api/tokens</a>.</li>
<li>When we cannot confirm something, we say "not confirmed" or "not measurable" rather than guess. A missing pool is not shown as a broken peg. An unpublished issuer link is not shown as records that conflict. A label is not an allegation.</li>
<li>Issuers can send corrections or proof through the <a href="/contact">contact page</a>; changes follow the same rules for everyone.</li>
</ul>

<h2>Read more</h2>
<ul>
<li><a href="/methodology">Methodology</a> — how each check and label works.</li>
<li><a href="/disclaimer">Disclaimer</a> — the full limits of what this data means.</li>
<li><a href="/about">About ${SITE_NAME}</a> — what we watch and how to reach us.</li>
</ul>`;

const INDEPENDENT_DESC = 'ReserveWatch is not a custodian, issuer, or vault auditor, and it is not investment advice.';

const infoPage = (title: string, h1: string, path: string, description: string, html: string, updated = LEGAL_UPDATED) => page({
  title, description, path, ogType: 'article',
  jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: h1, path }])],
  body: `<div class="legal"><h1>${esc(h1)}</h1><p class="muted">Last updated ${updated}</p>${html}</div>` });

// ---------- Privacy (honest description of what the site actually does) ----------
const PRIVACY = () => `
<p class="notice"><b>Short version:</b> ${SITE_NAME} has no accounts, no wallets, and no login cookies. Our host keeps normal server logs. The site counts page views, time on page, scroll depth, and clicks without cookies or personal data. We do not sell personal data.</p>

<h2>What this site is</h2>
<p>${SITE_NAME} is a public, read-only website and JSON API that shows automated readings of public XRPL, Solana, Stellar, and Ethereum data for tokenized commodities. Supplies are listed per ledger and never added together. You do not need an account. We never ask for wallet seeds, private keys, or payments, and we do not set cookies to log anyone in.</p>

<h2>What we collect today</h2>
<ul>
<li><b>Server access logs.</b> Like almost every website, our hosting provider (Fly.io) keeps ordinary server logs: IP address, browser user-agent, the page or API path requested, the time, and the response status. Those logs keep the site running, fix errors, and stop abuse. They are kept only as long as the host retains them and are not used to build profiles of people.</li>
<li><b>Public API use.</b> Requests to <a href="/api/tokens">/api/tokens</a> are logged the same way. No API key is required, so we do not know who you are unless you tell us.</li>
<li><b>Email.</b> If you write to us, we receive your email address and message and use them only to reply.</li>
</ul>

<h2>Weekly email (optional)</h2>
<p>If you subscribe, your email address is stored by our email provider Kit (ConvertKit) to send the weekly digest, with double opt-in. We don't sell it. Unsubscribe from any email or write to <a href="mailto:josh@thereservewatch.com">josh@thereservewatch.com</a>.</p>

<h2>Analytics</h2>
<p>The site counts page views on the server, in daily totals by path, without cookies and without storing IP addresses or full browser identifiers. A small first-party script tells the server that the page loaded in a browser. The human total counts those loads. The same script records how long the page stayed visible, how far the page was scrolled, and counts of clicks on links and buttons. Those figures are kept as daily totals per page. A click count uses the link path, the destination host for an outside link, or a short button label. Form fields and text you type are not recorded. If a visit arrives with a short campaign tag on the link, the site counts that tag in daily totals by source and post. Requests from bots, scripts, and clients that do not run the script are counted separately and are not added into that total. A daily unique estimate is a salted hash of the IP address and the browser string. The hash changes every UTC day and is kept only to count that day's uniques. The raw IP address and the full browser string are not stored in the analytics file.</p>

<h2>Cookies</h2>
<p>${SITE_NAME} does not set cookies for logins, ads, or tracking.</p>

<h2>Sharing and selling</h2>
<ul>
<li>We do <b>not</b> sell or rent personal data.</li>
<li>We do not run ads or ad-tracking pixels.</li>
<li>Service providers that help run the site (our host) process data only to provide that service. We may disclose information if the law requires it.</li>
</ul>

<h2>Third-party links</h2>
<p>Token pages link to block explorers (such as XRPScan) and issuer websites. Those sites have their own privacy policies; we do not control them.</p>

<h2>Your choices and requests</h2>
<p>To ask what we hold about you, or to ask us to delete it, email ${mail()} with "Privacy" in the subject. We aim to reply within a few business days. We do not knowingly collect data from children.</p>

<h2>Changes</h2>
<p>If we change how the site handles data (for example, turning analytics on), we will update this page and the "last updated" date above.</p>`;

// ---------- Weekly ledger snapshots (frozen copies of the live feed; see src/content/snapshots.ts) ----------
const snapPath = (s: WeeklySnapshot) => `/snapshots/${s.week}`;
const longDate = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const etTime = (iso: string) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' }) + ' ET';
const SEV_ORDER: Severity[] = ['critical', 'warn', 'ok'];
const snapNo = (s: WeeklySnapshot) => SNAPSHOTS.length - SNAPSHOTS.indexOf(s);
const snapQuotes = (s: WeeklySnapshot) => s.quoteAssets ?? ['XRP', 'RLUSD'];
const orList = (xs: string[]) => xs.length > 1 ? `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}` : xs.join('');
const snapTitle = (s: WeeklySnapshot) => `Commodity snapshot ${s.week} · ReserveWatch`;
const snapDescription = (s: WeeklySnapshot) => `Frozen commodity-token readings for ${s.week}, one section per ledger. Not added across ledgers. Not rewritten later. Not advice.`;

function snapshotHighlights(s: WeeklySnapshot): string[] {
  const names = (ts: SnapToken[]) => ts.map(t => `<a href="/token/${esc(t.id)}">${esc(t.name)}</a>`).join(', ');
  const out: string[] = [];
  const pooled = s.tokens.filter(t => t.hasPool);
  const deep = pooled.filter(t => t.ammTvlUsd >= LOW_LIQ_USD);
  const noPool = s.tokens.filter(t => !t.hasPool);
  out.push(deep.length
    ? `${deep.length} token(s) had AMM pools holding at least $${n0(LOW_LIQ_USD)}: ${names(deep)}.`
    : `<b>No token had an AMM pool holding $${n0(LOW_LIQ_USD)} or more.</b> ${pooled.length ? `The pools that do exist are small: ${pooled.map(t => `<a href="/token/${esc(t.id)}">${esc(t.name)}</a> ~${usd(t.ammTvlUsd, 0)}`).join(', ')}.` : ''}`);
  if (noPool.length) out.push(`${noPool.length} of ${s.tokens.length} tokens had no AMM pool against ${orList(snapQuotes(s))} at all: ${names(noPool)}.`);
  const reliable = s.tokens.filter(t => t.pegReliable);
  out.push(reliable.length
    ? `A reliable peg reading was possible for ${reliable.map(t => `<a href="/token/${esc(t.id)}">${esc(t.name)}</a> (${fmt(t.pegRawPct, 2)}% vs spot)`).join(', ')}. Every other token shows "Peg not measurable" or "not measured" — see <a href="/learn/peg-vs-spot">peg vs spot explained</a>.`
    : `<b>No token had a measurable peg in this snapshot.</b> Every on-ledger price came from a pool or order book too thin or too wide to compare fairly with spot, so the raw check says "Peg not measurable" and was recorded as WARN. That is a missing measurement, not a graded peg break and not a sign the metal is missing — see <a href="/methodology#peg">how peg is measured</a>.`);
  const gf = s.tokens.filter(t => t.globalFreeze);
  if (gf.length) out.push(`Global Freeze was on for ${names(gf)} — the token cannot move between holders.`);
  const cb = s.tokens.filter(t => t.clawback);
  if (cb.length) out.push(`Clawback was enabled for ${cb.length} token(s): ${names(cb)}. The issuer can take tokens back from holders. This archived page still counts that inside the legacy WARN aggregate. The live comparison lists clawback as an issuer-control feature, not as an active adverse event. <a href="/learn/clawback-freeze-trust-lines">What clawback means</a>.`);
  const fl = s.tokens.filter(t => (t.frozenLines ?? 0) > 0);
  if (fl.length) out.push(`Some individual trust lines were frozen on ${fl.map(t => `<a href="/token/${esc(t.id)}">${esc(t.name)}</a> (${t.frozenLines})`).join(', ')}; in each case the frozen balance was about 0% of circulating supply.`);
  const dv = s.tokens.filter(t => t.domainVerified === true);
  if (dv.length) out.push(`${dv.length} issuer(s) were confirmed by their own website's <code>xrp-ledger.toml</code>: ${names(dv)}.`);
  const unv = s.tokens.filter(t => t.label);
  for (const lbl of [...new Set(unv.map(t => t.label!))]) {
    const ts = unv.filter(t => t.label === lbl);
    out.push(`${ts.length > 3 ? `${ts.length} tokens` : names(ts)} carried the "${esc(lbl)}" label: ${lbl === 'Issuer link unconfirmed' ? 'the project they are attributed to does not publish an <code>xrp-ledger.toml</code> or official page listing the issuer, so we could not confirm the link from the issuer itself' : 'we could not match the issuer to the project it references'}. That is not an allegation of wrongdoing. <a href="/learn/unverified-listings">What the labels mean</a>.`);
  }
  return out;
}

function snapshotChanges(s: WeeklySnapshot, prev: WeeklySnapshot | undefined): string {
  if (!prev) return `<p>This is the <b>first</b> snapshot, so there is no earlier one to compare against. It sets the baseline. The <a href="/alerts">alert log</a> showed no label changes this week: every token was recorded once, at its current label, when monitoring restarted on October 30, 2026. The next snapshot lists which tokens improved or worsened and why.</p>`;
  const rank: Record<Severity, number> = { ok: 0, warn: 1, critical: 2 };
  const link = (t: { id: string; name: string }) => `<a href="/token/${esc(t.id)}">${esc(t.name)}</a>`;
  const pct = (a: number | null, b: number | null) => a && b != null ? ((b - a) / a) * 100 : null;
  const labelRows: string[] = [], detailRows: string[] = [], added: SnapToken[] = [];
  for (const t of s.tokens) {
    const p = prev.tokens.find(x => x.id === t.id);
    if (!p) { added.push(t); continue; }
    const was = new Set(p.checks.filter(c => c.severity !== 'ok').map(c => c.key));
    const now = new Set(t.checks.filter(c => c.severity !== 'ok').map(c => c.key));
    const msg = (m: string) => esc(m.replace(/\.\s*$/, ''));
    const newIssues = t.checks.filter(c => c.severity !== 'ok' && !was.has(c.key)).map(c => msg(c.message));
    const cleared = p.checks.filter(c => c.severity !== 'ok' && !now.has(c.key)).map(c => msg(c.message));
    if (p.status !== t.status) {
      const dir = rank[t.status] > rank[p.status] ? 'worsened' : 'improved';
      labelRows.push(`<li>${link(t)} ${dir}: ${badge(p.status)} → ${badge(t.status)}.${newIssues.length ? ` New: ${newIssues.join('; ')}.` : ''}${cleared.length ? ` Cleared: ${cleared.join('; ')}.` : ''}</li>`);
      continue;
    }
    const bits: string[] = [];
    if (cleared.length) bits.push(`cleared ${cleared.length} issue${cleared.length === 1 ? '' : 's'} (${cleared.join('; ')})`);
    if (newIssues.length) bits.push(`new issue${newIssues.length === 1 ? '' : 's'}: ${newIssues.join('; ')}`);
    if (!p.hasPool && t.hasPool) bits.push(`AMM liquidity now read at ${usd(t.ammTvlUsd, 0)} (was: no pool counted)`);
    else if (p.hasPool && t.hasPool && Math.abs(t.ammTvlUsd - p.ammTvlUsd) >= 1) bits.push(`AMM TVL ${usd(p.ammTvlUsd, 0)} → ${usd(t.ammTvlUsd, 0)}`);
    if (!p.pegReliable && t.pegReliable) bits.push(`peg now measurable: ${fmt(t.pegRawPct, 2)}% vs spot`);
    else if (p.pegReliable && !t.pegReliable) bits.push('peg no longer measurable');
    else if (p.pegReliable && t.pegReliable) bits.push(`peg ${fmt(p.pegRawPct, 2)}% → ${fmt(t.pegRawPct, 2)}%`);
    const sc = pct(p.circulating, t.circulating);
    if (sc != null && Math.abs(sc) >= 0.01) bits.push(`circulating supply ${fmt(p.circulating, 2)} → ${fmt(t.circulating, 2)} ${esc(t.displayCode)} (${sc > 0 ? '+' : ''}${fmt(sc, 2)}%)`);
    if (p.holders != null && t.holders != null && p.holders !== t.holders) bits.push(`holders ${fmt(p.holders, 0)} → ${fmt(t.holders, 0)}`);
    if ((p.frozenLines ?? 0) !== (t.frozenLines ?? 0)) bits.push(`frozen trust lines ${fmt(p.frozenLines, 0)} → ${fmt(t.frozenLines, 0)}`);
    for (const [k, nm] of [['clawback', 'clawback'], ['globalFreeze', 'Global Freeze'], ['noFreeze', 'NoFreeze'], ['requireAuth', 'RequireAuth']] as const)
      if (p[k] !== t[k]) bits.push(`${nm} ${p[k] ? 'on' : 'off'} → ${t[k] ? 'on' : 'off'}`);
    if (bits.length) detailRows.push(`<li>${link(t)} (still ${badge(t.status)}): ${bits.join('; ')}.</li>`);
  }
  const removed = prev.tokens.filter(p => !s.tokens.some(t => t.id === p.id));
  const since = `the <a href="${snapPath(prev)}">${longDate(prev.week)} snapshot</a>`;
  let html = `<h3>Label changes</h3>` + (labelRows.length ? `<ul>${labelRows.join('')}</ul>` : `<p>No previously tracked token changed its overall label since ${since}.</p>`);
  if (detailRows.length) html += `<h3>Other on-ledger changes</h3><p class="muted">Supply, liquidity, peg and flag changes for tokens whose overall label stayed the same. Tiny rounding-level supply moves are left out.</p><ul>${detailRows.join('')}</ul>`;
  if (added.length) {
    const c = (v: Severity) => added.filter(t => t.status === v).length;
    html += `<h3>Newly tracked tokens (${added.length})</h3><p>${c('critical')} CRITICAL, ${c('warn')} WARN, ${c('ok')} OK at first reading.</p><ul>${added.map(t => `<li>${link(t)} <span class="muted">— ${esc(METAL_NAME[t.metal] ?? t.metal)} · ${fmt(t.circulating, 2)} ${esc(t.displayCode)} circulating · ${fmt(t.holders, 0)} holder${t.holders === 1 ? '' : 's'}</span> ${badge(t.status)}${t.label ? `<span class="pill">${esc(t.label)}</span>` : ''}</li>`).join('')}</ul>`;
  }
  if (removed.length) html += `<h3>No longer tracked</h3><ul>${removed.map(t => `<li>${link(t)}</li>`).join('')}</ul>`;
  return html;
}

function snapshotPage(s: WeeklySnapshot) {
  const i = SNAPSHOTS.indexOf(s); const prev = SNAPSHOTS[i + 1]; const next = i > 0 ? SNAPSHOTS[i - 1] : undefined;
  const count = (v: Severity) => s.tokens.filter(t => t.status === v).length;
  const groups = SEV_ORDER.map(sev => {
    const ts = s.tokens.filter(t => t.status === sev);
    if (!ts.length) return `<h3>${badge(sev)} (0)</h3><p class="muted">No tokens at this label in this snapshot.</p>`;
    return `<h3>${badge(sev)} (${ts.length} token${ts.length === 1 ? '' : 's'})</h3>` + ts.map(t => {
      const why = t.checks.filter(c => c.severity !== 'ok');
      return `<div class="card"><b><a href="/token/${esc(t.id)}">${esc(t.name)}</a></b> <span class="muted">${esc(METAL_NAME[t.metal] ?? t.metal)} · ${esc(t.displayCode)}</span>${t.label ? `<span class="pill">${esc(t.label)}</span>` : ''}
<div class="muted">Circulating ${fmt(t.circulating, 2)} ${esc(t.displayCode)} · ${fmt(t.holders, 0)} holder${t.holders === 1 ? '' : 's'} · AMM TVL ${t.hasPool ? usd(t.ammTvlUsd, 0) : 'no pool'} · clawback ${t.clawback ? '<b>on</b>' : 'off'} · global freeze ${t.globalFreeze ? '<b>on</b>' : 'off'}</div>
${why.length ? `<p style="margin:8px 0 0"><b>Why:</b></p><ul>${why.map(c => `<li>${badge(c.severity)} ${esc(c.message)}</li>`).join('')}</ul>` : '<p class="muted">No checks raised an issue.</p>'}</div>`;
    }).join('');
  }).join('');
  const table = s.tokens.map(t => `<tr><td><a href="/token/${esc(t.id)}">${esc(t.name)}</a></td><td>${badge(t.status)}</td><td>${fmt(t.circulating, 2)}</td><td>${usd(t.spotUsdPerToken)}</td><td>${t.hasPool ? usd(t.ammTvlUsd, 0) : '<span class="muted">none</span>'}</td><td>${t.pegReliable ? fmt(t.pegRawPct, 2) + '%' : '<span class="muted">not measurable</span>'}</td><td>${t.clawback ? 'yes' : 'no'}</td><td>${t.globalFreeze ? '<b>yes</b>' : 'no'}</td></tr>`).join('');
  const title = `Commodity snapshot #${snapNo(s)}: ${longDate(s.week)}`;
  return page({
    title: snapTitle(s), description: snapDescription(s), path: snapPath(s), ogType: 'article',
    jsonLd: [
      breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Weekly snapshots', path: '/snapshots' }, { name: `Snapshot #${snapNo(s)} — ${longDate(s.week)}`, path: snapPath(s) }]),
      { '@context': 'https://schema.org', '@type': 'Article', headline: title, description: snapDescription(s), datePublished: s.capturedAt, dateModified: s.capturedAt,
        mainEntityOfPage: SITE_URL + snapPath(s), author: { '@id': SITE_URL + '/#organization' }, publisher: orgRef(), isBasedOn: SITE_URL + '/api/tokens' },
    ],
    body: `<div class="legal" style="max-width:980px"><h1>${esc(title)}</h1>
<p class="muted">ISO week ${esc(s.isoWeek)} · readings captured ${esc(s.capturedAt)} (${esc(etTime(s.capturedAt))}) · XRPL ledger ~${esc(s.ledgerIndex)} · XRP/USD ${usd(s.xrpUsd, 4)}</p>
<p class="notice"><b>Automated readings, not advice.</b> This page is a frozen copy of the <b>legacy worst-check labels</b> (OK / WARN / CRITICAL) as saved on this date. Those words are not rewritten to the live comparison menu. A WARN here may be only an issuer control or a missing measurement. Trading volume was not recorded in this copy; the newest exchange page cannot be paged back to this week, so the number was not reconstructed. Live volume is on the <a href="/">home page</a>. It is not investment advice, not an audit, and not proof of reserves. See each token page for the current comparison, and the <a href="/methodology">methodology</a> for both models.</p>
${snapshotLedgerIntro()}
${s.notes?.length ? `<h2>Context for this snapshot</h2><ul>${s.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
<h2>XRPL at a glance</h2>
<p class="muted">${esc(ledgerReadingLine('xrpl', s.ledgers?.xrpl.capturedAt ?? s.capturedAt, s.ledgers?.xrpl.ledgerIndex ?? s.ledgerIndex))}</p>
<p>On the XRP Ledger this snapshot tracked <b>${s.tokens.length}</b> commodity tokens: <b>${count('critical')}</b> ${badge('critical')}, <b>${count('warn')}</b> ${badge('warn')}, <b>${count('ok')}</b> ${badge('ok')}. That count is XRPL only.</p>
<ul>${snapshotHighlights(s).map(h => `<li>${h}</li>`).join('')}</ul>
<h2>What changed on XRPL since the previous snapshot</h2>${snapshotChanges(s, prev)}
<h2>Each XRPL token and why</h2>${groups}
<h2>XRPL summary</h2>
<table><tr><th>Token</th><th>Label</th><th>Circulating</th><th>Spot / token</th><th>AMM TVL</th><th>Peg vs spot</th><th>Clawback</th><th>Global freeze</th></tr>${table}</table>
${chainBlocksHtml(s, prev)}
<p class="muted">Canonical JSON: <a href="/snapshots/${esc(s.week)}.json">/snapshots/${esc(s.week)}.json</a>${signingKeyFromEnv() ? ` · signature <a href="/snapshots/${esc(s.week)}.json.sig">.sig</a>` : ''} · <a href="/developers#verify-signatures">how to verify</a>. XRPL source: <a href="/api/tokens">/api/tokens</a> at capture time. Solana and Stellar, when this week includes them, use <a href="/api/tokens?ledger=solana">/api/tokens?ledger=solana</a> and <a href="/api/tokens?ledger=stellar">/api/tokens?ledger=stellar</a>. AMM pools counted on XRPL: ${esc(snapQuotes(s).join(', '))}. Spot metal prices from a public price API (metals only). ${prev ? `Previous: <a href="${snapPath(prev)}">snapshot #${snapNo(prev)}, ${longDate(prev.week)}</a>. ` : ''}${next ? `Next: <a href="${snapPath(next)}">snapshot #${snapNo(next)}, ${longDate(next.week)}</a>. ` : ''}<a href="/snapshots">All weekly snapshots</a>.</p></div>` });
}

function snapshotsIndex() {
  const rows = SNAPSHOTS.map(s => {
    const c = (v: Severity) => s.tokens.filter(t => t.status === v).length;
    return `<li><a href="${snapPath(s)}"><b>Snapshot #${snapNo(s)} — ${esc(longDate(s.week))}</b></a> <span class="muted">(${esc(s.isoWeek)})</span> — ${esc(snapshotIndexClause(s, { critical: c('critical'), warn: c('warn'), ok: c('ok') }))}</li>`;
  }).join('');
  return page({
    title: 'Weekly commodity snapshots · ReserveWatch',
    description: 'Frozen weekly commodity-token readings by ledger. Solana, Stellar, and Ethereum only when that week included them. Not added across ledgers. Not advice.',
    path: '/snapshots', ogType: 'website',
    jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Weekly snapshots', path: '/snapshots' }]), snapshotsDatasetLd()],
    body: `<div class="legal"><h1>Weekly commodity snapshots</h1>
<p class="answer">These pages are frozen weekly copies of commodity-token readings. Each ledger is listed on its own. Supplies and dollar figures are not added across ledgers. They are not rewritten when the live comparison changes. The current XRPL reading is on the <a href="/state">state page</a>.</p>
<p>Once a week we save a frozen copy of the XRP Ledger raw checks for every tracked commodity token: the legacy OK, WARN, or CRITICAL overall, why, and what changed since the week before. Those archived labels are not relabeled when the live site's comparison menu changes. Weeks that include Solana, Stellar, and Ethereum also freeze the supply and contract fields those ledger pages show. Older weeks say so instead of inventing a section. Live comparison is on the <a href="/">home page</a>, <a href="/ledger/solana">Solana</a>, <a href="/ledger/stellar">Stellar</a>, and <a href="/ledger/ethereum">Ethereum</a>. Every XRPL legacy-label change between snapshots is in the <a href="/alerts">alert log</a>. Each week also has a canonical JSON file at <code>/snapshots/YYYY-MM-DD.json</code> and, when a signing key is configured, a detached Ed25519 signature at <code>.json.sig</code>. <a href="/developers#verify-signatures">How to verify</a>.</p>
<ul>${rows}</ul>
<p class="notice">Automated readings of public ledger data, not investment advice, not an audit, and not proof of reserves. See the <a href="/methodology">methodology</a>.</p>
${citeLine('/snapshots')}</div>` });
}

// ---------- Learn: pillar explainers ----------
const LEARN_LIVE = [
  { path: '/learn/clawback-freeze-trust-lines', title: 'Clawback, freeze and trust lines: issuer controls on commodity tokens', blurb: 'What an issuer can do to a commodity token on XRPL, Solana, Stellar, and Ethereum.' },
  ...LEARN_GUIDES.map(g => ({ path: `/learn/${g.slug}`, title: g.h1, blurb: g.blurb })),
];

/** Live table for a learn guide, built from the current snapshot (falls back to the latest frozen snapshot). */
function learnLiveTable(slug: string): { html: string; asOf: string } {
  const asOf = snap?.updatedAt ?? SNAPSHOTS[0]?.capturedAt ?? '';
  const link = (id: string, name: string) => `<a href="/token/${esc(id)}">${esc(name)}</a>`;
  if (slug === 'peg-vs-spot') {
    const rows = snap?.tokens.length
      ? snap.tokens.map(t => {
          const cm = commodityMeta(t.metal);
          const pegTxt = t.spot.unsupported ? '<span class="muted">not measured (no spot reference)</span>'
            : t.peg.reliable ? `${fmt(t.peg.deviationPct, 2)}% vs spot`
            : t.peg.referenceUsd != null ? `<span class="muted">not measurable (thin liquidity)</span>` : '<span class="muted">not measurable (no on-ledger price)</span>';
          const q = t.liquidity?.quoteAssets ?? [];
          return `<tr><td>${link(t.id, t.name)}</td><td>${esc(cm.title)}</td><td>${t.spot.unsupported ? '—' : usd(t.spot.usdPerToken)}</td><td>${usd(t.peg.referenceUsd, 4)}</td><td>${t.pools.some(p => p.exists) ? `${usd(t.liquidity?.totalUsd ?? 0, 0)}${q.length ? ` <span class="muted">via ${esc(q.join(' + '))}</span>` : ''}` : '<span class="muted">no pool</span>'}</td><td>${pegTxt}</td></tr>`;
        })
      : (SNAPSHOTS[0]?.tokens ?? []).map(t => `<tr><td>${link(t.id, t.name)}</td><td>${esc(commodityMeta(t.metal).title)}</td><td>${t.spotUsdPerToken == null ? '—' : usd(t.spotUsdPerToken)}</td><td>—</td><td>${t.hasPool ? usd(t.ammTvlUsd, 0) : '<span class="muted">no pool</span>'}</td><td>${t.pegReliable ? `${fmt(t.pegRawPct, 2)}% vs spot` : t.spotUsdPerToken == null ? '<span class="muted">not measured</span>' : '<span class="muted">not measurable</span>'}</td></tr>`);
    return { asOf, html: `<table><tr><th>Token</th><th>Class</th><th>Spot / token</th><th>On-ledger price</th><th>AMM TVL</th><th>Peg reading</th></tr>${rows.join('')}</table>` };
  }
  if (slug === 'unverified-listings') {
    const ts = (snap?.tokens.length ? snap.tokens.map(t => ({ id: t.id, name: t.name, label: t.label ?? null, status: t.status as Severity }))
      : (SNAPSHOTS[0]?.tokens ?? []).map(t => ({ id: t.id, name: t.name, label: t.label, status: t.status }))).filter(t => t.label);
    if (!ts.length) return { asOf, html: '<p>No tracked token carries either label right now.</p>' };
    const liveById = new Map((snap?.tokens ?? []).map(t => [t.id, t]));
    return { asOf, html: `<table><tr><th>Token</th><th>Label</th><th>Comparison</th><th>Legacy overall</th></tr>${ts.map(t => {
      const live = liveById.get(t.id);
      const ident = live ? chips(viewOf(live).categories.identity.items) : '<span class="muted">see snapshot</span>';
      return `<tr><td>${link(t.id, t.name)}</td><td><span class="pill">${esc(t.label)}</span></td><td>${ident}</td><td><span class="legacy-mark legacy-${t.status}">${t.status.toUpperCase()}</span></td></tr>`;
    }).join('')}</table><p class="muted">Legacy overall is the worst raw check and is not the comparison. Records that disagree with the account stay Critical. An unpublished issuer link stays Not confirmed.</p>` };
  }
  if (slug === LEARN_ATTESTATION_SLUG) {
    const day = (asOf || new Date().toISOString()).slice(0, 10);
    return { asOf: day, html: registryTableHtml(day) };
  }
  if (slug === XRPL_GOLD_SLUG || slug === STELLAR_GOLD_LIST_SLUG || slug === XRPL_SILVER_SLUG) {
    return { asOf, html: answerTableHtml(slug, liveAnswerMap(), asOf) };
  }
  if (slug === XRPL_GOLD_LIST_SLUG) {
    return { asOf, html: xrplGoldListTableHtml(liveAnswerMap(), asOf) };
  }
  return { asOf, html: '' };
}

/** Live supply, flags, and peg for the answer-page tables. Null when this process has no reading yet. */
function liveAnswerMap(): Map<string, LiveAnswer> | null {
  if (!snap?.tokens.length && !chainReadings.length) return null;
  const map = new Map<string, LiveAnswer>();
  for (const t of snap?.tokens ?? []) {
    const flag = (key: string): boolean | null => t.flags[key] === undefined ? null : !!t.flags[key];
    map.set(t.id, {
      supply: t.supply.circulating,
      requireAuth: flag('requireAuthorization'),
      globalFreeze: flag('globalFreeze'),
      clawback: flag('allowTrustLineClawback'),
      noFreeze: flag('noFreeze'),
      pegPct: t.peg.deviationPct,
      pegReliable: t.peg.reliable,
      pegThin: !t.spot.unsupported && t.peg.referenceUsd != null && !t.peg.reliable,
      spotUnsupported: !!t.spot.unsupported,
    });
  }
  for (const row of chainReadings) {
    map.set(row.id, {
      supply: row.supply,
      requireAuth: null, globalFreeze: null, clawback: null, noFreeze: null,
      pegPct: null, pegReliable: null, pegThin: null, spotUnsupported: null,
    });
  }
  return map;
}

function learnGuidePage(g: LearnGuide) {
  const path = `/learn/${g.slug}`;
  const live = learnLiveTable(g.slug);
  const ctx: LearnCtx = { lowLiqUsd: LOW_LIQ_USD, pegWarnPct: PEG_WARN_PCT, pegCritPct: PEG_CRIT_PCT, maxSpreadPct: MAX_SPREAD_PCT, concWarnPct: CONC_WARN_PCT, badge, liveTable: live.html, asOf: live.asOf ? esc(live.asOf) : undefined };
  return page({
    title: g.title, description: g.description, path, ogType: 'article',
    jsonLd: [
      breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Learn', path: '/learn' }, { name: g.crumb, path }]),
      { '@context': 'https://schema.org', '@type': 'Article', headline: g.h1, description: g.description, datePublished: g.datePublished, dateModified: g.dateModified,
        mainEntityOfPage: SITE_URL + path, author: { '@id': SITE_URL + '/#organization' }, publisher: orgRef() },
      ...(g.extraLd?.(SITE_URL + path) ?? []),
      ...(g.faq ? [faqPageLd(g.faq(ctx))] : []),
    ],
    body: `<div class="legal"><h1>${esc(g.h1)}</h1><p class="muted">${esc(g.dateline ?? `Last updated ${longDate(g.dateModified)}`)} · <a href="/learn">All guides</a></p>
${learnFiguresHtml(g.slug, learnFigureInput())}
${g.body(ctx)}</div>` });
}

function learnFigureInput(): { asOf: string; supplies: Record<string, number | null> } {
  const supplies: Record<string, number | null> = {};
  for (const t of snap?.tokens ?? []) supplies[t.id] = t.supply.circulating;
  for (const row of chainReadings) supplies[row.id] = row.supply;
  for (const row of ethReadings) supplies[row.id] = row.supply;
  for (const row of kinesisReadings) supplies[row.id] = row.supply;
  const stamps = [snap?.updatedAt ?? '', ...chainReadings.map(r => r.updatedAt), ...ethReadings.map(r => r.updatedAt), ...kinesisReadings.map(r => r.updatedAt)].filter(Boolean).sort();
  return { asOf: (stamps.at(-1) || todayUtc()).slice(0, 10), supplies };
}

function learnIndex() {
  return page({
    title: 'XRPL token explainers · ReserveWatch',
    description: 'Plain explainers for commodity tokens on the XRP Ledger: trust lines, freeze, clawback, and peg versus spot. Not advice.',
    path: '/learn',
    jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Learn', path: '/learn' }])],
    body: `<div class="legal"><h1>Learn: XRPL commodity token basics</h1>
<p>Short, plain-language guides to the ledger settings and numbers ReserveWatch reads. For how the comparison differs from the legacy overall, start with the <a href="/methodology">methodology</a>. Common questions are on the <a href="/faq">FAQ</a>.</p>
<h2>Guides</h2><ul>${LEARN_LIVE.map(l => `<li><a href="${l.path}"><b>${esc(l.title)}</b></a><div class="muted">${esc(l.blurb)}</div></li>`).join('')}</ul>
<h2>By commodity</h2><p>${CLASS_PAGES.map(p => `<a href="/commodities/${p.slug}">${esc(p.h1.replace(/^Tokenized /, '').replace(/ on the XRP Ledger$/, ''))}</a>`).join(' · ')}</p>
<h2>See it in the data</h2><p><a href="/snapshots">Ledger snapshots</a> · <a href="/methodology">Methodology</a> · <a href="/faq">FAQ</a> · <a href="/api/tokens">JSON API</a></p></div>` });
}

function clawbackArticleHtml(): string {
  const ts: { id: string; name: string; clawback: boolean; globalFreeze: boolean; noFreeze: boolean; frozenLines: number | null; requireAuth: boolean }[] =
    snap?.tokens.length ? snap.tokens.map(t => ({ id: t.id, name: t.name, clawback: !!t.flags.allowTrustLineClawback, globalFreeze: !!t.flags.globalFreeze, noFreeze: !!t.flags.noFreeze, frozenLines: t.holders.frozenLines, requireAuth: !!t.flags.requireAuthorization }))
      : (SNAPSHOTS[0]?.tokens ?? []);
  const asOf = snap?.updatedAt ?? SNAPSHOTS[0]?.capturedAt ?? '';
  const link = (t: { id: string; name: string }) => `<a href="/token/${esc(t.id)}">${esc(t.name)}</a>`;
  const list = (xs: typeof ts) => xs.length ? xs.map(link).join(', ') : '<i>none of the tracked tokens</i>';
  const cb = ts.filter(t => t.clawback), gf = ts.filter(t => t.globalFreeze), nf = ts.filter(t => t.noFreeze), fl = ts.filter(t => (t.frozenLines ?? 0) > 0);
  const rows = ts.map(t => `<tr><td>${link(t)}</td><td>${t.clawback ? '<b>on</b>' : 'off'}</td><td>${t.noFreeze ? 'yes (no individual freeze)' : 'no (can freeze)'}</td><td>${t.globalFreeze ? '<b>on</b>' : 'off'}</td><td>${fmt(t.frozenLines, 0)}</td><td>${t.requireAuth ? 'yes' : 'no'}</td></tr>`).join('');
  return `<p class="notice"><b>Short version:</b> On the XRP Ledger, a commodity token is an IOU from an issuer, and a holder keeps it on a <b>trust line</b>. The issuer's account settings decide whether it can <b>freeze</b> that token or <b>claw it back</b>. Solana, Stellar, and Ethereum express similar powers differently. ReserveWatch reads the flags each public ledger actually exposes. This is education, not investment advice. These settings say nothing about whether a commodity sits in a vault.</p>
<p class="muted">XRPL facts checked against xrpl.org on 2 December 2026: <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/freezes">Freezing tokens</a>, <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/clawing-back-tokens">Clawing back tokens</a>, and <a href="https://xrpl.org/resources/known-amendments">Known amendments</a> (table snapshot dated 16 September 2026 on that page). Other ledgers: <a href="https://solana.com/developers/docs/tokens/basics/set-authority">Solana mint and freeze authority</a>, <a href="https://solana.com/developers/docs/tokens/basics/freeze-account">Solana freeze account</a>, <a href="https://solana.com/developers/docs/tokens/extensions/permanent-delegate">Token-2022 permanent delegate</a>, <a href="https://spl.solana.com/token-2022/extensions">Token-2022 extension list</a>, <a href="https://developers.stellar.org/docs/tokens/control-asset-access">Stellar asset-control flags</a>, and <a href="https://eips.ethereum.org/EIPS/eip-20">Ethereum EIP-20</a>.</p>

<h2>1. Trust lines: how you hold a token</h2>
<p>XRP is the ledger's own coin. Every other token, including a commodity token, is issued by a specific account (the <b>issuer</b>). Before an account can hold one, it must open a <b>trust line</b> to that issuer. The line says the holder agrees to hold up to a stated amount of that issuer's token.</p>
<ul>
<li>Each trust line ties <b>one holder</b> to <b>one issuer</b> for <b>one currency code</b>. Two tokens with the same code (for example "GOLD") from different issuers are different tokens.</li>
<li>The issuer's total supply is the sum of its trust-line balances. ReserveWatch subtracts known treasury wallets to get <b>circulating supply</b>.</li>
<li>Opening a trust line locks a small XRP reserve while the line exists.</li>
<li>Some issuers turn on <b>RequireAuth</b>, so they must approve each trust line before it can hold tokens.</li>
</ul>
<p><b>Why it matters:</b> the code alone does not identify a token. Check the <b>issuer address</b>. ReserveWatch uses <span class="pill">Unverified listing</span> when it cannot match the account to the project the token references. <a href="/learn/unverified-listings">What that label means</a>. <a href="/learn/glossary">Glossary</a>.</p>

<h2>2. Freeze: stopping tokens from moving</h2>
<p>By default, an XRPL issuer can freeze the tokens it issues. XRP itself cannot be frozen. The <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/freezes">freezes page</a> describes four settings:</p>
<ul>
<li><b>Individual freeze.</b> The issuer freezes one holder's trust line. Payments can still move directly between that holder and the issuer. The holder generally cannot send the tokens to anyone else, and can still receive them. The holder's offers in that token are treated as unfunded.</li>
<li><b>Deep freeze.</b> A stricter flag on one trust line. The holder cannot send those tokens to others or receive them from others. Direct payments with the issuer can still occur. A deep freeze requires an individual freeze already, or at the same time. The <a href="https://xrpl.org/resources/known-amendments">DeepFreeze amendment</a> is enabled on mainnet (2025-05-04).</li>
<li><b>Global Freeze.</b> The issuer freezes <b>all</b> counterparties at once. They can no longer decrease those balances except by a direct payment to the issuer, and offers to exchange the token are treated as unfunded. ReserveWatch marks Global Freeze ${badge('critical')}.</li>
<li><b>NoFreeze.</b> The issuer permanently gives up <b>individual freeze and deep freeze</b>. It can still turn Global Freeze on, and then it cannot turn Global Freeze off. NoFreeze also blocks enabling clawback for trust-line tokens. It can be set only with the account's master key. Many issuers keep freeze power on purpose, so ReserveWatch treats "can freeze" as normal (${badge('ok')}) and shows it for context.</li>
</ul>

<h2>3. Clawback: taking tokens back</h2>
<p><b>Clawback</b> lets an issuer pull tokens out of a holder's trust line and back to itself, including tokens that are frozen. The <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/clawing-back-tokens">clawback page</a> says the issuer turns this on with Allow Trust Line Clawback (<code>lsfAllowTrustLineClawback</code>), and only while the account's owner directory is empty: before trust lines, offers, escrows, payment channels, checks, or signer lists. After it is on, it cannot be switched off, and it cannot be combined with NoFreeze. The <a href="https://xrpl.org/resources/known-amendments">Clawback amendment</a> is enabled on mainnet (2024-02-08).</p>
<ul>
<li><b>Why issuers use it:</b> the XRPL docs give the example of recovering tokens after they were sent to an account the issuer must not serve. That is the issuer's reason. It is not a finding that a clawback has happened.</li>
<li><b>What it means for holders:</b> the holder does not have final control of the balance. The issuer can reduce it without the holder's signature.</li>
<li><b>How ReserveWatch shows it:</b> the comparison uses a neutral <b>Feature</b> label. The label does not say a clawback has happened, and it does not say the power is risk-free. The raw check is still ${badge('warn')}, not CRITICAL, so the legacy overall can be WARN for this feature alone.</li>
</ul>
<p>A separate amendment, <b>AMMClawback</b>, is enabled on mainnet (2025-01-30). It is the transaction for tokens that sit in an AMM pool. The freezes page says clawback between the issuer and a holder can take frozen tokens, and it describes extra limits for a frozen AMM line. Read that page before treating every frozen balance as reachable.</p>

<h2>4. What ReserveWatch sees on XRPL right now</h2>
<p>These flags are read from each issuer's XRPL account${asOf ? ` (as of ${esc(asOf)})` : ''}. ReserveWatch does not judge why an issuer chose them.</p>
<ul>
<li><b>Clawback enabled:</b> ${list(cb)}.</li>
<li><b>Global Freeze on:</b> ${list(gf)}.</li>
<li><b>NoFreeze set (no individual or deep freeze):</b> ${list(nf)}.</li>
<li><b>Some individually frozen trust lines:</b> ${list(fl)}.</li>
</ul>
<table><tr><th>Token</th><th>Clawback</th><th>NoFreeze</th><th>Global Freeze</th><th>Frozen lines</th><th>RequireAuth</th></tr>${rows}</table>
<p class="muted">NoFreeze here means individual freeze and deep freeze are given up. It does not mean Global Freeze is impossible. Live values are on each token page under "Issuer control flags" and in the free <a href="/api/tokens">JSON API</a>. A frozen-line count only says lines exist that the issuer froze. It does not say why. The XRP Ledger home comparison is <a href="/">/</a>. All ledgers: <a href="/ledger/all">/ledger/all</a>.</p>

<h2>5. The same idea on other ledgers</h2>
<p>A control on one ledger is not a control on another. None of these flags shows that a commodity is in a vault.</p>
<h3>Solana: mint authority, freeze authority, permanent delegate</h3>
<p>A Solana mint stores a <b>mint authority</b> and a <b>freeze authority</b>. As <a href="https://solana.com/developers/docs/tokens/basics/set-authority">Solana's set-authority docs</a> describe them, the mint authority can create more tokens, and the freeze authority can freeze token accounts. Setting either authority to none removes it, and it cannot be put back. <a href="https://solana.com/developers/docs/tokens/basics/freeze-account">Freezing a token account</a> keeps the balance in place and blocks transfers until the account is thawed. If the freeze authority is gone, accounts of that mint can no longer be frozen.</p>
<p>Token-2022 (Token Extensions) keeps those two authorities and can add a <b>permanent delegate</b>. As the <a href="https://solana.com/developers/docs/tokens/extensions/permanent-delegate">permanent-delegate docs</a> describe it, that address can transfer or burn tokens from any token account of the mint. Token-account owners cannot revoke it. The <a href="https://spl.solana.com/token-2022/extensions">extension list</a> names permanent delegate among the mint extensions. ReserveWatch shows a permanent delegate as an issuer-control feature when the mint data includes one. Solana commodity tokens: <a href="/ledger/solana">/ledger/solana</a>, including <a href="/token/solana-paxg">PAXG on Solana</a>.</p>
<h3>Stellar: authorization flags</h3>
<p><a href="https://developers.stellar.org/docs/tokens/control-asset-access">Stellar's asset-control docs</a> put these flags on the issuing account. They can be set during the asset's life, not only at issuance:</p>
<ul>
<li><b>AUTH_REQUIRED.</b> The issuer must approve a trustline before the account can hold the asset.</li>
<li><b>AUTH_REVOCABLE.</b> The issuer can revoke authorization, which freezes the balance and cancels open orders for that asset.</li>
<li><b>AUTH_CLAWBACK_ENABLED.</b> Later trustlines can be clawed back. The docs say this flag requires AUTH_REVOCABLE as well. A clawback burns the asset.</li>
<li><b>AUTH_IMMUTABLE.</b> The other authorization flags cannot be changed, and the issuing account cannot be merged.</li>
</ul>
<p>The same page says sending an asset back to its issuing account burns it. Stellar commodity tokens: <a href="/ledger/stellar">/ledger/stellar</a>.</p>
<h3>Ethereum: only what the contract defines</h3>
<p><a href="https://eips.ethereum.org/EIPS/eip-20">EIP-20</a> defines a fungible token's transfers, balances, and allowances. It does not define a pause, a freeze, or a blocked-address list. Some contracts add a pause function or a list of addresses that cannot transfer. Those controls exist only when that contract's code includes them. When a tracked contract exposes <code>paused()</code>, the token page says whether the call returned paused or not. When the contract does not expose the call, the page says the control was not measured. That is not a finding that transfers are open. Ethereum commodity tokens: <a href="/ledger/ethereum">/ledger/ethereum</a>, including <a href="/token/ethereum-paxg">PAXG</a> and <a href="/token/ethereum-xaut">XAUT</a>.</p>

<h2>6. Questions to ask before you rely on a commodity token</h2>
<ol>
<li>Is the issuer address the one the project publishes (on XRPL, in its <code>xrp-ledger.toml</code> file)?</li>
<li>Can the issuer freeze lines, or claw tokens back, and do its terms say when it would?</li>
<li>Is Global Freeze on right now? If so, the token cannot move between holders.</li>
<li>On Solana, is a freeze authority or a permanent delegate still set? On Stellar, which authorization flags are on? On Ethereum, does the contract define a pause or a block list?</li>
<li>Is there enough liquidity to exit, and, where a spot price exists, does the on-ledger price track it? See the <a href="/methodology">methodology</a> and <a href="/learn/peg-vs-spot">peg vs spot</a>.</li>
<li>None of these settings prove a commodity is in a vault. A redemption clause is a separate document. <a href="/learn/commodity-token-redemption">How redemption works</a>. <a href="/learn/how-diamond-tokenization-works">What a diamond token can show</a>.</li>
</ol>

<h2>How to check it yourself</h2>
<p>On XRPL, open the issuer address on a public explorer (each ReserveWatch token page links to one) and read the account flags, or call the ledger's <code>account_info</code> method. On Solana, read the mint account for mint authority, freeze authority, and any permanent delegate. On Stellar, read the issuing account's flags. On Ethereum, read the contract functions the token page names. ReserveWatch shows the same public fields on each token page and in the free <a href="/api/tokens">JSON API</a>.</p>
<p class="muted">Related: <a href="/methodology">How the checks work</a> · <a href="/learn/what-are-commodity-tokens">What commodity tokens are</a> · <a href="/learn/peg-vs-spot">Peg vs spot</a> · <a href="/learn/xrpl-amm-commodity-tokens">XRPL AMM pools</a> · <a href="/learn/unverified-listings">Unverified listings</a> · <a href="/learn/glossary">Glossary</a> · <a href="/learn/xrpl-freeze-clawback-escrow">Freeze, clawback, and token escrow</a> · <a href="/learn/how-diamond-tokenization-works">Diamond tokenization</a> · <a href="/learn/commodity-token-redemption">Commodity token redemption</a> · <a href="/learn/solana-commodity-token-supply">Solana token supply</a> · <a href="/learn/ethereum-commodity-token-supply">Ethereum token supply</a> · <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">Attestation vs audit vs proof of reserves</a> · <a href="/ledger/solana">Solana</a> · <a href="/ledger/stellar">Stellar</a> · <a href="/ledger/ethereum">Ethereum</a> · <a href="/ledger/all">All ledgers</a> · <a href="/snapshots">Ledger snapshots</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`;
}

function clawbackPillar() {
  const path = '/learn/clawback-freeze-trust-lines';
  const h1 = 'Clawback, freeze and trust lines: issuer controls on commodity tokens';
  const description = 'Clawback, freeze, and trust lines on commodity tokens: XRPL, plus Solana, Stellar, and Ethereum. A control is not a vault check. Not advice.';
  return page({
    title: 'Clawback and freeze on Commodity tokens · ReserveWatch', description, path, ogType: 'article',
    jsonLd: [
      breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Learn', path: '/learn' }, { name: 'Clawback, freeze and trust lines', path }]),
      { '@context': 'https://schema.org', '@type': 'Article', headline: h1, description, datePublished: '2026-10-30', dateModified: LEARN_REVIEWED_ISO,
        mainEntityOfPage: SITE_URL + path, author: { '@id': SITE_URL + '/#organization' }, publisher: orgRef() },
      faqPageLd(CLAWBACK_FAQ),
    ],
    body: `<div class="legal"><h1>${esc(h1)}</h1><p class="muted">${LEARN_REVIEWED_LINE}</p>
${clawbackArticleHtml()}</div>` });
}

// ---------- Commodity hubs (/commodities, /commodities/:slug) ----------
const classTokens = (c: ClassPage) => TOKENS.filter(t => c.codes.includes(t.metal));
const classHref = (slug: string) => classPublicPath(slug);
const classLabel = (c: ClassPage) => c.h1.replace(/^Tokenized /, '').replace(/ on the XRP Ledger$/, '');
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

function commoditiesIndex() {
  const live = CLASS_PAGES.filter(c => classTokens(c).length);
  const groups = GROUPS.map(g => {
    const items = g.slugs.map(sl => CLASS_PAGES.find(c => c.slug === sl)!).filter(Boolean).map(c => {
      const n = classTokens(c).length;
      const chain = chainTokensByClass(c.slug);
      const chainNote = chain.length
        ? ` · ${chain.filter(t => t.ledger === 'solana').length} Solana · ${chain.filter(t => t.ledger === 'stellar').length} Stellar`
        : c.slug === 'silver' ? ' · no Solana or Stellar silver token tracked' : '';
      return `<li><a href="${classHref(c.slug)}"><b>${esc(cap(classLabel(c)))}</b></a> <span class="muted">— ${n ? `${n} XRPL token${n === 1 ? '' : 's'} tracked` : 'no public XRPL issuer tracked yet'}${chainNote}</span></li>`;
    }).join('');
    return `<h2>${esc(g.title)}</h2><ul>${items}</ul>`;
  }).join('');
  return page({
    title: 'XRPL commodity classes · ReserveWatch',
    description: 'Which commodity classes have a tracked XRPL token, and which do not. Public ledger readings. Not advice.',
    path: '/commodities',
    jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Commodities', path: '/commodities' }]),
      { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Tokenized commodities on the XRP Ledger', url: SITE_URL + '/commodities',
        hasPart: CLASS_PAGES.map(c => ({ '@type': 'WebPage', name: c.h1, url: SITE_URL + classHref(c.slug) })), publisher: orgRef() }],
    body: `<div class="legal"><h1>Tokenized commodities on the XRP Ledger</h1>
<p class="notice"><b>Short version:</b> A commodity token is an IOU on the XRP Ledger that says it stands for something physical — gold, a megawatt-hour of electricity, a collection of diamonds, a silo of grain. The ledger can show how many tokens exist, who holds them and what the issuer is allowed to do (freeze, claw back). It <b>cannot</b> show that the physical goods exist. ReserveWatch reads the ledger part, honestly, for every class. Not investment advice; not an audit or proof of reserves. Plain definition: <a href="/learn/what-are-commodity-tokens">what commodity tokens are</a>.</p>
<p>Today ReserveWatch runs live checks on <b>${TOKENS.length}</b> XRPL tokens across <b>${live.length}</b> classes (${esc(trackedClassList())}). Solana, Stellar, and Ethereum commodity tokens are linked from their class pages. Supplies are listed per ledger and never added together. No silver commodity token is tracked on Solana. Stellar silver is on the silver page. Every other class below has an explainer page that says plainly when no public XRPL issuer is tracked yet.</p>
${hubLinks('en', directoryRows())}
${groups}
<h2>How every commodity token is checked</h2>
<ul>
<li><b>Same comparison for every class.</b> Market and peg, issuer controls (freeze, Global Freeze, clawback, RequireAuth, concentration), and identity. The legacy overall is still the worst raw check. See the <a href="/methodology">methodology</a>.</li>
<li><b>Peg vs spot only where a fair spot price exists.</b> Gold, silver, platinum and palladium are compared with a public spot price. Other classes show "price vs spot not measured" instead of a made-up number.</li>
<li><b>Soft labels, not accusations.</b> <span class="pill">Unverified listing</span> and <span class="pill">Issuer link unconfirmed</span> mean we could not confirm the issuer from the project itself — nothing more.</li>
</ul>
<p class="muted">Data: <a href="/api/commodities">/api/commodities</a> (classes and tracked token ids) · <a href="/api/tokens">/api/tokens</a> (live readings) · <a href="/snapshots">weekly snapshots</a> · <a href="/learn/clawback-freeze-trust-lines">clawback &amp; freeze explained</a></p></div>` });
}

function chainClassSection(c: ClassPage): string {
  const tokens = chainTokensByClass(c.slug);
  const label = cap(classLabel(c));
  if (!tokens.length) {
    if (c.slug !== 'silver') return '';
    return `<h2>Silver commodity tokens on Solana and Stellar</h2><p>No Solana or Stellar silver commodity token is tracked. <a href="/ledger/solana">Solana</a> and <a href="/ledger/stellar">Stellar</a> list the gold commodity tokens ReserveWatch does read. A missing token is not a vault finding, and it is not a claim that no such token exists on those networks.</p>`;
  }
  const block = (ledger: 'solana' | 'stellar', ledgerName: string) => {
    const rows = tokens.filter(token => token.ledger === ledger);
    if (!rows.length) return '';
    const supplyGuide = c.slug !== 'gold' ? '' : ledger === 'stellar' ? ` · <a href="/learn/stellar-gold-supply">How to read Stellar gold supply</a>` : ` · <a href="/learn/solana-commodity-token-supply">How to read Solana token supply</a>`;
    return `<h2>${esc(label)} commodity tokens on ${ledgerName}</h2><ul>${rows.map(token => `<li><a href="/token/${esc(token.id)}">${esc(token.name)}</a> <span class="muted">— ${esc(token.project)}${token.bridged ? ' · bridged' : ''}. Public ${ledgerName} supply and issuer controls. Not a vault check.</span></li>`).join('')}</ul><p><a href="/ledger/${ledger}">All ${ledgerName} commodity tokens</a>${supplyGuide}</p>`;
  };
  const ethTokens = ETH_TOKENS.filter(token => token.classSlug === c.slug);
  const eth = ethTokens.length
    ? `<h2>${esc(label)} commodity tokens on Ethereum</h2><ul>${ethTokens.map(token => `<li><a href="/token/${esc(token.id)}">${esc(token.name)}</a> <span class="muted">— ${esc(token.project)}. On-chain supply compared with the issuer's attested token count, and issuer controls. Not a vault check.</span></li>`).join('')}</ul><p><a href="${ETHEREUM_LEDGER_PATH}">All Ethereum commodity tokens</a> · <a href="/learn/ethereum-commodity-token-supply">How to read Ethereum token supply</a></p>`
    : '';
  return block('solana', 'Solana') + block('stellar', 'Stellar') + eth;
}

function commodityPage(c: ClassPage, locale: Locale = 'en') {
  const defs = classTokens(c);
  const live = (id: string) => snap?.tokens.find(x => x.id === id);
  const cards = defs.map(d => {
    const t = live(d.id);
    const tokenHref = `/token/${esc(d.id)}`;
    if (!t) return `<article class="token-card"><h2><a href="${locale === 'en' ? tokenHref : localizedHref(locale, `/token/${d.id}`)}">${esc(d.name)}</a></h2><p class="muted">${locale === 'en' ? 'Reading not loaded yet.' : esc(ui(locale).loadingSnapshot)}</p></article>`;
    const metalTitle = commodityMeta(d.metal).title;
    const localMetal = locale === 'en' ? metalTitle : metalTitle === 'Gold' ? ui(locale).gold : metalTitle === 'Silver' ? ui(locale).metalSilver : metalTitle === 'Platinum' ? ui(locale).metalPlatinum : metalTitle === 'Palladium' ? ui(locale).metalPalladium : metalTitle;
    return renderHomeCard(t, { href: locale === 'en' ? classHref(c.slug) : localizedHref(locale, classHref(c.slug)), name: localMetal }, undefined, undefined, locale);
  }).join('');
  const tracked = defs.length
    ? `<h2>${locale === 'en' ? `${esc(cap(classLabel(c)))} on the ledger` : esc(ui(locale).commodities)}</h2>${header(locale)}<div class="board">${cards}</div>`
    : '';
  const related = (c.related ?? []).map(sl => CLASS_PAGES.find(x => x.slug === sl)).filter(Boolean).map(x => `<a href="${classHref(x!.slug)}">${esc(cap(classLabel(x!)))}</a>`).join(' · ');
  const meta = commodityMeta(c.codes[0]);
  const path = classHref(c.slug);
  const names = defs.map(d => d.name).join(', ');
  const chain = chainTokensByClass(c.slug);
  const chainList = (ledger: 'solana' | 'stellar') => chain.filter(t => t.ledger === ledger).map(t => t.name).join(', ');
  const classFaqs = defs.length ? [
    { q: `Which ${meta.name} tokens does ReserveWatch track on the XRP Ledger?`, a: `As of the latest reading, the tracked ${meta.name} tokens are ${names}. Each has its own page with issuer controls, liquidity, and, where a price can be read, 7-day volume.` },
    { q: `Does an XRPL ${meta.name} token prove the commodity is in a vault?`, a: `No. On-ledger supply counts tokens. It does not show that a physical commodity exists. ReserveWatch does not audit vaults, and a measured reading is not a buy or sell rating.` },
    ...(c.slug === 'gold' ? [{ q: 'Which gold commodity tokens does ReserveWatch track on Solana and Stellar?', a: `Solana: ${chainList('solana')}. Stellar: ${chainList('stellar')}. Each page shows public supply and issuer controls. 7-day volume is a separate labeled figure for each ledger and is not added to the XRP Ledger total. On Solana, AMM pool tables are not available. On Stellar, classic AMM pool reserves and order-book depth are read from Horizon. A SEP-41 contract says Not measured for those classic reads. The legacy overall is not available on those ledgers. The reading does not show that gold is in a vault. ReserveWatch has not checked any vault.` }] : []),
    ...(c.slug === 'silver' ? [{ q: 'Does ReserveWatch track a silver commodity token on Solana or Stellar?', a: 'No. The silver tokens on this page are XRP Ledger tokens. No Solana or Stellar silver commodity token is in the tracked list. That is not a finding that no silver token exists on those networks. It means one has not been confirmed for this list. It is not a vault check.' }] : []),
    ...(c.slug === 'diamonds' ? [{ q: 'How does diamond tokenization work?', a: 'A diamond token is a record on a ledger that says it stands for a certified stone, or a share of a collection of stones. The ledger can show how many tokens exist and who holds them. It does not show that a stone is in a vault, and ReserveWatch does not check that.' }] : []),
  ] : [];
  const qs = [
    'Who is the issuer, and does its own website publish an <code>xrp-ledger.toml</code> that lists the issuer account?',
    'Can the issuer freeze or claw back tokens? (Check the token page\u2019s issuer flags.)',
    ...(c.questions ?? []),
    'Is there enough on-ledger liquidity to sell, or only a thin pool?',
    'Remember: none of the ledger data proves the physical goods exist. On-ledger supply is not proof of reserves.',
  ];
  if (locale !== 'en') {
    const copy = localeCommodityCopy(locale, c.slug);
    const noun = copy.noun;
    const title = copy.title;
    const description = `${noun}. ${pageNotice(locale, 'commodity')}`.slice(0, 155);
    const localPath = localizedHref(locale, path);
    const spot = ['gold', 'silver', 'platinum', 'palladium'].includes(c.slug);
    const none = ['oil', 'natural-gas', 'uranium', 'copper', 'timber', 'wheat', 'soybeans', 'corn', 'cotton', 'palladium'].includes(c.slug);
    const what = locale === 'es'
      ? (spot
        ? `Un token de ${noun} es un pagaré que dice representar un peso del metal. El libro muestra el token, no el metal. El spot público (USD por onza troy) se convierte al peso que el emisor dice que representa un token, y solo se compara cuando el pool es bastante profundo. No es una auditoría.`
        : none
          ? `A 30 de octubre de 2026 no había un emisor público de ${noun} confirmado en la red principal de XRPL. Esta página dice qué cubriría una lectura. No hay un único spot público que encaje en el token, así que el precio frente al spot no se mide. No es una auditoría.`
          : `Un token de ${noun} es un registro en el libro. El libro puede mostrar cuántos tokens existen y qué puede hacer el emisor. No muestra que el bien físico exista. ReserveWatch no revisa bóvedas.`)
      : locale === 'ja'
        ? (spot
          ? `${noun}のトークンは、金属の重さを表すとする借用証です。台帳が見せるのはトークンであり、金属ではありません。公開スポット（トロイオンスあたりの米ドル）を、発行者が1トークンの重さだとする値に換算し、プールが十分に深いときだけ比べます。監査ではありません。`
          : none
            ? `2026年10月30日時点で、XRPLメインネットに確認できた公開の${noun}発行者はありません。このページは、読取りが何を覆うかを述べます。トークンに対応する単一の公開スポットは無いので、スポットとの価格は測定しません。監査ではありません。`
            : `${noun}のトークンは台帳上の記録です。台帳はトークンの数と発行者にできることを示し得ます。現物があることは示しません。ReserveWatchは保管庫を確認しません。`)
        : (spot
          ? `${noun} 토큰은 금속의 무게를 나타낸다고 하는 차용증입니다. 원장이 보여 주는 것은 토큰이지 금속이 아닙니다. 공개 현물(트로이 온스당 달러)을 발행자가 토큰 하나의 무게라고 하는 값으로 바꾸고, 풀이 충분히 깊을 때만 비교합니다. 감사가 아닙니다.`
          : none
            ? `2026년 10월 30일 기준으로 XRPL 메인넷에서 확인된 공개 ${noun} 발행자는 없었습니다. 이 페이지는 판독이 무엇을 덮는지 말합니다. 토큰에 맞는 하나의 공개 현물이 없어 현물 대비 가격은 측정하지 않습니다. 감사가 아닙니다.`
            : `${noun} 토큰은 원장 위의 기록입니다. 원장은 토큰이 몇 개인지와 발행자가 할 수 있는 일을 보여 줄 수 있습니다. 실물이 있는지는 보여 주지 않습니다. ReserveWatch는 금고를 확인하지 않습니다.`);
    const goldNote = c.slug === 'gold'
      ? (locale === 'es'
        ? '<p>La mayor parte de la negociación de oro en XRPL es fina. Desde el 31 de octubre de 2026 también se leen pools contra USDV (Valtorum USD); Assetiko XAUa opera sobre todo ahí. BPG / GateHub XAU se descontinuó y se congeló en 2025 y sigue como caso de control. Regolda usa pasaportes de producto y un MPT, no un token clásico de línea de confianza. El 30 de octubre de 2026 los exploradores mostraban ese MPT con suministro cero, así que aún no se sigue. PAXG en XRPL es la representación puente de Axelar, no una emisión de Paxos. XAUT no es un token nativo de XRPL. PAXG y XAUT también se leen en Solana y en Ethereum. Esas cifras no se suman entre libros.</p>'
        : locale === 'ja'
          ? '<p>XRPLの金の取引の多くは薄いです。2026年10月31日以降、USDV（Valtorum USD）とのプールも読みます。Assetiko XAUaは主にそこで取引します。BPG / GateHub XAUは2025年に廃止され凍結され、対照例として残します。Regoldaはトラストラインのトークンではなく、デジタル製品パスポートとMPTを使います。2026年10月30日、公開エクスプローラはそのMPTの未済供給をゼロと示していたので、まだ追跡していません。XRPLのPAXGはAxelarのブリッジ表現で、Paxosの発行ではありません。XAUTはXRPLネイティブではありません。PAXGとXAUTはSolanaとEthereumでも読みます。それらの数字は台帳をまたいで足しません。</p>'
          : '<p>XRPL 금 거래의 대부분은 얇습니다. 2026년 10월 31일부터 USDV(Valtorum USD) 대비 풀도 읽습니다. Assetiko XAUa는 주로 거기서 거래합니다. BPG / GateHub XAU는 2025년에 중단되고 동결되어 대조 사례로 남습니다. Regolda는 트러스트 라인 토큰이 아니라 디지털 제품 여권과 MPT를 씁니다. 2026년 10월 30일 공개 탐색기는 그 MPT의 미상환 공급을 0으로 보여 아직 따르지 않습니다. XRPL의 PAXG는 Axelar 브리지 표현이며 Paxos 발행이 아닙니다. XAUT는 XRPL 네이티브가 아닙니다. PAXG와 XAUT는 Solana와 Ethereum에서도 읽습니다. 그 숫자는 원장을 가로질러 더하지 않습니다.</p>')
      : '';
    return page({
      title, description, path: localPath, locale,
      alternates: alternatePathsFor(path), ogType: 'article',
      body: `<div class="legal legal-wide"><h1>${esc(copy.h1)}</h1>
${freshNote(locale)}
<p class="notice">${esc(pageNotice(locale, 'commodity'))}</p>
<p>${esc(what)}</p>
${goldNote}
${c.slug === 'gold' || c.slug === 'silver' ? kinesisHubHtml(c.slug) : ''}
${c.slug === 'gold' ? issuerTermsTableHtml('gold') : c.slug === 'silver' ? issuerTermsTableHtml('silver') : ''}
${chain.length || ETH_TOKENS.some(token => token.classSlug === c.slug) ? `<p>${[...chain.map(t => `<a href="${esc(localizedHref(locale, `/token/${t.id}`))}">${esc(t.name)}</a> (${t.ledger === 'solana' ? 'Solana' : 'Stellar'})`), ...ETH_TOKENS.filter(token => token.classSlug === c.slug).map(t => `<a href="${esc(localizedHref(locale, `/token/${t.id}`))}">${esc(t.name)}</a> (Ethereum)`)].join(' · ')}</p>` : ''}
${tracked}
${['gold', 'silver', 'diamonds'].includes(c.slug) ? classDailyTrendSection(classTrendTokens(c), locale, DATA_DIR) : ''}
${hubLinks(locale, directoryRows().filter(row => row.commodity === c.slug))}
<p class="muted"><a href="${esc(localizedHref(locale, '/learn/what-are-commodity-tokens'))}">${esc(localeLearnCopy(locale as ProseLocale, 'what-are-commodity-tokens').h1)}</a> · <a href="${esc(localizedHref(locale, '/methodology'))}">${esc(ui(locale).methodology)}</a> · <a href="${esc(localizedHref(locale, '/commodities'))}">${esc(ui(locale).commodities)}</a></p>
${citeLine(localPath, snap?.updatedAt, locale)}</div>`,
    });
  }
  return page({
    title: c.title, description: c.description, path, ogType: 'article',
    jsonLd: [
      breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Commodities', path: '/commodities' }, { name: cap(classLabel(c)), path }]),
      ...(classFaqs.length ? [faqPageLd(classFaqs)] : []),
      { '@context': 'https://schema.org', '@type': 'Article', headline: c.h1, description: c.description, datePublished: '2026-10-30', dateModified: hubUpdatedIso(),
        mainEntityOfPage: SITE_URL + path, author: { '@id': SITE_URL + '/#organization' }, publisher: orgRef(),
        about: { '@type': 'Thing', name: meta.title } },
    ],
    body: `<div class="legal legal-wide"><h1>${esc(c.h1)}</h1><p class="muted">Last updated ${esc(longDate(hubUpdatedIso()))} · <a href="/commodities">All commodities</a></p>
${freshNote('en')}
${defs.length ? `<p class="answer">As of ${esc(readingDay())}, ReserveWatch tracks ${defs.length} ${esc(meta.name)} token${defs.length === 1 ? '' : 's'} on the XRP Ledger: ${esc(names)}.${chain.length ? ` Solana and Stellar list ${chain.length} more ${esc(meta.name)} commodity token${chain.length === 1 ? '' : 's'} on their own ledgers.` : c.slug === 'silver' ? ' No Solana or Stellar silver commodity token is tracked.' : ''}${c.slug === 'gold' ? ` Ethereum lists ${ETH_TOKENS.length} more. Supplies are listed per ledger and never added together.` : ''} The figures below are public ledger readings, not a buy or sell list.</p>` : ''}
${['gold', 'silver', 'diamonds'].includes(c.slug) ? `<p class="muted">This hub covers tokenized ${esc(c.slug === 'diamonds' ? 'diamonds' : c.slug)} across ledgers. The XRP Ledger remains the first ledger named on this page. Supplies stay on their own ledger.</p>` : ''}
${c.slug === 'gold' ? `<p>A gold commodity token is a ledger record, not the metal. Plain definition: <a href="/learn/what-are-commodity-tokens">what commodity tokens are</a>.</p>` : ''}
${c.slug === 'gold' || c.slug === 'silver' ? kinesisHubHtml(c.slug) : ''}
${c.slug === 'gold' ? issuerTermsTableHtml('gold') : c.slug === 'silver' ? issuerTermsTableHtml('silver') : ''}
${c.slug === 'diamonds' ? `<h2>How does diamond tokenization work?</h2><p>A diamond token is a record on a ledger that says it stands for a certified stone, or a share of a collection of stones. The ledger can show how many tokens exist and who holds them. It does not show that a stone is in a vault, and ReserveWatch does not check that. Longer explainer: <a href="/learn/how-diamond-tokenization-works">how diamond tokenization works</a>.</p>` : ''}
<p class="notice"><b>Automated ledger readings, not advice.</b> ReserveWatch is not an audit, not proof of reserves and not investment advice. It does not tell anyone to buy, sell or hold a token.</p>
<h2>What is a tokenized ${esc(c.noun ?? classLabel(c))} token?</h2><p>${c.what}</p>
<h2>How price is compared</h2><p>${c.pricing}</p>
<h2>${esc(cap(classLabel(c)))} on the XRP Ledger today</h2>${c.xrplStatus}
${tracked}
${['gold', 'silver', 'diamonds'].includes(c.slug) ? classDailyTrendSection(classTrendTokens(c), 'en', DATA_DIR) : ''}
${hubLinks('en', directoryRows().filter(row => row.commodity === c.slug))}
${chainClassSection(c)}
${c.elsewhere ? `<h2>Outside the XRP Ledger</h2><p>${esc(c.elsewhere)} These notes are context. They are not an endorsement and not a vault check.</p>` : ''}
<h2>Questions to ask before relying on a ${esc(c.noun ?? classLabel(c))} token</h2><ul>${qs.map(q => `<li>${q}</li>`).join('')}</ul>
${classFaqs.length ? `<h2>Short answers</h2>${classFaqs.map(f => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}` : ''}
<p class="muted">How labels are set: <a href="/methodology">methodology</a> · Data: <a href="/api/commodities/${c.slug}">/api/commodities/${c.slug}</a> and <a href="/api/tokens">/api/tokens</a> · <a href="/state">State of XRPL commodity tokens</a> · <a href="/learn/what-are-commodity-tokens">What commodity tokens are</a> · <a href="/learn/clawback-freeze-trust-lines">Clawback &amp; freeze explained</a>${c.slug === 'diamonds' ? ' · <a href="/learn/how-diamond-tokenization-works">How diamond tokenization works</a>' : ''}${(c.slug === 'gold' || c.slug === 'silver' || c.slug === 'platinum') ? ' · <a href="/learn/commodity-token-redemption">How commodity token redemption works</a>' : ''}${c.slug === 'gold' ? ' · <a href="/learn/check-xrpl-gold-token-backing">Check an XRPL gold commodity token</a> · <a href="/learn/xrpl-gold-commodity-tokens">XRPL gold commodity tokens</a> · <a href="/learn/stellar-gold-commodity-tokens">Stellar gold commodity tokens</a> · <a href="/learn/verify-paxg-reserves-on-chain">Verify PAXG on-chain</a>' : ''}${c.slug === 'silver' ? ' · <a href="/learn/how-tokenized-silver-works">How tokenized silver works</a> · <a href="/learn/xrpl-silver-commodity-tokens">XRPL silver commodity tokens</a>' : ''}${c.slug === 'gold' ? ' · <a href="/learn/independent-proof-of-reserves-commodity-tokens">Independent proof of reserves</a>' : ''}${related ? ` · Related: ${related}` : ''}</p>
${citeLine(path, snap?.updatedAt)}</div>` });
}


// ---------- Briefs (dated public notes; see src/content/briefs.ts) ----------
const briefPath = (b: Brief) => `/briefs/${b.slug}`;
const briefKindLabel: Record<Brief['kind'], string> = {
  critical: 'CRITICAL situation',
  'soft-label': 'Soft label',
  'new-issuer': 'New issuer',
  measurement: 'Measurement change',
  'flag-change': 'Flag change',
};

/** Keep dated snapshot links when that week is in this checkout. Otherwise point at the archive. */
function briefBodyHtml(html: string): string {
  return html.replace(/href="\/snapshots\/(\d{4}-\d{2}-\d{2})"/g, (full, week: string) =>
    SNAPSHOTS.some(snap => snap.week === week) ? full : 'href="/snapshots"');
}

function briefPage(b: Brief) {
  const tokens = b.tokenIds.map(id => {
    const def = TOKENS.find(t => t.id === id);
    const chain = def ? undefined : chainTokenById(id);
    const live = snap?.tokens.find(t => t.id === id);
    const name = def?.name ?? (chain ? `${chain.name} on ${chain.ledger === 'solana' ? 'Solana' : 'Stellar'}` : id);
    const status = live ? `<span class="legacy-mark legacy-${live.status}">Legacy ${live.status.toUpperCase()}</span>` : '';
    return `<a href="/token/${esc(id)}">${esc(name)}</a>${status ? ' ' + status : ''}${live?.label ? `<span class="pill">${esc(live.label)}</span>` : ''}`;
  });
  return page({
    title: `${b.title} · ReserveWatch`,
    description: b.description,
    path: briefPath(b),
    ogType: 'article',
    jsonLd: [
      breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Briefs', path: '/briefs' }, { name: b.title, path: briefPath(b) }]),
      {
        '@context': 'https://schema.org', '@type': 'Article',
        headline: b.title, description: b.description,
        datePublished: b.asOf ?? `${b.date}T17:00:00.000Z`,
        dateModified: b.asOf ?? `${b.date}T17:00:00.000Z`,
        mainEntityOfPage: SITE_URL + briefPath(b),
        author: { '@id': SITE_URL + '/#organization' },
        publisher: orgRef(),
        about: b.tokenIds.map(id => SITE_URL + '/token/' + id),
        isBasedOn: SITE_URL + '/api/tokens',
      },
    ],
    body: `<div class="legal" style="max-width:820px"><h1>${esc(b.title)}</h1>
<p class="muted">${esc(longDate(b.date))} · ${esc(briefKindLabel[b.kind])}${b.asOf ? ` · facts as of ${esc(etTime(b.asOf))}` : ''} · <a href="/briefs">All briefs</a></p>
${tokens.length ? `<p>Tokens: ${tokens.join(' · ')}</p>` : ''}
<p class="notice"><b>How to read the labels in this dated note.</b> Briefs keep the words they were published with. Where a note says CRITICAL or WARN, that is the legacy worst-check aggregate as of that date. Live token pages now lead with market readings, issuer controls, and identity. Conflicting issuer records stay a prominent caution. A thin pool stays "not measurable", not a graded peg break. The legacy aggregate is still on the token page and in the API <code>status</code> field. This note does not rewrite the facts below.</p>
${briefBodyHtml(b.bodyHtml)}
<p class="muted">Related: <a href="/methodology">Methodology</a> · <a href="/snapshots">Weekly snapshots</a> · <a href="/alerts">Alert log</a> · <a href="/learn/unverified-listings">Soft labels</a> · <a href="/disclaimer">Disclaimer</a></p></div>`,
  });
}

function briefsIndex() {
  const rows = BRIEFS.length
    ? `<ul>${BRIEFS.map(b => `<li><a href="${briefPath(b)}"><b>${esc(b.title)}</b></a> <span class="muted">${esc(longDate(b.date))} · ${esc(briefKindLabel[b.kind])}</span><div class="muted">${esc(b.summary)}</div></li>`).join('')}</ul>`
    : `<p class="notice"><b>No briefs published yet.</b> When a new commodity issuer appears on the ledger, or a material CRITICAL / soft-label / peg situation is worth documenting, a short dated note will appear here. Weekly frozen readings stay on <a href="/snapshots">snapshots</a>; status transitions stay in the <a href="/alerts">alert log</a>.</p>
<p class="muted">Editors: ${esc(HOW_TO_ADD)}</p>`;
  return page({
    title: 'XRPL token briefs · ReserveWatch',
    description: 'Dated notes when a tracked XRPL commodity token changes. Ledger facts only. Not advice.',
    path: '/briefs',
    ogType: 'website',
    jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Briefs', path: '/briefs' }])],
    body: `<div class="legal"><h1>Briefs</h1>
<p>Short, dated notes when something on the watchlist is worth calling out in plain words: a new commodity issuer, a legacy CRITICAL situation, a soft-label change, or a material measurement change. Each brief keeps the wording from its publish date. The live comparison is on the <a href="/">home page</a> and in the <a href="/methodology">methodology</a>. Weekly frozen tables live under <a href="/snapshots">snapshots</a>; every legacy-label flip is in the <a href="/alerts">alert log</a>.</p>
${rows}
<p class="notice">Automated readings of public ledger data, not investment advice, not an audit, and not proof of reserves.</p></div>`,
  });
}

// ---------- FAQ (/faq) ----------
const FAQ_UPDATED = 'November 24, 2026';
/** Plain-text answers only. Links live in `more` so FAQPage JSON-LD stays free of HTML. */
const FAQ_BLOCKS = (): { q: string; a: string; more: string }[] => [
  {
    q: 'What is ReserveWatch?',
    a: `${SITE_NAME} is an independent, issuer-neutral monitor of tokenized commodities on XRPL, Solana, Stellar, and Ethereum — gold, silver, platinum, energy, diamonds and more. Supplies are listed per ledger and never added together. It reads public ledger data and compares three things: issuer controls, liquidity and peg, and public verification of the issuer account. Measured facts, issuer features, and information gaps are labeled separately from active problems. A legacy OK, WARN, or CRITICAL overall is still published as the worst raw check. The same published rules apply to every issuer. It does not tell anyone to buy, sell, or hold a token.`,
    more: '<a href="/about">About</a> · <a href="/independent">Independence</a> · <a href="/methodology">Methodology</a>',
  },
  {
    q: 'What is ReserveWatch not?',
    a: `${SITE_NAME} is not a custodian, not an issuer, and not a vault auditor. It does not hold funds, run wallets, or ask for seeds, private keys, or payments. It is not affiliated with Ripple, the XRPL Foundation, or any token issuer it lists. It does not audit vaults or attest to reserves, and on-ledger supply is not proof of reserves. Comparison labels and the legacy OK, WARN, and CRITICAL overall are not credit ratings, recommendations, or opinions on solvency. A measured reading is not a statement that a token is safe or fully backed. Nothing on the site is investment, financial, legal, or tax advice.`,
    more: '<a href="/independent">Independence</a> · <a href="/disclaimer">Disclaimer</a>',
  },
  {
    q: 'What do the comparison labels and OK, WARN and CRITICAL mean?',
    a: `The comparison has four kinds of label. Measured means a reading was taken, such as liquidity at or above about $${n0(LOW_LIQ_USD)}, a reliable price within ${PEG_WARN_PCT}% of spot, or an issuer listed in its own xrp-ledger.toml. Measured does not mean safe or fully backed. Feature means an issuer power or holder structure is on, such as clawback, restricted access, or a concentrated holder. It describes what holders are exposed to. It is not an adverse event and it is not risk-free. Not measurable and not confirmed mean the data is missing. No pool is not a broken peg. An unconfirmed issuer link is not a fraud finding. Caution and Critical are reserved for an active problem or conflicting public records: Global Freeze, a reliable peg at least ${PEG_WARN_PCT}% from spot, a discontinued token, supply that is actually frozen, or issuer records that disagree with the account. Separately, each raw check is still OK, WARN, or CRITICAL, and the legacy overall is the worst of those checks. One feature or one gap still makes that legacy overall WARN. The legacy overall is what the API status field, the alert log, and historical snapshots use. It is not a buy or no-buy rating.`,
    more: '<a href="/methodology">How classification works</a> · <a href="/learn/glossary">Glossary</a>',
  },
  {
    q: 'Is ReserveWatch a vault audit or proof of reserves?',
    a: `No. ${SITE_NAME} does not visit, inspect, or attest to any vault, custodian, warehouse, or bank account. On-ledger supply counts how many tokens exist. It does not show that a physical commodity exists, is insured, or can be redeemed. On-ledger data is not proof of reserves.`,
    more: '<a href="/methodology">Methodology</a> · <a href="/disclaimer">Disclaimer</a>',
  },
  {
    q: 'What do "Unverified listing" and "Issuer link unconfirmed" mean?',
    a: `They are labels for issuers ${SITE_NAME} could not confirm from the project's own sources. A label is a statement about what could be verified. It is not an accusation. "Unverified listing" means the issuer account points at a project, but that project's own published token list or xrp-ledger.toml does not include the account. The project's source and the account disagree, so identity and backing could not be confirmed from those sources. The comparison shows that as a Critical records-conflict caution, and the raw check is still CRITICAL. "Issuer link unconfirmed" means third-party registries attribute the account to a project, but the project itself publishes no xrp-ledger.toml or official page listing it. Nothing contradicts the link. The comparison shows that as Not confirmed, not as Critical. The raw check is still WARN. Neither label is a fraud finding, and neither states that a token is unbacked. A token without the label is not thereby safe or fully backed.`,
    more: '<a href="/learn/unverified-listings">What the labels mean</a> · <a href="/methodology">Methodology</a>',
  },
  {
    q: 'Why is peg vs spot sometimes "not measurable" when liquidity is thin?',
    a: `For gold, silver, platinum and palladium, ${SITE_NAME} compares the spot price of the metal a token says it represents with the price the token trades at on the XRP Ledger. The gap is the peg deviation. A small pool can sit far from spot simply because nobody has traded it back into line. That is a liquidity fact, not a broken peg, and not a sign the metal is missing. ${SITE_NAME} grades the gap only when the price comes from AMM pools holding at least about $${n0(LOW_LIQ_USD)}. Under ${PEG_WARN_PCT}% the comparison says price near spot (measured, not a safety rating). From ${PEG_WARN_PCT}% up to ${PEG_CRIT_PCT}% is Caution. ${PEG_CRIT_PCT}% or more is Critical. Below that gate, or when there is no usable pool, the comparison says peg not measurable, and the raw check is still WARN. The raw number is kept and marked not graded. A DEX order-book price is never graded as reliable, because its depth is not measured. Oil, natural gas, electricity, uranium, copper, diamonds, timber and crops have no single public spot price that maps onto a token, so those classes show "price vs spot not measured" instead of a guess. RLUSD and USDV pools are valued at a nominal $1, which is the issuer-stated peg and not a reserve check. A peg reading describes trading prices only. It is not proof that a commodity exists in a vault, and it is not a signal to buy or sell.`,
    more: '<a href="/learn/peg-vs-spot">Peg vs spot</a> · <a href="/methodology#peg">How peg is measured</a>',
  },
  {
    q: 'How is trading volume measured?',
    a: `For each tracked XRP Ledger commodity token, ${SITE_NAME} counts DEX fills and AMM swaps against XRP, RLUSD, and USDV over a rolling 7 days, and compares that with the prior 7 days. The fills come from XRPL Meta's exchange list, indexed from public ledger history. Each row's size is the quote amount and its price is quote per token; the token amount is quote divided by that price. Dollars are the quote amount times the quote's USD price, using the current XRP/USD for an XRP leg and a nominal $1 for RLUSD and USDV. Those stables are quote assets, not commodity tokens. Where a spot price per token exists, a fill more than 5× from spot is left out. If those fills outweigh the ones kept, that week is not measured. The week-over-week change adds only tokens with a dollar figure for both weeks, so an unmeasured week cannot set it. If the list is cut off, the total is not measured rather than shown as zero. A measured zero is a week with no fills, and it is not a warning. ${SOLANA_VOLUME_METHOD} Stellar volume is a separate Horizon SDEX reading against USD stables. The three totals are not added together. A Solana total is shown only when every Solana token was measured. The figure is trading activity only. It is not proof of reserves, not an audit, and not a signal to buy or sell. Snapshots saved before this reading do not include volume.`,
    more: '<a href="/methodology">Methodology</a> · <a href="/">Market activity</a>',
  },
  {
    q: 'How should I cite /api/tokens?',
    a: `The dataset at ${SITE_URL}/api/tokens is free JSON and free to cite. Attribute "${SITE_NAME}" and link that URL, or the page a reading came from. Per-token JSON is ${SITE_URL}/api/tokens/{id}, using the id from that token's page address. Cache responses. Acceptable use is described on the terms page. Do not describe the labels as an audit, proof of reserves, a credit rating, or investment advice. Readings can be delayed, incomplete, or wrong. Confirm with the issuer and an independent explorer.`,
    more: '<a href="/api/tokens">/api/tokens</a> · <a href="/terms">Terms of use</a> · <a href="/disclaimer">Disclaimer</a>',
  },
  {
    q: 'Is PAXG on Solana backed?',
    a: 'ReserveWatch does not check that, and the Solana ledger cannot show it. The PAX Gold (PAXG) page reads the public Solana mint: reported supply, and mint or freeze authority when the endpoint returns them. That is a count of tokens and an issuer control. It does not show that gold is in a vault, that a reserve was audited, or that a holder can redeem. ReserveWatch has not checked any vault. This is not a buy or sell rating.',
    more: '<a href="/token/solana-paxg">PAXG on Solana</a> · <a href="/learn/verify-paxg-reserves-on-chain">Verify PAXG on-chain</a> · <a href="/ledger/solana">Solana commodity tokens</a> · <a href="/gold">Gold</a>',
  },
  {
    q: 'Which commodity tokens does ReserveWatch read on Solana and Stellar?',
    a: 'Solana gold: PAX Gold (PAXG), Tether Gold (XAUT0, labeled bridged), Matrixdock Gold (XAUm), DGLD, and VNX Gold (VNXAU). Stellar gold: Matrixdock Gold (XAUm), VNX Gold (VNXAU), Assetiko Gold (XAUa), WisdomTree Gold (GOLD), Zeam Gold (XAUZ), United Coin Gold (UCC), and MINTX Gold (GOLD). Stellar also lists United Coin Sterling and MINTX silver, platinum, palladium, and zinc. Ethereum gold: PAX Gold (PAXG) and Tether Gold (XAUT). Supplies are listed per ledger and never added together. No silver commodity token is tracked on Solana. On Solana, AMM pool tables and order books are not available. On Stellar, classic AMM pool reserves and order-book depth are read from Horizon. A SEP-41 contract is not in those classic reads, so that line says Not measured. xrp-ledger.toml and the legacy overall are not available on Solana or Stellar. 7-day volume is labeled separately for each ledger and is not added into one total. Ethereum 7-day volume is not measured. None of these readings is a vault check.',
    more: '<a href="/ledger/solana">Solana</a> · <a href="/ledger/stellar">Stellar</a> · <a href="/learn/stellar-gold-supply">Stellar gold supply</a> · <a href="/learn/solana-commodity-token-supply">Solana token supply</a> · <a href="/learn/ethereum-commodity-token-supply">Ethereum token supply</a> · <a href="/learn/xrpl-gold-commodity-tokens">XRPL gold commodity tokens</a> · <a href="/gold">Gold</a> · <a href="/silver">Silver</a>',
  },
  {
    q: 'How should I cite a Solana or Stellar reading?',
    a: `Attribute "${SITE_NAME}", the date on the page, and the page URL. JSON for one ledger is ${SITE_URL}/api/tokens?ledger=solana, ${SITE_URL}/api/tokens?ledger=stellar, or ${SITE_URL}/api/tokens?ledger=ethereum. All four ledgers, still separate: ${SITE_URL}/api/tokens?ledger=all. Supplies are never added together. Per-token JSON is ${SITE_URL}/api/tokens/{id}. Cache responses. Do not describe a reading as an audit, proof of reserves, a credit rating, or investment advice.`,
    more: '<a href="/api/tokens?ledger=solana">Solana JSON</a> · <a href="/api/tokens?ledger=stellar">Stellar JSON</a> · <a href="/llms.txt">llms.txt</a>',
  },
];

function faqPage() {
  const blocks = FAQ_BLOCKS();
  const description = 'What ReserveWatch is, how labels differ from the legacy overall, and why readings are not a vault check. Not advice.';
  return page({
    title: 'ReserveWatch FAQ · ReserveWatch',
    description, path: '/faq', ogType: 'article',
    jsonLd: [
      breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'FAQ', path: '/faq' }]),
      faqPageLd(blocks.map(({ q, a }) => ({ q, a }))),
    ],
    body: `<div class="legal"><h1>Frequently asked questions</h1>
<p class="muted">Last updated ${FAQ_UPDATED}</p>
<p class="notice"><b>Short version:</b> ${SITE_NAME} publishes automated readings of public XRPL, Solana, Stellar, and Ethereum data. Supplies are listed per ledger and never added together. These answers use the same plain words as the <a href="/methodology">methodology</a> and <a href="/learn">learn</a> guides. They are not investment advice, not a vault audit, and not proof of reserves.</p>
${blocks.map(b => `<h2>${esc(b.q)}</h2><p>${esc(b.a)}</p><p class="muted">More: ${b.more}</p>`).join('\n')}
<p class="muted">Related: <a href="/methodology">Methodology</a> · <a href="/briefs">Briefs</a> · <a href="/learn/peg-vs-spot">Peg vs spot</a> · <a href="/learn/unverified-listings">Unverified listings</a> · <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze and trust lines</a> · <a href="/learn/glossary">Glossary</a> · <a href="/learn">All guides</a> · <a href="/api/tokens">JSON API</a> · <a href="/disclaimer">Disclaimer</a></p></div>` });
}

const commodityJson = (c: ClassPage) => ({
  slug: c.slug, name: c.h1, url: SITE_URL + '/commodities/' + c.slug, codes: c.codes,
  unitLabel: commodityMeta(c.codes[0]).unitLabel, spotReference: c.codes.some(code => !!commodityMeta(code).spotSymbol),
  trackedTokens: classTokens(c).map(t => {
    const live = snap?.tokens.find(x => x.id === t.id);
    const presentation = live ? viewOf(live) : null;
    return {
      id: t.id, name: t.name, label: t.label ?? null,
      status: live?.status ?? null,
      presentation,
      url: SITE_URL + '/token/' + t.id,
    };
  }),
  otherLedgers: chainTokensByClass(c.slug).map(t => ({
    id: t.id, name: t.name, ledger: t.ledger, url: SITE_URL + '/token/' + t.id,
  })),
});

function xrplLedgerMarket(): LedgerMarketActivity {
  const m = snap?.marketActivity;
  if (!m || m.usdTotal == null) {
    return {
      ledger: 'xrpl', windowDays: 7, usdTotal: null, measured: false,
      method: m?.method || VOLUME_METHOD, source: m?.source || VOLUME_SOURCE,
      asOf: m?.asOf ?? null, label: 'Not measured',
      tokensMeasured: m?.tokensPriced ?? 0, tokensUnknown: m?.tokensUnknown ?? 0,
    };
  }
  return {
    ledger: 'xrpl', windowDays: m.windowDays, usdTotal: m.usdTotal, measured: true,
    method: m.method, source: m.source, asOf: m.asOf,
    label: m.usdTotal === 0 ? 'Measured zero' : '',
    tokensMeasured: m.tokensPriced, tokensUnknown: m.tokensUnknown,
  };
}
function xrplTokenMarket(t: TokenReport) {
  const a = t.activity;
  const measured = !!(a && a.measured && a.usdPriced && a.recent.complete && a.recent.usdVolume != null);
  const volumeUsd = measured ? a.recent.usdVolume : null;
  return {
    ledger: 'xrpl' as const,
    windowDays: 7,
    volumeUsd,
    measured,
    method: VOLUME_METHOD,
    source: a?.source ?? VOLUME_SOURCE,
    asOf: snap?.marketActivity?.asOf ?? snap?.updatedAt ?? null,
    label: !measured ? 'Not measured' : volumeUsd === 0 ? 'Measured zero' : '',
    note: a?.note ?? '7-day volume not measured.',
  };
}
function ledgerMarket(which: 'xrpl' | 'solana' | 'stellar'): LedgerMarketActivity {
  if (which === 'xrpl') return xrplLedgerMarket();
  if (which === 'solana') return solanaLedgerActivity();
  return stellarLedgerActivity();
}
/** Live JSON keeps status and checks exactly as measured. presentation is additive. */
function publicToken(t: TokenReport) {
  return { ...t, ledger: t.ledger ?? 'xrpl', presentation: viewOf(t), attestation: presentAttestation(t.id), marketActivity: xrplTokenMarket(t) };
}
function publicChain(row: ChainReading) {
  const activity = tokenActivity(row.id, row.ledger);
  const body = {
    ...row,
    presentation: presentFromChain(row, volumeFiguresLine(activity)).presentation,
    attestation: presentAttestation(row.id),
    marketActivity: activity,
  };
  if (row.ledger !== 'stellar') return body;
  return { ...body, claimableBalances: claimableFor(row.id) };
}
function mcpContext(): McpContext {
  return {
    listTokens: () => ({
      tokens: [
        ...TOKENS.map(token => ({
          id: token.id, name: token.name, ledger: 'xrpl', commodity: commodityMeta(token.metal).name,
          url: `${SITE_URL}/token/${token.id}`,
        })),
        ...CHAIN_TOKENS.map(token => ({
          id: token.id, name: token.name, ledger: token.ledger, commodity: token.titleMetal ?? commodityMeta(token.metal).name,
          url: `${SITE_URL}/token/${token.id}`,
        })),
        ...ETH_TOKENS.map(token => ({
          id: token.id, name: token.name, ledger: token.ledger, commodity: 'gold',
          url: `${SITE_URL}/token/${token.id}`,
        })),
      ],
    }),
    tokenReading: (id: string) => {
      const eth = ethTokenById(id);
      if (eth) return publicEth(eth, ethReadings.find(row => row.id === eth.id));
      const kinesis = kinesisReadingOrEmpty(id);
      if (kinesis) return kinesis;
      const chain = chainReadings.find(row => row.id === id);
      if (chain) return publicChain(chain);
      const token = snap?.tokens.find(row => row.id === id);
      if (token) return publicToken(token);
      const chainKnown = chainTokenById(id);
      if (chainKnown) {
        return {
          id, name: chainKnown.name, reading: 'not loaded',
          marketActivity: tokenActivity(id, chainKnown.ledger),
          ...(chainKnown.ledger === 'stellar' ? { claimableBalances: claimableFor(id) } : {}),
        };
      }
      const known = TOKENS.find(item => item.id === id);
      return known ? {
        id, name: known.name, reading: 'not loaded',
        marketActivity: { ledger: 'xrpl', windowDays: 7, volumeUsd: null, measured: false, method: VOLUME_METHOD, source: VOLUME_SOURCE, asOf: null, label: 'Not measured', note: '7-day volume not measured.' },
      } : null;
    },
    vaults: () => vaultsData(),
    amendmentStatus: () => ({ votes: cachedVotes(DATA_DIR), amendments: amendmentsForPage(DATA_DIR) }),
    claimableBalances: (tokenId?: string) => {
      if (!tokenId) return { explanation: CLAIMABLE_EXPLANATION, entries: claimableList() };
      const token = chainTokenById(tokenId);
      if (!token || token.ledger !== 'stellar') return { error: 'Unknown token id.', tokenId };
      return { ...claimableFor(tokenId), explanation: CLAIMABLE_EXPLANATION };
    },
    escrow: async () => {
      const flags = (snap?.tokens ?? []).map(token => ({
        id: token.id, name: token.name, issuer: token.issuer,
        allowTrustLineLocking: typeof token.flags?.allowTrustLineLocking === 'boolean' ? token.flags.allowTrustLineLocking : null,
      }));
      const live = rlusdLock ?? await readAllowTrustLineLocking(RLUSD_ISSUER);
      rlusdLock = live;
      return escrowPayload([...commodityEscrowRows(flags), rlusdEscrowRow(live.value, live.error)]);
    },
  };
}
function ledgerFaqs(which: Exclude<LedgerTab, 'xrpl'>): { q: string; a: string }[] {
  if (which === 'solana') return [
    { q: 'What does a Solana commodity-token reading show?', a: `It shows public Solana supply for each listed gold commodity token, and mint or freeze authority when the endpoint returns them. ${SOLANA_VOLUME_METHOD} A missing volume read is not measured, not zero. The ledger total is shown only when every Solana token was measured. Holder count, AMM pool tables, order books, xrp-ledger.toml, and the legacy OK, WARN, and CRITICAL overall are not available on this ledger. A missing field is not a failed check and not a zero.` },
    { q: 'Does a Solana commodity-token reading prove gold is in a vault?', a: 'No. The ledger counts tokens and can show issuer controls. It does not show that gold exists, is insured, or can be redeemed. ReserveWatch has not checked any vault, reserve, or audit. The reading is not a buy or sell rating.' },
  ];
  if (which === 'stellar') return [
    { q: 'What does a Stellar commodity-token reading show?', a: 'It shows public Stellar supply for each listed commodity token. A classic asset can also show issuer flags, trustlines, classic AMM pool reserves, and order-book depth from Horizon. A contract token can show published controls, such as a blocklist or forced transfer. Those controls are features, not an event. Trustlines are accounts, not holders of metal. 7-day volume sums Horizon SDEX trade aggregations against USD stables. Aqua volume is not included. A classic asset with 0 issued is labeled No market / 0 issued. Claimable balances are Stellar\'s built-in way to lock tokens for a named recipient, optionally with time conditions. A SEP-41 contract is not in those classic AMM and order-book reads, so that line says Not measured. The legacy overall is not available on this ledger. A missing read is not zero.' },
    { q: 'Does a Stellar commodity-token reading prove gold is in a vault?', a: 'No. On-ledger supply counts tokens. It does not show that gold is in a vault. A token with 0 issued on Stellar stays listed and is left out of the ounce total. ReserveWatch has not checked any vault, reserve, or audit.' },
  ];
  return [
    { q: 'Which commodity tokens are on this page?', a: 'The board lists tracked commodity tokens on XRPL, Solana, Stellar, and Ethereum. Each card names its ledger. Ethereum rows link to their own token pages. Supplies are not added across ledgers. Stellar includes the gold, silver, platinum, palladium, and zinc tokens whose issuers publish them. This is not every token on those networks.' },
    { q: 'Is the 7-day volume a total across ledgers?', a: 'No. XRP Ledger, Solana, and Stellar each have their own labeled 7-day volume. Ethereum 7-day volume is Not measured. The figures are not added together. A missing figure is not measured, not zero. The figure is not a buy or sell rating and not proof of reserves.' },
  ];
}
function ledgerDataset(which: Exclude<LedgerTab, 'xrpl'>, copy: { h1: string; description: string }, path: string) {
  const technique = which === 'solana'
    ? 'Public Solana RPC reads of mint supply and mint or freeze authority, plus a public gold spot price when a quote exists. Not a vault inspection.'
    : which === 'stellar'
      ? 'Public Stellar Horizon reads of classic supply, issuer flags, AMM pool reserves, and order-book depth, plus a Soroban total_supply for a SEP-41 contract. A missing read is Not measured. Not a vault inspection.'
      : 'Public XRPL, Solana, Stellar, and Ethereum readings for tracked commodity tokens. Each ledger is labeled on its own. 7-day volume is not added together. Ethereum 7-day volume is not measured. Not a vault inspection.';
  const keywords = which === 'all'
    ? ['commodity tokens', 'XRPL', 'Solana', 'Stellar', 'Ethereum', 'tokenized gold']
    : ['commodity tokens', 'tokenized gold', which === 'solana' ? 'Solana' : 'Stellar'];
  const when = chainClock(which).when;
  return {
    '@context': 'https://schema.org', '@type': 'Dataset',
    name: copy.h1, description: copy.description, url: SITE_URL + path,
    license: SITE_URL + '/license', creator: orgRef(), publisher: orgRef(),
    isAccessibleForFree: true, inLanguage: 'en', keywords,
    measurementTechnique: technique,
    ...(when ? { dateModified: when } : {}),
    distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${SITE_URL}/api/tokens?ledger=${which}` }],
  };
}
function ledgerPage(which: Exclude<LedgerTab, 'xrpl'>) {
  const copy = LEDGER_COPY[which];
  const path = `/ledger/${which}`;
  const faqs = ledgerFaqs(which);
  return page({
    title: copy.title, description: copy.description, path,
    jsonLd: [
      orgLd(CONTACT_EMAIL),
      breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: copy.h1, path }]),
      ledgerDataset(which, copy, path),
      faqPageLd(faqs),
    ],
    body: `<div class="mast"><h1>${esc(copy.h1)}</h1>
<p class="lede">${esc(copy.lede)}</p>
${ledgerSwitch(which, ledgerBoard(which))}
<p class="answer">${esc(ledgerAnswer(which))}</p>
<h2>Short answers</h2>${faqs.map(item => `<h3>${esc(item.q)}</h3><p>${esc(item.a)}</p>`).join('')}
${citeLine(path, chainClock(which).when || snap?.updatedAt)}
${hubLinks('en', directoryRows().filter(row => which === 'all' || row.ledger === which))}
${chainAsOf(which)}
${legendRow()}
${labelsFold(which)}</div>
${classStrip(which)}
${activitySection(which)}
${ledgerNewsSection(which)}
${todayLine(which)}
${bottomLedgerTables(which)}`,
  });
}
function chainSupplyProse(token: NonNullable<ReturnType<typeof chainTokenById>>, row: ChainReading): string {
  if (row.supply == null) return 'supply was not read this run';
  if (row.supply === 0 && token.ledger === 'stellar') return '0 issued on Stellar';
  if (!(token.gramsPerToken > 0)) return `${fmtNum(row.supply)} ${token.displayCode}`;
  return `${fmtNum(row.supply)} ${token.displayCode}, about ${fmtNum(troyOz(row.supply, token.gramsPerToken))} troy oz`;
}
function stellarDepthHtml(row: ChainReading, code: string): string {
  const depth = row.depth;
  const sentence = stellarDepthSentence(row);
  const capped = !!depth && (depth.poolsCapped || depth.books.some(book => book.capped));
  if (!depth || (!depth.poolsMeasured && !depth.booksMeasured) || capped) {
    return `<h2>AMM pools and order book</h2><p>${esc(sentence)}</p><p class="muted">Trust-line freeze counts and the legacy OK, WARN, and CRITICAL overall are not published for this token.</p>`;
  }
  const pools = !depth.pools.length
    ? '<h2>AMM pools</h2><p>Horizon returned no classic AMM pool for this asset.</p>'
    : `<h2>AMM pools</h2><p>Read from Horizon <code>/liquidity_pools</code>. Reserves are the amounts in the pool. They are not a vault check.</p><div class="table-wrap"><table><tr><th>Pool</th><th>Fee, bp</th><th>Reserves</th></tr>${depth.pools.map(pool => {
      const reserves = pool.reserves.map(reserve => `${fmt(reserve.amount, 7)} ${esc(reserve.code)}`).join(' · ');
      const id = `<a href="https://stellar.expert/explorer/public/liquidity-pool/${esc(pool.id)}" target="_blank" rel="noopener"><code>${esc(pool.id.slice(0, 8))}…</code></a>`;
      return `<tr><td>${id}</td><td>${pool.feeBp == null ? 'Not measured' : esc(String(pool.feeBp))}</td><td>${reserves}</td></tr>`;
    }).join('')}</table></div>`;
  const books = !depth.booksMeasured
    ? '<h2>Order book</h2><p>Not measured.</p>'
    : `<h2>Order book</h2><p>Read from Horizon <code>/order_book</code> against XLM, USDC, and USDV. Depth is the sum of the amounts Horizon returned. It is not a price and not a vault check.</p><div class="table-wrap"><table><tr><th>Counter</th><th>Bid levels</th><th>Bid size</th><th>Bid counter</th><th>Ask levels</th><th>Ask size</th><th>Ask counter</th></tr>${depth.books.map(book => `<tr><td>${esc(book.counter)}</td><td>${book.bids}</td><td>${fmt(book.bidBase, 7)} ${esc(code)}</td><td>${fmt(book.bidCounter, 7)} ${esc(book.counter)}</td><td>${book.asks}</td><td>${fmt(book.askBase, 7)} ${esc(code)}</td><td>${fmt(book.askCounter, 7)} ${esc(book.counter)}</td></tr>`).join('')}</table></div>`;
  return `${pools}${books}<p class="muted">Trust-line freeze counts and the legacy OK, WARN, and CRITICAL overall are not published for this token.</p>`;
}
function chainTokenPage(token: NonNullable<ReturnType<typeof chainTokenById>>, live?: ChainReading) {
  const row = live ?? placeholderChainReading(token);
  const activity = tokenActivity(token.id, token.ledger);
  const view = presentFromChain(row, volumeFiguresLine(activity));
  const chainName = token.ledger === 'solana' ? 'Solana' : 'Stellar';
  const meta = commodityMeta(token.metal);
  const metalName = token.titleMetal ?? meta.name;
  const day = row.updatedAt ? row.updatedAt.slice(0, 10) : '';
  const na = 'Not available on this ledger';
  const kv = (label: string, value: string) => `<div class="kv"><b>${label}</b>${value}</div>`;
  const addressName = token.kind === 'mint' ? 'Mint' : token.kind === 'sep41' ? 'Contract' : 'Asset code';
  const fallback = row.spotUsd == null && token.metal === 'XAU' ? goldSpotFallback() : null;
  const spotUsd = row.spotUsd ?? fallback?.usd ?? null;
  const spotSource = row.spotSource || fallback?.source || '';
  const spot = !meta.spotSymbol
    ? 'Not measured. No public spot feed is configured for this commodity.'
    : spotUsd != null
      ? `${usd(spotUsd)}/troy oz${spotSource ? `<div class="muted">${esc(shortHost(spotSource))}</div>` : ''}`
      : `${meta.title} spot not read this run`;
  const quoted = row.priceUsd != null
    ? `${usd(row.priceUsd, 4)}/token${row.pricePerOz != null ? ` · ${usd(row.pricePerOz)}/troy oz` : ''}<div class="muted">Public quote. A thin market is shown and not graded.</div>`
    : 'No quoted price this run';
  const holderStat = row.holders == null
    ? `${esc(row.holdersNote || 'not available')}`
    : `${fmt(row.holders, 0)}${token.kind === 'classic' ? '<div class="muted">Trustlines reported by Horizon. A trustline is not a holder of metal.</div>' : ''}`;
  const fee = row.controls?.transferFeeBps;
  const description = `${token.displayCode} ${metalName} commodity token on ${chainName}: supply and issuer controls. Not a vault check.`;
  const boundary = token.ledger === 'stellar'
    ? 'xrp-ledger.toml and the legacy OK, WARN, and CRITICAL overall are not available on this ledger. For a classic asset, AMM pool reserves and order-book depth are read from Horizon. When that read does not return, the line says Not measured. It is not zero. A SEP-41 contract is not in those classic reads. 7-day volume is a separate labeled figure. A missing volume read is not measured, not zero. Those gaps are not a failed check and not proof that metal is missing.'
    : 'Holder counts when the endpoint does not return them, AMM pool tables, order books, xrp-ledger.toml, and the legacy OK, WARN, and CRITICAL overall are not available on this ledger. 7-day volume is a separate labeled figure. A missing volume read is not measured, not zero. Those gaps are the ledger boundary. They are not a failed check and not proof that metal is missing.';
  const faqs = [
    { q: `Is ${token.displayCode} on ${chainName} backed?`, a: `${token.name} on ${chainName} is a public ledger reading. ReserveWatch can show reported supply and issuer controls. It cannot show that ${metalName} is in a vault, that a reserve was audited, or that a holder can redeem. ReserveWatch has not checked any vault. This is not a buy or sell rating.` },
    { q: `What can the ${chainName} ledger not show for ${token.displayCode}?`, a: boundary },
    ...(goldProductOf(token.id, token.displayCode) ? [numbersDifferFaq(todayUtc())] : []),
    ...(token.bridged ? [{ q: `Is ${token.displayCode} on ${chainName} a bridged commodity token?`, a: `${token.name} is labeled bridged. ReserveWatch reads the ${chainName} token the project publishes. It does not check the token on another network, and it does not check a vault.` }] : []),
    ...tokenProductFaqs(token.id, (row.updatedAt || new Date().toISOString()).slice(0, 10)),
  ];
  const siblings = CHAIN_TOKENS.filter(item => item.ledger === token.ledger && item.id !== token.id);
  const twins = CHAIN_TOKENS.filter(item => item.displayCode === token.displayCode && item.id !== token.id);
  const xrplTwins = TOKENS.filter(item => item.displayCode === token.displayCode);
  const siblingLinks = siblings.map(item => `<a href="/token/${esc(item.id)}">${esc(item.displayCode)}</a>`).join(', ');
  const twinLinks = [
    ...twins.map(item => `<a href="/token/${esc(item.id)}">${esc(item.displayCode)} on ${item.ledger === 'solana' ? 'Solana' : 'Stellar'}</a>`),
    ...xrplTwins.map(item => `<a href="/token/${esc(item.id)}">${esc(item.displayCode)} on XRPL</a>`),
  ].join(', ');
  return page({
    title: chainTokenTitle(token),
    description,
    path: `/token/${token.id}`,
    jsonLd: [
      breadcrumbLd([{ name: 'Home', path: '/' }, { name: chainName, path: `/ledger/${token.ledger}` }, { name: meta.title, path: classHref(meta.slug) }, { name: token.name, path: `/token/${token.id}` }]),
      faqPageLd(faqs),
      tokenThingLd({
        id: token.id, name: token.name, description,
        properties: [
          { name: 'Supply', value: chainSupplyProse(token, row) },
          { name: 'Holders', value: row.holders == null ? 'not available' : String(row.holders) },
          { name: '7-day volume', value: volumeFiguresLine(activity) },
          ...(token.ledger === 'stellar' ? [{ name: 'AMM reserves and order book', value: stellarDepthSentence(row) }] : []),
        ],
      }),
    ],
    body: `<h1>${esc(token.name)}${token.bridged ? ' <span class="pill">bridged</span>' : ''}</h1>
${asOfBlock(row.updatedAt, 'en')}
${readingParagraph(token.id, { locale: 'en', name: token.name, code: token.displayCode, ledger: chainName, metal: token.metal, supply: row.supply, holders: row.holders, asOf: dated(row.updatedAt), volume: usdVolumeKind(activity.measured, activity.volumeUsd) })}
${citeSummary([
      `${day ? `As of ${day}, ` : ''}${token.name} is a ${metalName} commodity token on ${chainName}. This page reads public ${chainName} supply and issuer controls.`,
      'ReserveWatch has not audited any vault, and the reading is not a buy or sell rating.',
    ])}
${attestationBlock(token.id)}
${goldProductOf(token.id, token.displayCode) ? numbersDifferHtml(numbersDifferLive(), todayUtc()) : ''}
<h2>Short answers</h2>${faqs.map(item => `<h3>${esc(item.q)}</h3><p>${esc(item.a)}</p>`).join('')}
${renderLeadShell({ presentation: view.presentation, facts: view.facts, meterVoice: 'quote' })}
<div class="card stats grid">
${kv(addressName, `<span class="scrollcode"><a href="${esc(token.explorerUrl)}" target="_blank" rel="noopener"><code>${esc(token.address)}</code></a></span>`)}
${token.issuer ? kv('Issuer', `<span class="scrollcode"><a href="${esc(token.explorerUrl)}" target="_blank" rel="noopener"><code>${esc(token.issuer)}</code></a></span>`) : ''}
${row.mintAuthority ? kv('Mint authority', `<span class="scrollcode"><code>${esc(row.mintAuthority)}</code></span><div class="muted">An issuer control, not an event.</div>`) : ''}
${kv('Commodity class', `<a href="${classHref(meta.slug)}">${esc(meta.title)}</a>`)}
${kv('Unit', esc(token.unitText ?? `1 token = ${fmt(token.gramsPerToken, 4)} g ${meta.name}`))}
${kv('Domain (on-ledger)', `${na}<div class="muted">xrp-ledger.toml is not read on this ledger.</div>`)}
${kv('Supply', esc(chainSupplyProse(token, row)))}
${kv('Holders', holderStat)}
${kv(meta.spotSymbol ? `Spot ${meta.name}` : 'Spot', spot)}
${kv('Quoted price', quoted)}
${kv('Peg', esc(row.pegNote))}
${kv('Transfer fee', fee ? `${fee} bps` : 'No transfer fee in this reading')}
${kv('7-day volume', `${esc(volumeFiguresLine(activity))}<div class="muted">${esc(activity.method)}</div>`)}
</div>
${evidenceRowHtml(token.id, chainFlags(row), chainExplorers(token))}
${token.ledger === 'stellar' ? claimableTokenSection(token.id, token.displayCode, row.clawback) : ''}
${sparkSection(token.id, DATA_DIR)}
${dailyTrendSection(token.id, token.ledger, 'en', DATA_DIR)}
${token.ledger === 'stellar' ? stellarDepthHtml(row, token.displayCode) : '<details class="fold"><summary>AMM pools, order book, and trust-line stats</summary><div class="fold-body"><p>Not available on this ledger. ReserveWatch does not publish an AMM table, an order book, a trust-line freeze count, or a legacy OK / WARN / CRITICAL overall for this token.</p></div></details>'}
<details class="fold"><summary>Notes</summary><div class="fold-body"><ul>${token.notes.map(n => `<li>${esc(n)}</li>`).join('')}<li>Explorer: <a href="${esc(token.explorerUrl)}" target="_blank" rel="noopener">${esc(token.explorerUrl)}</a></li><li>Address source: <a href="${esc(token.sourceUrl)}" target="_blank" rel="noopener">${esc(token.sourceUrl)}</a></li><li>Issuer site: <a href="${esc(token.website)}" target="_blank" rel="noopener">${esc(token.website)}</a></li></ul></div></details>
<details class="fold"><summary>Embed this reading</summary><div class="fold-body"><p>The image links back to this page. It is a measured line, not a rating.</p><img src="/badge/${esc(token.id)}.svg" alt="${esc(token.name)} on ReserveWatch" width="${BADGE_WIDTH}" height="${BADGE_HEIGHT}"><pre><code>${esc(badgeEmbed({ pageUrl: SITE_URL + '/token/' + token.id, imageUrl: SITE_URL + '/badge/' + token.id + '.svg', name: token.name, symbol: token.displayCode }))}</code></pre></div></details>
${embedFoldHtml(token.id)}
<p class="muted">JSON: <a href="/api/tokens/${esc(token.id)}">/api/tokens/${esc(token.id)}</a> · <a href="/ledger/${token.ledger}">${chainName} commodity tokens</a> · <a href="${classHref(meta.slug)}">${esc(meta.title)} commodity tokens</a>${siblingLinks ? ` · Also on ${chainName}: ${siblingLinks}` : ''}${twinLinks ? ` · Other ledger: ${twinLinks}` : ''} · <a href="/methodology">How checks work</a> · <a href="/disclaimer">Not investment advice and not an audit.</a></p>
${historySection(token.id, DATA_DIR)}
${citeLine('/token/' + token.id, row.updatedAt || undefined)}`,
  });
}
function newsLedgerPage(ledger: NewsLedger, pageNo: number): string | null {
  if (!(NEWS_LEDGERS as readonly string[]).includes(ledger) || !Number.isInteger(pageNo) || pageNo < 1) return null;
  const all = newsByLedger(ledger);
  const pages = Math.max(1, Math.ceil(all.length / 30));
  if (pageNo > pages) return null;
  const slice = all.slice((pageNo - 1) * 30, pageNo * 30);
  const label = ledger === 'xrpl' ? 'XRPL' : ledger === 'other' ? 'Other-ledger' : ledger.charAt(0).toUpperCase() + ledger.slice(1);
  const title = `${label} commodity news · ReserveWatch`;
  const path = pageNo > 1 ? `/news/ledger/${ledger}?page=${pageNo}` : `/news/ledger/${ledger}`;
  const description = slice.length
    ? describeHeadlines(`${label} commodity news: `, slice.map(item => item.headline))
    : `${label} commodity news: no items for this ledger yet. Not a vault check.`;
  return page({
    title, description, path,
    // Ledger filters repeat items already on /news and /news/YYYY-MM-DD.
    noindex: true, canonical: true, rss: true, rssHref: `/news/feed.xml?ledger=${ledger}`,
    jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'News', path: '/news' }, { name: ledger, path: `/news/ledger/${ledger}` }])],
    body: `<div class="legal"><h1>${esc(title.replace(/ · ReserveWatch$/, ''))}</h1><p class="answer">${NEWS_LINE}</p>${newsLedgerTabs(ledger)}<p>RSS: <a href="/news/feed.xml?ledger=${esc(ledger)}">This ledger</a> · <a href="/news/feed.xml">All news</a></p>${slice.map(item => newsCard(item, 'h3')).join('') || '<p>No items for this ledger yet.</p>'}${NEWS_FOOT}</div>`,
  });
}
function publicSnap(s: Snapshot) {
  const marketActivity = s.marketActivity ? { ledger: 'xrpl' as const, ...s.marketActivity } : xrplLedgerMarket();
  return { ...s, marketActivity, presentationModel: PRESENTATION_MODEL, tokens: s.tokens.map(publicToken) };
}

// ---------- Routes ----------
const app = express();
app.disable('x-powered-by');
// Count after the response is finished so the status and content type are final, and the visitor is not waiting on it.
app.use((q, r, next) => {
  if (selfOptOut(q.get('x-rw-self'), process.env.ANALYTICS_SELF_HEADER)) {
    const orig = r.send.bind(r);
    r.send = ((body?: unknown) => orig(typeof body === 'string' ? body.replace(BEACON_SNIPPET, '') : body)) as typeof r.send;
  }
  r.on('finish', () => {
    notePageView({
      method: q.method,
      path: q.originalUrl || q.path,
      status: r.statusCode,
      contentType: r.getHeader('content-type'),
      userAgent: q.get('user-agent') ?? '',
      referrer: q.get('referer') ?? '',
      ip: clientIp(q),
      purpose: q.get('sec-purpose') || q.get('purpose') || '',
      acceptLanguage: q.get('accept-language') ?? '',
      selfHeader: q.get('x-rw-self') ?? '',
    });
  });
  next();
});
// Consolidate ranking signals on the custom domain: 301 the fly.dev hostname to the canonical host
// (health checks and the JSON API stay reachable on any host).
const CANONICAL_HOST = new URL(SITE_URL).host;
app.use((q, r, next) => {
  // Keep the JSON and CSV API out of Google's index. Do not Disallow /api/ in robots.txt:
  // AI crawlers and llms.txt still need to fetch the data. noindex only asks search engines not to list it.
  // /mcp is the same kind of machine endpoint. A crawler GET is 405; that error must carry the same tag
  // so it is not recorded as an indexable page. The tag is set before any method handler, including
  // POST, HEAD, OPTIONS, and other method-not-allowed responses.
  if (q.path === '/api' || q.path.startsWith('/api/') || q.path === '/healthz' || q.path === '/mcp' || q.path.startsWith('/mcp/') || q.path === '/internal' || q.path.startsWith('/internal/')) {
    r.set('X-Robots-Tag', 'noindex');
  }
  const host = q.hostname;
  if ((q.method === 'GET' || q.method === 'HEAD') && (host === 'reservewatch.fly.dev' || host === 'www.' + CANONICAL_HOST)
    && q.path !== '/healthz' && !q.path.startsWith('/api/') && !q.path.startsWith('/internal/')) return void r.redirect(301, SITE_URL + q.originalUrl);
  next();
});
// Paid surfaces 404 before the free limiter so a disabled route cannot spend the anonymous quota.
app.use((q, r, next) => {
  if (!paidTierEnabled() && paidSurfacePath(q.path)) return void r.status(404).type('text/plain').send('Not found');
  next();
});
// Free API fair-use limit: per IP, /api/* and /mcp only. Pages, feeds and /healthz are not limited.
const apiLimit = rateLimiter(RATE_LIMIT_PER_MIN, 60_000, Date.now, q => paidLimitChoice(q, DATA_DIR));
app.use((q, r, next) => (q.path.startsWith('/api/') || q.path === '/mcp' ? apiLimit(q, r, next) : next()));
app.get('/robots.txt', (_q, r) => { r.type('text/plain').set('Cache-Control', 'public, max-age=3600').send(robotsTxt()); });
app.get('/llms.txt', (_q, r) => {
  const facts = snap ? stateAnswer(summarizeState(stateRows(), snap.updatedAt, snap.marketActivity)) : '';
  r.type('text/plain').set('Cache-Control', 'public, max-age=3600').send(llmsTxt(facts, vaultsPublic() ? { url: SITE_URL + VAULTS_PATH, plain: vaultsPlain(vaultsSnap) } : undefined, !isTestNetwork(VAULTS.network), !VAULTS.network));
});
function llmsFullPages(): LlmsPage[] {
  const ctx: LearnCtx = {
    lowLiqUsd: LOW_LIQ_USD, pegWarnPct: PEG_WARN_PCT, pegCritPct: PEG_CRIT_PCT,
    maxSpreadPct: MAX_SPREAD_PCT, concWarnPct: CONC_WARN_PCT, badge, liveTable: '',
  };
  return [
    { title: 'How readings are labeled', path: '/methodology', html: `<p>ReserveWatch separates measured facts, issuer features, and missing data from active problems. The legacy OK, WARN, or CRITICAL overall is the worst raw check. It is not a buy or sell rating and not proof of reserves.</p>${METHODOLOGY()}` },
    { title: 'Frequently asked questions', path: '/faq', html: `<p>ReserveWatch publishes automated readings of public XRPL, Solana, Stellar, and Ethereum data. Supplies are listed per ledger and never added together. These answers use the same plain words as the methodology and learn guides. They are not investment advice, not a vault audit, and not proof of reserves.</p>${FAQ_BLOCKS().map(b => `<h2>${b.q}</h2><p>${b.a}</p>`).join('')}` },
    { title: 'About ReserveWatch', path: '/about', html: ABOUT() },
    { title: 'Independence', path: '/independent', html: INDEPENDENT() },
    { title: 'Disclaimer', path: '/disclaimer', html: DISCLAIMER },
    { title: 'Clawback, freeze and trust lines', path: '/learn/clawback-freeze-trust-lines', html: clawbackArticleHtml() },
    ...LEARN_GUIDES.map(g => ({ title: g.h1, path: `/learn/${g.slug}`, html: g.body({ ...ctx, asOf: todayUtc(), liveTable: g.slug === LEARN_ATTESTATION_SLUG ? registryTableHtml(todayUtc()) : (g.slug === XRPL_GOLD_SLUG || g.slug === STELLAR_GOLD_LIST_SLUG || g.slug === XRPL_SILVER_SLUG || g.slug === XRPL_GOLD_LIST_SLUG) ? learnLiveTable(g.slug).html : ctx.liveTable }) })),
    { title: COMPARE_H1, path: COMPARE_PATH, html: compareArticleHtml(todayUtc()) },
    { title: 'State of tokenized commodity reserves', path: REPORTS_PATH, html: reportsIndexHtml() },
    ...listReports().map(item => { const report = loadReport(item.id)!; const model = reportPageModel(report); return { title: model.h1, path: item.path, html: model.bodyInner }; }),
    ...(vaultsPublic() ? [{ title: OVERVIEW_H1.replace(/\.$/, ''), path: VAULTS_PATH, html: `<p>${esc(OVERVIEW_DESCRIPTION)}</p><p>${esc(vaultsPlain(vaultsSnap))}</p>${VAULT_FAQ.map(f => `<h2>${esc(f.q)}</h2><p>${esc(f.a)}</p>`).join('')}${methodNote()}` }] : !VAULTS.network ? [{ title: 'XRPL lending vaults are not yet active on mainnet', path: VAULTS_PATH, html: `<p>Public amendment status for SingleAssetVault, LendingProtocol and LendingProtocolV1_1. Earliest activation times hold only if the majority holds. The live section, API, MCP tools and daily snapshots start when the amendments are enabled.</p>${STATUS_FAQ.map(f => `<h2>${esc(f.q)}</h2><p>${esc(f.a)}</p>`).join('')}` }] : []),
  ];
}
app.get('/llms-full.txt', (_q, r) => {
  r.set('Content-Type', 'text/plain; charset=utf-8');
  r.set('Cache-Control', 'public, max-age=3600');
  r.send(llmsFullTxt({
    updatedAt: snap?.updatedAt ?? null,
    xrplTokens: snap?.tokens ?? [],
    chainReadings,
    rlusdLock,
    xrplMarket: snap?.marketActivity ?? null,
    pages: llmsFullPages(),
    vaultsPublic: vaultsPublic(),
    ethReadings,
  }));
});
// Crawlers that request /.well-known/llms.txt land on the same summary. /llms.txt stays the canonical URL.
app.get('/.well-known/llms.txt', (_q, r) => {
  r.set('Cache-Control', 'public, max-age=3600');
  r.redirect(301, `${SITE_URL}/llms.txt`);
});
app.get('/.well-known/ai-catalog.json', (_q, r) => {
  r.set('Cache-Control', 'public, max-age=3600');
  r.type('application/ai-catalog+json').send(JSON.stringify(aiCatalogDocument()));
});
app.get('/.well-known/mcp.json', (_q, r) => {
  r.set('Cache-Control', 'public, max-age=3600');
  r.type('application/json').send(JSON.stringify(mcpDiscoveryDocument()));
});
app.get('/.well-known/mcp/server-card.json', (_q, r) => {
  r.set('Cache-Control', 'public, max-age=3600');
  r.type('application/mcp-server-card+json').send(JSON.stringify(mcpServerCard()));
});
app.get('/sitemap.xml', (_q, r) => {
  const live = (snap?.updatedAt ?? new Date().toISOString()).slice(0, 10);
  const xml = sitemapXml(/^\d{4}-\d{2}-\d{2}$/.test(live) ? live : new Date().toISOString().slice(0, 10), LEGAL_UPDATED_ISO, undefined, [
    // /developers is noindex on a test-network preview, so it is listed only in unset and mainnet modes.
    { path: BADGE_PAGE_PATH, lastmod: '2026-12-08', changefreq: 'monthly', priority: '0.5' },
    ...(isTestNetwork(VAULTS.network) ? [] : [{ path: '/developers', lastmod: '2026-12-01', changefreq: 'monthly', priority: '0.5' }]),
    ...(!VAULTS.network ? [{ path: VAULTS_PATH, lastmod: new Date().toISOString().slice(0, 10), changefreq: 'hourly', priority: '0.7' }] : []),
    ...(vaultsPublic() ? vaultsSitemapUrls() : []),
    ...(paidTierEnabled() ? [{ path: '/pricing', lastmod: '2026-12-01', changefreq: 'monthly', priority: '0.4' }, { path: '/account', lastmod: '2026-12-01', changefreq: 'monthly', priority: '0.3' }] : []),
  ]);
  r.set('Content-Type', 'text/xml; charset=utf-8');
  r.set('Cache-Control', 'public, max-age=3600');
  r.set('X-Content-Type-Options', 'nosniff');
  r.send(xml.endsWith('\n') ? xml : xml + '\n');
});
app.use(express.static(PUBLIC_DIR, { maxAge: '7d', index: false }));
app.get('/', (_q, r) => { r.send(listPage()); });
app.get('/ledger/:ledger', (q, r) => {
  const id = String(q.params.ledger);
  if (id === 'xrpl') return void r.redirect(301, '/');
  if (id === 'ethereum') return void r.send(pageFrom(ethLedgerPage(ethReadings, ledgerTabs('ethereum'))));
  if (id === 'kinesis') return void r.send(kinesisLedgerPage());
  if (id !== 'solana' && id !== 'stellar' && id !== 'all') {
    return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1><p>Unknown ledger. <a href="/">Back to XRPL</a>.</p>' }));
  }
  r.send(ledgerPage(id));
});
function evidenceNotesHtml(): string {
  const feeds = reserveFeeds;
  const kau = feeds.find(row => row.id === 'kinesis-kau');
  const kag = feeds.find(row => row.id === 'kinesis-kag');
  const paxgy = feeds.find(row => row.id === 'paxgy');
  return `<h2 id="evidence">Evidence details</h2>
<p>Each registry row records the evidence type, the ledgers the report covers, and any live reserve feed. A live feed is shown beside the latest report. Units stay as the source states them. Grams and troy ounces are not mixed.</p>
<ul>
<li>Kinesis KAU: independent report, Kinesis ledger. Chainlink KAU Reserves, unit grams. Latest feed reading: ${esc(feedText(kau))}.</li>
<li>Kinesis KAG: independent report, Kinesis ledger. Chainlink KAG Reserves, unit troy ounces. Latest feed reading: ${esc(feedText(kag))}.</li>
<li>DGLD: independent report and issuer inventory. Gold Token SA publishes the Gold Mapper. ReserveWatch does not read a numeric reserve total from that page, so the live feed figure is Not measured.</li>
<li>PAXGy: Paxos Labs says PAXGy is backed by <a href="/token/ethereum-paxg">PAXG</a>. Transparency reading, unit fine troy ounces: ${esc(feedText(paxgy))}. ${esc(paxgy?.note ?? '')}</li>
</ul>`;
}

function kinesisTokenPage(id: 'kinesis-kau' | 'kinesis-kag'): string {
  const token = kinesisTokenById(id)!;
  const row = kinesisReadings.find(item => item.id === id);
  const view = presentAttestation(id);
  const feed = reserveFeeds.find(item => item.id === id);
  const unit = token.unit === 'gram' ? 'grams' : 'troy ounces';
  const title = `${token.displayCode} ${token.metal} commodity token on Kinesis · ReserveWatch`;
  const supply = row ? kinesisSupplyText(row) : 'Not measured';
  return page({
    title,
    description: `${token.displayCode} ${token.metal} commodity token on Kinesis: circulation from the endpoint Kinesis operates, beside the Bureau Veritas letter. Not a vault check.`,
    path: `/token/${id}`,
    jsonLd: [breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'Kinesis', path: '/ledger/kinesis' }, { name: token.name, path: `/token/${id}` }])],
    body: `<h1>${esc(token.name)}</h1>
<p class="cite-summary">Kinesis operates ${esc(token.endpoint)}. This page uses the circulation field. It does not use total_coins, and it does not add Ethereum ${esc(token.displayCode)}. The Bureau Veritas letter is the dated comparison. Kinesis supply is not added to any other ledger.</p>
<p>Live circulation: ${esc(supply)}. Unit: ${esc(unit)}.</p>
<p>Latest report reserve date ${esc(view.reserveDate ?? 'Not published')}. Issuer-stated circulation on that report: ${view.networkCounts?.[0] ? esc(String(view.networkCounts[0].tokens)) : 'Not measured'} ${esc(token.displayCode)}.</p>
<p>Live reserve feed beside the report: ${esc(feedText(feed))}. The feed unit is ${esc(unit)}.</p>
${attestationBlock(id)}
${dailyTrendSection(id, 'kinesis', 'en', DATA_DIR)}
<p>JSON: <a href="/api/tokens/${esc(id)}">/api/tokens/${esc(id)}</a> · <a href="/ledger/kinesis">Kinesis readings</a></p>`,
  });
}

function kinesisLedgerPage(): string {
  const rows = KINESIS_TOKENS.map(token => {
    const row = kinesisReadings.find(item => item.id === token.id);
    return `<li><a href="/token/${esc(token.id)}">${esc(token.name)}</a>: ${esc(row ? kinesisSupplyText(row) : 'Not measured')}</li>`;
  }).join('');
  return page({
    title: 'Kinesis commodity token readings · ReserveWatch',
    description: 'KAU and KAG circulation from the endpoints Kinesis operates. Figures stay on the Kinesis ledger and are not added to other ledgers.',
    path: '/ledger/kinesis',
    jsonLd: [breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'Kinesis', path: '/ledger/kinesis' }])],
    body: `<h1>Kinesis commodity tokens</h1>
<p>Kinesis operates the public circulation endpoints. ReserveWatch reads the circulation field. The Bureau Veritas letters stay the dated comparison. These figures are not added to XRPL, Solana, Stellar, or Ethereum.</p>
<ul>${rows}</ul>
<p>JSON: <a href="/api/tokens?ledger=kinesis">/api/tokens?ledger=kinesis</a></p>`,
  });
}

app.get('/token/:id', (q, r) => {
  const kinesis = kinesisTokenById(String(q.params.id));
  if (kinesis) return void r.send(kinesisTokenPage(kinesis.id));
  const eth = ethTokenById(String(q.params.id));
  if (eth) return void r.send(pageFrom(ethTokenPage(eth, ethReadings.find(row => row.id === eth.id), numbersDifferLive())));
  const chain = chainTokenById(String(q.params.id));
  if (chain) return void r.send(chainTokenPage(chain, chainReadings.find(row => row.id === chain.id)));
  const t = snap?.tokens.find(x => x.id === q.params.id);
  if (!t) {
    const def = TOKENS.find(x => x.id === q.params.id);
    if (def && !snap) return void r.status(503).set('Retry-After', '60').send(page({ title: tokenTitle(def), description: tokenDescription(def), path: `/token/${def.id}`, crumbs: tokenCrumbs('en', 'XRPL', '/', def.metal, def.name, `/token/${def.id}`), body: `<h1>${esc(def.name)}</h1>${asOfBlock(null, 'en')}${readingParagraph(def.id, { locale: 'en', name: def.name, code: def.displayCode, ledger: 'XRPL', metal: def.metal, supply: null, holders: null, asOf: null, volume: 'not-measured' })}${dailyTrendSection(def.id, 'xrpl', 'en', DATA_DIR)}` }));
    return void r.status(snap ? 404 : 503).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: `<h1>Not found</h1>${snap ? '<p>Unknown token. <a href="/">See all monitored XRPL commodity tokens</a> or <a href="/commodities">browse by commodity</a>.</p>' : header()}` }));
  }
  r.send(tokenPage(t));
});
// ---------- Vault reserves routes ----------
/** Additive sitemap entries, mainnet only. Detail pages are listed only for vaults and brokers that exist now. */
function vaultsSitemapUrls(): { path: string; lastmod: string; changefreq: string; priority: string }[] {
  const day = (vaultsSnap?.updatedAt ?? new Date().toISOString()).slice(0, 10);
  return [
    { path: VAULTS_PATH, lastmod: day, changefreq: 'hourly', priority: '0.7' },
    { path: VAULTS_METHOD_PATH, lastmod: '2026-11-30', changefreq: 'monthly', priority: '0.4' },
    { path: `${VAULTS_PATH}/snapshots`, lastmod: day, changefreq: 'daily', priority: '0.4' },
    ...(vaultsSnap?.vaults ?? []).slice(0, 500).map(v => ({ path: vaultPath(v.id), lastmod: day, changefreq: 'daily', priority: '0.5' })),
    ...(vaultsSnap?.brokers ?? []).slice(0, 500).map(b => ({ path: brokerPath(b.id), lastmod: day, changefreq: 'daily', priority: '0.5' })),
  ];
}
const RLUSD_HEX = '524C555344000000000000000000000000000000';
function vaultsCtx(): VaultsCtx {
  const net = VAULTS.network!;
  return {
    network: net,
    snap: vaultsSnap,
    lastError: vaultsError,
    tabs: vaultsTabs('xrpl'),
    nowIso: new Date().toISOString(),
    readingSha: vaultsSha,
    daily: listDaily(DATA_DIR, net),
    // Test-network assets have no market value: never priced, never linked to mainnet token pages.
    priceUsd: (a: AssetRef) => {
      if (net !== 'mainnet') return null;
      if (a.kind === 'xrp' && snap?.xrpUsd != null) return { usd: snap.xrpUsd, source: `XRP/USD ${snap.xrpUsdSource}` };
      if (a.kind === 'iou' && a.issuer === RLUSD_ISSUER && (a.currency === RLUSD_HEX || a.currency === 'RLUSD')) return { usd: 1, source: 'RLUSD at a nominal $1' };
      return null;
    },
    tokenLink: (a: AssetRef) => {
      if (net !== 'mainnet' || a.kind !== 'iou') return null;
      const t = TOKENS.find(x => x.issuer === a.issuer && x.currency === a.currency);
      return t ? { href: `/token/${t.id}`, name: t.name } : null;
    },
  };
}
function vaultsTabs(active: string): string {
  return chainTabs(active, [{ chain: 'xrpl', label: 'XRPL' }, ...(VAULTS_SHOW_PLANNED ? PLANNED_CHAINS : [])]);
}
const HEX64 = /^[0-9A-Fa-f]{64}$/;
const vaultsCrumbs = (extra: { name: string; path: string }[] = []) => breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Vault reserves', path: VAULTS_PATH }, ...extra]);
function vaultsDatasetLd() {
  return {
    '@context': 'https://schema.org', '@type': 'Dataset', '@id': SITE_URL + VAULTS_PATH + '#dataset',
    name: 'XRPL lending vault reserve readings',
    description: 'Automated readings of XRP Ledger Single Asset Vault (XLS-65) and Lending Protocol (XLS-66) ledger entries: assets in vault and lent out per asset, first-loss cover versus the on-ledger minimum, debt limits, vault phases, and impaired or defaulted loan events. Readings of public XRPL data with derived fields, licensed CC BY 4.0; not ratings, not audits, not investment advice. Notice: https://thereservewatch.com/license#vaults-notice',
    url: SITE_URL + VAULTS_PATH, isAccessibleForFree: true, inLanguage: 'en', license: CC_BY_URL,
    keywords: ['XRPL lending vault', 'XRPL lending protocol', 'XLS-66', 'single asset vault', 'XLS-65', 'RLUSD lending vault', 'first-loss capital', 'loan broker', 'impaired loans', 'defaulted loans', 'vault utilization'],
    creator: orgRef(), publisher: orgRef(),
    ...(vaultsSnap ? { dateModified: vaultsSnap.updatedAt } : {}),
    measurementTechnique: 'Public XRPL JSON-RPC: ledger_data, ledger_entry, account_tx, feature',
    version: VAULTS_METHOD_VERSION,
    usageInfo: SITE_URL + '/developers#cite-vaults',
    creditText: 'ReserveWatch (thereservewatch.com)',
    distribution: [
      { '@type': 'DataDownload', name: 'All readings', encodingFormat: 'application/json', contentUrl: SITE_URL + '/api/vaults' },
      { '@type': 'DataDownload', name: 'Loans (rwa.xyz-aligned fields)', encodingFormat: 'application/json', contentUrl: SITE_URL + '/api/vaults/v1/loans' },
      { '@type': 'DataDownload', name: 'Payment calendar', encodingFormat: 'application/json', contentUrl: SITE_URL + '/api/vaults/v1/calendar' },
      { '@type': 'DataDownload', name: 'Daily snapshot index with SHA-256', encodingFormat: 'application/json', contentUrl: SITE_URL + '/api/vaults/v1/snapshots' },
    ],
  };
}
function sendVaults(r: express.Response, out: Rendered) {
  if (out.noindex) r.set('X-Robots-Tag', 'noindex');
  r.send(page({ title: out.title, description: out.description, path: out.path, noindex: out.noindex, jsonLd: out.jsonLd, body: out.body }));
}
const detailLd = (crumb: { name: string; path: string }[]) => (title: string, description: string, p: string) => [
  vaultsCrumbs(crumb),
  { '@context': 'https://schema.org', '@type': 'Thing', '@id': SITE_URL + p + '#thing', name: title.replace(/ · ReserveWatch$/, ''), url: SITE_URL + p, description },
];
function vaultsNotFound(q: express.Request, r: express.Response, what: string) {
  r.status(vaultsSnap ? 404 : 503).set('X-Robots-Tag', 'noindex').send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: `<h1>Not found</h1><p>${vaultsSnap ? `Unknown ${esc(what)}.` : 'Vault readings are loading.'} <a href="${VAULTS_PATH}">All vault reserves</a>.</p>` }));
}
app.get(VAULTS_PATH, (q, r, next) => {
  if (!VAULTS.network) {
    const out = vaultsStatusPage(amendmentsForPage(DATA_DIR), undefined, cachedVotes(DATA_DIR), vaultsStatusExtras());
    const pageName = out.title.endsWith(' · ReserveWatch') ? out.title.slice(0, -' · ReserveWatch'.length) : out.title;
    sendVaults(r, {
      ...out,
      jsonLd: [
        breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Vault reserves', path: VAULTS_PATH }]),
        { '@context': 'https://schema.org', '@type': 'WebPage', name: pageName, description: out.description, url: SITE_URL + VAULTS_PATH, dateModified: new Date().toISOString().slice(0, 10) },
        faqPageLd(STATUS_FAQ),
      ],
    });
    return;
  }
  sendVaults(r, overviewPage(vaultsCtx(), { crumbs: vaultsCrumbs(), dataset: vaultsDatasetLd(), faq: faqPageLd(VAULT_FAQ.map(f => ({ q: f.q, a: f.a }))) }, parseOverviewQuery(q.query as Record<string, unknown>)));
});
app.get(VAULTS_METHOD_PATH, (_q, r, next) => {
  if (!VAULTS.network) return next();
  sendVaults(r, { ...vaultsMethodPage(VAULTS.network, listDaily(DATA_DIR, VAULTS.network), SITE_URL), jsonLd: [vaultsCrumbs([{ name: 'Methodology', path: VAULTS_METHOD_PATH }])] });
});
app.get(`${VAULTS_PATH}/snapshots`, (_q, r, next) => {
  if (!VAULTS.network) return next();
  sendVaults(r, { ...snapshotsIndexPage(VAULTS.network, listDaily(DATA_DIR, VAULTS.network), SITE_URL), jsonLd: [vaultsCrumbs([{ name: 'Daily snapshots', path: `${VAULTS_PATH}/snapshots` }])] });
});
app.get(`${VAULTS_PATH}/snapshots/:file`, (q, r, next) => {
  if (!VAULTS.network) return next();
  const name = String(q.params.file);
  const sig = /^(\d{4}-\d{2}-\d{2})\.json\.sig$/.exec(name);
  if (sig && DATE_RE.test(sig[1])) {
    const body = readDailySig(DATA_DIR, VAULTS.network, sig[1]);
    if (body == null) return void r.status(404).set('X-Robots-Tag', 'noindex').type('text/plain').send('no signature for that date');
    r.set('X-Robots-Tag', 'noindex').type('text/plain; charset=utf-8').set('Cache-Control', 'public, max-age=86400, immutable').send(body);
    return;
  }
  const m = /^(\d{4}-\d{2}-\d{2})\.json$/.exec(name);
  const text = m && DATE_RE.test(m[1]) ? readDaily(DATA_DIR, VAULTS.network, m[1]) : null;
  if (text == null) return void r.status(404).set('X-Robots-Tag', 'noindex').json({ error: 'no snapshot for that date' });
  const entry = listDaily(DATA_DIR, VAULTS.network).find(e => e.date === m![1]);
  r.set('X-Robots-Tag', 'noindex').set('Content-Type', 'application/json; charset=utf-8').set('Cache-Control', 'public, max-age=86400, immutable');
  if (entry) r.set('X-Content-SHA256', entry.sha256);
  r.send(text);
});
app.get('/vaults/:chain', (q, r, next) => {
  if (!VAULTS.network) return next();
  const chain = String(q.params.chain);
  if (chain === 'xrpl') return void r.redirect(301, VAULTS_PATH);
  // An id without a chain is an XRPL id.
  if (HEX64.test(chain)) return void r.redirect(301, vaultPath(chain.toUpperCase()));
  const planned = PLANNED_CHAINS.find(c => c.chain === chain);
  if (!planned) return next();
  sendVaults(r, plannedChainPage(planned, vaultsTabs(chain)));
});
app.get('/vaults/xrpl/broker/:id', async (q, r, next) => {
  if (!VAULTS.network) return next();
  const b = vaultsSnap?.brokers.find(x => x.id === String(q.params.id).toUpperCase());
  if (!b) return vaultsNotFound(q, r, 'loan broker');
  const hist = await XRPL_VAULTS!.history('LoanBroker', b.id, b.account, b.asset);
  sendVaults(r, brokerDetailPage(vaultsCtx(), b, hist, detailLd([{ name: `Vault ${b.vaultId.slice(0, 8)}`, path: vaultPath(b.vaultId) }, { name: `Broker ${b.id.slice(0, 8)}`, path: brokerPath(b.id) }])));
});
app.get('/vaults/xrpl/:id', async (q, r, next) => {
  if (!VAULTS.network) return next();
  const v = vaultsSnap?.vaults.find(x => x.id === String(q.params.id).toUpperCase());
  if (!v) return vaultsNotFound(q, r, 'vault');
  const hist = await XRPL_VAULTS!.history('Vault', v.id, v.account, v.asset);
  sendVaults(r, vaultDetailPage(vaultsCtx(), v, hist, detailLd([{ name: `Vault ${v.id.slice(0, 8)}`, path: vaultPath(v.id) }])));
});
app.get('/vaults/broker/:id', (q, r, next) => {
  if (!VAULTS.network || !HEX64.test(String(q.params.id))) return next();
  r.redirect(301, brokerPath(String(q.params.id).toUpperCase()));
});
function vaultsData(): VaultsDataCtx {
  const net = VAULTS.network;
  return { network: net, snap: vaultsSnap, readingSha: vaultsSha, daily: net ? listDaily(DATA_DIR, net) : [], readDaily: d => (net ? readDaily(DATA_DIR, net, d) : null), readDailySig: d => (net ? readDailySig(DATA_DIR, net, d) : null), nowIso: new Date().toISOString() };
}
app.get('/api/vaults/v1/loans', (q, r, next) => {
  if (!VAULTS.network) return next();
  r.set('X-Robots-Tag', 'noindex').json(loansPayload(vaultsData(), typeof q.query.broker === 'string' ? q.query.broker : null, typeof q.query.status === 'string' ? q.query.status : null));
});
app.get('/api/vaults/v1/calendar', (_q, r, next) => {
  if (!VAULTS.network) return next();
  r.set('X-Robots-Tag', 'noindex').json(calendarPayload(vaultsData()));
});
app.get('/api/vaults/v1/snapshots', (_q, r, next) => {
  if (!VAULTS.network) return next();
  r.set('X-Robots-Tag', 'noindex').json(snapshotsListPayload(vaultsData(), SITE_URL));
});
app.get('/api/vaults', (_q, r, next) => {
  if (!VAULTS.network) return next();
  r.set('X-Robots-Tag', 'noindex').json(overviewPayload(vaultsData()));
});
app.get('/api/vaults/xrpl/broker/:id', (q, r, next) => {
  if (!VAULTS.network) return next();
  const out = brokerPayload(vaultsData(), String(q.params.id));
  out ? r.set('X-Robots-Tag', 'noindex').json(out) : r.status(404).set('X-Robots-Tag', 'noindex').json({ error: 'not found' });
});
app.get('/api/vaults/xrpl/:id', (q, r, next) => {
  if (!VAULTS.network) return next();
  const out = vaultPayload(vaultsData(), String(q.params.id));
  out ? r.set('X-Robots-Tag', 'noindex').json(out) : r.status(404).set('X-Robots-Tag', 'noindex').json({ error: 'not found' });
});
app.get('/alerts/feed.xml', (q, r) => {
  const ledger = typeof q.query.ledger === 'string' ? q.query.ledger : '';
  const known = ledger === '' || ledger === 'xrpl' || ledger === 'solana' || ledger === 'stellar';
  const events = known ? readEvents(DATA_DIR).filter(event => !ledger || event.ledger === ledger) : [];
  r.set('Content-Type', 'application/rss+xml; charset=utf-8');
  r.set('Cache-Control', 'public, max-age=300');
  r.send(eventsRss(events, SITE_URL, known && ledger ? ledger : undefined));
});
app.get('/alerts', (_q, r) => {
  const when = (at: string) => {
    const d = new Date(at);
    return Number.isNaN(d.getTime()) ? at : d.toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, ' UTC');
  };
  const tokenLink = (id: string) => `<a href="/token/${esc(id)}">${esc(id).replace(/-/g, '-<wbr>')}</a>`;
  const rows = readAlerts().map(a => `<tr><td class="muted">${esc(when(a.at))}</td><td>${tokenLink(a.tokenId)}</td><td>${a.from ? badge(a.from) : 'new'} → ${badge(a.to)}</td><td>${a.reasons.map(esc).join('<br>')}</td></tr>`).join('');
  const changes = readEvents(DATA_DIR).slice().reverse().map(event => `<tr><td class="muted">${esc(when(event.at))}</td><td>${tokenLink(event.tokenId)}</td><td>${esc(event.ledger)}</td><td>${esc(event.text)}</td></tr>`).join('');
  r.send(page({
    title: 'Token reading changes · ReserveWatch',
    description: 'Supply, issuer-control, and peg-grade changes, plus the legacy XRPL status log. Not advice.',
    path: '/alerts', refresh: true,
    body: `<h1>Reading changes</h1>
<p class="muted">A note is written when supply moves at least ${esc(String(supplyThreshold()))}% from the previous day, when an issuer control changes, when a graded peg moves from ok to warn or critical, or when a token is first seen or its supply is zero. Issuer controls are labeled as controls, not as events. This is not investment advice and not a vault check. Email is not sent.</p>
<p>RSS: <a href="/alerts/feed.xml">all ledgers</a> · <a href="/alerts/feed.xml?ledger=xrpl">XRPL</a> · <a href="/alerts/feed.xml?ledger=solana">Solana</a> · <a href="/alerts/feed.xml?ledger=stellar">Stellar</a></p>
<div class="table-wrap"><table><tr><th>At</th><th>Token</th><th>Ledger</th><th>Note</th></tr>${changes || '<tr><td colspan="4" class="muted">No reading changes recorded yet.</td></tr>'}</table></div>
<h2>Legacy XRPL status log</h2><p class="muted">These rows follow the <b>legacy overall</b> (the worst raw check: OK, WARN, CRITICAL). They do not fire because a comparison chip is a feature or a gap. A legacy move can be clawback, a missing pool, or an unconfirmed link — read the reasons. Labels are not reserves or solvency, and not buy or sell signals.</p><div class="table-wrap"><table><tr><th>At</th><th>Token</th><th>Legacy change</th><th>Reasons (raw checks)</th></tr>${rows || '<tr><td colspan="4" class="muted">No status changes recorded yet.</td></tr>'}</table></div>` }));
});
app.get('/methodology', (_q, r) => { r.send(infoPage('How readings are labeled · ReserveWatch', 'How readings are labeled', '/methodology', 'How measured facts, issuer controls, and missing data differ from active problems. Not a rating or proof of reserves.', `<p class="answer">ReserveWatch separates measured facts, issuer features, and missing data from active problems. The legacy OK, WARN, or CRITICAL overall is the worst raw check. It is not a buy or sell rating and not proof of reserves.</p>${METHODOLOGY()}${citeLine('/methodology', COMPARE_UPDATED_ISO)}`, COMPARE_UPDATED)); });
app.get('/faq', (_q, r) => { r.send(faqPage()); });
app.get('/about', (_q, r) => { r.send(infoPage('About ReserveWatch · ReserveWatch', 'About ReserveWatch', '/about', 'What ReserveWatch watches on XRPL, Solana, Stellar, and Ethereum. Supplies are listed per ledger and never added together.', ABOUT(), COMPARE_UPDATED)); });
app.get('/independent', (_q, r) => { r.send(page({
  title: 'Independence · ReserveWatch', description: INDEPENDENT_DESC, path: '/independent', ogType: 'article',
  jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Independence', path: '/independent' }]), {
    '@context': 'https://schema.org', '@type': 'AboutPage', '@id': SITE_URL + '/independent#page', url: SITE_URL + '/independent',
    name: 'ReserveWatch independence statement', description: INDEPENDENT_DESC, inLanguage: 'en', dateModified: LEGAL_UPDATED_ISO,
    about: { '@id': SITE_URL + '/#organization' }, isPartOf: { '@id': SITE_URL + '/#website' }, publisher: orgRef(),
    significantLink: [SITE_URL + '/methodology', SITE_URL + '/disclaimer', SITE_URL + '/about'],
  }],
  body: `<div class="legal"><h1>Independent by design</h1><p class="muted">Last updated ${COMPARE_UPDATED}</p>${INDEPENDENT()}</div>` })); });
app.get('/disclaimer', (_q, r) => { r.send(legalPage('Disclaimer', '/disclaimer', 'ReserveWatch publishes public ledger readings. Not investment advice, and not a vault or audit check.', DISCLAIMER, COMPARE_UPDATED)); });
app.get('/terms', (_q, r) => { r.send(legalPage('Terms of use', '/terms', 'Terms for the ReserveWatch site and JSON API. Informational service, no warranty, credit when you reuse a reading.', TERMS + (paidTierEnabled() ? paidTermsBlock() : ''))); });
mountPaidRoutes(app, { dataDir: DATA_DIR, siteUrl: SITE_URL, page: o => page({ title: o.title, description: o.description, path: o.path, body: o.body }) });
app.get('/contact', (_q, r) => { r.send(legalPage('Contact', '/contact', 'Contact ReserveWatch about a correction, a data question, or a press inquiry.', CONTACT)); });
app.get('/privacy', (_q, r) => { r.send(legalPage('Privacy', '/privacy', 'ReserveWatch counts page views, time on page, scroll depth, and clicks without cookies or personal data. No accounts or login cookies.', PRIVACY(), 'January 1, 2027')); });
app.get('/license', (_q, r) => { r.send(legalPage('Data license', '/license', 'Cite and reuse ReserveWatch readings with credit and a link back. No warranty. Not investment advice.', `${vaultsPublic() ? scopeLineHtml() : ''}
${vaultsPublic() ? '<h2 id="reuse-note">Other readings: ReserveWatch reuse note</h2>' : '<span id="reuse-note"></span>'}
<p>ReserveWatch's published on-ledger facts and weekly snapshots may be cited and reused if you give a visible credit and a link back to <a href="https://thereservewatch.com">https://thereservewatch.com</a>.</p>
<p>There is no warranty. The readings are not investment advice. They are not a claim that a physical vault or an audit was verified.</p>
<p>This is ReserveWatch's own reuse note.</p>${vaultsPublic() ? `
${licencePageVaultsHtml(new Date().getUTCFullYear())}` : ''}
<p>API and MCP docs, rate limits and citation examples: <a href="/developers">/developers</a>.</p>`)); });
app.get(SNAPSHOT_KEY_PATH, (_q, r) => {
  r.set('Content-Type', 'application/json; charset=utf-8').set('Cache-Control', 'public, max-age=86400').json(snapshotPublicKeyDocument(SITE_URL));
});
app.get('/snapshots/:week.json', (q, r) => {
  const s = weeklySnapshotOf(String(q.params.week));
  if (!s) return void r.status(404).set('X-Robots-Tag', 'noindex').json({ error: 'no weekly snapshot for that date' });
  const text = weeklySnapshotText(s);
  r.set('Content-Type', 'application/json; charset=utf-8').set('Cache-Control', 'public, max-age=86400, immutable').set('X-Content-SHA256', weeklySnapshotSha256(s)).send(text);
});
app.get('/snapshots/:week.json.sig', (q, r) => {
  const s = weeklySnapshotOf(String(q.params.week));
  const sig = s ? weeklySnapshotSig(s) : null;
  if (sig == null) return void r.status(404).set('X-Robots-Tag', 'noindex').type('text/plain').send('no signature for that week');
  r.type('text/plain; charset=utf-8').set('Cache-Control', 'public, max-age=86400, immutable').send(sig);
});
app.get('/snapshots', (_q, r) => { r.send(snapshotsIndex()); });
app.get('/snapshots/:week', (q, r) => {
  const weekParam = String(q.params.week);
  const asJson = /^(\d{4}-\d{2}-\d{2})\.json$/.exec(weekParam);
  const asSig = /^(\d{4}-\d{2}-\d{2})\.json\.sig$/.exec(weekParam);
  if (asJson || asSig) {
    const week = (asJson || asSig)![1];
    const snap = weeklySnapshotOf(week);
    if (!snap) return void r.status(404).set('X-Robots-Tag', 'noindex').type(asSig ? 'text/plain' : 'application/json').send(asSig ? 'no signature for that week' : JSON.stringify({ error: 'no weekly snapshot for that date' }));
    if (asSig) {
      const sig = weeklySnapshotSig(snap);
      if (sig == null) return void r.status(404).set('X-Robots-Tag', 'noindex').type('text/plain').send('no signature for that week');
      return void r.type('text/plain; charset=utf-8').set('Cache-Control', 'public, max-age=86400, immutable').send(sig);
    }
    const text = weeklySnapshotText(snap);
    return void r.set('Content-Type', 'application/json; charset=utf-8').set('Cache-Control', 'public, max-age=86400, immutable').set('X-Content-SHA256', weeklySnapshotSha256(snap)).send(text);
  }
  const s = SNAPSHOTS.find(x => x.week === weekParam);
  if (!s) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1><p>No snapshot for that week. <a href="/snapshots">See all weekly snapshots</a>.</p>' }));
  r.send(snapshotPage(s));
});
app.get('/briefs', (_q, r) => { r.send(briefsIndex()); });
app.get('/briefs/:slug', (q, r) => {
  const b = BRIEFS.find(x => x.slug === q.params.slug);
  if (!b) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1><p>No brief with that slug. <a href="/briefs">See all briefs</a>.</p>' }));
  r.send(briefPage(b));
});
app.get('/news', (_q, r) => { r.send(newsIndexPage()); });
app.get('/news/feed.xml', (q, r) => {
  const ledger = typeof q.query.ledger === 'string' ? q.query.ledger : '';
  const known = ledger === '' || (NEWS_LEDGERS as readonly string[]).includes(ledger);
  const doc = loadNews();
  const filtered = !ledger
    ? doc
    : { ...doc, items: known ? doc.items.filter(item => item.ledgers.includes(ledger as NewsLedger)) : [] };
  r.set('Content-Type', 'application/rss+xml; charset=utf-8');
  r.set('Cache-Control', 'public, max-age=3600');
  r.send(newsRss(filtered, SITE_URL, known && ledger ? ledger : undefined));
});
app.get('/news/archive', (_q, r) => { r.send(newsArchivePage(loadNews())); });
app.get('/news/week/:week', (q, r) => {
  const html = newsWeekPage(loadNews(), String(q.params.week));
  if (!html) return void r.status(404).send(newsMissing(q.path, 'No roundup for that week.'));
  r.send(html);
});
app.get('/news/ledger/:ledger', (q, r) => {
  const raw = Array.isArray(q.query.page) ? q.query.page[0] : q.query.page;
  const pageNo = raw == null || raw === '' ? 1 : Number(raw);
  const html = newsLedgerPage(String(q.params.ledger) as NewsLedger, pageNo);
  if (!html) return void r.status(404).send(newsMissing(q.path, 'No news for that ledger.'));
  r.send(html);
});
app.get('/news/tag/:tag', (q, r) => {
  const raw = Array.isArray(q.query.page) ? q.query.page[0] : q.query.page;
  const pageNo = raw == null || raw === '' ? 1 : Number(raw);
  const html = newsTagPage(loadNews(), String(q.params.tag), pageNo);
  if (!html) return void r.status(404).send(newsMissing(q.path, 'No news for that tag.'));
  r.send(html);
});
app.get('/news/:date', (q, r, next) => {
  const date = String(q.params.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return next();
  const doc = loadNews();
  if (!newsDays(doc).some(day => day.date === date)) return void r.status(404).send(newsMissing(q.path, 'No news for that day.'));
  r.send(newsDayPage(doc, date));
});
app.get('/api/news', (_q, r) => { r.json(loadNews()); });
app.get('/commodities', (_q, r) => { r.send(commoditiesIndex()); });
function statePage() {
  const summary = summarizeState(stateRows(), snap?.updatedAt ?? new Date().toISOString(), snap?.marketActivity);
  const faqs = [
    { q: 'What does this page measure?', a: 'It counts issuers, tokens, AMM pool depth, 7-day on-ledger volume, and the legacy worst-check totals from the current ReserveWatch reading. It is not a credit rating.' },
    { q: 'Does AMM depth prove reserves?', a: 'No. Depth is the value sitting in the tracked AMM pools. It does not show that a commodity is in a vault, and it is not an audit.' },
  ];
  const table = stateRows().map(row => `<tr><td><a href="/token/${esc(row.id)}">${esc(row.name)}</a></td><td>${esc(row.status.toUpperCase())}</td><td>${row.depthUsd == null ? 'not measured' : usd(row.depthUsd, 0)}</td><td>${row.volumeMeasured ? usd(row.volumeUsd, (row.volumeUsd ?? 0) >= 100 ? 0 : 2) : 'not measured'}</td></tr>`).join('');
  return page({
    title: 'State of XRPL tokens · ReserveWatch',
    description: 'Current XRPL commodity-token count, issuers, AMM depth, and 7-day volume. Not a rating or proof of reserves.',
    path: '/state', refresh: true,
    jsonLd: [
      breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'State', path: '/state' }]),
      faqPageLd(faqs),
      datasetLd(snap?.updatedAt),
    ],
    body: `<div class="legal legal-wide"><h1>State of XRPL commodity tokens</h1>
<p class="answer">${esc(stateAnswer(summary))}</p>
${header()}
<p class="muted">${summary.volumeGaps ? `${summary.volumeGaps} token${summary.volumeGaps === 1 ? '' : 's'} left out of the volume total. ` : ''}${summary.depthGaps ? `${summary.depthGaps} without a depth reading. ` : ''}A missing figure is not measured, not zero.</p>
<table><tr><th>Token</th><th>Legacy check</th><th>AMM depth</th><th>7-day volume</th></tr>${table || '<tr><td colspan="4">No reading yet.</td></tr>'}</table>
<h2>Short answers</h2>${faqs.map(f => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}
<p class="muted">Frozen weeks: <a href="/snapshots">weekly snapshots</a> · <a href="/methodology">Methodology</a> · <a href="/api/tokens">JSON</a></p>
${citeLine('/state', summary.asOf)}</div>`,
  });
}
app.get('/state', (_q, r) => { r.send(statePage()); });
/** One tracked token on any ledger, with its newest saved reading. Never sums across ledgers. */
interface TrackedFacts extends DayTokenInfo { supply: number | null; readAt: string | null; gramsPerToken: number }
function trackedFacts(id: string): TrackedFacts | null {
  const def = TOKENS.find(x => x.id === id);
  if (def) {
    const t = snap?.tokens.find(x => x.id === id);
    return { id, name: def.name, displayCode: def.displayCode, ledger: 'xrpl', supply: t?.supply.circulating ?? null, readAt: t?.updatedAt ?? null, gramsPerToken: def.gramsPerToken };
  }
  const chain = chainTokenById(id);
  if (chain) {
    const live = chainReadings.find(row => row.id === chain.id);
    return { id, name: chain.name, displayCode: chain.displayCode, ledger: chain.ledger, supply: live?.supply ?? null, readAt: live?.updatedAt ?? null, gramsPerToken: chain.gramsPerToken };
  }
  const eth = ethTokenById(id);
  if (eth) {
    const live = ethReadings.find(row => row.id === eth.id);
    return { id, name: eth.name, displayCode: eth.displayCode, ledger: 'ethereum', supply: live?.supply ?? null, readAt: live?.updatedAt ?? null, gramsPerToken: 0 };
  }
  return null;
}
/** Issuer's own latest report date on file (reserve date), or null. */
function issuerReportDate(id: string): string | null {
  try { const a = attestationFor(id); return a.reserveDate ?? a.reportDate ?? null; } catch { return null; }
}
function badgeRows(): BadgeListRow[] {
  const ids = [...TOKENS.map(x => x.id), ...CHAIN_TOKENS.map(x => x.id), ...ETH_TOKENS.map(x => x.id)];
  return ids.map(id => trackedFacts(id)).filter((x): x is TrackedFacts => !!x).map(x => ({ id: x.id, name: x.name, code: x.displayCode, ledger: LEDGER_NAME[x.ledger] }));
}
app.get(BADGE_PAGE_PATH, (_q, r) => {
  r.set('Cache-Control', 'public, max-age=600');
  r.send(page({ title: BADGE_PAGE_TITLE, description: BADGE_PAGE_DESCRIPTION, path: BADGE_PAGE_PATH, jsonLd: [breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'Token facts badge', path: BADGE_PAGE_PATH }])], body: badgePageBody(badgeRows(), SITE_URL) }));
});
app.get('/badge/:file', (q, r) => {
  const id = String(q.params.file).replace(/\.svg$/i, '');
  const f = trackedFacts(id);
  r.set('Content-Type', 'image/svg+xml; charset=utf-8');
  r.set('X-Content-Type-Options', 'nosniff');
  r.set('X-Robots-Tag', 'noindex');
  // The image follows the ledger poll. Five minutes in browsers and shared caches, then a stale copy may be served while it refreshes.
  if (!f) {
    r.status(404).set('Cache-Control', 'public, max-age=60');
    return void r.send(factBadgeSvg({ name: 'Unknown token', code: '—', ledger: 'Not tracked', supply: null, issuerReportDate: null, readAt: null }));
  }
  r.set('Cache-Control', 'public, max-age=300, s-maxage=300, stale-while-revalidate=3600');
  r.send(factBadgeSvg({ name: f.name, code: f.displayCode, ledger: LEDGER_NAME[f.ledger], supply: f.supply, issuerReportDate: issuerReportDate(id), readAt: f.readAt }));
});

// ---------- Cite this day: /token/{id}/on/{YYYY-MM-DD}, plus .json and .json.sig ----------
/** Noindex on purpose, so ~90 days of pages per token do not become thin indexed pages. They stay out of the sitemap. */
function dayNotFound(urlPath: string, message: string) {
  return page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: urlPath, noindex: true, body: `<h1>Not found</h1><p>${esc(message)} <a href="/commodities">Browse tracked tokens</a>.</p>` });
}
app.get('/token/:id/on/:file', (q, r) => {
  const id = String(q.params.id);
  const file = String(q.params.file);
  const m = /^(\d{4}-\d{2}-\d{2})(\.json|\.json\.sig)?$/.exec(file);
  const noindex = () => r.set('X-Robots-Tag', 'noindex');
  const f = trackedFacts(id);
  if (!m || !validDay(m[1]) || !f) {
    noindex();
    if (m && m[2]) return void r.status(404).type('text/plain').send('no reading for that token and day');
    return void r.status(404).send(dayNotFound(q.path, !f ? 'Unknown token.' : 'Use a date written YYYY-MM-DD.'));
  }
  const historyDays = tokenHistory(id, DATA_DIR).days;
  const daily = dailyHistory(id, f.ledger, DATA_DIR);
  const dailyPoints = (daily?.days ?? []).map(pointFromDailyReading);
  const fromHistory = pointForDay(historyDays, m[1]);
  const fromDaily = pointForDay(dailyPoints, m[1]);
  const point = fromHistory ?? fromDaily;
  const dailyHistoryPage = !fromHistory && !!fromDaily;
  const days = historyDays.length ? historyDays : dailyPoints;
  if (!point) {
    noindex();
    if (m[2]) return void r.status(404).type('text/plain').send('no reading for that token and day');
    return void r.status(404).send(dayNotFound(q.path, `No saved reading for ${f.displayCode} on ${m[1]}. Days are kept for a limited time.`));
  }
  const record = tokenDayRecord(f, point, SITE_URL);
  const text = tokenDayText(record);
  const open = m[1] >= new Date().toISOString().slice(0, 10);
  const cache = open ? 'public, max-age=300' : 'public, max-age=86400';
  noindex();
  if (m[2] === '.json.sig') {
    const sig = tokenDaySig(text);
    if (sig == null) return void r.status(404).type('text/plain').send('no signature on this host right now');
    return void r.type('text/plain; charset=utf-8').set('Cache-Control', cache).send(sig);
  }
  if (m[2] === '.json') {
    return void r.set('Content-Type', 'application/json; charset=utf-8').set('Cache-Control', cache).set('X-Content-SHA256', tokenDaySha256(text)).send(text);
  }
  const sig = tokenDaySig(text);
  const near = neighbourDays(days.length ? days : dailyPoints, m[1]);
  r.set('Cache-Control', cache);
  r.send(page({
    title: dayTitle(f.displayCode, f.ledger, m[1]), description: dayDescription(record), path: dayPath(id, m[1]), noindex: true, canonical: true,
    jsonLd: [breadcrumbLd([{ name: 'Home', path: '/' }, { name: f.name, path: `/token/${id}` }, { name: m[1], path: dayPath(id, m[1]) }])],
    body: dayBodyHtml({ record, sha256: tokenDaySha256(text), signature: sig ? sig.trim() : null, siteUrl: SITE_URL, openDay: open, prev: near.prev, next: near.next, dailyHistory: dailyHistoryPage }),
  }));
});

function embedCatalog(): { id: string; name: string; ledger: string }[] {
  return [
    ...TOKENS.map(t => ({ id: t.id, name: t.name, ledger: 'XRPL' })),
    ...CHAIN_TOKENS.map(t => ({ id: t.id, name: t.name, ledger: t.ledger === 'solana' ? 'Solana' : 'Stellar' })),
    ...ETH_TOKENS.map(t => ({ id: t.id, name: t.name, ledger: 'Ethereum' })),
  ];
}

function embedReading(id: string): EmbedReading | null {
  const xrpl = TOKENS.find(t => t.id === id);
  if (xrpl) {
    const live = snap?.tokens.find(t => t.id === id);
    const supply = live?.supply.circulating;
    return { id, name: xrpl.name, code: xrpl.displayCode, ledger: 'XRPL', supply: supply == null ? null : supply, supplyKind: 'circulating', asOf: snap?.updatedAt ?? '' };
  }
  const chain = chainTokenById(id);
  if (chain) {
    const live = chainReadings.find(row => row.id === id);
    return { id, name: chain.name, code: chain.displayCode, ledger: chain.ledger === 'solana' ? 'Solana' : 'Stellar', supply: live?.supply ?? null, supplyKind: 'on-chain', asOf: live?.updatedAt ?? '' };
  }
  const eth = ethTokenById(id);
  if (eth) {
    const live = ethReadings.find(row => row.id === id);
    return { id, name: eth.name, code: eth.displayCode, ledger: 'Ethereum', supply: live?.supply ?? null, supplyKind: 'on-chain', asOf: live?.updatedAt ?? '' };
  }
  return null;
}

app.get(EMBED_PATH, (_q, r) => {
  r.send(page({
    title: EMBED_HOWTO_TITLE,
    description: EMBED_HOWTO_DESCRIPTION,
    path: EMBED_PATH,
    jsonLd: [
      breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Embed a reading', path: EMBED_PATH }]),
      embedHowToJsonLd(),
    ],
    body: `<div class="legal doc"><h1>Embed a data card</h1><p class="muted">Last updated December 4, 2026</p>${embedHowToBody(embedCatalog())}</div>`,
  }));
});
app.get('/embed/:id', (q, r) => {
  const reading = embedReading(String(q.params.id));
  if (!reading) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1>' }));
  if (embedTitle(reading.ledger, reading.code).length > 60) return void r.status(500).type('text/plain').send('title too long');
  r.set('Cache-Control', 'public, max-age=300');
  r.type('html').send(embedDocument(reading));
});

for (const slug of ['gold', 'silver', 'platinum', 'energy', 'diamonds']) {
  app.get('/' + slug, (_q, r) => {
    const c = CLASS_PAGES.find(x => x.slug === slug);
    if (!c || !classTokens(c).length) return void r.redirect(302, '/commodities');
    r.send(commodityPage(c));
  });
}
app.get('/commodities/:slug', (q, r) => {
  const c = CLASS_PAGES.find(x => x.slug === q.params.slug);
  if (!c) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1><p>Unknown commodity. <a href="/commodities">See all commodity classes</a>.</p>' }));
  const dest = classHref(c.slug);
  if (dest !== `/commodities/${c.slug}`) return void r.redirect(301, dest);
  r.send(commodityPage(c));
});
app.get('/api/commodities', (_q, r) => { r.json({ updatedAt: snap?.updatedAt ?? null, classes: CLASS_PAGES.map(commodityJson) }); });
app.get('/api/commodities/:slug', (q, r) => { const c = CLASS_PAGES.find(x => x.slug === q.params.slug); c ? r.json(commodityJson(c)) : r.status(404).json({ error: 'not found' }); });
app.get('/learn', (_q, r) => { r.send(learnIndex()); });
app.get('/learn/clawback-freeze-trust-lines', (_q, r) => { r.send(clawbackPillar()); });
for (const g of LEARN_GUIDES) {
  if (g.slug === LEARN_ATTESTATION_SLUG) {
    app.get(`/learn/${g.slug}`, (_q, r) => { r.send(learnAttestationPage('en', todayUtc())); });
    continue;
  }
  app.get(`/learn/${g.slug}`, (_q, r) => { r.send(learnGuidePage(g)); });
}

function todayUtc(): string { return new Date().toISOString().slice(0, 10); }

function numbersDifferLive(): NumbersDifferLive {
  const supplyOf = (id: string): number | null => {
    const eth = ethReadings.find(row => row.id === id);
    if (eth) return eth.supply;
    const chain = chainReadings.find(row => row.id === id);
    if (chain) return chain.supply;
    const xrpl = snap?.tokens.find(row => row.id === id);
    return xrpl?.supply.circulating ?? null;
  };
  const stamps = [
    ...ethReadings.map(row => row.updatedAt),
    ...chainReadings.map(row => row.updatedAt),
    snap?.updatedAt ?? '',
  ].filter(Boolean).sort();
  return {
    asOf: (stamps.at(-1) || new Date().toISOString()).slice(0, 10),
    ethereumPaxg: supplyOf('ethereum-paxg'),
    solanaPaxg: supplyOf('solana-paxg'),
    ethereumXaut: supplyOf('ethereum-xaut'),
    solanaXaut0: supplyOf('solana-xaut0'),
  };
}

function attestationsPage(locale: Locale, asOf: string): string {
  const views = presentAttestations(asOf);
  const faqs = attestationsFaqs(asOf);
  const copy = msg(locale);
  const path = locale === 'en' ? '/attestations' : localizedPath(locale, '/attestations');
  const table = attestationsOverviewHtml(views, locale);
  const latest = correctionsNewestFirst().slice(0, 3);
  const intro = locale === 'en'
    ? `<p class="cite-summary">For each tracked commodity token, ReserveWatch lists the issuer's latest published report: the reserve date, the date the firm signed, the engagement type in the report's own words, the firm, and the source PDF with its SHA-256. ${esc(ATTESTATION_DISCLAIMER)}</p>
<p class="muted">Registry checked ${esc(ATTESTATION_CHECKED)}. Dates below are computed on ${esc(asOf)}. A missing date stays "Not published / none found". Each network is a separate row and is never added to another. Each tracked token name opens that token's page.</p>`
    : attestationsLocaleIntro(locale, asOf, ATTESTATION_CHECKED);
  const links = locale === 'en'
    ? `<p>See also: <a href="${CALENDAR_PATH}">Report calendar: next expected dates</a> · <a href="/compare/paxg-vs-xaut">PAXG vs XAUT attestation facts</a> · <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">Attestation vs audit vs proof of reserves</a> · <a href="/reports">Monthly reports</a>.</p>`
    : localeSectionNav(locale);
  const method = `<h2 id="method">How these dates are computed</h2>
<ul>
<li><b>Reserve date (as of)</b> is the date the report measures. <b>Report signed</b> is the date the firm signed or issued it. They are separate fields.</li>
<li><b>Engagement</b> is copied from the report: for example an examination under AICPA attestation standards, an ISAE 3000 reasonable assurance engagement, agreed-upon procedures, or a physical inspection. ReserveWatch does not rank them.</li>
<li><b>Next report expected by.</b> ${esc(NEXT_REPORT_RULE)} The grace is ${REPORT_GRACE_DAYS} days.</li>
<li><b>Report covers today's supply.</b> ${esc(COVERAGE_RULE)}</li>
<li><b>SHA-256</b> is of the PDF bytes as downloaded on the registry-checked date, so anyone can confirm they are reading the same file.</li>
<li>A daily check re-reads the issuer report pages and flags a newer report. A change is published only after a person reads the new PDF.</li>
</ul>
<h2 id="corrections">Corrections</h2>
<ul>${latest.map(c => `<li><b>${esc(c.date)}</b> · ${esc(c.field)}: was ${esc(c.was)} Now ${esc(c.now)} <a href="${esc(c.sourceUrl)}" target="_blank" rel="noopener">Source</a></li>`).join('')}</ul>
<p><a href="${CORRECTIONS_PATH}">Full corrections log</a> · JSON: <a href="/api/attestations">/api/attestations</a> · <a href="/api/corrections">/api/corrections</a></p>`;
  return page({
    title: copy.titleAttestations,
    description: copy.descriptionAttestations,
    path, locale, alternates: alternatePaths('/attestations'),
    jsonLd: [
      breadcrumbLd([{ name: 'ReserveWatch', path: locale === 'en' ? '/' : localizedPath(locale, '/') }, { name: copy.h1Attestations, path }]),
      faqPageLd(faqs),
    ],
    body: `<div class="legal legal-wide"><h1>${esc(copy.h1Attestations)}</h1>
${intro}
${table}
${dgldCustodianNoteHtml(locale)}
${locale === 'en' ? registryOnlyTableHtml(asOf) : ''}
${locale === 'en' ? reportArchiveLinksHtml() : ''}
${locale === 'en' ? evidenceNotesHtml() : ''}
${locale === 'en' ? method : `<p>${esc(ui(locale).datesComputed)}</p><p><a href="${CORRECTIONS_PATH}">${esc(ui(locale).correctionsLog)}</a></p>`}
${links}
${locale === 'en' ? faqBlockHtml(faqs, copy.shortAnswers) : ''}
${locale === 'en' ? `<p class="meter-cap">${esc(PUBLIC_RECORD_DISCLAIMER)}</p>` : disclaimersHtml(locale)}
${citeLine('/attestations', asOf)}</div>`,
  });
}

function comparePage(locale: Locale, asOf: string): string {
  const copy = msg(locale);
  const path = locale === 'en' ? COMPARE_PATH : localizedPath(locale, COMPARE_PATH);
  const model = comparePageModel(asOf);
  const checkedDate = ATTESTATION_CHECKED;
  const compareLabels = locale === 'en' ? undefined : (() => { const u = ui(locale); return { field: u.thField, issuer: u.thIssuer, cadence: u.thCadence, reserve: u.thReserveDate, report: u.thReportDate, firm: u.thFirm, engagement: u.thEngagement, freshness: u.thFreshness, por: u.thLivePor, bars: u.thBars, chains: u.thChains, coverage: u.thCoverage, next: u.thNextReport, sha: u.thSha, lookup: u.lookup, reportLink: u.reportPage }; })();
  const intro = locale === 'en' ? compareArticleHtml(asOf).replace(faqBlockHtml(compareFaqs(asOf)), '') : compareLocaleIntro(locale, asOf, checkedDate) + compareTableHtml(asOf, compareLabels) + localeSectionNav(locale) + disclaimersHtml(locale);
  if (locale === 'en') {
    return page({
      title: model.title, description: model.description, path, ogType: 'article', locale: 'en',
      alternates: alternatePaths(COMPARE_PATH),
      jsonLd: model.jsonLd,
      body: `<div class="legal legal-wide"><h1>${esc(COMPARE_H1)}</h1>${model.bodyInner}${citeLine(COMPARE_PATH, asOf)}</div>`,
    });
  }
  return page({
    title: copy.titleCompare, description: copy.descriptionCompare, path, ogType: 'article', locale,
    alternates: alternatePaths(COMPARE_PATH),
    jsonLd: [
      breadcrumbLd([{ name: 'ReserveWatch', path: localizedPath(locale, '/') }, { name: copy.h1Compare, path }]),
      faqPageLd(compareFaqs(asOf)),
    ],
    body: `<div class="legal legal-wide"><h1>${esc(copy.h1Compare)}</h1>${intro}${citeLine(COMPARE_PATH, asOf)}</div>`,
  });
}

function learnAttestationPage(locale: Locale, asOf: string): string {
  const copy = msg(locale);
  const path = locale === 'en' ? LEARN_ATTESTATION_PATH : localizedPath(locale, LEARN_ATTESTATION_PATH);
  const tableHeads = locale === 'en' ? undefined : (() => { const u = ui(locale); return [u.thToken, u.thLedger, u.thIssuer, u.thReserveDate, u.thReportSigned, u.thFirm, u.thEngagement, u.thCadenceDays, u.thFreshness, u.thLivePor, u.thCoverage, u.thSha, u.thSource]; })();
  const table = registryTableHtml(asOf, undefined, tableHeads);
  if (locale === 'en') {
    return page({
      title: copy.titleLearn, description: copy.descriptionLearn, path, ogType: 'article', locale: 'en',
      alternates: alternatePaths(LEARN_ATTESTATION_PATH),
      jsonLd: learnAttestationJsonLd(asOf),
      body: `<div class="legal legal-wide"><h1>${esc(copy.h1Learn)}</h1><p class="muted">${esc(LEARN_DEC16_LINE)} · <a href="/learn">All guides</a></p>${learnFiguresHtml('attestation-vs-audit-vs-proof-of-reserves', learnFigureInput())}${learnAttestationBody(asOf, table)}${citeLine(LEARN_ATTESTATION_PATH, asOf)}</div>`,
    });
  }
  return page({
    title: copy.titleLearn, description: copy.descriptionLearn, path, ogType: 'article', locale,
    alternates: alternatePaths(LEARN_ATTESTATION_PATH),
    jsonLd: learnAttestationJsonLd(asOf),
    body: `<div class="legal legal-wide"><h1>${esc(copy.h1Learn)}</h1>
${localeSectionNav(locale)}
${learnLocaleProse(locale, asOf)}
${table}
${disclaimersHtml(locale)}
${citeLine(LEARN_ATTESTATION_PATH, asOf)}</div>`,
  });
}

function localeHomePage(locale: Locale): string {
  const copy = msg(locale);
  const path = localizedPath(locale, '/');
  let answer = '';
  if (snap) {
    const summary = summarizeState(stateRows(), snap.updatedAt, snap.marketActivity);
    const phrases = volumeDepthPhrases(locale, summary.volumeUsd, summary.depthUsd);
    answer = `<p class="answer">${esc(translatedStateAnswer(locale, { asOf: summary.asOf, tokens: summary.tokens, issuers: summary.issuers, volume: phrases.volume, depth: phrases.depth, critical: summary.critical, warn: summary.warn, ok: summary.ok }))}</p>${citeLine('/', snap.updatedAt, locale)}`;
  }
  return page({
    title: copy.titleHome, description: copy.descriptionHome, path, locale,
    alternates: alternatePaths('/'),
    jsonLd: [orgLd(CONTACT_EMAIL), websiteLd(), datasetLd(snap?.updatedAt)],
    body: `<div class="mast"><h1>${esc(copy.h1Home)}</h1>
<p class="lede">${esc(copy.ledeHome)} <a href="${esc(localizedHref(locale, '/learn/what-are-commodity-tokens'))}">${esc(localeLearnCopy(locale as ProseLocale, 'what-are-commodity-tokens').h1)}</a>.</p>
${mastReading(locale)}
${homeSummaryHtml(homeSummaryInput())}
${newsSignupHtml(locale)}
${answer}
<p class="muted">${esc(copy.boardNote)}</p>
${localeSectionNav(locale)}</div>
<section id="xrpl-readings" class="below-fold">
<h2>XRPL token readings</h2>
${ledgerSwitch('xrpl', ledgerBoard('xrpl', locale), locale)}
${header(locale)}
${legendRow(locale)}
${labelsFold('xrpl', locale)}
${classStrip('xrpl', locale)}
${hubLinks(locale, directoryRows().filter(row => row.ledger === 'xrpl'))}
${activitySection('xrpl', locale)}
${latestNewsHtml(locale)}
${todayLine('xrpl', locale)}
${bottomLedgerTables('xrpl', locale)}
${vaultsChrome() ? homeTile(vaultsSnap, locale) : !VAULTS.network ? statusHomeTile(cachedAmendments(DATA_DIR), locale) : ''}
</section>`,
  });
}

function reportsIndexPage(): string {
  return page({
    title: REPORTS_INDEX_TITLE, description: REPORTS_INDEX_DESCRIPTION, path: REPORTS_PATH,
    jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Reports', path: REPORTS_PATH }])],
    body: `<div class="legal"><h1>State of tokenized commodity reserves</h1>${reportsIndexHtml()}${citeLine(REPORTS_PATH)}</div>`,
  });
}

function reportIssuePage(id: string): string | null {
  const report = loadReport(id);
  if (!report) return null;
  const model = reportPageModel(report);
  return page({
    title: model.title, description: model.description, path: model.path, ogType: 'article',
    jsonLd: model.jsonLd,
    body: `<div class="legal legal-wide"><h1>${esc(model.h1)}</h1>${model.bodyInner}${citeLine(model.path, report.periodEnd)}</div>`,
  });
}

app.get(GENIUS_ACT_PATH, (_q, r) => { r.send(page(geniusActHubPage())); });
app.get(GENIUS_ACT_CSV_PATH, (_q, r) => {
  r.set('Content-Type', 'text/csv; charset=utf-8');
  r.set('Content-Disposition', 'attachment; filename="genius-act.csv"');
  r.send(geniusActCsv());
});
app.get(`${GENIUS_ACT_PATH}/:issuerId`, (q, r) => {
  const out = geniusActIssuerPage(String(q.params.issuerId));
  if (!out) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: `<h1>Not found</h1><p>Unknown issuer. <a href="${GENIUS_ACT_PATH}">See the GENIUS Act baseline</a>.</p>` }));
  r.send(page(out));
});
app.get(GENIUS_ACT_API_PATH, (_q, r) => { r.json(geniusActPayload()); });
app.get(`${GENIUS_ACT_API_PATH}/:issuerId`, (q, r) => {
  const out = geniusActIssuerPayload(String(q.params.issuerId));
  out ? r.json(out) : r.status(404).json({ error: 'not found' });
});
app.get('/attestations', (_q, r) => { r.send(attestationsPage('en', todayUtc())); });
app.get(REPORTS_ARCHIVE_PATH, (_q, r) => { r.send(page(reportArchiveIndexPage())); });
app.get(`${REPORTS_ARCHIVE_PATH}/:slug`, (q, r) => {
  const out = reportArchivePage(String(q.params.slug), reserveFeeds);
  if (!out) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: `<h1>Not found</h1><p>Unknown report. <a href="${REPORTS_ARCHIVE_PATH}">See the report archive</a>.</p>` }));
  r.send(page(out));
});
app.get(CALENDAR_PATH, (_q, r) => {
  const asOf = todayUtc();
  r.send(page({
    title: CALENDAR_TITLE,
    description: CALENDAR_DESCRIPTION,
    path: CALENDAR_PATH,
    jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Attestations', path: '/attestations' }, { name: 'Report calendar', path: CALENDAR_PATH }])],
    body: `<div class="legal legal-wide"><h1>${esc(CALENDAR_H1)}</h1>
${calendarBodyHtml(calendarData(asOf))}
${citeLine(CALENDAR_PATH, asOf)}</div>`,
  }));
});
app.get(CALENDAR_ICS_PATH, (_q, r) => {
  r.set('Content-Type', 'text/calendar; charset=utf-8');
  r.set('Cache-Control', 'public, max-age=3600');
  r.send(calendarIcs(calendarData(todayUtc()), SITE_URL));
});
app.get(CALENDAR_API_PATH, (_q, r) => {
  r.json({ canonicalUrl: `${SITE_URL}${CALENDAR_PATH}`, icsUrl: `${SITE_URL}${CALENDAR_ICS_PATH}`, disclaimer: ATTESTATION_DISCLAIMER, ...calendarData(todayUtc()) });
});
app.get(COMPARE_PATH, (_q, r) => { r.send(comparePage('en', todayUtc())); });
app.get(REPORTS_PATH, (_q, r) => { r.send(reportsIndexPage()); });
app.get(`${REPORTS_PATH}/:id.json`, (q, r) => { sendReportDownload(String(q.params.id), 'json', r); });
app.get(`${REPORTS_PATH}/:id.csv`, (q, r) => { sendReportDownload(String(q.params.id), 'csv', r); });
app.get(CORRECTIONS_PATH, (_q, r) => {
  const rows = correctionsNewestFirst();
  const newest = rows[0]?.date ?? ATTESTATION_CHECKED;
  r.send(page({
    title: 'Corrections log · ReserveWatch',
    description: 'Dated public log of every correction to a ReserveWatch figure, date, or name, with the old value, the new value, and the source.',
    path: CORRECTIONS_PATH,
    jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Corrections', path: CORRECTIONS_PATH }])],
    body: `<div class="legal legal-wide"><h1>Corrections log</h1>
<p class="cite-summary">When a published ReserveWatch figure, date, or name turns out to be wrong or out of date, the fix is listed here with the date, the old value, the new value, and the source. Entries are not edited or removed later.</p>
<div class="table-wrap"><table><tr><th>Date</th><th>Page</th><th>What</th><th>Was</th><th>Now</th><th>Source</th><th>Note</th></tr>${rows.map(c => `<tr><td>${esc(c.date)}</td><td><a href="${esc(c.path)}">${esc(c.path)}</a></td><td>${esc(c.field)}</td><td>${esc(c.was)}</td><td>${esc(c.now)}</td><td><a href="${esc(c.sourceUrl)}" target="_blank" rel="noopener">Source</a></td><td>${esc(c.note)}</td></tr>`).join('')}</table></div>
<p>Spotted something wrong? <a href="/contact">Contact ReserveWatch</a>. JSON: <a href="/api/corrections">/api/corrections</a></p>
${citeLine(CORRECTIONS_PATH, newest)}</div>`,
  }));
});
app.get('/api/corrections', (_q, r) => {
  r.json({ canonicalUrl: `${SITE_URL}${CORRECTIONS_PATH}`, corrections: correctionsNewestFirst() });
});
app.get(`${REPORTS_PATH}/:id`, (q, r) => {
  const html = reportIssuePage(String(q.params.id));
  if (!html) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1><p>Unknown report. <a href="/reports">See all reports</a>.</p>' }));
  r.send(html);
});
function rewriteHrefs(html: string, locale: Locale): string {
  return html.replace(/href="(\/[^"#?]*)([^"]*)"/g, (full, path: string, rest: string) => {
    // CSV, JSON, and other files stay on the unprefixed English URL. The bytes are the same report.
    if (/\.[a-z0-9]{2,5}$/i.test(path)) return full;
    if (hasLocaleRoute(path)) return `href="${localizedHref(locale, path)}${rest}"`;
    return full;
  });
}
function sendReportDownload(id: string, ext: 'csv' | 'json', r: express.Response): void {
  const report = loadReport(id);
  if (!report) {
    if (ext === 'json') r.status(404).json({ error: 'not found' });
    else r.status(404).type('text/plain').send('Not found');
    return;
  }
  if (ext === 'json') {
    r.set('Access-Control-Allow-Origin', '*').json(reportJsonPayload(report));
    return;
  }
  r.set('Access-Control-Allow-Origin', '*').type('text/csv; charset=utf-8')
    .set('Content-Disposition', `attachment; filename="reservewatch-${report.id}.csv"`)
    .send(reportCsv(report));
}
function localeShell(locale: Locale, path: string, title: string, description: string, h1: string, lead: string, body: string, noindex = false, jsonLd?: object[]): string {
  return page({
    title, description, path: localizedHref(locale, path), locale, noindex, jsonLd,
    alternates: alternatePathsFor(path),
    body: `<div class="legal"><h1>${esc(h1)}</h1><p class="answer">${esc(lead)}</p>${rewriteHrefs(body, locale)}${citeLine(localizedHref(locale, path), undefined, locale)}</div>`,
  });
}
function localeTokenFact(id: string, locale: Locale, code: string, name: string, ledger: string): string {
  const t = snap?.tokens.find(x => x.id === id);
  const eth = ethTokenById(id);
  const chain = chainTokenById(id);
  if (t) {
    return readingParagraph(t.id, {
      locale, name: t.name, code: t.displayCode, ledger: 'XRPL', metal: t.metal,
      supply: t.supply.circulating, holders: t.holders.nonZero, asOf: dated(t.updatedAt),
      volume: usdVolumeKind(!!(t.activity?.measured && t.activity.recent.complete && t.activity.usdPriced), t.activity?.recent.usdVolume),
    });
  }
  if (eth) {
    const row = ethReadings.find(item => item.id === id);
    return readingParagraph(id, { locale, name, code, ledger: 'Ethereum', metal: eth.classSlug === 'silver' ? 'XAG' : 'XAU', supply: row?.supply ?? null, holders: null, asOf: dated(row?.updatedAt), volume: 'not-measured' });
  }
  if (chain) {
    const row = chainReadings.find(item => item.id === id);
    const activity = tokenActivity(chain.id, chain.ledger);
    return readingParagraph(id, { locale, name, code, ledger: chain.ledger === 'solana' ? 'Solana' : 'Stellar', metal: chain.metal, supply: row?.supply ?? null, holders: row?.holders ?? null, asOf: dated(row?.updatedAt), volume: usdVolumeKind(activity.measured, activity.volumeUsd) });
  }
  const known = TOKENS.find(item => item.id === id);
  if (!known) return '';
  return readingParagraph(id, { locale, name, code, ledger, metal: known.metal, supply: null, holders: null, asOf: null, volume: 'not-measured' });
}
function classCrumbName(metal: string, locale: Locale): string {
  const meta = commodityMeta(metal);
  const labels = ui(locale);
  if (meta.slug === 'gold') return labels.gold;
  if (meta.slug === 'silver') return labels.metalSilver;
  if (meta.slug === 'platinum') return labels.metalPlatinum;
  if (meta.slug === 'palladium') return labels.metalPalladium;
  if (meta.slug === 'other') {
    if (locale === 'es') return 'Otras materias primas';
    if (locale === 'ja') return 'その他のコモディティ';
    if (locale === 'ko') return '기타 원자재';
  }
  return meta.title;
}
function tokenCrumbs(locale: Locale, ledgerName: string, ledgerPath: string, metal: string, tokenName: string, tokenPath: string): Crumb[] {
  return [
    { name: ui(locale).homeCrumb, path: locale === 'en' ? '/' : `/${locale}` },
    { name: ledgerName, path: localizedHref(locale, ledgerPath) },
    { name: classCrumbName(metal, locale), path: localizedHref(locale, classHref(commodityMeta(metal).slug)) },
    { name: tokenName, path: localizedHref(locale, tokenPath) },
  ];
}
/** Locale token title. Two assets that share a code on one ledger get the project name so the titles differ. */
export function localeChainTitle(locale: Locale, token: ChainToken): string {
  const ledger = token.ledger === 'solana' ? 'Solana' : 'Stellar';
  const base = fill(ui(locale).tokenTitle, { code: token.displayCode, ledger });
  const shared = CHAIN_TOKENS.some(item => item.id !== token.id && item.ledger === token.ledger && item.displayCode === token.displayCode);
  if (!shared) return base;
  const prefix = `${token.displayCode} · ${ledger}`;
  return `${prefix} · ${token.project}${base.slice(prefix.length)}`;
}
function sendLocaleToken(id: string, locale: Locale, r: express.Response): void {
  const eth = ethTokenById(id);
  const chain = chainTokenById(id);
  const known = TOKENS.find(x => x.id === id);
  const t = snap?.tokens.find(x => x.id === id);
  if (!hasLocaleRoute(`/token/${id}`) || (!eth && !chain && !known)) {
    r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: localizedHref(locale, `/token/${id}`), noindex: true, body: '<h1>Not found</h1>' }));
    return;
  }
  const code = t?.displayCode || eth?.displayCode || chain?.displayCode || known?.displayCode || id;
  const ledger = t || known ? 'XRPL' : eth ? 'Ethereum' : chain?.ledger === 'solana' ? 'Solana' : 'Stellar';
  const chainTitle = chain && !t && !known && !eth ? localeChainTitle(locale, chain) : '';
  const ledgerPath = ledger === 'XRPL' ? '/' : ledger === 'Ethereum' ? '/ledger/ethereum' : ledger === 'Solana' ? '/ledger/solana' : '/ledger/stellar';
  const metal = t?.metal || known?.metal || chain?.metal || (eth?.classSlug === 'silver' ? 'XAG' : eth ? 'XAU' : '');
  if (!metal) {
    r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: localizedHref(locale, `/token/${id}`), noindex: true, body: '<h1>Not found</h1>' }));
    return;
  }
  const name = t?.name || eth?.name || chain?.name || known?.name || id;
  const u = ui(locale);
  const path = `/token/${id}`;
  const liveIso = t?.updatedAt || ethReadings.find(row => row.id === id)?.updatedAt || chainReadings.find(row => row.id === id)?.updatedAt || null;
  const crumbs = tokenCrumbs(locale, ledger, ledgerPath, metal, name, path);
  if (known && !t && !snap && !eth && !chain) {
    r.status(503).set('Retry-After', '60').send(page({ title: fill(u.tokenTitle, { code: known.displayCode, ledger: 'XRPL' }), description: fill(u.tokenDesc, { code: known.displayCode, ledger: 'XRPL' }), path: localizedHref(locale, path), locale, alternates: alternatePathsFor(path), crumbs, body: `<h1>${esc(known.name)}</h1>${asOfBlock(null, locale)}${readingParagraph(known.id, { locale, name: known.name, code: known.displayCode, ledger: 'XRPL', metal: known.metal, supply: null, holders: null, asOf: null, volume: 'not-measured' })}${dailyTrendSection(known.id, 'xrpl', locale, DATA_DIR)}` }));
    return;
  }
  r.send(page({
    title: chainTitle || fill(u.tokenTitle, { code, ledger }),
    description: fill(u.tokenDesc, { code, ledger }),
    path: localizedHref(locale, path), locale, crumbs,
    alternates: alternatePathsFor(path),
    body: `<h1>${esc(name)}</h1>${asOfBlock(liveIso, locale)}${localeTokenFact(id, locale, code, name, ledger)}${t ? renderDetailLead(t, undefined, locale) : ''}${tokenLedgerOf(id) ? dailyTrendSection(id, tokenLedgerOf(id)!, locale, DATA_DIR) : ''}<p><a href="${esc(localizedHref(locale, '/methodology'))}">${esc(u.methodology)}</a></p>${citeLine(path, t?.updatedAt, locale)}`,
  }));
}
function localeNewsIndex(locale: Locale): string {
  const u = ui(locale);
  const doc = loadNews();
  const days = newsDays(doc).slice(0, 10);
  return page({
    title: u.newsTitle, description: u.newsDesc, path: localizedHref(locale, '/news'), locale, rss: true,
    alternates: alternatePathsFor('/news'),
    body: `<div class="legal"><h1>${esc(u.newsH1)}</h1><p class="answer">${esc(u.newsLine)}</p>${newsSignupHtml(locale)}${days.map(day => `<h2><a href="${esc(localizedHref(locale, `/news/${day.date}`))}">${esc(day.date)}</a></h2>${day.items.map(item => newsCard(item, 'h3', locale)).join('')}`).join('') || ''}${hubLinks(locale, directoryRows())}${citeLine('/news', undefined, locale)}</div>`,
  });
}
function localeNewsDay(locale: Locale, date: string): string | null {
  const days = newsDays(loadNews());
  const day = days.find(entry => entry.date === date);
  if (!day) return null;
  const u = ui(locale);
  const { prev, next } = dayNeighbors(days, date);
  const nav = `${prev ? `<a href="${esc(localizedHref(locale, `/news/${prev}`))}">${esc(u.newsPrev)}</a>` : ''}${prev && next ? ' · ' : ''}${next ? `<a href="${esc(localizedHref(locale, `/news/${next}`))}">${esc(u.newsNext)}</a>` : ''}`;
  const title = `${date} · ${u.newsTitle}`;
  return page({
    title: title.length <= 60 ? title : u.newsTitle,
    description: u.newsDesc,
    path: localizedHref(locale, `/news/${date}`), locale, rss: true,
    alternates: alternatePathsFor(`/news/${date}`),
    body: `<div class="legal"><h1>${esc(date)}</h1><p class="answer">${esc(u.newsLine)}</p>${nav ? `<p>${nav}</p>` : ''}${day.items.map(item => newsCard(item, 'h2', locale)).join('')}${newsSignupHtml(locale)}${citeLine(`/news/${date}`, date, locale)}</div>`,
  });
}
function localeNewsArchive(locale: Locale): string {
  const u = ui(locale);
  const doc = loadNews();
  const days = newsDays(doc);
  return page({
    title: u.newsArchiveTitle, description: u.newsDesc, path: localizedHref(locale, '/news/archive'), locale,
    alternates: alternatePathsFor('/news/archive'),
    body: `<div class="legal"><h1>${esc(u.newsArchiveH1)}</h1><p class="answer">${esc(u.newsLine)}</p>${newsSignupHtml(locale)}<ul>${days.map(day => `<li><a href="${esc(localizedHref(locale, `/news/${day.date}`))}">${esc(day.date)}</a></li>`).join('')}</ul>${citeLine('/news/archive', undefined, locale)}</div>`,
  });
}
for (const lang of ['es', 'ja', 'ko'] as const) {
  app.get(`/${lang}`, (_q, r) => { r.send(localeHomePage(lang)); });
  app.get(`/${lang}/attestations`, (_q, r) => { r.send(attestationsPage(lang, todayUtc())); });
  app.get(`/${lang}${COMPARE_PATH}`, (_q, r) => { r.send(comparePage(lang, todayUtc())); });
  app.get(`/${lang}${LEARN_ATTESTATION_PATH}`, (_q, r) => { r.send(learnAttestationPage(lang, todayUtc())); });
  app.get(`/${lang}/token/:id`, (q, r) => { sendLocaleToken(String(q.params.id), lang, r); });
  app.get(`/${lang}/methodology`, (_q, r) => {
    const u = ui(lang);
    const facts = { classes: trackedClassList(), low: n0(LOW_LIQ_USD), warn: PEG_WARN_PCT, crit: PEG_CRIT_PCT, conc: CONC_WARN_PCT, spread: MAX_SPREAD_PCT, pollMin: Math.round(POLL_SEC / 60), model: PRESENTATION_MODEL };
    r.send(localeShell(lang, '/methodology', u.methodTitle, u.methodDesc, u.methodH1, u.methodLead, methodologyHtml(lang, facts)));
  });
  app.get(`/${lang}/faq`, (_q, r) => {
    const u = ui(lang);
    const facts = { classes: trackedClassList(), low: n0(LOW_LIQ_USD), warn: PEG_WARN_PCT, crit: PEG_CRIT_PCT, conc: CONC_WARN_PCT, spread: MAX_SPREAD_PCT, pollMin: Math.round(POLL_SEC / 60), model: PRESENTATION_MODEL };
    const blocks = faqItems(lang, facts);
    r.send(page({
      title: u.faqTitle, description: u.faqDesc, path: localizedHref(lang, '/faq'), locale: lang,
      alternates: alternatePathsFor('/faq'),
      jsonLd: [faqPageLd(blocks.map(({ q, a }) => ({ q, a })))],
      body: `<div class="legal"><h1>${esc(u.faqH1)}</h1><p class="answer">${esc(u.faqLead)}</p>${blocks.map(b => `<h2>${esc(b.q)}</h2><p>${esc(b.a)}</p><p>${rewriteHrefs(b.more, lang)}</p>`).join('')}${citeLine(localizedHref(lang, '/faq'), undefined, lang)}</div>`,
    }));
  });
  app.get(`/${lang}/about`, (_q, r) => {
    const u = ui(lang);
    const xrpl = TOKENS.map(t => `<li><a href="/token/${esc(t.id)}">${esc(t.name)}</a> <span class="muted">— ${esc(METAL_NAME[t.metal] ?? t.metal)}</span></li>`).join('');
    const chain = CHAIN_TOKENS.map(t => `<li><a href="/token/${esc(t.id)}">${esc(t.name)}</a> <span class="muted">— ${t.ledger === 'solana' ? 'Solana' : 'Stellar'}</span></li>`).join('');
    r.send(localeShell(lang, '/about', u.aboutTitle, u.aboutDesc, u.aboutH1, u.aboutLead, aboutHtml(lang, { count: TOKENS.length, classes: trackedClassList(), xrpl, chain, mail: mail() })));
  });
  app.get(`/${lang}/developers`, (_q, r) => {
    const d = developersPage({ siteUrl: SITE_URL, vaults: VAULTS.network, daily: VAULTS.network ? listDaily(DATA_DIR, VAULTS.network) : [], rateLimitPerMin: RATE_LIMIT_PER_MIN });
    const u = ui(lang);
    if (d.noindex) r.set('X-Robots-Tag', 'noindex');
    r.send(localeShell(lang, '/developers', u.devTitle, u.devDesc, u.devH1, u.devLead, applyLabels(d.body, lang), d.noindex));
  });
  app.get(`/${lang}/reports`, (_q, r) => {
    const u = ui(lang);
    r.send(localeShell(lang, '/reports', u.reportsTitle, u.reportsDesc, u.reportsH1, u.reportsLead, applyLabels(reportsIndexHtml(), lang)));
  });
  app.get(`/${lang}/reports/:id.json`, (q, r) => { sendReportDownload(String(q.params.id), 'json', r); });
  app.get(`/${lang}/reports/:id.csv`, (q, r) => { sendReportDownload(String(q.params.id), 'csv', r); });
  app.get(`/${lang}/reports/:id`, (q, r) => {
    const report = loadReport(String(q.params.id));
    if (!report) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1>' }));
    const model = reportPageModel(report);
    const u = ui(lang);
    const title = `${report.id} · ${u.reportsTitle}`;
    r.send(localeShell(lang, model.path, title.length <= 60 ? title : u.reportsTitle, u.reportsDesc, model.h1, u.reportsLead, applyLabels(model.bodyInner, lang), false, model.jsonLd));
  });
  app.get(`/${lang}/commodities`, (_q, r) => { r.send(localeCommodities(lang)); });
  app.get(`/${lang}/commodities/:slug`, (q, r) => {
    const c = CLASS_PAGES.find(x => x.slug === String(q.params.slug));
    if (!c) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1>' }));
    const dest = classHref(c.slug);
    if (dest !== `/commodities/${c.slug}`) return void r.redirect(301, localizedHref(lang, dest));
    r.send(commodityPage(c, lang));
  });
  for (const slug of ['gold', 'silver', 'platinum', 'energy', 'diamonds']) {
    app.get(`/${lang}/${slug}`, (_q, r) => {
      const c = CLASS_PAGES.find(x => x.slug === slug);
      if (!c) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: `/${lang}/${slug}`, noindex: true, body: '<h1>Not found</h1>' }));
      r.send(commodityPage(c, lang));
    });
  }
  app.get(`/${lang}/ledger/:id`, (q, r) => {
    const html = localeLedger(String(q.params.id), lang);
    if (!html) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1>' }));
    r.send(html);
  });
  app.get(`/${lang}/snapshots`, (_q, r) => { r.send(localeSnapshots(lang)); });
  app.get(`/${lang}/snapshots/:week`, (q, r) => {
    const html = localeSnapshot(String(q.params.week), lang);
    if (!html) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1>' }));
    r.send(html);
  });
  app.get(`/${lang}/briefs`, (_q, r) => { r.send(localeBriefs(lang)); });
  app.get(`/${lang}/briefs/:slug`, (q, r) => {
    const html = localeBrief(String(q.params.slug), lang);
    if (!html) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1>' }));
    r.send(html);
  });
  app.get(`/${lang}/alerts`, (_q, r) => { r.send(localeAlerts(lang)); });
  app.get(`/${lang}/learn`, (_q, r) => { r.send(localeLearnIndex(lang)); });
  app.get(`/${lang}/learn/:slug`, (q, r) => {
    const html = localeLearn(String(q.params.slug), lang);
    if (!html) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1>' }));
    r.send(html);
  });
  app.get(`/${lang}/news/ledger/:ledger`, (q, r) => {
    r.set('X-Robots-Tag', 'noindex');
    const id = String(q.params.ledger);
    if (!NEWS_LEDGERS.includes(id as NewsLedger)) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1>' }));
    const u = ui(lang);
    const titled = localeNewsLedgerCopy(lang, id);
    const items = newsByLedger(id as NewsLedger);
    r.send(page({ title: titled.title, description: u.newsDesc, path: q.path, locale: lang, noindex: true, canonical: true, body: `<div class="legal"><h1>${esc(titled.h1)}</h1><p class="answer">${esc(u.newsLine)}</p>${items.map(item => newsCard(item, 'h3', lang)).join('')}</div>` }));
  });
  app.get(`/${lang}/news/tag/:tag`, (q, r) => {
    r.set('X-Robots-Tag', 'noindex');
    const tag = String(q.params.tag);
    if (!(NEWS_TAGS as readonly string[]).includes(tag)) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1>' }));
    const u = ui(lang);
    const titled = localeNewsTagCopy(lang, tag);
    r.send(page({ title: titled.title, description: u.newsDesc, path: q.path, locale: lang, noindex: true, canonical: true, body: `<div class="legal"><h1>${esc(titled.h1)}</h1>${newsByTag(tag as NewsTag).map(item => newsCard(item, 'h3', lang)).join('')}</div>` }));
  });
  app.get(`/${lang}/news/archive`, (_q, r) => { r.send(localeNewsArchive(lang)); });
  app.get(`/${lang}/news/week/:week`, (q, r) => {
    const id = String(q.params.week);
    const doc = loadNews();
    const week = newsWeek(id, doc);
    if (!week) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1>' }));
    const u = ui(lang);
    const titled = localeNewsWeekCopy(lang, id);
    const items = weekItems(week, doc);
    r.send(page({ title: titled.title, description: u.newsDesc, path: localizedHref(lang, `/news/week/${id}`), locale: lang, alternates: alternatePathsFor(`/news/week/${id}`), body: `<div class="legal"><h1>${esc(titled.h1)}</h1>${items.map(item => newsCard(item, 'h2', lang)).join('')}${newsSignupHtml(lang)}</div>` }));
  });
  app.get(`/${lang}/news/:date`, (q, r, next) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(q.params.date))) return next();
    if (!newsDayHasLocale(String(q.params.date))) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1><p>News days after 2026-12-29 are English-only.</p>' }));
    const html = localeNewsDay(lang, String(q.params.date));
    if (!html) return void r.status(404).send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path: q.path, noindex: true, body: '<h1>Not found</h1>' }));
    r.send(html);
  });
  app.get(`/${lang}/news`, (_q, r) => { r.send(localeNewsIndex(lang)); });
  app.get(`/${lang}/vaults/xrpl/broker/:id`, async (q, r) => { await sendLocaleVault(lang, brokerPath(String(q.params.id).toUpperCase()), r); });
  app.get(`/${lang}/vaults/xrpl/:id`, async (q, r) => { await sendLocaleVault(lang, vaultPath(String(q.params.id).toUpperCase()), r); });
  app.get(`/${lang}/vaults`, async (_q, r) => { await sendLocaleVault(lang, VAULTS_PATH, r); });
}
async function sendLocaleVault(locale: Locale, path: string, r: express.Response): Promise<void> {
  const u = ui(locale);
  let body = '';
  let noindex = false;
  if (path === VAULTS_PATH && !VAULTS.network) {
    body = vaultsStatusPage(cachedAmendments(DATA_DIR), undefined, cachedVotes(DATA_DIR), vaultsStatusExtras()).body;
    noindex = false;
  } else if (!VAULTS.network) {
    r.status(404).set('X-Robots-Tag', 'noindex').send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path, noindex: true, body: '<h1>Not found</h1>' }));
    return;
  } else if (path === VAULTS_PATH) {
    const out = overviewPage(vaultsCtx(), { crumbs: vaultsCrumbs(), dataset: vaultsDatasetLd(), faq: faqPageLd(VAULT_FAQ.map(f => ({ q: f.q, a: f.a }))) }, parseOverviewQuery({}));
    body = out.body;
    noindex = out.noindex;
  } else if (path.includes('/broker/')) {
    const b = vaultsSnap?.brokers.find(x => x.id === path.split('/').pop());
    if (!b) {
      r.status(404).set('X-Robots-Tag', 'noindex').send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path, noindex: true, body: '<h1>Not found</h1>' }));
      return;
    }
    const hist = await XRPL_VAULTS!.history('LoanBroker', b.id, b.account, b.asset);
    const out = brokerDetailPage(vaultsCtx(), b, hist, detailLd([{ name: `Vault ${b.vaultId.slice(0, 8)}`, path: vaultPath(b.vaultId) }, { name: `Broker ${b.id.slice(0, 8)}`, path: brokerPath(b.id) }]));
    body = out.body;
    noindex = out.noindex;
  } else {
    const v = vaultsSnap?.vaults.find(x => x.id === path.split('/').pop());
    if (!v) {
      r.status(404).set('X-Robots-Tag', 'noindex').send(page({ title: 'Not found · ReserveWatch', description: 'This page does not exist on ReserveWatch.', path, noindex: true, body: '<h1>Not found</h1>' }));
      return;
    }
    const hist = await XRPL_VAULTS!.history('Vault', v.id, v.account, v.asset);
    const out = vaultDetailPage(vaultsCtx(), v, hist, detailLd([{ name: `Vault ${v.id.slice(0, 8)}`, path: vaultPath(v.id) }]));
    body = out.body;
    noindex = out.noindex;
  }
  if (noindex) r.set('X-Robots-Tag', 'noindex');
  const short = (path.split('/').pop() || '').slice(0, 8);
  const title = path === VAULTS_PATH ? u.vaultPageTitle : `${short} · ${u.vaultPageTitle}`.slice(0, 60);
  r.send(page({
    title, description: u.vaultPageDesc.slice(0, 155), path: localizedHref(locale, path), locale, noindex,
    alternates: alternatePathsFor(path),
    body: `<div class="legal"><h1>${esc(u.vaultPageH1)}</h1><p class="answer">${esc(u.vaultPageLead)}</p>${rewriteHrefs(applyLabels(body, locale), locale)}</div>`,
  }));
}
app.get('/api', (_q, r) => { r.redirect(301, DEVELOPERS_PATH); });
app.get(DEVELOPERS_PATH, (_q, r) => {
  const d = developersPage({ siteUrl: SITE_URL, vaults: VAULTS.network, daily: VAULTS.network ? listDaily(DATA_DIR, VAULTS.network) : [], rateLimitPerMin: RATE_LIMIT_PER_MIN });
  if (d.noindex) r.set('X-Robots-Tag', 'noindex');
  r.send(page({ title: d.title, description: d.description, path: d.path, noindex: d.noindex, jsonLd: [
    breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'API and MCP', path: DEVELOPERS_PATH }]),
    { '@context': 'https://schema.org', '@type': 'WebAPI', '@id': SITE_URL + DEVELOPERS_PATH + '#api', name: 'ReserveWatch public API', description: d.description, url: SITE_URL + DEVELOPERS_PATH, documentation: SITE_URL + '/openapi.json', termsOfService: SITE_URL + '/terms', provider: orgRef(), isAccessibleForFree: true },
  ], body: d.body }));
});
app.get('/openapi.json', (_q, r) => {
  r.set('Cache-Control', 'public, max-age=3600').set('Access-Control-Allow-Origin', '*');
  // A test-network server describes its vault paths, but that document is kept out of search indexes.
  if (VAULTS.network && !vaultsPublic()) r.set('X-Robots-Tag', 'noindex');
  r.json(openApiDocument({ vaults: VAULTS.network }));
});
app.get('/mcp', (_q, r) => {
  r.set('Allow', 'POST');
  r.status(405).json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Method Not Allowed' } });
});
app.post('/mcp', (q, r, next) => {
  express.json({ limit: '64kb' })(q, r, (err: unknown) => {
    if (err) {
      r.status(400).json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
      return;
    }
    next();
  });
}, async (q, r) => {
  const ctx = mcpContext();
  const send = (status: number, body: unknown | null) => {
    if (status === 202 || body == null) { r.status(202).end(); return; }
    if (wantsEventStream(q.get('accept') || undefined)) {
      r.status(status).set('Content-Type', 'text/event-stream; charset=utf-8');
      r.send(`event: message\ndata: ${JSON.stringify(body)}\n\n`);
      return;
    }
    r.status(status).json(body);
  };
  try {
    const payload = q.body;
    if (Array.isArray(payload)) {
      const out = [];
      for (const item of payload) {
        const handled = await handleMcpMessage(item as { jsonrpc?: string; method?: string }, ctx);
        if (handled.body) out.push(handled.body);
      }
      if (!out.length) { r.status(202).end(); return; }
      send(200, out);
      return;
    }
    const handled = await handleMcpMessage(payload, ctx);
    send(handled.status, handled.body);
  } catch {
    r.status(500).json({ jsonrpc: '2.0', id: null, error: { code: -32603, message: 'Internal error' } });
  }
});
app.get('/api/attestations', (_q, r) => {
  const asOf = new Date().toISOString().slice(0, 10);
  r.json({
    asOf,
    registryCheckedDate: ATTESTATION_CHECKED,
    checkedDate: ATTESTATION_CHECKED,
    disclaimer: ATTESTATION_DISCLAIMER,
    canonicalUrl: `${SITE_URL}/attestations`,
    nextReportRule: NEXT_REPORT_RULE,
    reportGraceDays: REPORT_GRACE_DAYS,
    coverageRule: COVERAGE_RULE,
    correctionsUrl: `${SITE_URL}${CORRECTIONS_PATH}`,
    entries: presentAttestations(asOf),
    registryOnlyEntries: presentRegistryOnly(asOf),
    calendarUrl: `${SITE_URL}${CALENDAR_PATH}`,
  });
});
registerVoteRoutes(app, DATA_DIR);
app.get('/api/escrow-readiness', async (_q, r) => {
  const flags = (snap?.tokens ?? []).map(token => ({
    id: token.id,
    name: token.name,
    issuer: token.issuer,
    allowTrustLineLocking: typeof token.flags?.allowTrustLineLocking === 'boolean' ? token.flags.allowTrustLineLocking : null,
  }));
  const live = await readAllowTrustLineLocking(RLUSD_ISSUER);
  if (live.value != null || !rlusdLock) rlusdLock = live;
  const used = live.value != null ? live : rlusdLock;
  r.json(escrowPayload([...commodityEscrowRows(flags), rlusdEscrowRow(used.value, used.error)]));
});
app.get('/api/tokens', (q, r) => {
  const which = String(q.query.ledger || 'xrpl');
  if (q.query.ledger != null && which !== 'xrpl' && which !== 'solana' && which !== 'stellar' && which !== 'ethereum' && which !== 'kinesis' && which !== 'all') {
    return void r.status(400).json({ error: 'unknown ledger' });
  }
  if (which === 'ethereum') {
    const tokens = ETH_TOKENS.map(token => publicEth(token, ethReadings.find(row => row.id === token.id)));
    r.json({ ledger: 'ethereum', updatedAt: tokens.map(t => t.updatedAt).filter(Boolean).sort().at(-1) ?? null, tokens });
    return;
  }
  if (which === 'kinesis') {
    r.json({ ledger: 'kinesis', note: 'Kinesis operates these endpoints. Circulation is not added to any other ledger. A missing reading is Not measured.', tokens: kinesisPublicRows() });
    return;
  }
  if (which === 'solana' || which === 'stellar' || which === 'all') {
    const extra = chainReadings.filter(row => which === 'all' || row.ledger === which).map(row => publicChain(row));
    const xrpl = which === 'all' && snap ? publicSnap(snap).tokens : [];
    const eth = which === 'all' ? ETH_TOKENS.map(token => publicEth(token, ethReadings.find(row => row.id === token.id))) : [];
    const kinesis = which === 'all' ? kinesisPublicRows() : [];
    const parts = separateLedgers([ledgerMarket('xrpl'), ledgerMarket('solana'), ledgerMarket('stellar')]);
    const marketActivity = which === 'all'
      ? { ...Object.fromEntries(parts.map(row => [row.ledger, row])), ethereum: ethereumVolumeMarket() }
      : ledgerMarket(which);
    r.json({ ledger: which, updatedAt: extra[0]?.updatedAt ?? snap?.updatedAt ?? null, marketActivity, tokens: [...xrpl, ...extra, ...eth, ...kinesis] });
    return;
  }
  snap ? r.json(publicSnap(snap)) : r.status(503).json({ error: lastError ?? 'warming up' });
});
app.get('/api/history/:tokenId', (q, r) => { r.json(tokenHistory(String(q.params.tokenId), DATA_DIR)); });
app.get('/api/daily-history', (_q, r) => { r.json(dailyHistoryPayload(DATA_DIR)); });
app.get('/api/daily-history/:tokenId', (q, r) => {
  const id = String(q.params.tokenId);
  const ledger = tokenLedgerOf(id);
  if (!ledger) return void r.status(404).json({ error: 'not found' });
  const history = dailyHistory(id, ledger, DATA_DIR);
  r.json({
    ...(history ?? { ledger, tokenId: id, firstDay: null, lastDay: null, days: [], deltas: { h24: { window: '24h', days: 1, fromDay: null, toDay: null, fromSupply: null, toSupply: null, change: null, status: 'collecting' }, d7: { window: '7d', days: 7, fromDay: null, toDay: null, fromSupply: null, toSupply: null, change: null, status: 'collecting' }, d30: { window: '30d', days: 30, fromDay: null, toDay: null, fromSupply: null, toSupply: null, change: null, status: 'collecting' } } }),
    note: 'One daily reading per ledger and token. Supplies are never added across ledgers. A missing window is Not measured.',
  });
});
app.get('/api/tokens/:id', (q, r) => {
  const kinesis = kinesisReadingOrEmpty(String(q.params.id));
  if (kinesis) return void r.json(kinesis);
  const eth = ethTokenById(String(q.params.id));
  if (eth) return void r.json(publicEth(eth, ethReadings.find(row => row.id === eth.id)));
  const chain = chainReadings.find(row => row.id === q.params.id);
  if (chain) return void r.json(publicChain(chain));
  const knownChain = chainTokenById(String(q.params.id));
  if (knownChain) return void r.json(publicChain(placeholderChainReading(knownChain)));
  const t = snap?.tokens.find(x => x.id === q.params.id);
  if (t) return void r.json(publicToken(t));
  // A known token with no snapshot yet is warming up, same as the HTML page. It is not a missing route.
  if (!snap && TOKENS.some(token => token.id === q.params.id)) return void r.status(503).set('Retry-After', '60').json({ error: lastError ?? 'warming up' });
  r.status(404).json({ error: 'not found' });
});
app.post('/internal/beacon', express.text({ type: () => true, limit: '4kb' }), (q, r) => {
  r.set('X-Robots-Tag', 'noindex');
  r.set('Cache-Control', 'private, no-store');
  const raw = typeof q.body === 'string' ? q.body.slice(0, 4000) : '';
  const parsed = parseBeaconBody(raw);
  const sameOrigin = beaconSameOrigin({ site: q.get('sec-fetch-site') ?? '', referrer: q.get('referer') ?? '', host: q.hostname });
  const event = {
    method: 'GET',
    path: parsed.kind === 'view' ? parsed.path : parsed.kind === 'engage' ? parsed.sample.path : '',
    status: 200,
    contentType: 'text/html',
    userAgent: q.get('user-agent') ?? '',
    referrer: parsed.kind === 'view' ? parsed.referrer : '',
    ip: clientIp(q),
    acceptLanguage: q.get('accept-language') ?? '',
    selfHeader: q.get('x-rw-self') ?? '',
    campaignSrc: parsed.kind === 'view' ? parsed.src : '',
    campaignPost: parsed.kind === 'view' ? parsed.post : '',
  };
  if (sameOrigin && parsed.kind === 'view' && parsed.path.startsWith('/')) noteConfirmedView(event);
  if (sameOrigin && parsed.kind === 'engage') noteEngagement(event, parsed.sample);
  r.status(204).end();
});
app.get('/internal/analytics', (q, r) => {
  r.set('X-Robots-Tag', 'noindex');
  r.set('Cache-Control', 'private, no-store');
  const expected = (process.env.ANALYTICS_TOKEN || '').trim();
  const provided = presentedToken(q.get('authorization'), q.get('x-analytics-token'));
  if (!analyticsAuthorized(provided, expected)) {
    r.status(404).type('text/plain; charset=utf-8').send('Not found');
    return;
  }
  const days = parseDays(q.query.days);
  if (days == null) {
    r.status(400).json({ error: 'days must be a positive integer' });
    return;
  }
  r.json(analyticsReport(days));
});
app.get('/healthz', (_q, r) => {
  const ageSec = snap ? (Date.now() - Date.parse(snap.updatedAt)) / 1000 : null;
  const ok = ageSec != null && ageSec < POLL_SEC * 3 + 120;
  r.status(ok ? 200 : 503).json({ ok, updatedAt: snap?.updatedAt ?? null, ageSec, lastError });
});
// Manual refresh: requires REFRESH_TOKEN (header x-refresh-token) when set; always rate-limited so the
// public endpoint cannot be used to hammer shared XRPL servers.
app.post('/api/refresh', async (q, r) => {
  const tok = process.env.REFRESH_TOKEN;
  if (tok && q.get('x-refresh-token') !== tok) return void r.status(403).json({ error: 'forbidden' });
  if (!tok && process.env.NODE_ENV === 'production') return void r.status(403).json({ error: 'set REFRESH_TOKEN to enable' });
  if (Date.now() - lastManualRefresh < 60_000) return void r.status(429).json({ error: 'rate limited (60s)' });
  lastManualRefresh = Date.now();
  await refresh(); r.json({ ok: !lastError, updatedAt: snap?.updatedAt });
});
// Authenticated daily-log hook: records today's live readings without a second ledger poll.
app.post('/api/daily-log', (q, r) => {
  const tok = process.env.REFRESH_TOKEN;
  if (tok && q.get('x-refresh-token') !== tok) return void r.status(403).json({ error: 'forbidden' });
  if (!tok && process.env.NODE_ENV === 'production') return void r.status(403).json({ error: 'set REFRESH_TOKEN to enable' });
  recordDailyFromLive({ xrpl: snap?.tokens, chain: chainReadings, ethereum: ethReadings });
  const payload = dailyHistoryPayload(DATA_DIR);
  r.json({ ok: true, updatedAt: payload.updatedAt, tokens: payload.tokens.length });
});

app.use((q, r, next) => {
  const key = (process.env.INDEXNOW_KEY || '').trim();
  if (q.method === 'GET' && key && /^[A-Za-z0-9-]{8,128}$/.test(key) && q.path === `/${key}.txt`) {
    r.type('text/plain; charset=utf-8').set('Cache-Control', 'public, max-age=86400').send(key);
    return;
  }
  next();
});

const entry = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (entry === fileURLToPath(import.meta.url)) {
  const stop = () => { flushAnalytics(); process.exit(0); };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  app.listen(PORT, () => {
    console.log(`[server] http://localhost:${PORT}  (poll every ${POLL_SEC}s)`);
    void attachVolume(true);
    refresh();
    setInterval(refresh, POLL_SEC * 1000);
    void refreshEthereum();
    setInterval(() => void refreshEthereum(), ETH_REFRESH_MS);
    // VAULTS_REFRESH_SEC=0 serves the cached reading only (previews, demos); nothing is read.
    void refreshAmendments(DATA_DIR);
    void refreshVoteSurfaces();
    void refreshMajorityScan(DATA_DIR);
    setInterval(() => { void refreshAmendments(DATA_DIR); void refreshVoteSurfaces(); }, 5 * 60 * 1000);
    setInterval(() => { void refreshMajorityScan(DATA_DIR); }, 60 * 60 * 1000);
    if (VAULTS.network) {
      try { signMissingDaily(DATA_DIR, VAULTS.network); } catch (e) { console.warn('[vaults] snapshot signatures', (e as Error).message); }
    }
    if (VAULTS.network && VAULTS.refreshSec > 0) {
      void refreshVaults();
      setInterval(() => void refreshVaults(), VAULTS.refreshSec * 1000);
    }
  });
}

function localeCommodities(locale: ProseLocale): string {
  const u = ui(locale);
  const items = CLASS_PAGES.map(c => {
    const href = localizedHref(locale, classHref(c.slug));
    const n = classTokens(c).length;
    const name = localeCommodityCopy(locale, c.slug).h1;
    const note = n
      ? (locale === 'es' ? `${n} en XRPL` : locale === 'ja' ? `XRPLで${n}` : `XRPL ${n}`)
      : (locale === 'es' ? 'sin emisor público en XRPL todavía' : locale === 'ja' ? '公開のXRPL発行者はまだなし' : '공개 XRPL 발행자는 아직 없음');
    return `<li><a href="${href}">${esc(name)}</a> <span class="muted">— ${esc(note)}</span></li>`;
  }).join('');
  const title = locale === 'es' ? 'Materias primas · ReserveWatch' : locale === 'ja' ? 'コモディティ · ReserveWatch' : '원자재 · ReserveWatch';
  return page({
    title, description: pageNotice(locale, 'commodity').slice(0, 155), path: localizedHref(locale, '/commodities'), locale,
    alternates: alternatePathsFor('/commodities'),
    body: `<div class="legal"><h1>${esc(u.commodities)}</h1><p class="notice">${esc(pageNotice(locale, 'commodity'))}</p><p><a href="${esc(localizedHref(locale, '/learn/what-are-commodity-tokens'))}">${esc(localeLearnCopy(locale, 'what-are-commodity-tokens').h1)}</a></p>${hubLinks(locale, directoryRows())}<ul>${items}</ul></div>`,
  });
}
function localeLedger(id: string, locale: ProseLocale): string | null {
  if (id !== 'solana' && id !== 'stellar' && id !== 'ethereum' && id !== 'all') return null;
  const which = id as LedgerTab;
  const named = id === 'all' ? null : localeLedgerCopy(locale, id);
  const title = named
    ? named.title
    : (locale === 'es' ? 'Tokens commodity, cuatro libros, aparte · ReserveWatch' : locale === 'ja' ? '4台帳のコモディティ、別々に表示 · ReserveWatch' : '네 원장의 커머디티 토큰, 따로 · ReserveWatch');
  const h1 = named ? named.h1 : title.replace(' · ReserveWatch', '');
  const path = `/ledger/${id}`;
  const board = id === 'ethereum'
    ? `<div class="board">${ETH_TOKENS.map(t => `<article class="token-card"><h2><a href="${esc(localizedHref(locale, `/token/${t.id}`))}">${esc(t.name)}</a></h2><p class="muted">${esc(t.project)} · Ethereum</p><p>${esc(pageNotice(locale, 'ledger'))}</p></article>`).join('')}</div>`
    : ledgerBoard(which, locale);
  return page({
    title, description: pageNotice(locale, 'ledger').slice(0, 155), path: localizedHref(locale, path), locale,
    alternates: alternatePathsFor(path),
    body: `<div class="mast"><h1>${esc(h1)}</h1><p class="lede">${esc(pageNotice(locale, 'ledger'))}</p>${ledgerTabs(id === 'ethereum' ? 'ethereum' : which, locale)}${board}${hubLinks(locale, directoryRows().filter(row => id === 'all' || row.ledger === id))}${legendRow(locale)}${labelsFold(id === 'all' || id === 'ethereum' ? 'all' : which, locale)}${classStrip(id === 'ethereum' || id === 'all' ? 'all' : which, locale)}${bottomLedgerTables(id === 'solana' || id === 'stellar' ? id : 'all', locale)}</div>`,
  });
}
function localeSnapshots(locale: ProseLocale): string {
  const title = locale === 'es' ? 'Instantáneas commodity · ReserveWatch' : locale === 'ja' ? '週次コモディティスナップショット · ReserveWatch' : '주간 원자재 스냅숏 · ReserveWatch';
  const rows = SNAPSHOTS.map(s => {
    const c = (v: Severity) => s.tokens.filter(t => t.status === v).length;
    return `<li><a href="${esc(localizedHref(locale, `/snapshots/${s.week}`))}">${esc(s.week)}</a> <span class="muted">${esc(snapshotIndexClause(s, { critical: c('critical'), warn: c('warn'), ok: c('ok') }))}</span></li>`;
  }).join('');
  return page({
    title: title.slice(0, 60), description: pageNotice(locale, 'snapshot').slice(0, 155), path: localizedHref(locale, '/snapshots'), locale,
    alternates: alternatePathsFor('/snapshots'),
    body: `<div class="legal"><h1>${esc(title.replace(' · ReserveWatch', ''))}</h1><p class="notice">${esc(pageNotice(locale, 'snapshot'))}</p><ul>${rows}</ul></div>`,
  });
}
function localeSnapshot(week: string, locale: ProseLocale): string | null {
  const s = SNAPSHOTS.find(x => x.week === week);
  if (!s) return null;
  const titled = localeSnapshotCopy(locale, week);
  const rows = s.tokens.map(t => `<tr><td>${esc(t.name)}</td><td>${esc(legacyStatusWord(t.status, locale))}</td><td>${t.circulating == null ? esc(ui(locale).notMeasured) : esc(new Intl.NumberFormat(locale).format(t.circulating))}</td></tr>`).join('');
  const head = locale === 'es' ? '<th>Token</th><th>Etiqueta legada</th><th>Circulante</th>' : locale === 'ja' ? '<th>トークン</th><th>従来のラベル</th><th>流通</th>' : '<th>토큰</th><th>이전 라벨</th><th>유통</th>';
  const i = SNAPSHOTS.indexOf(s);
  return page({
    title: titled.title, description: pageNotice(locale, 'snapshot').slice(0, 155), path: localizedHref(locale, `/snapshots/${week}`), locale,
    alternates: alternatePathsFor(`/snapshots/${week}`),
    body: `<div class="legal"><h1>${esc(titled.h1)}</h1><p class="notice">${esc(pageNotice(locale, 'snapshot'))}</p>${snapshotLedgerIntro()}<h2>XRPL</h2><p class="muted">${esc(ledgerReadingLine('xrpl', s.ledgers?.xrpl.capturedAt ?? s.capturedAt, s.ledgers?.xrpl.ledgerIndex ?? s.ledgerIndex, locale))}</p><table><tr>${head}</tr>${rows}</table>${chainBlocksHtml(s, SNAPSHOTS[i + 1], locale)}</div>`,
  });
}
function localeBriefs(locale: ProseLocale): string {
  const title = locale === 'es' ? 'Notas fechadas · ReserveWatch' : locale === 'ja' ? '日付付きノート · ReserveWatch' : '날짜 노트 · ReserveWatch';
  const rows = BRIEFS.map(b => `<li><a href="${esc(localizedHref(locale, `/briefs/${b.slug}`))}">${esc(b.title)}</a> <span class="muted">${esc(b.date)}</span></li>`).join('');
  return page({
    title: title.slice(0, 60), description: pageNotice(locale, 'brief').slice(0, 155), path: localizedHref(locale, '/briefs'), locale,
    alternates: alternatePathsFor('/briefs'),
    body: `<div class="legal"><h1>${esc(ui(locale).briefs)}</h1><p class="notice">${esc(pageNotice(locale, 'brief'))}</p><ul>${rows}</ul></div>`,
  });
}
function localeBrief(slug: string, locale: ProseLocale): string | null {
  const b = BRIEFS.find(x => x.slug === slug);
  if (!b) return null;
  const titled = localeBriefCopy(locale, b);
  return page({
    title: titled.title, description: pageNotice(locale, 'brief').slice(0, 155), path: localizedHref(locale, `/briefs/${slug}`), locale,
    alternates: alternatePathsFor(`/briefs/${slug}`),
    body: `<div class="legal"><h1>${esc(titled.h1)}</h1><p class="notice">${esc(pageNotice(locale, 'brief'))}</p>${briefBodyHtml(b.bodyHtml)}</div>`,
  });
}
function localeAlerts(locale: ProseLocale): string {
  const title = locale === 'es' ? 'Cambios de lectura · ReserveWatch' : locale === 'ja' ? '読取りの変化 · ReserveWatch' : '판독 변화 · ReserveWatch';
  const head = locale === 'es' ? '<th>Cuándo</th><th>Token</th><th>Nota</th>' : locale === 'ja' ? '<th>いつ</th><th>トークン</th><th>ノート</th>' : '<th>언제</th><th>토큰</th><th>노트</th>';
  const rows = readAlerts().map(a => `<tr><td>${esc(a.at)}</td><td><a href="${esc(localizedHref(locale, `/token/${a.tokenId}`))}">${esc(a.tokenId)}</a></td><td>${esc(a.reasons.join(' '))}</td></tr>`).join('');
  return page({
    title: title.slice(0, 60), description: pageNotice(locale, 'alert').slice(0, 155), path: localizedHref(locale, '/alerts'), locale, refresh: true,
    alternates: alternatePathsFor('/alerts'),
    body: `<div class="legal"><h1>${esc(title.replace(' · ReserveWatch', ''))}</h1><p class="notice">${esc(pageNotice(locale, 'alert'))}</p><table><tr>${head}</tr>${rows}</table></div>`,
  });
}
function localeLearnIndex(locale: ProseLocale): string {
  const title = locale === 'es' ? 'Guías · ReserveWatch' : locale === 'ja' ? '案内 · ReserveWatch' : '안내 · ReserveWatch';
  const attestation = ['/learn/attestation-vs-audit-vs-proof-of-reserves', locale === 'es' ? 'Atestación, auditoría y prueba de reservas' : locale === 'ja' ? '証明、監査、準備金の証明' : '증명, 감사, 준비금 증명'] as const;
  const before = ['peg-vs-spot', 'unverified-listings', 'glossary', 'clawback-freeze-trust-lines', 'xrpl-lending-loans-collateral', 'stellar-gold-supply', 'xrpl-freeze-clawback-escrow', 'xrpl-lending-vault-glossary'];
  const after = ['how-diamond-tokenization-works', 'commodity-token-redemption', 'what-are-commodity-tokens', 'xrpl-amm-commodity-tokens', 'solana-commodity-token-supply', 'ethereum-commodity-token-supply', 'check-xrpl-gold-token-backing', 'stellar-gold-commodity-tokens', 'xrpl-silver-commodity-tokens', 'verify-paxg-reserves-on-chain', 'xrpl-gold-commodity-tokens'];
  const guides = [
    ...before.map(slug => [`/learn/${slug}`, localeLearnCopy(locale, slug).h1] as const),
    attestation,
    ...after.map(slug => [`/learn/${slug}`, localeLearnCopy(locale, slug).h1] as const),
  ];
  return page({
    title: title.slice(0, 60), description: pageNotice(locale, 'learn').slice(0, 155), path: localizedHref(locale, '/learn'), locale,
    alternates: alternatePathsFor('/learn'),
    body: `<div class="legal"><h1>${esc(ui(locale).learn)}</h1><p class="notice">${esc(pageNotice(locale, 'learn'))}</p><ul>${guides.map(([href, name]) => `<li><a href="${esc(localizedHref(locale, href))}">${esc(name)}</a></li>`).join('')}</ul></div>`,
  });
}
function localeLearnExtra(slug: string, locale: ProseLocale): string | null {
  const text: Record<string, Record<ProseLocale, string>> = {
    'solana-commodity-token-supply': {
      es: '<p>En Solana, un token es una cuenta de emisión (mint). El mint guarda el suministro total, los decimales, una autoridad de emisión opcional que puede crear más tokens y una autoridad de congelación opcional que puede congelar la cuenta de un tenedor. Sin autoridad de emisión, el suministro es fijo. Un mint de Token-2022 puede añadir un delegado permanente, que puede autorizar transferencias y quemas de cualquier cuenta, o una pausa. ReserveWatch lee el suministro con getTokenSupply y muestra las autoridades que devuelve el punto de acceso público. El suministro de Solana no se suma al de otras cadenas. Un recuento de tokens no muestra que el oro esté en una bóveda. No es asesoramiento. <a href="/learn/solana-commodity-token-supply">La guía en inglés</a> cita la documentación de Solana.</p>',
      ja: '<p>Solanaでは、トークンはミントアカウントです。ミントには総供給、小数桁、新しいトークンを作れる任意のミント権限、保有者のトークンアカウントを凍結できる任意の凍結権限があります。ミント権限がなければ供給は固定です。Token-2022のミントには、どのアカウントの移転やバーンも承認できる永続デリゲートや、一時停止を加えられます。ReserveWatchはgetTokenSupplyで供給を読み、公開エンドポイントが返す権限を示します。Solanaの供給は他のチェーンと足しません。トークンの数は、金が保管庫にあることを示しません。助言ではありません。<a href="/learn/solana-commodity-token-supply">英語の案内</a>はSolanaの公式文書を引用しています。</p>',
      ko: '<p>Solana에서 토큰은 민트 계정입니다. 민트에는 총공급, 소수 자릿수, 새 토큰을 만들 수 있는 선택적 민트 권한, 보유자의 토큰 계정을 동결할 수 있는 선택적 동결 권한이 있습니다. 민트 권한이 없으면 공급은 고정입니다. Token-2022 민트는 모든 계정의 이전과 소각을 승인할 수 있는 영구 위임자나 일시 중지를 추가할 수 있습니다. ReserveWatch는 getTokenSupply로 공급을 읽고 공개 엔드포인트가 돌려주는 권한을 보여 줍니다. Solana의 공급은 다른 체인과 더하지 않습니다. 토큰 수는 금이 금고에 있음을 보여 주지 않습니다. 자문이 아닙니다. <a href="/learn/solana-commodity-token-supply">영어 안내</a>는 Solana 공식 문서를 인용합니다.</p>',
    },
    'ethereum-commodity-token-supply': {
      es: '<p>En Ethereum, un token de oro es un contrato inteligente que sigue el estándar ERC-20 (EIP-20). El estándar da a cada token la función totalSupply(), que devuelve el suministro total. ReserveWatch la lee para PAX Gold (PAXG) y Tether Gold (XAUT). EIP-20 no define una pausa, una lista de bloqueo ni una congelación de direcciones. Un contrato puede añadirlas, y ReserveWatch lee las que cada contrato expone. El suministro de Ethereum no se suma al de otras cadenas. Un recuento de tokens no muestra que el oro esté en una bóveda. No es asesoramiento. <a href="/learn/ethereum-commodity-token-supply">La guía en inglés</a> cita EIP-20 y ERC-1967.</p>',
      ja: '<p>Ethereumでは、金のトークンはERC-20（EIP-20）に従うスマートコントラクトです。標準はすべてのトークンにtotalSupply()を与え、総供給を返します。ReserveWatchはPAX Gold（PAXG）とTether Gold（XAUT）についてそれを読みます。EIP-20は一時停止、ブロックリスト、アドレス凍結を定義していません。コントラクトが追加でき、ReserveWatchは各コントラクトが公開しているものを読みます。Ethereumの供給は他のチェーンと足しません。トークンの数は、金が保管庫にあることを示しません。助言ではありません。<a href="/learn/ethereum-commodity-token-supply">英語の案内</a>はEIP-20とERC-1967を引用しています。</p>',
      ko: '<p>Ethereum에서 금 토큰은 ERC-20(EIP-20)을 따르는 스마트 컨트랙트입니다. 이 표준은 모든 토큰에 총공급을 돌려주는 totalSupply() 함수를 줍니다. ReserveWatch는 PAX Gold(PAXG)와 Tether Gold(XAUT)에 대해 이를 읽습니다. EIP-20은 일시 중지, 차단 목록, 주소 동결을 정의하지 않습니다. 컨트랙트가 추가할 수 있으며 ReserveWatch는 각 컨트랙트가 공개하는 것을 읽습니다. Ethereum의 공급은 다른 체인과 더하지 않습니다. 토큰 수는 금이 금고에 있음을 보여 주지 않습니다. 자문이 아닙니다. <a href="/learn/ethereum-commodity-token-supply">영어 안내</a>는 EIP-20과 ERC-1967을 인용합니다.</p>',
    },
    'stellar-gold-supply': {
      es: '<p>En Stellar, ReserveWatch lee el suministro de cada token de oro commodity que publica su emisor, incluidos XAUm, VNXAU, XAUa, WisdomTree GOLD, Zeam XAUZ, United Coin UCC y MINTX GOLD. El suministro clásico sale de Horizon. El de un SEP-41 es <code>total_supply</code>. Las cifras no se suman entre cadenas. Un recuento de tokens no muestra que el oro esté en una bóveda. La lista está en <a href="/ledger/stellar">Stellar</a>. No es asesoramiento. <a href="/learn/stellar-gold-supply">La guía en inglés</a> cita la documentación de Horizon.</p>',
      ja: '<p>Stellarでは、ReserveWatchは発行者が公開する金のコモディティトークンの供給を読みます。XAUm、VNXAU、XAUa、WisdomTree GOLD、Zeam XAUZ、United Coin UCC、MINTX GOLDを含みます。クラシックの供給はHorizonです。SEP-41は<code>total_supply</code>です。数値は他の台帳と足しません。トークンの数は、金が保管庫にあることを示しません。一覧は<a href="/ledger/stellar">Stellar</a>です。助言ではありません。</p>',
      ko: '<p>Stellar에서 ReserveWatch는 발행자가 공개한 금 원자재 토큰의 공급을 읽습니다. XAUm, VNXAU, XAUa, WisdomTree GOLD, Zeam XAUZ, United Coin UCC, MINTX GOLD이 포함됩니다. 클래식 공급은 Horizon입니다. SEP-41은 <code>total_supply</code>입니다. 수치는 다른 원장과 더하지 않습니다. 토큰 수는 금이 금고에 있음을 보여 주지 않습니다. 목록은 <a href="/ledger/stellar">Stellar</a>입니다. 자문이 아닙니다.</p>',
    },
    'xrpl-freeze-clawback-escrow': {
      es: '<p>Congelar, clawback y el depósito en garantía son tres ajustes distintos en el XRP Ledger. La enmienda TokenEscrow (XLS-85) se activó en mainnet el 2026-02-12. Un token de línea de confianza solo puede quedar en escrow si el emisor activó Allow Trust Line Locking. Esa marca se puede apagar después; el clawback, una vez activo, no. Ningún ajuste muestra que haya metal en una bóveda. No es asesoramiento. <a href="https://xrpl.org/docs/concepts/payment-types/escrow">Escrow en xrpl.org</a>.</p>',
      ja: '<p>凍結、Clawback、エスクローはXRP Ledgerの別々の設定です。TokenEscrow改正（XLS-85）は2026-02-12にメインネットで有効になりました。トラストラインのトークンをエスクローに置くには、発行者がAllow Trust Line Lockingをオンにする必要があります。このフラグは後から消せます。Clawbackは一度オンにすると消せません。どの設定も、金属が保管庫にあることは示しません。助言ではありません。</p>',
      ko: '<p>동결, Clawback, 에스크로는 XRP Ledger의 서로 다른 설정입니다. TokenEscrow 개정(XLS-85)은 2026-02-12에 메인넷에서 켜졌습니다. 트러스트라인 토큰을 에스크로에 두려면 발행자가 Allow Trust Line Locking을 켜야 합니다. 이 플래그는 나중에 끌 수 있습니다. Clawback은 한 번 켜면 끌 수 없습니다. 어떤 설정도 금속이 금고에 있는지를 보여 주지 않습니다. 자문이 아닙니다.</p>',
    },
    'xrpl-lending-vault-glossary': {
      es: '<p>SingleAssetVault (XLS-65) es una bóveda de un solo activo. LendingProtocol (XLS-66) añade un LoanBroker y préstamos a plazo fijo. Esos préstamos no tienen garantía en el libro: la entrada Loan no tiene un activo de garantía. La cobertura de primera pérdida es capital opcional del broker, no colateral del préstamo. La utilización usa AssetsTotal y AssetsAvailable. Un préstamo impaired tiene la marca lsfLoanImpaired. La fecha de pago es NextPaymentDueDate. El interés de caja se aplica cuando LEVersion es 1. No es asesoramiento ni una auditoría. <a href="/learn/xrpl-lending-loans-collateral">La guía de préstamos</a>.</p>',
      ja: '<p>SingleAssetVault（XLS-65）は単一資産のボールトです。LendingProtocol（XLS-66）はLoanBrokerと固定期間のローンを足します。そのローンに台帳上の担保はありません。Loanエントリに担保資産の欄はありません。ファーストロスのカバーはブローカーの任意の資本であり、ローンの担保ではありません。利用率はAssetsTotalとAssetsAvailableから読みます。impairedのローンはlsfLoanImpairedが立っています。支払期日はNextPaymentDueDateです。現金主義の利息はLEVersionが1のときに使います。助言でも監査でもありません。</p>',
      ko: '<p>SingleAssetVault(XLS-65)는 단일 자산 볼트입니다. LendingProtocol(XLS-66)은 LoanBroker와 고정 기간 대출을 더합니다. 그 대출에는 원장 위 담보가 없습니다. Loan 항목에 담보 자산 칸이 없습니다. 선순위 손실 커버는 브로커의 선택적 자본이며 대출의 담보가 아닙니다. 이용률은 AssetsTotal과 AssetsAvailable에서 읽습니다. impaired 대출은 lsfLoanImpaired가 켜져 있습니다. 지급 기일은 NextPaymentDueDate입니다. 현금주의 이자는 LEVersion이 1일 때 씁니다. 자문도 감사도 아닙니다.</p>',
    },
    'what-are-commodity-tokens': {
      es: '<p>Un token commodity es un registro en un libro público. Representa un reclamo sobre una materia física guardada fuera de la cadena, o una exposición a su precio. El token no es el metal. Un token que el emisor dice respaldado no es lo mismo que uno que solo sigue un precio. El libro puede mostrar el suministro y las marcas del emisor. No muestra que haya barras en una bóveda. ReserveWatch no ha revisado ninguna bóveda. No es asesoramiento. <a href="/learn/what-are-commodity-tokens">La guía en inglés</a> se revisó el 2026-12-09.</p>',
      ja: '<p>コモディティトークンは公開台帳上の記録です。チェーンの外で保有される現物への請求、またはその価格へのエクスポージャーを表します。トークンは金属そのものではありません。発行者が裏付けを述べるトークンと、価格だけを追うトークンは別です。台帳は供給と発行者の印を示せます。保管庫のバーは示せません。ReserveWatchは保管庫を確認していません。助言ではありません。<a href="/learn/what-are-commodity-tokens">英語の案内</a>の見直し日は2026-12-09です。</p>',
      ko: '<p>원자재 토큰은 공개 원장의 기록입니다. 체인 밖에서 보관되는 실물에 대한 청구이거나, 그 가격에 대한 노출입니다. 토큰은 금속 자체가 아닙니다. 발행자가 담보를 말한 토큰과 가격만 따르는 토큰은 다릅니다. 원장은 공급과 발행자 표시를 보여 줄 수 있습니다. 금고의 바는 보여 주지 않습니다. ReserveWatch는 금고를 확인하지 않았습니다. 자문이 아닙니다. <a href="/learn/what-are-commodity-tokens">영어 안내</a>의 검토일은 2026-12-09입니다.</p>',
    },
    'xrpl-amm-commodity-tokens': {
      es: '<p>El XRP Ledger tiene un AMM nativo, activado el 2024-03-22. Cada pool tiene dos activos y el precio es la razón de esas dos cantidades. Para un token commodity, ese precio es una señal de mercado, no el spot y no una prueba de bóveda. Un pool fino puede mostrar un precio engañoso. AMMClawback, activado el 2025-01-30, permite recuperar tokens depositados en un pool cuando el emisor tiene clawback. No es asesoramiento. <a href="/learn/xrpl-amm-commodity-tokens">La guía en inglés</a>.</p>',
      ja: '<p>XRP LedgerにはネイティブのAMMがあり、2024-03-22に有効になりました。各プールは二つの資産を持ち、価格は二つの残高の比です。コモディティトークンにとって、その価格は市場の一つの信号であり、スポットでも保管庫の証明でもありません。薄いプールは誤った価格を示し得ます。AMMClawbackは2025-01-30に有効になり、Clawbackがオンの発行者はプールに預けられたトークンを引き戻せます。助言ではありません。<a href="/learn/xrpl-amm-commodity-tokens">英語の案内</a>。</p>',
      ko: '<p>XRP Ledger에는 네이티브 AMM이 있으며 2024-03-22에 켜졌습니다. 각 풀은 자산 두 개를 보유하고 가격은 그 두 잔액의 비율입니다. 원자재 토큰에서 그 가격은 시장 신호 하나이며 현물도 금고의 증거도 아닙니다. 얇은 풀은 엇나간 가격을 보일 수 있습니다. AMMClawback은 2025-01-30에 켜졌고, Clawback이 켜진 발행자는 풀에 넣은 토큰을 거둬 갈 수 있습니다. 자문이 아닙니다. <a href="/learn/xrpl-amm-commodity-tokens">영어 안내</a>.</p>',
    },
    'check-xrpl-gold-token-backing': {
      es: '<p>Para comprobar si un token de oro commodity en XRPL está respaldado, lea el suministro en las líneas de confianza, la cuenta emisora y sus marcas, y luego el informe del emisor. El libro no muestra la bóveda. Si falta una cifra, la página en inglés dice Not measured. No es asesoramiento. <a href="/learn/check-xrpl-gold-token-backing">La guía en inglés</a>.</p>',
      ja: '<p>XRPLの金コモディティトークンの裏付けを見るには、トラストラインの供給、発行口座とそのフラグ、そして発行者の報告書を読みます。台帳は保管庫を示しません。数値が無い欄は英語版で Not measured です。助言ではありません。<a href="/learn/check-xrpl-gold-token-backing">英語の案内</a>。</p>',
      ko: '<p>XRPL 금 원자재 토큰의 담보를 보려면 트러스트 라인의 공급, 발행 계정과 그 표시, 그리고 발행자 보고서를 읽습니다. 원장은 금고를 보여 주지 않습니다. 수치가 없으면 영어 페이지에 Not measured라고 나옵니다. 자문이 아닙니다. <a href="/learn/check-xrpl-gold-token-backing">영어 안내</a>.</p>',
    },
    'stellar-gold-commodity-tokens': {
      es: '<p>ReserveWatch sigue tokens de oro commodity en Stellar y lista cada suministro por separado. VNXAU y XAUm en Solana son otras filas y no se suman. Si falta el suministro, la página dice Not measured. No es una inspección de bóveda. <a href="/learn/stellar-gold-commodity-tokens">La guía en inglés</a>. El método está en <a href="/learn/stellar-gold-supply">el suministro de Stellar</a>.</p>',
      ja: '<p>ReserveWatchがStellarで追う金コモディティトークンは、供給を台帳ごとに分けて示します。SolanaのVNXAUとXAUmは別の行で、足しません。供給が無いときは Not measured です。保管庫の検査ではありません。<a href="/learn/stellar-gold-commodity-tokens">英語の案内</a>。</p>',
      ko: '<p>ReserveWatch가 Stellar에서 따르는 금 원자재 토큰은 공급을 원장별로 나눕니다. Solana의 VNXAU와 XAUm은 다른 행이며 더하지 않습니다. 공급이 없으면 Not measured입니다. 금고 검사가 아닙니다. <a href="/learn/stellar-gold-commodity-tokens">영어 안내</a>.</p>',
    },
    'xrpl-silver-commodity-tokens': {
      es: '<p>Los tokens de plata commodity que ReserveWatch sigue en XRPL tienen su propio suministro, una lectura de paridad cuando existe, y el estado de la atestación. No hay plata seguida en Solana. La plata de Stellar es otra lista y no se suma. Not measured significa que no hay cifra. No es asesoramiento. <a href="/learn/xrpl-silver-commodity-tokens">La guía en inglés</a>.</p>',
      ja: '<p>ReserveWatchがXRPLで追う銀のコモディティトークンには、供給、価格があるときのペッグ、証明の状態が並びます。Solanaの銀は追っていません。Stellarの銀は別の一覧で、足しません。数値がない欄は Not measured です。助言ではありません。<a href="/learn/xrpl-silver-commodity-tokens">英語の案内</a>。</p>',
      ko: '<p>ReserveWatch가 XRPL에서 따르는 은 원자재 토큰은 공급, 가격이 있을 때의 페그, 증명 상태를 보여 줍니다. Solana의 은은 따르지 않습니다. Stellar의 은은 다른 목록이며 더하지 않습니다. 수치가 없으면 Not measured입니다. 자문이 아닙니다. <a href="/learn/xrpl-silver-commodity-tokens">영어 안내</a>.</p>',
    },
    'verify-paxg-reserves-on-chain': {
      es: '<p>Para verificar las reservas commodity de PAXG en la cadena, lea el suministro emitido en cada libro por separado y compárelo con la atestación mensual de Paxos. El suministro on-chain no muestra la bóveda. No se suman las cadenas. No es asesoramiento. <a href="/learn/verify-paxg-reserves-on-chain">La guía en inglés</a>.</p>',
      ja: '<p>PAXGのコモディティ準備をオンチェーンで見るには、各台帳の発行供給を別々に読み、Paxosの月次証明と比べます。オンチェーン供給は保管庫を示しません。台帳をまたいで足しません。助言ではありません。<a href="/learn/verify-paxg-reserves-on-chain">英語の案内</a>。</p>',
      ko: '<p>PAXG 원자재 준비금을 온체인에서 보려면 각 원장의 발행 공급을 따로 읽고 Paxos의 월간 증명과 비교합니다. 온체인 공급은 금고를 보여 주지 않습니다. 원장을 넘어 더하지 않습니다. 자문이 아닙니다. <a href="/learn/verify-paxg-reserves-on-chain">영어 안내</a>.</p>',
    },
    'xrpl-gold-commodity-tokens': {
      es: '<p>ReserveWatch sigue tokens de oro commodity en XRPL: IOU nativos, PAXG puenteado de Axelar, y el listado GOLD no verificado. Cada suministro es de este libro. Si falta una cifra, la página dice Not measured. No es una inspección de bóveda. <a href="/learn/xrpl-gold-commodity-tokens">La guía en inglés</a>.</p>',
      ja: '<p>ReserveWatchがXRPLで追う金のコモディティトークンは、ネイティブIOU、AxelarのブリッジPAXG、未確認のGOLD上場です。供給はこの台帳だけです。数値が無いときは Not measured です。保管庫の検査ではありません。<a href="/learn/xrpl-gold-commodity-tokens">英語の案内</a>。</p>',
      ko: '<p>ReserveWatch가 XRPL에서 따르는 금 원자재 토큰은 네이티브 IOU, Axelar 브리지 PAXG, 확인되지 않은 GOLD 상장입니다. 공급은 이 원장만입니다. 수치가 없으면 Not measured입니다. 금고 검사가 아닙니다. <a href="/learn/xrpl-gold-commodity-tokens">영어 안내</a>.</p>',
    },
  };
  return text[slug]?.[locale] ?? null;
}

function localeLearn(slug: string, locale: ProseLocale): string | null {
  const known = ['peg-vs-spot', 'unverified-listings', 'glossary', 'clawback-freeze-trust-lines', 'xrpl-lending-loans-collateral', 'how-diamond-tokenization-works', 'commodity-token-redemption', 'what-are-commodity-tokens', 'xrpl-amm-commodity-tokens', 'stellar-gold-supply', 'xrpl-freeze-clawback-escrow', 'xrpl-lending-vault-glossary', 'solana-commodity-token-supply', 'ethereum-commodity-token-supply', 'check-xrpl-gold-token-backing', 'stellar-gold-commodity-tokens', 'xrpl-silver-commodity-tokens', 'verify-paxg-reserves-on-chain', 'xrpl-gold-commodity-tokens'];
  if (!known.includes(slug)) return null;
  const titled = localeLearnCopy(locale, slug);
  const extra = localeLearnExtra(slug, locale);
  const body = extra ?? (slug === 'xrpl-lending-loans-collateral'
    ? (locale === 'es'
      ? '<p>En el XRP Ledger, un préstamo del protocolo de crédito es un préstamo a plazo fijo sin garantía en el libro. No hay un campo de activo de garantía en la entrada Loan. Si se publican registros, <code>collateral_asset</code> es <code>null</code>. Un campo ausente no es un cero de garantía. La cobertura de primera pérdida (CoverAvailable, CoverRateMinimum, CoverRateLiquidation) es capital opcional del broker, no colateral del préstamo. LendingProtocolV1_1 permite crear un broker nuevo solo contra una bóveda cerrada. No es asesoramiento, no es una auditoría y no afirma que una bóveda haya sido verificada.</p>'
      : locale === 'ja'
        ? '<p>XRP Ledgerでは、貸付プロトコルのローンは台帳上は無担保の固定期間ローンです。Loanエントリに担保資産の欄はありません。記録を公開する場合、<code>collateral_asset</code>は<code>null</code>です。欄が無いことは担保のゼロではありません。ファーストロスのカバー（CoverAvailable、CoverRateMinimum、CoverRateLiquidation）はブローカーの任意の資本であり、ローンの担保ではありません。LendingProtocolV1_1では、新しいブローカーはクローズドエンドのボールトに対してだけ作れます。助言でも監査でも、保管庫を検証したという主張でもありません。</p>'
        : '<p>XRP Ledger에서 대출 프로토콜의 대출은 원장 위에서 담보 없는 고정 기간 대출입니다. Loan 항목에 담보 자산 칸이 없습니다. 기록을 공개하면 <code>collateral_asset</code>은 <code>null</code>입니다. 칸이 없는 것은 담보의 0이 아닙니다. 선순위 손실 커버(CoverAvailable, CoverRateMinimum, CoverRateLiquidation)는 브로커의 선택적 자본이며 대출의 담보가 아닙니다. LendingProtocolV1_1에서는 새 브로커를 폐쇄형 볼트에 대해서만 만들 수 있습니다. 자문도 감사도, 금고를 검증했다는 주장도 아닙니다.</p>')
    : slug === 'peg-vs-spot'
      ? (locale === 'es'
        ? `<p>La paridad es la distancia entre el precio en la cadena y el spot del metal. En XRPL solo se marca cuando los pools AMM tienen al menos unos ${n0(LOW_LIQ_USD)} USD. En Solana y Stellar solo se marca una cotización con liquidez de al menos ${n0(CHAIN_PEG_LIQ_USD)} USD. En Ethereum no se lee un precio frente al spot y se muestra como no medido. En XRPL, por debajo de ${PEG_WARN_PCT}% está cerca del spot. Desde ahí y por debajo de ${PEG_CRIT_PCT}% es precaución. ${PEG_CRIT_PCT}% o más, en un pool profundo, es crítico. Un pool fino o inexistente es no medible, no una paridad rota. El precio de mercado puede salir de un libro de órdenes o de un pool en la cadena. No es prueba de que el metal esté en una bóveda. Revisado el 2026-12-09. <a href="/learn/what-are-commodity-tokens">Qué es un token commodity</a>. <a href="/learn/xrpl-amm-commodity-tokens">Pools AMM</a>.</p>`
        : locale === 'ja'
          ? `<p>ペッグはチェーン上の価格と金属のスポットとの距離です。XRPLではAMMプールが少なくともおよそ${n0(LOW_LIQ_USD)}米ドルあるときだけ扱います。SolanaとStellarでは、流動性が少なくとも${n0(CHAIN_PEG_LIQ_USD)}米ドルの気配値だけを扱います。Ethereumではスポットとの価格差を読まず、未測定と表示します。XRPLでは${PEG_WARN_PCT}%未満はスポットに近いです。そこから${PEG_CRIT_PCT}%未満は注意です。深いプールで${PEG_CRIT_PCT}%以上は重大です。薄いプールやプールがないことは測定できないのであり、ペッグの破綻ではありません。市場価格は注文板またはチェーン上のプールから来ます。金属が保管庫にある証明ではありません。見直し日は2026-12-09です。<a href="/learn/what-are-commodity-tokens">コモディティトークン</a>。<a href="/learn/xrpl-amm-commodity-tokens">AMMプール</a>。</p>`
          : `<p>페그는 체인 위 가격과 금속 현물 사이의 거리입니다. XRPL에서는 AMM 풀이 적어도 약 ${n0(LOW_LIQ_USD)}달러일 때만 다룹니다. Solana와 Stellar에서는 유동성이 적어도 ${n0(CHAIN_PEG_LIQ_USD)}달러인 호가만 다룹니다. Ethereum에서는 현물 대비 가격을 읽지 않고 측정되지 않음으로 표시합니다. XRPL에서 ${PEG_WARN_PCT}% 미만은 현물에 가깝습니다. 거기서 ${PEG_CRIT_PCT}% 미만은 주의입니다. 깊은 풀에서 ${PEG_CRIT_PCT}% 이상은 중대입니다. 얇거나 없는 풀은 측정할 수 없음이지 깨진 페그가 아닙니다. 시장 가격은 주문장이나 체인 위 풀에서 옵니다. 금속이 금고에 있다는 증거가 아닙니다. 검토일은 2026-12-09입니다. <a href="/learn/what-are-commodity-tokens">원자재 토큰</a>. <a href="/learn/xrpl-amm-commodity-tokens">AMM 풀</a>.</p>`)
      : slug === 'unverified-listings'
        ? (locale === 'es'
          ? '<p>«Unverified listing» significa que la lista publicada del proyecto no incluye la cuenta del emisor. La comparación lo muestra como conflicto de registros. «Issuer link unconfirmed» significa que terceros atribuyen la cuenta, pero el proyecto no publica una página ni un xrp-ledger.toml que la liste. Nada contradice el enlace. Ninguna etiqueta es una acusación ni dice que el token carezca de respaldo. No es una auditoría.</p>'
          : locale === 'ja'
            ? '<p>「Unverified listing」は、プロジェクトの公開一覧に発行者口座が無いことを意味します。比較は記録の衝突として示します。「Issuer link unconfirmed」は、第三者が口座をプロジェクトに結び付けるものの、プロジェクトがページもxrp-ledger.tomlも出していないことを意味します。リンクを否定するものはありません。どちらのラベルも告発ではなく、トークンに裏付けがないとも述べません。監査ではありません。</p>'
            : '<p>«Unverified listing»은 프로젝트의 공개 목록에 발행자 계정이 없다는 뜻입니다. 비교는 기록 충돌로 보여 줍니다. «Issuer link unconfirmed»는 제3자가 계정을 프로젝트에 돌리지만, 프로젝트가 페이지나 xrp-ledger.toml을 내지 않는다는 뜻입니다. 연결을 부정하는 것은 없습니다. 두 라벨 모두 고발이 아니고, 토큰에 담보가 없다고 말하지 않습니다. 감사가 아닙니다.</p>')
        : slug === 'glossary'
          ? (locale === 'es'
            ? '<p>Línea de confianza: el enlace que hay que abrir para tener un token. Clawback: el emisor puede retirar tokens si activó allowTrustLineClawback. Global Freeze: detiene el token para todos. NoFreeze: renuncia a la congelación individual y a deep freeze, no a Global Freeze. RequireAuth: el emisor aprueba cada línea. AMM TVL: el valor en dólares del pool. Paridad: distancia al spot, solo si el pool es profundo. Suministro circulante: obligaciones menos tesorería. En Solana, la autoridad de emisión puede crear tokens y la de congelación puede congelar una cuenta. En Stellar, AUTH_REQUIRED, AUTH_REVOCABLE y AUTH_CLAWBACK_ENABLED son marcas del emisor. En Ethereum, totalSupply() devuelve el suministro total. Cuenta tokens, no prueba el metal. OK, WARN y CRITICAL son el agregado legado, no una recomendación.</p>'
            : locale === 'ja'
              ? '<p>トラストラインは、トークンを持つために開く接続です。Clawbackは、allowTrustLineClawbackがオンなら発行者がトークンを引き戻せることです。Global Freezeは全員の移動を止めます。NoFreezeは個別凍結とディープフリーズの放棄であり、Global Freezeを止めません。RequireAuthは各ラインの承認です。AMM TVLはプールのドル価値です。ペッグはスポットとの距離で、プールが深いときだけです。流通供給は債務から財務を引いたものです。Solanaではミント権限が新しいトークンを作れ、凍結権限がアカウントを凍結できます。StellarのAUTH_REQUIRED、AUTH_REVOCABLE、AUTH_CLAWBACK_ENABLEDは発行者のフラグです。EthereumではERC-20のtotalSupply()が総供給を返します。トークンを数え、金属は証明しません。OK、WARN、CRITICALは従来の総合であり、推奨ではありません。</p>'
              : '<p>트러스트 라인은 토큰을 보유하려고 여는 연결입니다. Clawback은 allowTrustLineClawback이 켜져 있으면 발행자가 토큰을 거둬 갈 수 있다는 뜻입니다. Global Freeze는 모두의 이동을 멈춥니다. NoFreeze는 개별 동결과 딥 프리즈의 포기이며 Global Freeze를 막지 않습니다. RequireAuth는 각 라인의 승인입니다. AMM TVL은 풀의 달러 가치입니다. 페그는 현물과의 거리이며 풀이 깊을 때만입니다. 유통 공급은 채무에서 금고를 뺀 값입니다. Solana에서는 민트 권한이 새 토큰을 만들 수 있고 동결 권한이 계정을 동결할 수 있습니다. Stellar의 AUTH_REQUIRED, AUTH_REVOCABLE, AUTH_CLAWBACK_ENABLED는 발행자 플래그입니다. Ethereum에서는 ERC-20의 totalSupply()가 총공급을 돌려줍니다. 토큰을 세지 금속을 증명하지 않습니다. OK, WARN, CRITICAL은 이전 종합이며 추천이 아닙니다.</p>')
          : slug === 'how-diamond-tokenization-works'
            ? (locale === 'es'
              ? '<p>¿Cómo funciona la tokenización de diamantes? Un emisor registra un reclamo en un libro. El reclamo puede apuntar a una piedra, a un lote o a una parte de una colección. Un custodio guarda la piedra, o dice guardarla. El token no es el diamante. El libro puede mostrar el emisor, el suministro y los controles del emisor. No muestra que la piedra exista, esté en una bóveda, coincida con un informe de graduación o tenga un precio correcto. El tenedor depende de los términos del emisor para cualquier reembolso. No hay un precio spot único, a diferencia del oro LBMA. No es asesoramiento, y ReserveWatch no ha revisado ninguna bóveda. Revisado el 2026-12-30.</p>'
              : locale === 'ja'
                ? '<p>ダイヤモンドのトークン化はどのように機能しますか。発行者は台帳に請求を記録します。請求は一つの石、一つのロット、またはコレクションの持分を指すことがあります。保管者は石を持つか、持つと述べます。トークンはダイヤモンドそのものではありません。台帳は発行者、供給、発行者の制御を示せます。石が存在すること、保管庫にあること、鑑定レポートと一致すること、価格が正しいことは示せません。保有者は償還について発行者の条件に依ります。LBMAの金のような単一のスポット価格はありません。助言ではなく、ReserveWatchは保管庫を確認していません。見直し日は2026-12-30です。</p>'
                : '<p>다이아몬드 토큰화는 어떻게 작동합니까? 발행자는 원장에 청구를 기록합니다. 청구는 돌 하나, 묶음, 또는 컬렉션의 지분을 가리킬 수 있습니다. 수탁자는 돌을 보관하거나 보관한다고 말합니다. 토큰은 다이아몬드 자체가 아닙니다. 원장은 발행자, 공급, 발행자 통제를 보여 줄 수 있습니다. 돌이 존재하는지, 금고에 있는지, 감정 보고서와 맞는지, 가격이 맞는지는 보여 주지 않습니다. 보유자는 상환에 대해 발행자 조건에 기댑니다. LBMA 금과 같은 하나의 현물 가격은 없습니다. 자문이 아니며 ReserveWatch는 금고를 확인하지 않았습니다. 검토일은 2026-12-30입니다.</p>')
            : slug === 'commodity-token-redemption'
              ? (locale === 'es'
                ? '<p>El reembolso es pedir al emisor metal o dinero según sus términos. Una transferencia en un mercado secundario no es un reembolso. A menudo solo un cliente que el emisor ya comprobó puede reembolsar, y el metal físico puede exigir una barra entera. En XRPL, enviar el token a la cuenta emisora lo destruye. Una promesa de reembolso no es una prueba de reservas. La carta de NYDFS del 8 de junio de 2022 trata de stablecoins en dólares, no de tokens de oro.</p>'
                : locale === 'ja'
                  ? '<p>償還は、発行者の条件に従って金属または現金を求める手続きです。二次市場での移転は償還ではありません。多くの場合、発行者が確認した顧客だけが償還でき、現物は一本のバーを要することがあります。XRPLでは、発行口座へトークンを送ると破棄されます。償還の約束は準備金の証明ではありません。NYDFSの2022年6月8日の書簡は米ドル建てのステーブルコインについてであり、金のトークンには当てはまりません。</p>'
                  : '<p>상환은 발행자의 조건에 따라 금속이나 현금을 요청하는 절차입니다. 2차 시장의 이전은 상환이 아닙니다. 대개 발행자가 확인한 고객만 상환할 수 있고, 실물은 바 한 개를 요구할 수 있습니다. XRPL에서는 발행 계정으로 토큰을 보내면 소멸합니다. 상환 약속은 준비금 증명이 아닙니다. NYDFS의 2022년 6월 8일 서한은 미국 달러 스테이블코인에 관한 것이며 금 토큰에는 적용되지 않습니다.</p>')
              : (locale === 'es'
            ? '<p>En el XRP Ledger hay que abrir una línea de confianza para tener el token de un emisor. El emisor puede congelar una línea. Deep freeze, activo en mainnet desde el 2025-05-04, también impide recibir. Global Freeze detiene el token entre tenedores. NoFreeze renuncia a la congelación individual y a deep freeze, pero no impide activar Global Freeze. Si allowTrustLineClawback está activo, el emisor puede retirar tokens. Solana tiene autoridad de emisión y de congelación, y un delegado permanente en Token-2022. Stellar usa AUTH_REQUIRED, AUTH_REVOCABLE, AUTH_CLAWBACK_ENABLED y AUTH_IMMUTABLE. EIP-20 no define una pausa. Esas marcas no dicen si hay metal en una bóveda. No es asesoramiento.</p>'
            : locale === 'ja'
              ? '<p>XRP Ledgerでは、発行者のトークンを持つ前にトラストラインを開きます。発行者は一本のラインを凍結できます。ディープフリーズは2025-05-04にメインネットで有効になり、受け取りも止めます。Global Freezeは保有者間の移動を止めます。NoFreezeは個別凍結とディープフリーズの放棄であり、Global Freezeは止めません。allowTrustLineClawbackがオンなら、発行者はトークンを引き戻せます。Solanaにはミント権限と凍結権限があり、Token-2022には永続デリゲートがあります。StellarはAUTH_REQUIRED、AUTH_REVOCABLE、AUTH_CLAWBACK_ENABLED、AUTH_IMMUTABLEを使います。EIP-20は一時停止を定義しません。これらの印は金属が保管庫にあるかは言いません。助言ではありません。</p>'
              : '<p>XRP Ledger에서는 발행자의 토큰을 보유하기 전에 트러스트 라인을 엽니다. 발행자는 라인 하나를 동결할 수 있습니다. 딥 프리즈는 2025-05-04에 메인넷에서 켜졌고 받기도 막습니다. Global Freeze는 보유자 사이의 이동을 멈춥니다. NoFreeze는 개별 동결과 딥 프리즈의 포기이며 Global Freeze를 막지 않습니다. allowTrustLineClawback이 켜져 있으면 발행자가 토큰을 거둬 갈 수 있습니다. Solana에는 발행 권한과 동결 권한이 있고 Token-2022에는 영구 위임자가 있습니다. Stellar는 AUTH_REQUIRED, AUTH_REVOCABLE, AUTH_CLAWBACK_ENABLED, AUTH_IMMUTABLE을 씁니다. EIP-20은 일시 중지를 정의하지 않습니다. 이 표시는 금속이 금고에 있는지를 말하지 않습니다. 자문이 아닙니다.</p>'));
  return page({
    title: titled.title, description: pageNotice(locale, 'learn').slice(0, 155), path: localizedHref(locale, `/learn/${slug}`), locale,
    alternates: alternatePathsFor(`/learn/${slug}`),
    body: `<div class="legal"><h1>${esc(titled.h1)}</h1><p class="notice">${esc(pageNotice(locale, 'learn'))}</p>${learnFiguresHtml(slug, learnFigureInput())}${body}</div>`,
  });
}

export { app };
