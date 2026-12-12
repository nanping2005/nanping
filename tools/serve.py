# -*- coding: utf-8 -*-
"""本地预览服务器:支持 Netlify 式干净链接(/portfolio -> portfolio.html)与 Range 请求(音频/视频可拖进度)。
   用法: python tools/serve.py [端口]   然后访问 http://127.0.0.1:8765/
"""
import os, re, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")

class Handler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"   # 媒体分段请求需要长连接与准确的 Content-Length

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=WEB, **kw)

    def translate_path(self, path):
        p = super().translate_path(path)
        if not os.path.exists(p):
            cand = p.rstrip("\\/") + ".html"
            if os.path.exists(cand):
                return cand
            idx = os.path.join(p, "index.html")
            if os.path.exists(idx):
                return idx
        return p

    def do_GET(self):
        rng = self.headers.get("Range")
        path = self.translate_path(self.path)
        if not rng or not os.path.isfile(path):
            return super().do_GET()
        m = re.match(r"bytes=(\d*)-(\d*)$", rng.strip())
        if not m:
            return super().do_GET()
        try:
            size = os.path.getsize(path)
            start = int(m.group(1)) if m.group(1) else 0
            end = min(int(m.group(2)) if m.group(2) else size - 1, size - 1)
            if start > end or start >= size:
                self.send_response(416)
                self.send_header("Content-Range", f"bytes */{size}")
                self.end_headers()
                return
            self.send_response(206)
            self.send_header("Content-Type", self.guess_type(path))
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.send_header("Content-Length", str(end - start + 1))
            self.end_headers()
            left = end - start + 1
            with open(path, "rb") as f:
                f.seek(start)
                while left > 0:
                    chunk = f.read(min(65536, left))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    left -= len(chunk)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        rng = self.headers.get("Range") if hasattr(self, "headers") and self.headers else None
        sys.stderr.write("%s %s%s\n" % (self.command, fmt % args, ("  Range=" + rng) if rng else ""))

if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"serving {WEB} at http://127.0.0.1:{port}/", flush=True)
    srv.serve_forever()
