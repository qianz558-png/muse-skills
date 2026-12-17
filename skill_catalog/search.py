#!/usr/bin/env python3
"""本地搜 awesome-muse-skills 技能索引（只有名称、简介、链接，不含技能正文）。
用法：python3 search.py 关键词 [关键词...] [--cat 分类] [--n 20] [--name 精确名]
"""
import json, os, sys, argparse

HERE = os.path.dirname(os.path.abspath(__file__))

def load():
    with open(os.path.join(HERE, "catalog.jsonl"), encoding="utf-8") as f:
        return [json.loads(l) for l in f if l.strip()]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("words", nargs="*")
    ap.add_argument("--cat")
    ap.add_argument("--name")
    ap.add_argument("--n", type=int, default=20)
    a = ap.parse_args()
    rows = load()
    if a.name:
        rows = [r for r in rows if r["name"] == a.name]
    if a.cat:
        rows = [r for r in rows if (r.get("category") or "").lower() == a.cat.lower()]
    words = [w.lower() for w in a.words]
    scored = []
    for r in rows:
        name = (r["name"] or "").lower(); desc = (r["description"] or "").lower()
        s = 0
        for w in words:
            if w in name: s += 3
            if w in desc: s += 1
        if words and s == 0:
            continue
        scored.append((s, r))
    scored.sort(key=lambda x: -x[0])
    print(f"共 {len(scored)} 条匹配（索引总数 {len(load())}），显示前 {min(a.n, len(scored))} 条")
    for s, r in scored[: a.n]:
        print(f"- {r['name']} [{r.get('category')}] 许可:{r.get('license')} 来源:{r.get('upstream') or '本库原创'}")
        if r["description"]:
            print(f"    {r['description'][:200]}")
        print(f"    {r['url']}")

if __name__ == "__main__":
    main()
