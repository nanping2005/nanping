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
    $$("[data-wipe]").forEach(function (w) {
      var r = $("[data-wipe-range]", w);
      if (!r) return;
      var sync = function () {
        /* 滑块宽 28px:分界线跟着滑块中心走,而不是直接跟着取值走 */
        var t = Math.min(28, w.clientWidth);
        w.style.setProperty("--x", ((r.value / 100 * (w.clientWidth - t) + t / 2) / w.clientWidth * 100) + "%");
      };
      r.addEventListener("input", sync, { signal: sig });
      sync();
    });
  }

  /* ================= 作品指纹(电影感页):每张作品压成一条色带,可重排;下面是单张的取色与亮度三分 =================
     行格式见 build_pages.py 的 fp_rows();色相分档表 FP_HUES 与描述句 fpVerdict 和那边的 Python 是同一段逻辑,改要一起改。 */
  var FP_HUES = [[345, 360, "红"], [0, 15, "红"], [15, 45, "橙"], [45, 70, "黄"], [70, 165, "绿"], [165, 195, "青"], [195, 255, "蓝"], [255, 300, "紫"], [300, 345, "品红"]];
  var FP_ROLES = ["主色", "辅助色", "点缀色"], FP_ZONES = [["l", "亮部"], ["m", "中间调"], ["d", "暗部"]];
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
  var FP_W = 1600, FP_H = 1900, fpCv = null, fpBig = {};
  var fpLoadBig = function (slug, cb) {
    if (fpBig[slug]) { cb(fpBig[slug]); return; }
    var im = new Image();
    im.onload = function () { fpBig[slug] = im; cb(im); };
    im.onerror = function () { cb(null); };
    im.src = "/img/p/" + slug + "-1400.webp";
  };
  /* 指纹卡:照片 + 它压成的细条 + 取色 + 亮度三分,浅色纸底,固定 1600×1900 */
  var fpCard = function (cv, img, r, meta) {
    var ctx = cv.getContext("2d"), W = FP_W, H = FP_H, m = 80, bw = W - 2 * m, x, y, i, f;
    var fills = ["#ddd5c8", "#8f877d", "#2a2622"], names = ["亮部", "中间调", "暗部"];
    var ink = "#1b1916", ink2 = "#5d574f", ink3 = "#9a938a";
    cv.width = W; cv.height = H;
    ctx.fillStyle = "#f6f3ee"; ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillStyle = ink; ctx.font = "400 66px " + PC_SERIF; ctx.fillText("作品指纹", m, 140);
    ctx.fillStyle = ink3; ctx.font = "400 24px " + PC_SANS; ctx.fillText("FILM FINGERPRINT · NANPING", m, 186);
    ctx.textAlign = "right";
    ctx.fillStyle = ink; ctx.font = "400 34px " + PC_SANS; ctx.fillText("No." + r[1] + "  " + r[2], W - m, 140);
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
    ctx.textAlign = "center";
    ctx.fillText("楠萍 · 风光 / 航拍 · 广东肇庆 · nanping.kdns.fr", W / 2, H - 70);
  };
  function initFingerprint(sig) {
    var rootEl = $("[data-fp]");
    if (!rootEl) return;
    try {
      var strip = $("[data-fp-strip]", rootEl), dataEl = $("#fp-data");
      var rows = dataEl ? JSON.parse(dataEl.textContent) : [];
      var cells = strip ? $$("[data-fp-cell]", strip) : [];
      if (!strip || !rows.length || rows.length !== cells.length) return;
      var cats = (strip.getAttribute("data-fp-cats") || "").split("|");
      var fpImg = $("[data-fp-img]", rootEl), fpNum = $("[data-fp-num]", rootEl), fpCap = $("[data-fp-cap]", rootEl);
      var fpPal = $("[data-fp-pal]", rootEl), fpRoles = $("[data-fp-roles]", rootEl);
      var fpBar = $("[data-fp-bar]", rootEl), fpVer = $("[data-fp-verdict]", rootEl);
      var legend = $("[data-fp-legend]", rootEl), tools = $("[data-fp-sort]", rootEl);
      var pad = function (n) { return (n < 10 ? "0" : "") + n; };
      var cur = 0, seq = 0;

      /* 换到第 i 张:文字立刻换,图片等新图加载完再淡入(没换过图就不动它) */
      var show = function (i) {
        i = Math.max(0, Math.min(rows.length - 1, i));
        cur = i;
        var r = rows[i], n = ++seq;
        if (fpImg.getAttribute("data-slug") !== r[0]) {
          fpImg.classList.add("is-loading");
          var next = new Image(), set = "/img/p/" + r[0] + "-800.webp 800w, /img/p/" + r[0] + "-1400.webp 1400w";
          next.onload = function () {
            if (n !== seq) return;
            fpImg.srcset = set;
            fpImg.src = next.currentSrc || next.src;
            fpImg.alt = cells[i].getAttribute("data-alt") || "";
            fpImg.setAttribute("data-slug", r[0]);
            fpImg.classList.remove("is-loading");
          };
          next.onerror = function () { if (n === seq) fpImg.classList.remove("is-loading"); };
          next.srcset = set; next.sizes = fpImg.sizes;
          next.src = "/img/p/" + r[0] + "-800.webp";
        }
        fpNum.textContent = r[1];
        fpCap.textContent = r[2] + (r[3] ? " · " + r[3] : "");
        fpPal.innerHTML = r[5].map(function (c) { return '<i style="flex:' + c[1] + ' 1 0;background:' + c[0] + '"></i>'; }).join("");
        fpRoles.innerHTML = r[6].map(function (k, j) {
          return k < 0 ? "<li>" + FP_ROLES[j] + "：没有明显的点缀色</li>"
            : "<li><i style=\"background:" + r[5][k][0] + "\"></i>" + FP_ROLES[j] + " <code>" + r[5][k][0] + "</code></li>";
        }).join("");
        fpBar.innerHTML = r[4].map(function (v, j) {
          return '<i class="fp__z fp__z--' + FP_ZONES[j][0] + '" style="width:' + v + '%">' + FP_ZONES[j][1] + " " + v + "%</i>";
        }).join("");
        /* 窄色块里放不下“亮部 9%”就只留百分比,再放不下就不写(顺序固定:亮 → 中 → 暗) */
        Array.prototype.forEach.call(fpBar.children, function (el) {
          if (el.scrollWidth > el.clientWidth) el.textContent = el.textContent.replace(/^[^ ]+ /, "");
          if (el.scrollWidth > el.clientWidth) el.textContent = "";
        });
        fpVer.textContent = fpVerdict(r);
      };

      /* 重排色带:只改 DOM 顺序,灯箱的上一张 / 下一张跟着这个顺序走 */
      var hueOf = function (k) { return rows[k][7] < 0 ? 999 : rows[k][7]; };
      var order = {
        index: function (a, b) { return a - b; },
        cat: function (a, b) { return cats.indexOf(rows[a][2]) - cats.indexOf(rows[b][2]) || a - b; },
        hue: function (a, b) { return hueOf(a) - hueOf(b) || rows[a][8] - rows[b][8]; },
        lum: function (a, b) { return rows[a][8] - rows[b][8]; }
      };
      var legends = { hue: "按色相角排:红 → 橙 → 黄 → 绿 → 青 → 蓝 → 紫 → 品红 → 中性色", lum: "由暗到亮" };
      var applySort = function (mode) {
        if (!order[mode]) return;
        var state = hasFlip && !reduce.matches && window.Flip ? Flip.getState(cells) : null;
        cells.map(function (_, k) { return k; }).sort(order[mode]).forEach(function (k) { strip.appendChild(cells[k]); });
        $$("button[data-fp-sort]", rootEl).forEach(function (b) {
          var on = b.getAttribute("data-fp-sort") === mode;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
        if (legend) {
          if (mode === "index") legend.textContent = "01 — " + pad(rows.length) + " · 与作品集编号一致";
          else if (mode === "cat") legend.textContent = cats.filter(function (c) {
            return rows.some(function (r) { return r[2] === c; });
          }).map(function (c) { return c + " " + rows.filter(function (r) { return r[2] === c; }).length; }).join(" · ");
          else legend.textContent = legends[mode];
        }
        if (state) { try { Flip.from(state, { targets: cells, duration: .7, ease: "power3.inOut", simple: true }); } catch (e) {} }
      };
      if (tools) {
        tools.addEventListener("click", function (e) {
          var b = e.target.closest("button[data-fp-sort]");
          if (b) applySort(b.getAttribute("data-fp-sort"));
        }, { signal: sig });
        tools.classList.add("is-ready");
      }

      /* 色带上的操作:鼠标 = 悬停出预览、停一下下面的体检就换成这张、点一下看大图;
         触屏一格只有几像素宽,点不准,点一下只换到下面的体检,看大图用面板里的按钮 */
      var coarse = window.matchMedia("(pointer: coarse)").matches, tipImg, tipCap, rest = 0;
      var hide = function () { clearTimeout(rest); if (fpTip) fpTip.classList.remove("is-on"); };
      if (!coarse) {
        fpTip = document.createElement("div");
        fpTip.className = "fp__tip";
        fpTip.setAttribute("aria-hidden", "true");
        fpTip.innerHTML = "<img alt=\"\"><span></span>";
        document.body.appendChild(fpTip);
        tipImg = $("img", fpTip); tipCap = $("span", fpTip);
        window.addEventListener("scroll", hide, { passive: true, signal: sig });
      }
      strip.addEventListener("pointermove", function (e) {
        if (e.pointerType !== "mouse" || !fpTip) return;
        var a = e.target.closest("[data-fp-cell]");
        if (!a) { hide(); return; }
        var i = +a.getAttribute("data-i"), r = rows[i];
        if (fpTip.getAttribute("data-i") !== String(i)) {
          fpTip.setAttribute("data-i", String(i));
          tipImg.srcset = "/img/p/" + r[0] + "-800.webp 800w, /img/p/" + r[0] + "-1400.webp 1400w";   /* 与体检面板同一档,命中同一个缓存 */
          tipImg.sizes = "280px";
          tipImg.src = "/img/p/" + r[0] + "-800.webp";
          tipCap.textContent = r[1] + " · " + r[2] + (r[3] ? " · " + r[3] : "");
        }
        var w = fpTip.offsetWidth, h = fpTip.offsetHeight;
        var x = Math.max(12, Math.min(e.clientX - w / 2, document.documentElement.clientWidth - w - 12));
        var y = e.clientY - h - 22 < 12 ? e.clientY + 24 : e.clientY - h - 22;
        fpTip.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
        fpTip.classList.add("is-on");
        clearTimeout(rest);
        rest = setTimeout(function () { show(i); }, 160);
      }, { signal: sig });
      strip.addEventListener("pointerleave", hide, { signal: sig });
      strip.addEventListener("click", function (e) {
        var a = e.target.closest("[data-fp-cell]");
        if (!a) return;
        show(+a.getAttribute("data-i"));
        if (!coarse) return;
        e.preventDefault();
        e.stopPropagation();
      }, { signal: sig });

      var step = function (d) { show((cur + d + rows.length) % rows.length); };
      $("[data-fp-prev]", rootEl).addEventListener("click", function () { step(-1); }, { signal: sig });
      $("[data-fp-next]", rootEl).addEventListener("click", function () { step(1); }, { signal: sig });
      $("[data-fp-rand]", rootEl).addEventListener("click", function () {
        var i = cur;
        while (i === cur) i = Math.floor(Math.random() * rows.length);
        show(i);
      }, { signal: sig });
      $("[data-fp-open]", rootEl).addEventListener("click", function () { if (lbOpenHook) lbOpenHook(cells[cur]); }, { signal: sig });
      $("[data-fp-save]", rootEl).addEventListener("click", function () {
        var r = rows[cur], cell = cells[cur], btn = this;
        if (btn.disabled) return;
        btn.disabled = true;
        fpLoadBig(r[0], function (img) {
          btn.disabled = false;
          if (!img) return;
          if (!fpCv) fpCv = document.createElement("canvas");
          fpCard(fpCv, img, r, { date: cell.getAttribute("data-date") || "", model: cell.getAttribute("data-model") || "" });
          fpCv.toBlob(function (blob) {
            if (!blob) return;
            var a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = "nanping-fingerprint-" + r[1] + ".jpg";
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
          }, "image/jpeg", 0.92);
        });
      }, { signal: sig });
    } catch (e) { console.error("[site] fingerprint", e); }
  }

  /* 图片加载完淡入(模糊占位在容器背景上;JS 不可用时图片直接显示) */
  function initImgFade(sig) {
    $$("img[loading='lazy']").forEach(function (im) {
      if (im.complete) { im.classList.add("is-loaded"); return; }
      im.addEventListener("load", function () { im.classList.add("is-loaded"); }, { once: true, signal: sig });
      im.addEventListener("error", function () { im.classList.add("is-loaded"); }, { once: true, signal: sig });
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
    initFingerprint(sig);
    initVideos();
    initForm(sig);
    bindFullPlayer(sig);
    initMotion(sig);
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
