#!/usr/bin/env python3
"""本机 OCR：RapidOCR（onnxruntime，离线）。
用法: ocr.py <图片路径> [语言]   语言: ch(默认简体+英文) chinese_cht en japan korean
输出: 每行一条识别文本。"""
import sys

from rapidocr import LangRec, ModelType, OCRVersion, RapidOCR

LANGS = {
    "ch": LangRec.CH,
    "chinese_cht": LangRec.CHINESE_CHT,
    "en": LangRec.EN,
    "japan": LangRec.JAPAN,
    "korean": LangRec.KOREAN,
}


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    img = sys.argv[1]
    lang = sys.argv[2] if len(sys.argv) > 2 else "ch"
    if lang not in LANGS:
        print(f"不支持的语言: {lang}，可选: {', '.join(LANGS)}")
        return 2
    params = {"Rec.lang_type": LANGS[lang]}
    if lang == "korean":
        # 默认 PP-OCRv6 small 不含韩文，韩文用 PP-OCRv5 mobile 模型（已下载在本机）
        params.update(
            {"Rec.ocr_version": OCRVersion.PPOCRV5, "Rec.model_type": ModelType.MOBILE}
        )
    engine = RapidOCR(params=params)
    result = engine(img)
    for line in result.txts or []:
        print(line)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
