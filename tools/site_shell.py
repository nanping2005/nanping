# -*- coding: utf-8 -*-
"""全站共用外壳:head / 导航 / 全屏菜单 / 首屏 / 页脚 / 图片与分享图助手。

所有页面(index、portfolio、其余 7 页)都由它拼出来,保证 9 页的导航、页脚、meta 完全一致。
被 tools/build_pages.py 与 tools/build_portfolio.py import;不要在这里写页面正文。
"""
import hashlib
import json
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, "web")
IMG_P = os.path.join(WEB, "img", "p")
MANIFEST = os.path.join(ROOT, "tools", "photo_manifest.json")
SITE = "https://nanping.kdns.fr"

NAV = [("/portfolio", "作品"), ("/cinema", "电影感"), ("/postcards", "明信片"), ("/blog", "动态"), ("/about", "关于"), ("/contact", "联系")]
MORE = [("/services", "服务项目"), ("/equipment", "器材"), ("/tips", "摄影技巧")]

_manifest = None
_dims = {}


def manifest():
    global _manifest
    if _manifest is None:
        with open(MANIFEST, encoding="utf-8") as f:
            _manifest = json.load(f)
    return _manifest


def photo(slug):
    for p in manifest():
        if p["slug"] == slug:
            return p
    raise SystemExit(f"manifest 里没有 {slug}")


def dims(slug):
    """1400 档真实宽高(直接读文件,避免 manifest 过期)。"""
    if slug not in _dims:
        with Image.open(os.path.join(IMG_P, f"{slug}-1400.webp")) as im:
            _dims[slug] = im.size
    return _dims[slug]


def url(slug, size):
    return f"/img/p/{slug}-{size}.webp"


def srcset(slug):
    return f"{url(slug, 800)} 800w, {url(slug, 1400)} 1400w, {url(slug, 2200)} 2200w"


def asset(path):
    """带版本号的站内资源地址:版本号取文件内容哈希的前 8 位,内容一变地址就变,
    /assets/ 的一小时浏览器缓存自动失效,不会出现“新页面配旧样式”。"""
    with open(os.path.join(WEB, path.lstrip("/").replace("/", os.sep)), "rb") as f:
        return f"{path}?v={hashlib.md5(f.read()).hexdigest()[:8]}"


# 中文标题衬线:只接管汉字与中文标点,拉丁字母/数字落到 TWKLausanne。
# 子集字体随文案变化,地址带内容版本号(asset()):/font/ 在 Cloudflare 上是一年的强缓存(边缘也会缓存),
# 不带版本号的话部署了新字体,自定义域名上照样发旧字体(2026-12-12 实测遇到过)。
SERIF = "/font/serif-sc-400.woff2"
FONT_FACE = ('@font-face{font-family:"NPSerif";src:url("{url}") format("woff2");font-weight:400;font-style:normal;'
             'font-display:swap;unicode-range:U+2E80-303F,U+3040-33FF,U+4E00-9FFF,U+F900-FAFF,U+FE30-FE4F,U+FF00-FFEF,U+2014,U+2026}')


def lqip_style(slug, kind="p"):
    """模糊占位:把 20px 底图挂在图片容器的背景上(--lqip),真图加载完再盖上去。"""
    return f' style="--lqip:url(/img/{kind}/{slug}-20.webp)"'


def img(slug, alt, sizes="(max-width: 900px) 100vw, 50vw", cls="", loading="lazy"):
    w, h = dims(slug)
    return (f'<img src="{url(slug, 1400)}" srcset="{srcset(slug)}" sizes="{sizes}" '
            f'width="{w}" height="{h}" loading="{loading}" decoding="async" alt="{alt}"{cls}>')


def build_og(slug, name):
    """首屏图居中裁成 1200x630,给分享卡片用;返回站内路径。"""
    out = os.path.join(WEB, "img", "og", f"og-{name}.jpg")
    with Image.open(os.path.join(IMG_P, f"{slug}-2200.webp")) as im:
        im = im.convert("RGB")
        tw, th = 1200, 630
        target = tw / th
        w, h = im.size
        if w / h > target:
            nw, nh = int(h * target), h
        else:
            nw, nh = w, int(w / target)
        left, top = (w - nw) // 2, (h - nh) // 2
        im = im.crop((left, top, left + nw, top + nh)).resize((tw, th), Image.LANCZOS)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        im.save(out, "JPEG", quality=82, optimize=True, progressive=True)
    return f"/img/og/og-{name}.jpg"


def nav(active=""):
    links = []
    for href, label in NAV:
        cur = ' aria-current="page"' if href == active else ""
        links.append(f'      <a href="{href}"{cur}>{label}</a>')
    menu = [f'  <a href="{href}"><span class="num">{i:02d}</span>{label}</a>' for i, (href, label) in enumerate(NAV, 1)]
    return f"""<!-- ═══ 导航 ═══ -->
<header class="nav" data-nav>
  <div class="nav__inner">
    <a class="nav__logo" href="/" aria-label="楠萍，首页"><b>楠萍</b><small>Nanping · Zhaoqing</small></a>
    <div class="nav__right">
      <nav class="nav__links" aria-label="主导航">
{chr(10).join(links)}
      </nav>
      <button class="nav__theme" type="button" data-theme-toggle aria-label="切换深色 / 浅色主题" aria-pressed="false">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>
      </button>
      <button class="nav__toggle" type="button" data-nav-toggle aria-controls="menu" aria-expanded="false" aria-label="打开菜单"><span></span><span></span></button>
    </div>
  </div>
</header>

<div class="menu" id="menu" data-menu aria-label="菜单">
{chr(10).join(menu)}
  <div class="menu__foot"><span>楠萍 · 风光 / 航拍</span><span>广东肇庆</span></div>
</div>
"""


def footer():
    nav_links = "\n".join(f'        <a href="{h}">{l}</a>' for h, l in NAV)
    more_links = "\n".join(f'        <a href="{h}">{l}</a>' for h, l in MORE)
    return f"""<!-- ═══ 页脚 ═══ -->
<footer class="footer">
  <div class="wrap">
    <div class="footer__grid">
      <p class="footer__mark">楠萍</p>
      <div class="footer__col">
        <h3>导航</h3>
{nav_links}
      </div>
      <div class="footer__col">
        <h3>更多</h3>
{more_links}
        <a href="{SITE}" target="_blank" rel="noopener">{SITE.split("//")[1]}</a>
        <span class="tbd">邮箱与社交账号整理中</span>
      </div>
    </div>
    <div class="footer__bottom">
      <span>© 2026 楠萍 · 风光 / 航拍 · 广东肇庆</span>
      <span>照片版权归拍摄者所有</span>
    </div>
  </div>
</footer>
"""


def hero(slug, alt, title_html, eyebrow, aside_html, title_id="hero-title", short=False, develop=False):
    """首屏:一张照片 + 一句话。develop=True 时照片用 picture-develops 显影入场。"""
    w, h = dims(slug)
    hh = round(2200 * h / w)
    cls = "hero" + (" hero--short" if short else "")
    media_cls = "hero__media" + (" develop" if develop else "")
    dev = " data-develop" if develop else ""
    return f"""  <!-- ═══ 首屏 ═══ -->
  <section class="{cls}" aria-labelledby="{title_id}">
    <div class="{media_cls}"{dev}{lqip_style(slug)}>
      <img src="{url(slug, 2200)}"
           srcset="{url(slug, 1400)} 1400w, {url(slug, 2200)} 2200w"
           sizes="100vw" width="2200" height="{hh}" fetchpriority="high" decoding="async"
           alt="{alt}">
    </div>
    <div class="hero__shade" aria-hidden="true"></div>
    <div class="hero__inner">
      <p class="hero__meta eyebrow" data-hero-el>{eyebrow}</p>
      <div class="hero__bottom">
        <h1 class="hero__title" id="{title_id}">{title_html}</h1>
        <div class="hero__aside">{aside_html}</div>
      </div>
    </div>
  </section>
"""


def page(title, desc, path, og, body, preload_slug=None, noindex=False, html_class=""):
    active = path if path in [h for h, _ in NAV] else ""
    robots = '  <meta name="robots" content="noindex, nofollow">\n' if noindex else ""
    serif = asset(SERIF)
    preload = ""
    if preload_slug:
        preload = (f'  <link rel="preload" as="image" fetchpriority="high"\n'
                   f'        href="{url(preload_slug, 2200)}"\n'
                   f'        imagesrcset="{url(preload_slug, 1400)} 1400w, {url(preload_slug, 2200)} 2200w" imagesizes="100vw">\n')
    return f"""<!DOCTYPE html>
<html lang="zh-CN" class="no-js {html_class}">
<head>
  <meta charset="utf-8">
  <script>document.documentElement.className = document.documentElement.className.replace('no-js', 'js');
  try {{ var m = localStorage.getItem('site-theme'); if (!m) {{ var h = new Date().getHours(); m = (h >= 18 || h < 6) ? 'dark' : 'light'; }} if (m === 'dark') document.documentElement.setAttribute('data-theme', 'dark'); }} catch (e) {{}}</script>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="{desc}">
{robots}  <link rel="canonical" href="{SITE}{path}">
  <meta name="theme-color" content="#f6f3ee">
  <meta property="og:type" content="website">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{desc}">
  <meta property="og:url" content="{SITE}{path}">
  <meta property="og:image" content="{SITE}{og}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:locale" content="zh_CN">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{title}">
  <meta name="twitter:description" content="{desc}">
  <meta name="twitter:image" content="{SITE}{og}">
  <link rel="icon" type="image/svg+xml" href="/img/favicon.svg">
  <!-- 首屏关键资源:主图与中文标题字体 -->
{preload}  <link rel="preload" as="font" type="font/woff2" href="{serif}" crossorigin>
  <link rel="stylesheet" href="{asset('/assets/site.css')}">
  <style>{FONT_FACE.replace("{url}", serif)}</style>
  <!-- 动画库全部本地自托管,不依赖外部 CDN -->
  <script src="/vendor/gsap.min.js" defer></script>
  <script src="/vendor/ScrollTrigger.min.js" defer></script>
  <script src="/vendor/SplitText.min.js" defer></script>
  <script src="/vendor/Flip.min.js" defer></script>
  <script src="/vendor/lenis.min.js" defer></script>
  <script src="{asset('/assets/site.js')}" defer></script>
</head>
<body>
<a class="skip" href="#main">跳到正文</a>

{nav(active)}<main id="main">
{body}
</main>

{footer()}
<a class="totop" href="#main" data-totop><span class="totop__arrow" aria-hidden="true">↑</span><span class="totop__text">回到顶部</span></a>
</body>
</html>
"""


def write(path, html):
    out = os.path.join(WEB, path)
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write(html)
    return out
