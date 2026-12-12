/* ==========================================================================
   postcards.js — 明信片工作室(只在 /postcards 页加载)
   由 site.js 的 initStudio() 发现 [data-studio] 后按需插入;入口 window.NPStudio(root, signal)。
   软导航(放着音乐点站内链接)进出这一页都要能用,所以不能只靠页面里的 <script>。

   三件事:
   ① 胶片模拟:颜色和层次来自 spektrafilm 的光谱胶片模型,tools/bake_film_luts.py 预先算成
      33³ 的查找表(web/film/*.png,sRGB → sRGB),这里在 CPU 上做三线性插值,不走 WebGL:
      两百万像素约 0.1 秒,所有设备结果一致。曝光是查表前的线性增益,颗粒是本页自己近似的。
   ② 看片灯箱:胶片条按真实毫米尺寸(135 / 半格 / XPan / 120)铺在灯板上,片边、齿孔、片边字都现画;
      拖动、旋转、放大镜、整桌出图。“实际尺寸”按 96 dpi 估,1 毫米 ≈ 3.78 个 CSS 像素。
   ③ 明信片:选中的一格 + 留言 + 邮票 + 邮戳,画在 1200 宽的画布上;留言只写进链接的 # 后面,
      照片和文字都不会上传。
   ========================================================================== */
(function () {
  "use strict";
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var MM = 96 / 25.4;                        /* “实际尺寸”:每毫米多少个 CSS 像素(按 96 dpi) */
  var SANS = '"TWKLausanne","PingFang SC","Microsoft YaHei",sans-serif';
  var HAND = '"Kaiti SC","STKaiti","KaiTi","Songti SC","STSong","Noto Serif CJK SC","SimSun",serif';   /* 留言:有楷体就用楷体 */
  var MONO = '"SFMono-Regular",Consolas,"Liberation Mono",Menlo,monospace';

  /* ---------- 画幅(单位毫米;fw 沿片长,fh 横跨片宽) ---------- */
  var LEAD = { "135": 7, "120": 6 };         /* 一条胶片两头留的片头 */
  var FORMATS = [
    { id: "135", name: "135", sub: "36×24", fw: 36, fh: 24, film: 35, gap: 2, perfs: 8, fam: "135", max: 6 },
    { id: "half", name: "半格", sub: "18×24", fw: 18, fh: 24, film: 35, gap: 1, perfs: 4, fam: "135", max: 12 },
    { id: "xpan", name: "XPan", sub: "65×24", fw: 65, fh: 24, film: 35, gap: 2, perfs: 0, fam: "135", max: 4 },
    { id: "66", name: "6×6", sub: "56×56", fw: 56, fh: 56, film: 61, gap: 5, fam: "120", max: 3 },
    { id: "67", name: "6×7", sub: "56×69.5", fw: 69.5, fh: 56, film: 61, gap: 5.5, fam: "120", max: 2 },
    { id: "69", name: "6×9", sub: "56×84", fw: 84, fh: 56, film: 61, gap: 6, fam: "120", max: 2 },
    { id: "617", name: "6×17", sub: "56×168", fw: 168, fh: 56, film: 61, gap: 8, fam: "120", max: 1 }
  ];
  var FMT = {};
  FORMATS.forEach(function (f) { FMT[f.id] = f; });
  var PERF_L = 2.8, PERF_H = 1.98, PERF_PITCH = 4.75, PERF_EDGE = 0.9;   /* 135 齿孔:长 2.8、高 1.98、间距 4.75,离片边 0.9 */
  var PAD_W = 420, PAD_H = 300;              /* 灯板透光面 */
  var ROWS = [-104, -36, 36, 104];           /* 新胶片条从上到下排的四行 */

  function stripLen(f, n) { return LEAD[f.fam] * 2 + n * f.fw + (n - 1) * f.gap; }
  function frameLeft(f, i) { return LEAD[f.fam] + i * (f.fw + f.gap); }
  /* 一条胶片上所有齿孔的中心(沿片长):先对齐第一格排一排,再向两头片头延续 */
  function perfXs(f, n) {
    if (f.fam !== "135") return [];
    var L = stripLen(f, n), xs = [], x;
    var first = f.perfs ? frameLeft(f, 0) + ((f.fw + f.gap) - (f.perfs - 1) * PERF_PITCH) / 2 : 2.375;   /* XPan 的格距不是齿孔间距的整数倍:齿孔只管自己连续 */
    for (x = first; x - PERF_L / 2 >= 0.45; x -= PERF_PITCH) {}
    for (x += PERF_PITCH; x + PERF_L / 2 <= L - 0.45; x += PERF_PITCH) xs.push(x);
    return xs;
  }
  function frameLabel(f, no, i) {            /* 半格是 1、1A、2、2A …… 其它画幅直接数下去 */
    var j = Math.max(0, no - 1) + i;
    if (f.id === "half") return (j >> 1) + 1 + (j & 1 ? "A" : "");
    return String(j + 1);
  }

  /* ---------- 小工具 ---------- */
  function loadImage(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { rej(new Error("图片加载失败")); };
      im.src = src;
    });
  }
  function mkCanvas(w, h) {
    var c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  function rrect(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function arcText(g, text, cx, cy, r, font, color) {   /* 沿上半圈排一行字(邮戳上的地名) */
    g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = color;
    var ws = [], total = 0, i, a;
    for (i = 0; i < text.length; i++) { ws.push(g.measureText(text[i]).width); total += ws[i]; }
    var ang = -Math.PI / 2 - total / 2 / r;
    for (i = 0; i < text.length; i++) {
      a = ang + ws[i] / 2 / r;
      g.save(); g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.rotate(a + Math.PI / 2);
      g.fillText(text[i], 0, 0); g.restore();
      ang += ws[i] / r;
    }
  }

  /* ---------- 查找表 ---------- */
  var LUT_N = 33, LUT_K = 6;
  var LO = new Uint8Array(256), FR = new Float32Array(256);       /* 0–255 → 所在格的下标与格内位置 */
  (function () {
    for (var v = 0; v < 256; v++) {
      var x = v * (LUT_N - 1) / 255;
      LO[v] = Math.min(LUT_N - 2, Math.floor(x));
      FR[v] = x - LO[v];
    }
  })();
  var lutCache = {};
  function loadLut(stock) {
    if (!lutCache[stock.id]) {
      lutCache[stock.id] = loadImage(stock.file).then(function (im) {
        var c = mkCanvas(LUT_N * LUT_K, LUT_N * LUT_K), g = c.getContext("2d", { willReadFrequently: true });
        g.drawImage(im, 0, 0);
        var px = g.getImageData(0, 0, c.width, c.height).data, N = LUT_N, d = new Uint8Array(N * N * N * 3), b, gg, r, si, di;
        for (b = 0; b < N; b++) for (gg = 0; gg < N; gg++) for (r = 0; r < N; r++) {   /* 块号 = 蓝,块内 x = 红、y = 绿 */
          si = ((Math.floor(b / LUT_K) * N + gg) * c.width + (b % LUT_K) * N + r) * 4;
          di = ((b * N + gg) * N + r) * 3;
          d[di] = px[si]; d[di + 1] = px[si + 1]; d[di + 2] = px[si + 2];
        }
        return { d: d };
      });
      lutCache[stock.id].catch(function () { delete lutCache[stock.id]; });
    }
    return lutCache[stock.id];
  }
  /* 曝光:查表前在线性光上乘 2^ev 再编回 sRGB;做成 256 项的表,每个通道只查一次 */
  function exposureMap(ev) {
    if (!ev) return null;
    var m = new Uint8Array(256), k = Math.pow(2, ev);
    for (var v = 0; v < 256; v++) {
      var c = v / 255, lin = (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)) * k;
      m[v] = Math.round(clamp(lin >= 0.0031308 ? 1.055 * Math.pow(lin, 1 / 2.4) - 0.055 : 12.92 * lin, 0, 1) * 255);
    }
    return m;
  }
  /* 颗粒:一张能平铺的噪声图(模糊过,一团一团的),三个通道各取不同位置 → 略带颜色的颗粒 */
  var _grain = null;
  function grainTile() {
    if (_grain) return _grain;
    var S = 256, raw = new Float32Array(S * S), t = new Float32Array(S * S), rd = rng(20261212), x, y, dx, dy, a, i;
    for (i = 0; i < raw.length; i++) raw[i] = (rd() + rd() + rd() - 1.5) / 1.5;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      a = 0;
      for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) a += raw[((y + dy + S) % S) * S + ((x + dx + S) % S)];
      t[y * S + x] = a / 9 * 2.2;
    }
    _grain = { size: S, n: t };
    return _grain;
  }
  /* 把 LUT 用到一幅 RGBA 上(原地改)。map 是曝光表,amt 是颗粒幅度(8 位单位),seed 决定噪声图从哪里取 */
  function applyLook(d, w, h, lut, map, amt, seed) {
    var L = lut.d, N = LUT_N, SB = N * N * 3, SG = N * 3;
    var T = amt ? grainTile() : null, S = T ? T.size : 1, n = T ? T.n : null, off = T ? Math.floor(rng(seed)() * S) : 0;
    var p = 0, x, y, r, g, b, i0, i1, i2, i3, a0, a1, b0, b1, c0, c1, e0, e1, f0, f1, fr, fg, fb, tx, m;
    for (y = 0; y < h; y++) {
      var ty = ((y + off) % S) * S;
      for (x = 0; x < w; x++, p += 4) {
        r = map ? map[d[p]] : d[p]; g = map ? map[d[p + 1]] : d[p + 1]; b = map ? map[d[p + 2]] : d[p + 2];
        fr = FR[r]; fg = FR[g]; fb = FR[b];
        /* 四条棱上的插值:i0 是 (b,g,r) 那个角,i1 沿红 +1,i2 沿绿 +1,i3 沿蓝 +1 */
        i0 = LO[b] * SB + LO[g] * SG + LO[r] * 3; i1 = i0 + 3; i2 = i0 + SG; i3 = i0 + SB;
        a0 = L[i0] + (L[i1] - L[i0]) * fr;      b0 = L[i0 + 1] + (L[i1 + 1] - L[i0 + 1]) * fr;      c0 = L[i0 + 2] + (L[i1 + 2] - L[i0 + 2]) * fr;
        e0 = L[i2] + (L[i2 + 3] - L[i2]) * fr;  e1 = L[i2 + 1] + (L[i2 + 4] - L[i2 + 1]) * fr;  f0 = L[i2 + 2] + (L[i2 + 5] - L[i2 + 2]) * fr;
        a1 = a0 + (e0 - a0) * fg;               b1 = b0 + (e1 - b0) * fg;               c1 = c0 + (f0 - c0) * fg;
        a0 = L[i3] + (L[i3 + 3] - L[i3]) * fr;  b0 = L[i3 + 1] + (L[i3 + 4] - L[i3 + 1]) * fr;  c0 = L[i3 + 2] + (L[i3 + 5] - L[i3 + 2]) * fr;
        e0 = L[i3 + SG] + (L[i3 + SG + 3] - L[i3 + SG]) * fr;  e1 = L[i3 + SG + 1] + (L[i3 + SG + 4] - L[i3 + SG + 1]) * fr;  f0 = L[i3 + SG + 2] + (L[i3 + SG + 5] - L[i3 + SG + 2]) * fr;
        a1 += (a0 + (e0 - a0) * fg - a1) * fb;  b1 += (b0 + (e1 - b0) * fg - b1) * fb;  c1 += (c0 + (f0 - c0) * fg - c1) * fb;
        if (T) {
          tx = (x + off) % S;
          m = (1 - Math.abs((r + g + b) / 382.5 - 1)) * amt;      /* 中间调颗粒最多,黑与白里几乎没有 */
          a1 += n[ty + tx] * m; b1 += n[ty + (tx + 97) % S] * m; c1 += n[ty + (tx + 53) % S] * m;
        }
        d[p] = a1; d[p + 1] = b1; d[p + 2] = c1;                 /* Uint8ClampedArray 自己会取整、截到 0–255 */
      }
    }
  }

  /* ---------- 状态 ---------- */
  var DATA = null, STOCK = {}, PHOTOS = {}, MAX_BIG = 1700, PREVIEW = 460;
  var sources = {}, processed = {}, procPixels = 0;
  var strips = [], sel = null, uid = 0, cursor = { row: 0, x: -196 };
  var cur = null, chain = true, view = { x: 0, y: 0, z: 6 }, loupe = false, loupeAt = null;
  var el = {}, sig = null, raf = 0, qPre = [], qBig = [], busy = false, bigOpen = false;

  function srcKey(s) { return s.local ? "local:" + s.id : "site:" + s.slug; }
  function srcUrl(s) { return s.local ? s.url : "/img/p/" + s.slug + "-1400.webp"; }

  /* 原图:解码一次,缩到不超过 MAX_BIG,存成画布 */
  function loadSource(s) {
    var key = srcKey(s);
    if (!sources[key]) {
      sources[key] = loadImage(srcUrl(s)).then(function (im) {
        var k = Math.min(1, MAX_BIG / Math.max(im.naturalWidth, im.naturalHeight));
        var c = mkCanvas(im.naturalWidth * k, im.naturalHeight * k);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        if (s.local && s.url.indexOf("blob:") === 0) URL.revokeObjectURL(s.url);
        return { c: c, w: c.width, h: c.height };
      });
      sources[key].catch(function () { delete sources[key]; });
    }
    return sources[key];
  }
  function rawPixels(src, longSide) {
    var k = Math.min(1, longSide / Math.max(src.w, src.h)), w = Math.max(1, Math.round(src.w * k)), h = Math.max(1, Math.round(src.h * k));
    var c = mkCanvas(w, h), g = c.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingQuality = "high";
    g.drawImage(src.c, 0, 0, w, h);
    return g.getImageData(0, 0, w, h);
  }
  function makePyramid(im) {                 /* 1/2、1/4 …:灯箱上缩得很小时用小图,画面更稳 */
    var levels = [], w = im.width, h = im.height, base = mkCanvas(w, h);
    base.getContext("2d").putImageData(im, 0, 0);
    levels.push(base);
    while (w > 160 && h > 160 && levels.length < 5) {
      w = w >> 1; h = h >> 1;
      var c = mkCanvas(w, h), g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      g.drawImage(levels[levels.length - 1], 0, 0, w, h);
      levels.push(c);
    }
    return { levels: levels, w: im.width, h: im.height };
  }
  function levelFor(pyr, want) {              /* 不小于 want 的最小一层 */
    for (var i = pyr.levels.length - 1; i > 0; i--) if (pyr.levels[i].width >= want) return pyr.levels[i];
    return pyr.levels[0];
  }
  function remember(key, pyr) {
    if (processed[key]) return;
    processed[key] = pyr;
    procPixels += pyr.w * pyr.h;
    var keys = Object.keys(processed);        /* 别把内存吃光:超了就从最早的丢 */
    while (keys.length > 40 || (procPixels > 34e6 && keys.length > 6)) {
      var old = keys.shift();
      procPixels -= processed[old].w * processed[old].h;
      delete processed[old];
      keys = Object.keys(processed);
    }
  }
  function snap(f) {                          /* 冲洗参数:排队时先记下来,免得排到时参数已经改了 */
    return { src: f.src, stock: f.stock, ev: f.ev, grain: f.grain, seed: f.seed };
  }
  function sameSnap(a, b) { return a.stock === b.stock && a.ev === b.ev && a.grain === b.grain && a.seed === b.seed && srcKey(a.src) === srcKey(b.src); }
  function grainAmt(s) { return Math.round(STOCK[s.stock].grain * (s.grain / 100) * 120); }
  /* 冲洗:同一组参数只算一次。big 是成品尺寸,否则是拖滑杆时用的预览尺寸 */
  function processFrame(s, big) {
    var side = big ? MAX_BIG : PREVIEW, key = [srcKey(s.src), s.stock, s.ev, s.grain, s.seed, side].join("|");
    if (processed[key]) return Promise.resolve(processed[key]);
    return Promise.all([loadSource(s.src), loadLut(STOCK[s.stock])]).then(function (res) {
      var im = rawPixels(res[0], side);
      applyLook(im.data, im.width, im.height, res[1], exposureMap(s.ev / 10), grainAmt(s), s.seed);
      var pyr = makePyramid(im);
      remember(key, pyr);
      return pyr;
    });
  }
  function enqueue(f, big) {
    var q = big ? qBig : qPre, i;
    for (i = 0; i < q.length; i++) if (q[i].f === f) { q[i].s = snap(f); q[i].v = f.v; return; }   /* 已经在队里:直接换成最新参数 */
    q.push({ f: f, big: big, s: snap(f), v: f.v });
    pump();
  }
  function pump() {
    if (sig && sig.aborted) { qPre.length = 0; qBig.length = 0; return; }   /* 已经离开这个页面:剩下的不洗了 */
    if (busy) return;
    var job = qPre.shift();
    if (!job && bigOpen) job = qBig.shift();
    if (!job) return;
    busy = true;
    processFrame(job.s, job.big).then(function (pyr) {
      /* 排队期间这一格改过参数(v 变了)就不要了;成品总是收下,预览只在手里没有这版成品时才换上 */
      if (job.v === job.f.v && (job.big || job.f.pyrV !== job.f.v || job.f.size !== "big")) {
        job.f.pyr = pyr; job.f.size = job.big ? "big" : "pre"; job.f.pyrV = job.v; job.f.fail = false;
        touch(job.f);
      }
      busy = false;
      setTimeout(pump, 40);
    }, function (e) {
      console.error("[studio] process", e);
      job.f.fail = true;
      touch(job.f);
      busy = false;
      setTimeout(pump, 40);
    });
  }
  /* 成品尺寸等页面缓过来再算;预览是小的,马上算 */
  function openBig() {
    if (bigOpen) return;
    bigOpen = true;
    if (window.requestIdleCallback) requestIdleCallback(function () { pump(); }, { timeout: 2500 });
    else setTimeout(pump, 700);
  }
  function needBig(f) { return !f.pyr || f.size !== "big" || f.pyrV !== f.v; }
  function requestBig(f) { if (needBig(f)) enqueue(f, true); }
  /* 某一格的画面变了:它所在的胶片条、灯箱、明信片都要重画 */
  function touch(f) {
    strips.forEach(function (s) { if (s.frames.indexOf(f) >= 0) s.v++; });
    if (cur === f) drawPreview();
    if (cur === f || (sel && sel.s.frames[sel.idx] === f)) schedulePost();
    requestRender();
  }
  function activeFrame() { return sel ? sel.s.frames[sel.idx] : cur; }

  /* ---------- 画一格 / 一条 ---------- */
  function drawFrameImage(g, f, dx, dy, dw, dh, radius) {
    rrect(g, dx, dy, dw, dh, radius);
    if (!f.pyr) {                             /* 还在冲洗 */
      g.fillStyle = f.fail ? "#3a2320" : "#211d1a"; g.fill();
      if (dw > 80) {
        g.fillStyle = f.fail ? "#e8b4a8" : "rgba(241,237,230,.55)";
        g.font = Math.max(10, Math.min(16, dw / 14)) + "px " + SANS;
        g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText(f.fail ? "这张冲不出来" : "冲洗中…", dx + dw / 2, dy + dh / 2);
      }
      return;
    }
    var img = levelFor(f.pyr, dw), iw = img.width, ih = img.height, a = dw / dh, sw, sh;
    if (iw / ih > a) { sh = ih; sw = ih * a; } else { sw = iw; sh = iw / a; }
    g.save(); g.clip();
    g.imageSmoothingQuality = "high";
    g.drawImage(img, (iw - sw) * f.cx, (ih - sh) * f.cy, sw, sh, dx, dy, dw, dh);
    g.restore();
  }
  function edgePrint(g, strip, px) {          /* 片边字:胶片名在齿孔与画面之间那条带里,格号在另一侧 */
    var f = FMT[strip.fmt], n = strip.frames.length, lead = LEAD[f.fam], film = f.film, stock = STOCK[strip.frames[0].stock];
    var col = stock.kind === "neg" ? "rgba(236,214,168,.92)" : "rgba(240,236,226,.9)";
    var fs = Math.max(1, 0.78 * px), i, fx, x, rd, mid;
    g.fillStyle = col; g.textBaseline = "middle";
    g.font = "700 " + fs.toFixed(2) + "px " + MONO;
    if (f.fam === "120") {                    /* 120 没有齿孔:片边是上下各 2.5 毫米的深色边,字很小 */
      mid = (film - 56) / 4 * px;
      g.textAlign = "left";
      g.fillText("NANPING " + stock.code, lead * 0.4 * px, mid);
      g.textAlign = "right";
      for (i = 0; i < n; i++) g.fillText(frameLabel(f, strip.no, i), (frameLeft(f, i) + f.fw - 0.4) * px, mid);
      return;
    }
    var top = 4.19 * px, bot = (film - 4.19) * px;
    g.textAlign = "left";
    g.fillText("NANPING " + stock.code, 0.8 * px, top);
    for (i = 0; i < n; i++) {
      fx = frameLeft(f, i) * px;
      g.textAlign = "left"; g.fillText(frameLabel(f, strip.no, i), fx + 0.5 * px, bot);
      g.textAlign = "right"; g.fillText("\u25B6", fx + f.fw * px - 0.5 * px, top);
      rd = rng(hashStr(strip.id + ":" + i));            /* 每格下面一串条码样的竖线 */
      g.textAlign = "left";
      for (x = fx + 7 * px; x < fx + f.fw * px - 7 * px;) {
        g.fillRect(x, bot - 0.55 * px, (rd() < 0.5 ? 0.18 : 0.42) * px, 1.1 * px);
        x += (0.5 + rd() * 0.9) * px;
      }
    }
  }
  /* 把一条胶片画到 g 上:左上角在 (0,0),px 是每毫米几个像素。片边模式下齿孔是透明的,透出下面的灯板 */
  function drawStrip(g, strip, px) {
    var f = FMT[strip.fmt], n = strip.frames.length, L = stripLen(f, n), film = f.film, i;
    var y = (film - f.fh) / 2 * px;
    if (!strip.edge) {
      for (i = 0; i < n; i++) drawFrameImage(g, strip.frames[i], frameLeft(f, i) * px, y, f.fw * px, f.fh * px, 0.35 * px);
      return;
    }
    g.globalAlpha = 0.95;                     /* 片基留一点点透光 */
    g.fillStyle = STOCK[strip.frames[0].stock].kind === "rev" ? "#0a0a0b" : "#110e0c";
    rrect(g, 0, 0, L * px, film * px, 0.9 * px); g.fill();
    g.globalAlpha = 1;
    var sheen = g.createLinearGradient(0, 0, 0, film * px);      /* 片基上的反光 */
    sheen.addColorStop(0, "rgba(255,255,255,.07)"); sheen.addColorStop(0.2, "rgba(255,255,255,0)");
    sheen.addColorStop(0.8, "rgba(255,255,255,0)"); sheen.addColorStop(1, "rgba(255,255,255,.04)");
    g.fillStyle = sheen; rrect(g, 0, 0, L * px, film * px, 0.9 * px); g.fill();
    for (i = 0; i < n; i++) drawFrameImage(g, strip.frames[i], frameLeft(f, i) * px, y, f.fw * px, f.fh * px, 0.22 * px);
    if (f.fam === "135") {
      var xs = perfXs(f, n), hx, hy = (film - PERF_EDGE - PERF_H) * px;
      g.globalCompositeOperation = "destination-out";
      g.fillStyle = "#000";
      for (i = 0; i < xs.length; i++) {
        hx = (xs[i] - PERF_L / 2) * px;
        rrect(g, hx, PERF_EDGE * px, PERF_L * px, PERF_H * px, 0.32 * px); g.fill();
        rrect(g, hx, hy, PERF_L * px, PERF_H * px, 0.32 * px); g.fill();
      }
      g.globalCompositeOperation = "source-over";
    }
    edgePrint(g, strip, px);
  }
  function oneStrip(f, edge) { return { id: "one" + f.seed, fmt: f.fmt, edge: edge, no: f.no, frames: [f] }; }
  var BUCKETS = [1.5, 2, 2.6, 3.4, 4.4, 5.6, 7, 9, 11.5, 15, 20, 27, 36];
  /* 胶片条先画在一张离屏画布上(按缩放档位缓存),灯箱每帧只是把它们贴上去 */
  function stripCanvas(s, px) {
    var f = FMT[s.fmt], L = stripLen(f, s.frames.length), b = BUCKETS[BUCKETS.length - 1], i;
    for (i = 0; i < BUCKETS.length; i++) if (BUCKETS[i] >= px) { b = BUCKETS[i]; break; }
    b = Math.min(b, 4200 / L, 2400 / f.film);
    var key = s.v + "@" + b;
    if (s.cache && s.cache.key === key) return s.cache.c;
    var c = mkCanvas(L * b, f.film * b), g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    drawStrip(g, s, b);
    s.cache = { key: key, c: c };
    return c;
  }

  /* ---------- 灯箱 ---------- */
  function drawScene(g, cw, ch, v, opt) {
    opt = opt || {};
    g.fillStyle = "#0b0908"; g.fillRect(0, 0, cw, ch);
    var cx = -v.x * v.z + cw / 2, cy = -v.y * v.z + ch / 2, i;
    if (!opt.export) {                        /* 灯板的光往桌面上散一点 */
      var glow = g.createRadialGradient(cx, cy, 40, cx, cy, 330 * v.z);
      glow.addColorStop(0, "rgba(255,244,214,.11)"); glow.addColorStop(1, "rgba(255,244,214,0)");
      g.fillStyle = glow; g.fillRect(0, 0, cw, ch);
    }
    var bw = (PAD_W + 16) * v.z, bh = (PAD_H + 16) * v.z;       /* 外框比透光面每边宽 8 毫米 */
    g.save();
    g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = opt.export ? 0 : 26 * v.z; g.shadowOffsetY = opt.export ? 0 : 6 * v.z;
    g.fillStyle = "#191614";
    rrect(g, cx - bw / 2, cy - bh / 2, bw, bh, 14 * v.z); g.fill();
    g.restore();
    g.strokeStyle = "rgba(255,255,255,.06)"; g.lineWidth = 1;
    rrect(g, cx - bw / 2 + 0.5, cy - bh / 2 + 0.5, bw - 1, bh - 1, 14 * v.z); g.stroke();
    var lit = g.createRadialGradient(cx, cy, 10, cx, cy, PAD_W * v.z * 0.64);
    lit.addColorStop(0, "#fffdf7"); lit.addColorStop(0.72, "#f7f2e7"); lit.addColorStop(1, "#e2dbcb");
    g.fillStyle = lit;
    rrect(g, cx - PAD_W * v.z / 2, cy - PAD_H * v.z / 2, PAD_W * v.z, PAD_H * v.z, 6 * v.z); g.fill();
    if (opt.export) {                         /* 出图时在外框右下角留一行小字 */
      g.fillStyle = "rgba(241,237,230,.42)"; g.font = Math.max(10, 4 * v.z) + "px " + SANS;
      g.textAlign = "right"; g.textBaseline = "middle";
      g.fillText("NANPING \u00b7 LIGHT TABLE", cx + bw / 2 - 9 * v.z, cy + bh / 2 - 4 * v.z);
    }
    for (i = 0; i < strips.length; i++) {
      var s = strips[i], f = FMT[s.fmt], L = stripLen(f, s.frames.length), sc = stripCanvas(s, v.z * (opt.dpr || 1));
      g.save();
      g.translate((s.x - v.x) * v.z + cw / 2, (s.y - v.y) * v.z + ch / 2);
      g.rotate(s.rot * Math.PI / 180);
      if (!opt.export) { g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 3.2 * v.z; g.shadowOffsetY = 1.8 * v.z; }
      g.imageSmoothingQuality = "high";
      g.drawImage(sc, -L / 2 * v.z, -f.film / 2 * v.z, L * v.z, f.film * v.z);
      g.restore();
    }
  }
  function outline(g, cw, ch) {               /* 选中的那一格:琥珀色细框,比片门大一圈 */
    if (!sel) return;
    var s = sel.s, f = FMT[s.fmt], L = stripLen(f, s.frames.length), a = s.rot * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    var x0 = frameLeft(f, sel.idx) - L / 2 - 0.6, x1 = x0 + f.fw + 1.2, y0 = -f.fh / 2 - 0.6, y1 = f.fh / 2 + 0.6;
    var sx = (s.x - view.x) * view.z + cw / 2, sy = (s.y - view.y) * view.z + ch / 2;
    var pt = function (x, y) { return [sx + (x * cos - y * sin) * view.z, sy + (x * sin + y * cos) * view.z]; };
    var c = [pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1)];
    g.save();
    g.strokeStyle = "#d6a35c"; g.lineWidth = 2; g.lineJoin = "round";
    g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = 4;
    g.beginPath(); g.moveTo(c[0][0], c[0][1]);
    for (var i = 1; i < 4; i++) g.lineTo(c[i][0], c[i][1]);
    g.closePath(); g.stroke();
    g.restore();
  }
  function render() {
    raf = 0;
    var cv = el.cv;
    if (!cv) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), cw = cv.clientWidth, ch = cv.clientHeight;
    if (!cw || !ch) return;
    if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
    var g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.imageSmoothingQuality = "high";
    drawScene(g, cw, ch, view, { dpr: dpr });
    if (loupe && loupeAt) {                   /* 放大镜:在圆圈里把指针底下那一小块按 5 倍重画一遍 */
      var lz = Math.min(34, view.z * 5), R = Math.min(96, cw / 3, ch / 3);
      var lv = { x: (loupeAt[0] - cw / 2) / view.z + view.x, y: (loupeAt[1] - ch / 2) / view.z + view.y, z: lz };
      g.save();
      g.beginPath(); g.arc(loupeAt[0], loupeAt[1], R, 0, Math.PI * 2); g.clip();
      g.translate(loupeAt[0] - cw / 2, loupeAt[1] - ch / 2);
      drawScene(g, cw, ch, lv, { dpr: dpr });
      g.restore();
      g.beginPath(); g.arc(loupeAt[0], loupeAt[1], R, 0, Math.PI * 2);
      g.strokeStyle = "rgba(0,0,0,.5)"; g.lineWidth = 4; g.stroke();
      g.strokeStyle = "rgba(241,237,230,.9)"; g.lineWidth = 2; g.stroke();
    } else outline(g, cw, ch);
    el.empty.hidden = strips.length > 0;
    syncBar();
  }
  function requestRender() { if (!raf) raf = requestAnimationFrame(render); }
  function fit() {                            /* 让所有胶片条都进画面;灯箱空着就看整块灯板 */
    var cw = el.cv.clientWidth, ch = el.cv.clientHeight;
    if (strips.length) {
      var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      strips.forEach(function (s) {
        var hw = stripLen(FMT[s.fmt], s.frames.length) / 2, hh = FMT[s.fmt].film / 2, k = Math.abs(Math.cos(s.rot * Math.PI / 180)) * hw + Math.abs(Math.sin(s.rot * Math.PI / 180)) * hh, v = Math.abs(Math.sin(s.rot * Math.PI / 180)) * hw + Math.abs(Math.cos(s.rot * Math.PI / 180)) * hh;
        x0 = Math.min(x0, s.x - k); x1 = Math.max(x1, s.x + k); y0 = Math.min(y0, s.y - v); y1 = Math.max(y1, s.y + v);
      });
      view.x = (x0 + x1) / 2; view.y = (y0 + y1) / 2;
      view.z = clamp(Math.min(cw / (x1 - x0 + 70), ch / (y1 - y0 + 70)), 0.8, 16);
    } else {
      view.x = 0; view.y = 0; view.z = clamp(Math.min(cw / (PAD_W + 40), ch / (PAD_H + 40)), 0.8, 6);
    }
  }
  function clampView() {
    view.x = clamp(view.x, -PAD_W / 2 - 60, PAD_W / 2 + 60);
    view.y = clamp(view.y, -PAD_H / 2 - 60, PAD_H / 2 + 60);
  }
  function home() {                            /* 一进来的视角:比“适应”近一些,先看最上面那条;要看全就按“适应” */
    fit();
    var s = strips[0];
    if (!s) return;
    view.z = clamp(view.z * 1.9, 2.4, 5.4);
    view.x = s.x + stripLen(FMT[s.fmt], s.frames.length) * 0.2;
    view.y = s.y + 34;                         /* 视线落在两行胶片之间 */
    clampView();
  }
  function zoomAt(k, sx, sy) {                /* 指针指着的那一点不动 */
    var cw = el.cv.clientWidth, ch = el.cv.clientHeight, z0 = view.z;
    view.z = clamp(z0 * k, 0.8, 40);
    view.x += (sx - cw / 2) / z0 - (sx - cw / 2) / view.z;
    view.y += (sy - ch / 2) / z0 - (sy - ch / 2) / view.z;
    requestRender();
  }
  function syncBar() {
    $$("[data-need-sel]", el.bar).forEach(function (b) { b.disabled = !sel; });
    $$("[data-need-any]", el.bar).forEach(function (b) { b.disabled = !strips.length; });
    if (el.scale) el.scale.textContent = Math.round(view.z / MM * 100) + "%";
  }
  function say(t) { if (el.say) el.say.textContent = t; }
  function raise(s) {
    var i = strips.indexOf(s);
    if (i === strips.length - 1) return;
    strips.splice(i, 1); strips.push(s);
  }
  function select(hit) {
    sel = hit || null;
    requestRender();
    schedulePost();
  }
  function removeSel() {
    if (!sel) return;
    var s = sel.s, no = frameLabel(FMT[s.fmt], s.no, sel.idx);
    strips.splice(strips.indexOf(s), 1);
    say("已拿走第 " + no + " 格");
    select(null);
  }
  function rotate(deg) {
    if (!sel) return;
    sel.s.rot = ((sel.s.rot + deg) % 360 + 360) % 360;
    requestRender();
  }
  function order(dir) {
    if (!sel) return;
    var i = strips.indexOf(sel.s), j = clamp(i + dir, 0, strips.length - 1);
    strips.splice(i, 1); strips.splice(j, 0, sel.s);
    requestRender();
  }
  function setLoupe(on) {
    loupe = on;
    if (!on) loupeAt = null;
    $$("[data-lt='loupe']", el.root).forEach(function (b) { b.setAttribute("aria-pressed", on ? "true" : "false"); b.classList.toggle("is-active", on); });
    requestRender();
  }
  /* 新胶片条摆在哪:从左上角起一行一行排;四行都满了(或一条比灯板还长)就随手一放 */
  function place(s) {
    var L = stripLen(FMT[s.fmt], s.frames.length), row = cursor.row, x = cursor.x + L / 2, h = FMT[s.fmt].film;
    if (x + L / 2 > PAD_W / 2 - 12) { row++; x = -PAD_W / 2 + 14 + L / 2; }
    if (row > 3 || L > PAD_W - 28) {
      s.x = (Math.random() - 0.5) * Math.max(0, PAD_W - L - 40);
      s.y = (Math.random() - 0.5) * Math.max(0, PAD_H - h - 40);
      s.rot = (Math.random() - 0.5) * 16;
      s.rowed = false;                         /* 随手一放的:后面一条不让它 */
      return;
    }
    s.x = x; s.y = ROWS[row];
    s.rot = (Math.random() - 0.5) * 2.4;      /* 随手一放,不会完全摆正 */
    s.rowed = true; s.row = row;               /* 还在行里(没被人拖走):接长了要告诉后面一条让位 */
    cursor.row = row; cursor.x = x + L / 2 + 16;
  }
  function makeFrame(src, o) {
    o = o || {};
    var c = o.of || cur;
    return { src: src, stock: o.stock != null ? o.stock : c.stock, ev: o.ev != null ? o.ev : c.ev, grain: o.grain != null ? o.grain : c.grain,
      fmt: o.fmt != null ? o.fmt : c.fmt, edge: o.edge != null ? o.edge : c.edge, cx: o.cx != null ? o.cx : c.cx, cy: o.cy != null ? o.cy : c.cy,
      no: o.no != null ? o.no : c.no, seed: o.seed != null ? o.seed : 1 + Math.floor(Math.random() * 1e9),
      pyr: null, v: 0, pyrV: -1, size: "" };
  }
  /* 新增一格:能接就接在最后一条后面(胶片、画幅、片边要一样,而且还没接满),否则另起一条 */
  function add(o) {
    var f = FMT[o.fmt], last = strips[strips.length - 1], s, fresh = false;
    if (o.chain !== false && last && last.auto && last.fmt === o.fmt && last.edge === !!o.edge && last.frames[0].stock === o.stock && last.frames.length < f.max) {
      s = last; s.v++;
    } else {
      s = { id: "s" + (++uid), fmt: o.fmt, edge: !!o.edge, no: o.no, frames: [], x: 0, y: 0, rot: 0, v: 0, auto: true };
      strips.push(s);
      fresh = true;
    }
    var fr = makeFrame(o.src, o), d = (f.fw + f.gap) / 2, a;
    s.frames.push(fr);
    if (fresh) {
      if (o.at) { s.x = o.at[0]; s.y = o.at[1]; s.rot = o.at[2] || 0; s.rowed = false; }   /* 指定了位置(示例胶片条) */
      else place(s);
    } else {                                     /* 接长:只往片尾那一头长,片头和摆好的角度都不动 */
      a = s.rot * Math.PI / 180;
      s.x += d * Math.cos(a); s.y += d * Math.sin(a);
      if (s.rowed) { cursor.row = s.row; cursor.x = s.x + stripLen(f, s.frames.length) / 2 + 16; }   /* 后面一条往右让 */
    }
    return { s: s, idx: s.frames.length - 1 };
  }
  function exportTable() {                    /* 整桌出图:只出灯板(含外框),长边 2800 像素 */
    var z = 2800 / (PAD_W + 16), c = mkCanvas((PAD_W + 16) * z, (PAD_H + 16) * z), g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    drawScene(g, c.width, c.height, { x: 0, y: 0, z: z }, { export: true });
    c.toBlob(function (blob) { if (blob) window.NP.saveBlob(blob, "nanping-lighttable.jpg"); }, "image/jpeg", 0.92);
  }

  /* ---------- 灯箱上的指针 / 键盘 ---------- */
  var ptrs = {}, pinch = null, gesture = null;
  function pos(e) { var r = el.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function toWorld(p) { return [(p[0] - el.cv.clientWidth / 2) / view.z + view.x, (p[1] - el.cv.clientHeight / 2) / view.z + view.y]; }
  function hitTest(wx, wy) {                  /* 从最上面那条往下找;返回胶片条和点中的是第几格 */
    for (var i = strips.length - 1; i >= 0; i--) {
      var s = strips[i], f = FMT[s.fmt], L = stripLen(f, s.frames.length), dx = wx - s.x, dy = wy - s.y, a = -s.rot * Math.PI / 180;
      var lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= L / 2 && Math.abs(ly) <= f.film / 2) {
        return { s: s, idx: clamp(Math.floor((lx + L / 2 - LEAD[f.fam]) / (f.fw + f.gap)), 0, s.frames.length - 1) };
      }
    }
    return null;
  }
  function touchFree(e) { return e.pointerType === "touch" && !el.table.classList.contains("is-drag"); }   /* 触屏且没开“拖动”:竖向手势留给页面滚动 */
  function pick(hit) {
    raise(hit.s);
    if (!sel || sel.s !== hit.s || sel.idx !== hit.idx) select(hit); else requestRender();
  }
  function bindTable() {
    var cv = el.cv;
    cv.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      var p = pos(e);
      ptrs[e.pointerId] = p;
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      var ids = Object.keys(ptrs);
      if (ids.length === 2) {                  /* 双指捏合 */
        var q = ptrs[ids[0]], r = ptrs[ids[1]];
        pinch = { d: Math.max(1, Math.hypot(q[0] - r[0], q[1] - r[1])), z: view.z, cx: (q[0] + r[0]) / 2, cy: (q[1] + r[1]) / 2, vx: view.x, vy: view.y };
        gesture = null;
        return;
      }
      if (gesture) return;
      var w = toWorld(p), hit = hitTest(w[0], w[1]);
      if (hit) {
        gesture = { kind: "item", hit: hit, dx: w[0] - hit.s.x, dy: w[1] - hit.s.y, sx: p[0], sy: p[1], moved: false, free: touchFree(e) };
        if (!gesture.free) pick(hit);          /* 触屏默认模式先不选中:等看清是轻点还是横向拖动(竖向的那一下是在滚页面) */
      } else {
        gesture = { kind: "pan", sx: p[0], sy: p[1], vx: view.x, vy: view.y, moved: false, free: touchFree(e) };
      }
    }, { signal: sig });
    cv.addEventListener("pointermove", function (e) {
      var p = pos(e);
      if (ptrs[e.pointerId]) ptrs[e.pointerId] = p;
      if (pinch && Object.keys(ptrs).length >= 2) {
        var ids = Object.keys(ptrs), q = ptrs[ids[0]], r = ptrs[ids[1]], cw = cv.clientWidth, ch = cv.clientHeight;
        view.z = clamp(pinch.z * Math.hypot(q[0] - r[0], q[1] - r[1]) / pinch.d, 0.8, 40);
        view.x = pinch.vx + (pinch.cx - cw / 2) / pinch.z - (pinch.cx - cw / 2) / view.z;
        view.y = pinch.vy + (pinch.cy - ch / 2) / pinch.z - (pinch.cy - ch / 2) / view.z;
        clampView(); requestRender();
        return;
      }
      if (gesture) {
        var dx = p[0] - gesture.sx, dy = p[1] - gesture.sy;
        if (gesture.dead) return;
        if (!gesture.moved) {
          if (Math.hypot(dx, dy) < (gesture.free ? 12 : 4)) return;
          if (gesture.free && Math.abs(dy) > Math.abs(dx)) { gesture.dead = true; return; }   /* 竖着走:交给页面滚动,胶片和视角都别先抖一下 */
          gesture.moved = true;
          if (gesture.free) {                   /* 触屏默认模式:从越过阈值的那一点起算,开头那十几个像素不算挪动 */
            gesture.free = false;
            if (gesture.kind === "item") { var w0 = toWorld(p); pick(gesture.hit); gesture.dx = w0[0] - gesture.hit.s.x; gesture.dy = w0[1] - gesture.hit.s.y; }
            gesture.sx = p[0]; gesture.sy = p[1];
            return;
          }
        }
        if (gesture.kind === "item") {
          var w = toWorld(p);
          gesture.hit.s.x = w[0] - gesture.dx; gesture.hit.s.y = w[1] - gesture.dy;
          gesture.hit.s.rowed = false;         /* 人挪过的胶片条:后面一条不再给它让位 */
        } else {
          view.x = gesture.vx - dx / view.z; view.y = gesture.vy - dy / view.z; clampView();
        }
        requestRender();
      } else if (loupe) {
        loupeAt = p; requestRender();
      }
    }, { signal: sig });
    var up = function (e) {
      delete ptrs[e.pointerId];
      if (Object.keys(ptrs).length < 2) pinch = null;
      if (!gesture) return;
      var g = gesture; gesture = null;
      if (e.type === "pointercancel" || g.dead) return;     /* 被浏览器接管的手势(滚页面)不算数 */
      if (g.kind === "item" && g.free) { pick(g.hit); return; }   /* 触屏:手指没挪开,算轻点 */
      if (!g.moved && g.kind === "pan") select(null);       /* 点在空处:取消选中 */
    };
    cv.addEventListener("pointerup", up, { signal: sig });
    cv.addEventListener("pointercancel", up, { signal: sig });
    cv.addEventListener("pointerleave", function () { if (loupeAt && !gesture) { loupeAt = null; requestRender(); } }, { signal: sig });
    cv.addEventListener("wheel", function (e) {             /* 按住 Ctrl / ⌘ 滚轮才缩放;平时滚轮照常滚页面 */
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      var p = pos(e);
      zoomAt(Math.pow(1.0015, -e.deltaY), p[0], p[1]);
    }, { passive: false, signal: sig });
    cv.addEventListener("keydown", function (e) {
      var k = e.key, s = sel && sel.s, step;
      if (k === "+" || k === "=") { e.preventDefault(); zoomAt(1.25, cv.clientWidth / 2, cv.clientHeight / 2); }
      else if (k === "-" || k === "_") { e.preventDefault(); zoomAt(0.8, cv.clientWidth / 2, cv.clientHeight / 2); }
      else if (k === "0") { e.preventDefault(); fit(); requestRender(); }
      else if (k === "1") { e.preventDefault(); zoomAt(MM / view.z, cv.clientWidth / 2, cv.clientHeight / 2); }
      else if (k === "l" || k === "L") { e.preventDefault(); setLoupe(!loupe); }
      else if (k === "Delete" || k === "Backspace") { if (s) { e.preventDefault(); removeSel(); } }
      else if (s && k.indexOf("Arrow") === 0) {              /* 一次挪 1 毫米,按住 Shift 挪 10 毫米 */
        e.preventDefault();
        step = e.shiftKey ? 10 : 1;
        if (k === "ArrowLeft") s.x -= step; else if (k === "ArrowRight") s.x += step; else if (k === "ArrowUp") s.y -= step; else s.y += step;
        requestRender();
      } else if (s && (k === "r" || k === "R")) { e.preventDefault(); rotate(e.shiftKey ? -90 : 90); }
      else if (s && k === "[") { e.preventDefault(); order(-1); }
      else if (s && k === "]") { e.preventDefault(); order(1); }
    }, { signal: sig });
  }
  function setDragMode(on) {                  /* 触屏:默认手势让给页面滚动;打开“拖动”后才直接用手指摆胶片 */
    el.table.classList.toggle("is-drag", on);
    $$("[data-lt='drag']", el.root).forEach(function (b) { b.setAttribute("aria-pressed", on ? "true" : "false"); b.classList.toggle("is-active", on); });
  }
  function addToTable() {
    var r = add({ src: cur.src, stock: cur.stock, ev: cur.ev, grain: cur.grain, fmt: cur.fmt, edge: cur.edge, cx: cur.cx, cy: cur.cy, no: cur.no, seed: cur.seed, chain: chain });
    var f = r.s.frames[r.idx];
    f.pyr = cur.pyr; f.size = cur.size; f.pyrV = cur.pyrV; f.fail = cur.fail;   /* 参数和预览一模一样:直接借它已经冲好的画面 */
    f.v = cur.v;
    sel = r;
    openBig(); requestBig(f);
    requestRender(); schedulePost();
    say("摆上灯箱了");
    if (strips.length === 1) { fit(); requestRender(); }
  }

  /* ---------- 预览(左边那一格) ---------- */
  function preSize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), f = FMT[cur.fmt], W = Math.round(el.pre.clientWidth * dpr), H = Math.round(el.pre.clientHeight * dpr);
    var px = Math.min(W / (stripLen(f, 1) + 4), H / (f.film + 4));
    return { W: W, H: H, px: px, dpr: dpr };
  }
  function looseAxis() {                       /* 画面比片门宽(或高)时,哪个方向还能挪取景 */
    if (!cur.pyr) return "";
    var f = FMT[cur.fmt], k = (f.fw / f.fh) / (cur.pyr.w / cur.pyr.h);
    return k < 0.96 ? "x" : k > 1.04 ? "y" : "";
  }
  function drawPreview() {
    var s = preSize();
    if (!s.W || !s.H) return;
    if (el.pre.width !== s.W || el.pre.height !== s.H) { el.pre.width = s.W; el.pre.height = s.H; }
    var f = FMT[cur.fmt], L = stripLen(f, 1), g = el.pre.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.clearRect(0, 0, s.W, s.H);
    g.save();
    g.translate((s.W - L * s.px) / 2, (s.H - f.film * s.px) / 2);
    drawStrip(g, oneStrip(cur, cur.edge), s.px);
    g.restore();
    var axis = looseAxis();
    el.view.classList.toggle("can-reframe", !!axis);
    if (el.hint) el.hint.textContent = axis === "x" ? "画面比片门宽：在图上左右拖动取景" : axis === "y" ? "画面比片门高：在图上上下拖动取景" : "";
  }
  var reframing = null;
  function bindPreview() {
    var cv = el.pre;
    cv.addEventListener("pointerdown", function (e) {
      if (!looseAxis()) return;
      reframing = { sx: e.clientX, sy: e.clientY, cx: cur.cx, cy: cur.cy };
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    }, { signal: sig });
    cv.addEventListener("pointermove", function (e) {
      if (!reframing) return;
      var s = preSize(), f = FMT[cur.fmt], axis = looseAxis();      /* 画面跟着指针走:挪过整个片门宽度,刚好把能挪的都用完 */
      if (axis === "x") cur.cx = clamp(reframing.cx - (e.clientX - reframing.sx) * s.dpr / (f.fw * s.px), 0, 1);
      else if (axis === "y") cur.cy = clamp(reframing.cy - (e.clientY - reframing.sy) * s.dpr / (f.fh * s.px), 0, 1);
      drawPreview();
      schedulePost();
    }, { signal: sig });
    var end = function () { reframing = null; };
    cv.addEventListener("pointerup", end, { signal: sig });
    cv.addEventListener("pointercancel", end, { signal: sig });
  }

  /* ---------- 明信片 ---------- */
  var PC_W = 1200, pcStyle = "paper", pcStamp = "karst-night", stampCv = {}, stampImgs = {}, pcRaf = 0, sentDate = "", bigTimer = 0;
  function schedulePost() { if (!pcRaf) pcRaf = requestAnimationFrame(function () { pcRaf = 0; drawPost(false); }); }
  function today() {
    var d = new Date();
    return d.getFullYear() + "." + ("0" + (d.getMonth() + 1)).slice(-2) + "." + ("0" + d.getDate()).slice(-2);
  }
  function wrapText(g, text, maxW) {           /* 逐字断行:中文哪里都能断,只是别把标点放到行首 */
    var out = [], NO_HEAD = "\uff0c\u3002\uff01\uff1f\u3001\uff1b\uff1a\u201d\u2019\uff09\u300b\u300f\u2026";
    text.split("\n").forEach(function (para) {
      var line = "", i, ch;
      for (i = 0; i < para.length; i++) {
        ch = para[i];
        if (line && g.measureText(line + ch).width > maxW && NO_HEAD.indexOf(ch) < 0) { out.push(line); line = ch; }
        else line += ch;
      }
      out.push(line);
    });
    return out;
  }
  function drawPaper(g, w, h, color, dark) {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    var v = g.createLinearGradient(0, 0, w, h);      /* 纸面不是死平的:斜着有一点明暗 */
    v.addColorStop(0, dark ? "rgba(255,255,255,.06)" : "rgba(255,255,255,.5)");
    v.addColorStop(0.5, "rgba(255,255,255,0)");
    v.addColorStop(1, dark ? "rgba(0,0,0,.28)" : "rgba(0,0,0,.035)");
    g.fillStyle = v; g.fillRect(0, 0, w, h);
  }
  function fitRect(f, edge, box) {             /* 一格(带片边就是一小条胶片)等比摆进 box,居中 */
    var fmt = FMT[f.fmt], w, h, k;
    if (edge) { k = Math.min(box.w / stripLen(fmt, 1), box.h / fmt.film); w = stripLen(fmt, 1) * k; h = fmt.film * k; }
    else { k = Math.min((box.w - 56) / fmt.fw, (box.h - 56) / fmt.fh); w = fmt.fw * k + 56; h = fmt.fh * k + 56; }   /* 没有片边:外面加一圈 28 像素的白边,像一张小样 */
    return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w: w, h: h };
  }
  function paintPhoto(g, f, edge, r, shadow) {
    var fmt = FMT[f.fmt];
    if (edge) {
      var c = mkCanvas(r.w * 2, r.h * 2), cg = c.getContext("2d");      /* 两倍大小画好再缩,齿孔边缘更干净 */
      cg.imageSmoothingQuality = "high";
      drawStrip(cg, oneStrip(f, true), r.w * 2 / stripLen(fmt, 1));
      g.save();
      if (shadow) { g.shadowColor = "rgba(0,0,0,.3)"; g.shadowBlur = 20; g.shadowOffsetY = 8; }
      g.drawImage(c, r.x, r.y, r.w, r.h);
      g.restore();
      return;
    }
    g.save();
    if (shadow) { g.shadowColor = "rgba(0,0,0,.22)"; g.shadowBlur = 16; g.shadowOffsetY = 6; }
    g.fillStyle = "#ffffff"; g.fillRect(r.x, r.y, r.w, r.h);
    g.restore();
    g.save();
    g.translate(r.x + 28, r.y + 28);
    drawFrameImage(g, f, 0, 0, r.w - 56, r.h - 56, 0);
    g.restore();
  }
  function stampCanvas(slug) {                 /* 邮票:齿孔 + 画面 + 底下一条白边写字 */
    if (stampCv[slug]) return stampCv[slug];
    var W = 232, H = 274, m = 15, band = 44, c = mkCanvas(W, H), g = c.getContext("2d"), im, iw, ih, a, sw, sh, step = 15.5, x, y;
    g.fillStyle = "#fffdf8";
    g.fillRect(m, m, W - m * 2, H - m * 2);
    if (slug !== "none" && stampImgs[slug]) {
      im = stampImgs[slug].im;
      if (im) {
        iw = im.naturalWidth; ih = im.naturalHeight; a = (W - m * 2) / (H - m * 2 - band);
        if (iw / ih > a) { sh = ih; sw = ih * a; } else { sw = iw; sh = iw / a; }
        g.save();
        g.beginPath(); g.rect(m, m, W - m * 2, H - m * 2 - band); g.clip();
        g.imageSmoothingQuality = "high";
        g.drawImage(im, (iw - sw) / 2, (ih - sh) / 2, sw, sh, m, m, W - m * 2, H - m * 2 - band);
        g.restore();
        g.strokeStyle = "rgba(27,25,22,.3)"; g.lineWidth = 2;
        g.strokeRect(m + 7, m + 7, W - m * 2 - 14, H - m * 2 - band - 14);
      }
      g.fillStyle = "#1b1916"; g.textBaseline = "middle";
      g.textAlign = "left"; g.font = "500 15px " + SANS;
      g.fillText("NANPING POST", m + 11, H - m - band / 2);
      g.textAlign = "right"; g.font = "400 25px " + HAND;
      g.fillText("80\u5206", W - m - 11, H - m - band / 2);
    }
    g.globalCompositeOperation = "destination-out";      /* 齿孔:沿四边打一圈半圆 */
    for (x = m + step / 2; x < W - m; x += step) { g.beginPath(); g.arc(x, m, 4.6, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(x, H - m, 4.6, 0, Math.PI * 2); g.fill(); }
    for (y = m + step / 2; y < H - m; y += step) { g.beginPath(); g.arc(m, y, 4.6, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(W - m, y, 4.6, 0, Math.PI * 2); g.fill(); }
    g.globalCompositeOperation = "source-over";
    stampCv[slug] = c;
    return c;
  }
  function postmark(g, cx, cy, date, ink) {     /* 邮戳:双圈 + 上弧地名 + 日期 + 左边几道波浪线 */
    var r = 86, i, x, y;
    g.strokeStyle = ink; g.fillStyle = ink; g.lineCap = "round";
    g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r - 36, 0, Math.PI * 2); g.stroke();
    arcText(g, "ZHAOQING \u00b7 \u8087\u5E86", cx, cy, r - 17, "500 21px " + SANS, ink);
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "500 16px " + SANS; g.fillText("\u6960\u840D\u90AE\u5C40", cx, cy - 18);
    g.font = "400 27px " + MONO; g.fillText(date, cx, cy + 14);
    g.lineWidth = 3.5;
    for (i = 0; i < 5; i++) {
      y = cy - 46 + i * 23;
      g.beginPath(); g.moveTo(cx - r - 176, y);
      for (x = -176; x <= -r + 6; x += 5) g.lineTo(cx + x, y + Math.sin(x / 13) * 5);
      g.stroke();
    }
  }
  function layoutPost(g, msg, to, final, f) {  /* 先量字、定各块的位置和整张的高度,再动笔 */
    var W = PC_W, m = 96, edge = pcStyle === "film" || f.edge, lay = { edge: edge, dark: pcStyle === "film", lines: [], fs: 48, lh: 70 };
    lay.stampAt = pcStyle === "polaroid" || pcStamp === "none" ? null : { x: W - m - 232, y: 44 };
    if (pcStyle === "polaroid") {
      lay.photo = fitRect(f, edge, { x: 150, y: 136, w: 900, h: 800 });
      if (msg) { g.font = "400 44px " + HAND; lay.lines = wrapText(g, msg, 860); }
      else if (!final) lay.lines = ["\u5728\u8fd9\u91cc\u5199\u4e00\u53e5\u8bdd"];
      if (lay.lines.length > 3) { lay.fs = 34; lay.lh = 46; g.font = "400 34px " + HAND; lay.lines = wrapText(g, msg, 860); }
      lay.card = { x: 110, y: 96, w: 980, h: 40 + lay.photo.h + Math.max(236, lay.lines.length * lay.lh + 172) };
      lay.H = lay.card.y + lay.card.h + 112;
      return lay;
    }
    lay.photo = fitRect(f, edge, { x: m, y: lay.stampAt ? 372 : 140, w: W - 2 * m, h: lay.stampAt ? 700 : 760 });   /* 贴了邮票就给邮戳留出一行 */
    var y = lay.photo.y + lay.photo.h, maxW = W - 2 * m;
    lay.toY = 0;
    if (to) { lay.toY = y + 92; y += 92; } else y += 76;
    if (msg) { g.font = "400 48px " + HAND; lay.lines = wrapText(g, msg, maxW); }
    else if (!final) lay.lines = ["\u5728\u8fd9\u91cc\u5199\u4e00\u53e5\u8bdd\uff0c\u5bc4\u7ed9\u8c01\u3002"];
    if (lay.lines.length > 4) { lay.fs = 38; lay.lh = 56; g.font = "400 38px " + HAND; lay.lines = wrapText(g, msg, maxW); }
    lay.textY = y + lay.fs;
    lay.sigY = lay.textY + (lay.lines.length - 1) * lay.lh + 86;
    lay.H = Math.max(1500, lay.sigY + 128);
    return lay;
  }
  function drawPost(final) {                   /* final=true 是给人下载的那一张:不画占位提示字 */
    var f = activeFrame(), cv = el.post;
    if (!f || !cv) return;
    if (f.pyr && needBig(f) && !f.fail) requestBig(f);
    var msg = el.msg.value.trim(), to = el.to.value.trim(), from = el.from.value.trim() || "\u6960\u840D", W = PC_W, m = 96;
    cv.width = W; cv.height = 200;
    var lay = layoutPost(cv.getContext("2d"), msg, to, final, f);
    cv.height = Math.round(lay.H);
    var g = cv.getContext("2d"), ink = lay.dark ? "#f4f0e9" : "#1b1916", ink2 = lay.dark ? "#a8a096" : "#5d574f", ink3 = lay.dark ? "#6f6961" : "#9a938a";
    g.textBaseline = "alphabetic";
    drawPaper(g, W, cv.height, lay.dark ? "#0c0b0a" : pcStyle === "polaroid" ? "#e9e5de" : "#f7f5f0", lay.dark);
    if (pcStyle === "polaroid") {
      g.save();
      g.shadowColor = "rgba(0,0,0,.22)"; g.shadowBlur = 26; g.shadowOffsetY = 10;
      g.fillStyle = "#ffffff"; g.fillRect(lay.card.x, lay.card.y, lay.card.w, lay.card.h);
      g.restore();
      paintPhoto(g, f, lay.edge, lay.photo, false);
      g.fillStyle = "#1b1916"; g.font = "400 " + lay.fs + "px " + HAND; g.textAlign = "center";
      var ty = lay.photo.y + lay.photo.h + 64 + lay.fs;
      lay.lines.forEach(function (ln, i) { g.fillText(ln, W / 2, ty + i * lay.lh); });
      g.fillStyle = "#9a938a"; g.font = "400 22px " + SANS;
      g.textAlign = "right"; g.fillText("\u2014\u2014 " + from, lay.card.x + lay.card.w - 48, lay.card.y + lay.card.h - 36);
      g.textAlign = "left"; g.fillText("\u6960\u840D \u00b7 \u8087\u5E86", lay.card.x + 48, lay.card.y + lay.card.h - 36);
    } else {
      g.fillStyle = ink; g.font = "400 44px " + HAND; g.textAlign = "left";       /* 页眉 */
      g.fillText("\u660E\u4FE1\u7247", m, 96);
      g.fillStyle = ink3; g.font = "500 16px " + SANS;
      g.fillText("POSTCARD \u00b7 \u6960\u840D \u00b7 " + STOCK[f.stock].maker + " " + STOCK[f.stock].name + " \u00b7 " + FMT[f.fmt].name, m, 128);
      paintPhoto(g, f, lay.edge, lay.photo, true);
      if (lay.stampAt) {
        var sc = stampCanvas(pcStamp);
        g.save(); g.translate(lay.stampAt.x + 116, lay.stampAt.y + 137); g.rotate(-0.05);
        g.shadowColor = "rgba(0,0,0,.2)"; g.shadowBlur = 10; g.shadowOffsetY = 3;
        g.drawImage(sc, -116, -137);
        g.restore();
        g.save();                               /* 邮戳盖在邮票左边的纸面上,只压住邮票一角;深色纸面上改用浅色印油 */
        if (!lay.dark) g.globalCompositeOperation = "multiply";
        postmark(g, lay.stampAt.x - 44, lay.stampAt.y + 250, sentDate, lay.dark ? "rgba(236,232,220,.86)" : "rgba(38,44,74,.82)");
        g.restore();
      }
      if (to) { g.fillStyle = ink3; g.font = "400 27px " + SANS; g.textAlign = "left"; g.fillText("\u5199\u7ED9 " + to, m, lay.toY); }
      g.fillStyle = msg || final ? ink : "#c6bfb4"; g.font = "400 " + lay.fs + "px " + HAND; g.textAlign = "left";
      lay.lines.forEach(function (ln, i) { g.fillText(ln, m, lay.textY + i * lay.lh); });
      g.fillStyle = ink2; g.font = "400 36px " + HAND; g.textAlign = "right";
      g.fillText("\u2014\u2014 " + from, W - m, lay.sigY);
      g.fillStyle = ink3; g.font = "400 20px " + SANS; g.textAlign = "center";
      g.fillText("\u6960\u840D \u00b7 \u98CE\u5149 / \u822A\u62CD \u00b7 \u5E7F\u4E1C\u8087\u5E86 \u00b7 nanping.kdns.fr", W / 2, cv.height - 62);
    }
    if (el.which) el.which.textContent = describe(f);
    if (el.note) el.note.hidden = !f.src.local;
  }
  function describe(f) {                       /* 明信片用的是哪一格 */
    var stock = STOCK[f.stock].name + " \u00b7 " + FMT[f.fmt].name;
    return (sel ? "\u706F\u7bb1\u4e0a\u9009\u4e2d\u7684\u7b2c " + frameLabel(FMT[f.fmt], sel.s.no, sel.idx) + " \u683c" : "\u5de6\u8fb9\u9884\u89c8\u7684\u8fd9\u4e00\u683c") + " \u00b7 " + stock;
  }
  function downloadPost() {
    drawPost(true);
    el.post.toBlob(function (blob) {
      if (blob) window.NP.saveBlob(blob, "nanping-postcard-" + pcStyle + ".jpg");
      drawPost(false);
    }, "image/jpeg", 0.92);
  }
  function downloadFrame() {                   /* 只下载这一格胶片(带片边):每毫米 20 像素 */
    var f = activeFrame();
    if (!f || !f.pyr) return;
    var fmt = FMT[f.fmt], L = stripLen(fmt, 1), px = Math.min(20, 4000 / L);
    var w = f.edge ? L : fmt.fw, h = f.edge ? fmt.film : fmt.fh, c = mkCanvas(w * px, h * px), g = c.getContext("2d");
    g.fillStyle = "#f7f2e7"; g.fillRect(0, 0, c.width, c.height);       /* 齿孔里透出的是灯板的颜色 */
    g.imageSmoothingQuality = "high";
    drawStrip(g, oneStrip(f, f.edge), px);
    if (!f.edge) {                                                      /* 不带片边时只留画面那一块 */
      var d = mkCanvas(w * px, h * px), dg = d.getContext("2d");
      dg.drawImage(c, -frameLeft(fmt, 0) * px, -(fmt.film - fmt.fh) / 2 * px);
      c = d;
    }
    c.toBlob(function (blob) {
      if (blob) window.NP.saveBlob(blob, "nanping-" + f.stock + "-" + frameLabel(fmt, f.no, 0) + ".jpg");
    }, "image/jpeg", 0.94);
  }
  /* 链接:照片编号、胶片、曝光、画幅、取景、留言都写在 # 后面,不会发到服务器 */
  function buildLink() {
    var f = activeFrame();
    if (!f) return "";
    var p = new URLSearchParams();
    if (!f.src.local) p.set("p", f.src.slug);
    p.set("f", f.stock); p.set("e", f.ev); p.set("g", f.grain); p.set("t", f.fmt); p.set("d", f.edge ? 1 : 0);
    p.set("x", Math.round(f.cx * 100)); p.set("y", Math.round(f.cy * 100)); p.set("n", f.no);
    var msg = el.msg.value.trim(), to = el.to.value.trim(), from = el.from.value.trim();
    if (msg) p.set("m", msg);
    if (to) p.set("to", to);
    if (from) p.set("from", from);
    p.set("s", pcStyle); p.set("st", pcStamp); p.set("dt", sentDate);
    return location.origin + "/postcards#" + p.toString();
  }
  function copyLink() {
    var f = activeFrame(), url = buildLink(), btn = el.linkBtn, done = function (ok) {
      btn.textContent = ok ? "已复制" : "复制失败，请手动选中上面的链接";
      setTimeout(function () { btn.textContent = "复制链接"; }, 2200);
    };
    if (!f || !url) return;
    el.linkOut.value = url;
    if (f.src.local) { done(false); el.linkOut.value = ""; el.linkOut.placeholder = "自己上传的照片进不了链接，请直接下载图片"; return; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(false); });
    else done(false);
  }

  /* ---------- 控件与初始化 ---------- */
  var KIND = { neg: "彩负", cine: "电影", rev: "反转" };
  function on(elList, cls) { elList.forEach(function (b) { var hit = cls(b); b.classList.toggle("is-active", hit); b.setAttribute("aria-pressed", hit ? "true" : "false"); }); }
  function syncControls() {
    on($$("[data-slug]", el.pick), function (b) { return !cur.src.local && b.getAttribute("data-slug") === cur.src.slug; });
    on($$("[data-stock]", el.stocks), function (b) { return b.getAttribute("data-stock") === cur.stock; });
    on($$("[data-fmt]", el.root), function (b) { return b.getAttribute("data-fmt") === cur.fmt; });
    on($$("[data-st-edge]", el.root), function () { return cur.edge; });
    on($$("[data-st-chain]", el.root), function () { return chain; });
    el.ev.value = cur.ev; el.grain.value = cur.grain; el.no.value = cur.no;
    el.evOut.textContent = (cur.ev / 10).toFixed(1) + " EV";
    el.grainOut.textContent = cur.grain + "%";
    el.blurb.textContent = STOCK[cur.stock].name + " \u00b7 " + STOCK[cur.stock].blurb;
    on($$("[data-pc-style]", el.root), function (b) { return b.getAttribute("data-pc-style") === pcStyle; });
    on($$("[data-pc-stamp]", el.root), function (b) { return b.getAttribute("data-pc-stamp") === pcStamp; });
  }
  /* 预览参数变了:先出小图,停手 320 毫秒后再出成品 */
  function changed() {
    cur.v++; cur.fail = false;
    syncControls();
    enqueue(cur, false);
    openBig();
    clearTimeout(bigTimer);
    bigTimer = setTimeout(function () { requestBig(cur); }, 320);
  }
  function readHash() {
    var h = new URLSearchParams(location.hash.replace(/^#/, ""));
    var num = function (k, a, b, d) { var v = parseFloat(h.get(k)); return isNaN(v) ? d : clamp(v, a, b); };
    var slug = h.get("p"), style = h.get("s"), stamp = h.get("st"), dt = h.get("dt");
    cur = { src: { slug: PHOTOS[slug] ? slug : "cloudsea" }, stock: STOCK[h.get("f")] ? h.get("f") : "portra400",
      ev: Math.round(num("e", -15, 15, 0)), grain: Math.round(num("g", 0, 200, 100)), fmt: FMT[h.get("t")] ? h.get("t") : "135", edge: h.get("d") !== "0",
      cx: num("x", 0, 100, 50) / 100, cy: num("y", 0, 100, 50) / 100, no: Math.round(num("n", 1, 40, 1)),
      seed: 1 + Math.floor(Math.random() * 1e9), pyr: null, v: 0, pyrV: -1, size: "" };
    pcStyle = /^(paper|polaroid|film)$/.test(style || "") ? style : "paper";
    pcStamp = stamp === "none" || DATA.stamps.indexOf(stamp) >= 0 ? stamp : DATA.stamps[0];
    sentDate = /^\d{4}\.\d{2}\.\d{2}$/.test(dt || "") ? dt : today();
    if (h.has("m") || h.has("to") || h.has("from")) {     /* 别人寄来的:把字填回去 */
      el.msg.value = (h.get("m") || "").slice(0, 80);
      el.to.value = (h.get("to") || "").slice(0, 24);
      el.from.value = (h.get("from") || "").slice(0, 24);
      el.incoming.hidden = false;
    }
  }
  function buildLists() {
    /* 前 12 张小图直接加载(一进来就在视口里);后面的懒加载,加载完淡入 —— 站点样式里懒加载图片默认是透明的 */
    el.pick.innerHTML = '<button type="button" class="st__ph st__ph--up" data-up aria-label="\u4e0a\u4f20\u81ea\u5df1\u7684\u7167\u7247">+</button>' +
      DATA.photos.map(function (p, i) {
        return '<button type="button" class="st__ph" data-slug="' + p.slug + '" title="' + p.alt + '" aria-label="\u6362\u6210 ' + p.alt + '"><img src="/img/t/' + p.slug + '-64.webp" alt="" width="64" height="64"' + (i < 12 ? "" : ' loading="lazy"') + ' decoding="async"></button>';
      }).join("");
    $$("img[loading='lazy']", el.pick).forEach(function (im) {
      var on = function () { im.classList.add("is-loaded"); };
      if (im.complete && im.naturalWidth) on(); else im.addEventListener("load", on, { once: true, signal: sig });
    });
    el.stocks.innerHTML = DATA.stocks.map(function (s) {
      return '<button type="button" class="st__stock" data-stock="' + s.id + '"><i class="st__chip" style="background:linear-gradient(180deg,' + s.chip.slice().reverse().join(",") + ')"></i>' +
        '<span class="st__nm">' + s.name + '</span><span class="st__mk">' + s.maker + " \u00b7 " + KIND[s.kind] + " \u00b7 " + s.iso + '</span></button>';
    }).join("");
  }
  /* 页面一打开灯箱上就摆着几条示例胶片(三种胶片、两种画幅):两条 135 并排在上,一条 XPan 在下,不是一张空桌子 */
  function seedTable() {
    [["135", "portra400", 7, ["cloudsea", "forest-mist", "lake-mirror"], [-110, -104, 0.8]],
     ["135", "vision500t", 19, ["pagoda-gold", "karst-night", "storm-violet"], [22, -105, -1.1]],
     ["xpan", "ektachrome", 3, ["town-hills", "aerial-sunrays"], [-10, -36, 0.6]]].forEach(function (row) {
      row[3].forEach(function (slug) { add({ src: { slug: slug }, stock: row[1], fmt: row[0], edge: true, no: row[2], ev: 0, grain: 100, cx: 0.5, cy: 0.5, at: row[4] }); });
    });
    strips.forEach(function (s) { s.auto = false; });       /* 之后摆上去的另起一条,不接在示例后面 */
    cursor.row = 1;                                        /* 新摆的接在第二行、XPan 那条的右边 */
    cursor.x = strips[strips.length - 1].x + stripLen(FMT[strips[strips.length - 1].fmt], 2) / 2 + 16;
    var all = [];
    strips.forEach(function (s) { all = all.concat(s.frames); });
    all.forEach(function (f) { enqueue(f, false); });        /* 先全部出预览,再出成品 */
    openBig();
    all.forEach(requestBig);
    return all;
  }
  function bind() {
    el.pick.addEventListener("click", function (e) {
      var up = e.target.closest("[data-up]"), b = e.target.closest("[data-slug]");
      if (up) { el.file.click(); return; }
      if (!b) return;
      cur.src = { slug: b.getAttribute("data-slug") };
      cur.seed = 1 + Math.floor(Math.random() * 1e9);
      cur.cx = 0.5; cur.cy = 0.5;
      changed(); drawPreview(); schedulePost();
    }, { signal: sig });
    el.file.addEventListener("change", function () {
      var file = (el.file.files || [])[0];
      el.file.value = "";
      if (!file) return;
      if (!/^image\//.test(file.type) || file.size > 40 * 1024 * 1024) { say("\u8fd9\u4e2a\u6587\u4ef6\u4e0d\u884c\uff1a\u8981\u662f\u56fe\u7247\uff0c\u4e0d\u8d85\u8fc7 40 MB"); return; }
      cur.src = { local: true, id: "u" + (++uid), url: URL.createObjectURL(file), name: file.name };
      cur.seed = 1 + Math.floor(Math.random() * 1e9);
      cur.cx = 0.5; cur.cy = 0.5; cur.fail = false;
      say("\u7167\u7247\u53ea\u5728\u8fd9\u53f0\u8bbe\u5907\u91cc\u5904\u7406\uff0c\u4e0d\u4f1a\u4e0a\u4f20");
      changed(); drawPreview(); schedulePost();
    }, { signal: sig });
    el.stocks.addEventListener("click", function (e) {
      var b = e.target.closest("[data-stock]");
      if (!b) return;
      cur.stock = b.getAttribute("data-stock");
      changed();
    }, { signal: sig });
    el.ev.addEventListener("input", function () { cur.ev = +el.ev.value; changed(); }, { signal: sig });
    el.grain.addEventListener("input", function () { cur.grain = +el.grain.value; changed(); }, { signal: sig });
    el.no.addEventListener("input", function () { cur.no = clamp(parseInt(el.no.value, 10) || 1, 1, 99); drawPreview(); schedulePost(); }, { signal: sig });
    el.root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-fmt],[data-st-edge],[data-st-chain]");
      if (!b) return;
      if (b.hasAttribute("data-fmt")) cur.fmt = b.getAttribute("data-fmt");
      else if (b.hasAttribute("data-st-edge")) cur.edge = !cur.edge;
      else chain = !chain;
      syncControls(); drawPreview(); schedulePost();
    }, { signal: sig });
    $("[data-st-add]", el.root).addEventListener("click", addToTable, { signal: sig });
    el.bar.addEventListener("click", function (e) {
      var b = e.target.closest("[data-lt]"), k = b && b.getAttribute("data-lt"), cw = el.cv.clientWidth, ch = el.cv.clientHeight;
      if (!b || b.disabled) return;
      if (k === "zoom-in") zoomAt(1.3, cw / 2, ch / 2);
      else if (k === "zoom-out") zoomAt(1 / 1.3, cw / 2, ch / 2);
      else if (k === "fit") { fit(); requestRender(); }
      else if (k === "actual") { zoomAt(MM / view.z, cw / 2, ch / 2); say("\u5b9e\u9645\u5c3a\u5bf8\u6309 96 dpi \u4f30\uff0c\u5c4f\u5e55\u4e0d\u540c\u4f1a\u6709\u504f\u5dee"); }
      else if (k === "loupe") setLoupe(!loupe);
      else if (k === "rot-l") rotate(-90);
      else if (k === "rot-r") rotate(90);
      else if (k === "up") order(1);
      else if (k === "down") order(-1);
      else if (k === "remove") removeSel();
      else if (k === "clear") { strips = []; select(null); say("\u706f\u7bb1\u6e05\u7a7a\u4e86"); }
      else if (k === "export") exportTable();
      else if (k === "drag") setDragMode(!el.table.classList.contains("is-drag"));
    }, { signal: sig });
    $$("[data-pc-style]", el.root).forEach(function (b) {
      b.addEventListener("click", function () { pcStyle = b.getAttribute("data-pc-style"); syncControls(); schedulePost(); }, { signal: sig });
    });
    $$("[data-pc-stamp]", el.root).forEach(function (b) {
      b.addEventListener("click", function () { pcStamp = b.getAttribute("data-pc-stamp"); syncControls(); schedulePost(); }, { signal: sig });
    });
    [el.to, el.msg, el.from].forEach(function (i) { i.addEventListener("input", schedulePost, { signal: sig }); });
    $("[data-pc-download]", el.root).addEventListener("click", downloadPost, { signal: sig });
    $("[data-pc-frame]", el.root).addEventListener("click", downloadFrame, { signal: sig });
    el.linkBtn.addEventListener("click", copyLink, { signal: sig });
    el.linkOut.addEventListener("focus", function () { this.select(); }, { signal: sig });
    bindTable();
    bindPreview();
    var relayout = function () { requestRender(); drawPreview(); };
    if (window.ResizeObserver) new ResizeObserver(relayout).observe(el.table); else window.addEventListener("resize", relayout, { passive: true, signal: sig });
    sig.addEventListener("abort", function () { clearTimeout(bigTimer); cancelAnimationFrame(raf); cancelAnimationFrame(pcRaf); });
  }
  function init(root, signal) {
    if (!root.isConnected || signal.aborted || !window.NP) return;
    sig = signal;
    /* 播放音乐时的站内跳转会回到这个页面再初始化一次:上一次的胶片条、排队中的冲洗、手势都清掉(原图和冲洗过的结果留着复用) */
    strips.length = 0; qPre.length = 0; qBig.length = 0; sel = null; uid = 0; cursor = { row: 0, x: -196 };
    loupe = false; loupeAt = null; bigOpen = false; ptrs = {}; pinch = null; gesture = null;
    try {
      DATA = JSON.parse($(".st__data", root).textContent);
      DATA.stocks.forEach(function (s) { STOCK[s.id] = s; });
      DATA.photos.forEach(function (p) { PHOTOS[p.slug] = true; });
      MAX_BIG = window.NP.isSmall() ? 1200 : 1700;
      el = {
        root: root, pick: $("[data-st-pick]", root), stocks: $("[data-st-stocks]", root), blurb: $("[data-st-blurb]", root),
        ev: $("[data-st-ev]", root), evOut: $("[data-st-ev-out]", root), grain: $("[data-st-grain]", root), grainOut: $("[data-st-grain-out]", root),
        no: $("[data-st-no]", root), view: $("[data-st-view]", root), pre: $("[data-st-pre]", root), hint: $("[data-st-hint]", root), file: $("[data-st-file]", root),
        table: $("[data-st-lt]", root), cv: $("[data-st-cv]", root), empty: $("[data-st-empty]", root), bar: $("[data-st-bar]", root),
        scale: $("[data-st-scale]", root), say: $("[data-st-say]", root), fail: $("[data-st-fail]", root),
        zoomHint: $("[data-lt-zoomhint]", root),
        post: $("[data-pc-cv]", root), to: $("[data-pc-to]", root), msg: $("[data-pc-msg]", root), from: $("[data-pc-from]", root),
        which: $("[data-pc-which]", root), linkOut: $("[data-pc-link-url]", root), linkBtn: $("[data-pc-link]", root), note: $("[data-pc-note]", root),
        incoming: $("[data-pc-incoming]", root)
      };
      if (el.zoomHint && window.matchMedia && matchMedia("(pointer: coarse)").matches) el.zoomHint.textContent = "双指张合也可以缩放";
      readHash();
      buildLists();
      DATA.stamps.forEach(function (slug) {    /* 邮票用 320 的小图就够了 */
        stampImgs[slug] = { im: null };
        loadImage("/img/t/" + slug + "-320.webp").then(function (im) { stampImgs[slug].im = im; stampCv = {}; schedulePost(); }, function () {});
      });
      bind();
      syncControls();
      seedTable();
      enqueue(cur, false);
      openBig();
      home();
      render();
      drawPreview();
      schedulePost();
      document.fonts.ready.then(function () { drawPreview(); schedulePost(); });
      root.classList.add("is-ready");
      root.__studio = { state: function () { return { cur: cur, strips: strips, sel: sel, view: view }; }, draw: function () { render(); drawPreview(); drawPost(false); } };
    } catch (e) {
      console.error("[studio] init", e);
      if (el.fail) el.fail.hidden = false;
    }
  }

  window.NPStudio = init;
})();
