# 角色动作精灵图（sprite_pet）

来源：openai/skills 的 hatch-pet，Apache 2.0（LICENSE.txt、upstream-SKILL.md、references/ 原样保留）。2026-12-13 装入。
原版是给 Codex 桌面程序做「电子宠物」的，最后装进 Codex 的宠物文件夹；Muse 没有这个宠物位，所以**只取它的做图流程和检查脚本**，产出普通的精灵图、检查图和 GIF 动图。

## 能干什么
把一个角色做成 9 种动作、每格 192×208 的整张透明精灵图（8 列 × 9 行）：待机 6 帧、向右跑 8、向左跑 8、挥手 4、跳 5、失败 8、等待 6、奔跑 6、查看 6。也可以只用其中几行，或换成自己的动作（比如武库招式分解）。

## 流程（本机改造版）
1. 定角色：用 用户 给的或已定稿的形象（如武库 Q 版人物，见 workspace/wuku-pose-frames/），先出一张干净的正面底图。
2. 每种动作出一条横排帧（纯色抠图背景，比如亮绿 #00FF00），**画图用 Muse 自带生图**，提示词写法见 image_prompting；原版说的 $imagegen、OpenAI 接口一律不用、不要密钥。
3. 抽帧、拼图、检查（脚本都在 scripts/，用共用环境 ~/workspace/.tools/anim-py 的 Python，已有 Pillow）：
   ```
   P=~/workspace/.tools/anim-py/bin/python; cd ~/workspace/custom-skills/sprite_pet/scripts
   $P extract_strip_frames.py --decoded-dir <横排帧目录> --output-dir <帧目录>      # 抠背景、切帧
   $P derive_running_left_from_running_right.py ...                                   # 向左跑由向右跑镜像
   $P compose_atlas.py --frames-root <帧目录> --output atlas.png                       # 帧目录下按动作名分子文件夹
   $P validate_atlas.py atlas.png                                                      # 查尺寸、透明、空格
   $P make_contact_sheet.py atlas.png --output 检查图.png                              # 带格子编号的检查图
   $P render_animation_previews.py --frames-root <帧目录> --output-dir 预览/            # 每种动作一个 GIF
   ```
4. 交付前自己看检查图和 GIF：人物每帧同一张脸同一身衣服、没有串格、背景抠干净（verify_before_delivery）。动作要求以 references/qa-rubric.md 和 animation-rows.md 为参照。

## 规矩
- 角色长相按 用户 定稿的来，人物设定一律不擅自改；图片里不打码、不遮。
- 生成的人物图按 用户 规矩同时存一份进 workspace/your_files/图库-定妆照/，起好文件名。
- 原版里写进 ~/.codex/pets 的打包步骤不用。

## 测试（2026-12-13）
用自造的 9 组色块帧跑了拼图 → 检查 → 检查图 → GIF 全流程：整图 1536×1872，检查结果 0 错误 0 警告，检查图我看过，每行帧数和空格都对，GIF 出了 9 个。还没用 Muse 生图实际做过一个角色。
