# -*- coding: utf-8 -*-
"""生成全站页面:index + about / services / blog / cinema / equipment / tips / contact。

用法: python -I tools/build_pages.py
- 页面正文(文案)都在本文件里,改文案只改这里 → 重跑本脚本 → 再跑 tools/build_font.py → 再重跑一遍本脚本
  和 build_portfolio.py / build_rejects.py(字体文件变了,各页 head 里的字体版本号要跟着更新)。
- 照片一律来自 tools/photo_manifest.json(只写 slug),换图改 slug 后重跑。
- portfolio.html 由 tools/build_portfolio.py 生成,不在本脚本里。
- 外壳(head / 导航 / 页脚 / 首屏 / 分享图)在 tools/site_shell.py。
"""
import html
import io
import json
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import site_shell as S  # noqa: E402

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

# 作品指纹数据(每张作品的取色与亮度分布):由 tools/build_fingerprint.py 生成,没有它电影感页生成不了
HERE = os.path.dirname(os.path.abspath(__file__))
_FP_PATH = os.path.join(HERE, "fingerprint.json")
if not os.path.exists(_FP_PATH):
    sys.exit("缺 tools/fingerprint.json,先跑 python -I tools/build_fingerprint.py")
with open(_FP_PATH, encoding="utf-8") as _f:
    FP = json.load(_f)


# ───────────────────────── 通用片段 ─────────────────────────
def alt_of(slug):
    p = S.photo(slug)
    place = (p.get("place") or "").strip()
    return f"{p['cat']}：{place}" if place else f"{p['cat']}摄影作品"


def figure(slug, ratio="", sizes="(max-width: 900px) 100vw, 50vw", cap=""):
    cap_html = f"<figcaption>{cap}</figcaption>" if cap else ""
    cls = f"ph {ratio}".strip()
    return f'<figure class="{cls}"><div class="ph__move"{S.lqip_style(slug)}>{S.img(slug, alt_of(slug), sizes)}</div>{cap_html}</figure>'


def sec_head(eyebrow, title, right=""):
    return f"""      <header class="sec-head">
        <div><p class="eyebrow">{eyebrow}</p><h2 class="sec-title">{title}</h2></div>
        {right}
      </header>
"""


def cta(title="有想拍的画面？<br>欢迎来聊。", href="/contact", label="联系我", small="风光约拍 · 商业拍摄 · 后期制作"):
    return f"""  <!-- ═══ 联系 ═══ -->
  <section class="section cta" aria-labelledby="cta-title">
    <div class="wrap">
      <h2 class="cta__title" id="cta-title">{title}</h2>
      <div class="cta__row">
        <a class="btn btn--solid" href="{href}">{label}</a>
        <small>{small}</small>
      </div>
    </div>
  </section>
"""


def film_img(slug, alt, sizes="100vw"):
    """电影剧照(web/img/films/,两档 800/1400),不走照片管线与 manifest。"""
    w, h = Image.open(os.path.join(S.WEB, "img", "films", f"{slug}-1400.webp")).size
    return (f'<img src="/img/films/{slug}-1400.webp" srcset="/img/films/{slug}-800.webp 800w, /img/films/{slug}-1400.webp 1400w" '
            f'sizes="{sizes}" width="{w}" height="{h}" loading="lazy" decoding="async" alt="{alt}">')


def chapter(slug, eyebrow, title, text, extra="", film=False):
    media = film_img(slug, f"《小姐》剧照：{title}") if film else S.img(slug, alt_of(slug), sizes="100vw")
    kind = "films" if film else "p"
    return f"""    <article class="chapter">
      <div class="chapter__media"{S.lqip_style(slug, kind)}>{media}</div>
      <div class="chapter__shade" aria-hidden="true"></div>
      <div class="chapter__panel">
        <p class="eyebrow">{eyebrow}</p>
        <h2 class="chapter__title">{title}</h2>
        <p class="chapter__text">{text}</p>
        {extra}
      </div>
    </article>
"""


def tags(items):
    return '<ul class="tags">' + "".join(f"<li>{t}</li>" for t in items) + "</ul>"


def palette(items):
    return '<ul class="palette">' + "".join(f'<li><i style="background:{c}"></i>{n}</li>' for n, c in items) + "</ul>"


# ───────────────────────── 首页 ─────────────────────────
def build_index():
    hero = S.hero(
        "dusk-jinxiang", alt_of("dusk-jinxiang"),
        "我有创作出<br>一堆垃圾的权利。",
        '楠萍<i aria-hidden="true"></i>风光 / 航拍 · 广东肇庆',
        '<a class="btn" href="#works" data-hero-el>看作品<span class="btn__arrow" aria-hidden="true">→</span></a>'
        '<span class="hero__cue" data-hero-el aria-hidden="true"><span class="hero__cue-line"></span>向下滚动</span>',
    )
    statement = """  <!-- ═══ 自述 ═══ -->
  <section class="section statement" id="about" aria-labelledby="about-title">
    <div class="wrap">
      <h2 class="eyebrow" id="about-title">关于 / About</h2>
      <p class="statement__text" data-highlight>我是楠萍，一名扎根肇庆的风光与航拍摄影师。地面上，我等日出、追云雾、守湖面的倒影；空中，我用无人机重新丈量这片山湖城江。我不保证每张片子都好看——我有创作出一堆垃圾的权利，也有在无数次试错里等到一张好片的耐心。这里是我的作品自留地。</p>
      <a class="btn" href="/about">更多关于我<span class="btn__arrow" aria-hidden="true">→</span></a>
    </div>
  </section>
"""
    works = """  <!-- ═══ 精选作品 ═══ -->
  <section class="section" id="works" aria-labelledby="works-title" style="padding-top:0">
    <div class="wrap">
""" + sec_head("精选作品 / Selected", "精选作品", '<a class="btn" href="/portfolio">查看全部作品<span class="btn__arrow" aria-hidden="true">→</span></a>') + """      <div class="works__grid">
        <a href="/portfolio">__F1__</a>
        <a href="/portfolio">__F2__</a>
        <a href="/portfolio">__F3__</a>
        <a href="/portfolio">__F4__</a>
        <a href="/portfolio">__F5__</a>
        <a href="/portfolio">__F6__</a>
        <a href="/portfolio">__F7__</a>
      </div>
      <div class="works__more">
        <a class="btn" href="/portfolio">进入作品集<span class="btn__arrow" aria-hidden="true">→</span></a>
      </div>
    </div>
  </section>
"""
    works = (works
             .replace("__F1__", figure("lake-mirror", "r43", "(max-width: 900px) 100vw, 56vw", '<span class="num">01</span><span>风光</span>'))
             .replace("__F2__", figure("bluehour-tianzhu", "r1610", "(max-width: 900px) 100vw, 40vw", '<span class="num">02</span><span>城市 · 天柱岩</span>'))
             .replace("__F3__", figure("mist-peaks", "r1610", "(max-width: 900px) 100vw, 40vw", '<span class="num">03</span><span>风光</span>'))
             .replace("__F4__", figure("moon-mist", "r1610", "(max-width: 900px) 100vw, 56vw", '<span class="num">04</span><span>风光</span>'))
             .replace("__F5__", figure("aerial-sunrays", "r1610", "(max-width: 900px) 100vw, 56vw", '<span class="num">05</span><span>航拍</span>'))
             .replace("__F6__", figure("forest-mist", "r11", "(max-width: 900px) 100vw, 40vw", '<span class="num">06</span><span>自然</span>'))
             .replace("__F7__", figure("bridge-mirror", "r219", "100vw", '<span class="num">07</span><span>城市</span>')))

    rail_items = [
        ("rain-street", "地面", "01", "城市", "(max-width: 900px) 78vw, 58vw", ""),
        ("river-sandbar", "空中", "02", "航拍", "(max-width: 900px) 78vw, 58vw", ""),
        ("pagoda-gold", "地面", "03", "夜景", "(max-width: 900px) 78vw, 58vw", ""),
        ("night-aerial", "空中", "04", "航拍", "(max-width: 900px) 78vw, 58vw", ""),
        ("mist-road", "地面", "05", "自然", "(max-width: 900px) 66vw, 44vw", " rail__item--tall"),
        ("aerial-storm", "空中", "06", "航拍", "(max-width: 900px) 78vw, 58vw", ""),
    ]
    rail_cards = "\n".join(
        f'        <figure class="rail__item{extra}"{S.lqip_style(slug)}>\n'
        f'          {S.img(slug, alt_of(slug), sizes=sizes)}\n'
        f'          <span class="rail__tag">{tag}</span>\n'
        f'          <figcaption class="rail__cap"><span class="num">{num}</span><span>{cat}</span></figcaption>\n'
        f'        </figure>'
        for slug, tag, num, cat, sizes, extra in rail_items)
    rail = f"""  <!-- ═══ 横向长廊:地面 / 空中(桌面随滚动横移,手机左右滑动) ═══ -->
  <section class="rail" data-rail aria-labelledby="rail-title">
    <div class="rail__pin">
      <div class="rail__head">
        <p class="eyebrow">地面 / 空中 · Ground &amp; Air</p>
        <p class="rail__count"><b data-rail-now>01</b> / 06</p>
      </div>
      <div class="rail__track" tabindex="0" aria-label="地面与空中作品，可左右浏览">
        <div class="rail__intro">
          <h2 id="rail-title">在地面等光，<br>也在空中看山。</h2>
          <p>镜头落处，皆是值得停留的瞬间。</p>
        </div>
{rail_cards}
      </div>
      <p class="rail__hint" aria-hidden="true">左右滑动查看 →</p>
    </div>
  </section>
"""
    services = """  <!-- ═══ 服务 ═══ -->
  <section class="section" id="services" aria-labelledby="services-title">
    <div class="wrap">
""" + sec_head("服务 / Services", "服务项目", '<a class="btn" href="/services">查看全部服务<span class="btn__arrow" aria-hidden="true">→</span></a>') + """      <div class="svc-list">
        <a class="svc" href="/services">
          <span class="svc__num num">01</span>
          <h3 class="svc__title">风光摄影</h3>
          <p class="svc__desc">面向个人与机构的风光约拍与素材拍摄：日出日落、云海、湖山、城市天际线，可提供 RAW 原片与精修成片，支持本地与周边出行。</p>
          <span class="svc__arrow" aria-hidden="true">→</span>
        </a>
        <a class="svc" href="/services">
          <span class="svc__num num">02</span>
          <h3 class="svc__title">商业摄影</h3>
          <p class="svc__desc">企业宣传、城市形象、活动记录、产品与空间拍摄。前期沟通分镜，现场拍摄 + 后期交付，按项目报价，可配合航拍机位。</p>
          <span class="svc__arrow" aria-hidden="true">→</span>
        </a>
        <a class="svc" href="/services">
          <span class="svc__num num">03</span>
          <h3 class="svc__title">后期制作</h3>
          <p class="svc__desc">照片精修、风光调色、航拍素材剪辑、延时合成、纪录片与宣传片后期。支持按镜头交付，风格可参考样片定向调整。</p>
          <span class="svc__arrow" aria-hidden="true">→</span>
        </a>
      </div>
    </div>
  </section>
"""
    notes = """  <!-- ═══ 动态选题 ═══ -->
  <section class="section" id="notes" aria-labelledby="notes-title" style="padding-top:0">
    <div class="wrap notes">
      <div class="notes__aside">
        <p class="eyebrow">动态 / Notes</p>
        <h2 class="sec-title" id="notes-title">正在准备的选题</h2>
        <p>把拍摄流程、器材调试和后期经验，整理成可以复用的方法。</p>
        <a class="btn" href="/blog">查看动态<span class="btn__arrow" aria-hidden="true">→</span></a>
      </div>
      <ol class="notes__list">
        <li class="note"><span class="num">01</span><span class="note__t">第一次把无人机飞到 500 米，我看到了什么</span><span class="note__tag">选题</span></li>
        <li class="note"><span class="num">02</span><span class="note__t">风光摄影的等待：我为什么愿意为一束光等三小时</span><span class="note__tag">选题</span></li>
        <li class="note"><span class="num">03</span><span class="note__t">从地面到空中：同一片山，两种构图</span><span class="note__tag">选题</span></li>
        <li class="note"><span class="num">04</span><span class="note__t">星湖晨雾到底几点出门？一份本地机位笔记</span><span class="note__tag">选题</span></li>
        <li class="note"><span class="num">05</span><span class="note__t">我有创作出一堆垃圾的权利：一个风光摄影师的废片观</span><span class="note__tag">选题</span></li>
        <li class="note"><span class="num">06</span><span class="note__t">一座城市的四季：我镜头里的肇庆</span><span class="note__tag">选题</span></li>
      </ol>
    </div>
  </section>
"""
    body = hero + statement + works + rail + services + notes + cta()
    return S.page("楠萍 — 风光与航拍摄影 | 肇庆",
                  "楠萍，广东肇庆风光与航拍摄影师。等光、追雾、守湖面倒影，也用无人机丈量山湖城江。作品自留地，欢迎合作。",
                  "/", "/img/og/og-home.jpg", body, preload_slug="dusk-jinxiang")


# ───────────────────────── 关于 ─────────────────────────
def build_about():
    hero = S.hero(
        "cloudsea", alt_of("cloudsea"), "关于我",
        '楠萍<i aria-hidden="true"></i>关于 · About',
        '<p class="hero__note" data-hero-el>风光 / 航拍<br>广东肇庆</p>',
    )
    intro = f"""  <!-- ═══ 长简介 ═══ -->
  <section class="section" aria-labelledby="about-intro">
    <div class="wrap">
      <div class="prose">
        <h2 id="about-intro">我是一名臭拍照的</h2>
        <p>我是楠萍，一名来自广东肇庆的摄影师，长期专注于风光摄影与航拍摄影。</p>
        <p>肇庆是一座被山水环抱的城市——星湖、七星岩、鼎湖山、西江，四季在同一片土地上反复换脸。我习惯在清晨和黄昏出门，在地面寻找光穿过云层的角度，也在数百米高空俯瞰山形、水纹与城市的脉络。</p>
        <p>我不太相信“每张都必须是大片”这件事。按下快门的瞬间，大多数照片最后都会成为一堆垃圾：构图歪了、光没等到、风不对、云层散了。但我仍然有按下这一下的权利——正是这些被淘汰的片子，帮我在下一次等到那一张。</p>
        <p>除了个人创作，我也承接商业拍摄与后期制作，把镜头语言用于企业宣传、城市记录与活动影像。工作之外，我喜欢把拍摄流程、器材调试和后期经验整理成可复用的方法，让每一次出门都比上一次更从容。</p>
        <p>欢迎通过作品认识我，也欢迎在合作项目里找到我。</p>
      </div>
      <dl class="facts" style="margin-top:clamp(40px,6vh,64px)">
        <dt>专业领域</dt><dd>风光摄影、航拍摄影</dd>
        <dt>联系方式</dt><dd><span class="tbd">整理中</span></dd>
        <dt>个人网站</dt><dd><a href="{S.SITE}" target="_blank" rel="noopener">{S.SITE.split("//")[1]}</a></dd>
      </dl>
    </div>
  </section>
"""
    chapters = """  <!-- ═══ 摄影理念:整幅照片逐章揭开(photo-chapters) ═══ -->
  <section class="chapters" data-chapters aria-label="摄影理念">
""" + "".join([
        chapter("mist-sun", "01 · 等光", "等光",
                "日出、云雾、湖面的倒影都不会按点出现。我能做的只有提前到，然后等。"),
        chapter("red-sky", "02 · 试错", "试错",
                "我不保证每张片子都好看——我有创作出一堆垃圾的权利，也有在无数次试错里等到一张好片的耐心。"),
        chapter("mist-pines", "03 · 方法沉淀", "方法沉淀",
                "把拍摄流程、器材调试和后期经验，整理成可以复用的方法。"),
    ]) + """  </section>
"""
    body = hero + intro + chapters + cta()
    return S.page("关于 — 楠萍 | 风光与航拍摄影",
                  "楠萍，扎根广东肇庆的风光与航拍摄影师。关于我的摄影理念与做事方式。",
                  "/about", "/img/og/og-about.jpg", body, preload_slug="cloudsea")


# ───────────────────────── 服务 ─────────────────────────
def build_services():
    hero = S.hero(
        "town-hills", alt_of("town-hills"), "服务项目",
        '楠萍<i aria-hidden="true"></i>服务 · Services',
        '<p class="hero__note" data-hero-el>风光约拍<br>商业拍摄 · 后期制作</p>',
    )
    steps = [
        ("lake-mirror", "01", "风光摄影",
         "面向个人与机构的风光约拍与素材拍摄：日出日落、云海、湖山、城市天际线，可提供 RAW 原片与精修成片，支持本地与周边出行。",
         ["自然风光拍摄", "城市景观拍摄", "航拍服务", "全景摄影", "延时摄影"]),
        ("lake-skyline", "02", "商业摄影",
         "企业宣传、城市形象、活动记录、产品与空间拍摄。前期沟通分镜，现场拍摄 + 后期交付，按项目报价，可配合航拍机位。",
         ["产品拍摄", "企业宣传", "活动记录", "品牌形象", "广告摄影"]),
        ("magenta-sky", "03", "后期制作",
         "照片精修、风光调色、航拍素材剪辑、延时合成、纪录片与宣传片后期。支持按镜头交付，风格可参考样片定向调整。",
         ["图片调色", "专业修图", "图片合成", "HDR处理", "全景拼接"]),
    ]
    frames = "\n".join(
        f'            {S.img(slug, alt_of(slug), sizes="(max-width: 900px) 100vw, 55vw", cls=f' data-step-img="{i}"' + (" is-active" if i == 0 else ""))}'
        for i, (slug, *_rest) in enumerate(steps))
    items = "\n".join(
        f'          <li class="step{" is-active" if i == 0 else ""}">\n'
        f'            <span class="step__num num">{num}</span>\n'
        f'            <h2 class="step__title">{title}</h2>\n'
        f'            <p class="step__desc">{desc}</p>\n'
        f'            <ul class="tags">{tags_html}</ul>\n'
        f'          </li>'
        for i, (slug, num, title, desc, tl) in enumerate(steps)
        for tags_html in ["".join(f"<li>{t}</li>" for t in tl)])
    steps_html = f"""  <!-- ═══ 三项服务:钉住滚动,一帧配一步(pinned-chapters) ═══ -->
  <section class="steps" data-steps aria-label="服务项目">
    <div class="steps__pin">
      <div class="steps__frame">
        <figure class="ph"><div class="ph__move">
{frames}
        </div></figure>
      </div>
      <ol class="steps__list">
{items}
      </ol>
    </div>
  </section>
"""
    body = hero + steps_html + cta()
    return S.page("服务项目 — 楠萍 | 风光与航拍摄影",
                  "风光摄影、商业摄影与后期制作服务说明，支持本地与周边出行。",
                  "/services", "/img/og/og-services.jpg", body, preload_slug="town-hills")


# ───────────────────────── 动态 ─────────────────────────
# blog 的两支 B 站视频已失效(B 站接口返回 62002「稿件不可见」,播放器显示无法播放),先不渲染视频区块。
# 换成可用链接后把 BILI 填回去并重跑本脚本即可恢复。
BILI = []

# 12 个选题取自素材定稿(豆包文档 §9);定稿只给了标题,没有正文描述。
TOPICS = [
    ("博客文章", "", [
        ("第一次把无人机飞到 500 米，我看到了什么", "", ""),
        ("星湖晨雾到底几点出门？一份本地机位笔记", "", ""),
        ("风光摄影的等待：我为什么愿意为一束光等三小时", "", ""),
        ("RAW 直出和精修之间，我改了哪些东西", "", ""),
        ("从地面到空中：同一片山，两种构图", "", ""),
        ("拍活动纪实，机位怎么提前踩点", "", ""),
        ("我的素材归档 SOP：拍完之后，照片去哪了", "", ""),
        ("延时摄影入门：固定机位、间隔与后期", "", ""),
        ("一座城市的四季：我镜头里的肇庆", "", ""),
        ("商业拍摄前，客户应该给我哪些信息", "", ""),
        ("我有创作出一堆垃圾的权利：一个风光摄影师的废片观", "", ""),
        ("废片是怎么产生的：一次失败日出的复盘", "", ""),
    ]),
]
# 旧站那套选题(含胶片日记 / 电影感研究,写的是 Portra 400、Helios 44-2 等本人并没有的器材)已停用,原文留档:
# _OLD_TOPICS = [
#     ("博客文章", "", [
#         ("自然风光拍摄心得", "分享最近一次自然风光拍摄的经历和心得。从前期准备到现场拍摄，再到后期处理，每一个环节都需要精心准备和细致处理。", ""),
#         ("航拍技巧分享", "航拍提供了独特的视角，但需要掌握飞行技巧和拍摄技巧。分享一些实用的航拍技巧和经验，帮助您拍出更好的航拍作品。", ""),
#         ("城市摄影探索", "城市摄影的魅力在于捕捉城市的节奏和氛围。从建筑到街景，从白天到夜晚，每一个时刻都有独特的魅力等待我们去发现。", ""),
#         ("全景摄影技巧", "全景摄影能够展现更广阔的视野和更震撼的视觉效果。分享全景摄影的拍摄技巧和后期处理方法，帮助您创作出令人震撼的全景作品。", ""),
#         ("全景编辑技巧", "全景照片的后期处理需要特殊的技巧和方法。分享全景照片的编辑流程和注意事项，帮助您创作出高质量的全景作品。", ""),
#         ("HDR航拍技术", "HDR技术能够扩展照片的动态范围，在航拍中特别有用。分享HDR航拍的拍摄技巧和后期处理方法，展现更丰富的细节和层次。", ""),
#     ]),
#     ("胶片日记", "关于胶卷、冲洗和那些迷人的化学过程", [
#         ("我的第一卷 Kodak Portra 400", "从数码跳到胶片，第一卷 Portra 400 冲扫出来的时候，我被那种“不完美”的质感击中了。颗粒、光晕、色偏——这些在数码时代被视为缺陷的东西，在胶片上变成了无法复制的温度。分享这几个月来用 Portra 的心得和配方。", ""),
#         ("电影卷入门：从 Kodak Vision3 到 Cinestill", "电影卷和普通负片有什么不同？为什么 Vision3 500T 转成 Cinestill 800T 会有红圈光晕？ECN-2 冲洗和 C-41 冲洗到底差在哪？这篇文章从器材党的角度，把电影卷的前世今生讲清楚。", ""),
#         ("自冲自扫入门指南", "从 Paterson 罐子到 Epson V850，从 C-41 药水到 Noritsu 扫描仪——自己冲扫不仅能省下不少钱，更重要的是你开始真正理解胶片的“性格”：温度差一度、时间差半分钟，出来的颜色都不一样。", ""),
#     ]),
#     ("电影感研究", "从银幕到取景器，拆解电影视觉语言", [
#         ("《小姐》的色彩叙事：从压抑到解放的三幕色谱", "朴赞郁《小姐》的色彩不是装饰，是叙事。每一幕都有自己的色板：墨绿与古铜（压抑）→ 金色与米白（欲望）→ 殷红与深蓝（解放）。摄影指导丁正勋用镜头讲了一个色彩的故事。这篇是深度拆解。", "/cinema"),
#         ("如何在摄影中复刻电影感：一份器材党清单", "从镜头选择到布光逻辑，从色彩编排到后期调色——把“好看”的照片拍出“像电影”的感觉。六个核心配方：老镜头的个性、光的动机、三分配色法、宽高比的秘密、颗粒与噪点、LUT 的正确用法。", "/cinema"),
#         ("200块钱买电影感：Helios 44-2 旋焦镜头使用报告", "Helios 44-2 是一颗银色的俄罗斯老镜头，58mm f/2，八片光圈叶片。它的焦外呈螺旋状旋转——“旋焦”——这种缺陷让它成为最便宜的电影感工具。这篇文章从转接、改口到实战，全面评测这颗传奇镜头。", ""),
#     ]),
# ]


def build_blog():
    hero = S.hero(
        "storm-city", alt_of("storm-city"), "摄影动态",
        '楠萍<i aria-hidden="true"></i>动态 · Notes',
        '<p class="hero__note" data-hero-el>拍摄手记 · 航拍笔记<br>正在准备的选题</p>',
    )
    video_sec = ""
    if BILI:
        videos = "".join(
            f"""        <div class="video__item">
          <div class="video__frame">
            <iframe data-src="{src}" title="{title}" scrolling="no" border="0" frameborder="no" allow="autoplay; fullscreen" allowfullscreen="true"></iframe>
          </div>
          <p class="video__cap"><span>{title}</span><span>Bilibili</span></p>
        </div>
""" for src, title in BILI)
        video_sec = f"""  <!-- ═══ 最新视频(进入视口再加载) ═══ -->
  <section class="section" aria-labelledby="video-title">
    <div class="wrap">
{sec_head("视频 / Videos", "最新视频", '<span></span>').replace('      <span></span>\n', '')}      <h2 class="sec-title" id="video-title" hidden>最新视频</h2>
      <div class="video">
{videos}      </div>
    </div>
  </section>
"""
    n = 0
    groups = []
    for name, sub, items in TOPICS:
        rows = []
        for title, desc, link in items:
            n += 1
            tag = f'<a class="btn" href="{link}">阅读完整分析<span class="btn__arrow" aria-hidden="true">→</span></a>' if link else '<span class="note__tag">选题</span>'
            desc_html = f'<p class="topic__desc">{desc}</p>' if desc else ""
            rows.append(
                f'        <li class="topic"><span class="topic__num num">{n:02d}</span>'
                f'<h3 class="topic__title">{title}</h3>{tag}{desc_html}</li>')
        sub_html = f'<p class="sound__hint" style="margin-top:10px">{sub}</p>' if sub else ""
        groups.append(f"""      <header class="sec-head" style="margin-top:clamp(56px,8vh,96px)">
        <div><p class="eyebrow">{name}</p>{sub_html}</div>
      </header>
      <ol class="topics">
{chr(10).join(rows)}
      </ol>
""")
    topics_sec = f"""  <!-- ═══ 12 个选题 ═══ -->
  <section class="section" id="topics" aria-labelledby="topics-title" style="padding-top:0">
    <div class="wrap">
      <h2 class="sec-title" id="topics-title" hidden>正在准备的选题</h2>
{chr(10).join(groups)}    </div>
  </section>
"""
    body = hero + video_sec + topics_sec + cta()
    return S.page("动态 — 楠萍 | 风光与航拍摄影",
                  "楠萍的摄影动态：拍摄手记、航拍笔记与即将发布的文章选题。",
                  "/blog", "/img/og/og-blog.jpg", body, preload_slug="storm-city")


# ───────────────────────── 电影感 ─────────────────────────
ACTS = [
    ("hm1", "第一幕", "骗局之屋",
     "影片前半段发生在日据时期的豪宅中，色彩被高度克制——墨绿色的壁纸、深棕色的木制家具、灰绿色的和服。摄影指导丁正勋大量使用<strong>柔光箱加网格</strong>，让光线像被滤过一样均匀而收敛，暗部细节隐没在近乎黑色的阴影里，营造出压抑、阴谋的氛围。",
     "关键技巧：暗部压缩 + 单一主色调 + 柔光散射。这种配色策略让画面看起来“昂贵”而克制——这也是电影感的常见特征：<strong>色彩是叙事工具，不是装饰。</strong>",
     ["低饱和度", "冷调为主", "暗部压缩"],
     [("深墨绿", "#2d4a3e"), ("暗红", "#8b3a2e"), ("玄黑", "#1a1c20"), ("亚麻", "#d4c4ae"), ("灰绿", "#6a7a6a")]),
    ("hm2", "第二幕", "欲望之庭",
     "随着剧情深入，色彩开始“解冻”。庭院场景中，阳光透过树叶洒下的光斑被镜头夸张放大，形成柔和的光晕。丁正勋使用了<strong>Cooke S4 系列镜头</strong>——以柔和肤色还原和高光滚落特性著称——让女性的肤色呈现出瓷器般的温润质感。",
     "关键技巧：暖色渗入冷色环境 + 柔光镜头 + 前景虚化。这是电影感摄影中最实用的手法之一：<strong>在画面中制造色彩温差</strong>，冷色调环境中留一处暖光，立刻有了故事感。",
     ["暖调渗透", "金色高光", "柔焦"],
     [("琥珀金", "#c4a050"), ("苔绿", "#4a6a3a"), ("米白", "#e8d8c0"), ("赭石", "#8a6050"), ("墨青", "#2a3a3a")]),
    ("hm3", "第三幕", "解放之红",
     "影片的视觉高潮随着角色的解放而彻底释放——红色成为绝对主角。地下室、逃亡场景以高饱和的红色、深蓝和金色构成近乎表现主义的视觉。丁正勋在此处使用了<strong>更大光比的布光方案</strong>，暗部的细节被刻意牺牲，形成类似 Rembrandt 绘画的戏剧性光影。",
     "关键技巧：大胆使用互补色对撞 + 硬光与柔光交替 + 暗部“沉到底”。从一个器材党的角度看，这种效果很大程度上来自 <strong>ARRI Master Prime 镜头</strong>极高的对比度传递和焦外质感。",
     ["高饱和红", "强对比", "宽动态"],
     [("殷红", "#8a2020"), ("午夜蓝", "#1a1a28"), ("烛光金", "#d4a050"), ("酒红", "#3a2020"), ("暖白", "#e8d0b0")]),
]

RECIPES = [
    ("01", "镜头选择是第一步", "电影感的核心秘密在镜头里。<strong>老式手动镜头</strong>（如 Zeiss Contax、Leica R、Pentax SMC）因其独特的镀膜和光学设计，天然带有微妙的色彩倾向和焦外个性。变迹滤镜 (Apodization) 镜头如 Sony FE 100mm f/2.8 STF GM 能产生奶油般滚落的焦外，这是电影感的标志之一。"),
    ("02", "光线要有“方向感”", "电影布光的第一原则：<strong>永远让光有明确的动机</strong>。窗光、台灯、烛光——每一束光都应该在画面内找到来源。用<strong>蝴蝶布 (Butterfly Net)</strong> 打散硬光，用<strong>反光板 (Reflector)</strong> 补暗部，用<strong>黑旗 (Flag)</strong> 裁切光区。三步就能把普通窗光变成电影光。"),
    ("03", "色彩编排：三分法", "电影调色的黄金法则：<strong>亮部占 60%，中间调 30%，暗部 10%</strong>——但这是亮度。色彩上则是 <strong>主色 60%、辅助色 30%、点缀色 10%</strong>。《小姐》的配色就是教科书：墨绿(主) / 米白(辅) / 红(点)。三分法让画面有层次而不杂乱。"),
    ("04", "画幅与比例", "16:9 或 2.35:1 的电影宽高比是“电影感”的最快捷径。但更重要的是<strong>构图中的“呼吸感”</strong>——人物头顶留白比常规多一点，前景放一些虚化元素（叶子、门框、玻璃），制造<strong>窥视感</strong>。这是朴赞郁最爱的构图语言之一。"),
    ("05", "噪点与颗粒", "数字传感器的干净画面有时候反而“太视频”。适度的<strong>胶片颗粒模拟</strong>（推荐 Dehancer 或 Alien Skin Exposure）可以给画面覆上一层呼吸感。而高ISO噪点如果控制得好（有纹理但不是彩噪），可以制造出16mm胶片的粗粝质感——这是独立电影感的来源。"),
    ("06", "后期：LUT 是起点不是终点", "直接用电影 LUT 往往效果生硬。正确的做法是：<strong>先校准曝光和白平衡</strong>，然后套 LUT 到 30-50% 强度，最后手动调整曲线——把暗部稍微提亮（抬升 5-10 个点）再压低（Roll-off），制造<strong>柔和的“胶片肩部”</strong>。高光部分做一点柔和压缩，这是数字模拟电影感的关键一步。"),
]


# ───────────────────────── 电影感:配方的配图与要点(按编号接在上面的导语后面) ─────────────────────────
# kind:img 一张配图 / swatches 剧照取色 / ratio 画幅切换 / wipe 调色前后滑杆
# 配图在 web/img/recipe/,由 tools/build_webimg.py 从网上的免费图库照片(Pexels 许可,不要求署名)裁出来;作者记在这里,页面上标出来源。
WEBIMG_CREDIT = {
    "lens-contax": "Igor Miličević",
    "light-window": "yudith djo",
    "cinema-seats": "Abhijit Dey",
    "film-strip": "DΛVΞ GΛRCIΛ",          # 作者主页写明“发布时请署名”
    "cinema-bokeh": "Pavan Sai .D",
}
RECIPE_MORE = {
    "01": dict(kind="img", img="lens-contax", alt="一支老式镜头的光圈环特写（黑白照片）", subject="老式镜头的光圈环",
               more=[
                   ("镀膜决定“味道”", "老镜头多是单层或早期的多层镀膜，逆光时容易出现偏色的眩光和灰雾——放在今天就成了“味道”。Pentax 1971 年的 SMC（Super-Multi-Coating）是较早的多层镀膜之一，把眩光压了下去，色彩也更干净。"),
                   ("手动对焦让人慢下来", "手动镜头快不起来，取景、对焦、构图成了一套连贯的动作，反而更容易安排焦平面：焦内是主体，焦外是气氛。"),
                   ("变迹滤镜 = 奶油焦外", "Sony FE 100mm F2.8 STF GM（2017 年发布）在光路里放了一片 APD 变迹镜片：中心通光多、边缘通光少，焦外光斑的边缘被柔化。它标称 f/2.8，实际通光量约相当于 T5.6——奶油般焦外的代价是大约两档进光。"),
                   ("不换镜头也行", "大光圈、长焦距、靠近主体，三样凑齐，现代镜头一样能拍出柔和的焦外。"),
               ]),
    "02": dict(kind="img", img="light-window", alt="窗框的影子投在被阳光照亮的墙上", subject="窗光投在墙上的影子",
               more=[
                   ("先找“动机”", "画面里的光，最好在画内或画外有一个说得通的位置：窗、门缝、台灯、屏幕。观众能猜到光从哪来，画面就“成立”了。"),
                   ("硬光还是柔光，看光源的大小", "光源相对主体越小（直射的太阳、裸灯泡），影子边缘越硬，越有戏剧性；光源越大（阴天、加了柔光布的窗），过渡越柔和。同一扇窗，加一块蝴蝶布就从硬光变成了柔光。"),
                   ("反光板补暗部，黑旗裁杂光", "白色或银色反光板把光弹回阴影一侧，保住暗部细节；黑旗吸光，切掉画面边缘不想要的光。一加一减，立体感就出来了。"),
                   ("色温也是剧情", "烛光约 1800–1900K，白炽台灯约 2700–3000K，正午日光约 5500K，阴天约 6500–7500K。白平衡按主光来定，其余的光自然偏色——暖的更暖，冷的更冷。"),
               ]),
    "03": dict(kind="swatches", subject="《小姐》三幕各一张剧照",
               more=[
                   ("先分亮度，再分颜色", "把画面去色看一眼：如果亮、中、暗三档挤在一起，说明层次没拉开。先让亮度有对比，再谈色彩。"),
                   ("给颜色分角色", "主色负责气氛，占大面积；辅助色压住次级层次；点缀色只给视觉焦点，面积越小越显眼。"),
                   ("拆的是单个画面", "下面是从三幕各一张剧照里直接取样的 5 个主色，色块的宽度就是它在画面里的占比。第一张的暗部是近黑加灰蓝；第二张的白与灰落在人物身上，背景是近黑和深浅两级的棕色；第三张大半是米色、卡其这类低饱和的中间调，黑发是暗部，饱和的红只在嘴唇上——占比极小，反而最抢眼。同一部片换一个场景，配比就完全不同。"),
                   ("看示波器，别只看眼睛", "调色时打开波形图和矢量示波器：亮度挤在哪一档、颜色偏向哪个色相，比肉眼判断更可靠。"),
               ]),
    "04": dict(kind="ratio", img="cinema-seats", alt="老影院里成排的红色座椅", subject="老影院里的红色座椅",
               more=[
                   ("常见画幅", "4:3（1.33:1，早期电影和老电视）、16:9（1.78:1，今天视频的默认比例）、1.85:1（欧美院线常见的遮幅）、2.35:1 / 2.39:1（变形宽银幕，最“电影”的比例）。《布达佩斯大饭店》在 1.37:1、1.85:1 和 2.35:1 之间切换，用画幅本身讲故事。"),
                   ("宽画幅为什么像电影", "横向拉长之后，视线自然从左到右扫过画面，地平线和人物之间多出一层“舞台感”；上下的黑边把注意力锁进画框。"),
                   ("留白与遮挡", "头顶留白比常规多一点，人物会显得安静；前景放一片虚化的叶子、门框或玻璃，画面里就多了一个“看”的位置。"),
                   ("动手试", "点图上的按钮，同一张图裁成不同画幅，看主体和留白怎么变。"),
               ]),
    "05": dict(kind="img", img="film-strip", alt="一卷举起来的胶片，背景是虚化的光斑", subject="胶片",
               more=[
                   ("颗粒不等于噪点", "胶片颗粒是随机分布的银盐或染料团，中间调最明显，暗部和大片纯色处反而不显；数字噪点在高感光度下更多堆在暗部，还常带彩色斑点。前者是质感，后者是瑕疵。"),
                   ("画幅越小，颗粒越粗", "16mm 胶片的单格面积只有 35mm 的五分之一左右，放大到同一尺寸，颗粒自然更显眼。"),
                   ("模拟颗粒的工具", "Dehancer、Alien Skin Exposure 这类胶片模拟插件都带颗粒，大小和强度都能调，Dehancer 还按 8mm / 16mm / 35mm / 65mm 分档；Lightroom、Capture One 里的“颗粒”滑杆是最轻的做法。"),
                   ("加在哪、加多少", "颗粒加在调色之后、缩图导出之前；缩小尺寸会削弱颗粒，导出后按实际显示大小再看一眼。强度以“凑近才看得见”为宜。"),
               ]),
    "06": dict(kind="wipe", img="cinema-bokeh", alt="灯光暗下来的影院座席，远处有一只爆米花桶的虚影", subject="影院座席",
               more=[
                   ("先校准", "先把曝光和白平衡调对：该亮的地方亮，该暗的地方留得住细节。LUT 是在“正常”素材上调出来的，底子歪了，套什么都会怪。"),
                   ("LUT 只用三到五成", "把 LUT 的强度降到 30%–50%，留下它的色彩倾向，不让对比度和饱和度一步到位。"),
                   ("手动调曲线", "暗部往上抬 5–10 个点，让黑不是死黑；中间调略压，画面沉得下来；高光做柔和压缩（Roll-off），亮部的过渡像胶片的“肩部”。"),
                   ("保护肤色", "整体调完后单独检查人物肤色，必要时用蒙版或限定器把肤色拉回自然。"),
                   ("动手试", "在图上左右拖动，对比“压平示意”和调色后的差别。压平版由同一张图去饱和、抬起黑位模拟而来，不是原始素材。"),
               ]),
}
RATIOS = [("4:3", "1.3333", "4:3 = 1.33:1", False), ("16:9", "1.7778", "16:9 = 1.78:1", True),
          ("2.39:1", "2.39", "2.39:1 = 变形宽银幕", False)]                 # (按钮, 宽高比, 图注, 是否默认)
FILM_SWATCH = [("hm1", "第一幕"), ("hm2", "第二幕"), ("hm3", "第三幕")]
FP_CATS = ("风光", "航拍", "城市", "自然", "夜景")                            # 与 build_portfolio.py 的 CATS 一致
FP_HUES = ((345, 360, "红"), (0, 15, "红"), (15, 45, "橙"), (45, 70, "黄"), (70, 165, "绿"),
           (165, 195, "青"), (195, 255, "蓝"), (255, 300, "紫"), (300, 345, "品红"))   # 色相角分档,与 site.js 里同一张表一致
FP_ROLES = ("主色", "辅助色", "点缀色")
FP_ZONES = (("l", "亮部"), ("m", "中间调"), ("d", "暗部"))


def webimg(name, alt, sizes="(max-width: 640px) 100vw, 50vw"):
    """配方配图(web/img/recipe/,1400×933,两档 800/1400)。"""
    return (f'<img src="/img/recipe/{name}-1400.webp" '
            f'srcset="/img/recipe/{name}-800.webp 800w, /img/recipe/{name}-1400.webp 1400w" '
            f'sizes="{sizes}" width="1400" height="933" loading="lazy" decoding="async" alt="{alt}">')


def recipe_fig(inner, cap):
    return f'<figure class="recipe__fig">{inner}<figcaption class="recipe__cap">{cap}</figcaption></figure>'


def recipe_media(r):
    """配方配图:一张图 / 三张剧照取色 / 画幅切换 / 调色前后滑杆。"""
    img = r.get("img", "")
    credit = WEBIMG_CREDIT.get(img)
    cap = r["subject"] + (f" · 配图来自 Pexels（{credit}）" if credit else " · 配图来自 Pexels")
    lqip = f'<div class="ph__move" style="--lqip:url(/img/recipe/{img}-20.webp)">'
    if r["kind"] == "img":
        return recipe_fig(f'<div class="ph recipe__media">{lqip}{webimg(img, r["alt"])}</div></div>', cap)
    if r["kind"] == "ratio":
        on = next(x for x in RATIOS if x[3])
        btns = "".join(f'<button type="button" data-ratio="{v}" data-ratio-label="{note}" aria-pressed="{"true" if is_on else "false"}">{n}</button>'
                       for n, v, note, is_on in RATIOS)
        return recipe_fig(
            f'<div class="ph recipe__media recipe__media--stage" data-ratio-frame style="--ar:{on[1]}">'
            f'<div class="recipe__view">{lqip}{webimg(img, r["alt"])}</div></div>'
            f'<div class="ratio" role="group" aria-label="切换画幅">{btns}</div></div>',
            f'{cap} · <span data-ratio-note>{on[2]}</span>')
    if r["kind"] == "wipe":
        return recipe_fig(
            f'<div class="ph recipe__media wipe" data-wipe style="--x:55%">{lqip}{webimg(img, r["alt"])}</div>'
            f'<div class="wipe__before" aria-hidden="true">{webimg("cinema-flat", "")}</div>'
            '<input class="wipe__range" type="range" min="0" max="100" step="1" value="55" aria-label="拖动对比调色前后" data-wipe-range>'
            '<span class="wipe__tag wipe__tag--l">调色前 · 压平示意</span><span class="wipe__tag wipe__tag--r">调色后</span></div>',
            cap + "；左侧“调色前”为同一张图的压平示意")
    cols = "".join(
        f'<figure class="swatch"><div class="ph swatch__img"><div class="ph__move"{S.lqip_style(slug, "films")}>'
        f'{film_img(slug, f"《小姐》{act}剧照", sizes="(max-width: 640px) 33vw, 18vw")}</div></div>'
        '<div class="swatch__bar" aria-hidden="true">'
        + "".join(f'<i style="flex:{share} 1 0;background:{c}"></i>' for c, share in FP["films"][slug]["pal"])
        + f'</div><figcaption>{act}</figcaption></figure>' for slug, act in FILM_SWATCH)
    return recipe_fig(f'<div class="swatches">{cols}</div>',
                      "《小姐》三幕各一张剧照，色块是从这张剧照里取样的 5 个主色 · 剧照版权归片方所有，仅作色彩分析引用")


def recipe_card(num, title, text):
    m = RECIPE_MORE[num]
    points = "".join(f'            <li><b>{k}</b><span>{v}</span></li>\n' for k, v in m["more"])
    return (f'        <article class="recipe recipe--{m["kind"]}">\n'
            f'          <p class="recipe__num num">{num}.</p>\n'
            f'          <h3 class="recipe__title">{title}</h3>\n'
            + recipe_media(m) + "\n"
            + f'          <p class="recipe__text">{text}</p>\n'
            f'          <ul class="recipe__more">\n{points}          </ul>\n'
            '        </article>\n')


# ───────────────────────── 电影感:作品指纹(每张作品压成一条色带 + 单张取色 / 亮度三分) ─────────────────────────
def fp_hue_name(h):
    return next((name for lo, hi, name in FP_HUES if lo <= h < hi), "")


def fp_verdict(f):
    """一句实话:只描述这张图的亮度分布和主色倾向,不打分。site.js 里有同一段逻辑,改这里要一起改。"""
    light, mid, dark = f["zones"]
    if dark >= 50:
        tone = "暗部占了一半以上，画面偏暗。"
    elif light >= 50:
        tone = "亮部占了一半以上，画面偏亮。"
    elif max(f["zones"]) - min(f["zones"]) <= 12:
        tone = "亮、中、暗三档比较接近。"
    elif mid >= max(light, dark):
        tone = "以中间调为主。"
    else:
        tone = ("暗部" if dark > light else "亮部") + "最多。"
    name = fp_hue_name(f["hue"])
    hue = f"主色色相 {f['hue']}°，偏{name}。" if name else "主色和辅助色都接近中性色。"
    return f"{tone}亮部 {light}%、中间调 {mid}%、暗部 {dark}%。{hue}"


def fp_rows():
    """行: [slug, 编号, 分类, 地点, [亮, 中, 暗], [[色值, 占比] × 5], [主, 辅, 点缀], 色相(-1 = 中性), 平均亮度]
       日期与器材不进这份表,直接写在每一格的 data-date / data-model 上(灯箱本来就读那里)。"""
    rows = []
    for i, p in enumerate(S.manifest(), 1):
        f = FP["photos"].get(p["slug"])
        if not f:
            sys.exit(f"fingerprint.json 里没有 {p['slug']},重跑 python -I tools/build_fingerprint.py")
        rows.append([p["slug"], f"{i:02d}", p["cat"], (p.get("place") or "").strip(), f["zones"], f["pal"], f["role"], f["hue"], f["lum"]])
    return rows


def fp_cell(p, i, wh20):
    """色带上的一格:20px 底图拉成细条;点开走灯箱看 2200 大图(无 JS 时新开大图)。"""
    slug, cat = p["slug"], p["cat"]
    place = (p.get("place") or "").strip()
    cap = " · ".join([f"{i:02d}", cat] + ([place] if place else []))
    alt = f"{cat}：{place}" if place else f"{cat}摄影作品"
    meta = ""
    for key, attr in (("date", "data-date"), ("model", "data-model")):
        val = (p.get(key) or "").replace("\x00", "").strip()
        if val:
            meta += f' {attr}="{html.escape(val, quote=True)}"'
    return (f'<a class="fp__cell" href="{S.url(slug, 2200)}" target="_blank" rel="noopener" data-lb data-fp-cell data-i="{i - 1}" '
            f'data-cap="{html.escape(cap, quote=True)}" data-alt="{html.escape(alt, quote=True)}"{meta}>'
            f'<img src="{S.url(slug, 20)}" width="{wh20[0]}" height="{wh20[1]}" alt="" loading="lazy" decoding="async"></a>')


def fp_marks(f):
    """体检面板里的三样:取色条、角色清单、亮度三分条。窄色块里放不下“亮部 9%”就只留百分比(JS 接管后会按实际宽度再调)。"""
    pal = "".join(f'<i style="flex:{share} 1 0;background:{c}"></i>' for c, share in f["pal"])
    cols = f["pal"]
    roles = "".join(
        f'<li><i style="background:{cols[k][0]}"></i>{name} <code>{cols[k][0]}</code></li>' if k >= 0
        else f'<li>{name}：没有明显的点缀色</li>'
        for name, k in zip(FP_ROLES, f["role"]))
    zones = "".join(
        f'<i class="fp__z fp__z--{key}" style="width:{v}%">{(name + " ") if v >= 20 else ""}{v if v >= 6 else ""}%</i>'
        if v >= 6 else f'<i class="fp__z fp__z--{key}" style="width:{v}%"></i>'
        for (key, name), v in zip(FP_ZONES, f["zones"]))
    return pal, roles, zones


def fingerprint_sec():
    photos = S.manifest()
    rows = fp_rows()
    slug0 = rows[0][0]
    w, h = S.dims(slug0)
    pal, roles, zones = fp_marks(FP["photos"][slug0])
    n = len(rows)
    avg = [int(sum(r[4][k] for r in rows) / n + 0.5) for k in range(3)]     # 四舍五入(逢 .5 进位),同 build_fingerprint.py
    big = ("亮部", "中间调", "暗部")[avg.index(max(avg))]
    cells = ""
    for i, p in enumerate(photos, 1):
        w20, h20 = S.dims(p["slug"])
        cells += "        " + fp_cell(p, i, (20, max(1, round(20 * h20 / w20)))) + "\n"
    data = json.dumps(rows, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    cap0 = " · ".join([rows[0][2]] + ([rows[0][3]] if rows[0][3] else []))
    return f"""  <!-- ═══ 作品指纹:每张作品压成一条色带 + 单张取色 / 亮度三分(数据在下面的 fp-data 里) ═══ -->
  <section class="section" id="fingerprint" aria-labelledby="fp-title" data-fp>
    <div class="wrap">
      <header class="sec-head fp__head">
        <div><p class="eyebrow">指纹 / Fingerprint</p><h2 class="sec-title" id="fp-title">作品指纹</h2></div>
        <p class="sound__hint"><span class="fp__hint-mouse">每一格是一张作品 · 悬停看作品，点开看大图</span><span class="fp__hint-touch">每一格是一张作品 · 轻点一格，换到下面的体检</span></p>
      </header>
      <p class="fp__intro">做法借自「电影指纹」：把一部片按时间抽出的每一帧压成一根细条，按顺序排开，整部片的颜色和明暗节奏就成了一条色带。这里把 {n} 张作品各压成一条。换一种排法，能看出不同的东西：按编号，是选片的顺序；按分类，是不同题材各自的用色习惯；按色相，是整组作品在色环上的分布；按明度，是从暗到亮的一条过渡。</p>
      <div class="fp__tools filters" data-fp-sort role="group" aria-label="色带的排列方式">
        <button type="button" class="filter" data-fp-sort="index" aria-pressed="true">编号</button>
        <button type="button" class="filter" data-fp-sort="cat" aria-pressed="false">分类</button>
        <button type="button" class="filter" data-fp-sort="hue" aria-pressed="false">色相</button>
        <button type="button" class="filter" data-fp-sort="lum" aria-pressed="false">明度</button>
      </div>
      <div class="fp__strip" data-fp-strip data-fp-cats="{'|'.join(FP_CATS)}" data-lb-group aria-label="{n} 张作品的色带">
{cells}      </div>
      <p class="fp__legend" data-fp-legend>01 — {n:02d} · 与作品集编号一致</p>
      <div class="fp__panel">
        <figure class="fp__fig">
          <div class="fp__img"><img data-fp-img src="{S.url(slug0, 800)}" srcset="{S.url(slug0, 800)} 800w, {S.url(slug0, 1400)} 1400w" sizes="(max-width: 900px) 92vw, 540px" width="{w}" height="{h}" decoding="async" alt="{alt_of(slug0)}"></div>
          <figcaption><span class="num" data-fp-num>{rows[0][1]}</span><span data-fp-cap>{cap0}</span></figcaption>
        </figure>
        <div class="fp__data">
          <p class="eyebrow">体检 / Check</p>
          <h3 class="fp__sub">单张取色与亮度三分</h3>
          <p class="fp__label">取色 · 色块宽度是它在画面里的占比</p>
          <div class="fp__pal" data-fp-pal>{pal}</div>
          <ul class="fp__roles" data-fp-roles>{roles}</ul>
          <p class="fp__label">亮度三等分 · 两条刻度线是配方 03 的参考配比 60 / 30 / 10</p>
          <div class="fp__bar" data-fp-bar>{zones}</div>
          <p class="fp__verdict" data-fp-verdict>{fp_verdict(FP["photos"][slug0])}</p>
          <div class="fp__actions">
            <button type="button" data-fp-prev>← 上一张</button>
            <button type="button" data-fp-next>下一张 →</button>
            <button type="button" data-fp-rand>随便一张</button>
            <button type="button" data-fp-open>看大图</button>
            <button type="button" data-fp-save>下载指纹卡</button>
          </div>
        </div>
      </div>
      <p class="fp__note">色带和取色由程序从每张作品的 800px 小图算出，反映的是大致倾向，不是精确测量。刻度线是上面配方 03 写的参考配比 60 / 30 / 10；这 {n} 张作品的平均配比约是 {avg[0]} / {avg[1]} / {avg[2]}，{big}占得最多。</p>
    </div>
    <script type="application/json" id="fp-data">{data}</script>
  </section>
"""


# ───────────────────────── 电影感:色彩图谱 / 静帧墙 / 照片体检 / 调色台 ─────────────────────────
# 这四块在这里只生成标题、说明和外壳;圆点、格子、结果都由 site.js 按 fp-data 和访客的操作在浏览器里生成,
# 没有 JS 时整块隐藏、只留一句提示(数据本身在「作品指纹」的色带里仍然看得到)。
CM_AXIS = 88         # 色相轴占图谱宽度的百分比,其余留给中性色
CM_LABELS = ("红", "橙", "黄", "绿", "青", "蓝", "紫", "品红", "中性")
SORT_MODES = (("index", "编号"), ("cat", "分类"), ("hue", "色相"), ("lum", "明度"))
JS_NOTE = '<p class="js-note">这个模块需要浏览器启用 JavaScript。</p>'
GR_PRESET_NAMES = (("flat", "原片"), ("cine", "电影感"), ("teal", "青橙"), ("warm", "暖调"), ("mono", "黑白"))
GR_SLIDERS = (       # (参数名, 标签, 最小, 最大, 单位);每个预设的数值在 site.js 的 GR_PRESETS 里
    ("temp", "白平衡", -100, 100, ""), ("lut", "LUT 强度", 0, 100, "%"), ("lift", "暗部抬升", 0, 15, ""),
    ("shoulder", "高光压缩", 0, 100, ""), ("contrast", "对比", 70, 130, ""), ("sat", "饱和", 0, 150, "%"),
    ("grain", "颗粒", 0, 100, ""), ("vig", "暗角", 0, 100, ""))


def cm_label_pos():
    """色相轴上各个名称的中心(占图谱宽度的百分比)。轴从 345° 起排(与 site.js 的 fpHueKey 同一个换算),红色(345°–15°)不会被切成两段。"""
    bands = ((345, 375, "红"), (15, 45, "橙"), (45, 70, "黄"), (70, 165, "绿"),
             (165, 195, "青"), (195, 255, "蓝"), (255, 300, "紫"), (300, 345, "品红"))
    pos = {name: ((lo - 345) % 360 + (hi - lo) / 2) / 360 * CM_AXIS for lo, hi, name in bands}
    pos["中性"] = CM_AXIS + (100 - CM_AXIS) / 2
    return pos


def sort_buttons():
    return "".join(f'<button type="button" class="filter" data-sort="{m}" aria-pressed="{"true" if k == 0 else "false"}">{t}</button>'
                   for k, (m, t) in enumerate(SORT_MODES))


def module_head(eyebrow, title, hid, hint, touch=None):
    """四个模块的小标题。hint 是给鼠标设备的提示;触屏没有悬停,给了 touch 就换成那句(窄屏规则同 .fp__head:标题和提示上下排)"""
    if touch:
        hint = f'<span class="fp__hint-mouse">{hint}</span><span class="fp__hint-touch">{touch}</span>'
    return (f'      <header class="sec-head fp__head">\n'
            f'        <div><p class="eyebrow">{eyebrow}</p><h2 class="sec-title" id="{hid}">{title}</h2></div>\n'
            f'        <p class="sound__hint">{hint}</p>\n'
            '      </header>\n')


def colormap_sec():
    n = len(FP["photos"])
    neutral = sum(1 for v in FP["photos"].values() if v["hue"] < 0)
    pos = cm_label_pos()
    labels = "".join(f'<i style="left:{pos[name]:.1f}%">{name}</i>' for name in CM_LABELS)
    cats = "".join(f'<button type="button" class="filter" data-cm-cat="{c}" aria-pressed="{"true" if k == 0 else "false"}">{c}</button>'
                   for k, c in enumerate(("全部",) + FP_CATS))
    return f"""  <!-- ═══ 色彩图谱:横轴色相、纵轴明度,每一点是一张作品(圆点由 site.js 生成) ═══ -->
  <section class="section" id="colormap" aria-labelledby="cm-title" data-cm>
    <div class="wrap">
{module_head("图谱 / Color Map", "色彩图谱", "cm-title", "横轴是色相，纵轴是明度 · 悬停预览，点开看大图", "横轴是色相，纵轴是明度 · 轻点看大图")}      <p class="fp__intro">把 {n} 张作品按主色的色相和整张的平均亮度摆到一张图上。点挤在哪一片，整组作品的用色就偏向哪；落在同一片的，就是看起来像“一家人”的作品。主色和辅助色都接近灰的 {neutral} 张没有色相，排在最右边的“中性”区。按分类高亮，能看到不同题材各自待在什么地方。</p>
      <div class="filters" data-cm-cats role="group" aria-label="按分类高亮">{cats}</div>
      <div class="cm">
        <div class="cm__y" aria-hidden="true"><span>亮</span><span>暗</span></div>
        <div class="cm__plot" data-cm-plot></div>
        <div class="cm__x" aria-hidden="true">{labels}</div>
      </div>
      <p class="fp__legend" data-cm-legend aria-live="polite"></p>
      {JS_NOTE}
    </div>
  </section>
"""


def wall_sec():
    n = len(FP["photos"])
    return f"""  <!-- ═══ 静帧墙:每张作品一格,可按 编号 / 分类 / 色相 / 明度 重排(格子由 site.js 生成) ═══ -->
  <section class="section" id="wall" aria-labelledby="wall-title" data-wall>
    <div class="wrap">
{module_head("静帧 / Frames", "静帧墙", "wall-title", "一格一张 · 悬停看编号，点开看大图", "一格一张 · 轻点看大图")}      <div class="filters" data-wall-sort role="group" aria-label="静帧墙的排列方式">{sort_buttons()}</div>
      <div class="wall" data-wall-grid data-fp-cats="{'|'.join(FP_CATS)}"></div>
      <p class="fp__legend" data-wall-legend>01 — {n:02d} · 与作品集编号一致</p>
      {JS_NOTE}
    </div>
  </section>
"""


def checkup_sec():
    return f"""  <!-- ═══ 给我的照片体检:访客的照片只在浏览器里算取色与亮度三分,不上传 ═══ -->
  <section class="section" id="checkup" aria-labelledby="ck-title" data-ck>
    <div class="wrap">
{module_head("体检 / Check-up", "给我的照片体检", "ck-title", "和上面用的是同一套规则")}      <p class="fp__intro">把你自己的一张照片拖进来，页面按同样的规则算出取色、亮度三分和一句描述，也能下载成指纹卡。照片只在你的浏览器里处理，不会上传，也不会保存。手边没有合适的照片，可以先用站内的一张作品试试。</p>
      <div class="ck" data-ck-root>
        <label class="ck__drop" data-ck-drop>
          <input type="file" accept="image/*" data-ck-file>
          <p class="ck__big">把照片拖到这里，或点击选择</p>
          <p class="ck__small">JPG / PNG / WebP · 不上传、不保存</p>
        </label>
        <button type="button" class="ck__try" data-ck-try>先用站内的一张作品试试</button>
        <div class="ck__result" data-ck-result hidden>
          <figure class="fp__fig ck__fig">
            <div class="fp__img"><img data-ck-img alt="你的照片"></div>
            <div class="ck__strip" aria-hidden="true"><img data-ck-strip alt=""></div>
            <figcaption><span data-ck-cap>你的照片</span></figcaption>
          </figure>
          <div class="fp__data">
            <p class="fp__label">取色 · 色块宽度是它在画面里的占比</p>
            <div class="fp__pal" data-ck-pal></div>
            <ul class="fp__roles" data-ck-roles></ul>
            <p class="fp__label">亮度三等分 · 两条刻度线是配方 03 的参考配比 60 / 30 / 10</p>
            <div class="fp__bar" data-ck-bar></div>
            <p class="fp__verdict" data-ck-verdict></p>
            <div class="fp__actions">
              <button type="button" data-ck-save>下载指纹卡</button>
              <button type="button" data-ck-again>换一张</button>
            </div>
          </div>
        </div>
        <p class="ck__msg" data-ck-msg role="status"></p>
      </div>
      {JS_NOTE}
    </div>
  </section>
"""


def grader_sec():
    presets = "".join(f'<button type="button" class="filter" data-gr-preset="{key}" aria-pressed="{"true" if key == "cine" else "false"}">{name}</button>'
                      for key, name in GR_PRESET_NAMES)
    sliders = "".join(
        f'<label class="slider"><span>{label}</span><input type="range" min="{lo}" max="{hi}" step="1" value="0" data-gr-k="{key}">'
        f'<output data-gr-out="{key}"></output></label>' for key, label, lo, hi, unit in GR_SLIDERS)
    return f"""  <!-- ═══ 电影感调色台:在站内作品上现场试配方里的手段,全在浏览器里完成 ═══ -->
  <section class="section" id="grader" aria-labelledby="gr-title" data-gr>
    <div class="wrap">
{module_head("调色台 / Grader", "电影感调色台", "gr-title", "在站内的作品上试配方里的手段")}      <p class="fp__intro">选一张作品，拖一拖滑杆，把上面几条配方里的事现场做一遍：先定白平衡，把 LUT 压到一半左右的强度，抬起暗部、压住高光，最后加颗粒和暗角。在图上左右拖动，可以对比调整前的样子；想回到没调过的原图，点预设里的“原片”。调好的可以下载。</p>
      <div class="gr">
        <div class="gr__stage">
          <div class="gr__frame" data-gr-frame>
            <canvas data-gr-canvas width="800" height="533"></canvas>
            <div class="wipe__before" data-gr-orig aria-hidden="true"><img data-gr-img alt=""></div>
            <input class="wipe__range" type="range" min="0" max="100" step="1" value="0" aria-label="拖动对比原片" data-gr-wipe>
            <span class="wipe__tag wipe__tag--l">原片</span><span class="wipe__tag wipe__tag--r">调色后</span>
          </div>
          <div class="gr__pick" data-gr-pick aria-label="换一张作品"></div>
        </div>
        <div class="gr__panel">
          <p class="fp__label">预设</p>
          <div class="gr__presets" data-gr-presets role="group" aria-label="预设">{presets}</div>
          <div class="gr__sliders">{sliders}</div>
          <div class="gr__row"><span>画幅</span>
            <button type="button" class="filter" data-gr-ratio="0" aria-pressed="true">不加</button>
            <button type="button" class="filter" data-gr-ratio="1.7778" aria-pressed="false">16:9</button>
            <button type="button" class="filter" data-gr-ratio="2.39" aria-pressed="false">2.39:1</button>
          </div>
          <div class="fp__actions">
            <button type="button" data-gr-rand>换一张作品</button>
            <button type="button" data-gr-save>下载成图</button>
          </div>
        </div>
      </div>
      <p class="fp__note">这里的“LUT”是一个简化的青橙分离调色（暗部偏青、亮部偏暖），不是真正的 .cube 文件；颗粒、暗角和画幅裁切都是现算的。调色只在这台设备的浏览器里完成，下载的是 1400 宽的 JPG，颗粒缩图后会变淡。</p>
      {JS_NOTE}
    </div>
  </section>
"""


# 更多片单:每部一张真实剧照(剧照版权归各自片方,仅作色彩与光线分析引用)
FILMS = [
    ("itmfl", "2000 · 王家卫 / 杜可风 · 李屏宾", "花样年华",
     "六十年代的香港，两个人在狭窄的走廊、楼梯和窗框之间擦肩而过。色彩是这部片子的第二主角：旗袍的饱和红绿、墙纸的暗黄、路灯的暖橙，把克制的气氛一层层叠起来。镜头很少给全景，门框、窗框和镜子把人物框在画中画里。",
     ["饱和红绿", "框中框构图", "实用光源"]),
    ("budapest", "2014 · 韦斯·安德森 / 罗伯特·约曼", "布达佩斯大饭店",
     "粉彩色的糖果世界：粉、薄荷绿、淡紫，加上严格的对称构图和几乎贴着正面的平光。1930 年代那一段用了 1.37:1 的学院画幅，把人物挤在画框正中，几乎没有阴影。",
     ["粉彩配色", "对称构图", "平光"]),
    ("br2049", "2017 · 丹尼斯·维伦纽瓦 / 罗杰·迪金斯", "银翼杀手2049",
     "橙与青的对撞：拉斯维加斯的橙色沙尘和海堤的冷蓝，把同一个世界切成两半。大量体积光和雾气让画面有厚度，人物常常只剩剪影。",
     ["橙青对撞", "体积光", "剪影"]),
]


def build_cinema():
    hero = S.hero(
        "karst-night", alt_of("karst-night"), "电影感",
        '楠萍<i aria-hidden="true"></i>Cinematic Aesthetics · 从银幕到取景器',
        '<p class="hero__note" data-hero-el>《小姐》色彩拆解<br>六个摄影配方<br>作品指纹 · 色彩图谱<br>静帧墙 · 体检 · 调色台</p>',
    )
    intro = """  <!-- ═══ 引言 ═══ -->
  <section class="section" aria-labelledby="cinema-intro">
    <div class="wrap">
      <div class="prose">
        <h2 id="cinema-intro">什么是「电影感」</h2>
        <p>电影感不是一种滤镜，而是一套视觉语言系统——它来自镜头的光学特性、布光的层次逻辑、色彩的情绪编排，以及构图的叙事意识。当我们说一张照片“很电影”，其实是在说它懂得用影像讲故事的语法。</p>
        <p>这篇文章从韩国导演朴赞郁的《小姐》(The Handmaiden, 2016) 出发，拆解电影感的核心密码，以及如何将这套语言翻译到静态摄影中。</p>
        <blockquote>
          <p>每一帧画面都应该有自己的气味。对我来说，电影感就是让观众不仅看到，还能感觉到画面里的温度和湿度。</p>
          <footer>—— 丁正勋 (Chung Chung-hoon)，摄影指导</footer>
        </blockquote>
      </div>
    </div>
  </section>
"""
    chapters = """  <!-- ═══ 《小姐》三幕:整幅剧照逐章揭开(photo-chapters) ═══ -->
  <section class="chapters" data-chapters aria-label="《小姐》的色彩美学">
""" + "".join(
        chapter(slug, f"{act} · {title}", title, f"{body} {key}",
                tags(tl) + palette(pal), film=True)
        for slug, act, title, body, key, tl, pal in ACTS) + """  </section>
"""
    films = "".join(
        f"""        <article class="film">
          <figure class="ph"><div class="ph__move"><img src="/img/films/{slug}-1400.webp" srcset="/img/films/{slug}-800.webp 800w, /img/films/{slug}-1400.webp 1400w" sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 33vw" width="1400" height="875" loading="lazy" decoding="async" alt="《{title}》剧照"></div></figure>
          <p class="film__meta">{meta}</p>
          <h3 class="film__title">{title}</h3>
          <p class="film__text">{text}</p>
          {tags(items)}
        </article>
""" for slug, meta, title, text, items in FILMS)
    films_sec = f"""  <!-- ═══ 更多片单:每部一张真实剧照 + 色彩/光线笔记 ═══ -->
  <section class="section" id="films" aria-labelledby="films-title">
    <div class="wrap">
{sec_head("片单 / More Films", "更多可以拆解的片子", '<p class="sound__hint">剧照版权归各自片方所有，仅作色彩与光线分析引用</p>')}      <div class="films">
{films}      </div>
    </div>
  </section>
"""
    recipes = "".join(recipe_card(num, title, text) for num, title, text in RECIPES)
    recipe_sec = f"""  <!-- ═══ 电影感摄影配方:每条一张配图 + 要点 ═══ -->
  <section class="section" aria-labelledby="recipe-title">
    <div class="wrap">
{sec_head("配方 / Recipes", "电影感摄影配方", '<p class="sound__hint">把你的摄影作品从“好看”变成“像电影”</p>')}      <div class="recipes">
{recipes}      </div>
      <p class="recipes__note">配图是 Pexels 上的免费授权照片（pexels.com，许可不要求署名），作者标在各图的图注里；《小姐》剧照版权归片方所有，仅作色彩与光线分析引用。</p>
    </div>
  </section>
"""
    sound = """  <!-- ═══ 配乐:16 首本地曲目 + LRC 歌词(不自动播放) ═══ -->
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
"""
    body = (hero + intro + chapters + films_sec + recipe_sec + fingerprint_sec() + colormap_sec() + wall_sec()
            + checkup_sec() + grader_sec() + sound + cta())
    return S.page("电影感 — 楠萍 | 风光与航拍摄影",
                  "从电影中学习光与影的语言：色彩叙事、镜头选择与调色配方的拆解笔记。",
                  "/cinema", "/img/og/og-cinema.jpg", body, preload_slug="karst-night")


# ───────────────────────── 器材 ─────────────────────────
GEAR = [
    ("01", "机身", "索尼 A7C2", "轻便的全画幅机身，出门等光时背一整天也不累。"),
    ("02", "镜头", "老蛙镜头", "手动风光头，超广角与细节的主力；手动对焦让我慢下来。"),
    ("03", "镜头", "E 口长焦", "压缩远山与云层的层次，把远处的光拉进画面。"),
    ("04", "灯光", "神牛 V1mid", "机顶闪光灯，补光与弱光环境的备用。"),
    ("05", "航拍", "无人机", '<span class="tbd">机型整理中</span>'),
]


def build_equipment():
    hero = S.hero(
        "backlit-trees", alt_of("backlit-trees"), "器材库",
        '楠萍<i aria-hidden="true"></i>器材 · Equipment',
        '<p class="hero__note" data-hero-el>机身 · 镜头<br>灯光 · 航拍</p>',
    )
    intro = """  <!-- ═══ 在用器材 ═══ -->
  <section class="section" aria-labelledby="gear-title">
    <div class="wrap">
      <div class="prose">
        <h2 id="gear-title">一个器材党的自我修养</h2>
        <p>器材不重要——才怪。好的工具能打开新的视觉可能性。这里是我现在在用的装备：一台轻便的全画幅机身、一支手动风光头、一支长焦，和一盏补光的闪光灯。</p>
      </div>
      <div class="gear" style="margin-top:clamp(40px,6vh,64px)">
""" + "\n".join(
        f'        <div class="gear__row"><span class="gear__num num">{num}</span>'
        f'<h3 class="gear__name">{kind} · {name}</h3><p class="gear__desc">{desc}</p></div>'
        for num, kind, name, desc in GEAR) + """
      </div>
    </div>
  </section>
"""
    view = """  <!-- ═══ 器材观:随滚动逐词点亮(word-highlight) ═══ -->
  <section class="section statement" aria-labelledby="gear-view">
    <div class="wrap">
      <h2 class="eyebrow" id="gear-view">器材观</h2>
      <p class="statement__text" data-highlight>器材的终极意义不是拥有，而是理解。每种镜头都有自己的视觉性格——有的锐利到残忍，有的柔和到慈悲。当你和一套器材相处足够久，你会在按快门之前就看到它看到的世界。</p>
    </div>
  </section>
"""
    body = hero + intro + view + cta()
    return S.page("器材 — 楠萍 | 风光与航拍摄影",
                  "楠萍的工作器材：相机、镜头与灯光配置。",
                  "/equipment", "/img/og/og-equipment.jpg", body, preload_slug="backlit-trees")


# ───────────────────────── 摄影技巧 ─────────────────────────
TIPS = [
    ("arch-bridge", "构图技巧", "好的构图是成功照片的基础。掌握三分法、黄金分割、对称构图等基本构图原则，能让您的照片更具视觉冲击力。",
     ["三分法构图 — 将画面分为九宫格", "引导线构图 — 利用线条引导视线", "对称构图 — 创造平衡美感", "前景中景背景 — 增加画面层次"]),
    ("backlit-trees", "光线运用", "光线是摄影的灵魂。学会观察和利用不同时段的光线，能够创造出不同的氛围和效果。",
     ["黄金时刻 — 日出日落的柔和光线", "蓝调时刻 — 日落后天空的蓝色", "逆光拍摄 — 创造剪影效果", "侧光拍摄 — 突出纹理和立体感"]),
    ("river-sandbar", "航拍技巧", "航拍提供了独特的视角，但需要掌握飞行技巧和拍摄技巧，才能拍出令人震撼的作品。",
     ["飞行安全 — 遵守飞行规则", "高度选择 — 根据场景选择合适高度", "构图规划 — 提前规划飞行路线", "后期处理 — 航拍照片的后期技巧"]),
    ("magenta-sky", "后期处理", "后期处理是摄影创作的重要环节。通过合理的后期处理，能够让照片达到最佳效果。",
     ["色彩调整 — 调整色温、饱和度", "曝光控制 — 平衡高光和阴影", "锐化处理 — 提升画面清晰度", "HDR合成 — 扩展动态范围"]),
]


def build_tips():
    hero = S.hero(
        "mist-lake", alt_of("mist-lake"), "摄影技巧",
        '楠萍<i aria-hidden="true"></i>技巧 · Tips',
        '<p class="hero__note" data-hero-el>构图 · 光线<br>航拍 · 后期</p>',
    )
    lead = """  <!-- ═══ 引导:随滚动逐词点亮(word-highlight) ═══ -->
  <section class="section statement" aria-labelledby="tips-lead">
    <div class="wrap">
      <h2 class="eyebrow" id="tips-lead">摄影技巧分享</h2>
      <p class="statement__text" data-highlight>分享一些实用的摄影技巧和经验，帮助您提升摄影水平，捕捉更美的瞬间。</p>
    </div>
  </section>
"""
    cards = "".join(
        f"""        <article class="tip">
          {figure(slug, "", "(max-width: 900px) 100vw, 24vw")}
          <div>
            <h3 class="tip__title">{title}</h3>
            <p class="tip__text">{text}</p>
            <ul class="tip__list">{''.join(f"<li>{i}</li>" for i in items)}</ul>
          </div>
        </article>
""" for slug, title, text, items in TIPS)
    grid = f"""  <!-- ═══ 四类技巧 ═══ -->
  <section class="section" aria-labelledby="tips-grid" style="padding-top:0">
    <div class="wrap">
      <h2 class="sec-title" id="tips-grid" hidden>摄影技巧</h2>
      <div class="tips">
{cards}      </div>
    </div>
  </section>
"""
    body = hero + lead + grid + cta()
    return S.page("摄影技巧 — 楠萍 | 风光与航拍摄影",
                  "摄影技巧与经验分享：从前期踩点到后期流程。",
                  "/tips", "/img/og/og-tips.jpg", body, preload_slug="mist-lake")


# ───────────────────────── 联系 ─────────────────────────
def build_contact():
    hero = S.hero(
        "riverside-bluehour", alt_of("riverside-bluehour"), "联系我",
        '楠萍<i aria-hidden="true"></i>联系 · Contact',
        '<p class="hero__note" data-hero-el>风光约拍<br>商业拍摄 · 后期制作</p>',
    )
    form = f"""  <!-- ═══ 表单 + 联系方式 ═══ -->
  <section class="section" aria-labelledby="contact-title">
    <div class="wrap contact">
      <div>
        <h2 class="sec-title" id="contact-title">发送消息</h2>
        <form class="form" data-contact-form novalidate style="margin-top:clamp(28px,4vh,44px)">
          <div class="field">
            <label for="name">姓名 <span class="req">*</span></label>
            <input id="name" name="name" type="text" required autocomplete="name">
          </div>
          <div class="field">
            <label for="email">邮箱 <span class="req">*</span></label>
            <input id="email" name="email" type="email" required autocomplete="email">
          </div>
          <div class="field">
            <label for="subject">主题</label>
            <select id="subject" name="subject">
              <option value="photography">摄影服务咨询</option>
              <option value="commercial">商业合作</option>
              <option value="other">其他</option>
            </select>
          </div>
          <div class="field">
            <label for="message">消息内容 <span class="req">*</span></label>
            <textarea id="message" name="message" rows="6" required></textarea>
          </div>
          <button class="btn btn--solid" type="submit">发送消息</button>
          <p class="form__msg" data-form-msg role="status"></p>
          <p class="sound__hint">表单目前只在本地提示，不会发送任何数据；邮箱与社交账号整理中。</p>
        </form>
      </div>
      <aside class="contact__aside">
        <h3>联系方式</h3>
        <ul class="contact__list">
          <li><span>邮箱</span><span class="tbd">整理中</span></li>
          <li><span>网站</span><a href="{S.SITE}" target="_blank" rel="noopener">{S.SITE.split("//")[1]}</a></li>
          <li><span>社交媒体</span><span class="tbd">整理中</span></li>
        </ul>
        <h3>合作方向</h3>
        <ul class="contact__list">
          <li><span>风光约拍</span><span>个人与机构</span></li>
          <li><span>商业拍摄</span><span>宣传 · 活动 · 产品</span></li>
          <li><span>后期制作</span><span>精修 · 调色 · 剪辑</span></li>
        </ul>
      </aside>
    </div>
  </section>
"""
    body = hero + form
    return S.page("联系 — 楠萍 | 风光与航拍摄影",
                  "联系楠萍：风光约拍、商业拍摄与后期制作合作咨询。",
                  "/contact", "/img/og/og-contact.jpg", body, preload_slug="riverside-bluehour")


# ───────────────────────── 入口 ─────────────────────────
PAGES = [
    ("index.html", build_index, "dusk-jinxiang", "home"),
    ("about.html", build_about, "cloudsea", "about"),
    ("services.html", build_services, "town-hills", "services"),
    ("blog.html", build_blog, "storm-city", "blog"),
    ("cinema.html", build_cinema, "karst-night", "cinema"),
    ("equipment.html", build_equipment, "backlit-trees", "equipment"),
    ("tips.html", build_tips, "mist-lake", "tips"),
    ("contact.html", build_contact, "riverside-bluehour", "contact"),
]


def main():
    for fname, fn, hero_slug, og_name in PAGES:
        for slug in (hero_slug,):
            S.photo(slug)  # 校验首屏图在 manifest 里
        S.build_og(hero_slug, og_name)
        html = fn()
        out = S.write(fname, html)
        print(f"{fname:16s} {os.path.getsize(out)/1024:6.0f} KB  首屏 {hero_slug}")
    print("分享图:web/img/og/og-*.jpg")


if __name__ == "__main__":
    main()
