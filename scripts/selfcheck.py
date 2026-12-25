from pathlib import Path
import json
from server.kruchok.scan import scan
from server.kruchok.ocr import ocr_status
from server.kruchok.classifier import model
from server.kruchok.saliency import onnx_model
ROOT=Path(__file__).resolve().parents[1]
assert ocr_status()["available"],ocr_status()
assert model() and onnx_model()
for name in ["pressure","neutral"]:
 r=scan((ROOT/"demo"/(name+".png")).read_bytes())
 print(name,json.dumps({"awmi":r["awmi"],"counts":r["counts"],"blocks":len(r["blocks"]),"timings_ms":r["timings_ms"]},ensure_ascii=False))
 assert r["awmi"]>0 if name=="pressure" else r["awmi"]==0
print("SELF-CHECK OK")
