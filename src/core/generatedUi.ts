// Optional declarative message widgets. No executable code, external URL or arbitrary backend action.
export const UI_KINDS = ['infrastructure','model-config','agents','orbital','scene-3d','chart','table','form','controls','terminal','security','missions','network','files','code','diff','desktop','media','calendar','timer','devops','workflow','math','simulation','permissions','poll','tabs','checklist'] as const;
export type UiKind = typeof UI_KINDS[number];
export type UiField = {label:string; type:'text'|'number'|'range'|'checkbox'|'select'|'date'; value:string; min:number; max:number; options:string[]};
export type GeneratedUi = {kind:UiKind; title:string; description:string; text:string; secondaryText:string; items:string[]; columns:string[]; rows:string[][]; points:{label:string;value:number}[]; fields:UiField[]; chartType:'line'|'bar'|'pie'|'area'|'scatter'};
const str = (v:unknown,n=500) => typeof v==='string' ? v.slice(0,n) : '';
const arr = (v:unknown) => Array.isArray(v) ? v : [];
const obj = (v:unknown):Record<string,unknown> => v && typeof v==='object' && !Array.isArray(v) ? v as Record<string,unknown> : {};
const num = (v:unknown,fallback=0) => typeof v==='number' && Number.isFinite(v) ? Math.max(-1e9,Math.min(1e9,v)) : fallback;
export function validateGeneratedUi(value:unknown):GeneratedUi|null {
 const o=obj(value);
 if (!UI_KINDS.includes(o.kind as UiKind)) return null;
 const fields=arr(o.fields).slice(0,20).map(v=>{const f=obj(v); const type=['text','number','range','checkbox','select','date'].includes(String(f.type))?f.type as UiField['type']:'text'; const min=num(f.min,0), max=Math.max(min,num(f.max,100)); return {label:str(f.label,100)||'Pole',type,value:typeof f.value==='boolean'||typeof f.value==='number'?String(f.value):str(f.value),min,max,options:arr(f.options).slice(0,30).map(x=>str(x,120)).filter(Boolean)};});
 return {kind:o.kind as UiKind,title:str(o.title,160)||String(o.kind),description:str(o.description,1000),text:str(o.text,16000),secondaryText:str(o.secondaryText,16000),items:arr(o.items).slice(0,60).map(x=>str(x,300)).filter(Boolean),columns:arr(o.columns).slice(0,12).map(x=>str(x,100)),rows:arr(o.rows).slice(0,200).map(r=>arr(r).slice(0,12).map(c=>typeof c==='number'||typeof c==='boolean'?String(c):str(c,500))),points:arr(o.points).slice(0,100).map(p=>{const q=obj(p);return {label:str(q.label,100),value:num(q.value)};}),fields,chartType:['line','bar','pie','area','scatter'].includes(String(o.chartType))?o.chartType as GeneratedUi['chartType']:'bar'};
}
export function parseGeneratedUi(content:string):{text:string;widgets:GeneratedUi[]} {
 const widgets:GeneratedUi[]=[];
 const text=content.replace(/(?:^|\n)\x60{3}shadow-ui[ \t]*\r?\n([\s\S]*?)\r?\n\x60{3}(?=\r?\n|$)/g,(block,body:string)=>{
  if(body.length>64000||widgets.length>=8)return block;
  try {const values=JSON.parse(body);const parsed=(Array.isArray(values)?values:[values]).slice(0,8-widgets.length).map(validateGeneratedUi);if(!parsed.length||parsed.some(v=>!v))return block;widgets.push(...parsed as GeneratedUi[]);return '\n';}catch{return block;}
 });
 return {text:text.trim(),widgets};
}
export const GENERATED_UI_INSTRUCTION = 'Opcjonalny format wizualizacji Shadow UI: możesz dowolnie łączyć tekst i osobne bloki Markdown z językiem shadow-ui, zawierające wyłącznie JSON (obiekt lub tablica do 8 obiektów). Każdy obiekt: kind, title, description, text, secondaryText, items (tablica tekstów), columns, rows (tablice komórek), points ([{label,value:number}]), chartType (line/bar/pie/area/scatter), fields ([{label,type:text/number/range/checkbox/select/date,value,min,max,options}]). Dozwolone kind: '+UI_KINDS.join(', ')+'. Dane liczbowe podawaj tylko gdy znane albo oznaczone jako przykład. Panel infrastruktury odczytuje stan aplikacji. Kontrolki nie wykonują kodu ani automatycznych operacji; operator sam decyduje o wysłaniu danych. Format jest opcjonalny, nie zastępuje zwykłej swobodnej rozmowy.';
