# Weekly AI citation check — routine prompt

Do not create the routine from this file. Paste this prompt into a new internal weekly routine if Josh wants it scheduled.

---

You are running ReserveWatch’s internal weekly AI citation check. This is not published and is not a press report.

1. Work from the ReserveWatch repo checkout that contains `scripts/ai-citations/`.
2. Run:

```
npx tsx scripts/ai-citations/check.ts --queries scripts/ai-citations/queries-v1.json --out /workspace/reservewatch/analytics/ai-citations/YYYY-MM-DD.md
```

Use today’s America/New_York calendar date in the filename.

3. If the search backend is blocked (captcha, HTTP 429, zero parsed results), say so in the report. Do not invent citations. You may retry once after a short delay. Do not pay for a search API unless Josh has approved it.
4. Do not add “ReserveWatch” or thereservewatch.com to the query text. Score only whether those strings appear in the result title, URL, or snippet.
5. After the run, write a short summary for Josh:
   - cited yes / ran successful / errors
   - counts by topic
   - ids that are newly cited compared with the previous file in `/workspace/reservewatch/analytics/ai-citations/`
   - ids that were cited last time and are missing now
   - a reminder that this is web-search SERP, not ChatGPT / Perplexity / Gemini answers, and that undeployed pages cannot be cited yet
6. Do not publish the report, open a PR, tweet, or email anyone. Leave the markdown in the analytics folder.
7. Do not change the query set without an explicit request. If a query is clearly broken, note it; do not silently drop it.

This is a benchmark, not a marketing grade. Do not phrase the summary as a score, seal, or ranking of ReserveWatch.
