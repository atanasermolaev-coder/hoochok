"""Reproduce the portable encoder from a pinned, integrity-checked ONNX export."""

import hashlib
import urllib.request
from pathlib import Path

import onnx
from onnx import TensorProto, helper

ROOT = Path(__file__).resolve().parents[1]
REV = "9a8d2ed31c37246d2a8d4d9f500dc1ca66563114"
BASE = f"https://huggingface.co/onnx-community/rubert-tiny-ONNX/resolve/{REV}/"
HASH = "b57b049fbe8a567203f86b8172b56df1c8c74d1900827ed665ee2efa649c0774"


def main():
    cache = ROOT / ".cache" / "rubert"
    cache.mkdir(parents=True, exist_ok=True)
    raw = cache / "model.onnx"
    if not raw.exists():
        urllib.request.urlretrieve(BASE + "onnx/model_int8.onnx", raw)
    if hashlib.sha256(raw.read_bytes()).hexdigest() != HASH:
        raise ValueError("ONNX source hash mismatch")
    m = onnx.load(raw)
    name = "/bert/encoder/layer.2/output/LayerNorm/Add_1_output_0"
    m.graph.value_info.append(
        helper.make_tensor_value_info(
            name, TensorProto.FLOAT, ["batch_size", "sequence_length", 312]
        )
    )
    encoder = onnx.utils.Extractor(m).extract_model(
        [x.name for x in m.graph.input], [name]
    )
    onnx.checker.check_model(encoder)
    onnx.save(encoder, ROOT / "models" / "rubert-encoder-int8.onnx")
    urllib.request.urlretrieve(
        BASE + "tokenizer.json", ROOT / "models" / "rubert-tokenizer.json"
    )
    print("Encoder exported; run model manifest update after training UI-risk head.")


if __name__ == "__main__":
    main()
