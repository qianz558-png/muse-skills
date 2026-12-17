// 控制面板「深一层」自检：点进 推演 逐个工具（有「开始」就点开始再截结果）、点进 道藏 按目录逐条打开，
// 每页截图、数正文字数；另把手机版战甲协控方块单独放大截图，按文字边框是否相交判断重叠。
// 用法: node panel_deep_check.mjs [--sizes 390x844,1440x900] [--part 推演,道藏,战甲] [--out 目录] [--url 网址] [--max 600]
// 需要先起本地面板（run_check.sh deep ... 会自动起）。只读面板，不改面板任何文件。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const PW = [path.join(os.homedir(), 'workspace/.tools/page-check/node_modules/playwright-core/index.mjs'), path.join(os.homedir(), 'workspace/.tools/playwright/node_modules/playwright-core/index.mjs')].find(f => fs.existsSync(f));
const { chromium } = await import(PW);

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const URL_ = opt('url', 'http://127.0.0.1:4517/spaces/v2/your-panel-slug/');
const sizes = opt('sizes', '390x844,1440x900').split(',').map(s => s.split('x').map(Number));
const parts = opt('part', '战甲,推演,道藏').split(',');
const MAX = +opt('max', '600');
const stamp = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-');
const OUT = opt('out', path.join(os.homedir(), 'workspace/panel-selfcheck', stamp + '-深度'));
fs.mkdirSync(OUT, { recursive: true });
console.log('输出目录 ' + OUT);
const exe = [process.env.CHROME_BIN,
  path.join(os.homedir(), 'workspace/.tools/remotion-titlecard/node_modules/.remotion/chrome-headless-shell/158.0.8127.2-remotion-v3/linux64/chrome-headless-shell-linux64/chrome-headless-shell'),
  '/opt/meta-chromium/chrome'].filter(Boolean).find(f => fs.existsSync(f));
if (!exe) { console.error('找不到浏览器内核，设 CHROME_BIN'); process.exit(2); }
// 默认关掉三维（星空、莫比乌斯环靠软件画，机器一忙浏览器就卡死，几分钟点不动一下）；这里只查文字，不需要三维。
// 要连三维一起看加 --3d
const USE3D = argv.includes('--3d');
const browser = await chromium.launch({ executablePath: exe, headless: true,
  args: USE3D ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] : ['--disable-gpu', '--disable-webgl', '--disable-3d-apis', '--mute-audio'] });

const rows = [];      // 每页一行
const aborts = [];    // 后台请求中断：在点哪一项时
const zhanjia = [];   // 战甲协控重叠检查
const safe = s => s.replace(/[\\/:*?"<>|\s，。、「」（）()]/g, '').slice(0, 30);
const log = (...a) => { console.log(...a); fs.appendFileSync(path.join(OUT, '进度.log'), a.join(' ') + '\n'); };

// ---------- 页面里跑的函数 ----------
// 中央功能区外框（写着 CENTRAL INTERFACE 那块）
const IN_PAGE = () => {
  window.__central = () => {
    for (const el of document.querySelectorAll('p,div,span')) {
      if (el.childElementCount === 0 && /CENTRAL\s*INTERFACE/i.test(el.textContent)) {
        const a = el.parentElement?.parentElement; if (a && a.getBoundingClientRect().width > 0) return a;
      }
    }
    return document.body;
  };
  window.__vis = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false; } return true; };
  // 取 root 里看得见的文字块；按钮/标题/导航/链接里的算「标签」，其余算正文
  window.__blocks = (root) => {
    const out = []; const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const map = new Map();
    while (tw.nextNode()) {
      const t = tw.currentNode; const el = t.parentElement; if (!el) continue;
      const s = t.textContent.replace(/\s+/g, ' ').trim(); if (!s || !/[\p{Script=Han}A-Za-z0-9]/u.test(s)) continue;
      const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || !window.__vis(el)) continue;
      const label = !!el.closest('button,h1,h2,h3,h4,h5,h6,nav,a,label,[role=tab],select,option');
      const blk = el.closest('p,li,h1,h2,h3,h4,h5,h6,td,th,button,dd,dt,figcaption') || el;
      const k = map.get(blk); if (k) k.t += s; else { const o = { t: s, label }; map.set(blk, o); out.push(o); }
    }
    return out;
  };
  window.__navKids = (re, ex) => {
    const c = window.__central(); const R = new RegExp(re), X = ex ? new RegExp(ex) : null; const out = [];
    for (const b of c.querySelectorAll('button[aria-label]')) {
      const l = b.getAttribute('aria-label'); if (!R.test(l) || (X && X.test(l))) continue;
      if (b.getBoundingClientRect().width < 1 || !window.__vis(b)) continue; if (!out.includes(l)) out.push(l);
    }
    return out;
  };
  window.__click = (label) => {
    const c = window.__central();
    const b = [...c.querySelectorAll('button[aria-label]')].find(x => x.getAttribute('aria-label') === label && window.__vis(x)) || [...document.querySelectorAll('[aria-label]')].find(x => x.getAttribute('aria-label') === label);
    if (!b) return false; b.click(); return true;
  };
  window.__resetScroll = () => { for (const n of [document.scrollingElement, ...document.querySelectorAll('*')]) if (n && n.scrollTop) n.scrollTop = 0; };
};
const chars = s => (s.match(/[\p{Script=Han}A-Za-z0-9]/gu) || []).length;

for (const [w, h] of sizes) {
  const tag = w < 800 ? '手机' : '电脑';
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 800, hasTouch: w < 800 });
  await page.addInitScript(IN_PAGE);
  // 外网字体在本机连不上，直接拦掉，免得每次载入干等超时
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const cdp = await page.context().newCDPSession(page);
  let cur = '打开面板'; let errs = [];
  page.on('pageerror', e => errs.push('页面出错: ' + e.message.slice(0, 160)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('控制台: ' + m.text().slice(0, 160)); });
  page.on('requestfailed', r => {
    const u = r.url(); if (/fonts\.(googleapis|gstatic)/.test(u)) return;
    const e = r.failure()?.errorText || ''; errs.push('加载失败: ' + u.replace(/^https?:\/\/[^/]+/, '').slice(0, 80) + ' ' + e);
    if (/ERR_ABORTED/.test(e)) aborts.push({ 版式: tag, 正在点: cur, 地址: u.replace(/^https?:\/\/[^/]+/, '').slice(0, 80) });
  });
  const W1 = w >= 800 ? 2200 : 1400;
  let n = 0;
  const shot = async (name, clip) => {
    const f = path.join(OUT, `${tag}-${String(++n).padStart(3, '0')}-${safe(name)}.png`);
    const r = await cdp.send('Page.captureScreenshot', clip ? { format: 'png', clip, captureBeyondViewport: false } : { format: 'png' });
    fs.writeFileSync(f, Buffer.from(r.data, 'base64')); return f;
  };
  const handles = () => page.$$eval('[aria-label^="拖动"]', els => els.filter(e => e.getBoundingClientRect().width > 0 && window.__vis(e)).length).catch(() => 0);
  const openPanel = async () => {
    cur = '打开面板'; log(`[${tag}] 打开面板…`);
    await page.goto(URL_, { waitUntil: 'load', timeout: 240000 }).catch(e => log('载入超时 ' + e.message.split('\n')[0]));
    // 等面板脚本真跑起来（方块已挂上页面，待机时看不见但在），最多 60 秒；机器忙时很慢
    await page.waitForFunction(() => document.querySelectorAll('[aria-label^="拖动"]').length > 0, null, { timeout: 60000 }).catch(() => log('60 秒内面板没渲染出来'));
    await page.waitForTimeout(w >= 800 ? 4000 : 2500);
    for (const [x, y] of [[w * 0.2, h * 0.3], [w * 0.5, h * 0.15], [w * 0.8, h * 0.7]]) {
      if (await handles() > 0) break; await page.mouse.click(Math.round(x), Math.round(y)); await page.waitForTimeout(1500);
    }
  };
  const click = async (label) => { cur = label; log(`[${tag}]   点「${label}」`); const ok = await page.evaluate(l => window.__click(l), label).catch(() => false); await page.waitForTimeout(W1); return ok; };
  const enterSection = async (which) => { // which: 道藏 | 推演
    await openPanel();
    await click('打开道藏与推演模块');
    const lbl = await page.evaluate(re => window.__navKids(re), which === '道藏' ? '^进入道藏' : '^进入推演').catch(() => []);
    if (!lbl.length) return false;
    await click(lbl[0]);
    // 只为加快自检：把中央功能区以外的三维画布停掉（星空/圆环），不影响要查的文字；面板文件不动
    await page.evaluate(() => { const c = window.__central(); for (const cv of document.querySelectorAll('canvas')) { if (c.contains(cv)) continue; for (const t of ['webgl2', 'webgl']) { const g = cv.getContext(t); if (g) { g.getExtension('WEBGL_lose_context')?.loseContext(); break; } } cv.style.display = 'none'; } }).catch(() => {});
    return true;
  };
  // 记一页：root 为 'central' 或 'tool'（推演工具展开框）
  const record = async (sec, name, depth, kind, rootSel = 'central', extra = {}) => {
    // 等淡入动画走完（淡入中透明度低，会被当成看不见），最多 4 秒
    await page.waitForFunction(() => { for (const e of document.querySelectorAll('.fx-rise')) if (+getComputedStyle(e).opacity < 0.95) return false; return true; }, null, { timeout: 4000 }).catch(() => {});
    for (let i = 0; i < 8 && await page.evaluate(() => /正在获取|加载中|刷新中|正在读取|排盘中/.test(window.__central().innerText)).catch(() => false); i++) await page.waitForTimeout(1000);
    let data = await page.evaluate((rs) => {
      let root = window.__central();
      if (rs === 'tool') { const b = [...root.querySelectorAll('button[aria-label="返回上一级（推演工具列表）"]')][0]; const box = b?.closest('.fx-rise'); if (box) root = box; }
      const out = window.__blocks(root);
      // 只滚中央区里的滚动框，把要看的内容顶到可见处；不滚整页
      if (root !== window.__central()) for (let a = root.parentElement; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a); if (/(auto|scroll)/.test(cs.overflowY) && a.scrollHeight > a.clientHeight + 4) { a.scrollTop += root.getBoundingClientRect().top - a.getBoundingClientRect().top; break; }
      }
      if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
      return out;
    }, rootSel).catch(e => { log('  数字出错: ' + e.message.split('\n')[0]); return null; });
    if (!data || !data.length) { await page.waitForTimeout(2000); data = await page.evaluate((rs) => { let root = window.__central(); if (rs === 'tool') { const b = root.querySelector('button[aria-label="返回上一级（推演工具列表）"]'); root = b?.closest('.fx-rise') || root; } return window.__blocks(root); }, rootSel).catch(() => []); }
    const file = await shot(`${sec}-${name}${extra.后缀 || ''}`);
    await page.evaluate(() => window.__resetScroll()).catch(() => {});
    rows.push({ 版式: tag, 板块: sec, 名称: name + (extra.后缀 || ''), 层级: depth, 类型: kind, blocks: data, 截图: file, 报错: [...new Set(errs)], 备注: extra.备注 || '' });
    log(`[${tag}] ${sec} ${'  '.repeat(depth)}${name}${extra.后缀 || ''} 总字数=${data.reduce((a, b) => a + chars(b.t), 0)} 报错=${errs.length}`);
    errs = [];
  };

  log(`[${tag}] 开始，检查项 ${parts.join('/')}`);
  // ---------- 1. 战甲协控放大 + 重叠 ----------
  if (parts.includes('战甲')) {
    await openPanel();
    const res = await page.evaluate(() => {
      const hd = [...document.querySelectorAll('[aria-label^="拖动战甲协控"]')].find(e => e.getBoundingClientRect().width > 0);
      let blk = hd; while (blk && !(blk.getBoundingClientRect().height > 120 && /战甲协控/.test(blk.innerText))) blk = blk.parentElement;
      if (!blk) return null;
      blk.scrollIntoView({ block: 'center' });
      const R = blk.getBoundingClientRect(); const items = [];
      const tw = document.createTreeWalker(blk, NodeFilter.SHOW_TEXT);
      while (tw.nextNode()) {
        const t = tw.currentNode; const s = t.textContent.trim(); if (!s || !t.parentElement || !window.__vis(t.parentElement)) continue;
        const rg = document.createRange(); rg.selectNodeContents(t);
        for (const q of rg.getClientRects()) if (q.width > 1 && q.height > 1) items.push({ s: s.slice(0, 16), l: q.left, t: q.top, r: q.right, b: q.bottom, node: items.length });
      }
      // 同一文字节点的多行不算；按节点编号区分
      const pairs = []; let cut = 0, tight = 0;
      for (let i = 0; i < items.length; i++) {
        const a = items[i];
        if (a.r > R.right + 1 || a.b > R.bottom + 1 || a.l < R.left - 1) cut++;
        for (let j = i + 1; j < items.length; j++) {
          const b = items[j]; if (a.s === b.s && Math.abs(a.l - b.l) < 0.5 && Math.abs(a.t - b.t) < 0.5) continue;
          const ix = Math.min(a.r, b.r) - Math.max(a.l, b.l), iy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
          const mh = Math.min(a.b - a.t, b.b - b.t); if (ix > 1 && iy > 0.35 * mh) pairs.push(`「${a.s}」×「${b.s}」相交 ${Math.round(ix)}×${Math.round(iy)} 像素`); else if (ix > 1 && iy > 0) tight++;
        }
      }
      return { clip: { x: Math.max(0, R.left), y: Math.max(0, R.top), width: Math.min(R.width, innerWidth), height: Math.min(R.height, innerHeight) }, pairs, cut, tight, n: items.length };
    }).catch(e => ({ err: e.message }));
    if (res && res.clip) {
      await page.waitForTimeout(800);
      const f = await shot('战甲协控-放大', { ...res.clip, scale: 3 });
      zhanjia.push({ 版式: tag, 文字段数: res.n, 重叠: res.pairs, 贴边: res.tight, 超出方块: res.cut, 截图: f });
      log(`[${tag}] 战甲协控 文字段 ${res.n}，重叠 ${res.pairs.length} 处，贴边 ${res.tight} 处，超出方块 ${res.cut} 段`);
    } else log(`[${tag}] 战甲协控没找到: ${res?.err || ''}`), zhanjia.push({ 版式: tag, 文字段数: 0, 重叠: [], 超出方块: 0, 截图: '', 错误: res?.err || '没找到战甲协控方块' });
  }

  // ---------- 2. 推演逐个工具 ----------
  if (parts.includes('推演')) {
    if (!(await enterSection('推演'))) log(`[${tag}] 进不了推演`);
    const tools = await page.evaluate(() => window.__navKids('^展开.*工具$')).catch(() => []);
    log(`[${tag}] 推演工具 ${tools.length} 个`);
    await record('推演', '工具列表', 0, '目录');
    for (const t of tools.slice(0, MAX)) {
      const name = t.replace(/^展开/, '').replace(/工具$/, '');
      let ok = await click(t);
      if (!ok) { await enterSection('推演'); ok = await click(t); }
      if (!ok) { rows.push({ 版式: tag, 板块: '推演', 名称: name, 层级: 1, 类型: '条目', blocks: [], 截图: '', 报错: ['点不到'], 备注: '' }); continue; }
      await record('推演', name, 1, '条目', 'tool');
      // 有「开始」按钮：按默认值点开始，再截结果
      const st = await page.evaluate(() => {
        const b = [...document.querySelectorAll('button[aria-label="返回上一级（推演工具列表）"]')][0]; const box = b?.closest('.fx-rise'); if (!box) return null;
        const btn = [...box.querySelectorAll('button')].find(x => { const s = (x.getAttribute('aria-label') || x.textContent || '').trim(); return /^开始/.test(s) && !/语音|识别声音|研究/.test(s) && window.__vis(x); });
        if (!btn) return null; const s = (btn.getAttribute('aria-label') || btn.textContent).trim();
        if (btn.disabled) return { s, dis: true }; btn.click(); return { s };
      }).catch(() => null);
      if (st) {
        cur = `${name}·${st.s}`;
        if (st.dis) rows[rows.length - 1].备注 = `「${st.s}」按钮默认不可点（要先填内容）`;
        else { await page.waitForTimeout(W1 + 1000); await record('推演', name, 1, '结果', 'tool', { 后缀: '·开始后结果', 备注: `点了「${st.s}」` }); }
      }
      await click('返回上一级（推演工具列表）');
      const still = await page.evaluate(() => window.__navKids('^展开.*工具$').length).catch(() => 0);
      if (!still) await enterSection('推演');
    }
  }

  // ---------- 3. 道藏按目录逐条 ----------
  if (parts.includes('道藏')) {
    const KID = '^(进入|打开条目|打开书目)'; const EX = '^进入(道藏|推演)';
    let visited = 0;
    const replay = async (pathArr) => { await enterSection('道藏'); for (const l of pathArr) if (!(await click(l))) return false; return true; };
    const dfs = async (pathArr, depth) => {
      if (visited++ > MAX) return;
      const kids = await page.evaluate(([a, b]) => window.__navKids(a, b), [KID, EX]).catch(() => []);
      const fresh = kids.filter(k => !pathArr.includes(k));
      await record('道藏', pathArr.length ? pathArr[pathArr.length - 1].replace(/^(进入|打开条目|打开书目)/, '') : '道藏目录', depth, fresh.length ? '目录' : '条目');
      for (const k of fresh) {
        if (visited > MAX) break;
        let ok = await click(k);
        if (!ok) { await replay(pathArr); ok = await click(k); }
        if (!ok) { rows.push({ 版式: tag, 板块: '道藏', 名称: k, 层级: depth + 1, 类型: '条目', blocks: [], 截图: '', 报错: ['点不到'], 备注: '' }); continue; }
        await dfs([...pathArr, k], depth + 1);
        // 退回本层：点中央区里第一个「返回…」（近人讲述里内层返回排在外层「返回道藏目录」前面），退不回就从头按路径重走
        const back = await page.evaluate(() => { const c = window.__central(); const bs = [...c.querySelectorAll('button[aria-label^="返回"]')].filter(b => window.__vis(b) && !/^返回上一级（(道藏与推演入口|中央核心)）$/.test(b.getAttribute('aria-label'))); return bs.length ? bs[0].getAttribute('aria-label') : null; }).catch(() => null);
        if (back) await click(back);
        const here = await page.evaluate(([a, b]) => window.__navKids(a, b), [KID, EX]).catch(() => []);
        if (!fresh.every(f => here.includes(f))) { log(`[${tag}]   退回没成功（点的是「${back}」，本层入口剩 ${here.length}/${fresh.length}），按路径重走`); await replay(pathArr); }
      }
    };
    if (await enterSection('道藏')) await dfs([], 0); else log(`[${tag}] 进不了道藏`);
  }
  await page.close();
}
await browser.close();

// ---------- 报告 ----------
// 每页都出现的说明句（如「点任意一段，可单独朗读或解读这一段。」）不算正文：同一板块同一版式里 ≥40% 页面都有的文字块剔除
for (const grp of new Set(rows.map(r => r.版式 + r.板块))) {
  const rs = rows.filter(r => r.版式 + r.板块 === grp && r.blocks.length);
  const freq = new Map(); for (const r of rs) for (const t of new Set(r.blocks.map(b => b.t))) freq.set(t, (freq.get(t) || 0) + 1);
  const common = new Set([...freq].filter(([, c]) => rs.length >= 5 && c / rs.length >= 0.4).map(([t]) => t));
  for (const r of rows.filter(r => r.版式 + r.板块 === grp)) {
    r.总字数 = r.blocks.reduce((a, b) => a + chars(b.t), 0);
    r.正文字数 = r.blocks.filter(b => !b.label && !common.has(b.t)).reduce((a, b) => a + chars(b.t), 0);
    r.判定 = r.类型 === '目录' ? '' : r.正文字数 < 10 ? '空' : r.正文字数 < 100 ? '内容偏少' : '';
  }
}
const leaf = rows.filter(r => r.类型 !== '目录');
const fmt = r => `| ${r.版式} | ${r.板块} | ${'　'.repeat(r.层级 || 0)}${r.名称} | ${r.类型} | ${r.正文字数 ?? 0} | ${r.总字数 ?? 0} | ${r.判定 || ''} | ${(r.报错 || []).join('<br>') || '无'} | ${r.截图 ? path.basename(r.截图) : ''} | ${r.备注 || ''} |`;
let md = `# 控制面板深度自检（道藏 / 推演 / 战甲协控）\n\n时间（北京）：${stamp}\n只读面板本机副本，不改面板文件。\n`;
md += `正文字数＝中央功能区（推演为该工具展开框）里看得见、不在按钮/标题/导航里的字，并剔除本板块 40% 以上页面都出现的说明句；总字数含按钮和标题。\n正文少于 10 字标「空」（只有标题），少于 100 字标「内容偏少」；目录页不判。\n\n`;
md += `## 汇总\n`;
for (const tag of new Set(rows.map(r => r.版式))) for (const sec of ['推演', '道藏']) {
  const L = leaf.filter(r => r.版式 === tag && r.板块 === sec && r.类型 === '条目'); if (!L.length) continue;
  const emp = L.filter(r => r.判定 === '空'), few = L.filter(r => r.判定 === '内容偏少');
  md += `- ${tag}·${sec}：共 ${L.length} 条；空 ${emp.length} 条${emp.length ? '（' + emp.map(r => r.名称).join('、') + '）' : ''}；内容偏少 ${few.length} 条${few.length ? '（' + few.map(r => r.名称).join('、') + '）' : ''}\n`;
}
const res = leaf.filter(r => r.类型 === '结果');
if (res.length) md += `- 点了「开始」的结果页 ${res.length} 页；结果页空或偏少：${res.filter(r => r.判定).map(r => r.版式 + '·' + r.名称 + '（' + r.判定 + '）').join('、') || '无'}\n`;
md += `\n## 战甲协控文字重叠检查（按文字边框是否相交判断）\n`;
for (const z of zhanjia) md += `- ${z.版式}：${z.错误 ? z.错误 : `文字段 ${z.文字段数}，真重叠 ${z.重叠.length} 处（字框相交超过字高 35%），行距贴边 ${z.贴边 || 0} 处（字框只擦边几像素、肉眼不重叠），超出方块 ${z.超出方块} 段；放大图 ${path.basename(z.截图)}`}\n${z.重叠.slice(0, 30).map(p => '  - ' + p).join('\n')}${z.重叠.length > 30 ? `\n  - …另 ${z.重叠.length - 30} 处` : ''}\n`;
md += `\n## 后台请求中断（ERR_ABORTED）出现在点哪一项时\n${aborts.length ? aborts.map(a => `- ${a.版式}：点「${a.正在点}」时，${a.地址}`).join('\n') : '- 无'}\n`;
md += `\n## 道藏/推演逐条字数表\n| 版式 | 板块 | 名称 | 类型 | 正文字数 | 总字数 | 判定 | 报错 | 截图 | 备注 |\n|---|---|---|---|---|---|---|---|---|---|\n${rows.map(fmt).join('\n')}\n`;
md += `\n## 查不了的\n真机声音/朗读、麦克风、触摸手感；需要 Jarvis 后台的功能；推演工具里第二层以下的子页（如方剂分类里的每个方）、需要先填内容才能点的「开始」；截图只拍到一屏，长页面下半截要看字数表。\n`;
fs.writeFileSync(path.join(OUT, '报告-深度.md'), md);
fs.writeFileSync(path.join(OUT, 'report-deep.json'), JSON.stringify({ rows: rows.map(({ blocks, ...r }) => r), zhanjia, aborts }, null, 2));
console.log('报告: ' + path.join(OUT, '报告-深度.md'));
