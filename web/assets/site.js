/* ==========================================================================
   site.js — 楠萍 · 动效层 v5
   库:gsap 3.13 + ScrollTrigger + SplitText + Flip + Lenis(全部 vendor/ 本地自托管)
   结构:全局部分(导航 / 主题 / Lenis / 菜单 / 锚点 / 配乐 audio + 迷你播放器 / 软导航)只跑一次;
        页面部分(作品集筛选 / 灯箱 / 视频 / 表单 / 完整播放器 / GSAP 动效)放在 initPage() 里,
        整页加载和软导航(播放中点站内链接不整页刷新,音乐不断)后都会重跑。
   红线:单动效 ≤1.3s(moment 自身可到 1.6s)、进入视口只播一次、
        prefers-reduced-motion 全降级、任何一步出错 → html.no-anim(绝不留空白页)。
   ========================================================================== */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var hasGsap = !!(window.gsap && window.ScrollTrigger);
  var hasFlip = !!(window.gsap && window.Flip);
  var isSmall = function () { return window.matchMedia("(max-width:640px), (max-height:500px) and (orientation:landscape)").matches; };

  /* 失败兜底:把所有被 JS 藏起来的内容放出来 */
  function showAll() {
    root.classList.add("no-anim");
    if (window.gsap) { try { gsap.set("[data-hero-el], .hero__title", { clearProps: "all" }); } catch (e) {} }
  }

  /* ================= 全局:导航 / 主题 / Lenis / 菜单 / 锚点 ================= */
  var nav = $("[data-nav]");
  /* 没有首屏图的页面(废片墙,html.is-flat)导航直接用滚动后的实底,否则浅字压在浅底上看不见 */
  function onScroll() { if (nav) nav.classList.toggle("is-scrolled", window.scrollY > 40 || root.classList.contains("is-flat")); }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* 主题:浅色为默认,点按钮切换并记住(head 里已先套用保存值,不会闪一下) */
  var themeBtn = $("[data-theme-toggle]"), themeMeta = $('meta[name="theme-color"]');
  var isDark = function () { return root.getAttribute("data-theme") === "dark"; };
  var syncTheme = function () {
    if (themeBtn) themeBtn.setAttribute("aria-pressed", isDark() ? "true" : "false");
    if (themeMeta) themeMeta.setAttribute("content", isDark() ? "#0c0b0a" : "#f6f3ee");
  };
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var dark = !isDark();
      root.setAttribute("data-theme", dark ? "dark" : "light");
      try { localStorage.setItem("site-theme", dark ? "dark" : "light"); } catch (e) {}
      syncTheme();
    });
  }
  syncTheme();

  /* 平滑滚动(Lenis;减弱动效时不启用) */
  var lenis = null;
  function scrollToEl(el) {
    var navH = nav ? nav.getBoundingClientRect().height : 0;
    var y = Math.max(0, el.getBoundingClientRect().top + window.scrollY - navH - 8);
    if (lenis) lenis.scrollTo(y);
    else window.scrollTo({ top: y, behavior: reduce.matches ? "auto" : "smooth" });
  }
  if (!reduce.matches && window.Lenis) {
    try {
      lenis = new Lenis({ lerp: 0.1, smoothWheel: true, syncTouch: false });
      lenis.on("scroll", function () { if (window.ScrollTrigger) ScrollTrigger.update(); });
      if (window.gsap) {
        gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
        gsap.ticker.lagSmoothing(0);
      } else {
        var raf = function (t) { lenis.raf(t); requestAnimationFrame(raf); };
        requestAnimationFrame(raf);
      }
    } catch (e) { lenis = null; }
  }

  /* 回到顶部(全站,左下角):滚过一屏左右才出现;有 Lenis 走 Lenis,否则原生平滑滚动;无 JS 时按钮不显示 */
  var toTop = $("[data-totop]");
  function syncToTop() { if (toTop) toTop.classList.toggle("is-on", window.scrollY > Math.max(560, window.innerHeight * 0.7)); }
  if (toTop) {
    var toTopTick = false;
    window.addEventListener("scroll", function () {
      if (toTopTick) return;
      toTopTick = true;
      requestAnimationFrame(function () { toTopTick = false; syncToTop(); });
    }, { passive: true });
    toTop.addEventListener("click", function (e) {
      e.preventDefault();
      if (lenis) lenis.scrollTo(0);
      else window.scrollTo({ top: 0, behavior: reduce.matches ? "auto" : "smooth" });
    });
  }

  /* 全屏菜单(手机) */
  var toggle = $("[data-nav-toggle]"), menu = $("[data-menu]");
  function setMenu(open) {
    if (!toggle || !menu) return;
    toggle.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "关闭菜单" : "打开菜单");
    menu.classList.toggle("is-open", open);
    if (lenis) { open ? lenis.stop() : lenis.start(); }
    document.body.style.overflow = open ? "hidden" : "";
    if (open && hasGsap && !reduce.matches) {
      gsap.fromTo($$("a", menu), { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .6, stagger: .05, ease: "power3.out", delay: .08 });
      var first = $("a", menu); if (first) first.focus({ preventScroll: true });
    }
  }
  if (toggle && menu) {
    toggle.addEventListener("click", function () { setMenu(!menu.classList.contains("is-open")); });
    menu.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("is-open")) { setMenu(false); toggle.focus(); }
    });
  }

  /* 锚点(事件委托,软导航换了内容也不用重绑) */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute("href").slice(1);
    var el = id && document.getElementById(id);
    if (el) { e.preventDefault(); scrollToEl(el); }
  });

  /* ================= 全局:配乐 audio + 悬浮迷你播放器 + 播放逻辑 ================= */
  var audio = $("audio[data-music-audio]") || document.createElement("audio");
  audio.preload = "metadata";
  audio.setAttribute("data-music-audio", "");
  document.body.appendChild(audio);            /* 移出 main:软导航换内容时音频不能被换掉 */
  var musicSec = null, music = document.createElement("div");
  var listEl = null, titleEl = null, artistEl = null, lyricsEl = null;
  var playBtn = null, prevBtn = null, nextBtn = null, bar = null, timeEl = null;
  var tracks = [], cur = -1, lyrics = [], activeLyric = -1, seeking = false;
  var mini = null, mCover = null, mCover2 = null, mTitle = null, mArtist = null, mSeek = null, mTime = null, mPlay = null;

  var fmt = function (s) {
    s = Math.max(0, Math.floor(s || 0));
    return ("0" + Math.floor(s / 60)).slice(-2) + ":" + ("0" + (s % 60)).slice(-2);
  };
  var parseLrc = function (text) {
    var out = [];
    text.split(/\r?\n/).forEach(function (line) {
      var re = /\[(\d+):(\d+(?:\.\d+)?)\]/g, m, times = [];
      while ((m = re.exec(line))) times.push(+m[1] * 60 + parseFloat(m[2]));
      var body = line.replace(/\[[^\]]+\]/g, "").trim();
      if (body) times.forEach(function (t) { out.push({ time: t, text: body }); });
    });
    return out.sort(function (a, b) { return a.time - b.time; });
  };
  var renderLyrics = function () {
    if (!lyricsEl) return;
    lyricsEl.innerHTML = "";
    if (!lyrics.length) { var p = document.createElement("p"); p.textContent = "纯音乐 · 请聆听"; lyricsEl.appendChild(p); return; }
    lyrics.forEach(function (l, i) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = l.text; b.setAttribute("data-lyric", String(i));
      lyricsEl.appendChild(b);
    });
    activeLyric = -1;
  };
  var syncLyrics = function () {
    if (!lyrics.length || !lyricsEl) return;
    var t = audio.currentTime, i = -1;
    for (var k = 0; k < lyrics.length; k++) { if (lyrics[k].time <= t) i = k; else break; }
    if (i === activeLyric) return;
    var prev = $(".is-active", lyricsEl); if (prev) prev.classList.remove("is-active");
    var el = lyricsEl.querySelector('[data-lyric="' + i + '"]');
    if (el) {
      el.classList.add("is-active");
      if (lyricsEl.scrollHeight > lyricsEl.clientHeight + 4) lyricsEl.scrollTo({ top: el.offsetTop - lyricsEl.clientHeight / 2, behavior: "smooth" });
    }
    activeLyric = i;
  };
  var setMiniTrack = function (t) {
    if (!mini) return;
    var src = "/" + String(t.cover || "").replace(/^\/+/, "");
    mCover.src = src; mCover2.src = src;
    mTitle.textContent = t.title; mArtist.textContent = t.artist || "";
  };
  var setMiniPlaying = function (on) {
    if (!mini) return;
    mPlay.textContent = on ? "暂停" : "播放";
    mPlay.setAttribute("aria-label", on ? "暂停" : "播放");
  };
  var setPlaying = function (on) {
    music.classList.toggle("is-playing", on);
    if (playBtn) { playBtn.textContent = on ? "暂停" : "播放"; playBtn.setAttribute("aria-pressed", on ? "true" : "false"); }
    setMiniPlaying(on);
  };
  var save = function () {
    try { localStorage.setItem("site-music-state", JSON.stringify({ file: tracks[cur] && tracks[cur].file, time: audio.currentTime, playing: !audio.paused })); } catch (e) {}
  };
  var setTime = function () {
    var d = audio.duration || 0;
    if (timeEl) timeEl.textContent = fmt(audio.currentTime) + " / " + fmt(d);
    if (bar && !seeking && d) bar.value = Math.round(audio.currentTime / d * 1000);
    if (mTime) mTime.textContent = fmt(audio.currentTime) + " / " + fmt(d);
    if (mSeek && !seeking && d) mSeek.value = Math.round(audio.currentTime / d * 1000);
    syncLyrics();
  };
  var seekTo = function (v) {
    if (audio.duration) audio.currentTime = v / 1000 * audio.duration;
    setTime();
  };
  var togglePlay = function () {
    if (!audio.src) { load(cur < 0 ? 0 : cur, true); return; }
    if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); } else { audio.pause(); }
  };
  var load = function (i, autoplay, at) {
    if (!tracks.length) return;
    cur = (i + tracks.length) % tracks.length;
    var t = tracks[cur];
    if (titleEl) titleEl.textContent = t.title;
    if (artistEl) artistEl.textContent = t.artist;
    setMiniTrack(t);
    if (listEl) $$("[data-track]", listEl).forEach(function (b, k) {
      b.classList.toggle("is-active", k === cur);
      b.setAttribute("aria-pressed", k === cur ? "true" : "false");
    });
    lyrics = []; renderLyrics();
    if (bar) bar.value = 0;
    if (timeEl) timeEl.textContent = "00:00 / 00:00";
    if (mSeek) mSeek.value = 0;
    if (mTime) mTime.textContent = "00:00 / 00:00";
    audio.src = "/music/" + encodeURIComponent(t.file);
    audio.load();
    fetch("/music/" + encodeURIComponent(t.lrc)).then(function (r) { return r.text(); })
      .then(function (txt) { lyrics = parseLrc(txt); renderLyrics(); syncLyrics(); }).catch(function () {});
    var once = function () {
      audio.removeEventListener("loadedmetadata", once);
      if (at) audio.currentTime = Math.min(at, audio.duration || at);
      if (autoplay) { var p = audio.play(); if (p && p.catch) p.catch(function () { setPlaying(false); if (playBtn) playBtn.textContent = "继续播放"; }); }
    };
    audio.addEventListener("loadedmetadata", once);
  };

  /* 悬浮迷你播放器(伸缩式):全站右下角常驻,进度可拖;有完整播放器的页面,整块配乐进入视口时自动隐藏 */
  var miniObs = null;
  var watchMini = function () {
    if (!mini) return;
    if (miniObs) { try { miniObs.disconnect(); } catch (e) {} miniObs = null; }
    if (musicSec && "IntersectionObserver" in window) {
      miniObs = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { mini.hidden = en.isIntersecting; });
      }, { rootMargin: "-15% 0px -15% 0px" });
      miniObs.observe(musicSec);
    } else { mini.hidden = false; }
  };
  var setMiniOpen = function (open) {
    if (!mini) return;
    mini.classList.toggle("is-open", open);
    try { if (open) localStorage.setItem("site-mini-open", "1"); else localStorage.removeItem("site-mini-open"); } catch (e) {}
  };
  var initMini = function () {
    mini = document.createElement("div");
    mini.className = "mini";
    mini.hidden = true;
    mini.innerHTML =
      '<button class="mini__dot" type="button" data-mini-open aria-label="展开播放器"><img data-mini-cover alt=""></button>' +
      '<div class="mini__panel" role="group" aria-label="音乐播放器">' +
      '<div class="mini__head">' +
      '<img class="mini__cover" data-mini-cover2 alt="">' +
      '<div class="mini__meta"><p class="mini__title" data-mini-title>—</p><p class="mini__artist" data-mini-artist></p></div>' +
      '<button class="mini__close" type="button" data-mini-close aria-label="收起播放器">✕</button>' +
      '</div>' +
      '<div class="mini__seek">' +
      '<input class="mini__range" type="range" min="0" max="1000" step="1" value="0" data-mini-seek aria-label="播放进度">' +
      '<span class="mini__time" data-mini-time>00:00 / 00:00</span>' +
      '</div>' +
      '<div class="mini__ctrl">' +
      '<button type="button" data-mini-prev aria-label="上一首">上一首</button>' +
      '<button type="button" data-mini-play aria-label="播放">播放</button>' +
      '<button type="button" data-mini-next aria-label="下一首">下一首</button>' +
      '</div></div>';
    document.body.appendChild(mini);
    mCover = $("[data-mini-cover]", mini); mCover2 = $("[data-mini-cover2]", mini);
    mTitle = $("[data-mini-title]", mini); mArtist = $("[data-mini-artist]", mini);
    mSeek = $("[data-mini-seek]", mini); mTime = $("[data-mini-time]", mini); mPlay = $("[data-mini-play]", mini);
    $("[data-mini-open]", mini).addEventListener("click", function () { setMiniOpen(true); });
    $("[data-mini-close]", mini).addEventListener("click", function () { setMiniOpen(false); });
    mPlay.addEventListener("click", togglePlay);
    $("[data-mini-prev]", mini).addEventListener("click", function () { load(cur - 1, true); });
    $("[data-mini-next]", mini).addEventListener("click", function () { load(cur + 1, true); });
    mSeek.addEventListener("pointerdown", function () { seeking = true; });
    mSeek.addEventListener("input", function () { seekTo(mSeek.value); });
    mSeek.addEventListener("change", function () { seeking = false; });
    mSeek.addEventListener("pointerup", function () { seeking = false; });
    try { if (localStorage.getItem("site-mini-open") === "1") mini.classList.add("is-open"); } catch (e) {}
    watchMini();
  };

  /* 页面级:完整播放器 UI(作品集、电影感页;软导航后重绑) */
  function bindFullPlayer(sig) {
    musicSec = $("[data-music]");
    music = musicSec || document.createElement("div");
    var stale = musicSec ? $("audio[data-music-audio]", musicSec) : null;
    if (stale && stale !== audio) stale.remove();           /* 新页面里的 audio 是空壳,真正在放的是全局那个 */
    listEl = musicSec ? $("[data-music-list]", musicSec) : null;
    titleEl = musicSec ? $("[data-music-title]", musicSec) : null;
    artistEl = musicSec ? $("[data-music-artist]", musicSec) : null;
    lyricsEl = musicSec ? $("[data-music-lyrics]", musicSec) : null;
    playBtn = musicSec ? $("[data-music-play]", musicSec) : null;
    prevBtn = musicSec ? $("[data-music-prev]", musicSec) : null;
    nextBtn = musicSec ? $("[data-music-next]", musicSec) : null;
    bar = musicSec ? $("[data-music-progress]", musicSec) : null;
    timeEl = musicSec ? $("[data-music-time]", musicSec) : null;
    watchMini();
    if (!listEl || !tracks.length) return;
    listEl.innerHTML = "";
    tracks.forEach(function (t, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "sound__card"; b.setAttribute("data-track", String(i));
      b.setAttribute("aria-label", "播放 " + t.title); b.setAttribute("aria-pressed", "false");
      var im = document.createElement("img");
      im.loading = "lazy"; im.decoding = "async"; im.alt = t.title + " 封面";
      im.src = "/" + String(t.cover || "").replace(/^\/+/, "");
      /* 封面是曲目加载后才建的,淡入要在这里挂(全局的 initImgFade 扫不到它们) */
      if (im.complete) im.classList.add("is-loaded");
      im.addEventListener("load", function () { im.classList.add("is-loaded"); }, { once: true, signal: sig });
      im.addEventListener("error", function () { im.classList.add("is-loaded"); }, { once: true, signal: sig });
      var n = document.createElement("span"); n.className = "num"; n.textContent = ("0" + (i + 1)).slice(-2);
      b.appendChild(im); b.appendChild(n);
      listEl.appendChild(b);
    });
    if (cur >= 0 && tracks[cur]) {
      titleEl.textContent = tracks[cur].title;
      artistEl.textContent = tracks[cur].artist;
      $$("[data-track]", listEl).forEach(function (b, k) {
        b.classList.toggle("is-active", k === cur);
        b.setAttribute("aria-pressed", k === cur ? "true" : "false");
      });
      renderLyrics(); syncLyrics(); setTime();
    }
    if (playBtn) playBtn.addEventListener("click", togglePlay, { signal: sig });
    if (prevBtn) prevBtn.addEventListener("click", function () { load(cur - 1, true); }, { signal: sig });
    if (nextBtn) nextBtn.addEventListener("click", function () { load(cur + 1, true); }, { signal: sig });
    listEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-track]");
      if (b) load(+b.getAttribute("data-track"), true);
    }, { signal: sig });
    if (lyricsEl) lyricsEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-lyric]");
      if (b && lyrics[+b.getAttribute("data-lyric")]) { audio.currentTime = lyrics[+b.getAttribute("data-lyric")].time; syncLyrics(); }
    }, { signal: sig });
    if (bar) {
      bar.addEventListener("pointerdown", function () { seeking = true; }, { signal: sig });
      bar.addEventListener("input", function () { seekTo(bar.value); }, { signal: sig });
      bar.addEventListener("change", function () { seeking = false; }, { signal: sig });
      bar.addEventListener("pointerup", function () { seeking = false; }, { signal: sig });
    }
  }

  audio.addEventListener("play", function () { setPlaying(true); });
  audio.addEventListener("pause", function () { setPlaying(false); save(); });
  audio.addEventListener("timeupdate", function () { setTime(); save(); });
  audio.addEventListener("loadedmetadata", setTime);
  audio.addEventListener("ended", function () { save(); load(cur + 1, true); });
  window.addEventListener("pagehide", save);

  /* ================= 全局:快捷键与彩蛋(只绑一次) ================= */
  /* R 随机看一张 · M 播放/暂停音乐 · D 切换深浅色 · 连点 logo 5 次或 Konami 密码进废片墙 */
  var openRandom = function () {
    var items = $$("a[data-lb]").filter(function (el) { return !el.hasAttribute("hidden"); });
    if (!items.length) return;
    items[Math.floor(Math.random() * items.length)].click();
  };
  var logo = $(".nav__logo"), eggN = 0, eggT = 0;
  if (logo) {
    logo.addEventListener("click", function (e) {
      e.preventDefault();
      var now = Date.now();
      eggN = (now - eggT < 2000) ? eggN + 1 : 1;
      eggT = now;
      if (eggN >= 5) { eggN = 0; location.href = "/rejects"; return; }
      /* logo 一律走软导航(不整页刷新),所以连点计数不会被打断;单击照常回首页 */
      var href = logo.getAttribute("href") || "/";
      if (typeof softNav === "function") softNav(href, true); else location.href = href;
    });
  }
  var KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"], konamiI = 0;
  document.addEventListener("keydown", function (e) {
    var t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    konamiI = (k === KONAMI[konamiI]) ? konamiI + 1 : (k === KONAMI[0] ? 1 : 0);
    if (konamiI === KONAMI.length) { konamiI = 0; location.href = "/rejects"; return; }
    if (k === "r") openRandom();
    else if (k === "m") togglePlay();
    else if (k === "d" && themeBtn) themeBtn.click();
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-random]");
    if (b) { e.preventDefault(); openRandom(); }
  });

  /* ================= 页面级:initPage() 可重跑 ================= */
  var pageCtl = null, railMM = null, lbOpenHook = null, fpTip = null;

  function teardownPage() {
    if (pageCtl) { try { pageCtl.abort(); } catch (e) {} pageCtl = null; }
    if (railMM) { try { railMM.revert(); } catch (e) {} railMM = null; }
    if (window.ScrollTrigger) { try { ScrollTrigger.getAll().forEach(function (t) { t.kill(); }); } catch (e) {} }
    lbOpenHook = null;
    if (fpTip) { fpTip.remove(); fpTip = null; }
    fpTipApi = null; fpRows = fpCells = null;
    var lb = $(".lightbox"); if (lb) lb.remove();
    var pc = $(".postcard"); if (pc) pc.remove();
    if (menu && menu.classList.contains("is-open")) setMenu(false);
    document.body.style.overflow = "";
    if (lenis) { try { lenis.start(); } catch (e) {} }
  }

  /* 作品集:分类筛选(有 Flip 走布局动画;没有就直接换;JS 不可用时筛选条不显示) */
  function initPortfolio(sig) {
    var pfGrid = $("[data-pf-grid]");
    if (!pfGrid) return;
    try {
      var pfItems = $$("[data-cat]", pfGrid), pfFilters = $("[data-filters]"), pfCount = $("[data-pf-count]");
      var pfButtons = pfFilters ? $$("[data-filter]", pfFilters) : [];
      var PF_ALIAS = { landscape: "风光", aerial: "航拍", urban: "城市", city: "城市", nature: "自然", night: "夜景" };
      var applyFilter = function (cat) {
        var n = 0;
        pfItems.forEach(function (it) {
          var show = cat === "all" || it.getAttribute("data-cat") === cat;
          if (show) { it.removeAttribute("hidden"); n++; } else { it.setAttribute("hidden", ""); }
        });
        pfButtons.forEach(function (b) {
          var on = b.getAttribute("data-filter") === cat;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
        if (pfCount) pfCount.textContent = n;
      };
      var goFilter = function (cat) {
        if (!hasFlip || reduce.matches) { applyFilter(cat); if (window.ScrollTrigger) ScrollTrigger.refresh(); return; }
        var before = pfItems.filter(function (it) { return !it.hasAttribute("hidden"); });
        var state = Flip.getState(before);
        applyFilter(cat);
        var now = pfItems.filter(function (it) { return !it.hasAttribute("hidden"); });
        var entered = now.filter(function (it) { return before.indexOf(it) === -1; });
        Flip.from(state, {
          targets: now, duration: .7, ease: "power3.inOut", scale: true, simple: true,
          onComplete: function () { if (window.ScrollTrigger) ScrollTrigger.refresh(); }
        });
        if (entered.length) {
          gsap.fromTo(entered, { opacity: 0, scale: .96 }, { opacity: 1, scale: 1, duration: .5, ease: "power2.out", stagger: .015, clearProps: "opacity,transform" });
        }
      };
      if (pfFilters) {
        pfFilters.addEventListener("click", function (e) {
          var b = e.target.closest("[data-filter]");
          if (b) goFilter(b.getAttribute("data-filter"));
        }, { signal: sig });
        pfFilters.classList.add("is-ready");
      }
      /* 兼容旧页导航下拉:/portfolio?filter=landscape|aerial|urban|nature */
      var want = new URLSearchParams(window.location.search).get("filter");
      if (want) {
        var mapped = PF_ALIAS[want.toLowerCase()] || want;
        if (pfButtons.some(function (b) { return b.getAttribute("data-filter") === mapped; })) applyFilter(mapped);
      }
    } catch (e) { console.error("[site] portfolio", e); }
  }

  /* 明信片:把当前大图做成可下载的明信片(白边 / 胶片 / 邮票 / 拍立得) */
  var PC_W = 1200, PC_H = 1500;
  var PC_SERIF = '"NPSerif","Songti SC","STSong","Noto Serif CJK SC",serif';
  var PC_SANS = '"TWKLausanne","PingFang SC","Microsoft YaHei",sans-serif';
  var pcFit = function (img, bx, by, bw, bh) {
    var r = Math.min(bw / img.naturalWidth, bh / img.naturalHeight);
    var w = img.naturalWidth * r, h = img.naturalHeight * r;
    return { x: bx + (bw - w) / 2, y: by + (bh - h) / 2, w: w, h: h };
  };
  var pcCover = function (img, bx, by, bw, bh) {
    var r = Math.max(bw / img.naturalWidth, bh / img.naturalHeight);
    var w = img.naturalWidth * r, h = img.naturalHeight * r;
    return { x: bx + (bw - w) / 2, y: by + (bh - h) / 2, w: w, h: h };
  };
  var pcText = function (ctx, text, x, y, size, color, font) {
    ctx.font = size + "px " + font;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y);
  };
  var pcHole = function (ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
    ctx.fill();
  };
  var pcDraw = function (cv, img, style, caption, meta) {
    var ctx = cv.getContext("2d"), r = img.naturalWidth / img.naturalHeight, W = PC_W, H = 1500;
    var f, i, t, mm = 25, m = 90, pw, ph, bx, by, px, py, fw, fh, stripW, stripH, holeW, holeH, pitch, top, fx, fy, hx, hy, sx, n, land;
    var date = (meta || "").split("·")[0].trim(), frameNo = (caption.match(/^\s*(\d+)/) || [])[1] || "01";
    var stamp = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.slice(2).replace(/-/g, " ") : "";

    if (style === "film") {
      /* 135 胶片:片门横 36×24mm、竖 24×36mm,片基 35mm,齿孔 2.8×3.4mm、间距 4.75mm、每格 8 孔;横构图孔在上下,竖构图孔在左右 */
      land = r >= 1;
      fw = (land ? 36 : 24) * mm; fh = (land ? 24 : 36) * mm;
      stripW = land ? W : 35 * mm; stripH = land ? 35 * mm : fh + 80;
      holeW = 2.8 * mm; holeH = 3.4 * mm; pitch = 4.75 * mm;
      top = 120; sx = (W - stripW) / 2; fx = (W - fw) / 2; fy = top + (stripH - fh) / 2; n = 8;
      H = top + stripH + 211 + 90;
    } else if (style === "stamp") {
      pw = 800; ph = 800; bx = (W - pw) / 2; by = 150; H = by + ph + 60 + 200 + 110;   /* 邮票固定方形,不跟照片比例变 */
    } else {
      pw = style === "polaroid" ? 900 : W - 2 * m;
      ph = pw / r;
      if (ph > 1100) { pw = 1100 * r; ph = 1100; }
      if (style === "polaroid") { px = (W - pw) / 2; py = 100; H = py + ph + 60 + 220 + 100; }
      else { H = m + ph + 200 + m; }
    }
    cv.width = W; cv.height = Math.round(H);

    if (style === "film") {
      ctx.fillStyle = "#0c0b0a"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#181614"; ctx.fillRect(sx, top, stripW, stripH);
      ctx.fillStyle = "#f4f0e9";
      for (i = 0; i < n; i++) {
        if (land) {
          hx = fx + (fw - n * pitch) / 2 + i * pitch + (pitch - holeW) / 2;
          pcHole(ctx, hx, top + 20, holeW, holeH, 7);
          pcHole(ctx, hx, top + stripH - 20 - holeH, holeW, holeH, 7);
        } else {
          hy = fy + (fh - n * pitch) / 2 + i * pitch + (pitch - holeH) / 2;
          pcHole(ctx, sx + 20, hy, holeH, holeW, 7);
          pcHole(ctx, sx + stripW - 20 - holeH, hy, holeH, holeW, 7);
        }
      }
      ctx.fillStyle = "#0c0b0a"; ctx.fillRect(fx, fy, fw, fh);
      ctx.save(); ctx.beginPath(); ctx.rect(fx, fy, fw, fh); ctx.clip();
      f = pcCover(img, fx, fy, fw, fh);
      ctx.drawImage(img, f.x, f.y, f.w, f.h);
      ctx.restore();
      if (stamp) {
        ctx.font = "700 26px monospace"; ctx.fillStyle = "#ff8a2a";
        ctx.textAlign = "right"; ctx.textBaseline = "bottom";
        ctx.fillText(stamp, fx + fw - 20, fy + fh - 16);
      }
      ctx.font = "700 22px monospace"; ctx.fillStyle = "#d6a35c";
      ctx.textBaseline = "middle";
      if (land) {
        ctx.textAlign = "left"; ctx.fillText("NANPING 400", fx, top + 20 + holeH + 26);
        ctx.textAlign = "right"; ctx.fillText(frameNo + "A", fx + fw, top + stripH - 20 - holeH - 26);
        for (i = 0; i < 7; i++) {
          ctx.fillStyle = (i * 7 + frameNo.length) % 3 ? "#d6a35c" : "#181614";
          ctx.fillRect(fx + 20 + i * 16, top + stripH - 20 - holeH - 37, 12, 24);
        }
      } else {
        ctx.save(); ctx.translate(sx + 20 + holeH + 26, fy + fh / 2); ctx.rotate(-Math.PI / 2);
        ctx.textAlign = "center"; ctx.fillText("NANPING 400", 0, 0); ctx.restore();
        ctx.save(); ctx.translate(sx + stripW - 20 - holeH - 26, fy + fh / 2); ctx.rotate(-Math.PI / 2);
        ctx.textAlign = "center"; ctx.fillText(frameNo + "A", 0, 0); ctx.restore();
      }
      pcText(ctx, caption, W / 2, top + stripH + 130, 34, "#f4f0e9", PC_SERIF);
      pcText(ctx, "楠萍 · 风光 / 航拍 · 广东肇庆", W / 2, top + stripH + 200, 22, "#9a938a", PC_SANS);
    } else if (style === "stamp") {
      ctx.fillStyle = "#f1ede4"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fffdf8"; ctx.fillRect(bx - 30, by - 30, pw + 60, ph + 60);
      ctx.fillStyle = "#f1ede4";
      for (i = 0; i <= 26; i++) {
        t = i / 26;
        ctx.beginPath(); ctx.arc(bx - 30 + t * (pw + 60), by - 30, 11, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(bx - 30 + t * (pw + 60), by + ph + 30, 11, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(bx - 30, by - 30 + t * (ph + 60), 11, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(bx + pw + 30, by - 30 + t * (ph + 60), 11, 0, 7); ctx.fill();
      }
      ctx.fillStyle = "#fffdf8"; ctx.fillRect(bx, by, pw, ph);
      f = pcFit(img, bx, by, pw, ph);
      ctx.drawImage(img, f.x, f.y, f.w, f.h);
      pcText(ctx, "POSTCARD · 1 帧", W / 2, by + ph + 120, 22, "#9a938a", PC_SANS);
      pcText(ctx, caption, W / 2, by + ph + 200, 34, "#1b1916", PC_SERIF);
    } else if (style === "polaroid") {
      ctx.fillStyle = "#ece8e1"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(px - 60, py - 60, pw + 120, ph + 60 + 220);
      ctx.fillStyle = "#efebe4"; ctx.fillRect(px, py, pw, ph);
      f = pcFit(img, px, py, pw, ph);
      ctx.drawImage(img, f.x, f.y, f.w, f.h);
      pcText(ctx, caption, W / 2, py + ph + 130, 38, "#1b1916", PC_SERIF);
      pcText(ctx, "楠萍 · 肇庆", W / 2, py + ph + 200, 22, "#9a938a", PC_SANS);
    } else {
      ctx.fillStyle = "#f7f5f0"; ctx.fillRect(0, 0, W, H);
      f = pcFit(img, (W - pw) / 2, m, pw, ph);
      ctx.drawImage(img, f.x, f.y, f.w, f.h);
      pcText(ctx, caption, W / 2, m + ph + 110, 34, "#1b1916", PC_SERIF);
      pcText(ctx, "楠萍 · 风光 / 航拍 · 广东肇庆", W / 2, m + ph + 180, 22, "#9a938a", PC_SANS);
    }
  };

  var initPostcard = function (lb, lbImg, lbCap, lbMeta, sig) {
    var pc = document.createElement("div");
    pc.className = "postcard";
    pc.hidden = true;
    pc.innerHTML =
      '<div class="postcard__box" role="dialog" aria-modal="true" aria-label="明信片">' +
      '<canvas class="postcard__cv" width="' + PC_W + '" height="' + PC_H + '"></canvas>' +
      '<div class="postcard__side">' +
      '<p class="eyebrow">明信片 / Postcard</p>' +
      '<div class="postcard__styles">' +
      '<button type="button" data-pc-style="white" class="is-active">白边</button>' +
      '<button type="button" data-pc-style="film">胶片</button>' +
      '<button type="button" data-pc-style="stamp">邮票</button>' +
      '<button type="button" data-pc-style="polaroid">拍立得</button>' +
      '</div>' +
      '<label class="postcard__label">图注<input type="text" maxlength="22" data-pc-cap></label>' +
      '<div class="postcard__actions"><button type="button" data-pc-download>下载</button><button type="button" data-pc-close>关闭</button></div>' +
      '</div></div>';
    document.body.appendChild(pc);
    var cv = $(".postcard__cv", pc), cap = $("[data-pc-cap]", pc), style = "white";
    var redraw = function () { pcDraw(cv, lbImg, style, cap.value || lbCap.textContent, lbMeta ? lbMeta.textContent : ""); };
    var close = function () { pc.hidden = true; };
    var openBtn = $("[data-pc-open]", lb);
    if (openBtn) openBtn.addEventListener("click", function () { cap.value = lbCap.textContent || ""; redraw(); pc.hidden = false; }, { signal: sig });
    $("[data-pc-close]", pc).addEventListener("click", close, { signal: sig });
    pc.addEventListener("click", function (e) { if (e.target === pc) close(); }, { signal: sig });
    $$("[data-pc-style]", pc).forEach(function (b) {
      b.addEventListener("click", function () {
        style = b.getAttribute("data-pc-style");
        $$("[data-pc-style]", pc).forEach(function (x) { x.classList.toggle("is-active", x === b); });
        redraw();
      }, { signal: sig });
    });
    cap.addEventListener("input", redraw, { signal: sig });
    $("[data-pc-download]", pc).addEventListener("click", function () {
      cv.toBlob(function (blob) {
        if (!blob) return;
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "nanping-postcard-" + style + ".jpg";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      }, "image/jpeg", 0.92);
    }, { signal: sig });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !pc.hidden) close(); }, { signal: sig });
  };

  /* 作品集大图:点击照片在页内看 2200 大图(无 JS 时仍是新开大图);作品集网格与各系列分组都能用 */
  function initLightbox(sig) {
    if (!$("[data-lb-group]")) return;
    try {
      var lb = document.createElement("div");
      lb.className = "lightbox";
      lb.hidden = true;
      lb.setAttribute("role", "dialog");
      lb.setAttribute("aria-modal", "true");
      lb.setAttribute("aria-label", "作品大图");
      lb.innerHTML =
        '<div class="lightbox__bar"><span class="lightbox__count" data-lb-count></span>' +
        '<span class="lightbox__tools"><button type="button" data-pc-open>明信片</button>' +
        '<button type="button" data-lb-close aria-label="关闭大图">关闭 ✕</button></span></div>' +
        '<button type="button" class="lightbox__nav lightbox__nav--prev" data-lb-prev aria-label="上一张">←</button>' +
        '<figure class="lightbox__fig"><img data-lb-img alt=""><figcaption class="lightbox__cap" data-lb-cap></figcaption><p class="lightbox__meta" data-lb-meta hidden></p></figure>' +
        '<button type="button" class="lightbox__nav lightbox__nav--next" data-lb-next aria-label="下一张">→</button>';
      document.body.appendChild(lb);
      var lbImg = $("[data-lb-img]", lb), lbCap = $("[data-lb-cap]", lb), lbCount = $("[data-lb-count]", lb), lbMeta = $("[data-lb-meta]", lb);
      var lbItems = [], lbIdx = 0, lbOpener = null;
      var lbShow = function (i) {
        if (!lbItems.length) return;
        lbIdx = (i + lbItems.length) % lbItems.length;
        var a = lbItems[lbIdx], cap = $("figcaption", a), img = $("img", a);
        lbImg.src = a.getAttribute("href");
        lbImg.alt = a.getAttribute("data-alt") || (img ? img.alt : "");
        lbCap.textContent = a.getAttribute("data-cap") || (cap ? $$("span", cap).map(function (s) { return s.textContent.trim(); }).join(" · ") : "");
        var shotDate = a.getAttribute("data-date") || "", shotModel = a.getAttribute("data-model") || "";
        lbMeta.textContent = [shotDate, shotModel].filter(Boolean).join(" · ");
        lbMeta.hidden = !(shotDate || shotModel);
        lbCount.textContent = (lbIdx + 1) + " / " + lbItems.length;
      };
      var lbOpen = function (a) {
        var group = a.closest("[data-lb-group]");
        lbItems = group ? $$("a[data-lb]", group).filter(function (el) { return !el.hasAttribute("hidden"); }) : [];
        var i = lbItems.indexOf(a);
        if (i < 0) return;
        lbOpener = a;
        lbShow(i);
        lb.hidden = false;
        document.body.style.overflow = "hidden";
        if (lenis) lenis.stop();
        var closeBtn = $("[data-lb-close]", lb);
        if (closeBtn) closeBtn.focus();
      };
      var lbClose = function () {
        if (lb.hidden) return;
        lb.hidden = true;
        lbImg.removeAttribute("src");
        document.body.style.overflow = "";
        if (lenis) lenis.start();
        if (lbOpener) lbOpener.focus();
        lbOpener = null;
      };
      lbOpenHook = lbOpen;                    /* 页面里别的模块(作品指纹的“看大图”)也能打开灯箱 */
      document.addEventListener("click", function (e) {
        var a = e.target.closest && e.target.closest("a[data-lb]");
        if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        lbOpen(a);
      }, { signal: sig });
      lb.addEventListener("click", function (e) {
        if (e.target === lb || e.target.closest("[data-lb-close]")) lbClose();
      }, { signal: sig });
      $("[data-lb-prev]", lb).addEventListener("click", function () { lbShow(lbIdx - 1); }, { signal: sig });
      $("[data-lb-next]", lb).addEventListener("click", function () { lbShow(lbIdx + 1); }, { signal: sig });
      document.addEventListener("keydown", function (e) {
        if (lb.hidden) return;
        if (e.key === "Escape") lbClose();
        else if (e.key === "ArrowLeft") lbShow(lbIdx - 1);
        else if (e.key === "ArrowRight") lbShow(lbIdx + 1);
      }, { signal: sig });
      initPostcard(lb, lbImg, lbCap, lbMeta, sig);
    } catch (e) { console.error("[site] lightbox", e); }
  }

  /* B 站视频:进入视口再加载(不依赖 GSAP) */
  function initVideos() {
    $$("iframe[data-src]").forEach(function (frame) {
      var src = frame.getAttribute("data-src"), box = frame.parentNode;
      var done = function () { frame.src = src; frame.removeAttribute("data-src"); if (box) box.classList.add("is-loaded"); };
      if (!("IntersectionObserver" in window)) { done(); return; }
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { done(); io.unobserve(frame); } });
      }, { rootMargin: "200px" });
      io.observe(frame);
    });
  }

  /* 联系表单:仅本地提示(无后端,不发送任何数据) */
  function initForm(sig) {
    var form = $("[data-contact-form]");
    if (!form) return;
    var msg = $("[data-form-msg]", form);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      if (msg) { msg.textContent = "感谢您的消息！我会尽快回复您。"; msg.className = "form__msg is-ok"; }
      form.reset();
    }, { signal: sig });
  }

  /* GSAP 动效层:hero 入场一次 + dealt moments(每页只有这三样) */
  function initMotion(sig) {
    if (!hasGsap || reduce.matches) { showAll(); return; }
    try {
      gsap.registerPlugin(ScrollTrigger);
      if (window.SplitText) gsap.registerPlugin(SplitText);
      if (window.Flip) gsap.registerPlugin(Flip);
      var splitText = function (target, vars) {
        return window.SplitText.create ? SplitText.create(target, vars) : new SplitText(target, vars);
      };

      /* ① hero 入场一次:标题逐行从遮罩升起 700ms/行(行距 80ms),lead/按钮 12px 淡入 520ms,照片 1.05→1 用 1.1s */
      var heroRoot = $(".hero");
      if (heroRoot) {
        var title = $(".hero__title");
        var heroImg = $(".hero__media img");
        var devImg = $(".hero__media[data-develop] img");
        var fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
        var loaded = new Promise(function (res) {
          var done = false, fin = function () { if (!done) { done = true; res(); } };
          setTimeout(fin, 1600);
          if (!heroImg || heroImg.complete) return fin();
          heroImg.addEventListener("load", fin, { once: true });
          heroImg.addEventListener("error", fin, { once: true });
        });
        gsap.set("[data-hero-el]", { y: 12 });
        /* 等字体到位再拆行,否则 SplitText 会按回退字体算行数,换字体后行又不对了 */
        Promise.all([loaded, fontsReady]).then(function () {
          try {
            if (document.visibilityState === "prerender") return;
            var tl = gsap.timeline({ defaults: { ease: "power3.out" } });
            if (heroImg) tl.fromTo(heroImg, { scale: 1.05 }, { scale: 1, duration: 1.1, ease: "power2.out" }, 0);
            if (devImg) tl.fromTo(devImg, { filter: "grayscale(1) contrast(.72) brightness(1.1)" }, { filter: "grayscale(0) contrast(1) brightness(1)", duration: 1.6, ease: "power2.out", clearProps: "filter" }, 0);
            if (title && window.SplitText) {
              var st = splitText(title, { type: "lines", mask: "lines" });
              gsap.set(title, { visibility: "visible" });
              tl.fromTo(st.lines, { yPercent: 110 }, { yPercent: 0, duration: .7, stagger: .08 }, .25);
            } else if (title) {
              gsap.set(title, { visibility: "visible" });
            }
            tl.to("[data-hero-el]", { opacity: 1, y: 0, duration: .52, stagger: .08 }, .55);
          } catch (e) { console.error("[site] hero", e); showAll(); }
        });
      }

      /* ② moment · word-highlight:一句话随滚动逐词点亮(跟手);autoSplit 让字体到位后自动重拆 */
      $$("[data-highlight]").forEach(function (el) {
        if (!window.SplitText) return;
        splitText(el, { type: "words", autoSplit: true, onSplit: function (self) {
          return gsap.fromTo(self.words, { opacity: .18 }, { opacity: 1, ease: "none", stagger: .04,
            scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 52%", scrub: true } });
        }});
      });

      /* ② moment · picture-develops:照片从灰印显影 1.6s(进入视口只播一次) */
      $$("[data-develop] img").forEach(function (im) {
        if (im === devImg) return;
        gsap.fromTo(im, { filter: "grayscale(1) contrast(.72) brightness(1.1)" },
          { filter: "grayscale(0) contrast(1) brightness(1)", duration: 1.6, ease: "power2.out", clearProps: "filter",
            scrollTrigger: { trigger: im, start: "top 80%", once: true } });
      });

      /* ② moment · photo-chapters:整幅照片逐章从下方揭开(CSS sticky 叠层),面板文字进入视口只播一次 */
      $$("[data-chapters] .chapter").forEach(function (ch, i, all) {
        ScrollTrigger.create({ trigger: ch, start: "top 55%", once: true, onEnter: function () { ch.classList.add("is-active"); } });
        /* 下一章从下方盖上来之前先让面板淡出,避免文字被照片边缘切成半行 */
        var panel = $(".chapter__panel", ch), next = all[i + 1];
        if (panel && next) {
          gsap.to(panel, { opacity: 0, y: -14, ease: "none",
            scrollTrigger: { trigger: next, start: "top 97%", end: "top 80%", scrub: true } });
        }
      });

      /* ② moment · pinned-chapters:2–4 步配一帧(桌面钉住;手机不钉,按视口位置切换) */
      var stepsEl = $("[data-steps]");
      if (stepsEl) {
        var stepItems = $$(".step", stepsEl), stepImgs = $$("[data-step-img]", stepsEl), pinEl = $(".steps__pin", stepsEl);
        var setStep = function (i) {
          stepItems.forEach(function (el, k) { el.classList.toggle("is-active", k === i); });
          stepImgs.forEach(function (el, k) { el.classList.toggle("is-active", k === i); });
        };
        setStep(0);
        if (!isSmall()) {
          ScrollTrigger.create({
            trigger: stepsEl, start: "top top", pin: pinEl, scrub: .6, invalidateOnRefresh: true,
            end: function () { return "+=" + Math.max(1, stepItems.length - 1) * Math.round(window.innerHeight * .85); },
            onUpdate: function (self) { setStep(Math.min(stepItems.length - 1, Math.floor(self.progress * stepItems.length))); }
          });
        } else if ("IntersectionObserver" in window) {
          var sio = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) { if (en.isIntersecting) setStep(stepItems.indexOf(en.target)); });
          }, { rootMargin: "-45% 0px -45% 0px" });
          stepItems.forEach(function (el) { sio.observe(el); });
        }
      }

      /* ② moment · 横向长廊:桌面钉住滚动;手机走原生横滑(CSS 已处理) */
      var rail = $("[data-rail]"), track = $(".rail__track", rail || document), pin = $(".rail__pin", rail || document);
      var items = $$(".rail__item", rail || document), now = $("[data-rail-now]", rail || document);
      var setNow = function (i) { if (now) now.textContent = ("0" + Math.max(1, Math.min(items.length, i))).slice(-2); };
      railMM = gsap.matchMedia();
      railMM.add("(min-width: 901px)", function () {
        if (!rail || !track || !pin || !items.length) return;
        rail.classList.add("is-pinned");
        var dist = function () { return Math.max(0, track.scrollWidth - pin.clientWidth); };
        var tween = gsap.to(track, { x: function () { return -dist(); }, ease: "none",
          scrollTrigger: {
            trigger: pin, start: "top top", end: function () { return "+=" + dist(); },
            pin: true, scrub: 1, anticipatePin: 1, invalidateOnRefresh: true,
            onUpdate: function (self) { setNow(1 + Math.floor(self.progress * items.length + .001)); }
          } });
        items.forEach(function (item) {
          gsap.fromTo($("img", item), { xPercent: -5 }, { xPercent: 5, ease: "none",
            scrollTrigger: { trigger: item, containerAnimation: tween, start: "left right", end: "right left", scrub: true } });
        });
        return function () { rail.classList.remove("is-pinned"); };
      });
      if (rail && track) {
        var nearest = function () {
          var mid = track.scrollLeft + track.clientWidth / 2, best = 0, d = Infinity;
          items.forEach(function (it, i) { var c = it.offsetLeft + it.clientWidth / 2, dd = Math.abs(c - mid); if (dd < d) { d = dd; best = i; } });
          setNow(best + 1);
        };
        track.addEventListener("scroll", function () { requestAnimationFrame(nearest); }, { passive: true, signal: sig });
        nearest();
      }

      /* 字体与图片加载完会改变布局,重新计算触发点 */
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
      window.addEventListener("load", function () { ScrollTrigger.refresh(); }, { signal: sig });
    } catch (e) {
      console.error("[site] anim", e);
      showAll();
    }
  }

  /* 配方配图上的两个小工具:画幅切换(改 --ar)、调色前后滑杆(改 --x)。无 JS 时只剩静态图 */
  function initRecipeTools(sig) {
    $$("[data-ratio-frame]").forEach(function (frame) {
      frame.addEventListener("click", function (e) {
        var b = e.target.closest("[data-ratio]");
        if (!b) return;
        frame.style.setProperty("--ar", b.getAttribute("data-ratio"));
        $$("[data-ratio]", frame).forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        var note = $("figcaption [data-ratio-note]", frame.parentNode);
        if (note) note.textContent = b.getAttribute("data-ratio-label") || "";
      }, { signal: sig });
    });
    $$("[data-wipe]").forEach(function (w) { bindWipe(w, sig); });
  }

  /* 调色前后滑杆(配方 06 与调色台共用):上层用 clip-path 裁到 --x;滑块宽 28px,分界线跟着滑块中心走,拖到两头时正好全露 / 全不露 */
  function bindWipe(w, sig) {
    var r = $("input[type='range']", w);
    if (!r) return;
    var sync = function () {
      var W = Math.max(1, w.clientWidth), t = Math.min(28, W), p = r.value / 100;
      w.style.setProperty("--x", (p <= 0 ? 0 : p >= 1 ? 1 : (p * (W - t) + t / 2) / W) * 100 + "%");
    };
    r.addEventListener("input", sync, { signal: sig });
    sync();
  }

  /* ==========================================================================
     作品指纹 / 色彩图谱 / 静帧墙 / 照片体检 / 调色台(电影感页)
     fp-data 的行格式见 build_pages.py 的 fp_rows();色相分档表 FP_HUES 与描述句 fpVerdict
     和那边的 Python 是同一段逻辑,改要一起改。
     fpRows / fpCells 是作品指纹的数据行与色带格:其它四个模块都在它之后初始化,按编号借用它的数据;
     看大图借用它的格子(灯箱要的图注、拍摄信息都写在格子上)。
     ========================================================================== */
  var fpRows = null, fpCells = null, fpCats = [];
  var FP_HUES = [[345, 360, "红"], [0, 15, "红"], [15, 45, "橙"], [45, 70, "黄"], [70, 165, "绿"], [165, 195, "青"], [195, 255, "蓝"], [255, 300, "紫"], [300, 345, "品红"]];
  var FP_ROLES = ["主色", "辅助色", "点缀色"], FP_ZONES = [["l", "亮部"], ["m", "中间调"], ["d", "暗部"]];
  var CM_HUE0 = 345, CM_AXIS = 88;        // 色相轴从 345° 起排(红色不被切成两段),占图谱宽度的 88%,其余是中性色区;与 site.css 的 .cm__plot 一致
  var fpPad = function (n) { return (n < 10 ? "0" : "") + n; };
  var photoSrc = function (slug, size) { return "/img/p/" + slug + "-" + size + ".webp"; };
  var thumb = function (slug, size) { return "/img/t/" + slug + "-" + size + ".webp"; };
  var fpHueKey = function (h) { return h < 0 ? 999 : (h - CM_HUE0 + 360) % 360; };
  var fpHueName = function (h) {
    for (var i = 0; i < FP_HUES.length; i++) if (h >= FP_HUES[i][0] && h < FP_HUES[i][1]) return FP_HUES[i][2];
    return "";
  };
  var fpVerdict = function (r) {
    var light = r[4][0], mid = r[4][1], dark = r[4][2], tone, name = fpHueName(r[7]);
    if (dark >= 50) tone = "暗部占了一半以上，画面偏暗。";
    else if (light >= 50) tone = "亮部占了一半以上，画面偏亮。";
    else if (Math.max(light, mid, dark) - Math.min(light, mid, dark) <= 12) tone = "亮、中、暗三档比较接近。";
    else if (mid >= Math.max(light, dark)) tone = "以中间调为主。";
    else tone = (dark > light ? "暗部" : "亮部") + "最多。";
    return tone + "亮部 " + light + "%、中间调 " + mid + "%、暗部 " + dark + "%。" +
      (name ? "主色色相 " + r[7] + "°，偏" + name + "。" : "主色和辅助色都接近中性色。");
  };
  var fpTitle = function (r) { return r[1] + " · " + r[2] + (r[3] ? " · " + r[3] : ""); };
  /* 新建或后来才插入的懒加载图片:加载完淡入(页面一开始就有的那些由 initImgFade 统一处理) */
  var fadeImgs = function (scope, sig) {
    $$("img[loading='lazy']", scope).forEach(function (im) {
      if (im.hasAttribute("data-fade")) return;
      im.setAttribute("data-fade", "1");
      if (im.complete) { im.classList.add("is-loaded"); return; }
      im.addEventListener("load", function () { im.classList.add("is-loaded"); }, { once: true, signal: sig });
      im.addEventListener("error", function () { im.classList.add("is-loaded"); }, { once: true, signal: sig });
    });
  };
  var saveBlob = function (blob, name) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  };
  /* 把一张作品的图换进 img(800 / 1400 两档,等新图加载完再回调;拿不到时 src 为 null) */
  var fpLoadPhoto = function (slug, sizes, cb) {
    var im = new Image(), set = photoSrc(slug, 800) + " 800w, " + photoSrc(slug, 1400) + " 1400w";
    im.onload = function () { cb(im.currentSrc || im.src, set); };
    im.onerror = function () { cb(null, set); };
    im.srcset = set; im.sizes = sizes; im.src = photoSrc(slug, 800);
  };
  var FP_W = 1600, FP_H = 1900, fpCv = null, fpBig = {};
  var fpLoadBig = function (slug, cb) {
    if (fpBig[slug]) { cb(fpBig[slug]); return; }
    var im = new Image();
    im.onload = function () { fpBig[slug] = im; cb(im); };
    im.onerror = function () { cb(null); };
    im.src = photoSrc(slug, 1400);
  };
  /* 取色条 + 角色清单 + 亮度三分条 + 一句描述(作品指纹的体检面板、访客照片体检共用) */
  var fpRenderMarks = function (m, r) {
    m.pal.innerHTML = r[5].map(function (c) { return '<i style="flex:' + c[1] + ' 1 0;background:' + c[0] + '"></i>'; }).join("");
    m.roles.innerHTML = r[6].map(function (k, j) {
      if (k < 0) return "<li>" + FP_ROLES[j] + "：没有明显的点缀色</li>";
      if (!r[5][k]) return "";                               // 纯色图只切得出一盒:没有辅助色可列
      return "<li><i style=\"background:" + r[5][k][0] + "\"></i>" + FP_ROLES[j] + " <code>" + r[5][k][0] + "</code></li>";
    }).join("");
    m.bar.innerHTML = r[4].map(function (v, j) {
      return '<i class="fp__z fp__z--' + FP_ZONES[j][0] + '" style="width:' + v + '%">' + FP_ZONES[j][1] + " " + v + "%</i>";
    }).join("");
    /* 窄色块里放不下“亮部 9%”就只留百分比,再放不下就不写(顺序固定:亮 → 中 → 暗) */
    Array.prototype.forEach.call(m.bar.children, function (el) {
      if (el.scrollWidth > el.clientWidth) el.textContent = el.textContent.replace(/^[^ ]+ /, "");
      if (el.scrollWidth > el.clientWidth) el.textContent = "";
    });
    if (m.ver) m.ver.textContent = fpVerdict(r);
  };
  /* 指纹卡:照片 + 它压成的细条 + 取色 + 亮度三分,浅色纸底,固定 1600×1900 */
  var fpCard = function (cv, img, r, meta) {
    var ctx = cv.getContext("2d"), W = FP_W, H = FP_H, m = 80, bw = W - 2 * m, x, y, i, f;
    var fills = ["#ddd5c8", "#8f877d", "#2a2622"], names = ["亮部", "中间调", "暗部"];
    var ink = "#1b1916", ink2 = "#5d574f", ink3 = "#9a938a";
    meta = meta || {};
    cv.width = W; cv.height = H;
    ctx.fillStyle = "#f6f3ee"; ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillStyle = ink; ctx.font = "400 66px " + PC_SERIF; ctx.fillText("作品指纹", m, 140);
    ctx.fillStyle = ink3; ctx.font = "400 24px " + PC_SANS; ctx.fillText("FILM FINGERPRINT · NANPING", m, 186);
    ctx.textAlign = "right";
    ctx.fillStyle = ink; ctx.font = "400 34px " + PC_SANS; ctx.fillText((r[1] ? "No." + r[1] + "  " : "") + r[2], W - m, 140);
    ctx.fillStyle = ink3; ctx.font = "400 24px " + PC_SANS;
    ctx.fillText([r[3], meta.date, meta.model].filter(Boolean).join(" · "), W - m, 186);
    f = pcFit(img, m, 240, bw, 1000);
    ctx.drawImage(img, f.x, f.y, f.w, f.h);
    y = 240 + 1000 + 50;
    ctx.drawImage(img, m, y, bw, 34);                                   /* 同一张照片压成的“指纹条” */
    y += 34 + 64;
    x = m;
    for (i = 0; i < r[5].length; i++) { f = bw * r[5][i][1] / 100; ctx.fillStyle = r[5][i][0]; ctx.fillRect(x, y, f, 76); x += f; }
    ctx.font = "400 22px " + PC_SANS; ctx.textAlign = "left";
    for (i = 0; i < r[5].length; i++) {
      x = m + i * bw / r[5].length;
      ctx.fillStyle = r[5][i][0]; ctx.fillRect(x, y + 104, 20, 20);
      ctx.fillStyle = ink2; ctx.fillText(r[5][i][0] + "  " + r[5][i][1] + "%", x + 30, y + 121);
    }
    y += 170;
    x = m;
    for (i = 0; i < 3; i++) {
      f = bw * r[4][i] / 100;
      ctx.fillStyle = fills[i]; ctx.fillRect(x, y, f, 44);
      if (f > 96) {
        ctx.fillStyle = i ? "#f4f0e9" : ink; ctx.font = "400 20px " + PC_SANS; ctx.textAlign = "center";
        ctx.fillText(names[i] + " " + r[4][i] + "%", x + f / 2, y + 29);
      }
      x += f;
    }
    ctx.fillStyle = "#a8762f";                                          /* 参考配比 60 / 30 / 10 的刻度线 */
    ctx.fillRect(m + bw * .6, y - 8, 2, 60);
    ctx.fillRect(m + bw * .9, y - 8, 2, 60);
    ctx.font = "400 20px " + PC_SANS; ctx.textAlign = "left"; ctx.fillStyle = ink3;
    ctx.fillText("两条刻度线 = 参考配比 60 / 30 / 10", m, y + 92);
    ctx.font = "400 26px " + PC_SANS;                                      /* 角色清单 + 描述句,与页面上的一致 */
    x = m;
    r[6].forEach(function (k, j) {
      var t = FP_ROLES[j] + (k < 0 ? " —" : " " + r[5][k][0]);
      if (k >= 0) { ctx.fillStyle = r[5][k][0]; ctx.fillRect(x, y + 128, 20, 20); }
      ctx.fillStyle = k < 0 ? ink3 : ink2;
      ctx.fillText(t, x + (k < 0 ? 0 : 30), y + 146);
      x += (k < 0 ? 0 : 30) + ctx.measureText(t).width + 44;
    });
    ctx.fillStyle = ink2;
    ctx.fillText(fpVerdict(r), m, y + 196);
    ctx.textAlign = "center"; ctx.fillStyle = ink3;
    ctx.fillText(meta.foot || "楠萍 · 风光 / 航拍 · 广东肇庆 · nanping.kdns.fr", W / 2, H - 70);
  };

  /* ── 共用:排列条(色带、静帧墙) ──
     点按钮只改 DOM 顺序(有 Flip 时带位移动画),并更新按钮选中态;灯箱的上一张 / 下一张跟着当前顺序走 */
  var fpLegendText = function (mode) {
    var counts = {};
    if (mode === "index") return "01 — " + fpPad(fpRows.length) + " · 与作品集编号一致";
    if (mode === "cat") {
      fpRows.forEach(function (r) { counts[r[2]] = (counts[r[2]] || 0) + 1; });
      return fpCats.filter(function (c) { return counts[c]; }).map(function (c) { return c + " " + counts[c]; }).join(" · ");
    }
    return { hue: "按色相角排:红 → 橙 → 黄 → 绿 → 青 → 蓝 → 紫 → 品红 → 中性色", lum: "由暗到亮" }[mode] || "";
  };
  var bindSortBar = function (bar, box, cells, onSort, sig) {
    if (!bar || !box) return;
    fpCats = (box.getAttribute("data-fp-cats") || "").split("|");
    var cmpOf = function (mode) {
      var hue = function (k) { return fpHueKey(fpRows[k][7]); };
      return {
        index: function (a, b) { return a - b; },
        cat: function (a, b) { return fpCats.indexOf(fpRows[a][2]) - fpCats.indexOf(fpRows[b][2]) || a - b; },
        hue: function (a, b) { return hue(a) - hue(b) || fpRows[a][8] - fpRows[b][8]; },
        lum: function (a, b) { return fpRows[a][8] - fpRows[b][8]; }
      }[mode];
    };
    /* 作品指纹的按钮写作 data-fp-sort,静帧墙的写作 data-sort,两种都认 */
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button"), mode = b && (b.getAttribute("data-fp-sort") || b.getAttribute("data-sort")), cmp = mode && cmpOf(mode);
      if (!cmp || cells.length !== fpRows.length) return;
      var state = hasFlip && !reduce.matches && window.Flip ? Flip.getState(cells) : null;
      cells.map(function (_, k) { return k; }).sort(cmp).forEach(function (k) { box.appendChild(cells[k]); });
      $$("button", bar).forEach(function (x) {
        var on = x === b;
        x.classList.toggle("is-active", on);
        x.setAttribute("aria-pressed", on ? "true" : "false");
      });
      if (onSort) onSort(mode);
      if (state) { try { Flip.from(state, { targets: cells, duration: .7, ease: "power3.inOut", simple: true }); } catch (err) {} }
    }, { signal: sig });
    bar.classList.add("is-ready");
  };

  /* ── 共用:悬停预览卡(色带、色彩图谱、静帧墙)。指针不是鼠标时不建;滚动时收起;整页只建一个 ── */
  var fpTipApi = null;
  var fpTipInit = function (sig) {
    if (fpTipApi) return fpTipApi;
    if (window.matchMedia("(pointer: coarse)").matches) return null;
    fpTip = document.createElement("div");
    fpTip.className = "fp__tip";
    fpTip.setAttribute("aria-hidden", "true");
    fpTip.innerHTML = "<img alt=\"\"><span></span>";
    document.body.appendChild(fpTip);
    var img = $("img", fpTip), cap = $("span", fpTip);
    window.addEventListener("scroll", function () { fpTip.classList.remove("is-on"); }, { passive: true, signal: sig });
    fpTipApi = {
      show: function (i, x, y) {
        if (fpTip.getAttribute("data-i") !== String(i)) {
          fpTip.setAttribute("data-i", String(i));
          img.srcset = photoSrc(fpRows[i][0], 800) + " 800w, " + photoSrc(fpRows[i][0], 1400) + " 1400w";   /* 与体检面板同一档,命中同一个缓存 */
          img.sizes = "280px";
          img.src = photoSrc(fpRows[i][0], 800);
          cap.textContent = fpTitle(fpRows[i]);
        }
        var w = fpTip.offsetWidth, h = fpTip.offsetHeight, vw = document.documentElement.clientWidth;
        var tx = Math.max(12, Math.min(x - w / 2, vw - w - 12));
        var ty = y - h - 22 < 12 ? y + 24 : y - h - 22;
        fpTip.style.transform = "translate(" + Math.round(tx) + "px," + Math.round(ty) + "px)";
        fpTip.classList.add("is-on");
      },
      hide: function () { fpTip.classList.remove("is-on"); }
    };
    return fpTipApi;
  };

  function initFingerprint(sig) {
    var rootEl = $("[data-fp]");
    if (!rootEl) return;
    try {
      var strip = $("[data-fp-strip]", rootEl), dataEl = $("#fp-data");
      fpRows = dataEl ? JSON.parse(dataEl.textContent) : [];
      fpCells = strip ? $$("[data-fp-cell]", strip) : [];
      if (!strip || !fpRows.length || fpRows.length !== fpCells.length) { fpRows = fpCells = null; return; }
      var img = $("[data-fp-img]", rootEl), num = $("[data-fp-num]", rootEl), cap = $("[data-fp-cap]", rootEl);
      var marks = { pal: $("[data-fp-pal]", rootEl), roles: $("[data-fp-roles]", rootEl), bar: $("[data-fp-bar]", rootEl), ver: $("[data-fp-verdict]", rootEl) };
      var legend = $("[data-fp-legend]", rootEl);
      var cur = 0, seq = 0, rest = 0;
      var coarse = window.matchMedia("(pointer: coarse)").matches;

      /* 换到第 i 张:文字立刻换,图片等新图加载完再淡入(没换过图就不动它) */
      var show = function (i) {
        i = Math.max(0, Math.min(fpRows.length - 1, i));
        cur = i;
        var r = fpRows[i], n = ++seq;
        if (img.getAttribute("data-slug") !== r[0]) {
          img.classList.add("is-loading");
          fpLoadPhoto(r[0], img.sizes, function (src, set) {
            if (n !== seq) return;
            img.classList.remove("is-loading");
            if (!src) return;
            img.srcset = set; img.src = src;
            img.alt = fpCells[i].getAttribute("data-alt") || "";
            img.setAttribute("data-slug", r[0]);
          });
        }
        num.textContent = r[1];
        cap.textContent = r[2] + (r[3] ? " · " + r[3] : "");
        fpRenderMarks(marks, r);
      };
      bindSortBar($("[data-fp-sort]", rootEl), strip, fpCells, function (mode) { legend.textContent = fpLegendText(mode); }, sig);

      /* 色带上的操作:鼠标 = 悬停出预览、停一下下面的体检就换成这张、点一下看大图;
         触屏一格只有几像素宽,点不准,点一下只换到下面的体检,看大图用面板里的按钮 */
      var tip = fpTipInit(sig);
      var hide = function () { clearTimeout(rest); if (tip) tip.hide(); };
      if (tip) {
        strip.addEventListener("pointermove", function (e) {
          if (e.pointerType !== "mouse") return;
          var a = e.target.closest("[data-fp-cell]");
          if (!a) { hide(); return; }
          tip.show(+a.getAttribute("data-i"), e.clientX, e.clientY);
          clearTimeout(rest);
          rest = setTimeout(function () { show(+a.getAttribute("data-i")); }, 160);
        }, { signal: sig });
        strip.addEventListener("pointerleave", hide, { signal: sig });
      }
      strip.addEventListener("click", function (e) {
        var a = e.target.closest("[data-fp-cell]");
        if (!a) return;
        show(+a.getAttribute("data-i"));
        if (!coarse) return;
        e.preventDefault();
        e.stopPropagation();
      }, { signal: sig });

      var step = function (d) { show((cur + d + fpRows.length) % fpRows.length); };
      $("[data-fp-prev]", rootEl).addEventListener("click", function () { step(-1); }, { signal: sig });
      $("[data-fp-next]", rootEl).addEventListener("click", function () { step(1); }, { signal: sig });
      $("[data-fp-rand]", rootEl).addEventListener("click", function () {
        var i = cur;
        while (i === cur) i = Math.floor(Math.random() * fpRows.length);
        show(i);
      }, { signal: sig });
      $("[data-fp-open]", rootEl).addEventListener("click", function () { if (lbOpenHook) lbOpenHook(fpCells[cur]); }, { signal: sig });
      $("[data-fp-save]", rootEl).addEventListener("click", function () {
        var r = fpRows[cur], cell = fpCells[cur], btn = this;
        if (btn.disabled) return;
        btn.disabled = true;
        fpLoadBig(r[0], function (im) {
          btn.disabled = false;
          if (!im) return;
          if (!fpCv) fpCv = document.createElement("canvas");
          fpCard(fpCv, im, r, { date: cell.getAttribute("data-date") || "", model: cell.getAttribute("data-model") || "" });
          fpCv.toBlob(function (blob) { if (blob) saveBlob(blob, "nanping-fingerprint-" + r[1] + ".jpg"); }, "image/jpeg", 0.92);
        });
      }, { signal: sig });
    } catch (e) { console.error("[site] fingerprint", e); }
  }

  /* ── 色彩图谱:横轴色相(从 345° 起排,最右 12% 是中性色区),纵轴明度;每个圆点是一张作品 ── */
  function initColormap(sig) {
    var rootEl = $("[data-cm]");
    if (!rootEl || !fpRows) return;
    try {
      var plot = $("[data-cm-plot]", rootEl), legend = $("[data-cm-legend]", rootEl), bar = $("[data-cm-cats]", rootEl);
      var neutral = fpRows.filter(function (r) { return r[7] < 0; }).length, k = 0;
      plot.innerHTML = fpRows.map(function (r, i) {
        var x = r[7] < 0 ? CM_AXIS + (100 - CM_AXIS) * ((k++ + 0.5) / neutral) : fpHueKey(r[7]) / 360 * CM_AXIS;   // 中性色没有色相,在“中性”区按顺序排开
        return '<button type="button" class="cm__dot" data-i="' + i + '" data-cat="' + r[2] + '" style="--x:' + x.toFixed(2) + '%;--y:' + r[8] + '%"'
          + ' aria-label="' + r[1] + " " + r[2] + (r[3] ? " · " + r[3] : "") + '，' + (r[7] < 0 ? "中性色" : "色相 " + r[7] + "°") + "，明度 " + r[8] + '">'
          + '<img src="' + thumb(r[0], 64) + '" alt="" width="64" height="64" loading="lazy" decoding="async"></button>';
      }).join("");
      fadeImgs(plot, sig);
      var dots = $$("[data-i]", plot), tip = fpTipInit(sig);
      var idle = fpRows.length + " 张作品 · 中性色 " + neutral + " 张排在最右边";
      var describe = function (i) {
        var r = fpRows[i];
        return fpTitle(r) + " · " + (r[7] < 0 ? "中性色" : "色相 " + r[7] + "°") + " · 明度 " + r[8];
      };
      legend.textContent = idle;
      if (tip) {
        plot.addEventListener("pointermove", function (e) {
          if (e.pointerType !== "mouse") return;
          var d = e.target.closest("[data-i]");
          if (!d) { tip.hide(); return; }
          tip.show(+d.getAttribute("data-i"), e.clientX, e.clientY);
          legend.textContent = describe(+d.getAttribute("data-i"));
        }, { signal: sig });
        plot.addEventListener("pointerleave", function () { tip.hide(); legend.textContent = idle; }, { signal: sig });
      }
      plot.addEventListener("click", function (e) {
        var d = e.target.closest("[data-i]");
        if (d && lbOpenHook) lbOpenHook(fpCells[+d.getAttribute("data-i")]);
      }, { signal: sig });
      /* 按分类高亮:其余的淡下去 */
      if (bar) {
        bar.addEventListener("click", function (e) {
          var b = e.target.closest("button[data-cm-cat]");
          if (!b) return;
          var cat = b.getAttribute("data-cm-cat"), n = 0;
          $$("button[data-cm-cat]", bar).forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
          dots.forEach(function (d) {
            var off = cat !== "全部" && d.getAttribute("data-cat") !== cat;
            d.classList.toggle("is-dim", off);
            if (!off && cat !== "全部") n++;
          });
          plot.classList.toggle("is-filtered", cat !== "全部");
          legend.textContent = cat === "全部" ? idle : cat + " " + n + " 张高亮显示，其余淡下去";
        }, { signal: sig });
        bar.classList.add("is-ready");
      }
    } catch (e) { console.error("[site] colormap", e); }
  }

  /* ── 静帧墙:每张作品一格,按 编号 / 分类 / 色相 / 明度 重排;点一下看大图 ── */
  function initWall(sig) {
    var rootEl = $("[data-wall]");
    if (!rootEl || !fpRows) return;
    try {
      var grid = $("[data-wall-grid]", rootEl), legend = $("[data-wall-legend]", rootEl);
      grid.innerHTML = fpRows.map(function (r, i) {
        return '<button type="button" class="wall__cell" data-i="' + i + '" aria-label="' + r[1] + " " + r[2] + (r[3] ? " · " + r[3] : "") + '">'
          + '<img src="' + thumb(r[0], 320) + '" alt="" loading="lazy" decoding="async">'
          + "<span><b>" + r[1] + "</b>" + r[2] + (r[3] ? " · " + r[3] : "") + "</span></button>";
      }).join("");
      var cells = $$("[data-i]", grid), tip = fpTipInit(sig);
      fadeImgs(grid, sig);
      bindSortBar($("[data-wall-sort]", rootEl), grid, cells, function (mode) { legend.textContent = fpLegendText(mode); }, sig);
      if (tip) {
        grid.addEventListener("pointermove", function (e) {
          if (e.pointerType !== "mouse") return;
          var c = e.target.closest("[data-i]");
          if (!c) { tip.hide(); return; }
          tip.show(+c.getAttribute("data-i"), e.clientX, e.clientY);
        }, { signal: sig });
        grid.addEventListener("pointerleave", function () { tip.hide(); }, { signal: sig });
      }
      grid.addEventListener("click", function (e) {
        var c = e.target.closest("[data-i]");
        if (c && lbOpenHook) lbOpenHook(fpCells[+c.getAttribute("data-i")]);
      }, { signal: sig });
    } catch (e) { console.error("[site] wall", e); }
  }

  /* ── 访客照片的取色:规则与 build_fingerprint.py 相同,在浏览器里现算 ── */
  var fpChroma = function (h) { return (Math.max(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)) - Math.min(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16))) / 255; };
  var fpHsv = function (h) {                 // "#rrggbb" → [色相角 0–360, 饱和度 0–1]
    var v = [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); });
    var mx = Math.max(v[0], v[1], v[2]), mn = Math.min(v[0], v[1], v[2]), df = mx - mn, hue = 0;
    if (df) { hue = mx === v[0] ? (v[1] - v[2]) / df : mx === v[1] ? (v[2] - v[0]) / df + 2 : (v[0] - v[1]) / df + 4; hue = (hue * 60 + 360) % 360; }
    return [hue, mx ? df / mx : 0];
  };
  /* 中位切分:反复挑“像素数 × 方差”最大的色盒(颜色最散、像素又多),沿最宽的通道在像素数的中位数处切成两半;每盒取平均色,按占比从大到小排。
     分数 = 像素数 × 平方和 − 和²(即 像素数² × 方差),整数运算;和 build_fingerprint.py 的 quantize 逐行对应 */
  var fpQuantize = function (d, n, k) {
    var idx = new Uint32Array(n), boxes = [0, n], b, i, c, p, s, e;
    for (i = 0; i < n; i++) idx[i] = i;
    while (boxes.length / 2 < k) {
      var best = -1, bestScore = -1, bestCh = 0, bestEnd = 0, bestMn = 0;
      for (b = 0; b < boxes.length; b += 2) {
        s = boxes[b]; e = boxes[b + 1];
        if (e - s < 2) continue;
        var mn = [255, 255, 255], mx = [0, 0, 0], sum = 0, sq = 0;
        for (i = s; i < e; i++) for (c = 0; c < 3; c++) { var v = d[idx[i] * 4 + c]; if (v < mn[c]) mn[c] = v; if (v > mx[c]) mx[c] = v; }
        var wide = 0;
        if (mx[1] - mn[1] > mx[wide] - mn[wide]) wide = 1;
        if (mx[2] - mn[2] > mx[wide] - mn[wide]) wide = 2;
        if (mx[wide] === mn[wide]) continue;                 // 单色盒不再切
        for (i = s; i < e; i++) { var x = d[idx[i] * 4 + wide]; sum += x; sq += x * x; }
        var score = (e - s) * sq - sum * sum;
        if (score > bestScore) { bestScore = score; best = b; bestCh = wide; bestEnd = e; bestMn = mn[wide]; }
      }
      if (best < 0) break;
      s = boxes[best]; e = bestEnd;
      var hist = new Uint32Array(256), half = (e - s) >> 1, acc = 0, med = -1;
      for (i = s; i < e; i++) hist[d[idx[i] * 4 + bestCh]]++;
      /* 中位线取“累计不超过一半像素的最大取值”,取值相同的整组留在右边;连最小的那个取值都超过一半时,整组留在左边。
         两头对称:大面积同色(白底、死黑、过曝的天)不会退化成“一整盒 + 几个单像素色盒” */
      for (i = 0; i < 256; i++) { acc += hist[i]; if (acc > half) break; if (hist[i]) med = i; }
      if (med < 0) med = bestMn;
      var l = s, tmp;
      for (i = s; i < e; i++) if (d[idx[i] * 4 + bestCh] <= med) { tmp = idx[i]; idx[i] = idx[l]; idx[l] = tmp; l++; }
      if (l <= s || l >= e) l = Math.min(Math.max(l, s + 1), e - 1);   // 按上面的取法不会发生,兜底保证两边都不空
      boxes.splice(best, 2, s, l, l, e);
    }
    var out = [];
    for (b = 0; b < boxes.length; b += 2) {
      s = boxes[b]; e = boxes[b + 1];
      var sum = [0, 0, 0];
      for (i = s; i < e; i++) for (c = 0; c < 3; c++) sum[c] += d[idx[i] * 4 + c];
      out.push(["#" + sum.map(function (t) { return ("0" + Math.round(t / (e - s)).toString(16)).slice(-2); }).join(""), Math.round((e - s) / n * 100)]);
    }
    return out.sort(function (a, c) { return c[1] - a[1]; });
  };
  /* 一张图的取色与亮度分布(规则同 build_fingerprint.py);d 是缩到 160px 宽后的 RGBA 像素 */
  var fpAnalyze = function (d, w, h) {
    var n = w * h, light = 0, dark = 0, total = 0, i, l, lum = new Float32Array(n);
    for (i = 0; i < n; i++) {
      l = 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
      lum[i] = l; total += l;
      if (l >= 171) light++; else if (l < 85) dark++;
    }
    var zones = [Math.round(light / n * 100), 0, Math.round(dark / n * 100)];
    zones[1] = 100 - zones[0] - zones[2];
    var pal = fpQuantize(d, n, 5), role = [0, 1, -1], best = -1;
    for (i = 2; i < pal.length; i++) { var ch = fpChroma(pal[i][0]); if (ch > best) { best = ch; role[2] = i; } }
    if (best < 0.14) role[2] = -1;                           // 没有明显鲜艳的颜色就不算点缀色
    var hue = fpHsv(pal[0][0])[1] >= 0.14 ? fpHsv(pal[0][0])[0] : pal[1] && fpHsv(pal[1][0])[1] >= 0.14 ? fpHsv(pal[1][0])[0] : -1;
    return ["", "", "你的照片", "", zones, pal, role, hue < 0 ? -1 : Math.min(359, Math.round(hue)), Math.round(total / n / 255 * 100)];
  };

  /* ── 给我的照片体检:拖进来或选一张,只在浏览器里算,不上传 ── */
  function initCheckup(sig) {
    var rootEl = $("[data-ck]");
    if (!rootEl || !fpRows) return;
    try {
      var drop = $("[data-ck-drop]", rootEl), file = $("[data-ck-file]", rootEl), res = $("[data-ck-result]", rootEl);
      var tryBtn = $("[data-ck-try]", rootEl), again = $("[data-ck-again]", rootEl), saveBtn = $("[data-ck-save]", rootEl);
      var img = $("[data-ck-img]", rootEl), strip = $("[data-ck-strip]", rootEl), cap = $("[data-ck-cap]", rootEl), msg = $("[data-ck-msg]", rootEl);
      var marks = { pal: $("[data-ck-pal]", rootEl), roles: $("[data-ck-roles]", rootEl), bar: $("[data-ck-bar]", rootEl), ver: $("[data-ck-verdict]", rootEl) };
      var cv = null, row = null, url = null, seq = 0, demoIdx = -1;
      var say = function (t) { msg.textContent = t || ""; };
      var unload = function () { if (url) { URL.revokeObjectURL(url); url = null; } };
      var reveal = function (r, label) {
        row = r;
        drop.hidden = tryBtn.hidden = true;
        res.hidden = false;                                  // 先显示再画:藏着的时候量不出色块的宽度
        strip.src = img.src; strip.alt = "";
        cap.textContent = label;
        img.classList.remove("is-loading");
        fpRenderMarks(marks, r);
        say("");
      };
      var analyze = function () {
        var w = 160, h = Math.max(1, Math.round(160 * img.naturalHeight / img.naturalWidth));
        if (!cv) cv = document.createElement("canvas");
        cv.width = w; cv.height = h;
        var c = cv.getContext("2d", { willReadFrequently: true });
        c.imageSmoothingQuality = "high";                    // 缩到 160px 宽:用高质量的缩小算法,细密的纹理不会缩成噪点
        c.drawImage(img, 0, 0, w, h);
        return fpAnalyze(c.getImageData(0, 0, w, h).data, w, h);
      };
      var take = function (f) {
        if (!f) return;
        if (!/^image\//.test(f.type)) { say("这不是图片文件，换一张 JPG、PNG 或 WebP 试试。"); return; }
        unload();
        var n = ++seq;
        demoIdx = -1;
        img.classList.add("is-loading");
        img.removeAttribute("srcset"); img.removeAttribute("sizes");
        say("正在读取…");
        img.onload = function () {
          if (n !== seq) return;
          var r;
          try { r = analyze(); } catch (err) { img.classList.remove("is-loading"); say("这张图读不出来，换一张 JPG、PNG 或 WebP 试试。"); return; }
          reveal(r, "你的照片");
        };
        img.onerror = function () {
          if (n !== seq) return;
          img.classList.remove("is-loading");
          say("这个文件读不出来。部分手机默认拍的 HEIC / HEIF 照片浏览器打不开，先转成 JPG 再试。");
        };
        img.src = url = URL.createObjectURL(f);
      };
      var demo = function () {
        var i = Math.floor(Math.random() * fpRows.length), r = fpRows[i], n = ++seq;
        unload();
        demoIdx = i;
        img.classList.add("is-loading");
        say("正在读取…");
        fpLoadPhoto(r[0], "(max-width: 900px) 92vw, 540px", function (src, set) {
          if (n !== seq) return;
          img.classList.remove("is-loading");
          if (!src) { say("这张作品暂时读不出来，再点一次试试。"); return; }
          img.srcset = set; img.sizes = "(max-width: 900px) 92vw, 540px"; img.src = src;
          img.alt = fpCells[i].getAttribute("data-alt") || "";
          reveal(r, "站内作品 " + fpTitle(r));
        });
      };
      file.addEventListener("change", function () { take(file.files[0]); file.value = ""; }, { signal: sig });
      ["dragenter", "dragover"].forEach(function (t) {
        drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add("is-over"); }, { signal: sig });
      });
      ["dragleave", "dragend"].forEach(function (t) { drop.addEventListener(t, function () { drop.classList.remove("is-over"); }, { signal: sig }); });
      drop.addEventListener("drop", function (e) {
        e.preventDefault();
        drop.classList.remove("is-over");
        if (e.dataTransfer && e.dataTransfer.files) take(e.dataTransfer.files[0]);
      }, { signal: sig });
      tryBtn.addEventListener("click", demo, { signal: sig });
      again.addEventListener("click", function () {
        seq++;
        unload();
        row = null; demoIdx = -1;
        img.removeAttribute("src"); img.removeAttribute("srcset"); strip.removeAttribute("src");
        res.hidden = true;
        drop.hidden = tryBtn.hidden = false;
        say("");
      }, { signal: sig });
      saveBtn.addEventListener("click", function () {
        if (!row || !img.naturalWidth || saveBtn.disabled) return;
        var btn = this, cell = demoIdx >= 0 ? fpCells[demoIdx] : null;
        btn.disabled = true;
        setTimeout(function () {                              // 先让按钮状态画出来
          var c = document.createElement("canvas");
          fpCard(c, img, row, cell
            ? { date: cell.getAttribute("data-date") || "", model: cell.getAttribute("data-model") || "" }
            : { foot: "照片指纹 · 由 nanping.kdns.fr 的页面在你的浏览器里生成，照片没有上传" });
          c.toBlob(function (blob) {
            btn.disabled = false;
            if (blob) saveBlob(blob, "nanping-fingerprint-" + (cell ? row[1] : "mine") + ".jpg");
          }, "image/jpeg", 0.92);
        }, 30);
      }, { signal: sig });
      sig.addEventListener("abort", unload);
    } catch (e) { console.error("[site] checkup", e); }
  }

  /* ================= 电影感调色台 =================
     调色在像素上现算(预览和下载走同一段代码,所见即所得):
     白平衡 → 曲线(抬暗部 / 对比 / 压高光)→ 青橙分离 → 饱和 → 暗角 → 颗粒 → 画幅黑边 */
  var GR_PRESETS = {
    flat: { temp: 0, lut: 0, lift: 0, shoulder: 0, contrast: 100, sat: 100, grain: 0, vig: 0 },
    cine: { temp: 6, lut: 45, lift: 8, shoulder: 45, contrast: 104, sat: 92, grain: 28, vig: 22 },
    teal: { temp: 0, lut: 90, lift: 4, shoulder: 30, contrast: 108, sat: 105, grain: 15, vig: 25 },
    warm: { temp: 35, lut: 25, lift: 5, shoulder: 35, contrast: 100, sat: 100, grain: 12, vig: 12 },
    mono: { temp: 0, lut: 0, lift: 6, shoulder: 40, contrast: 116, sat: 0, grain: 45, vig: 20 }
  };
  var GR_UNITS = { lut: "%", sat: "%" }, GR_START_SLUG = "lake-mirror";
  var grNoise = function (x, y, seed) {                      // 整数哈希 → -1..1,同一张图同一位置每次都一样(颗粒不闪)
    var h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 8) / 8388608 - 1;
  };
  var grProcess = function (s, w, h, p, scale, seed) {
    var o = new Uint8ClampedArray(w * h * 4);
    var lift = p.lift * 0.008, con = p.contrast / 100, sho = p.shoulder / 100 * 0.18;
    var tr = p.temp * 0.2, tg = p.temp * 0.04, tb = -p.temp * 0.2;
    var lutK = p.lut / 100 * 46, sat = p.sat / 100, vig = p.vig / 100 * 0.7;
    var amp = p.grain * 0.5 * scale, bs = Math.max(1, Math.round(w / 700));      // 颗粒:中间调最明显;图越大颗粒越细,幅度按比例补回来
    var tR = new Uint8ClampedArray(256), tG = new Uint8ClampedArray(256), tB = new Uint8ClampedArray(256), v, x;
    for (v = 0; v < 256; v++) {
      x = v / 255;
      x = lift + x * (1 - lift);                             // 抬暗部:黑位落到 lift,白点不动
      x = (x - 0.5) * con + 0.5;                             // 对比
      x = x * (1 - sho * x * x * x * x) * 255;               // 压高光:越接近白压得越多(胶片的“肩部”)
      tR[v] = x + tr; tG[v] = x + tg; tB[v] = x + tb;        // 白平衡:暖 = 加红减蓝
    }
    var cx = w / 2, cy = h / 2, nx = 1 / cx, ny = 1 / cy, i4, r, g, b, l, dd, f, k, dx, d2;
    for (var y = 0; y < h; y++) {
      var dy = (y - cy) * ny;
      for (var xx = 0; xx < w; xx++) {
        i4 = (y * w + xx) * 4;
        r = tR[s[i4]]; g = tG[s[i4 + 1]]; b = tB[s[i4 + 2]];
        l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        dd = (l / 255 - 0.5) * lutK;                         // 青橙分离:暗处为负 → 偏青;亮处为正 → 偏暖
        r += dd; b -= dd; g += dd * 0.18;
        l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat;
        if (vig) { dx = (xx - cx) * nx; d2 = (dx * dx + dy * dy) * 0.5; f = 1 - vig * d2 * d2; r *= f; g *= f; b *= f; }
        if (amp) { k = grNoise((xx / bs) | 0, (y / bs) | 0, seed) * amp * (0.2 + 3.2 * (l / 255) * (1 - l / 255)); r += k; g += k; b += k; }
        o[i4] = r; o[i4 + 1] = g; o[i4 + 2] = b; o[i4 + 3] = 255;
      }
    }
    return o;
  };
  function initGrader(sig) {
    var rootEl = $("[data-gr]");
    if (!rootEl || !fpRows) return;
    try {
      var frame = $("[data-gr-frame]", rootEl), cv = $("[data-gr-canvas]", rootEl), orig = $("[data-gr-img]", rootEl);
      var pick = $("[data-gr-pick]", rootEl), saveBtn = $("[data-gr-save]", rootEl);
      var inputs = {}, outs = {}, params = {}, cache = {};
      var cur = -1, ratio = 0, seed = 1, raf = 0, idle = 0, hq = false, started = false, io = null;
      var slugs = fpRows.map(function (r) { return r[0]; });

      /* 作品选择条:81 个小圆点,横向滚动 */
      pick.innerHTML = fpRows.map(function (r, i) {
        return '<button type="button" data-i="' + i + '" aria-label="换成 ' + r[1] + " " + r[2] + (r[3] ? " " + r[3] : "") + '" aria-pressed="false">'
          + '<img src="' + thumb(r[0], 64) + '" alt="" loading="lazy" decoding="async"></button>';
      }).join("");
      var picks = $$("[data-i]", pick);
      fadeImgs(pick, sig);

      var source = function (im, w) {                         // 把 1400 档缩到 w 宽并取出像素;同一张图同一宽度只取一次
        var key = w + "";
        if (!cache[key]) {
          var h = Math.max(1, Math.round(w * im.naturalHeight / im.naturalWidth)), c = document.createElement("canvas");
          c.width = w; c.height = h;
          var g = c.getContext("2d", { willReadFrequently: true });
          g.drawImage(im, 0, 0, w, h);
          cache[key] = { d: g.getImageData(0, 0, w, h).data, w: w, h: h };
        }
        return cache[key];
      };
      var paint = function (canvas, src, out) {
        canvas.width = src.w; canvas.height = src.h;
        canvas.getContext("2d").putImageData(new ImageData(out, src.w, src.h), 0, 0);
      };
      var crop = function (src, a) {                            // 按画幅居中裁,和原片层 object-fit: cover 的取法一致
        var w = src.w, h = src.h, ch = Math.max(1, Math.min(h, Math.round(w / a))), cw = Math.max(1, Math.min(w, Math.round(h * a)));
        if (ch === h && cw === w) return src;
        var y0 = (h - ch) >> 1, x0 = (w - cw) >> 1, d = new Uint8ClampedArray(cw * ch * 4);
        for (var y = 0; y < ch; y++) d.set(src.d.subarray(((y + y0) * w + x0) * 4, ((y + y0) * w + x0 + cw) * 4), y * cw * 4);
        return { d: d, w: cw, h: ch };
      };
      var stage = frame.parentNode;
      var run = function () {
        raf = 0;
        if (cur < 0) return;
        var i = cur;
        fpLoadBig(slugs[i], function (im) {                   // 1400 档:已加载过就直接回调
          if (!im || i !== cur) return;
          var a = ratio || im.naturalWidth / im.naturalHeight;   // 画框的宽高比:没选画幅就是原图的
          /* 画框按这个比例定宽:最宽到栏宽,最高到视口的 70%;画布、原片层、滑杆都贴着这个框 */
          frame.style.width = Math.round(Math.min(stage.clientWidth, Math.min(window.innerHeight * 0.7, 780) * a)) + "px";
          var cssW = frame.clientWidth, dpr = Math.min(window.devicePixelRatio || 1, 2);
          var w = hq ? Math.min(1400, Math.max(640, Math.round(cssW * dpr))) : Math.max(160, Math.min(640, Math.round(cssW)));
          var src = crop(source(im, w), a);
          paint(cv, src, grProcess(src.d, src.w, src.h, params, src.w / 800, seed));
        });
      };
      /* 拖动时先出 640 宽的快速预览,停手 180ms 后再出高清 */
      var kick = function (fine) {
        if (!started) return;
        hq = !!fine;
        clearTimeout(idle);
        if (!fine) idle = setTimeout(function () { kick(true); }, 180);
        if (!raf) raf = requestAnimationFrame(run);
      };
      var select = function (i) {
        cur = Math.max(0, Math.min(fpRows.length - 1, i));
        seed = 1 + Math.floor(Math.random() * 1e9);
        cache = {};
        picks.forEach(function (b, k) {
          b.classList.toggle("is-active", k === cur);
          b.setAttribute("aria-pressed", k === cur ? "true" : "false");
        });
        pick.scrollLeft = Math.max(0, picks[cur].offsetLeft - pick.clientWidth / 2);
        orig.src = photoSrc(slugs[cur], 1400);
        kick(false);
      };
      var setPreset = function (name) {
        $$("[data-gr-preset]", rootEl).forEach(function (b) {
          var on = b.getAttribute("data-gr-preset") === name;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
      };
      var applyPreset = function (name) {
        var p = GR_PRESETS[name];
        if (!p) return;
        for (var k in p) { inputs[k].value = p[k]; params[k] = p[k]; outs[k].textContent = p[k] + (GR_UNITS[k] || ""); }
        setPreset(name);
        kick(false);
      };
      $$("[data-gr-k]", rootEl).forEach(function (inp) {
        var key = inp.getAttribute("data-gr-k");
        inputs[key] = inp; outs[key] = $("[data-gr-out='" + key + "']", rootEl);
        params[key] = +inp.value;
        inp.addEventListener("input", function () {
          params[key] = +inp.value;
          outs[key].textContent = inp.value + (GR_UNITS[key] || "");
          setPreset(null);
          kick(false);
        }, { signal: sig });
      });
      $("[data-gr-presets]", rootEl).addEventListener("click", function (e) {
        var b = e.target.closest("[data-gr-preset]");
        if (b) applyPreset(b.getAttribute("data-gr-preset"));
      }, { signal: sig });
      $("[data-gr-presets]", rootEl).classList.add("is-ready");
      $$("[data-gr-ratio]", rootEl).forEach(function (b) {
        b.addEventListener("click", function () {
          ratio = +b.getAttribute("data-gr-ratio");
          $$("[data-gr-ratio]", rootEl).forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
          kick(true);
        }, { signal: sig });
      });
      $("[data-gr-rand]", rootEl).addEventListener("click", function () {
        var i = cur;
        while (i === cur) i = Math.floor(Math.random() * fpRows.length);
        select(i);
      }, { signal: sig });
      pick.addEventListener("click", function (e) {
        var b = e.target.closest("[data-i]");
        if (b) select(+b.getAttribute("data-i"));
      }, { signal: sig });
      bindWipe(frame, sig);
      saveBtn.addEventListener("click", function () {
        if (cur < 0 || saveBtn.disabled) return;
        var btn = this, i = cur, p = params, sd = seed, rt = ratio;
        btn.disabled = true;
        fpLoadBig(slugs[i], function (im) {
          btn.disabled = false;
          if (!im) return;
          var src = crop(source(im, 1400), ratio || im.naturalWidth / im.naturalHeight), c = document.createElement("canvas");
          paint(c, src, grProcess(src.d, src.w, src.h, p, src.w / 800, sd));
          c.toBlob(function (blob) { if (blob) saveBlob(blob, "nanping-grade-" + fpRows[i][1] + ".jpg"); }, "image/jpeg", 0.92);
        });
      }, { signal: sig });

      /* 快滚到这一块时才开始加载和计算(它在页面很靠后的位置) */
      var start = function () { if (started) return; started = true; applyPreset("cine"); select(Math.max(0, slugs.indexOf(GR_START_SLUG))); };
      if ("IntersectionObserver" in window) {
        io = new IntersectionObserver(function (entries) { entries.forEach(function (en) { if (en.isIntersecting) { start(); io.disconnect(); } }); }, { rootMargin: "900px 0px" });
        io.observe(rootEl);
      } else start();
      sig.addEventListener("abort", function () { cancelAnimationFrame(raf); clearTimeout(idle); if (io) io.disconnect(); });
      window.addEventListener("resize", function () { cache = {}; kick(true); }, { passive: true, signal: sig });
    } catch (e) { console.error("[site] grader", e); }
  }

  /* 图片加载完淡入(模糊占位在容器背景上;JS 不可用时图片直接显示) */
  function initImgFade(sig) {
    fadeImgs(document, sig);
  }

  /* 明信片工作室:代码在 postcards.js(比较大),只有那一页才加载;软导航进来时 <main> 换了、脚本没重载,
     所以入口挂在这里,看到 [data-studio] 再把脚本插进来。脚本地址带内容版本号,写在 data-js 上 */
  var studioJs = null;
  function initStudio(sig) {
    var root = $("[data-studio]");
    if (!root) return;
    var start = function () { if (window.NPStudio && root.isConnected && !sig.aborted) window.NPStudio(root, sig); };
    if (window.NPStudio) { start(); return; }
    if (!studioJs) {
      studioJs = new Promise(function (resolve, reject) {
        var s = document.createElement("script");
        s.src = root.getAttribute("data-js") || "/assets/postcards.js";
        s.async = true;
        s.onload = function () { resolve(); };
        s.onerror = function () { studioJs = null; reject(new Error("postcards.js 加载失败")); };
        document.head.appendChild(s);
      });
    }
    studioJs.then(start).catch(function (e) {
      console.error("[site] studio", e);
      var n = $("[data-st-fail]", root);
      if (n) n.hidden = false;
    });
  }

  function initPage() {
    teardownPage();
    pageCtl = new AbortController();
    var sig = pageCtl.signal;
    initImgFade(sig);
    initPortfolio(sig);
    initLightbox(sig);
    initRecipeTools(sig);
    initFingerprint(sig);      /* 先于下面四个:它们借用作品指纹的数据行和色带格 */
    initColormap(sig);
    initWall(sig);
    initCheckup(sig);
    initGrader(sig);
    initStudio(sig);           /* 明信片工作室:只有 /postcards 页有 [data-studio] */
    initVideos();
    initForm(sig);
    bindFullPlayer(sig);
    initMotion(sig);
    syncToTop();                 /* 软导航后滚动位置归零,按钮状态跟着变 */
  }

  /* ================= 软导航:正在播放时点站内链接不整页刷新,音乐不断 ================= */
  var softNav = function (url, push) {
    fetch(url).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.text();
    }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, "text/html");
      var main = $("main"), next = doc.querySelector("main");
      if (!main || !next) { location.href = url; return; }
      teardownPage();
      main.replaceWith(next);
      document.title = doc.title;
      [["meta[name='description']", "content"], ["link[rel='canonical']", "href"], ["meta[property='og:image']", "content"], ["meta[property='og:url']", "content"]].forEach(function (pair) {
        var from = doc.querySelector(pair[0]), to = $(pair[0]);
        if (from && to) to.setAttribute(pair[1], from.getAttribute(pair[1]) || "");
      });
      var path = new URL(url, location.origin).pathname;
      $$(".nav__links a").forEach(function (a) {
        if (a.getAttribute("href") === path) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
      });
      if (push) history.pushState({ soft: true }, "", url);
      if (lenis) lenis.scrollTo(0, { immediate: true }); else window.scrollTo(0, 0);
      initPage();
      onScroll();
      /* 新内容的图片加载完再刷新一次触发点 */
      var pending = $$("img", $("main") || document).filter(function (i) { return !i.complete; });
      if (!pending.length) { if (window.ScrollTrigger) ScrollTrigger.refresh(); return; }
      var left = pending.length;
      var done = function () { if (--left <= 0 && window.ScrollTrigger) ScrollTrigger.refresh(); };
      pending.forEach(function (i) { i.addEventListener("load", done, { once: true }); i.addEventListener("error", done, { once: true }); });
    }).catch(function () { location.href = url; });
  };

  document.addEventListener("click", function (e) {
    if (!audio || audio.paused) return;                        /* 没在放音乐就走正常跳转 */
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    if (a.target === "_blank" || a.hasAttribute("download") || a.hasAttribute("data-lb")) return;
    var url = a.href;
    if (!url || url.indexOf(location.origin) !== 0) return;    /* 外链照常打开 */
    if (url.split("#")[0] === location.href.split("#")[0]) return;
    if (/\.(pdf|zip|mp3|mp4|jpg|jpeg|png|webp|svg|gif)$/i.test(url)) return;
    e.preventDefault();
    softNav(url, true);
  });

  window.addEventListener("popstate", function () {
    if (audio && !audio.paused) softNav(location.href, false); else location.reload();
  });

  /* ================= 启动 ================= */
  /* 给按需加载的页面脚本用的几个小工具(postcards.js),不在全局散落别的变量 */
  window.NP = { saveBlob: saveBlob, photoSrc: photoSrc, thumb: thumb, isSmall: isSmall };
  initPage();
  fetch("/music/music.json").then(function (r) { return r.json(); }).then(function (data) {
    if (!Array.isArray(data) || !data.length) { music.hidden = true; return; }
    tracks = data;
    initMini();
    bindFullPlayer(pageCtl ? pageCtl.signal : undefined);
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem("site-music-state") || "null"); } catch (e) {}
    var idx = saved ? tracks.map(function (t) { return t.file; }).indexOf(saved.file) : -1;
    load(idx >= 0 ? idx : 0, false, idx >= 0 ? Number(saved.time) || 0 : 0);
  }).catch(function () { music.hidden = true; });
})();
