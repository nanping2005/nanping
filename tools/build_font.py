# -*- coding: utf-8 -*-
"""思源宋体(Noto Serif SC, OFL)子集化:只打包新页面实际用到的字符。
   用法: python tools/build_font.py            # 扫描所有引用 assets/site.css 的 html
         python tools/build_font.py a.html b.html extra.txt   # 或指定文件
   输出: web/font/serif-sc-400.woff2
   注意:改了页面文字(出现新的汉字)后要重跑本脚本,否则新字会回退到系统字体。"""
import glob, os, sys, io
from fontTools import subset

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
WEB = r"E:\wed\web"
SRC = r"E:\wed\tools\font-src\noto-serif-sc-400.woff2"
OUT = os.path.join(WEB, "font", "serif-sc-400.woff2")

if len(sys.argv) > 1:
    files = sys.argv[1:]
else:
    files = [p for p in glob.glob(os.path.join(WEB, "*.html"))
             if "assets/site.css" in open(p, encoding="utf-8", errors="ignore").read()]
if not files:
    print("没有找到新页面的 html(需引用 assets/site.css)"); sys.exit(1)

chars = set()
for p in files:
    text = open(p, encoding="utf-8", errors="ignore").read()
    # 去掉标签与属性,只留可见文字(alt 也算,便于无障碍/后续复用)
    import re
    text = re.sub(r"<script.*?</script>|<style.*?</style>", "", text, flags=re.S)
    chars.update(ch for ch in text if ord(ch) > 0x2E7F)
chars.update("0123456789/")  # 分数、序号里的斜杠
text = "".join(sorted(chars))
print(f"扫描 {len(files)} 个文件,唯一字符 {len(chars)} 个:", text[:120], "…")

opts = subset.Options()
opts.flavor = "woff2"
opts.desubroutinize = True
opts.notdef_outline = True
opts.layout_features = ["kern", "locl"]
font = subset.load_font(SRC, opts)
ss = subset.Subsetter(opts)
ss.populate(text=text)
ss.subset(font)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
subset.save_font(font, OUT, opts)
print(f"输出 {OUT}  {os.path.getsize(OUT)/1024:.0f} KB")
open(os.path.join(os.path.dirname(__file__), "font_chars.txt"), "w", encoding="utf-8").write(text)
