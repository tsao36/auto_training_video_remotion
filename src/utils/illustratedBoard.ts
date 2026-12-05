export interface IllustratedProp {
  kind: 'child'|'adult'|'object'; label: string; color: string;
  from: [number,number]; to: [number,number]; paths: {d:string;fill:string}[];
  endPaths?: {d:string;fill:string}[];
}
export interface IllustratedBoard {
  graphic?: {kind:'list';items:string[]} | {kind:'counter';label:string;unit:string;from:number;to:number};
  setting: string; before: string; after: string; background: string; scenery?: IllustratedProp['paths']; props: IllustratedProp[];
}

export function parseIllustratedBoard(value: unknown): IllustratedBoard {
  const record=(item:unknown):Record<string,unknown>=>{
    if(!item||typeof item!=='object'||Array.isArray(item)) throw Error('分鏡必須為物件');
    return item as Record<string,unknown>;
  };
  const text=(item:unknown,max:number)=>{if(typeof item!=='string'||!item.trim()||item.length>max)throw Error('分鏡文字缺少或過長');return item.trim();};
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
  const board=record(value);
  let graphic:IllustratedBoard['graphic'];
  if(board.graphic!=null){
    const info=record(board.graphic);
    if(info.kind==='list' && Array.isArray(info.items) && info.items.length>=2 && info.items.length<=4){
      graphic={kind:'list',items:info.items.map(item=>text(item,14))};
    }else if(info.kind==='counter' && typeof info.from==='number' && typeof info.to==='number' && [info.from,info.to].every(number=>Number.isSafeInteger(number)&&Math.abs(number)<=999999) && info.from!==info.to){
      graphic={kind:'counter',from:info.from,to:info.to,label:text(info.label,14),unit:text(info.unit,6)};
    }else throw Error('資訊圖需要 2–4 個短項目或有效的整數與單位');
  }
  const shapePath=(field:string)=>(item:unknown,index:number)=>{const shape=record(item),d=text(shape.d,1800);if(!/^M[\d\s.,+\-MLHVCSQTAZmlhvcsqtaz]+$/i.test(d))throw Error('無效的插畫輪廓');return {d,fill:color(shape.fill,`${field}[${index}].fill`)};};
  if(board.scenery!==undefined&&(!Array.isArray(board.scenery)||!board.scenery.length||board.scenery.length>20))throw Error('插畫背景圖層不完整');
  if(!Array.isArray(board.props)||board.props.length<1||board.props.length>5)throw Error('每幕需要一至五個插畫物件');
  return {graphic,setting:text(board.setting,44),before:text(board.before,44),after:text(board.after,44),background:color(board.background,'background'),scenery:Array.isArray(board.scenery)?board.scenery.map(shapePath('scenery')):undefined,props:board.props.map((item,index)=>{
    const prop=record(item),kind=prop.kind;
    if(kind!=='child'&&kind!=='adult'&&kind!=='object')throw Error('不支援的插畫角色');
    const paths=prop.paths??[];
    if(!Array.isArray(paths)||paths.length>16||(kind==='object'&&!paths.length))throw Error('道具缺少插畫輪廓');
    if(prop.endPaths!=null&&(kind!=='object'||!Array.isArray(prop.endPaths)||!prop.endPaths.length||prop.endPaths.length>16))throw Error('結束畫格的道具輪廓無效');
    const field=`props[${index}]`;
    return {kind,label:text(prop.label,18),color:color(prop.color,`${field}.color`),from:point(prop.from),to:point(prop.to),paths:paths.map(shapePath(`${field}.paths`)),endPaths:Array.isArray(prop.endPaths)?prop.endPaths.map(shapePath(`${field}.endPaths`)):undefined};
  })};
}