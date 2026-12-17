#!/usr/bin/env python3
"""批量给图片打标签（CLIP 零样本分类，本地 CPU，离线）。

用法:
  tag_images.py <图片文件夹> [--topk 5] [--out 结果.json]
  tag_images.py <图片文件夹> --labels "cat,dog,car"        # 自定义英文标签
  tag_images.py <图片文件夹> --labels-file labels.txt       # 每行: english prompt|中文名

原理: 把图片和一组候选标签分别编码成向量，算相似度排序。
标签只能从候选里选，候选里没有的内容它说不出来。
"""
import argparse
import gc
import json
import os
import sys
import time

import numpy as np
import onnxruntime as ort
from PIL import Image
from tokenizers import Tokenizer

MODEL_DIR = os.path.expanduser("~/workspace/models/clip-vit-b32-onnx")
IMG_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".gif"}
MEAN = np.array([0.48145466, 0.4578275, 0.40821073], dtype=np.float32)
STD = np.array([0.26862954, 0.26130258, 0.27577711], dtype=np.float32)

# 默认候选标签: (英文提示词, 中文显示名)。CLIP 英文效果最好，中文只做对照显示。
DEFAULT_LABELS = [
    ("a photo of a man", "男人"), ("a photo of a woman", "女人"),
    ("a photo of a child", "小孩"), ("a group of people", "一群人"),
    ("a cat", "猫"), ("a dog", "狗"), ("a bird", "鸟"), ("a fish", "鱼"),
    ("a horse", "马"), ("a wild animal", "野生动物"),
    ("a car", "汽车"), ("a motorcycle", "摩托车"), ("a bicycle", "自行车"),
    ("a train", "火车"), ("an airplane", "飞机"), ("a boat", "船"),
    ("a house", "房子"), ("a building", "建筑楼房"), ("a city street", "城市街道"),
    ("an indoor room", "室内房间"), ("a kitchen", "厨房"),
    ("mountains", "山"), ("a forest with trees", "森林树木"),
    ("the sea and beach", "大海沙滩"), ("a river or lake", "河流湖泊"),
    ("a flower", "花"), ("grassland", "草原"), ("snow", "雪景"),
    ("the sky with clouds", "天空云朵"), ("a sunset", "日落晚霞"),
    ("night scene with stars", "夜景星空"), ("the moon", "月亮"),
    ("food on a plate", "食物菜肴"), ("fruit", "水果"), ("a drink", "饮料"),
    ("a cartoon or anime drawing", "卡通动漫图"), ("a painting", "绘画作品"),
    ("a screenshot of a phone or computer", "手机电脑截图"),
    ("a document with text", "带文字的文档"), ("a poster", "海报"),
    ("clothing", "衣服"), ("shoes", "鞋子"), ("a bag", "包"),
    ("a phone", "手机"), ("a computer", "电脑"),
    ("a landscape photo", "风景照"), ("a portrait photo", "人物特写"),
    ("a close-up of an object", "物品特写"),
]


def make_session(path):
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 2
    opts.inter_op_num_threads = 1
    return ort.InferenceSession(path, sess_options=opts,
                                providers=["CPUExecutionProvider"])


def encode_labels(labels):
    """labels: list[str] 英文提示词 -> 归一化文本向量 [n,512]"""
    tok = Tokenizer.from_file(os.path.join(MODEL_DIR, "tokenizer.json"))
    ids = []
    for text in labels:
        enc = tok.encode(text).ids[:77]
        enc = enc + [49407] * (77 - len(enc))  # CLIP pad = eos id
        ids.append(enc)
    sess = make_session(os.path.join(MODEL_DIR, "text_model_quantized.onnx"))
    embeds = sess.run(None, {"input_ids": np.array(ids, dtype=np.int64)})[0]
    del sess
    gc.collect()
    embeds = embeds / np.linalg.norm(embeds, axis=-1, keepdims=True)
    return embeds.astype(np.float32)


def preprocess(path):
    img = Image.open(path).convert("RGB")
    w, h = img.size
    scale = 224 / min(w, h)
    img = img.resize((round(w * scale), round(h * scale)), Image.BICUBIC)
    w, h = img.size
    left, top = (w - 224) // 2, (h - 224) // 2
    img = img.crop((left, top, left + 224, top + 224))
    arr = np.asarray(img, dtype=np.float32) / 255.0
    arr = (arr - MEAN) / STD
    return arr.transpose(2, 0, 1)[None].astype(np.float32)


def main():
    ap = argparse.ArgumentParser(description="批量图片打标签")
    ap.add_argument("folder", help="图片文件夹（或单张图片路径）")
    ap.add_argument("--topk", type=int, default=5)
    ap.add_argument("--out", default=None, help="结果 JSON 路径，默认写到文件夹内 image_tags.json")
    ap.add_argument("--labels", default=None, help="逗号分隔的英文候选标签")
    ap.add_argument("--labels-file", default=None, help="每行 english|中文名")
    args = ap.parse_args()

    if args.labels_file:
        pairs = []
        with open(args.labels_file, encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                en, _, zh = line.partition("|")
                pairs.append((en.strip(), zh.strip() or en.strip()))
    elif args.labels:
        pairs = [(s.strip(), s.strip()) for s in args.labels.split(",") if s.strip()]
    else:
        pairs = DEFAULT_LABELS
    prompts = [p[0] for p in pairs]
    names = [p[1] for p in pairs]

    if os.path.isfile(args.folder):
        files = [args.folder]
        out_path = args.out or os.path.join(os.path.dirname(os.path.abspath(args.folder)),
                                            "image_tags.json")
    else:
        files = sorted(os.path.join(args.folder, f) for f in os.listdir(args.folder)
                       if os.path.splitext(f)[1].lower() in IMG_EXTS)
        out_path = args.out or os.path.join(args.folder, "image_tags.json")
    if not files:
        print("没有找到图片", file=sys.stderr)
        return 1

    t0 = time.time()
    text_embeds = encode_labels(prompts)
    t_labels = time.time() - t0

    sess = make_session(os.path.join(MODEL_DIR, "vision_model_quantized.onnx"))
    results = []
    times = []
    for path in files:
        t1 = time.time()
        try:
            pixel = preprocess(path)
            img_embed = sess.run(None, {"pixel_values": pixel})[0][0]
        except Exception as e:  # 单张坏图不中断整批
            results.append({"file": os.path.basename(path), "error": str(e)})
            print(f"{os.path.basename(path)}: 读取失败 {e}")
            continue
        img_embed = img_embed / np.linalg.norm(img_embed)
        sims = text_embeds @ img_embed
        probs = np.exp(sims * 100.0)
        probs = probs / probs.sum()
        order = np.argsort(-sims)[:args.topk]
        tags = [{"label": names[i], "prompt": prompts[i],
                 "score": round(float(sims[i]), 4),
                 "prob": round(float(probs[i]), 4)} for i in order]
        dt = time.time() - t1
        times.append(dt)
        results.append({"file": os.path.basename(path), "tags": tags,
                        "seconds": round(dt, 2)})
        print(f"{os.path.basename(path)}: " +
              ", ".join(f"{t['label']}({t['prob']:.0%})" for t in tags) +
              f"  [{dt:.1f}s]")

    payload = {"labels": names, "label_encode_seconds": round(t_labels, 2),
               "avg_seconds_per_image": round(float(np.mean(times)), 2) if times else None,
               "results": results}
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    print(f"\n共 {len(files)} 张，标签编码 {t_labels:.1f}s，"
          f"平均每张 {payload['avg_seconds_per_image']}s，结果存到 {out_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
