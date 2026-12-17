// 控制面板自检：按手机/电脑两种宽度打开面板，逐个点开功能，截图、数字、记报错，出中文报告。
// 用法: node panel_check.mjs [--sizes 390x844,1440x900] [--only 关键字] [--out 目录] [--url 网址]
// 需要先起本地面板: bun serve_panel.ts 4517（run_check.sh 会自动起）
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
// 浏览器控制库复用 panel_page_design_check 装的那份（~/workspace/.tools/page-check），不另装
const PW = [path.join(os.homedir(), 'workspace/.tools/page-check/node_modules/playwright-core/index.mjs'), path.join(os.homedir(), 'workspace/.tools/playwright/node_modules/playwright-core/index.mjs')].find(f => fs.existsSync(f));
const { chromium } = await import(PW);

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const URL_ = opt('url', 'http://127.0.0.1:4517/spaces/v2/your-panel-slug/');
const sizes = opt('sizes', '390x844,1440x900').split(',').map(s => s.split('x').map(Number));
const only = opt('only', '');
const stamp = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-');
const OUT = opt('out', path.join(os.homedir(), 'workspace/panel-selfcheck', stamp));
fs.mkdirSync(OUT, { recursive: true });

const CANDIDATES = [
  process.env.CHROME_BIN,
  path.join(os.homedir(), 'workspace/.tools/remotion-titlecard/node_modules/.remotion/chrome-headless-shell/158.0.8127.2-remotion-v3/linux64/chrome-headless-shell-linux64/chrome-headless-shell'),
  '/opt/meta-chromium/chrome',
].filter(Boolean);
const exe = CANDIDATES.find(f => fs.existsSync(f));
if (!exe) { console.error('找不到浏览器内核，设 CHROME_BIN'); process.exit(2); }

const browser = await chromium.launch({ executablePath: exe, headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });

const rows = [];
const safe = s => s.replace(/[\\/:*?"<>|\s，。、「」]/g, '').slice(0, 24);

// 统计视口内真正看得见的文字字数（汉字＋字母数字）
const countVisible = () => {
  const vw = innerWidth, vh = innerHeight; let n = 0, nc = 0; const seen = [];
  // 中央区：面板打开的功能显示在 CENTRAL INTERFACE 这块里
  let box = null;
  for (const el of document.querySelectorAll('p,div,span')) {
    if (el.childElementCount === 0 && /CENTRAL\s*INTERFACE/i.test(el.textContent)) {
      const a = el.parentElement?.parentElement; // 标题行 → 中央功能区外框（手机上这行字隐藏，但外框在）
      if (a) { const r = a.getBoundingClientRect(); if (r.width > 0 && r.height > 0) box = r; } break;
    }
  }
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const t = tw.currentNode; const el = t.parentElement; if (!el) continue;
    const m = t.textContent.match(/[\p{Script=Han}A-Za-z0-9]/gu); if (!m) continue;
    const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect();
    if (b.width < 1 || b.height < 1 || b.bottom < 0 || b.top > vh || b.right < 0 || b.left > vw) continue;
    let e = el, hidden = false;
    while (e && e !== document.body) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) { hidden = true; break; } e = e.parentElement; }
    if (hidden) continue;
    n += m.length;
    const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    if (box && cx >= box.left && cx <= box.right && cy >= box.top && cy <= box.bottom) { nc += m.length; if (seen.length < 6) seen.push(t.textContent.trim().slice(0, 20)); }
  }
  return { n, nc: box ? nc : null, sample: seen.join(' / '), overflowX: document.documentElement.scrollWidth > vw + 2 };
};

for (const [w, h] of sizes) {
  const tag = w < 800 ? '手机' : '电脑';
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 800, hasTouch: w < 800 });
  const cdp = await page.context().newCDPSession(page);
  let errs = []; let cur = '打开面板';
  page.on('console', m => { if (m.type() === 'error') errs.push('控制台: ' + m.text().slice(0, 160)); });
  page.on('pageerror', e => errs.push('页面出错: ' + e.message.slice(0, 160)));
  page.on('requestfailed', r => errs.push('加载失败: ' + r.url().slice(0, 100) + ' ' + (r.failure()?.errorText || '') + (/ERR_ABORTED/.test(r.failure()?.errorText || '') ? `（点「${cur}」时）` : '')));
  page.on('response', r => { if (r.status() >= 500 && r.url().includes('/actions')) errs.push('动作失败 ' + r.status()); });
  const shot = async (name) => {
    const f = path.join(OUT, `${tag}-${String(rows.length).padStart(2, '0')}-${safe(name)}.png`);
    const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(f, Buffer.from(r.data, 'base64')); return f;
  };
  const record = async (name, note = '') => {
    await page.waitForTimeout(w >= 800 ? 4000 : 2500);
    // 还在加载就再等，最多 12 秒
    for (let i = 0; i < 12 && await page.evaluate(() => /正在获取|加载中|刷新中|正在读取/.test(document.body.innerText)).catch(() => false); i++) await page.waitForTimeout(1000);
    const c = await page.evaluate(countVisible).catch(() => ({ n: -1, sample: '', overflowX: false }));
    const file = await shot(name);
    rows.push({ 版式: tag, 名称: name, 字数: c.nc ?? c.n, 全屏字数: c.n, 中央区: c.nc != null, 截图: file, 横向溢出: c.overflowX, 报错: [...new Set(errs)], 文字样本: c.sample, 备注: note });
    console.log(`[${tag}] ${name} 功能区字数=${c.nc ?? '-'} 全屏=${c.n} 报错=${errs.length}`);
    errs = [];
  };
  const openPanel = async () => {
    await page.goto(URL_, { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(w >= 800 ? 6000 : 3500);
  };
  const tapStars = async () => {
    for (const [x, y] of [[Math.round(w * 0.2), Math.round(h * 0.3)], [Math.round(w * 0.5), Math.round(h * 0.15)], [Math.round(w * 0.8), Math.round(h * 0.7)]]) {
      if (await handles() > 0) return;
      await page.mouse.click(x, y); await page.waitForTimeout(1500);
    }
  };
  // 真正看得见的拖动柄数量（祖先透明度为 0 的不算）
  const handles = () => page.$$eval('[aria-label^="拖动"]', els => els.filter(e => {
    if (e.getBoundingClientRect().width < 1) return false;
    for (let a = e; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if (+cs.opacity < 0.05 || cs.visibility === 'hidden' || cs.display === 'none') return false; }
    return true; }).length).catch(() => 0);

  await openPanel();
  await record('待机星空', '应只显示星空');
  await tapStars();
  await record('点星空后面板', `可见方块拖动柄 ${await handles()} 个`);
  const ring = page.locator('[aria-label*="唤醒入口"]').first();
  if (await ring.count()) {
    const lbl = await ring.getAttribute('aria-label');
    for (const t of ['pointerdown', 'pointerup', 'click']) await ring.dispatchEvent(t).catch(() => {});
    await page.waitForTimeout(7000);
    await record('点一下最内圆环后', `点之前：${lbl}；点之后：${await ring.getAttribute('aria-label').catch(() => '')}`);
  } else rows.push({ 版式: tag, 名称: '唤醒圆环', 字数: 0, 截图: '', 报错: ['没找到唤醒圆环'], 备注: '' });

  // 收集面板上所有「打开…/查看…」入口
  const targets = await page.$$eval('[aria-label]', els => {
    const out = [];
    for (const e of els) {
      const l = e.getAttribute('aria-label'); const r = e.getBoundingClientRect();
      if (!/^(打开|查看)/.test(l) || r.width < 1) continue;
      if (!out.includes(l)) out.push(l);
    }
    return out;
  });
  console.log(`[${tag}] 入口 ${targets.length} 个`);
  for (const label of targets) {
    if (only && !label.includes(only)) continue;
    if (await handles() === 0) { await openPanel(); await tapStars(); }
    cur = label;
    const el = page.locator(`[aria-label="${label.replace(/"/g, '\\"')}"]`).first();
    try {
      // 直接触发点击，不滚动（滚动会把整块面板顶上去，截图失真）；点完把被滚动过的容器复位
      await el.evaluate(e => { e.click(); }, null, { timeout: 5000 });
      await page.waitForTimeout(300);
      await page.evaluate(() => { for (const n of [document.scrollingElement, ...document.querySelectorAll('*')]) if (n && n.scrollTop && /hidden|clip|visible/.test(getComputedStyle(n).overflowY)) n.scrollTop = 0; document.scrollingElement.scrollTop = 0; });
    } catch (e) { rows.push({ 版式: tag, 名称: label, 字数: 0, 截图: await shot(label), 报错: ['点不到: ' + e.message.split('\n')[0]], 备注: '' }); continue; }
    await record(label);
    // 关闭：右下角返回/关闭按钮，找不到就按 Esc，再不行重新载入
    const back = page.locator('[aria-label*="返回"]:visible,[aria-label*="关闭"]:visible').last();
    if (await back.count()) await back.click({ timeout: 3000 }).catch(() => {}); else await page.keyboard.press('Escape');
    await page.waitForTimeout(800);
    if (await handles() === 0) await page.keyboard.press('Escape').catch(() => {});
  }
  await page.close();
}
await browser.close();

// 报告
const GLOBAL = /fonts\.googleapis|fonts\.gstatic|ERR_TUNNEL_CONNECTION_FAILED/;
const globalErrs = new Set();
for (const r of rows) r.报错 = (r.报错 || []).filter(e => GLOBAL.test(e) ? (globalErrs.add(e.split(' net::')[0]), false) : true);
const log = await fetch(URL_ + '__selfcheck_log').then(r => r.json()).catch(() => []);
const actErr = log.filter(s => s.startsWith('err'));
let md = `# 控制面板自检报告\n\n时间（北京）：${stamp}\n浏览器内核：${exe}\n字数＝打开后中央功能区里看得见的字数（待机/面板总览是全屏字数）。\n共 ${rows.length} 项；有报错 ${rows.filter(r => r.报错?.length).length} 项；字数少于 30 的 ${rows.filter(r => r.字数 >= 0 && r.字数 < 30).length} 项。\n\n`;
if (globalErrs.size) md += `## 每页都有的问题\n${[...globalErrs].map(e => '- ' + e + '（外网字体加载失败，国内不开 VPN 时也会这样，会退回系统字体）').join('\n')}\n\n`;
md += `| # | 版式 | 名称 | 字数 | 报错 | 截图 | 备注 |\n|---|---|---|---|---|---|---|\n`;
rows.forEach((r, i) => { md += `| ${i} | ${r.版式} | ${r.名称} | ${r.字数}${r.字数 >= 0 && r.字数 < 30 ? ' ⚠少' : ''} | ${(r.报错 || []).join('<br>') || '无'} | ${r.截图 ? path.basename(r.截图) : ''} | ${(r.备注 || '') + (r.横向溢出 ? ' 横向溢出' : '')} |\n`; });
md += `\n## 服务端动作\n成功 ${log.length - actErr.length} 次，失败 ${actErr.length} 次\n${actErr.map(s => '- ' + s).join('\n')}\n`;
md += `\n## 查不了的\n真机声音、麦克风、语音唤醒、触摸手感、真机字体/性能、需要 Jarvis 后台的功能（自检里显示“自检模式下不可用”）。\n`;
fs.writeFileSync(path.join(OUT, '报告.md'), md);
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(rows, null, 2));
console.log('报告: ' + path.join(OUT, '报告.md'));
