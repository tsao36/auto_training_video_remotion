import {describe, expect, it} from 'vitest';
import {diagnoseIllustratedBoard,parseIllustratedBoard} from './illustratedBoard';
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