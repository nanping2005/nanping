# -*- coding: utf-8 -*-
"""分批把 web/ 上传到 Cloudflare Pages。

本机上行撑不住 wrangler 默认的 40MB 分桶 + 3 并发 POST(会 ECONNRESET),
所以这里每次只让 wrangler 上传一小撮"新文件":Cloudflare 按文件哈希去重,
已经传过的文件不会重传,于是每一步的请求都很小,失败也能从断点接着来。

中间批次发到预览分支(stage),不污染生产部署列表;最后一步直接从 web/ 发到 main。
用法:python -I tools/deploy_staged.py [每批字节数,默认 4MB]
"""
import os
import shutil
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "web")
STAGE = os.path.join(ROOT, ".tmp-stage")
PROJECT = "nanping"
MIN_BUDGET = 256 * 1024


def collect():
    files = []
    for dirpath, _dirs, names in os.walk(SRC):
        for fn in names:
            full = os.path.join(dirpath, fn)
            rel = os.path.relpath(full, SRC).replace(os.sep, "/")
            files.append((rel, os.path.getsize(full)))
    files.sort(key=lambda x: (x[1], x[0]))
    return files


def stage_with(rels):
    if os.path.isdir(STAGE):
        shutil.rmtree(STAGE)
    for rel in rels:
        dst = os.path.join(STAGE, rel.replace("/", os.sep))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        src = os.path.join(SRC, rel.replace("/", os.sep))
        try:
            os.link(src, dst)
        except OSError:
            shutil.copy2(src, dst)


def deploy(directory, branch):
    cmd = (f'npx --yes wrangler@latest pages deploy "{directory}" '
           f'--project-name={PROJECT} --branch={branch}')
    p = subprocess.run(cmd, cwd=ROOT, shell=True, capture_output=True,
                       text=True, encoding="utf-8", errors="replace")
    return p.returncode, ((p.stdout or "") + (p.stderr or ""))


def log(msg):
    line = time.strftime("%H:%M:%S ") + msg
    print(line, flush=True)


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    budget = int(sys.argv[1]) if len(sys.argv) > 1 else 4 * 1024 * 1024
    files = collect()
    total = sum(sz for _, sz in files)
    log(f"共 {len(files)} 个文件 / {total / 1048576:.1f}MB,每批 {budget / 1048576:.1f}MB")

    remaining = files
    done = []
    step = 0
    while remaining:
        step += 1
        chunk, size = [], 0
        while remaining and (not chunk or size + remaining[0][1] <= budget):
            rel, sz = remaining.pop(0)
            chunk.append(rel)
            size += sz
        stage_with(done + chunk)
        t0 = time.time()
        rc, out = deploy(STAGE, "stage")
        if rc == 0 and "Deployment complete" in out:
            done.extend(chunk)
            log(f"第 {step} 批 OK:{len(chunk)} 个 / {size / 1048576:.1f}MB,"
                f"累计 {len(done)}/{len(files)},用时 {time.time() - t0:.0f}s")
            continue
        log(f"第 {step} 批失败({len(chunk)} 个 / {size / 1048576:.1f}MB):{out.strip()[-300:]}")
        remaining = [(r, s) for r, s in chunk] + remaining
        if len(chunk) == 1 and budget <= MIN_BUDGET:
            log(f"单文件 {chunk[0]} 在最小批次下仍失败,放弃")
            return 1
        budget = max(budget // 2, MIN_BUDGET)
        log(f"批次降到 {budget / 1048576:.2f}MB 后重试")

    log("全部文件已进 Cloudflare 资源库,从 web/ 发生产部署")
    rc, out = deploy(SRC, "main")
    if rc != 0 or "Deployment complete" not in out:
        log("生产部署失败:" + out.strip()[-500:])
        return 1
    log("生产部署完成")
    shutil.rmtree(STAGE, ignore_errors=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
