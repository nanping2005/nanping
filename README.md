<div align="center">

<img src="web/img/favicon.svg" width="56" alt="楠萍" />

# 楠萍 · 个人网站

**风光 × 航拍 · 广东肇庆**

> 我有创作出一堆垃圾的权利。

[![在线访问](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E8%AE%BF%E9%97%AE-nanping.kdns.fr-F38020?logo=cloudflarepages&logoColor=white)](https://nanping.kdns.fr)
![站点状态](https://img.shields.io/website?url=https%3A%2F%2Fnanping.kdns.fr&up_message=%E5%9C%A8%E7%BA%BF&down_message=%E7%A6%BB%E7%BA%BF&label=%E7%AB%99%E7%82%B9%E7%8A%B6%E6%80%81)
![构建](https://img.shields.io/badge/%E6%9E%84%E5%BB%BA-%E9%9B%B6%E4%BE%9D%E8%B5%96-2f6f4f)
![页面](https://img.shields.io/badge/%E9%A1%B5%E9%9D%A2-11%20%E4%B8%AA-1b1916)
![作品](https://img.shields.io/badge/%E4%BD%9C%E5%93%81-81%20%E5%BC%A0%20%C2%B7%205%20%E7%B1%BB-a8762f)
![GSAP](https://img.shields.io/badge/GSAP-3.13-0AE448?logo=gsap&logoColor=white)
![Python](https://img.shields.io/badge/%E9%A1%B5%E9%9D%A2%E7%94%9F%E6%88%90-Python-3776AB?logo=python&logoColor=white)

<img src="docs/screenshots/home-hero.jpg" alt="首页首屏:金象山暮色航拍" width="100%" />

</div>

一个摄影师的个人网站:作品、系列、关于、服务、电影感、明信片、器材与技巧,外加一个不挂在导航里的彩蛋页面。**纯静态、零构建、无框架**——克隆下来打开就能跑,发到任何静态托管上都行。

- **11 个页面、81 张作品**,每张三档 WebP,按屏幕尺寸自动选图
- **GSAP 驱动的动效,但克制**:入场只播一次,单个动效不超过 1.3 秒,系统开了「减少动态效果」就全部降级
- **浅色 / 深色双主题**,可以手动切换,也会跟着时间自动选
- **自带配乐播放器**,播放时在站内跳页,音乐不断
- 页面全部由 **Python 脚本生成**,照片管线、字体子集、sitemap、分享图一条命令重建

## ✨ 功能

| | |
|---|---|
| 🖼 **页内大图** | 点照片在页内看 2200px 大图:方向键翻页、Esc 关闭、右上角计数,底部显示拍摄日期与机型。还能把当前这张做成**明信片**(白边 / 胶片 / 邮票 / 拍立得四种样式,可下载) |
| 🗂 **分类与系列** | 作品集 81 张按 5 类筛选(Flip 布局动画),另有 5 个主题系列:雾与山、湖与倒影、城与夜、云与天、花与树 |
| 🎲 **手气不错** | 随机打开一张作品,快捷键 `R` |
| 🎞 **横向长廊** | 首页「地面 / 空中」对照长廊:桌面端钉住、随滚动横移,手机端原生横滑 |
| 🌗 **双主题** | 右上角一键切换并记住选择;没手动选过就按时间自动(18:00–6:00 深色)。快捷键 `D` |
| 🎧 **配乐** | 16 首曲目,歌词逐行跟随、可点击跳播;右下角悬浮迷你播放器。**播放中点站内链接不整页刷新,音乐不断。**快捷键 `M` |
| ✍️ **滚动叙事** | 首页自述逐词点亮,关于页三章整幅照片逐章揭开,电影感页分三幕 |
| 📮 **明信片与看片灯箱** | 把站内作品或自己的照片按 **12 种胶片模型**冲洗(135 / 半格 / XPan / 四种 120 画幅,带片边与齿孔),摆上看片灯箱,写句话、贴张邮票做成明信片:下载图片,或复制一条带着留言的链接。全程在浏览器里完成,不上传 |
| 🥚 **彩蛋** | 有一个不在导航里的隐藏页面,自己找入口 |
| ♿ **兜底** | `prefers-reduced-motion` 全降级;关掉 JS 也能看到完整内容;每张图带 20px 模糊占位,加载时不露白块 |

## 📸 页面一览

| 作品集 | 电影感 |
|---|---|
| <img src="docs/screenshots/portfolio-hero.jpg" alt="作品集首屏:山湖城江" /> | <img src="docs/screenshots/cinema-hero.jpg" alt="电影感首屏" /> |
| **关于** | **精选作品** |
| <img src="docs/screenshots/about-hero.jpg" alt="关于页首屏" /> | <img src="docs/screenshots/home-works.jpg" alt="首页精选作品" /> |

| 横向长廊 | 配乐播放器 |
|---|---|
| <img src="docs/screenshots/home-rail.jpg" alt="首页横向长廊" /> | <img src="docs/screenshots/portfolio-sound.jpg" alt="配乐播放器" /> |

| 浅色 | 深色 |
|---|---|
| <img src="docs/screenshots/portfolio-works.jpg" alt="浅色主题下的全部作品" /> | <img src="docs/screenshots/portfolio-works-dark.jpg" alt="深色主题下的全部作品" /> |

| 明信片:暗房工作台与看片灯箱 |
|---|
| <img src="docs/screenshots/postcards-studio.jpg" alt="明信片页:左边选照片、换胶片、定画幅,右边是摆着几条胶片的看片灯箱" /> |

<p align="center">
  <img src="docs/screenshots/m-home.jpg" alt="手机端首页" width="31%" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/m-portfolio.jpg" alt="手机端作品集" width="31%" />
</p>
<p align="center"><sub>手机端 390 × 844</sub></p>

## 🧱 技术实现

| 方面 | 做法 |
|---|---|
| **架构** | HTML + CSS + 原生 JS,无框架、无打包。`web/` 就是可以直接部署的成品 |
| **生成** | 11 个页面都由 `tools/` 里的 Python 脚本生成,共用同一套页面外壳,所以 SEO meta、og 分享图、sitemap 不会各页不一致 |
| **图片** | 原片 → 三档 WebP(800 / 1400 / 2200)→ `srcset` 按需加载;发布前剥离 EXIF;20px 模糊占位先顶上,真图加载完淡入 |
| **字体** | 拉丁用 TWKLausanne,中文标题用思源宋体(Noto Serif SC)子集,`unicode-range` 只接管汉字 |
| **动效** | GSAP 3.13(ScrollTrigger / SplitText / Flip)+ Lenis 平滑滚动,全部自托管;只动 `transform` 和 `opacity` |
| **主题** | 设计 token 化:`:root` 是浅色,`html[data-theme="dark"]` 是深色,切换只改一个属性 |
| **音频** | 全站只有一个 `<audio>`,放在 `<main>` 之外;播放中的站内跳转改成 fetch 后替换 `<main>`,所以音乐不断 |
| **依赖** | 运行时零外部请求:库、字体、图片、音乐全部同源 |
| **胶片模拟** | 明信片页的 12 张查找表由开源的 spektrafilm 光谱胶片模型预先算好(每张约 26 KB),页面在 CPU 上做三线性插值,不用 WebGL |

## 📂 目录结构

```text
.
├─ web/                        ← 可直接部署的站点
│  ├─ index.html …             ← 11 个页面(都是生成物,不要手改)
│  ├─ assets/                  ← site.css / site.js:设计系统与交互;postcards.js:明信片页
│  ├─ font/  vendor/           ← 字体、GSAP / Lenis(自托管)
│  ├─ film/                    ← 12 张胶片查找表(CC BY-SA 4.0,附许可原文与改动说明)
│  ├─ img/p/                   ← 81 张作品 × 三档 WebP,加模糊占位
│  ├─ img/…                    ← 分享图、剧照、封面、彩蛋页的照片
│  ├─ music/                   ← 曲目表、歌词、封面
│  └─ _headers  sitemap.xml  robots.txt
├─ tools/                      ← 生成、校验、部署脚本
└─ docs/screenshots/           ← 本 README 的配图
```

## 🚀 本地运行

需要 Python 3,脚本用到 Pillow:

```bash
python -I tools/serve.py 8765
# 打开 http://127.0.0.1:8765/
```

换任何静态服务器都可以。Pages 风格的干净链接(`/portfolio`)由 `serve.py` 和 Cloudflare Pages 支持;用别的服务器请访问 `/portfolio.html`。

> 仓库不含 mp3:配乐体积大且有版权,所以 `web/music/` 里只保留了曲目表、歌词和封面。需要时用 `python -I tools/get_music.py` 拉取。

## 🛠 内容管线

| 想改什么 | 改哪里 | 然后跑 |
|---|---|---|
| 页面文案 | `tools/build_pages.py`(作品集页在 `build_portfolio.py`,明信片页在 `build_postcards.py`,彩蛋页在 `build_rejects.py`) | `build_pages.py` → `build_font.py` → `verify.py` |
| 胶片查找表 | `tools/bake_film_luts.py`(需要 spektrafilm 运行时和 Python 3.13,不在仓库里) | 烤好后拷进 `web/film/` 和 `tools/film_luts.json`,再跑 `build_postcards.py` |
| 选片 / 分类 | `tools/build_photos.py` 的 `PHOTOS` 表 | `build_photos.py` → `build_lqip.py` → `build_portfolio.py` → `verify.py` |
| 样式 / 动效 | `web/assets/site.css`、`web/assets/site.js`(直接改) | `node --check web/assets/site.js` |
| 域名 | `tools/site_shell.py` 的 `SITE` | `build_sitemap.py`,并重新生成各页面 |
| 校验 | — | `python -I tools/verify.py`(隐私残留 / 外链 / 缺失资源) |

改了页面文字一定要重跑 `build_font.py`:中文字体是按用字裁剪的,新字不进子集就会退回系统字体。

## ☁️ 部署

站点托管在 Cloudflare Pages,直接上传 `web/`,不经过 Git:

```bash
npx wrangler pages deploy web --project-name=<项目名> --branch=main
```

上行很慢时,wrangler 默认的 40MB 分桶会超时。`tools/` 里有两个专门应对的工具:

```bash
node tools/deploy_pages.mjs          # 小桶 + 长超时 + 多重试,一次发完
python -I tools/deploy_staged.py     # 按大小分批发到预览分支,靠哈希去重,最后发生产
```

## 🔒 内容与隐私

站内只出现昵称、城市和作品本身:不放真实姓名与联系方式,照片发布前剥离 EXIF。`tools/verify.py` 每次构建后都会检查一遍,它要查的词表放在不入库的 `tools/privacy_patterns.txt` 里。

## 🙏 致谢与版权

- 动效:[GSAP](https://gsap.com/) · 平滑滚动:[Lenis](https://github.com/darkroomengineering/lenis)
- 字体:思源宋体(SIL Open Font License)· TWK Lausanne
- 胶片模型:[spektrafilm](https://github.com/andreavolpato/spektrafilm)(Andrea Volpato)。`web/film/` 里的 12 张查找表由它派生,沿用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/),许可原文与改动说明在同目录
- 电影感页的剧照版权归各片方,仅作色彩与光线分析引用;配乐与封面版权归各版权方
- **照片版权归 楠萍 所有**,未经授权请勿转载或商用

---

<div align="center"><sub>有想拍的画面?欢迎来聊 → <a href="https://nanping.kdns.fr/contact">联系页</a></sub></div>
