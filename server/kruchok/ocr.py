"""Tesseract subprocess exclusively stdin/stdout: no screenshot file."""
import csv, subprocess
from collections import defaultdict
from io import BytesIO,StringIO
from functools import lru_cache
from .config import TESSERACT,TESSDATA,OCR_LANG

class OcrError(RuntimeError): pass

@lru_cache(maxsize=1)
def ocr_status():
    try:
        p=subprocess.run([TESSERACT,"--tessdata-dir",str(TESSDATA),"--list-langs"],capture_output=True,timeout=5,check=True)
        langs=p.stdout.decode(errors="replace").splitlines()[1:]
        return {"available":all(l in langs for l in OCR_LANG.split("+")),"languages":langs,"configured":OCR_LANG}
    except (OSError,subprocess.SubprocessError):
        return {"available":False,"languages":[],"configured":OCR_LANG}

def parse_tsv(tsv, scale=1.0, bounds=None):
    rows=csv.DictReader(StringIO(tsv),delimiter="\t")
    grouped=defaultdict(list)
    for r in rows:
        try:
            if r.get("level")!="5" or not r.get("text","").strip():continue
            conf=float(r["conf"])
            if conf<18: continue
            x,y,w,h=[int(r[k])/scale for k in ("left","top","width","height")]
            box=[round(x),round(y),round(x+w),round(y+h)]
            if bounds:box=[max(0,min(box[0],bounds[0])),max(0,min(box[1],bounds[1])),max(0,min(box[2],bounds[0])),max(0,min(box[3],bounds[1]))]
            if box[2]<=box[0] or box[3]<=box[1]:continue
            grouped[(r["block_num"],r["par_num"],r["line_num"])].append((r["text"].strip(),box,conf))
        except (ValueError,TypeError,KeyError):continue
    def merge_box(items):
        return [min(x[0] for x in items),min(x[1] for x in items),max(x[2] for x in items),max(x[3] for x in items)]
    paragraphs=defaultdict(list)
    for (bn,pn,ln),words in grouped.items():
        paragraphs[(bn,pn)].append({"text":" ".join(w[0] for w in words),"bbox":merge_box([w[1] for w in words]),"confidence":sum(w[2] for w in words)/len(words)})
    blocks=[]
    for lines in paragraphs.values():
        lines.sort(key=lambda l:(l["bbox"][1],l["bbox"][0]))
        # Group only close lines with compatible horizontal alignment.
        chunks=[]
        for line in lines:
            if chunks:
                p=chunks[-1][-1]["bbox"];c=line["bbox"]; height=max(p[3]-p[1],c[3]-c[1])
                minimum=max(1,min(p[3]-p[1],c[3]-c[1]))
                same=abs(c[0]-p[0])<max(30,height*1.5) and c[1]-p[3]<=minimum*.85 and height/minimum<=1.45
            else:same=False
            if same:chunks[-1].append(line)
            else:chunks.append([line])
        for chunk in chunks:
            blocks.append({"text":" ".join(l["text"] for l in chunk),"bbox":merge_box([l["bbox"] for l in chunk]),"ocr_confidence":round(sum(l["confidence"] for l in chunk)/len(chunk)/100,3),"lines":chunk})
    return sorted(blocks,key=lambda b:(b["bbox"][1],b["bbox"][0]))

def recognize(image):
    if not ocr_status()["available"]:raise OcrError("OCR недоступен. Проверьте Tesseract и языковые модели.")
    max_side=max(image.size)
    scale=min(1.0,2400/max_side)
    if max_side<900:scale=min(2.0,1350/max_side)
    processed=image.resize((max(1,round(image.width*scale)),max(1,round(image.height*scale)))) if scale!=1 else image
    buf=BytesIO();processed.save(buf,"PNG")
    try:
        p=subprocess.run([TESSERACT,"stdin","stdout","--tessdata-dir",str(TESSDATA),"-l",OCR_LANG,"--psm","3","-c","tessedit_create_tsv=1"],input=buf.getvalue(),stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=35,check=True)
    except (OSError,subprocess.SubprocessError) as exc:
        raise OcrError("Не удалось выполнить OCR. Попробуйте снимок меньшего размера.") from exc
    return parse_tsv(p.stdout.decode("utf-8",errors="replace"),scale,image.size)
