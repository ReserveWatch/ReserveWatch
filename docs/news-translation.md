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

When the daily news routine adds an item, write the English summary first, then add `es`, `ja`, and `ko` in the same edit. Say what the source reported. Do not add a grade, a buy or sell line, or a claim that a vault was checked. If the item is about XRPL lending, do not say the loans are collateralized.
