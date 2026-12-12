# -*- coding: utf-8 -*-
"""废片墙(彩蛋页):把没选上的照片做成一个隐藏页面 web/rejects.html。

   页面不在导航里,只有连点导航 logo 5 次或输入 Konami 密码才会跳进来。
   照片从 G 盘原片直接出三档(20 / 800 / 1400),EXIF 不带出;选片时已避开人脸与证件照。
   用法: python -I tools/build_rejects.py
"""
import io
import os
import sys

from PIL import Image, ImageFilter, ImageOps

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import site_shell as S  # noqa: E402

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

SRC = r"G:\未命名导出"
OUT = os.path.join(S.WEB, "img", "rejects")

# (slug, 原片文件名, 图注)
REJECTS = [
    ("lotus", "C2_05966.jpg", "荷花 · 没等到最好的一朵"),
    ("waterfall", "_DSC5069.jpg", "瀑布 · 竖构图,横着放不下"),
    ("mist-bench", "C2_07359_GFX100II-2.jpg", "晨雾 · 雾散得太快"),
    ("cosmos", "_C2_6700.jpg", "格桑花 · 风一直在动"),
    ("daisies", "_DSC6945-2.jpg", "雏菊 · 对焦对在了后面那朵"),
    ("sunflower", "DSC09184.jpg", "向日葵 · 包装纸抢了戏"),
    ("lotus-2", "C2_05984.jpg", "荷花 · 和上一张撞了"),
    ("forest-road", "_DSC7011-1.jpg", "林荫道 · 光斑没落对地方"),
    ("lightning", "C2_07264.jpg", "闪电 · 按早了半秒"),
]

TEXT = ("按下快门的瞬间，大多数照片最后都会成为一堆垃圾：构图歪了、光没等到、风不对、云层散了。"
        "但我仍然有按下这一下的权利——正是这些被淘汰的片子，帮我在下一次等到那一张。")


def find(name):
    import glob
    p = os.path.join(SRC, name)
    if os.path.exists(p):
        return p
    hits = glob.glob(os.path.join(SRC, "**", name), recursive=True)
    return hits[0] if hits else None


def build_images():
    os.makedirs(OUT, exist_ok=True)
    made = 0
    for slug, name, _cap in REJECTS:
        src = find(name)
        if not src:
            print("!! 未找到", name)
            continue
        im = ImageOps.exif_transpose(Image.open(src))
        if im.mode != "RGB":
            im = im.convert("RGB")
        w, h = im.size
        for tw in (800, 1400):
            if tw > w:
                continue
            var = im if w == tw else im.resize((tw, round(h * tw / w)), Image.LANCZOS)
            var.save(os.path.join(OUT, f"{slug}-{tw}.webp"), "WEBP", quality=82, method=6)
        tiny = im.resize((20, max(1, round(h * 20 / w))), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.6))
        tiny.save(os.path.join(OUT, f"{slug}-20.webp"), "WEBP", quality=55, method=6)
        made += 1
    return made


def build_html():
    items = []
    for i, (slug, _name, cap) in enumerate(REJECTS, 1):
        with Image.open(os.path.join(OUT, f"{slug}-1400.webp")) as im:
            w, h = im.size
        items.append(
            f'        <a class="rej__item" href="/img/rejects/{slug}-1400.webp" target="_blank" rel="noopener" data-lb>\n'
            f'          <figure class="ph" style="aspect-ratio:{w}/{h}"><div class="ph__move"{S.lqip_style(slug, "rejects")}>'
            f'<img src="/img/rejects/{slug}-1400.webp" srcset="/img/rejects/{slug}-800.webp 800w, /img/rejects/{slug}-1400.webp 1400w" '
            f'sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 33vw" width="{w}" height="{h}" loading="lazy" decoding="async" '
            f'alt="废片：{cap}"></div>'
            f'<figcaption><span class="num">{i:02d}</span><span>{cap}</span></figcaption></figure>\n'
            f'        </a>')
    body = f"""  <!-- ═══ 废片墙(彩蛋页,不在导航里) ═══ -->
  <section class="section" id="rejects" aria-labelledby="rejects-title">
    <div class="wrap">
      <header class="sec-head">
        <div><p class="eyebrow">彩蛋 / Easter Egg</p><h1 class="sec-title" id="rejects-title">废片墙</h1></div>
        <p class="sound__hint">共 {len(REJECTS)} 张 · 点开看大图</p>
      </header>
      <div class="prose"><p>{TEXT}</p></div>
      <div class="rejects" data-lb-group>
{chr(10).join(items)}
      </div>
      <p class="rejects__foot"><a class="btn" href="/portfolio">回到作品集<span class="btn__arrow" aria-hidden="true">→</span></a></p>
    </div>
  </section>
"""
    return S.page("废片墙 — 楠萍", "没选上的照片。", "/rejects", "/img/og/og-portfolio.jpg", body,
                  noindex=True, html_class="is-flat")


def main():
    made = build_images()
    out = S.write("rejects.html", build_html())
    print(f"废片墙:{out}  {os.path.getsize(out) / 1024:.0f} KB  图片 {made} 组")


if __name__ == "__main__":
    main()
