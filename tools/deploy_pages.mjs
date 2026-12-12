// 部署到 Cloudflare Pages(慢上行专用):仍走 wrangler 的 pages deploy,由 deploy_pages_preload.mjs 放宽它的上传参数。
// 用法: node tools/deploy_pages.mjs [额外 wrangler 参数]     部署 web/ 到 nanping 项目的 main 分支
//       node tools/deploy_pages.mjs --check                 只验证预加载能生效(跑 pages deployment list),不上传
// 给足时间:wrangler 4.173.1 把文件 base64 后上传,线路上的量约为 web/ 的 1.4 倍。
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
// 用 npx 缓存里的 wrangler(与 npx wrangler@latest 是同一份,登录态、版本都不变),省掉每次查 registry
const CACHE = path.join(process.env.LOCALAPPDATA, 'npm-cache', '_npx');
let cli = process.env.WRANGLER_CLI || null;
if (!cli && fs.existsSync(CACHE)) {
  const cands = fs.readdirSync(CACHE)
    .map(d => path.join(CACHE, d, 'node_modules', 'wrangler', 'wrangler-dist', 'cli.js'))
    .filter(f => fs.existsSync(f));
  cands.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  cli = cands[0] || null;
}
if (!cli || !fs.existsSync(cli)) {
  console.error('没找到 wrangler,先跑一次 npx --yes wrangler@latest --version');
  process.exit(1);
}
const extra = process.argv.slice(2);
const args = extra[0] === '--check'
  ? ['pages', 'deployment', 'list', '--project-name=nanping']
  : ['pages', 'deploy', 'web', '--project-name=nanping', '--branch=main', ...extra];
console.log('wrangler:', cli);
const code = await new Promise(res => {
  spawn(process.execPath, ['--import', pathToFileURL(path.join(HERE, 'deploy_pages_preload.mjs')).href, cli, ...args],
    { cwd: ROOT, stdio: 'inherit' })
    .on('error', e => { console.error(e); res(1); })
    .on('exit', res);
});
process.exit(code ?? 1);
