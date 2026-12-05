export interface IllustratedProp {
  kind: 'child'|'adult'|'object'; label: string; color: string;
  from: [number,number]; to: [number,number]; paths: {d:string;fill:string}[];
  endPaths?: {d:string;fill:string}[];
}
export interface IllustratedBoard {
  graphic?: {kind:'list';items:string[]} | {kind:'counter';label:string;unit:string;from:number;to:number};
  setting: string; before: string; after: string; background: string; scenery?: IllustratedProp['paths']; props: IllustratedProp[];
}

export function diagnoseIllustratedBoard(value: unknown, error: unknown): {field?:string;rejectedValue?:unknown;fixPlan:string[]} {
  const message=error instanceof Error?error.message:'';
  const fieldMatch=/^(graphic\.items\[\d+\]|[^：]+)/.exec(message);
  const field=fieldMatch?.[1];
  let rejectedValue:unknown;
  if(field?.startsWith('graphic.items[')){
    const index=Number(/graphic\.items\[(\d+)\]/.exec(field)?.[1]);
    const board=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
    const graphic=board.graphic&&typeof board.graphic==='object'&&!Array.isArray(board.graphic)?board.graphic as Record<string,unknown>:{};
    if(Array.isArray(graphic.items))rejectedValue=graphic.items[index];
  }
  const fixPlan:string[]=[];
  if(typeof rejectedValue==='string')fixPlan.push(`將「${rejectedValue}」縮短到 14 個字以內（目前 ${rejectedValue.length} 字）；保留動作或關鍵結果，不改動其他項目。`);
  if(message.includes('endPaths'))fixPlan.push('檢查 props 的 kind 是否為 object，並確認 endPaths 是 1–16 個輪廓物件。');
  if(message.includes('分鏡文字'))fixPlan.push('逐欄檢查 setting、before、after、label 的文字長度與空白。');
  if(message.includes('場景背景')||message.includes('background'))fixPlan.push('補上 non-empty scenery 陣列，並提供有效的 RRGGBB 背景色。');
  if(!fixPlan.length)fixPlan.push(message?'先依欄位錯誤修正原始 JSON，再重畫此幕。':'檢查原始 JSON 結構，再重畫此幕。');
  return {field, rejectedValue, fixPlan};
}

export function parseIllustratedBoard(value: unknown): IllustratedBoard {
  const record=(item:unknown,field:string):Record<string,unknown>=>{
    if(!item||typeof item!=='object'||Array.isArray(item)) throw Error(`${field}：預期 JSON 物件，收到 ${item===null?'null':Array.isArray(item)?'array':typeof item}`);
    return item as Record<string,unknown>;
  };
  const text=(item:unknown,max:number,field:string)=>{if(typeof item!=='string'||!item.trim()||item.length>max)throw Error(`${field}：需為 1–${max} 字的非空文字${typeof item==='string'?`（收到 ${item.length} 字）`:''}`);return item.trim();};
  const color=(item:unknown,field:string)=>{
    const value=typeof item==='string'?item.trim():'';
    const hex=/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(value)?.[1];
    if(hex)return '#'+(hex.length===3?Array.from(hex,digit=>digit+digit).join(''):hex);
    const rgb=/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(value)?.slice(1).map(Number);
    if(rgb?.every(channel=>channel<=255))return '#'+rgb.map(channel=>channel.toString(16).padStart(2,'0')).join('');
    throw Error(`${field}：無效的插畫色碼，請使用 #RRGGBB（例如 #557744）`);
  };
  const point=(item:unknown):[number,number]=>{
    if(!Array.isArray(item)||item.length!==2||!item.every(value=>Number.isFinite(value)&&value>=0&&value<=100))throw Error('插畫座標必須是畫布上的百分比 [x,y]，x 建議 10–90、y 建議 20–77');
    return [Math.max(10,Math.min(90,item[0])),Math.max(20,Math.min(77,item[1]))];
  };
  const board=record(value,'board');
  let graphic:IllustratedBoard['graphic'];
  if(board.graphic!=null){
    const info=record(board.graphic,'graphic');
    if(info.kind==='list' && Array.isArray(info.items) && info.items.length>=2 && info.items.length<=4){
      graphic={kind:'list',items:info.items.map((item,index)=>text(item,14,`graphic.items[${index}]`))};
    }else if(info.kind==='counter' && typeof info.from==='number' && typeof info.to==='number' && [info.from,info.to].every(number=>Number.isSafeInteger(number)&&Math.abs(number)<=999999) && info.from!==info.to){
      graphic={kind:'counter',from:info.from,to:info.to,label:text(info.label,14,'graphic.label'),unit:text(info.unit,6,'graphic.unit')};
    }else throw Error('資訊圖需要 2–4 個短項目或有效的整數與單位');
  }
  const shapePath=(field:string)=>(item:unknown,index:number)=>{const path=`${field}[${index}]`,shape=record(item,path),d=text(shape.d,1800,`${path}.d`);if(!/^M[\d\s.,+\-MLHVCSQTAZmlhvcsqtaz]+$/i.test(d))throw Error(`${path}.d：無效的插畫輪廓`);return {d,fill:color(shape.fill,`${path}.fill`)};};
  if(board.scenery!==undefined&&(!Array.isArray(board.scenery)||!board.scenery.length||board.scenery.length>20))throw Error('插畫背景圖層不完整');
  if(!Array.isArray(board.props)||board.props.length<1||board.props.length>5)throw Error('每幕需要一至五個插畫物件');
  return {graphic,setting:text(board.setting,44,'setting'),before:text(board.before,44,'before'),after:text(board.after,44,'after'),background:color(board.background,'background'),scenery:Array.isArray(board.scenery)?board.scenery.map(shapePath('scenery')):undefined,props:board.props.map((item,index)=>{
    const field=`props[${index}]`,prop=record(item,field),kind=prop.kind;
    if(kind!=='child'&&kind!=='adult'&&kind!=='object')throw Error('不支援的插畫角色');
    const paths=prop.paths??[];
    if(!Array.isArray(paths)||paths.length>16||(kind==='object'&&!paths.length))throw Error('道具缺少插畫輪廓');
    if(prop.endPaths!=null&&(kind!=='object'||!Array.isArray(prop.endPaths)||!prop.endPaths.length||prop.endPaths.length>16))throw Error(`${field}.endPaths：僅限 object 道具，需有 1–16 個輪廓或省略此欄位`);
    return {kind,label:text(prop.label,18,`${field}.label`),color:color(prop.color,`${field}.color`),from:point(prop.from),to:point(prop.to),paths:paths.map(shapePath(`${field}.paths`)),endPaths:Array.isArray(prop.endPaths)?prop.endPaths.map(shapePath(`${field}.endPaths`)):undefined};
  })};
}