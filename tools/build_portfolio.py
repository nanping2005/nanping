# -*- coding: utf-8 -*-
"""生成作品集页 web/portfolio.html(数据真源:tools/photo_manifest.json)。

用法: python -I tools/build_portfolio.py
- 改了选片/分类 → 先跑 tools/build_photos.py 更新 manifest,再跑本脚本。
- 换首屏图:改 HERO(必须是 manifest 里的 slug)与 HERO_ALT。
- 分类顺序:改 CATS(只有 manifest 里出现过的分类才会生成筛选按钮)。
- 外壳(head / 导航 / 页脚 / 首屏 / 分享图)统一走 tools/site_shell.py,和其余 8 页保持一致。
输出: web/portfolio.html、web/img/og/og-portfolio.jpg(首屏图居中裁 1200x630)
"""
import html
import io
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import site_shell as S  # noqa: E402

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

HERO = "above-clouds"
HERO_ALT = "暮色里的云海与山脊剪影，一只鸟从云层上方掠过"
CATS = ["风光", "航拍", "城市", "自然", "夜景"]
SIZES = "(max-width: 600px) 100vw, (max-width: 1100px) 50vw, 33vw"
SSIZES = "(max-width: 600px) 100vw, (max-width: 900px) 50vw, 33vw"

# 系列:按主题分组,每组一段话 + 一组照片(照片都必须在 manifest 里)
SERIES = [
    ("雾与山",
     "清晨出门，山脊被雾一层层吃掉，只剩下最近的树和最远的天。等雾散开的过程里快门按得很慢——大多数时候什么也没等到，等到了就是它。",
     ["mist-hills", "mist-sun", "mist-peaks", "mist-valley", "mist-pines", "forest-mist"]),
    ("湖与倒影",
     "湖面是最耐心的镜子。等风停下来，等光线落平，等倒影把上下两片天连成一片——这一半是水给的。",
     ["lake-mirror", "violet-lake", "lake-skyline", "lake-boat", "lake-blossom", "bridge-mirror"]),
    ("城与夜",
     "城市在夜里才露出骨架。蓝调时刻那十几分钟，天还没黑透，灯已经亮了；这一组大多拍在那个窗口。",
     ["karst-night", "storm-city", "pagoda-dusk", "dusk-jinxiang", "bluehour-tianzhu", "riverside-night"]),
    ("云与天",
     "云是每天都不一样的那张脸。朝霞、晚霞、积云、云海——同一片天，能拍出几百种颜色。",
     ["cloudsea", "clouds-pano", "magenta-sky", "red-sky", "cumulus", "sunset-clouds"]),
    ("花与树",
     "花期只有几天，树却一直在。这一组拍的是季节的进度条：花开、落尽、只剩枝。",
     ["blossom-pink", "plum", "blossom-white", "lotus", "cosmos", "backlit-trees"]),
]


def load_manifest():
    photos = S.manifest()
    if not isinstance(photos, list) or not photos:
        sys.exit("manifest 为空或格式不对")
    slugs = [p["slug"] for p in photos]
    if len(set(slugs)) != len(slugs):
        sys.exit("manifest 里有重复 slug")
    if HERO not in slugs:
        sys.exit(f"HERO={HERO} 不在 manifest 里")
    unknown = sorted({p["cat"] for p in photos} - set(CATS))
    if unknown:
        sys.exit(f"manifest 出现未登记的分类 {unknown},请先在 CATS 里补上(不要悄悄丢掉作品)")
    return photos


def check_assets(photos):
    """三档尺寸都要在;1400 档的真实宽高直接取自文件,避免 manifest 过期。"""
    for p in photos:
        for size in (800, 1400, 2200):
            path = os.path.join(S.IMG_P, f"{p['slug']}-{size}.webp")
            if not os.path.exists(path):
                sys.exit(f"缺图:{path}")
        w, h = S.dims(p["slug"])
        if abs(w / h - p["w"] / p["h"]) > 0.01:
            sys.exit(f"{p['slug']} 比例与 manifest 不一致({w}x{h} vs {p['w']}x{p['h']})")


def _meta(p):
    date = (p.get("date") or "").strip()
    model = (p.get("model") or "").replace("\x00", "").strip()
    meta = ""
    if date:
        meta += f' data-date="{html.escape(date, quote=True)}"'
    if model:
        meta += f' data-model="{html.escape(model, quote=True)}"'
    return meta


def card(i, p):
    slug, cat = p["slug"], p["cat"]
    place = (p.get("place") or "").strip()
    label = f"{cat} · {place}" if place else cat
    alt = f"{cat}：{place}" if place else f"{cat}摄影作品"
    return (
        f'        <a class="pf__item" href="{S.url(slug, 2200)}" target="_blank" rel="noopener" '
        f'data-cat="{cat}" data-flip-id="{slug}" data-lb{_meta(p)}>\n'
        f'          <figure class="ph">\n'
        f'            <div class="ph__move"{S.lqip_style(slug)}>{S.img(slug, alt, sizes=SIZES)}</div>\n'
        f'            <figcaption><span class="num">{i:02d}</span><span>{label}</span></figcaption>\n'
        f'          </figure>\n'
        f'        </a>'
    )


def series_card(n, p):
    slug, cat = p["slug"], p["cat"]
    place = (p.get("place") or "").strip()
    label = f"{cat} · {place}" if place else cat
    alt = f"{cat}：{place}" if place else f"{cat}摄影作品"
    return (
        f'        <a class="series__item" href="{S.url(slug, 2200)}" target="_blank" rel="noopener" data-lb{_meta(p)}>\n'
        f'          <figure class="ph"><div class="ph__move"{S.lqip_style(slug)}>{S.img(slug, alt, sizes=SSIZES)}</div>'
        f'<figcaption><span class="num">{n:02d}</span><span>{label}</span></figcaption></figure>\n'
        f'        </a>'
    )


def build_html(photos):
    total = len(photos)
    counts = {c: sum(1 for p in photos if p["cat"] == c) for c in CATS}
    present = [c for c in CATS if counts[c]]

    buttons = [
        '        <button class="filter is-active" type="button" data-filter="all" aria-pressed="true">'
        f'全部<span class="num">{total}</span></button>'
    ]
    for c in present:
        buttons.append(
            f'        <button class="filter" type="button" data-filter="{c}" aria-pressed="false">'
            f'{c}<span class="num">{counts[c]}</span></button>'
        )
    cards = "\n".join(card(i, p) for i, p in enumerate(photos, 1))
    by_slug = {p["slug"]: p for p in photos}
    series_blocks = []
    for si, (title, text, slugs) in enumerate(SERIES, 1):
        missing = [s for s in slugs if s not in by_slug]
        if missing:
            sys.exit(f"系列「{title}」引用了 manifest 里没有的 slug:{missing}")
        items = "\n".join(series_card(n, by_slug[s]) for n, s in enumerate(slugs, 1))
        series_blocks.append(f"""    <article class="series">
      <header class="series__head">
        <p class="eyebrow">{si:02d} · {len(slugs)} 张</p>
        <h3 class="series__title">{title}</h3>
        <p class="series__text">{text}</p>
      </header>
      <div class="series__grid" data-lb-group>
{items}
      </div>
    </article>""")
    series_sec = f"""  <!-- ═══ 系列:按主题分组,每组一段话 + 一组照片 ═══ -->
  <section class="section" id="series" aria-labelledby="series-title">
    <div class="wrap">
      <header class="sec-head">
        <div><p class="eyebrow">系列 / Series</p><h2 class="sec-title" id="series-title">按主题分组</h2></div>
        <p class="sound__hint">每组一段话 + 一组照片，点开看大图</p>
      </header>
{chr(10).join(series_blocks)}
    </div>
  </section>

"""
    cat_line = " · ".join(present)
    desc = f"楠萍的摄影作品集：{cat_line}，共 {total} 张。点击任意照片可查看大图。"

    hero = S.hero(
        HERO, HERO_ALT, "山湖城江",
        '楠萍<i aria-hidden="true"></i>作品集 · Portfolio',
        f'<p class="hero__note" data-hero-el>{cat_line}<br>共 <b>{total}</b> 张</p>',
        title_id="pf-title", short=True,
    )
    body = hero + series_sec + f"""  <!-- ═══ 全部作品:分类筛选 + 等宽档案格(点击照片看大图) ═══ -->
  <section class="section" id="works" aria-labelledby="pf-grid-title">
    <div class="wrap">
      <header class="sec-head">
        <div><p class="eyebrow">全部作品 / Archive</p><h2 class="sec-title" id="pf-grid-title">全部作品</h2></div>
        <p class="pf__count" aria-live="polite">共 <b data-pf-count>{total}</b> 张 <button class="btn" type="button" data-random>手气不错<span class="btn__arrow" aria-hidden="true">→</span></button></p>
      </header>
      <div class="filters" data-filters role="group" aria-label="按分类筛选作品">
{chr(10).join(buttons)}
      </div>
      <div class="pf__grid" data-pf-grid data-lb-group>
{cards}
      </div>
    </div>
  </section>

  <!-- ═══ 配乐:16 首本地曲目 + LRC 歌词(不自动播放) ═══ -->
  <section class="section" id="sound" aria-labelledby="sound-title" data-music>
    <div class="wrap">
      <header class="sec-head">
        <div><p class="eyebrow">配乐 / Soundtrack</p><h2 class="sec-title" id="sound-title">片尾曲</h2></div>
        <p class="sound__hint">点封面播放 · 歌词可点击跳播</p>
      </header>
      <div class="sound__body">
        <div class="sound__list" data-music-list role="group" aria-label="歌单"></div>
        <div class="sound__now">
          <p class="sound__kicker">正在播放</p>
          <p class="sound__title" data-music-title>—</p>
          <p class="sound__artist" data-music-artist></p>
          <div class="sound__lyrics" data-music-lyrics><p>点击封面开始播放</p></div>
          <div class="sound__controls">
            <button type="button" data-music-prev>上一首</button>
            <button type="button" data-music-play aria-pressed="false">播放</button>
            <button type="button" data-music-next>下一首</button>
            <input class="sound__progress" type="range" min="0" max="1000" step="1" value="0" data-music-progress aria-label="播放进度">
            <span class="sound__time" data-music-time>00:00 / 00:00</span>
          </div>
        </div>
      </div>
      <audio preload="metadata" data-music-audio></audio>
    </div>
  </section>

  <!-- ═══ 联系 ═══ -->
  <section class="section cta" aria-labelledby="cta-title">
    <div class="wrap">
      <h2 class="cta__title" id="cta-title">有想拍的画面？<br>欢迎来聊。</h2>
      <div class="cta__row">
        <a class="btn btn--solid" href="/contact">联系我</a>
        <small>风光约拍 · 商业拍摄 · 后期制作</small>
      </div>
    </div>
  </section>
"""
    return S.page("作品集 — 楠萍 | 风光与航拍摄影", desc, "/portfolio",
                  S.build_og(HERO, "portfolio"), body, preload_slug=HERO), counts, present


def main():
    photos = load_manifest()
    check_assets(photos)
    html, counts, present = build_html(photos)
    out = S.write("portfolio.html", html)
    print(f"作品集页:{out}  {os.path.getsize(out)/1024:.0f} KB  共 {len(photos)} 张")
    print("分类:" + "  ".join(f"{c} {counts[c]}" for c in present))
    print(f"首屏图:{HERO}  分享图:web/img/og/og-portfolio.jpg")


if __name__ == "__main__":
    main()
