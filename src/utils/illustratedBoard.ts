export interface IllustratedProp {
  kind: 'child'|'adult'|'object'; label: string; color: string;
  from: [number,number]; to: [number,number]; paths: {d:string;fill:string}[];
  endPaths?: {d:string;fill:string}[];
  objectId?: string;
  studioAsset?: IllustratedStudioAsset;
}
export interface IllustratedStudioAsset {
  id: string; name: string; englishName?: string; scriptMention?: string; category: 'character'|'item'|'other'|'background';
  style: 'vector'|'3d'|'uploaded'; pose: 'standing'|'presenting'|'inspecting';
  skin: string; hair: string; shirt: string; accent: string;
  artStyle?: 'editorial-vector'|'technical-3d'|'flat-isometric'|'clay-render'|'blueprint';
  imageUrl?: string; modelUrl?: string;
  sketchfabUid?: string; sourceName?: string; license?: string; licenseUrl?: string; sketchfabUrl?: string;
}
export interface IllustratedBoard {
  graphic?: {kind:'list';items:string[]} | {kind:'counter';label:string;unit:string;from:number;to:number};
  setting: string; before: string; after: string; background: string; scenery?: IllustratedProp['paths']; props: IllustratedProp[];
}

export interface IllustratedObjectCatalogEntry {
  id: string;
  name: string;
  description: string;
  aliases: string[];
  renderAs?: 'ble-advertising-frame';
  segments?: Array<{ label: string; fill: string; weight: number }>;
}

export const ILLUSTRATED_OBJECT_CATALOG: IllustratedObjectCatalogEntry[] = [
  {
    id: 'ble-advertising-packet',
    name: 'BLE 廣播封包',
    description: 'Bluetooth Low Energy advertising packet frame with preamble, access address, PDU header, advertiser address and advertising data, and CRC.',
    aliases: ['廣播包', '廣播封包', 'advertising packet', 'BLE advertising packet', 'ADV packet'],
    renderAs: 'ble-advertising-frame',
    segments: [
      { label: 'PREAMBLE', fill: '#B9D7F2', weight: 14 },
      { label: 'ACCESS ADDR', fill: '#78B9AD', weight: 24 },
      { label: 'PDU HDR', fill: '#F3C46B', weight: 18 },
      { label: 'ADVA + DATA', fill: '#F08B68', weight: 46 },
      { label: 'CRC', fill: '#B9C9D8', weight: 18 },
    ],
  },
  { id: 'wifi-router', name: 'Wi-Fi 路由器', description: 'A recognizable Wi-Fi router or access point with antennas and status lights.', aliases: ['路由器', '無線路由器', 'wifi router', 'wi-fi router', 'access point', '基地台'] },
  { id: 'laptop', name: '筆記型電腦', description: 'An open laptop with screen, bezel, keyboard deck and hinge.', aliases: ['筆電', '筆記型電腦', 'laptop', 'notebook computer', 'central device'] },
  { id: 'smartphone', name: '智慧型手機', description: 'A modern smartphone with rounded body, display, camera and speaker details.', aliases: ['手機', '智慧型手機', 'smartphone', 'mobile phone', 'phone'] },
  { id: 'usb-dongle', name: 'USB 接收器', description: 'A small USB dongle with a visible metal connector.', aliases: ['USB 裝置', 'USB 接收器', 'usb dongle', 'usb device'] },
  { id: 'oscilloscope', name: '示波器', description: 'A bench oscilloscope with display, waveform trace, controls and ports.', aliases: ['示波器', 'oscilloscope', 'scope'] },
  { id: 'network-switch', name: '網路交換器', description: 'An Ethernet network switch with a row of ports and link indicators.', aliases: ['交換器', '網路交換器', 'switch', 'ethernet switch'] },
];

export function getIllustratedObjectCatalogEntry(objectId?: string): IllustratedObjectCatalogEntry | undefined {
  return ILLUSTRATED_OBJECT_CATALOG.find((entry) => entry.id === objectId);
}

export function getIllustratedObjectCatalogPrompt(): string {
  return ILLUSTRATED_OBJECT_CATALOG
    .map((entry) => `${entry.id}: ${entry.description} Aliases: ${entry.aliases.join(', ')}.`)
    .join('\n');
}

export function getIllustratedObjectCatalogPaths(objectId: string, accent = '#38BDF8'): IllustratedProp['paths'] | undefined {
  switch (objectId) {
    case 'ble-advertising-packet':
      return [
        {d:'M-86 -34Q-86 -42 -78 -42H78Q86 -42 86 -34V34Q86 42 78 42H-78Q-86 42 -86 34Z',fill:'#F8FAFC'},
        {d:'M-80 -25H-62V25H-80Z',fill:'#B9D7F2'},
        {d:'M-60 -25H-27V25H-60Z',fill:'#78B9AD'},
        {d:'M-25 -25H0V25H-25Z',fill:'#F3C46B'},
        {d:'M2 -25H64V25H2Z',fill:accent},
        {d:'M66 -25H80V25H66Z',fill:'#B9C9D8'},
      ];
    case 'wifi-router':
      return [
        {d:'M-56 -10L-49 -66Q-48 -72 -42 -71L-35 -70L-41 -8Z',fill:'#263B4A'},
        {d:'M35 -8L42 -70L49 -71Q55 -72 56 -66L50 -8Z',fill:'#263B4A'},
        {d:'M-70 -8Q-70 -18 -60 -18H60Q70 -18 70 -8V37Q70 46 60 46H-60Q-70 46 -70 37Z',fill:'#E6EDF2'},
        {d:'M-64 -7Q-64 -12 -59 -12H59Q64 -12 64 -7V31Q64 37 59 37H-59Q-64 37 -64 31Z',fill:'#263B4A'},
        {d:'M-44 15H-36V23H-44ZM-27 15H-19V23H-27Z',fill:'#42C7A5'},
        {d:'M16 15H43V23H16Z',fill:accent},
      ];
    case 'laptop':
      return [
        {d:'M-52 -68Q-52 -76 -44 -76H44Q52 -76 52 -68V26H-52Z',fill:'#D6E0E7'},
        {d:'M-44 -67H44V17H-44Z',fill:'#1C3444'},
        {d:'M-36 -58H36V9H-36Z',fill:'#0E1E2A'},
        {d:'M-29 -2H29V2H-29ZM-29 7H12V11H-29Z',fill:accent},
        {d:'M-65 29H65L78 43Q80 47 74 47H-74Q-80 47 -78 43Z',fill:'#AABBC7'},
        {d:'M-48 31H48L43 38H-43Z',fill:'#708391'},
      ];
    case 'smartphone':
      return [
        {d:'M-42 -82Q-42 -90 -34 -90H34Q42 -90 42 -82V82Q42 90 34 90H-34Q-42 90 -42 82Z',fill:'#D5DFE6'},
        {d:'M-36 -72H36V67H-36Z',fill:'#152B3A'},
        {d:'M-31 -61H31V57H-31Z',fill:'#0A1B28'},
        {d:'M-8 -79H8V-76H-8Z',fill:'#647987'},
        {d:'M-4 74H4V80H-4Z',fill:accent},
      ];
    case 'usb-dongle':
      return [
        {d:'M-61 -30H42Q54 -30 54 -18V18Q54 30 42 30H-61Z',fill:'#526A7A'},
        {d:'M54 -20H76V20H54Z',fill:'#CBD5DC'},
        {d:'M63 -13V-5M69 -13V-5M63 5V13M69 5V13',fill:'#536875'},
        {d:'M-38 -14H-29V-5H-38Z',fill:accent},
      ];
    case 'oscilloscope':
      return [
        {d:'M-76 -62Q-76 -72 -66 -72H66Q76 -72 76 -62V62Q76 72 66 72H-66Q-76 72 -76 62Z',fill:'#D9E1E6'},
        {d:'M-67 -62H42V35H-67Z',fill:'#10212D'},
        {d:'M-59 -12H-46L-34 -40L-18 18L-2 -31L13 7L24 -12H35V-5H27L13 18L-2 -17L-18 32L-34 -26L-43 -5H-59Z',fill:accent},
        {d:'M51 -50H65V-38H51ZM51 -22H65V-10H51ZM51 7H65V19H51Z',fill:accent},
        {d:'M-65 45H-48V59H-65Z',fill:'#E9B84F'},
      ];
    case 'network-switch':
      return [
        {d:'M-82 -36Q-82 -44 -74 -44H74Q82 -44 82 -36V36Q82 44 74 44H-74Q-82 44 -82 36Z',fill:'#D8E1E6'},
        {d:'M-72 -28H72V28H-72Z',fill:'#293E4A'},
        {d:'M-59 -13H-38V9H-59ZM-31 -13H-10V9H-31ZM-3 -13H18V9H-3ZM25 -13H46V9H25ZM53 -13H65V9H53Z',fill:'#101F29'},
        {d:'M-56 17H-49V22H-56ZM-28 17H-21V22H-28ZM0 17H7V22H0ZM28 17H35V22H28ZM56 17H63V22H56Z',fill:accent},
      ];
    default:
      return undefined;
  }
}

export function getStudioObjectSourceKey(prop: Pick<IllustratedProp, 'kind'|'label'|'objectId'|'studioAsset'>): string {
  return prop.studioAsset?.id
    ? `studio:${prop.studioAsset.id}`
    : prop.objectId
    ? `catalog:${prop.objectId}`
    : `source:${prop.kind}:${prop.label.trim().toLocaleLowerCase()}`;
}

export function getCharacterStudioObjectPaths(asset: Pick<IllustratedStudioAsset, 'id'|'shirt'|'accent'>): IllustratedProp['paths'] {
  const body = asset.shirt;
  const accent = asset.accent;
  const presets: Record<string, IllustratedProp['paths']> = {
    'pc-laptop': [
      {d:'M18 8H82V54H18Z',fill:body},{d:'M23 13H77V47H23Z',fill:accent},{d:'M8 58H92L82 68H18Z',fill:body},
    ],
    'router-ap': [
      {d:'M18 34H82V68H18Z',fill:body},{d:'M24 28Q50 2 76 28L72 32Q50 12 28 32Z',fill:accent},{d:'M32 46H38V52H32ZM47 46H53V52H47ZM62 46H68V52H62Z',fill:accent},
    ],
    'desk-monitor': [
      {d:'M16 8H84V54H16Z',fill:body},{d:'M22 14H78V47H22Z',fill:accent},{d:'M45 54H55V66H45ZM34 66H66V71H34Z',fill:body},
    ],
    'lab-table': [
      {d:'M8 24H92V34H8Z',fill:body},{d:'M16 34H24V70H16ZM76 34H84V70H76Z',fill:accent},
    ],
    'office-chair': [
      {d:'M28 10H72V42H28Z',fill:body},{d:'M30 46H70L82 54H18Z',fill:accent},{d:'M46 54H54V70H46ZM28 70H72V75H28Z',fill:body},
    ],
    'packet-box': [
      {d:'M18 26L50 10L82 26V64L50 78L18 64Z',fill:body},{d:'M18 26L50 42L82 26M50 42V78',fill:accent},
    ],
    'usb-dongle': [
      {d:'M18 32H68V62H18Z',fill:body},{d:'M68 37H86V57H68Z',fill:accent},{d:'M76 40V54M82 40V54',fill:body},
    ],
    'debug-board': [
      {d:'M16 14H84V70H16Z',fill:body},{d:'M34 28H66V56H34Z',fill:accent},{d:'M22 22H28V28H22ZM72 22H78V28H72ZM22 58H28V64H22ZM72 58H78V64H72Z',fill:accent},
    ],
    oscilloscope: [
      {d:'M12 14H88V68H12Z',fill:body},{d:'M20 22H64V54H20Z',fill:'#10212B'},{d:'M24 39H32L38 28L46 49L52 35H61V40',fill:accent},{d:'M71 27H80V35H71ZM71 43H80V51H71Z',fill:accent},
    ],
    'desk-lamp': [
      {d:'M18 66H82V72H18Z',fill:body},{d:'M47 61L39 35L46 33L55 61Z',fill:accent},{d:'M35 10H68L59 29H42Z',fill:body},{d:'M44 31H58V36H44Z',fill:accent},
    ],
    notebook: [
      {d:'M22 10H78V72H22Z',fill:body},{d:'M29 17H73V65H29Z',fill:accent},{d:'M36 29H66M36 40H66M36 51H60',fill:body},
    ],
  };
  return presets[asset.id] || [
    {d:'M20 18H80V66H20Z',fill:body},{d:'M29 27H71V57H29Z',fill:accent},
  ];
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
    const rawObjectId=prop.objectId===undefined||prop.objectId===null||prop.objectId==='custom'?undefined:text(prop.objectId,80,`${field}.objectId`);
    if(rawObjectId&&kind!=='object')throw Error(`${field}.objectId：目錄物件只適用於 object 類型`);
    if(rawObjectId&&!getIllustratedObjectCatalogEntry(rawObjectId))throw Error(`${field}.objectId：未知的插畫物件目錄 ID「${rawObjectId}」`);
    const fillColor=color(prop.color,`${field}.color`);
    const catalogPaths=rawObjectId?getIllustratedObjectCatalogPaths(rawObjectId,fillColor):undefined;
    const paths=catalogPaths??prop.paths??[];
    if(!Array.isArray(paths)||paths.length>16||(kind==='object'&&!paths.length))throw Error('道具缺少插畫輪廓');
    if(prop.endPaths!=null&&(kind!=='object'||!Array.isArray(prop.endPaths)||!prop.endPaths.length||prop.endPaths.length>16))throw Error(`${field}.endPaths：僅限 object 道具，需有 1–16 個輪廓或省略此欄位`);
    let studioAsset: IllustratedStudioAsset | undefined;
    if(prop.studioAsset!=null){
      const asset=record(prop.studioAsset,`${field}.studioAsset`);
      if(!['character','item','other','background'].includes(String(asset.category)))throw Error(`${field}.studioAsset.category：無效的資產類別`);
      if(!['vector','3d','uploaded'].includes(String(asset.style)))throw Error(`${field}.studioAsset.style：無效的資產風格`);
      if(!['standing','presenting','inspecting'].includes(String(asset.pose)))throw Error(`${field}.studioAsset.pose：無效的資產姿勢`);
      const localAssetUrl=(value:unknown,key:'imageUrl'|'modelUrl')=>{
        if(value===undefined||value===null)return undefined;
        const url=text(value,512,`${field}.studioAsset.${key}`);
        if(!url.startsWith('/characters/'))throw Error(`${field}.studioAsset.${key}：僅允許 Character Studio 上傳資產路徑`);
        return url;
      };
      const artStyle = asset.artStyle === undefined || ['editorial-vector','technical-3d','flat-isometric','clay-render','blueprint'].includes(String(asset.artStyle))
        ? asset.artStyle as IllustratedStudioAsset['artStyle']
        : undefined;
      studioAsset={id:text(asset.id,100,`${field}.studioAsset.id`),name:text(asset.name,80,`${field}.studioAsset.name`),englishName:asset.englishName==null?undefined:text(asset.englishName,120,`${field}.studioAsset.englishName`),scriptMention:asset.scriptMention==null?undefined:text(asset.scriptMention,600,`${field}.studioAsset.scriptMention`),category:asset.category as IllustratedStudioAsset['category'],style:asset.style as IllustratedStudioAsset['style'],pose:asset.pose as IllustratedStudioAsset['pose'],skin:color(asset.skin,`${field}.studioAsset.skin`),hair:color(asset.hair,`${field}.studioAsset.hair`),shirt:color(asset.shirt,`${field}.studioAsset.shirt`),accent:color(asset.accent,`${field}.studioAsset.accent`),artStyle,imageUrl:localAssetUrl(asset.imageUrl,'imageUrl'),modelUrl:localAssetUrl(asset.modelUrl,'modelUrl'),sketchfabUid:asset.sketchfabUid==null?undefined:text(asset.sketchfabUid,64,`${field}.studioAsset.sketchfabUid`),sourceName:asset.sourceName==null?undefined:text(asset.sourceName,120,`${field}.studioAsset.sourceName`),license:asset.license==null?undefined:text(asset.license,120,`${field}.studioAsset.license`),licenseUrl:asset.licenseUrl==null?undefined:text(asset.licenseUrl,512,`${field}.studioAsset.licenseUrl`),sketchfabUrl:asset.sketchfabUrl==null?undefined:text(asset.sketchfabUrl,512,`${field}.studioAsset.sketchfabUrl`)};
    }
    return {kind,label:text(prop.label,18,`${field}.label`),color:fillColor,from:point(prop.from),to:point(prop.to),paths:paths.map(shapePath(`${field}.paths`)),endPaths:Array.isArray(prop.endPaths)?prop.endPaths.map(shapePath(`${field}.endPaths`)):undefined,objectId:rawObjectId,studioAsset};
  })};
}