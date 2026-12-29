# News translations

Each news item keeps the published headline, the outlet name, and the source URL exactly as they appeared. ReserveWatch does not republish the article.

The item may also carry our own short summary in Spanish, Japanese, and Korean:

```json
"i18n": {
  "es": { "summary": "…", "whyItMatters": "…" },
  "ja": { "summary": "…", "whyItMatters": "…" },
  "ko": { "summary": "…", "whyItMatters": "…" }
}
```

`summary` is at most 420 characters. `whyItMatters` is at most 220. Plain text only: no HTML. A missing locale falls back to the English summary.

News days on or before 2026-12-29 keep their existing Spanish, Japanese, and Korean pages. For those days, when the daily news routine adds an item, write the English summary first, then add `es`, `ja`, and `ko` in the same edit.

News days after 2026-12-29 are English-only. The daily news publisher should:
1. Write only the English `headline`, `summary`, and `whyItMatters`.
2. Omit the `i18n` object. The validator accepts English-only items for those later days.
3. Not create `/es/news/{date}`, `/ja/news/{date}`, or `/ko/news/{date}` pages, hreflang links, or sitemap entries for those later days.

Say what the source reported. Do not add a grade, a buy or sell line, or a claim that a vault was checked. If the item is about XRPL lending, do not say the loans are collateralized.
