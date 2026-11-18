#!/usr/bin/env python3
"""Prerender initial headlines into index.html/news.html, write feed.xml and archive.html."""
import json, urllib.request, re, html, glob, os
from datetime import datetime, timezone

API = os.environ.get('CHAINPLUS_API', 'https://chainpulse-api.miketembo828.workers.dev')

def fetch(path):
    try:
        req = urllib.request.Request(API + path, headers={'User-Agent': 'Mozilla/5.0 (compatible; ChainPlusPrerender/1.0)'})
        with urllib.request.urlopen(req, timeout=20) as r:
            return json.loads(r.read())
    except Exception as e:
        print(f"  fetch error {path}: {e}")
        return None

def esc(s):
    return html.escape(str(s or ''), quote=True)

def clean(s):
    return re.sub(r'\s+', ' ', str(s or '')).strip()

def when(s):
    try:
        return datetime.strptime(s, '%a, %d %b %Y %H:%M:%S %z')
    except Exception:
        try:
            return datetime.fromisoformat(s.replace('Z', '+00:00'))
        except Exception:
            return None

def render_story_card(a):
    cat = esc(a.get('category', 'general'))
    title = esc(a.get('title', ''))
    desc = esc(clean(a.get('description') or '')[:180])
    src = esc(a.get('source', 'Unknown'))
    link = esc(a.get('link', ''))
    dt = when(a.get('pubDate', ''))
    iso = dt.isoformat() if dt else ''
    human = dt.strftime('%b %d, %Y %H:%M UTC') if dt else ''
    dek = f'<p class="story-dek">{desc}</p>' if desc else ''
    return ('<article class="story" data-prerendered="1" style="opacity:1;transform:none">\n'
            f'  <span class="story-cat">{cat}</span>\n'
            f'  <h3 class="story-title"><a href="{link}" target="_blank" rel="noopener">{title}</a></h3>\n'
            f'  {dek}\n'
            f'  <div class="story-meta"><span class="src">{src}</span>'
            + (f' · <time datetime="{iso}">{human}</time>' if iso else '') +
            '</div>\n</article>')

def write_feed(arts):
    items = []
    for a in arts[:30]:
        dt = when(a.get('pubDate', ''))
        pub = dt.strftime('%a, %d %b %Y %H:%M:%S +0000') if dt else ''
        items.append(
            '<item><title>%s</title><link>%s</link><guid isPermaLink="true">%s</guid>'
            '<description>%s</description><pubDate>%s</pubDate><source url="https://%s">%s</source></item>'
            % (esc(a.get('title')), esc(a.get('link')), esc(a.get('link')),
               esc(a.get('description')), pub, esc(a.get('source')), esc(a.get('source'))))
    rss = ('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>'
           '<title>ChainPlus — Crypto News</title><link>https://chainplus.tech/</link>'
           '<description>Headlines and short excerpts from verified crypto publishers.</description>'
           '<language>en</language><lastBuildDate>%s</lastBuildDate>%s</channel></rss>\n'
           % (datetime.now(timezone.utc).strftime('%a, %d %b %Y %H:%M:%S +0000'), ''.join(items)))
    with open('feed.xml', 'w', encoding='utf-8') as f:
        f.write(rss)
    print('  Wrote feed.xml (%d items)' % len(items))

def write_archive(arts):
    rows = []
    for a in arts:
        dt = when(a.get('pubDate', ''))
        human = dt.strftime('%b %d, %Y %H:%M UTC') if dt else ''
        rows.append('<li><a href="%s" target="_blank" rel="noopener">%s</a><span class="meta">%s · %s</span></li>'
                    % (esc(a.get('link')), esc(a.get('title')), esc(a.get('source')), human))
    page = '''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Crypto News Archive · ChainPlus</title>
<meta name="description" content="Archive of recent crypto headlines aggregated by ChainPlus, with links to the original publishers.">
<link rel="canonical" href="https://chainplus.tech/archive.html"><link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="styles.css"></head><body data-page="news">
<a class="skip-link" href="#main">Skip to content</a>
<header class="masthead"><div class="masthead-top"><a class="brand" href="index.html">ChainPlus<span class="dot">.</span></a>
<button id="mobileMenuBtn" class="iconbtn mobile-only" aria-label="Open menu" aria-expanded="false" style="margin-left:auto"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h18M3 6h18M3 18h18"/></svg></button>
<nav class="mast-nav" aria-label="Primary"><a href="index.html">Home</a><a href="markets.html">Markets</a><a href="news.html">News</a><a href="insights.html">Insights</a><a href="about.html">About</a></nav></div><nav class="mobile-nav container" id="mobileNav" aria-label="Mobile"><a href="index.html">Home</a><a href="markets.html">Markets</a><a href="news.html">News</a><a href="archive.html">Archive</a><a href="insights.html">Insights</a><a href="about.html">About</a></nav></header>
<main id="main" class="container" style="max-width:820px;padding:36px 0 60px"><h1>News archive</h1>
<p style="color:var(--text-2)">Recent headlines from our publisher feeds. Every item links to the original reporting.</p>
<ul class="archive-list">''' + '\n'.join(rows) + '''</ul>
<p style="margin-top:24px"><a href="feed.xml">RSS feed</a> · <a href="news.html">Latest headlines</a></p></main>
<footer class="footer container"><div class="footer-bottom"><span>© 2026 ChainPlus.</span><span><a href="privacy.html">Privacy</a> · <a href="cookies.html">Cookies</a> · <a href="terms.html">Terms</a></span></div></footer>
<style>.archive-list{list-style:none;padding:0;margin:0}.archive-list li{padding:12px 0;border-bottom:1px solid var(--border)}.archive-list a{color:var(--text);text-decoration:none}.archive-list a:hover{color:var(--accent)}.archive-list .meta{display:block;font-size:12px;color:var(--muted);margin-top:4px}</style>
</body></html>'''
    with open('archive.html', 'w', encoding='utf-8') as f:
        f.write(page)
    print('  Wrote archive.html (%d items)' % len(arts))

def main():
    print("Fetching news...")
    data = fetch('/api/news?limit=100')
    arts = (data or {}).get('articles', [])
    print(f"  Got {len(arts)} articles")
    if not arts:
        print("No articles; aborting.")
        return

    cards = '\n'.join(render_story_card(a) for a in arts[:8])
    ticker_items = '  ·  '.join(esc(a.get('title', '')) for a in arts[:6])
    ticker_text = ticker_items + '  ·  ' + ticker_items
    first_title = esc(arts[0].get('title', 'Latest Crypto News'))

    for target_file in ['index.html', 'news.html']:
        with open(target_file, encoding='utf-8') as f:
            content = f.read()
        if 'Loading the latest' in content:
            content = content.replace('<h1 class="hero-headline">Loading the latest…</h1>',
                                      '<h1 class="hero-headline">' + first_title + '</h1>')
        if '<!--STORIES_START-->' in content and '<!--STORIES_END-->' in content:
            content = re.sub(r'(<!--STORIES_START-->).*?(<!--STORIES_END-->)',
                             r'\1\n' + cards + r'\n\2', content, count=1, flags=re.DOTALL)
        with open(target_file, 'w', encoding='utf-8') as f:
            f.write(content)
        print(f"  Updated {target_file}")

    for path in glob.glob('*.html'):
        with open(path, encoding='utf-8') as f:
            content = f.read()
        if 'Loading breaking headlines…' in content:
            content = content.replace('<span class="ticker-item">Loading breaking headlines…</span>',
                                      '<span class="ticker-item">' + ticker_text + '</span>')
            with open(path, 'w', encoding='utf-8') as f:
                f.write(content)
            print(f"  Updated ticker in {path}")

    write_feed(arts)
    write_archive(arts)
    print("Done.")

if __name__ == '__main__':
    main()
