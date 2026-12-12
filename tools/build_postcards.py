# -*- coding: utf-8 -*-
"""生成 /postcards(明信片工作室):胶片模拟 + 看片灯箱 + 明信片。

   用法: python -I tools/build_postcards.py
   - 胶片清单读 tools/film_luts.json(由 tools/bake_film_luts.py 产出,平时不用重烤);没有它这一页生成不了。
  - 工作台的代码在 web/assets/postcards.js,由 site.js 的 initStudio() 按需加载;这里只写静态骨架和一份数据。
   - 照片一律来自 tools/photo_manifest.json;邮票用其中五张的 320 小图。
   - 改了页面文字要重跑 tools/build_font.py,再重跑各页面脚本(字体版本号会变)。
"""
import hashlib
import html
import io
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import site_shell as S  # noqa: E402

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
LUTS = os.path.join(HERE, "film_luts.json")
if not os.path.exists(LUTS):
    sys.exit("缺 tools/film_luts.json,先按 tools/bake_film_luts.py 的说明重烤")
with open(LUTS, encoding="utf-8") as f:
    FILM = json.load(f)

# 片边上的胶片代号(本站自己编的,不印厂商的商标)
CODES = {
    "portra400": "PX 400", "portra160": "PX 160", "ektar100": "EK 100", "gold200": "GD 200", "ultramax400": "UM 400",
    "vision500t": "VN 500T", "vision250d": "VN 250D", "ektachrome": "EB 100",
    "pro400h": "FH 400H", "velvia": "RVP 100", "xtra400": "FT 400", "kodachrome": "KR 64",
}
FORMATS = [("135", "135", "36×24"), ("half", "半格", "18×24"), ("xpan", "XPan", "65×24"),
           ("66", "6×6", "56×56"), ("67", "6×7", "56×69.5"), ("69", "6×9", "56×84"), ("617", "6×17", "56×168")]
STAMPS = [("karst-night", "夜景"), ("town-hills", "航拍"), ("forest-mist", "晨雾"), ("cloudsea", "云海"), ("pagoda-gold", "楼阁")]
HERO = "pagoda-gold"


def alt_of(slug):
    p = S.photo(slug)
    place = (p.get("place") or "").strip()
    return f"{p['cat']}：{place}" if place else f"{p['cat']}摄影作品"


def studio_data():
    """页面上那份 JSON:照片清单、胶片清单、邮票。只放 postcards.js 用得到的字段。"""
    photos = [{"slug": p["slug"], "alt": alt_of(p["slug"])} for p in S.manifest()]
    stocks = []
    for s in FILM["stocks"]:
        path = os.path.join(S.WEB, s["file"].lstrip("/").replace("/", os.sep))
        if not os.path.exists(path):
            sys.exit(f"缺 {path},先按 tools/bake_film_luts.py 的说明重烤并拷进 web/film/")
        if hashlib.sha256(open(path, "rb").read()).hexdigest() != s["sha256"]:
            sys.exit(f"{path} 和 tools/film_luts.json 里记的对不上,重烤或者重拷")
        # 地址带上内容哈希:重烤之后地址会变,线上就可以放心长缓存
        stocks.append({k: s[k] for k in ("id", "name", "maker", "iso", "kind", "grain", "chip", "blurb")} |
                      {"file": f'{s["file"]}?v={s["sha256"][:10]}', "code": CODES.get(s["id"], s["id"].upper())})
    return json.dumps({"photos": photos, "stocks": stocks, "stamps": [s for s, _ in STAMPS]}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def build():
    data = studio_data()
    fmts = "".join(f'<button type="button" class="filter" data-fmt="{i}" aria-pressed="{"true" if i == "135" else "false"}">{n}<span class="num">{sub}</span></button>'
                   for i, n, sub in FORMATS)
    stamps = "".join(
        f'<button type="button" class="pcard__stamp" data-pc-stamp="{slug}" aria-pressed="{"true" if k == 0 else "false"}">'
        f'<img src="/img/t/{slug}-320.webp" alt="" width="320" height="320" loading="lazy" decoding="async"><span>{name}</span></button>'
        for k, (slug, name) in enumerate(STAMPS))
    hero = S.hero(HERO, alt_of(HERO), "明信片",
                  '楠萍<i aria-hidden="true"></i>Postcards · 灯箱 · 胶片 · 邮戳',
                  '<p class="hero__note" data-hero-el>看片灯箱<br>十二种胶片<br>真实尺寸的片边与齿孔<br>写一句话，寄出去</p>')
    intro = """  <!-- ═══ 引言 ═══ -->
  <section class="section" aria-labelledby="pc-intro">
    <div class="wrap">
      <div class="prose">
        <h2 id="pc-intro">把一张照片，当成一卷胶片来洗</h2>
        <p>这里的胶片效果不是几根滑杆凑出来的。每种胶片的颜色和层次，来自开源的光谱胶片模型 <a href="https://github.com/andreavolpato/spektrafilm" target="_blank" rel="noopener">spektrafilm</a>：它按厂商公开的光谱数据模拟曝光、冲洗、放大和扫描。我事先把十二种胶片各算成一张很小的查找表放进页面，浏览器拿到就能用。</p>
        <p>洗好的照片会以胶片的本来尺寸摆在一张看片灯箱上——135 的齿孔、120 的片边、XPan 的宽画幅，都是照着毫米画的。你可以把它们拖来拖去、转一转、用放大镜看看片边字，再把最喜欢的一格做成明信片：写一句话，贴一张邮票，盖个邮戳，下载，或者把带着留言的链接发给谁。</p>
        <blockquote>
          <p>整个过程都在你的浏览器里完成。你上传的照片不会离开这台设备，写在明信片上的话也只存在于你复制走的那条链接里。</p>
        </blockquote>
      </div>
    </div>
  </section>
"""
    studio = f"""  <!-- ═══ 明信片工作室:胶片模拟 + 看片灯箱 + 明信片,全在浏览器里完成 ═══ -->
  <section class="section studio" id="studio" aria-labelledby="st-title" data-studio data-js="{S.asset('/assets/postcards.js')}">
    <script type="application/json" class="st__data">{data}</script>
    <div class="wrap">
      <header class="sec-head">
        <div><p class="eyebrow">工作台 / Darkroom</p><h2 class="sec-title" id="st-title">暗房工作台</h2></div>
        <p class="sound__hint">照片与留言都不上传</p>
      </header>
      <p class="fp__intro">左边选照片、换胶片、定画幅，然后把它摆上灯箱；灯箱上选中的一格，就是下面明信片用的那一格。拖动曝光和颗粒滑杆时先出小图，停手后再换成清晰的。</p>
      <div class="st" data-st>
        <div class="st__panel">
          <section class="st__step" aria-labelledby="st-s1">
            <p class="st__label" id="st-s1"><span class="num">01</span>选一张照片</p>
            <div class="st__pick" data-st-pick role="group" aria-label="选照片"></div>
            <input type="file" accept="image/*" data-st-file hidden>
          </section>
          <section class="st__step" aria-labelledby="st-s2">
            <p class="st__label" id="st-s2"><span class="num">02</span>换一卷胶片</p>
            <div class="st__stocks" data-st-stocks role="group" aria-label="选胶片"></div>
            <p class="st__blurb" data-st-blurb aria-live="polite"></p>
            <div class="st__sliders">
              <label class="slider"><span>曝光</span><input type="range" min="-15" max="15" step="1" value="0" data-st-ev><output data-st-ev-out>0.0 EV</output></label>
              <label class="slider"><span>颗粒</span><input type="range" min="0" max="200" step="10" value="100" data-st-grain><output data-st-grain-out>100%</output></label>
            </div>
          </section>
          <section class="st__step" aria-labelledby="st-s3">
            <p class="st__label" id="st-s3"><span class="num">03</span>定画幅，摆上灯箱</p>
            <div class="st__row" role="group" aria-label="画幅">{fmts}</div>
            <div class="st__row">
              <button type="button" class="filter" data-st-edge aria-pressed="true">片边</button>
              <button type="button" class="filter" data-st-chain aria-pressed="true">接成一条</button>
              <label class="st__no">从第 <input type="number" min="1" max="40" value="1" data-st-no aria-label="起始张号"> 张数起</label>
            </div>
            <div class="st__view" data-st-view><canvas data-st-pre aria-label="这一格的预览"></canvas></div>
            <p class="st__hint" data-st-hint></p>
            <div class="st__add">
              <button type="button" class="btn btn--solid" data-st-add>摆上灯箱</button>
            </div>
          </section>
          <p class="st__credit">颜色与层次来自 <a href="https://github.com/andreavolpato/spektrafilm" target="_blank" rel="noopener">spektrafilm</a> 的胶片模型（Andrea Volpato，<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>），预先算成查找表；颗粒是本页近似的。</p>
        </div>
        <div class="st__table">
          <div class="lt__bar" data-st-bar role="toolbar" aria-label="灯箱工具">
            <button type="button" class="lt__btn" data-lt="zoom-out" aria-label="缩小">−</button>
            <button type="button" class="lt__btn" data-lt="fit">适应</button>
            <button type="button" class="lt__btn" data-lt="actual">实际尺寸</button>
            <button type="button" class="lt__btn" data-lt="zoom-in" aria-label="放大">+</button>
            <button type="button" class="lt__btn" data-lt="loupe" aria-pressed="false">放大镜</button>
            <button type="button" class="lt__btn" data-lt="drag" aria-pressed="false">拖动</button>
            <button type="button" class="lt__btn lt__btn--end" data-lt="rot-l" data-need-sel aria-label="向左转 90 度">↺</button>
            <button type="button" class="lt__btn" data-lt="rot-r" data-need-sel aria-label="向右转 90 度">↻</button>
            <button type="button" class="lt__btn" data-lt="up" data-need-sel>放到最上</button>
            <button type="button" class="lt__btn" data-lt="down" data-need-sel>放到最下</button>
            <button type="button" class="lt__btn" data-lt="remove" data-need-sel>拿走这一条</button>
            <button type="button" class="lt__btn" data-lt="clear" data-need-any>清空</button>
            <button type="button" class="lt__btn" data-lt="export" data-need-any>存下整桌</button>
          </div>
          <div class="lt" data-st-lt>
            <canvas data-st-cv tabindex="0" aria-label="看片灯箱：点一条胶片选中，拖动挪位置，方向键微调，R 旋转，Delete 拿走"></canvas>
            <p class="lt__empty" data-st-empty hidden><b>灯箱还空着</b>左边选好照片和胶片，点“摆上灯箱”。</p>
          </div>
          <div class="lt__foot">
            <span data-st-say aria-live="polite"></span>
            <span>缩放 <output data-st-scale>100%</output> · <span data-lt-zoomhint>按住 Ctrl 滚轮也可以缩放</span></span>
          </div>
          <p class="st__fail" data-st-fail hidden>工作室没能启动。刷新一次试试；还不行就换一个浏览器。</p>
        </div>
      </div>
      <div class="pcard" data-pc>
        <div class="pcard__form">
          <p class="st__label"><span class="num">04</span>做成明信片</p>
          <p class="pcard__in" data-pc-incoming hidden>这是一张别人寄给你的明信片。可以原样下载，也可以改几个字再寄出去。</p>
          <label>写给<input type="text" maxlength="24" data-pc-to placeholder="某个人（可不填）" autocomplete="off"></label>
          <label>留言<textarea maxlength="80" rows="3" data-pc-msg placeholder="写一句话，80 字以内"></textarea></label>
          <label>署名<input type="text" maxlength="24" data-pc-from placeholder="楠萍" autocomplete="off"></label>
          <div>
            <p class="st__label">纸样</p>
            <div class="st__row" role="group" aria-label="纸样">
              <button type="button" class="filter" data-pc-style="paper" aria-pressed="true">相纸</button>
              <button type="button" class="filter" data-pc-style="polaroid" aria-pressed="false">拍立得</button>
              <button type="button" class="filter" data-pc-style="film" aria-pressed="false">胶片</button>
            </div>
          </div>
          <div>
            <p class="st__label">邮票</p>
            <div class="pcard__grid" role="group" aria-label="邮票">{stamps}<button type="button" class="pcard__stamp" data-pc-stamp="none" aria-pressed="false"><i>无</i><span>不贴</span></button></div>
          </div>
          <p class="pcard__note" data-pc-note hidden>这一格用的是你自己上传的照片：链接里放不下原图，请直接下载图片。</p>
          <div class="fp__actions">
            <button type="button" class="btn btn--solid" data-pc-download>下载明信片</button>
            <button type="button" data-pc-frame>只下载这一格胶片</button>
          </div>
          <div class="pcard__link">
            <button type="button" class="lt__btn" data-pc-link>复制链接</button>
            <input type="text" readonly data-pc-link-url placeholder="链接里带着照片编号、胶片和你的留言" aria-label="明信片链接">
          </div>
        </div>
        <div class="pcard__view">
          <p class="pcard__which" data-pc-which></p>
          <canvas class="pcard__cv" data-pc-cv width="1200" height="1500" aria-label="明信片预览"></canvas>
          <p class="pcard__keys">灯箱：点一条胶片选中 · 拖动挪位置 · R 旋转（Shift+R 反向）· 方向键微调 · [ ] 调上下层叠 · Delete 拿走 · L 放大镜 · 0 适应 · 1 实际尺寸。<br>“实际尺寸”按 96 dpi 估算，每块屏幕会有一点偏差。</p>
        </div>
      </div>
      <p class="js-note">工作台需要浏览器启用 JavaScript。</p>
    </div>
  </section>
"""
    notes = """  <!-- ═══ 胶片、许可与隐私 ═══ -->
  <section class="section" aria-labelledby="pc-notes">
    <div class="wrap">
      <div class="prose">
        <h2 id="pc-notes">胶片、许可与隐私</h2>
        <p><b>颜色从哪来。</b>每种胶片的色彩与层次来自开源项目 spektrafilm（作者 Andrea Volpato）：它用厂商公开的光谱数据模拟曝光、冲洗、放大和扫描。本站用它把十二种胶片各算成一张 33×33×33 的查找表（每张 26 KB 左右），页面按需加载、在浏览器里插值。颗粒是本页自己近似的，光晕没有做。</p>
        <p><b>许可。</b>spektrafilm 的代码以 GPLv3 发布，胶片档案与由它派生的查找表以 <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a> 发布。本站的查找表放在 <code>/film/</code> 目录（<a href="/film/LICENSE.txt" target="_blank" rel="noopener">许可原文</a> · <a href="/film/CHANGELOG.txt" target="_blank" rel="noopener">改动说明</a>），同样沿用 CC BY-SA 4.0：可以自由取用，请保留署名。</p>
        <p><b>名称。</b>Kodak、Fujifilm 以及各胶片、相纸的名称是其各自所有者的商标，这里只用来说明所模拟的胶片；片边上印的是本站自己编的代号。本站与这些厂商没有关系，与 spektrafilm、SpektraLab 也没有关系——看片灯箱的玩法受到 SpektraLab 网页版 light table 的启发，是自己写的，不是官方作品。</p>
        <p><b>隐私。</b>处理照片、写字、出图都在这台设备的浏览器里完成，没有任何上传。只有你自己点“复制链接”时，留言文字才会进入那条链接（写在 # 后面），谁拿到链接谁就能看到——别在留言里写不想让别人知道的事。</p>
      </div>
    </div>
  </section>
"""
    return S.page("明信片 — 楠萍 | 把照片洗成胶片，做成明信片",
                  "选一张照片，换一卷真实模型算出来的胶片，摆上看片灯箱，写句话做成明信片。全部在浏览器里完成，照片和留言都不上传。",
                  "/postcards", "/img/og/og-postcards.jpg", hero + intro + studio + notes + cta(), preload_slug=HERO)


def cta(title="还想看别的照片？<br>作品集在这里。", href="/portfolio", label="去作品集"):
    return f"""  <!-- ═══ 联系 ═══ -->
  <section class="section cta" aria-labelledby="cta-title">
    <div class="wrap">
      <h2 class="cta__title" id="cta-title">{title}</h2>
      <div class="cta__row">
        <a class="btn btn--solid" href="{href}">{label}</a>
        <small>风光约拍 · 商业拍摄 · 后期制作</small>
      </div>
    </div>
  </section>
"""


def main():
    og_name = "postcards"
    og = S.build_og(HERO, og_name)
    out = S.write("postcards.html", build())
    print(f"明信片:{out}  {os.path.getsize(out) / 1024:.0f} KB  胶片 {len(FILM['stocks'])} 种 · 照片 {len(S.manifest())} 张 · 分享图 {og}")


if __name__ == "__main__":
    main()
