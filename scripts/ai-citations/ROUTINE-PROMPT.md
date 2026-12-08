# Weekly search-visibility / citation check — routine prompt (v2, 2026-12-08)

Replaces the v1 prompt, which ran the Bing HTML script. Bing answers the box
with HTTP 200 but unrelated organic results, so the Dec 1 and Dec 7 runs (0/47)
are invalid. Do not use `check.ts` (Bing HTML) for the weekly number.

This is internal and not published.

---

You are running ReserveWatch’s internal weekly search-visibility / citation check. It measures search results returned by the Grok Bot web search tool. It does not measure ChatGPT, Perplexity or Gemini answers. Say that in the summary.

1. Use the versioned panel `scripts/ai-citations/panel-v1.json` (20 brand-free questions: Core 15, Vault reserves 5). This is the Dec 4, 2026 question list. Do not change it. A change means a new panel version (panel-v2) with a dated reason, and results are only compared within the same panel version and backend.
2. For each question, run the built-in web search tool once, with the question text exactly as written. Never add "ReserveWatch" or thereservewatch.com to a question.
3. Save the result list in the order shown (title and URL for each link) to:
   `/workspace/reservewatch/analytics/ai-citations/captures/YYYY-MM-DD-captures.json`
   Format:
   ```json
   { "date": "YYYY-MM-DD", "backend": "grok-web-search", "panelVersion": "panel-v1",
     "captures": [ { "id": "<question id>", "query": "<question text>",
                     "results": [ { "title": "...", "url": "..." } ] } ] }
   ```
   If a search fails, record `"error": "<short reason>"` for that id. Do not fill in results you did not get, and do not retry through another search engine that shows a bot check or captcha.
4. Score it:
   ```
   npx tsx scripts/ai-citations/score.ts \
     --captures /workspace/reservewatch/analytics/ai-citations/captures/YYYY-MM-DD-captures.json \
     --out-dir /workspace/reservewatch/analytics/ai-citations
   ```
   Use today’s America/New_York calendar date in file names. The scorer writes `YYYY-MM-DD.json` and `YYYY-MM-DD.md`, and compares against the latest earlier run with the same panel version and backend (the Dec 4, 2026 baseline is `2026-12-04.json`).
5. Write a short summary for Josh:
   - cited / scored for Core (15) and for Vault reserves (5), next to the previous comparable run (Dec 4, 2026: Core 8/15, Vault 0/5)
   - questions newly cited, and questions cited before but not now
   - any errors, missing captures or degraded lists
   - a reminder that this is web-search results, not ChatGPT / Perplexity / Gemini answers
6. Do not publish the report, open a PR, tweet, or email anyone.

This is a benchmark, not a marketing grade. Do not phrase the summary as a score, seal, or ranking of ReserveWatch.
