import {describe, expect, it} from 'vitest';
import {diagnoseIllustratedBoard,getCharacterStudioObjectPaths,getIllustratedObjectCatalogEntry,ILLUSTRATED_OBJECT_CATALOG,parseIllustratedBoard} from './illustratedBoard';
import {illustratedRevision} from './illustratedReview';
import {createEmptyProject} from './planGenerator';

const shape = {d:'M0 0L45 20L20 30Z', fill:'#557744'};
const prop = {kind:'object', label:'葉片', color:'#557744', from:[35,40], to:[45,60], paths:[shape]};
const board = {setting:'窗台', before:'葉片懸在空中', after:'葉片落在土上', background:'#eeeedd', scenery:[shape], props:[prop]};

describe('parseIllustratedBoard', () => {
  it('returns the exact rejected list item and a 14-character fix plan',()=>{
    const text='一個長度剛好超過限制的項目內容';
    const invalid={...board,graphic:{kind:'list',items:['正確','保留這個重點內容嗎？',text,'結尾']}};
    let error:unknown;
    try{parseIllustratedBoard(invalid);}catch(cause){error=cause;}
    const diagnosis=diagnoseIllustratedBoard(invalid,error);
    expect(diagnosis.field).toBe('graphic.items[2]');
    expect(diagnosis.rejectedValue).toBe(text);
    expect(diagnosis.fixPlan[0]).toContain('14 個字以內');
    expect(diagnosis.fixPlan[0]).toContain(`${text.length} 字`);
  });
  it('locates malformed end frames and missing script-board text',()=>{
    expect(()=>parseIllustratedBoard({...board,props:[{...prop,endPaths:['bad']}]})).toThrow('props[0].endPaths[0]');
    expect(()=>parseIllustratedBoard({...board,before:''})).toThrow('before：');
  });
  it('keeps on-canvas endpoints inside the visible prop area',()=>{
    const result=parseIllustratedBoard({...board,props:[{...prop,from:[7,15],to:[94,80]}]});
    expect(result.props[0].from).toEqual([10,20]);
    expect(result.props[0].to).toEqual([90,77]);
  });
  it('normalizes generated colors across all artwork layers',()=>{
    const result=parseIllustratedBoard({...board,background:' #fed ',scenery:[{...shape,fill:'rgb(0, 15, 255)'}],props:[{...prop,color:'557744',paths:[{...shape,fill:'#fff'}],endPaths:[{...shape,fill:' #123456 '}]}]});
    expect([result.background,result.scenery?.[0].fill,result.props[0].color,result.props[0].paths[0].fill,result.props[0].endPaths?.[0].fill]).toEqual(['#ffeedd','#000fff','#557744','#ffffff','#123456']);
  });
  it.each(['rgb(256,0,0)','url(example)',null])('identifies the exact invalid color field',fill=>{
    expect(()=>parseIllustratedBoard({...board,props:[{...prop,endPaths:[{...shape,fill}]}]})).toThrow('props[0].endPaths[0].fill');
  });
  it('keeps foreground motion and full-scene artwork through JSON storage', () => {
    expect(parseIllustratedBoard(JSON.parse(JSON.stringify(board)))).toEqual(board);
  });
  it('preserves Character Studio replacement metadata and provides asset-specific object art', () => {
    const studioAsset={id:'router-ap',name:'Wi-Fi 無線基地台',category:'item',style:'3d',pose:'standing',skin:'#CBD5E1',hair:'#0F172A',shirt:'#CBD5E1',accent:'#22D3EE'};
    const result=parseIllustratedBoard({...board,props:[{...prop,studioAsset}]});
    expect(result.props[0].studioAsset).toEqual(studioAsset);
    expect(getCharacterStudioObjectPaths(studioAsset)).not.toEqual(getCharacterStudioObjectPaths({...studioAsset,id:'pc-laptop'}));
  });
  it('stores local Character Studio media paths and rejects external asset URLs', () => {
    const studioAsset={id:'uploaded-router',name:'上傳路由器',englishName:'Wi-Fi router / access point',scriptMention:'路由器收到筆電發出的訊號。',category:'item',style:'uploaded',pose:'standing',skin:'#CBD5E1',hair:'#0F172A',shirt:'#CBD5E1',accent:'#22D3EE',artStyle:'technical-3d',imageUrl:'/characters/uploaded-router-a1.png',modelUrl:'/characters/uploaded-router-b2.glb'};
    const parsed=parseIllustratedBoard({...board,props:[{...prop,studioAsset}]});
    expect(parsed.props[0].studioAsset?.imageUrl).toBe(studioAsset.imageUrl);
    expect(parsed.props[0].studioAsset?.modelUrl).toBe(studioAsset.modelUrl);
    expect(parsed.props[0].studioAsset?.artStyle).toBe(studioAsset.artStyle);
    expect(parsed.props[0].studioAsset?.englishName).toBe(studioAsset.englishName);
    expect(parsed.props[0].studioAsset?.scriptMention).toBe(studioAsset.scriptMention);
    expect(()=>parseIllustratedBoard({...board,props:[{...prop,studioAsset:{...studioAsset,imageUrl:'https://example.com/router.png'}}]})).toThrow('僅允許 Character Studio 上傳資產路徑');
  });
  it('resolves known semantic object IDs to authored packet artwork without model paths', () => {
    const result=parseIllustratedBoard({...board,props:[{kind:'object',label:'廣播包',color:'#F08B68',from:[75,55],to:[45,35],objectId:'ble-advertising-packet'}]});
    expect(result.props[0].objectId).toBe('ble-advertising-packet');
    expect(result.props[0].paths).toHaveLength(6);
    expect(getIllustratedObjectCatalogEntry(result.props[0].objectId)?.segments?.map((segment)=>segment.label)).toEqual(['PREAMBLE','ACCESS ADDR','PDU HDR','ADVA + DATA','CRC']);
  });
  it('rejects unknown object catalog IDs instead of silently accepting a hallucinated preset', () => {
    expect(()=>parseIllustratedBoard({...board,props:[{...prop,objectId:'made-up-router'}]})).toThrow('未知的插畫物件目錄 ID');
  });
  it.each(ILLUSTRATED_OBJECT_CATALOG.map(({id})=>id))('keeps catalog artwork valid for %s', (objectId) => {
    const result=parseIllustratedBoard({...board,props:[{kind:'object',label:'目錄物件',color:'#38BDF8',from:[50,45],to:[50,45],objectId}]});
    expect(result.props[0].paths.length).toBeGreaterThan(0);
  });
  it.each([
    {...board,graphic:{kind:'counter',label:'份量',unit:'個',from:0,to:Infinity}},
    {...board,graphic:{kind:'list',items:['單項']}},
    {...board,props:[{...prop,endPaths:[]}]},
    {...board, props:[]},
    {...board, props:[{...prop, to:[101,60]}]},
    {...board, props:[{...prop, paths:[]}]},
    {...board, scenery:[{...shape, d:'<image />'}]},
    {...board, scenery:[{...shape, fill:'url(example)'}]},
  ])('rejects invalid scene layers', invalid => {
    expect(() => parseIllustratedBoard(invalid)).toThrow();
  });
  it('preserves the visual teaching mode and both object states',()=>{
    const graphic={kind:'list',items:['預測','驗證']};
    const result=parseIllustratedBoard({...board,graphic,props:[{...prop,endPaths:[shape]}]});
    expect(result.graphic).toEqual(graphic);
    expect(result.props[0].endPaths).toEqual([shape]);
  });
  it('invalidates approval on script, board or audience changes, not on saving approval itself',async()=>{
    const project=createEmptyProject('debug-logic');
    project.illustratedReview={audience:'國小三年級'};
    project.scenes=[{id:'one',index:0,title:'葉片',subtitle:'窗台',template:'element-composed',domain:'debug-logic',script:'觀察葉片',keyPoints:[],durationSeconds:10,illustratedBoard:parseIllustratedBoard(board),tts:{status:'idle',provider:'openformosa',voiceId:'test',speed:1},animation:{motionStyle:'smooth-sweep',accentColor:'#334455',showSubtitles:true,showProgressHud:false}}];
    const approved=await illustratedRevision(project);
    project.illustratedReview.approvedRevision=approved;
    expect(await illustratedRevision(JSON.parse(JSON.stringify(project)))).toBe(approved);
    for(const change of [{script:'新旁白'},{illustratedBoard:parseIllustratedBoard({...board,after:'落進花盆'})}]){
      expect(await illustratedRevision({...project,scenes:[{...project.scenes[0],...change}]})).not.toBe(approved);
    }
    expect(await illustratedRevision({...project,illustratedReview:{audience:'大學生'}})).not.toBe(approved);
  });
});