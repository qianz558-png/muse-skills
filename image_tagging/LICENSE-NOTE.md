# 来源与许可证

- 模型：CLIP ViT-B/32（OpenAI 发布，MIT 许可证），用的是 Xenova 在 Hugging Face 上的 ONNX 量化转换版 `Xenova/clip-vit-base-patch32`，只取了视觉/文本两个量化模型文件和分词器。
- 运行库：onnxruntime、numpy、pillow、tokenizers（均为开源许可证，pip 官方源安装）。
- 本技能的脚本和说明是自己写的，没有复制上游代码。
