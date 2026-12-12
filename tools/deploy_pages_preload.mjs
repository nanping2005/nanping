// 被 deploy_pages.mjs 用 --import 预加载进 wrangler 进程:只改它上传时的几个数值,不改动它的任何文件。
// 为什么:wrangler 把文件 base64 塞进 JSON,按 40MB 分桶、3 桶并行 POST,一个请求在线路上就是 55MB;
// 它自带的 undici 连接池 300 秒收不到响应头就报 HeadersTimeoutError(从发请求算起,含上传请求体的时间),
// 而且整个部署一共只许失败 5 次。本机上行 0.3~0.6 MB/s,开头三桶传不完 → 超时重传 → 额度耗尽
// (2026-12-12 两次部署都死在这里,详见 WORKLOG §12.6)。
import { registerHooks, createRequire } from 'node:module';
import path from 'node:path';

const MINUTE = 60 * 1000;
// ① 响应头超时 300 秒 → 30 分钟
const main = process.argv[1] || '';
const undici = createRequire(import.meta.url)(path.resolve(path.dirname(main), '..', '..', 'undici'));
undici.setGlobalDispatcher(new undici.Agent({ headersTimeout: 30 * MINUTE, bodyTimeout: 10 * MINUTE }));

// ② 分桶上限 40MB → 4MB(wrangler 里只有这一处赋值)
const PATCHES = [
  ['MAX_BUCKET_SIZE$1 = 41943040;', 'MAX_BUCKET_SIZE$1 = 4194304;', 1],
];
// ③ 失败重试 5 次 → 80 次,退避最多 16 秒(原来 2^次数 秒)。只动 pages 的 upload() 这一段
const REGION_START = 'upload = async (args) => {';
const REGION_END = '/pages/projects/${projectName}/deployments`';
const REGION_PATCHES = [
  ['if (attempts < 5) {', 'if (attempts < 80) {', 2],
  ['Math.pow(2, attempts++) * 1e3', 'Math.min(Math.pow(2, attempts++), 16) * 1e3', 1],
  ['Math.pow(2, attempts) * 1e3', 'Math.min(Math.pow(2, attempts), 16) * 1e3', 1],
];
const count = (s, needle) => s.split(needle).length - 1;
const replaceExact = (s, [from, to, n]) => {
  const got = count(s, from);
  if (got !== n) throw new Error(`[deploy_pages] 补丁没对上:期望 ${n} 处「${from}」,实际 ${got} 处`);
  return s.split(from).join(to);
};

registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (!/\/wrangler-dist\/cli\.js$/.test(url)) return result;
    const src = typeof result.source === 'string' ? result.source : Buffer.from(result.source).toString('utf8');
    let out = src;
    for (const p of PATCHES) out = replaceExact(out, p);
    const a = out.indexOf(REGION_START);
    const b = out.indexOf(REGION_END, a);
    if (a < 0 || b < 0 || out.indexOf(REGION_START, a + 1) >= 0) throw new Error('[deploy_pages] 补丁没对上:找不到 pages 的 upload()');
    let region = out.slice(a, b);
    for (const p of REGION_PATCHES) region = replaceExact(region, p);
    console.log('[deploy_pages] 已放宽:分桶 4MB / 响应头超时 30 分钟 / 重试 80 次');
    return { ...result, source: out.slice(0, a) + region + out.slice(b) };
  },
});
