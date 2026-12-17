#!/usr/bin/env python3
"""Openverse 免密钥搜索：python3 ov_search.py audio|image 关键词 [条数<=20] [--commercial]"""
import sys, json, urllib.parse, urllib.request
kind=sys.argv[1]; q=sys.argv[2]; n=int(sys.argv[3]) if len(sys.argv)>3 and sys.argv[3].isdigit() else 10
n=min(n,20)
params={"q":q,"page_size":n}
if "--commercial" in sys.argv: params["license_type"]="commercial"
url=f"https://api.openverse.org/v1/{kind}/?"+urllib.parse.urlencode(params)
req=urllib.request.Request(url,headers={"User-Agent":"muse-openverse-skill/1.0"})
with urllib.request.urlopen(req,timeout=30) as r:
    d=json.load(r); hdr=dict(r.headers)
print(f"共 {d.get('result_count')} 条，显示 {len(d.get('results',[]))} 条")
for k in ("X-RateLimit-Limit-anon_burst","X-RateLimit-Remaining-anon_burst","X-RateLimit-Limit-anon_sustained","X-RateLimit-Remaining-anon_sustained"):
    if k in hdr: print(k, hdr[k])
for i,x in enumerate(d.get("results",[]),1):
    lic=f"{x.get('license','')} {x.get('license_version','')}".strip()
    print(f"\n{i}. {x.get('title')}\n   素材页: {x.get('foreign_landing_url')}\n   文件: {x.get('url')}\n   许可: {lic}  {x.get('license_url','')}\n   作者: {x.get('creator')}  来源: {x.get('source')}\n   署名: {x.get('attribution')}")
    if kind=="audio" and x.get("duration"): print(f"   时长: {x['duration']/1000:.1f}s")
