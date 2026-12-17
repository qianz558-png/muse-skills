#!/usr/bin/env python3
"""离线搜索 guides/ 下 215 篇谷歌 Chrome 团队的现代网页写法指南（替代原版要联网的 npx 命令）。
用法: python3 search.py "dialog popover" [条数]      搜索，按相关度列出 编号/标题/首段
      python3 search.py --get css/responsive-design   打印整篇
      python3 search.py --list                         列出全部分类和篇名
查询用英文关键词（指南是英文），2-5 个词。"""
import sys, re, pathlib
G = pathlib.Path(__file__).resolve().parent.parent / 'guides'
def docs():
    for p in sorted(G.rglob('*.md')):
        t = p.read_text(encoding='utf-8', errors='ignore')
        title = (re.search(r'^#\s+(.+)$', t, re.M) or [None, p.stem])[1]
        paras = [x.strip() for x in t.split('\n\n') if x.strip() and not x.startswith('#')]
        yield str(p.relative_to(G))[:-3], title, (paras[0] if paras else '')[:200].replace('\n', ' '), t
a = sys.argv[1:]
if not a: print(__doc__); sys.exit(1)
if a[0] == '--list':
    for i, t, _, _ in docs(): print(i, '|', t)
elif a[0] == '--get':
    p = G / (a[1] + '.md'); print(p.read_text(encoding='utf-8') if p.exists() else '没有这篇: ' + a[1])
else:
    words = [w for w in re.split(r'\W+', a[0].lower()) if len(w) > 1]; n = int(a[1]) if len(a) > 1 else 8
    res = []
    for i, t, first, body in docs():
        low = body.lower(); head = (i + ' ' + t).lower()
        s = sum(5 * head.count(w) + 2 * first.lower().count(w) + min(low.count(w), 10) for w in words)
        if s: res.append((s, i, t, first))
    for s, i, t, f in sorted(res, reverse=True)[:n]: print(f'[{s}] {i} | {t}\n    {f}')
    if not res: print('没搜到，换个同义词（如 dialog/modal/popover）或用 --list')
