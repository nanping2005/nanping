# -*- coding: utf-8 -*-
"""生成全量分类核对表:每张照片配上 manifest 里的分类,供人工/AI 目视核对。"""
import json, os, sys, io, subprocess

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
WEB = r"E:\wed\web"
idx = open(os.path.join(WEB, "index.html"), encoding="utf-8").read()
import re
norm = lambda s: re.sub(r"\s+|<br\s*/?>", "", s)
for m in ("我有创作出一堆垃圾的权利。", "在地面等光，也在空中看山。"):
    print("首页文案", "OK  " if norm(m) in norm(idx) else "缺失", m)

man = json.load(open(r"E:\wed\tools\photo_manifest.json", encoding="utf-8"))
slugs = [m["slug"] for m in man]
r = subprocess.run([sys.executable, "-I", r"E:\wed\tools\manifest_info.py", *slugs], capture_output=True)
print(r.stdout.decode("utf-8", "replace").split("slug")[0][:400])
