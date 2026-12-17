#!/usr/bin/env python3
"""VoxCPM-0.5B 本机离线中文配音/声音克隆。

只读取本机模型，不联网，不加载降噪器，不做 torch.compile。
为降低内存峰值，模型先在 meta device 上建结构，再用 mmap 方式
把 checkpoint 张量 assign 进去；权重页可由系统回收。
"""

from __future__ import annotations

import argparse
import gc
import json
import os
import resource
import time
from pathlib import Path

# 必须在导入 transformers / huggingface_hub 前设置，确保离线。
os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

DEFAULT_MODEL = Path.home() / "workspace/models/voxcpm-0.5b"


def peak_rss_mb() -> float:
    # Linux ru_maxrss 单位 KiB。
    return resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024.0


def load_model(model_dir: Path):
    import torch
    import torchaudio
    import soundfile as sf
    from transformers import LlamaTokenizerFast
    from voxcpm.model.utils import get_dtype
    from voxcpm.model.voxcpm import VoxCPMConfig, VoxCPMModel
    from voxcpm.modules.audiovae import AudioVAE

    # 本机 torchaudio 的 load 需要额外 TorchCodec；用已装的 soundfile
    # 提供同等接口，避免再装大依赖。只处理本地 wav/flac 等文件。
    def _load_with_soundfile(path, *args, **kwargs):
        data, sample_rate = sf.read(str(path), always_2d=True, dtype="float32")
        # soundfile: (samples, channels) -> torchaudio: (channels, samples)
        return torch.from_numpy(data.T.copy()), int(sample_rate)

    torchaudio.load = _load_with_soundfile

    # VoxCPM 1.0.5 在 forward_step 里传一维 attn_mask；本机 CPU 版
    # torch 的 SDPA 不接受这种广播形式。只把一维 mask 扩成
    # (1, 1, 1, kv_len)，其余参数原样转交官方实现。
    _orig_sdpa = torch.nn.functional.scaled_dot_product_attention

    def _sdpa_cpu_compat(query, key, value, attn_mask=None, *args, **kwargs):
        if attn_mask is not None and attn_mask.dim() == 1:
            attn_mask = attn_mask.view(1, 1, 1, -1)
        return _orig_sdpa(query, key, value, attn_mask=attn_mask, *args, **kwargs)

    torch.nn.functional.scaled_dot_product_attention = _sdpa_cpu_compat

    config = VoxCPMConfig.model_validate_json(
        (model_dir / "config.json").read_text(encoding="utf-8")
    )
    # 明确 CPU，避免配置里的 cuda 在无显卡机器上产生歧义。
    config.device = "cpu"
    tokenizer = LlamaTokenizerFast.from_pretrained(
        str(model_dir), local_files_only=True
    )

    # meta device 只建结构，不分配随机权重；构造器里的 KV cache
    # 明确指定 CPU，仍会正常分配。
    with torch.device("meta"):
        model = VoxCPMModel(config, tokenizer, AudioVAE())
    model = model.to(get_dtype(config.dtype))
    model.audio_vae = model.audio_vae.to(torch.float32)

    vae_state = torch.load(
        model_dir / "audiovae.pth",
        map_location="cpu",
        weights_only=True,
        mmap=True,
    )["state_dict"]
    state = torch.load(
        model_dir / "pytorch_model.bin",
        map_location="cpu",
        weights_only=True,
        mmap=True,
    )["state_dict"]
    for key, value in vae_state.items():
        state[f"audio_vae.{key}"] = value
    del vae_state

    # assign=True 直接采用 mmap 张量，不再复制一份完整权重。
    model.load_state_dict(state, strict=True, assign=True)
    del state

    # RoPE 的 inv_freq/cos/sin 是 non-persistent buffer，不在 checkpoint
    # 里，meta 建模后仍留在 meta device；按官方公式在 CPU 重算。
    for module in model.modules():
        for name, _buffer in list(module.named_buffers(recurse=False)):
            # inv_freq 处理时会连带重算 cos/sin，须看当前值而非快照。
            buffer = getattr(module, name)
            if buffer is None or buffer.device.type != "meta":
                continue
            if name == "inv_freq" and hasattr(module, "base") and hasattr(module, "dim"):
                inv_freq = 1.0 / (
                    module.base
                    ** (torch.arange(0, module.dim, 2).float() / module.dim)
                )
                module.register_buffer("inv_freq", inv_freq, persistent=False)
                # 官方构造时缓存 32768 位置；本机推理 KV 上限 4096，
                # 只重算 4096 位置，省内存且覆盖脚本允许的序列长度。
                module._set_cos_sin_cache(
                    seq_len=min(4096, module.max_position_embeddings),
                    device=torch.device("cpu"),
                    dtype=torch.float32,
                )
            elif buffer.numel() == 0:
                module.register_buffer(
                    name, torch.empty(0), persistent=False
                )
            else:
                raise RuntimeError(f"未物化的 meta buffer：{name} {tuple(buffer.shape)}")
    meta_params = [n for n, p in model.named_parameters() if p.device.type == "meta"]
    if meta_params:
        raise RuntimeError(f"未物化的 meta 参数：{meta_params[:5]}")

    gc.collect()
    return model.eval().optimize(disable=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="VoxCPM-0.5B 本机中文配音/克隆")
    parser.add_argument("text", help="要念的中文文本")
    parser.add_argument("output", type=Path, help="输出 wav 路径")
    parser.add_argument("--prompt-wav", type=Path, help="参考声音 wav（克隆时与 --prompt-text 一起给）")
    parser.add_argument("--prompt-text", help="参考声音对应的文字")
    parser.add_argument("--model-dir", type=Path, default=DEFAULT_MODEL)
    parser.add_argument("--timesteps", type=int, default=10, help="推理步数，默认 10")
    parser.add_argument("--cfg", type=float, default=2.0, help="CFG，默认 2.0")
    parser.add_argument("--max-len", type=int, default=300, help="最大音频 patch 数，默认 300")
    parser.add_argument("--threads", type=int, default=2, help="CPU 线程数，默认 2")
    parser.add_argument("--seed", type=int, default=42, help="随机种子，默认 42")
    parser.add_argument(
        "--normalize",
        action="store_true",
        help="用 wetext 做文本规范化（数字、英文等）；普通中文可不开",
    )
    args = parser.parse_args()

    if bool(args.prompt_wav) != bool(args.prompt_text):
        parser.error("--prompt-wav 和 --prompt-text 必须一起给")
    if args.prompt_wav and not args.prompt_wav.is_file():
        parser.error(f"参考声音不存在：{args.prompt_wav}")
    if not args.model_dir.is_dir():
        parser.error(f"模型目录不存在：{args.model_dir}")

    import torch
    import soundfile as sf

    torch.manual_seed(args.seed)
    torch.set_num_threads(max(1, args.threads))
    try:
        torch.set_num_interop_threads(1)
    except RuntimeError:
        pass

    text = " ".join(args.text.replace("\n", " ").split())
    if args.normalize:
        from voxcpm.utils.text_normalize import TextNormalizer

        text = TextNormalizer().normalize(text)

    started = time.perf_counter()
    model = load_model(args.model_dir)
    loaded = time.perf_counter()

    kwargs = dict(
        target_text=text,
        min_len=2,
        max_len=args.max_len,
        inference_timesteps=args.timesteps,
        cfg_value=args.cfg,
        # 与官方 wrapper 默认一致：生成过长疑似重复时最多重试 3 次。
        retry_badcase=True,
        retry_badcase_max_times=3,
        retry_badcase_ratio_threshold=6.0,
    )
    if args.prompt_wav:
        kwargs.update(
            prompt_text=args.prompt_text,
            prompt_wav_path=str(args.prompt_wav),
        )
    wav = model.generate(**kwargs)
    generated = time.perf_counter()

    audio = wav.squeeze(0).detach().cpu().float().numpy()
    # 实测原始输出峰值偏低；只提升不过载的峰值到约 -1 dBFS。
    peak = float(abs(audio).max()) if len(audio) else 0.0
    if 0.0 < peak < 0.89:
        audio = audio * min(0.89 / peak, 4.0)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(args.output), audio, int(model.sample_rate), subtype="PCM_16")

    result = {
        "output": str(args.output),
        "sample_rate": int(model.sample_rate),
        "duration_seconds": round(len(audio) / float(model.sample_rate), 3),
        "load_seconds": round(loaded - started, 3),
        "generate_seconds": round(generated - loaded, 3),
        "total_seconds": round(generated - started, 3),
        "peak_rss_mb": round(peak_rss_mb(), 1),
        "clone": bool(args.prompt_wav),
        "timesteps": args.timesteps,
        "threads": args.threads,
    }
    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
