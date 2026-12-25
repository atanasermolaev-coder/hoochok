import time
import numpy as np
from .ingest import decode_image
from .ocr import recognize
from .classifier import classify,model
from .saliency import attention,heatmap_png,onnx_model

def fuse(blocks,a,width,height):
    """Allocate overlapping blocks once, by max evidence severity then OCR confidence."""
    ah,aw=a.shape
    used=np.zeros((ah,aw),bool)
    ordered=sorted(blocks,key=lambda b:(-b["strength"],-b["ocr_confidence"],b["id"]))
    awmi=0
    for b in ordered:
        x1,y1,x2,y2=b["bbox"]
        l=max(0,min(aw,int(x1*aw/width)));t=max(0,min(ah,int(y1*ah/height)))
        r=max(l,min(aw,int(np.ceil(x2*aw/width))));d=max(t,min(ah,int(np.ceil(y2*ah/height))))
        region=a[t:d,l:r];mask=~used[t:d,l:r]
        mass=float(region[mask].sum(dtype=np.float64));used[t:d,l:r]=True
        contribution=mass*b["strength"];awmi+=contribution
        b["attention"]=round(mass,5)
        b["contribution"]=round(contribution,5)
    return round(min(1,max(0,awmi)),5)

def scan(data):
    t=time.perf_counter();image=decode_image(data);t0=time.perf_counter()
    blocks=recognize(image);t1=time.perf_counter()
    for i,b in enumerate(blocks):
        h=b["bbox"][3]-b["bbox"][1]
        b["id"]=f"b{i+1}"
        b["kind"]="заголовок" if h>image.height*.045 else "короткая строка" if len(b["text"])<45 else "текст"
        b["techniques"]=classify(b["text"])
        b["strength"]=max((x["score"] for x in b["techniques"]),default=0)
        b.pop("lines",None)
    t2=time.perf_counter();a=attention(image);t3=time.perf_counter()
    index=fuse(blocks,a,*image.size)
    top=sorted([b for b in blocks if b["techniques"]],key=lambda b:-b["contribution"])[:3]
    counts={}
    for b in blocks:
        for tech in b["techniques"]:counts[tech["code"]]=counts.get(tech["code"],0)+1
    return {"width":image.width,"height":image.height,"awmi":index,"blocks":blocks,
            "heatmap":heatmap_png(a),"top_blocks":[b["id"] for b in top],"counts":counts,
            "warnings":(["Текст не распознан: нулевой индекс не означает отсутствие манипуляций."] if not blocks else [])+
            (["M1 недоступна: используются только объяснимые правила."] if model() is None else [])+
            (["M2 недоступна: используется эвристическая карта внимания."] if onnx_model() is None else [])+
            ["AWMI — эвристический индекс, а не вероятность лжи. Карта — модельный прогноз, не запись взгляда."],
            "timings_ms":{k:round(v*1000,1) for k,v in {"ingest":t0-t,"ocr":t1-t0,"classifier":t2-t1,"saliency":t3-t2,"total":time.perf_counter()-t}.items()}}
