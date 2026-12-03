# ChainPlus — Crypto News, Markets & Research

A static crypto news site: headlines and short excerpts from 13 curated publisher feeds, live CoinGecko market data, trending topics, Fear & Greed, and open-source projects. Deployed from this repository via GitHub Pages; the API runs as a Cloudflare Worker in `worker/`.

## Run locally

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

No build step and no frontend dependencies. Optional: `python3 prerender.py` refreshes the static headline cards, `feed.xml` and `archive.html`.

## Data sources

- **News**: 13 publisher RSS/Atom feeds, fetched server-side by `worker/index.js` (Cointelegraph, CoinDesk, Decrypt, Bitcoin Magazine, The Block, Unchained, AMBCrypto, NewsBTC, U.Today, Crypto Briefing, Blockworks, CryptoPotato, CoinGape). The live list is served by `/api/sources`.
- **Markets**: CoinGecko free API (top 100 coins, 45-second refresh on the Markets page).
- **Open source**: GitHub Search API (unauthenticated, rotated queries).
- **Fear & Greed**: Alternative.me.

## Features

- Live flowing feed: polls every 45s and prepends new headlines without a full refresh.
- Markets grid with live prices and 24h change; 45-second refresh while the tab is visible.
- Fear & Greed gauge, trending topics (mention-share based, with sentiment from headlines).
- Open-source repo cards from GitHub.
- Article modal with excerpt-based summary, read time, related headlines and bookmarks (localStorage).
- Dark/light theme, keyboard shortcuts (`/` search, Esc close), mobile menu, back-to-top.
- Consent-gated AdSense and GTM: neither script loads until Cookiebot records the matching consent.
- RSS feed at `/feed.xml`; static archive at `/archive.html`; prerendered headline cards for crawlers.

## Compliance notes

- Aggregated items show a headline, a short excerpt, the publisher and a link to the original. Full articles are never republished.
- Illustrative-model articles are labelled at the top and in `methodology.html`; their figures are synthesized, not measured on-chain data.
- AdSense and GTM are injected by `app.js` only after Cookiebot consent (`CookiebotOnAccept` / `CookiebotOnLoad`). There are no static ad or analytics tags in the HTML.
- Custom 404 page; privacy, cookie, terms, unsubscribe and security.txt pages are included.

## Deploy

- Frontend: push to `main`; GitHub Pages serves the repository root (`.nojekyll` is present).
- Worker: `cd worker && npx wrangler deploy` after `wrangler login`. Bind `SUBSCRIBERS` (KV), `RESEND_API_KEY`, `TURNSTILE_SECRET` and `TURNSTILE_HOSTNAMES` as described in `DEPLOY.md`.
- Recommended Cloudflare Transform Rule: add `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN` and a CSP at the edge, because GitHub Pages does not allow custom headers.
- Recommended DNS: publish a DMARC record with `p=quarantine` (the current record only monitors).

Not financial advice.
