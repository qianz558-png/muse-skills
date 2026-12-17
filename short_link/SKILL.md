# short_link：短链接（is.gd）

来源：is.gd 公开接口，免密钥、免注册；2026-12-11 用户「都装」。只是调用脚本，没装程序。

## 用法
```
python3 ~/workspace/custom-skills/short_link/scripts/isgd.py make https://长网址 --stats
python3 ~/workspace/custom-skills/short_link/scripts/isgd.py stats 短码
```
`--stats` 打开点击统计（次数、来源网站、浏览器），统计页 https://is.gd/stats.php?url=短码。

## 限制
- 是别人的网站，不是本机的；按 IP 限次数，只适合少量用；链接能保存多久官方没写。
- 生成的短链任何人都能打开，私人文件链接不要随手缩短外发；对外发之前先让 用户 同意。

## 实测（2026-12-11）
生成指向 https://example.com 的短链成功：https://is.gd/xlGvWg（开了统计）。
