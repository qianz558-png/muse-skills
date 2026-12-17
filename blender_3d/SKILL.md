# blender_3d

来源：EL4CTEO/blender-skills（MIT），2026-12-11 用户 转来的「12个Skills」帖子里的，按「都装上」装入。原说明在 AGENTS.md 和 skills/ 子目录里，照它做。汇报一律中文；用户 定过的样式和规矩永远优先。

## 本体安装状态（2026-12-17 已装）
Blender 5.3.1 本体已装：官方 Linux x64 便携包，官网 download.blender.org 仍返回 403，从官方镜像 mirrors.ocf.berkeley.edu/blender/release/Blender5.3/ 下载（405,880,728 字节，约 387MiB，sha256 核对通过），解压在 ~/workspace/.tools/blender/（约 1.3G），命令：~/workspace/.tools/blender/blender。安装包和测试文件在 ~/workspace/.tools/blender-dl/。
实测：--version 正常（5.3.1，2026-12-08 构建）；自造默认立方体场景 Cycles CPU、8 采样、320×320 无头渲染出图，总耗时 7.6 秒，峰值内存约 455MB。
本机无显卡，只能 CPU 渲染；内存约 7.8GB 且系统占大半，大场景、高采样、Eevee 无头要先小图试，别一次拉满。无头跑法：~/workspace/.tools/blender/blender -b --factory-startup -P <脚本.py>。
