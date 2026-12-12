# -*- coding: utf-8 -*-
"""校验:隐私残留、外链依赖、资源版本号、资源 404。"""
import glob, os, re, sys, io, hashlib

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
WEB = r"E:\wed\web"

# 不该出现在站内的词表放在 privacy_patterns.txt(不入库),一行一个;没有这个文件就跳过这一项
PATTERNS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "privacy_patterns.txt")
BAD = [ln.strip() for ln in open(PATTERNS, encoding="utf-8") if ln.strip()] if os.path.exists(PATTERNS) else []

print("== 隐私残留 ==")
total = 0
if not BAD:
    print("  缺 tools/privacy_patterns.txt,跳过")
for p in sorted(glob.glob(os.path.join(WEB, "**", "*.*"), recursive=True)):
    if not BAD or not p.endswith((".html", ".css", ".js", ".json", ".xml", ".txt")) or "vendor" in p:
        continue
    s = open(p, encoding="utf-8", errors="ignore").read()
    for m in re.finditer("|".join(map(re.escape, BAD)), s):
        total += 1
        a, b = max(0, m.start() - 40), min(len(s), m.end() + 40)
        print(f"  {os.path.relpath(p, WEB)}: …{s[a:b]}…".replace("\n", " "))
print("  合计:", total)

print("== 外部依赖(html/css/js,不含 vendor) ==")
ext = set()
for p in glob.glob(os.path.join(WEB, "*.*")):
    if p.endswith((".html", ".css", ".js")):
        s = open(p, encoding="utf-8", errors="ignore").read()
        for u in re.findall(r"https?://[^\s\"'<>)]+", s):
            if "netlify.app" in u and ("og:" in s[max(0, s.find(u) - 30):s.find(u)]):
                continue
            ext.add(u)
for u in sorted(ext):
    print("  ", u)

print("== 资源版本号(页面里的 ?v= 要和文件内容对得上;改了文案要重跑 build_font.py 再重跑各页面脚本) ==")
stale = 0
for p in sorted(glob.glob(os.path.join(WEB, "*.html"))):
    s = open(p, encoding="utf-8", errors="ignore").read()
    for ref, ver in set(re.findall(r"/(assets/(?:site\.(?:css|js)|postcards\.js)|font/serif-sc-400\.woff2)\?v=([0-9a-f]+)", s)):
        with open(os.path.join(WEB, ref.replace("/", os.sep)), "rb") as f:
            real = hashlib.md5(f.read()).hexdigest()[:8]
        if real != ver:
            stale += 1
            print(f"  {os.path.basename(p)} -> /{ref}?v={ver} 应为 {real}")
print("  过期:", stale)

print("== 本地资源缺失 ==")
miss = 0
pages = {os.path.splitext(os.path.basename(p))[0] for p in glob.glob(os.path.join(WEB, "*.html"))}
def local(ref):
    return os.path.join(WEB, ref.lstrip("/").replace("/", os.sep))
for p in glob.glob(os.path.join(WEB, "*.*")):
    if not p.endswith((".html", ".css", ".js")):
        continue
    s = open(p, encoding="utf-8", errors="ignore").read()
    refs = set(re.findall(r"(?:src|href)=[\"'](?!https?:|mailto:|#|//|\$)([^\"'?#]+)", s))
    for group in re.findall(r"(?:srcset|imagesrcset)=[\"']([^\"']+)", s):
        for seg in group.split(","):
            refs.add(seg.strip().split()[0])
    for ref in refs:
        if "${" in ref or ref.endswith("/"):
            continue
        path = local(ref)
        if os.path.exists(path):
            continue
        # 干净链接(/portfolio)在 Netlify 上可用;本地要求存在同名 html
        if not os.path.splitext(ref)[1] and (ref.lstrip("/") in pages or ref == ""):
            continue
        miss += 1
        print(f"  {os.path.basename(p)} -> {ref}")
    for ref in set(re.findall(r"url\([\"']?([^)\"']+)", s)):
        ref = ref.split("?")[0]                                  # 带版本号的地址只看路径
        if ref.startswith(("http", "data:")) or "${" in ref:
            continue
        # 根路径(/img/...)按站点根解析,相对路径按所在文件解析
        path = local(ref) if ref.startswith("/") else os.path.normpath(os.path.join(os.path.dirname(p), ref))
        if not os.path.exists(path):
            miss += 1
            print(f"  {os.path.basename(p)} -> {ref}")
print("  缺失:", miss)
