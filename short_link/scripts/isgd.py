#!/usr/bin/env python3
"""is.gd 短链：python3 isgd.py make 长网址 [--stats]   |  python3 isgd.py stats 短码"""
import sys, json, urllib.parse, urllib.request
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"muse-short-link/1.0"}),timeout=30).read().decode()
if sys.argv[1]=="make":
    p={"format":"json","url":sys.argv[2]}
    if "--stats" in sys.argv: p["logstats"]=1
    print(get("https://is.gd/create.php?"+urllib.parse.urlencode(p)))
elif sys.argv[1]=="stats":
    print("统计页（需浏览器打开或抓取文字）: https://is.gd/stats.php?url="+urllib.parse.quote(sys.argv[2]))
