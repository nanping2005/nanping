# -*- coding: utf-8 -*-
"""生成全站页面:index + about / services / blog / cinema / equipment / tips / contact。

用法: python -I tools/build_pages.py
- 页面正文(文案)都在本文件里,改文案只改这里 → 重跑本脚本 → 再跑 tools/build_font.py。
- 照片一律来自 tools/photo_manifest.json(只写 slug),换图改 slug 后重跑。
- portfolio.html 由 tools/build_portfolio.py 生成,不在本脚本里。
- 外壳(head / 导航 / 页脚 / 首屏 / 分享图)在 tools/site_shell.py。
"""
import io
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import site_shell as S  # noqa: E402

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")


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
    ("05", "噪点与颗粒", "数字传感器的干净画面有时候反而“太视频”。适度的<strong>胶片颗粒模拟</strong>（推荐 Deever 或 Alien Skin Exposure）可以给画面覆上一层呼吸感。而高ISO噪点如果控制得好（有纹理但不是彩噪），可以制造出16mm胶片的粗粝质感——这是独立电影感的来源。"),
    ("06", "后期：LUT 是起点不是终点", "直接用电影 LUT 往往效果生硬。正确的做法是：<strong>先校准曝光和白平衡</strong>，然后套 LUT 到 30-50% 强度，最后手动调整曲线——把暗部稍微提亮（抬升 5-10 个点）再压低（Roll-off），制造<strong>柔和的“胶片肩部”</strong>。高光部分做一点柔和压缩，这是数字模拟电影感的关键一步。"),
]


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
        '<p class="hero__note" data-hero-el>《小姐》色彩拆解<br>六个摄影配方</p>',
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
    recipes = "".join(
        f"""        <article class="recipe">
          <p class="recipe__num num">{num}.</p>
          <h3 class="recipe__title">{title}</h3>
          <p class="recipe__text">{text}</p>
        </article>
""" for num, title, text in RECIPES)
    recipe_sec = f"""  <!-- ═══ 电影感摄影配方 ═══ -->
  <section class="section" aria-labelledby="recipe-title">
    <div class="wrap">
{sec_head("配方 / Recipes", "电影感摄影配方", '<p class="sound__hint">把你的摄影作品从“好看”变成“像电影”</p>')}      <div class="recipes">
{recipes}      </div>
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
    body = hero + intro + chapters + films_sec + recipe_sec + sound + cta()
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
