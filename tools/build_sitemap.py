# -*- coding: utf-8 -*-
"""生成 web/sitemap.xml 与 web/robots.txt。

域名取 tools/site_shell.py 的 SITE —— 换域名只改那一处,本脚本重跑即可,
不用再手动改 sitemap / robots(以前就因为手改漏过)。
用法: python -I tools/build_sitemap.py
"""
import datetime
import glob
import io
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import site_shell as S  # noqa: E402

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

# 不含 /rejects(彩蛋页,带 noindex)
PAGES = ["/", "/portfolio", "/about", "/services", "/blog", "/cinema", "/postcards", "/equipment", "/tips", "/contact"]

htmls = glob.glob(os.path.join(S.WEB, "*.html"))
lastmod = datetime.date.fromtimestamp(max(os.path.getmtime(p) for p in htmls)).isoformat()

urls = "\n".join(
    f"  <url>\n    <loc>{S.SITE}{path}</loc>\n    <lastmod>{lastmod}</lastmod>\n  </url>"
    for path in PAGES)

sitemap = f"""<?xml version="1.0" encoding="UTF-8"?>
<!-- 由 tools/build_sitemap.py 生成,域名取 site_shell.py 的 SITE -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
{urls}
</urlset>
"""

robots = f"""User-agent: *
Allow: /

Sitemap: {S.SITE}/sitemap.xml
"""

for name, text in (("sitemap.xml", sitemap), ("robots.txt", robots)):
    out = os.path.join(S.WEB, name)
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    print(f"{name}: {len(PAGES) if name == 'sitemap.xml' else 1} 条 · 域名 {S.SITE} · lastmod {lastmod}")
