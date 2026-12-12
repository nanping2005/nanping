# -*- coding: utf-8 -*-
"""镜像线上音乐目录: mp3/lrc/封面(带 URL 编码)。

   会用 Content-Length 校验大小,截断的文件会被重新下载。
   早前没有校验,16 首 mp3 全是只下到前 30 秒左右的残件(线上是完整的),表现为拖进度报
   "FFmpegDemuxer: demuxer seek failed"、播放到一半就停。
"""
import json, os, subprocess, sys, urllib.parse

BASE = "https://nanping.kdns.fr"  # 现行站点;mp3 不入库,从这里拉回
WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


def remote_len(url):
    r = subprocess.run(["curl.exe", "-s", "-I", "--max-time", "60", url], capture_output=True, text=True)
    for line in r.stdout.splitlines():
        if line.lower().startswith("content-length:"):
            try:
                return int(line.split(":", 1)[1].strip())
            except ValueError:
                return None
    return None


def fetch(url, out, tries=3):
    want = remote_len(url)
    for _ in range(tries):
        r = subprocess.run(["curl.exe", "-s", "--max-time", "900", url, "-o", out])
        if r.returncode != 0 or not os.path.exists(out):
            continue
        size = os.path.getsize(out)
        if size > 0 and (want is None or size == want):
            return True
    return False


def enc(name):
    return urllib.parse.quote(name)


os.makedirs(os.path.join(WEB, "music"), exist_ok=True)
os.makedirs(os.path.join(WEB, "img", "music-covers"), exist_ok=True)
if not fetch(BASE + "/music/music.json", os.path.join(WEB, "music", "music.json")):
    print("music.json failed"); sys.exit(1)
tracks = json.load(open(os.path.join(WEB, "music", "music.json"), encoding="utf-8"))
print(len(tracks), "tracks")
ok_n = fail_n = 0
for i, t in enumerate(tracks):
    for key in ("file", "lrc"):
        name = t[key]
        outp = os.path.join(WEB, "music", name)
        url = BASE + "/music/" + enc(name)
        if os.path.exists(outp) and os.path.getsize(outp) == (remote_len(url) or -1):
            ok_n += 1; continue
        ok = fetch(url, outp)
        ok_n += ok; fail_n += (not ok)
        print(f"#{i+1:02d} {'ok' if ok else 'FAIL'} {name[:40].encode('ascii','replace').decode()}", flush=True)
    cov = t["cover"].split("/")[-1]
    outp = os.path.join(WEB, "img", "music-covers", cov)
    url = BASE + "/img/music-covers/" + enc(cov)
    if os.path.exists(outp) and os.path.getsize(outp) == (remote_len(url) or -1):
        ok_n += 1
    else:
        ok = fetch(url, outp)
        ok_n += ok; fail_n += (not ok)
        print(f"#{i+1:02d} {'ok' if ok else 'FAIL'} cover-{i+1:02d}", flush=True)
print("done ok=", ok_n, "fail=", fail_n)
