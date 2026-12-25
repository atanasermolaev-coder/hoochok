import type {Scan,Block,Technique} from "../../shared/contracts";

function element<K extends keyof HTMLElementTagNameMap>(tag:K,text?:string,cls?:string):HTMLElementTagNameMap[K]{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
function append<K extends keyof HTMLElementTagNameMap>(p:HTMLElement,tag:K,text?:string,cls?:string){const e=element(tag,text,cls);p.append(e);return e;}
function markText(p:HTMLElement,block:Block,tech:Technique){
    let last=0;
    for(const cue of tech.evidence.slice().sort((a,b)=>a.start-b.start)){
        if(cue.start<last||cue.end>block.text.length||cue.start>=cue.end)continue;
        p.append(document.createTextNode(block.text.slice(last,cue.start)),element("mark",block.text.slice(cue.start,cue.end)));last=cue.end;
    }
    p.append(document.createTextNode(block.text.slice(last)));
}
export class ScanView {
    constructor(private readonly root:HTMLElement,private readonly scan:Scan,private readonly screenshot:string,private readonly save:(result:unknown)=>void){}
    render(){
        const {root,scan}=this;root.replaceChildren();
        append(root,"div",`${scan.awmi.toFixed(3)} / 1`,"score");append(root,"p","AWMI — эвристический индекс, не вероятность лжи.","note");
        const wrap=append(root,"div",undefined,"shot-wrap");const img=append(wrap,"img");img.src=this.screenshot;img.alt="Снимок вкладки";
        const heat=append(wrap,"img",undefined,"heat");heat.src=scan.heatmap;heat.alt="Карта внимания";
        const controls=append(root,"div",undefined,"row");const toggle=append(controls,"button","Карта вкл/выкл","secondary");toggle.onclick=()=>{heat.hidden=!heat.hidden};
        const detail=append(root,"div",undefined,"item");const markers=new Map<string,HTMLButtonElement>();
        const select=(block:Block)=>{for(const [id,button] of markers)button.setAttribute("aria-pressed",String(id===block.id));detail.replaceChildren();append(detail,"h3",block.text);append(detail,"p",`Доля внимания: ${Math.round(block.attention*100)}%; вклад ${block.contribution.toFixed(3)}; OCR ${Math.round(block.ocr_confidence*100)}%`,"small");
            if(!block.techniques.length)append(detail,"p","Явные признаки не найдены; это не гарантия безопасности.","note");
            for(const tech of block.techniques){append(detail,"h3",`${tech.code} · ${tech.name}`);append(detail,"p",`${tech.confidence} · сила сигнала ${(tech.score*100).toFixed(0)}% (не калиброванная вероятность)`,"small");const cues=append(detail,"p",undefined,"quote");markText(cues,block,tech);append(detail,"p",tech.explanation+" "+tech.advice,"small");}
        };
        for(const block of scan.blocks){const button=append(wrap,"button",undefined,"box scan-marker");button.type="button";button.setAttribute("aria-label","Объяснить блок: "+block.text.slice(0,100));button.style.borderColor=block.techniques.length?"#e97836":"#64748b";const [x,y,x2,y2]=block.bbox;Object.assign(button.style,{left:100*x/scan.width+"%",top:100*y/scan.height+"%",width:100*(x2-x)/scan.width+"%",height:100*(y2-y)/scan.height+"%"});button.onclick=()=>select(block);markers.set(block.id,button)}
        const top=append(root,"div",undefined,"item");append(top,"h3","Три ведущих сигнала");if(!scan.top_blocks.length)append(top,"p","Выраженных сигналов нет.","small");
        for(const id of scan.top_blocks){const block=scan.blocks.find(b=>b.id===id);if(!block)continue;const button=append(top,"button",`${block.text.slice(0,110)} · ${block.contribution.toFixed(3)}`,"secondary");button.onclick=()=>select(block);}
        const all=append(root,"details");append(all,"summary","Все текстовые блоки");for(const b of scan.blocks){const btn=append(all,"button",b.text.slice(0,130),"secondary");btn.onclick=()=>select(b)}
        const first=scan.blocks.find(b=>b.id===scan.top_blocks[0])||scan.blocks[0];if(first)select(first);
        for(const warning of scan.warnings)append(root,"p",warning,"small muted");
        const save=append(root,"button","Сохранить текст и итог","secondary");save.onclick=()=>{const {heatmap,...result}=scan;this.save(result);};
    }
}
