# openverse_media：免版权音效/图片搜索

来源：Openverse 官方公开接口 api.openverse.org（WordPress 基金会运营），免密钥、免注册；2026-12-11 用户「都装」。本技能只是一个调用脚本，没下载任何程序。

## 用法
```
python3 ~/workspace/custom-skills/openverse_media/scripts/ov_search.py audio whoosh 10
python3 ~/workspace/custom-skills/openverse_media/scripts/ov_search.py image "mountain mist" 10 --commercial
```
第一个参数 audio（音效/音乐）或 image；条数最多 20；`--commercial` 只要可商用的许可。关键词用英文搜得多。
输出每条：标题、素材页、文件地址、许可证、作者、来源、署名文本（音频带时长）。

## 用的时候
- 只挑需要的几条，按「文件」地址单个下载到项目目录；挑 CC0 最省事，CC BY 要在简介里署名（直接用输出的署名文本）。
- 用前打开素材页再核一次许可证，以素材页为准。BY-NC（不可商用）的不要用在要发抖音赚钱的片子里，ND 不可改编。
- 视频规矩照旧：不碰旧 40 集、不拿旧片测。

## 限制
- 匿名额度会变：2026-12-11 实测每分钟 100 次、每天 1000 次；不许大批量扒取。
- 服务条款写了以后商业用途或大量使用可能收费。
- 每个素材按它自己的许可证署名；Openverse 只是索引，不担保许可证正确。

## 实测（2026-12-11）
搜 audio whoosh 3 条：共 240 条，前 3 条都是 freesound 的 CC0 音效（Deep Whoosh #1 3.2 秒等），署名文本正常。没有下载任何素材。
