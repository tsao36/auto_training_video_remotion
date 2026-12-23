import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SceneSpec } from '../src/types/training';
import { isLearningPreviewScene } from '../src/utils/learningPreview';
import {
  compareSceneSnapshotWithLlm,
  enforceSemanticTemplateCompatibility,
  ensure3dDirectorPlan,
  ensureCourseStructure,
  generateVideoPlanWithLlm,
  generateIllustratedPlan,
  getEnvLlmStatus,
  hasMatchingDiagramData,
  inferEffectFromScriptAndTemplate,
  inferTemplateFromScript,
  regenerateSceneWithLlm,
  resolveLlmConfig,
  resolveTrainingDomain,
  reviewProjectMetaphorsWithLlm,
  selectLlmModelForStage,
  splitOverlongScenesForLongForm,
} from './llmGenerator';

const ORIGINAL_ENV = {
  GNAI_URL: process.env.GNAI_URL,
  GNAI_TOKEN: process.env.GNAI_TOKEN,
  GNAI_MODEL: process.env.GNAI_MODEL,
  GNAI_PLANNING_MODEL: process.env.GNAI_PLANNING_MODEL,
  GNAI_FAST_MODEL: process.env.GNAI_FAST_MODEL,
  GNAI_DECISION_MODEL: process.env.GNAI_DECISION_MODEL,
  LLM_MODEL_ROUTING_ENABLED: process.env.LLM_MODEL_ROUTING_ENABLED,
  LLM_BASE_URL: process.env.LLM_BASE_URL,
  LLM_API_KEY: process.env.LLM_API_KEY,
  LLM_MODEL: process.env.LLM_MODEL,
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
};

function clearLlmEnv() {
  delete process.env.GNAI_URL;
  delete process.env.GNAI_TOKEN;
  delete process.env.GNAI_MODEL;
  delete process.env.GNAI_PLANNING_MODEL;
  delete process.env.GNAI_FAST_MODEL;
  delete process.env.GNAI_DECISION_MODEL;
  delete process.env.LLM_MODEL_ROUTING_ENABLED;
  delete process.env.LLM_BASE_URL;
  delete process.env.LLM_API_KEY;
  delete process.env.LLM_MODEL;
  delete process.env.OPENAI_API_KEY;
}

function restoreLlmEnv() {
  for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

function makeScene(overrides: Partial<SceneSpec> = {}): SceneSpec {
  return {
    id: 'scene-1',
    index: 0,
    title: 'PCIe Clock Debug',
    subtitle: 'DEBUG',
    domain: 'debug-logic',
    template: 'architecture-flow',
    durationSeconds: 12,
    keyPoints: ['REFCLK 100MHz', 'PERST#'],
    script: '檢查 100MHz 時脈是否出現抖動或雜訊。',
    tts: {
      provider: 'openformosa',
      voiceId: 'hung_yi_lee',
      speed: 1,
      status: 'idle',
    },
    animation: {
      motionStyle: 'spring-snappy',
      effect: 'signal-pulse',
      accentColor: '#00C2FF',
      showSubtitles: true,
      showProgressHud: true,
    },
    ...overrides,
  };
}

describe('llmGenerator', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    restoreLlmEnv();
  });

  it.each([true,false])('reports script field and count errors and bounds repair (success=%s)',async success=>{
    clearLlmEnv();
    const invalid={title:' ',scenes:[{title:'字'.repeat(25),script:' '}]};
    const scenes=['開始','示範','總結'].map(title=>({title,script:`觀察${title}`}));
    const board={setting:'桌前',before:'放下',after:'拿起',background:'#dddddd',scenery:[{d:'M0 0L10 0Z',fill:'#555555'}],props:[{kind:'adult',label:'老師',color:'#557744',from:[30,30],to:[60,65]}]};
    const replies=[invalid,success?{title:'示範',scenes}:invalid,{boards:[board,board,board]}];
    const fetchMock=vi.fn(async (_url:unknown,_init:RequestInit)=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(replies.shift())}}]})));
    vi.stubGlobal('fetch',fetchMock);
    const report=vi.fn();
    const result=generateIllustratedPlan('示範',30,{provider:'openai-compatible',baseUrl:'http://localhost:1234/v1',model:'test'},'',{},report);
    if(success)expect((await result).scenes.map(scene=>scene.script)).toEqual(scenes.map(scene=>scene.script));
    else await expect(result).rejects.toThrow('第 1 幕 script（旁白）缺少或空白');
    expect(fetchMock).toHaveBeenCalledTimes(success?3:2);
    const repair=JSON.parse(JSON.parse(String(fetchMock.mock.calls[1][1].body)).messages.at(-1).content);
    expect(repair.previous).toEqual(invalid);
    for(const issue of ['影片標題','需要 3 幕，收到 1 幕','第 1 幕 title 超過 24 字','第 1 幕 script'])expect(repair.issues).toContain(issue);
    expect(report).toHaveBeenCalledWith({stage:'script',state:'error',detail:repair.issues});
    expect(report.mock.calls.filter(([event])=>event.scriptPreview)).toHaveLength(success?1:0);
  });

  it.each([
    {language:'zh-TW' as const, source:'透過派生建立金鑰。', expected:'透過衍生建立金鑰。', guidance:'Traditional Chinese — Taiwan engineering standard'},
    {language:'zh-CN' as const, source:'通过衍生建立密钥。', expected:'通过派生建立密钥。', guidance:'Simplified Chinese — Mainland China engineering standard'},
  ])('generates and normalizes scripts for $language regional terminology',async({language,source,expected,guidance})=>{
    clearLlmEnv();
    const board={setting:'桌前',before:'尚未操作',after:'完成操作',background:'#dddddd',scenery:[{d:'M0 0L10 0Z',fill:'#555555'}],props:[{kind:'adult',label:'講師',color:'#557744',from:[30,30],to:[60,65]}]};
    const replies=[{title:'區域用語',scenes:['開始','示範','總結'].map(title=>({title,script:source}))},{boards:[board,board,board]}];
    const fetchMock=vi.fn(async()=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(replies.shift())}}]})));
    vi.stubGlobal('fetch',fetchMock);

    const plan=await generateIllustratedPlan('技術術語',30,{provider:'openai-compatible',baseUrl:'http://localhost:1234/v1',model:'test'},'',{},()=>{},undefined,undefined,language);

    expect(plan.scenes[0].script).toBe(expected);
    const firstRequest=fetchMock.mock.calls[0] as unknown as [unknown,{body:string}];
    const messages=JSON.parse(firstRequest[1].body).messages;
    expect(messages[0].content).toContain(guidance);
  });

  it('retries malformed illustrations without duplicating scenes or losing captions', async () => {
    clearLlmEnv();
    const shape = {d:'M0 0L40 10L0 20Z',fill:'#778899'};
    const board = {setting:'窗台',before:'葉片飄在空中',after:'葉片落在土上',background:'#eeddbb',scenery:[shape],props:[{kind:'object',label:'葉片',color:'#558844',from:[30,30],to:[60,65],paths:[shape]}]};
    const titles = ['葉片落下','風把葉吹走','葉片落地'];
    const replies = [{title:'風中的葉片',scenes:titles.map(title=>({title,script:`仔細觀察，${title}。`}))},{boards:[]},{boards:[board,board,board]}];
    const fetchMock = vi.fn(async (_url:unknown,_init:RequestInit) => new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(replies.shift())}}]}), {status:200}));
    vi.stubGlobal('fetch',fetchMock);
    const plan = await generateIllustratedPlan('風中的葉片',30,{provider:'openai-compatible',baseUrl:'http://localhost:1234/v1',model:'test'},'',{},()=>{},undefined,undefined,'zh-TW','blueprint');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const boardPrompt=JSON.parse(String(fetchMock.mock.calls[1][1].body)).messages[0].content;
    expect(boardPrompt).toContain('ART DIRECTION: 工程藍圖');
    expect(boardPrompt).toContain('#102f4c');
    expect(plan.scenes.map(scene=>scene.title)).toEqual(titles);
    expect(plan.scenes.reduce((seconds,scene)=>seconds+scene.durationSeconds,0)).toBe(30);
    expect(plan.scenes.every(scene=>scene.animation.showSubtitles && scene.captions?.length && scene.illustratedBoard?.scenery?.length)).toBe(true);
  });

  it('retries only the scene missing scenery in a later illustration batch', async () => {
    clearLlmEnv();
    const titles=['開場','觀察','預測','示範','練習','檢查'];
    const board={before:'站在門前',after:'走進教室',background:'#eeddbb',scenery:[{d:'M0 0L50 0L50 50Z',fill:'#887766'}],props:[{kind:'adult',label:'老師',color:'#557744',from:[30,30],to:[60,65]}]};
    const boards=titles.map(setting=>({...board,setting}));
    const replies=[{title:'教室',scenes:titles.map(title=>({title,script:'一起觀察教室。'}))},{boards:boards.slice(0,3)},{boards:[boards[3],{...boards[4],scenery:undefined},boards[5]]},{boards:[boards[4]]}];
    const fetchMock=vi.fn(async (_url:unknown,_init:RequestInit)=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(replies.shift())}}]})));
    vi.stubGlobal('fetch',fetchMock);
    const progress=vi.fn();
    const plan=await generateIllustratedPlan('教室',60,{provider:'openai-compatible',baseUrl:'http://localhost:1234/v1',model:'test'},'',{script:'script-model',boards:'board-model'},progress);
    expect(fetchMock.mock.calls.map(call=>JSON.parse(String(call[1].body)).model)).toEqual(['script-model','board-model','board-model','board-model']);
    expect(progress).toHaveBeenCalledWith({stage:'boards',detail:'重試第 5 幕',model:'board-model',state:'retrying',sceneNumbers:[5]});
    const script=progress.mock.calls.find(([event])=>event.scriptPreview)?.[0].scriptPreview;
    const saved=Object.fromEntries(progress.mock.calls.filter(([event])=>event.board&&event.sceneNumbers[0]!==5).map(([event])=>[event.sceneNumbers[0],event.board]));
    replies.push({boards:[boards[4]]});
    const resumed=await generateIllustratedPlan('教室',60,{provider:'openai-compatible',baseUrl:'http://localhost:1234/v1',model:'test'},'',{},()=>{},{script,boards:saved});
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(resumed.scenes).toEqual(plan.scenes);
    replies.push({boards:[boards[4]]});
    const redraw=await generateIllustratedPlan('教室',60,{provider:'openai-compatible',baseUrl:'http://localhost:1234/v1',model:'test'},'',{},()=>{},{script,boards:{1:saved[1]}},{sceneNumber:5,correction:'缺少背景'});
    expect(redraw.scenes.map(scene=>scene.index)).toEqual([4]);
    expect(fetchMock).toHaveBeenCalledTimes(6);
    const targeted=JSON.parse(JSON.parse(String(fetchMock.mock.calls[5][1].body)).messages.at(-1).content);
    expect(targeted.scenes.map((scene:{sceneNumber:number})=>scene.sceneNumber)).toEqual([5]);
    expect(targeted.correction).toBe('缺少背景');
    const messages=JSON.parse(String(fetchMock.mock.calls[3][1].body)).messages;
    expect(JSON.parse(messages.at(-1).content).scenes.map((scene:{sceneNumber:number})=>scene.sceneNumber)).toEqual([5]);
    expect(plan.scenes.map(scene=>scene.illustratedBoard?.setting)).toEqual(titles);
  });

  it('redraws the actual illustrated board without replacing narration on visual sync', async () => {
    clearLlmEnv();
    const shape={d:'M0 0L42 0L35 20Z',fill:'#446655'};
    const board:NonNullable<SceneSpec['illustratedBoard']>={setting:'客廳',before:'平板未連線',after:'網頁開啟',background:'#eeeedd',scenery:[shape],props:[{kind:'object',label:'平板',color:'#446655',from:[30,40],to:[45,60],paths:[shape]}]};
    const scene=makeScene({illustratedBoard:board});
    const redraw={...board,setting:'客廳窗旁'};
    vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({script:'不應取代原旁白',board:redraw})}}]}))));
    const result=await regenerateSceneWithLlm({topic:'平板怎麼上網',scene,action:'sync-visual-to-script',llmConfig:{provider:'openai-compatible',baseUrl:'http://localhost:1234/v1',model:'test'}});
    expect(result.scenePatch.illustratedBoard).toEqual(redraw);
    expect(result.scenePatch.script).toBeUndefined();
    expect(result.scenePatch.tts).toBeUndefined();
  });

  it('preserves concrete and abstract visual direction in Blender mode', () => {
    const concrete = makeScene({
      visualDescription: '一輛玩具車向前移動，車頂小風車旋轉，放大鏡從右側滑入。',
      diagramData: {
        modelScene: {
          preset: 'abstract-3d',
          visualMode: 'concrete-3d',
          concreteObjects: ['toy-car', 'windmill', 'magnifying-glass'],
          objectRelations: ['windmill attached to toy-car'],
        },
      },
    });
    const abstract = makeScene({
      title: '摘要',
      visualDescription: '三個概念以流程圓盤排列。',
      remotionPrimitives: ['popping-word-captions'],
      diagramData: {
        modelScene: {
          preset: 'abstract-3d',
          visualMode: 'abstract-remotion',
          remotionElements: ['caption', 'flow'],
        },
      },
    });

    const [directedConcrete, directedAbstract] = ensure3dDirectorPlan([concrete, abstract], 'blender-models');
    expect(directedConcrete.diagramData?.modelScene).toMatchObject({
      visualMode: 'concrete-3d',
      concreteObjects: ['toy-car', 'windmill', 'magnifying-glass'],
    });
    expect(directedConcrete.remotionPrimitives).toEqual([]);
    expect(directedAbstract.diagramData?.modelScene).toMatchObject({
      visualMode: 'abstract-remotion',
      remotionElements: ['caption', 'flow'],
    });
    expect(directedAbstract.remotionPrimitives).toContain('popping-word-captions');
  });

  it('routes each stage through the configured decision model', async () => {
    process.env.GNAI_DECISION_MODEL = 'microsoft-decision-1.1';
    process.env.GNAI_PLANNING_MODEL = 'planner-model';
    process.env.GNAI_FAST_MODEL = 'fast-model';
    process.env.LLM_MODEL_ROUTING_ENABLED = 'true';
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const request = JSON.parse(String(init?.body));
      const plannerChoice = Object.entries(request.questions.model.criteria)
        .find(([, value]) => (value as { description: string }).description.includes('planner-model'))?.[0];
      return new Response(JSON.stringify({
        model: 'microsoft-decision-1.1',
        answers: { model: { type: 'choice', choice: plannerChoice, confidence: 0.99 } },
      }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const selected = await selectLlmModelForStage(
      'multi-scene-planning',
      {
        provider: 'intel-gnai',
        baseUrl: 'https://gnai.intel.com/api/providers/openai/v1',
        apiKey: 'test-key',
        model: 'fast-model',
      },
      'Generate a 34-scene structured course.'
    );

    expect(selected).toBe('planner-model');
    expect(String(fetchMock.mock.calls[0][0])).toBe('https://gnai.intel.com/api/providers/typesafe/v1/systemone');
    const decisionRequest = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(decisionRequest.model).toBe('microsoft-decision-1.1');
    expect(Object.values(decisionRequest.questions.model.criteria)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ description: expect.stringContaining('planner-model') }),
        expect.objectContaining({ description: expect.stringContaining('fast-model') }),
      ])
    );
  });

  it('infers matching effects and templates from technical narration', () => {
    expect(inferEffectFromScriptAndTemplate('示波器抓到電源雜訊與 jitter 超標', 'architecture-flow')).toBe('glitch-alert');
    expect(inferEffectFromScriptAndTemplate('依序完成 handshake 時序步驟', 'architecture-flow')).toBe('cascade-reveal');
    expect(inferEffectFromScriptAndTemplate('一般系統訊號路徑', 'packet-simulator')).toBe('packet-traffic');

    expect(inferTemplateFromScript('Wi-Fi 7 MLO 多鏈路與 EMLSR 切換')).toBe('mlo-multilink');
    expect(inferTemplateFromScript('使用 OFDMA 副載波與 preamble puncturing')).toBe('ofdm-spectrum');
    expect(inferTemplateFromScript('解析 802.11 MAC header 與 EAPOL 封包欄位')).toBe('packet-frame');
  });

  it('reports env LLM status accurately without exposing keys', () => {
    clearLlmEnv();
    expect(getEnvLlmStatus().configured).toBe(false);

    process.env.GNAI_TOKEN = 'Bearer "test-token"';
    process.env.GNAI_MODEL = 'gpt-5-mini';
    const status = getEnvLlmStatus();
    expect(status.configured).toBe(true);
    expect(status.source).toBe('env');
    expect(status.model).toBe('gpt-5-mini');
  });

  it('sends the scene snapshot and exact visual description to the AI reviewer', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-vision-qa-'));
    const imagePath = path.join(tempDir, 'scene.png');
    fs.writeFileSync(imagePath, Buffer.from([1, 2, 3, 4]));
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({
        passed: true,
        score: 94,
        summary: '快照符合畫面對應。',
        mismatches: [],
      }) } }],
    }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    try {
      const verdict = await compareSceneSnapshotWithLlm({
        imagePath,
        visualDescription: '大型天線位於右側，封包沿虛線向左移動。',
        sceneTitle: 'Beamforming',
        sceneScript: '訊號會集中朝向接收端。',
        llmConfig: {
          provider: 'openai-compatible',
          baseUrl: 'https://api.example.com/v1',
          apiKey: 'vision-key',
          model: 'vision-model',
        },
      });

      expect(verdict.passed).toBe(true);
      expect(verdict.score).toBe(94);
      const requestBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
      const userContent = requestBody.messages[1].content;
      expect(userContent[0].text).toContain('大型天線位於右側');
      expect(userContent[1].image_url.url).toBe('data:image/png;base64,AQIDBA==');
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('resolves explicit manual domain without calling LLM', async () => {
    clearLlmEnv();
    const result = await resolveTrainingDomain({ topic: 'Wi-Fi 7 MLO', domain: 'rf' });
    expect(result.domain).toBe('rf');
    expect(result.domainSource).toBe('manual');
  });

  it('generates a balanced smart-fallback plan in zh-TW when no LLM key is configured', async () => {
    clearLlmEnv();
    const result = await generateVideoPlanWithLlm({
      topic: 'PCIe Gen5 訊號完整性除錯',
      durationSeconds: 300,
      domain: 'debug-logic',
      language: 'zh-TW',
    });

    const total = result.scenes.reduce((sum, s) => sum + s.durationSeconds, 0);
    expect(result.mode).toBe('smart-fallback');
    expect(result.scenes.length).toBeGreaterThan(0);
    expect(total).toBe(300);
  });

  it('rejects non-default language plan generation when no LLM is available', async () => {
    clearLlmEnv();
    await expect(
      generateVideoPlanWithLlm({
        topic: 'TCP Congestion Control',
        durationSeconds: 300,
        domain: 'debug-logic',
        language: 'en-US',
      })
    ).rejects.toThrow(/LLM/);
  });

  it('uses mocked OpenAI-compatible provider response and balances scene durations to target', async () => {
    clearLlmEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    title: 'TCP Latency Course',
                    subtitle: 'Practical Congestion Control',
                    scenes: [
                      {
                        title: 'Objective',
                        subtitle: 'Overview',
                        durationSeconds: 40,
                        template: 'title-hero',
                        effect: 'cascade-reveal',
                        keyPoints: ['Slow Start', 'CWND'],
                        script: 'Understand how TCP congestion windows shape application tail latency.',
                      },
                      {
                        title: 'Packet Loss Recovery',
                        subtitle: 'Retransmission',
                        durationSeconds: 40,
                        template: 'protocol-timeline',
                        effect: 'glitch-alert',
                        keyPoints: ['Fast Retransmit', 'RTO'],
                        script: 'Packet loss triggers window reduction and retransmission delays.',
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      )
    );

    const result = await generateVideoPlanWithLlm({
      topic: 'TCP Latency',
      durationSeconds: 120,
      domain: 'debug-logic',
      language: 'en-US',
      llmConfig: {
        provider: 'openai-compatible',
        baseUrl: 'https://api.example.com/v1',
        apiKey: 'unit-test-key',
        model: 'test-model',
      },
    });

    const total = result.scenes.reduce((sum, s) => sum + s.durationSeconds, 0);
    expect(result.mode).toBe('llm');
    expect(result.title).toBe('TCP Latency Course');
    expect(result.scenes[0].template).toBe('title-hero');
    expect(result.scenes.at(-1)?.template).toBe('summary-takeaways');
    expect(result.scenes.length).toBeGreaterThanOrEqual(3);
    expect(total).toBe(120);
  });

  it('uses script-anchored graphics for child-facing everyday metaphors', async () => {
    clearLlmEnv();
    const plannerScenes = [
      {
        title: '後量子密碼學',
        subtitle: '封面',
        durationSeconds: 8,
        template: 'title-hero',
        effect: 'zoom-focus',
        keyPoints: ['新鎖', '安全'],
        script: '後量子密碼學入門。',
      },
      {
        title: '新鎖的內部',
        subtitle: '不同藏法',
        durationSeconds: 14,
        template: 'comparison-matrix',
        effect: 'cascade-reveal',
        keyPoints: ['拼圖', '迷宮', '石頭'],
        script: '想像把秘密藏在一張大拼圖裡。第二種藏法像迷宮。第三種藏法像一堆石頭。',
        diagramData: {
          comparisonHeaders: ['方法', 'A', 'B'],
          comparisonRows: [{ metric: '速度', optionA: '快', optionB: '慢' }],
        },
      },
    ];
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify({
          title: '後量子密碼學',
          subtitle: '給小朋友的故事',
          scenes: plannerScenes,
        }) } }],
      }), { status: 200, headers: { 'content-type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify({
          title: '後量子密碼學',
          subtitle: '給小朋友的故事',
          scenes: Array.from({ length: 4 }, (_, index) => ({ index })),
        }) } }],
      }), { status: 200, headers: { 'content-type': 'application/json' } }))
    );

    const result = await generateVideoPlanWithLlm({
      topic: '後量子密碼學',
      durationSeconds: 120,
      domain: 'debug-logic',
      language: 'zh-TW',
      brief: {
        audience: 'elementary school student',
        objective: '',
        sourceUrls: [],
      },
      llmConfig: {
        provider: 'openai-compatible',
        baseUrl: 'https://api.example.com/v1',
        apiKey: 'unit-test-key',
        model: 'test-model',
      },
    });
    const scene = result.scenes.find((item) => item.title === '新鎖的內部');

    expect(scene?.template).toBe('element-composed');
    expect(scene?.diagramData?.metaphorScene?.mode).toBe('custom');
    expect(scene?.diagramData?.metaphorScene?.beatCaptions?.[0]).toContain('大拼圖');
    expect(scene?.diagramData?.metaphorScene?.beatCaptions?.[1]).toContain('迷宮');
    expect(scene?.diagramData?.metaphorScene?.beatCaptions?.[2]).toContain('石頭');
  });

  it('keeps the localization review from duplicating the learning preview in the cover', async () => {
    clearLlmEnv();
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify({
          title: 'Wi-Fi 連線入門',
          subtitle: '一步步連上網路',
          scenes: [{
            title: 'Wi-Fi 連線入門',
            subtitle: '課程封面',
            durationSeconds: 12,
            template: 'title-hero',
            effect: 'zoom-focus',
            keyPoints: ['找網路', '握手', '保持穩定'],
            script: 'Wi-Fi 連線入門。接下來開始探索。',
          }],
        }) } }],
      }), { status: 200, headers: { 'content-type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify({
          title: 'Wi-Fi 連線入門',
          subtitle: '一步步連上網路',
          scenes: [
            {
              index: 0,
              script: 'Wi-Fi 連線入門。這部影片你將學到三件事：第一，發現網路；第二，認證握手；第三，保持穩定。',
            },
            {
              index: 1,
              script: '這部影片你將學到三件事：第一，發現網路；第二，認證握手。',
            },
            { index: 2, script: '今天先從三個重點開始。' },
          ],
        }) } }],
      }), { status: 200, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateVideoPlanWithLlm({
      topic: 'Wi-Fi 連線入門',
      durationSeconds: 300,
      domain: 'debug-logic',
      language: 'zh-TW',
      llmConfig: {
        provider: 'openai-compatible',
        baseUrl: 'https://api.example.com/v1',
        apiKey: 'unit-test-key',
        model: 'test-model',
      },
    });

    expect(result.scenes[0].script).not.toContain('三件事');
    expect(result.scenes[1].script).toContain('三件事');
    expect(result.scenes[1].script).toContain('第三');
    expect(result.scenes[0].captions?.map((caption) => caption.text).join('')).not.toContain('三件事');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('regenerates a scene via smart-fallback when no LLM key is configured', async () => {
    clearLlmEnv();
    const res = await regenerateSceneWithLlm({
      topic: 'PCIe Debug',
      scene: makeScene(),
      action: 'sync-visual-to-script',
      language: 'zh-TW',
    });

    expect(res.mode).toBe('smart-fallback');
    expect(res.scenePatch.animation?.effect).toBe('glitch-alert');
  });

  it('retains a manually selected video theme in the fallback plan', async () => {
    clearLlmEnv();
    const result = await generateVideoPlanWithLlm({
      topic: 'PCIe Debug',
      durationSeconds: 60,
      domain: 'auto',
      videoTheme: 'blueprint',
      language: 'zh-TW',
    });

    expect(result.videoTheme).toBe('blueprint');
    expect(result.videoThemeSource).toBe('manual');
  });

  it('supports element-composed scenes with full-viewport Remotion elements and AI auto videoTheme', async () => {
    clearLlmEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    title: 'Modern Web Architecture',
                    subtitle: 'AI Element-Composed Walkthrough',
                    videoTheme: 'amber-explainer',
                    videoThemeReason: '短節奏圖解適合琥珀動態解說主題',
                    scenes: [
                      {
                        title: 'Dashboard Walkthrough',
                        subtitle: 'UI Overview',
                        durationSeconds: 30,
                        template: 'element-composed',
                        effect: 'zoom-focus',
                        remotionPrimitives: ['aurora-bg', 'device-mockup-zoom', 'arrow-annotate'],
                        keyPoints: ['Live Telemetry', 'Filter Pipeline'],
                        script: 'Inspect the live dashboard layout and how telemetry flows into the interface.',
                      },
                      {
                        title: 'Config Snippet',
                        subtitle: 'Code Reveal',
                        durationSeconds: 30,
                        template: 'element-composed',
                        effect: 'cascade-reveal',
                        remotionPrimitives: ['code-reveal', 'typewriter'],
                        keyPoints: ['Zero-config Setup'],
                        script: 'Walk through the minimal configuration block line by line.',
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      )
    );

    const result = await generateVideoPlanWithLlm({
      topic: 'Modern Web Architecture',
      durationSeconds: 60,
      domain: 'auto',
      videoTheme: 'auto',
      language: 'en-US',
      llmConfig: {
        provider: 'openai-compatible',
        baseUrl: 'https://api.example.com/v1',
        apiKey: 'unit-test-key',
        model: 'test-model',
      },
    });

    expect(result.videoTheme).toBe('amber-explainer');
    expect(result.videoThemeSource).toBe('llm');
    expect(result.videoThemeReason).toContain('琥珀動態解說');
    expect(result.scenes[0].template).toBe('title-hero');
    expect(result.scenes[1].script).toMatch(/three things|三件事/i);
    const dashboardScene = result.scenes.find((scene) => scene.title === 'Dashboard Walkthrough');
    const configScene = result.scenes.find((scene) => scene.title === 'Config Snippet');
    expect(dashboardScene?.template).toBe('element-composed');
    expect(dashboardScene?.remotionPrimitives).toContain('device-mockup-zoom');
    expect(dashboardScene?.remotionPrimitives).toContain('aurora-bg');
    expect(configScene?.template).toBe('element-composed');
    expect(configScene?.remotionPrimitives).toContain('code-reveal');
    expect(result.scenes.at(-1)?.template).toBe('summary-takeaways');
  });

  it('auto-promotes analogy transcripts like EAPOL door lock into element-composed lock-and-key metaphorScene', async () => {
    clearLlmEnv();
    let callCount = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        callCount += 1;
        if (callCount === 1) {
          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      title: 'Wi-Fi EAPOL 門禁實戰',
                      subtitle: '金鑰驗證入門',
                      videoTheme: 'amber-explainer',
                      scenes: [
                        {
                          title: 'EAPOL 門禁觀念',
                          subtitle: '安全入場驗證',
                          durationSeconds: 10,
                          template: 'architecture-flow',
                          effect: 'cascade-reveal',
                          keyPoints: ['EAPOL 門禁', '正確金鑰', '連線失敗定位'],
                          script: '想像你家門鎖。EAPOL 就像門口的門禁對話，確定是正確的金鑰再給入場權。學會它能快速定位連線失敗原因。',
                        },
                      ],
                    }),
                  },
                },
              ],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({ choices: [{ message: { content: JSON.stringify({ changes: [] }) } }] }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      })
    );

    const result = await generateVideoPlanWithLlm({
      topic: 'Wi-Fi EAPOL 4-Way Handshake',
      durationSeconds: 30,
      domain: 'auto',
      videoTheme: 'auto',
      language: 'zh-TW',
      llmConfig: {
        provider: 'openai-compatible',
        baseUrl: 'https://api.example.com/v1',
        apiKey: 'unit-test-key',
        model: 'test-model',
      },
    });

    expect(result.scenes[0].template).toBe('title-hero');
    const metaphorScene = result.scenes.find((s) => s.title === 'EAPOL 門禁觀念');
    expect(metaphorScene?.template).toBe('element-composed');
    expect(metaphorScene?.diagramData?.metaphorScene?.mode).toBe('preset');
    expect(metaphorScene?.diagramData?.metaphorScene?.preset).toBe('lock-and-key');
    expect(metaphorScene?.diagramData?.metaphorScene?.outcome).toBe('unlock');
    expect(result.scenes.at(-1)?.template).toBe('summary-takeaways');
  });

  it('reviews all project scenes to deduplicate presets and upgrade metaphor scenes', async () => {
    clearLlmEnv();
    const scenes: SceneSpec[] = [
      makeScene({
        id: 's1',
        index: 0,
        title: '比喻：門鎖與金鑰',
        template: 'element-composed',
        script: '把 EAPOL 想成門鎖，正確金鑰才能解鎖。',
        diagramData: {
          metaphorScene: { mode: 'preset', preset: 'lock-and-key', subjectLabel: 'AP(鎖)', actorLabel: 'PTK(金鑰)' },
        },
      }),
      makeScene({
        id: 's2',
        index: 1,
        title: '比喻：雙層金鑰衍生',
        template: 'element-composed',
        script: 'PMK 是主鑰，混入 Nonce 衍生出臨時子鑰 PTK。',
        diagramData: {
          metaphorScene: { mode: 'preset', preset: 'lock-and-key', subjectLabel: 'PMK(大鑰)', actorLabel: 'Nonce' },
        },
      }),
      makeScene({
        id: 's3',
        index: 2,
        title: '比喻：濾波防護盾',
        template: 'architecture-flow',
        script: 'RF 濾波器就像一層盾牌濾網，擋掉雜訊干擾。',
      }),
    ];

    const reviewed = await reviewProjectMetaphorsWithLlm({
      topic: 'Wi-Fi EAPOL',
      scenes,
      language: 'zh-TW',
    });

    expect(reviewed.scenes[0].diagramData?.metaphorScene?.preset).toBe('lock-and-key');
    expect(reviewed.scenes[1].diagramData?.metaphorScene?.preset).toBe('key-derivation');
    expect(reviewed.scenes[2].template).toBe('element-composed');
    expect(reviewed.scenes[2].diagramData?.metaphorScene?.preset).toBe('shield-filter');
    expect(reviewed.upgradedScenes).toHaveLength(2);
  });

  it('always ensures teaching scenes explain the technical term first then add a contextual day-to-day metaphor while preserving specialized diagrams', async () => {
    clearLlmEnv();
    let callCount = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        callCount += 1;
        if (callCount === 1) {
          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      title: 'Wi-Fi 7 MLO & EAPOL',
                      subtitle: 'Technical + Everyday Metaphor',
                      videoTheme: 'amber-explainer',
                      scenes: [
                        {
                          title: '課程導覽',
                          subtitle: 'Overview',
                          durationSeconds: 10,
                          template: 'title-hero',
                          effect: 'zoom-focus',
                          keyPoints: ['EAPOL', 'MLO'],
                          script: '本課程介紹 Wi-Fi 7 安全與多鏈路核心技術。',
                        },
                        {
                          title: 'OFDMA 副載波配置',
                          subtitle: 'Spectrum Allocation',
                          durationSeconds: 10,
                          template: 'ofdm-spectrum',
                          effect: 'sweep-scan',
                          keyPoints: ['OFDMA', 'RU 分配'],
                          script: 'OFDMA 將頻寬切分為多個 RU 資源單位，讓多裝置同時傳輸。',
                        },
                        {
                          title: 'EAPOL 門禁驗證',
                          subtitle: 'Access Control',
                          durationSeconds: 10,
                          template: 'architecture-flow',
                          effect: 'signal-pulse',
                          keyPoints: ['EAPOL', 'PTK'],
                          script: 'EAPOL 負責在鏈路建立前完成身分與金鑰驗證。',
                        },
                      ],
                    }),
                  },
                },
              ],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({ choices: [{ message: { content: JSON.stringify({ changes: [] }) } }] }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      })
    );

    const result = await generateVideoPlanWithLlm({
      topic: 'Wi-Fi 7 MLO & EAPOL',
      durationSeconds: 30,
      domain: 'auto',
      videoTheme: 'auto',
      language: 'zh-TW',
      llmConfig: {
        provider: 'openai-compatible',
        baseUrl: 'https://api.example.com/v1',
        apiKey: 'unit-test-key',
        model: 'test-model',
      },
    });

    expect(result.scenes[1].script).toMatch(/三件事/);
    const ofdmaScene = result.scenes.find((scene) => scene.title === 'OFDMA 副載波配置');
    expect(ofdmaScene?.template).toBe('ofdm-spectrum');
    expect(ofdmaScene?.script.startsWith('OFDMA 將頻寬切分為多個 RU 資源單位')).toBe(true);
    expect(ofdmaScene?.script).toMatch(/就像|好比|想像/);

    const eapolScene = result.scenes.find((scene) => scene.title === 'EAPOL 門禁驗證');
    expect(eapolScene?.script.startsWith('EAPOL 負責在鏈路建立前完成身分與金鑰驗證')).toBe(true);
    expect(eapolScene?.script).toMatch(/就像|好比|想像/);
    expect(eapolScene?.template).toBe('element-composed');
    expect(eapolScene?.diagramData?.metaphorScene?.preset).toBe('lock-and-key');
  });

  it('splits overlong scenes in 20-minute courses into crisp technical + metaphor parts', () => {
    const mockScenes = Array.from({ length: 60 }, (_, idx) => ({
      title: idx === 0 ? '課程封面' : idx === 59 ? '重點總結' : `章節 ${idx}`,
      subtitle: 'WI-FI 7',
      durationSeconds: 20,
      template: (idx === 0 ? 'title-hero' : idx === 59 ? 'summary-takeaways' : 'architecture-flow') as SceneSpec['template'],
      effect: 'signal-pulse' as const,
      visualDescription: 'desc',
      keyPoints: ['技術重點', '生活比喻'],
      script: 'MLO 讓裝置同時使用多頻段傳輸。這就像把單線道拓寬成多線道高速公路，降低塞車延遲。',
    }));

    const expanded = splitOverlongScenesForLongForm(mockScenes, 1200);
    const total = expanded.reduce((sum, s) => sum + s.durationSeconds, 0);
    const avg = total / expanded.length;

    expect(expanded.length).toBeGreaterThan(90);
    expect(total).toBe(1200);
    expect(avg).toBeLessThanOrEqual(11);
    expect(expanded[1].script).toContain('MLO 讓裝置同時使用多頻段傳輸');
    expect(expanded[2].script).toContain('高速公路');
  });

  it('enforces cover page, chapter-divider transition pages, and conclusion page systematically', () => {
    const flatScenes = Array.from({ length: 10 }, (_, idx) => ({
      title: `技術單元 ${idx + 1}`,
      subtitle: 'WI-FI 7',
      durationSeconds: 10,
      template: 'architecture-flow' as SceneSpec['template'],
      effect: 'signal-pulse' as const,
      visualDescription: 'desc',
      keyPoints: ['重點一', '重點二'],
      script: '技術解說內容。這就像日常生活中的例子。',
    }));

    const structured = ensureCourseStructure(flatScenes, {
      topic: 'Wi-Fi 7 MLO 實戰',
      targetSeconds: 300,
      audience: 'Entry level engineer',
      language: 'zh-TW',
    });

    expect(structured[0].template).toBe('title-hero');
    expect(structured[0].diagramData?.chapterList?.length).toBeGreaterThanOrEqual(2);
    expect(structured[0].diagramData?.courseDurationLabel).toContain('5');
    expect(structured[structured.length - 1].template).toBe('summary-takeaways');
    expect(structured[structured.length - 1].diagramData?.nextStepText).toBeTruthy();

    const dividers = structured.filter((s) => s.template === 'chapter-divider');
    expect(dividers.length).toBeGreaterThanOrEqual(2);
    expect(dividers[0].diagramData?.chapterNumber).toBe(1);
    expect(dividers[0].diagramData?.totalChapters).toBe(dividers.length);
  });

  it('repairs an incomplete Scene 2 learning preview and keeps its hook aligned with three visual points', () => {
    type Payload = Parameters<typeof ensureCourseStructure>[0][number];
    const payload = (title: string, template: Payload['template'], overrides: Partial<Payload> = {}): Payload => ({
      title,
      subtitle: '',
      durationSeconds: 8,
      template,
      effect: 'cascade-reveal',
      visualDescription: '',
      keyPoints: [],
      script: '',
      ...overrides,
    });
    const scenes: Payload[] = [
      payload('Wi-Fi 握手', 'title-hero'),
      payload('你將學到三件事', 'element-composed', {
        keyPoints: ['AP 與 PC', '認證流程'],
        visualDescription: '左側文字列出二項學習目標；右側故障示意作為 hook。',
        script: '這部影片你將學到三件事：第一，AP 與 PC 如何發現彼此；第二，認證與 4-Way Handshake。為何無法上網？',
      }),
      ...['裝置如何互相辨識', '認證與金鑰交換', '連線失敗的排查'].map((chapterTitle) =>
        payload(chapterTitle, 'chapter-divider', { chapterTitle })
      ),
      payload('課程總結', 'summary-takeaways'),
    ];

    const result = ensureCourseStructure(scenes, {
      topic: 'Wi-Fi 握手',
      targetSeconds: 60,
      language: 'zh-TW',
    });

    expect(result[0].script).not.toMatch(/三件事/);
    expect(result[1].script).toContain('第三，連線失敗的排查');
    expect(result[1].script).toContain('為何無法上網？');
    expect(result[1].keyPoints).toEqual(['裝置如何互相辨識', '認證與金鑰交換', '連線失敗的排查']);
    expect(result[1].visualDescription).toContain('列出三項學習目標');
  });

  it('deduplicates a paraphrased Scene 2 learning preview instead of inserting a second agenda scene', () => {
    type Payload = Parameters<typeof ensureCourseStructure>[0][number];
    const scene = (title: string, template: Payload['template'], script: string): Payload => ({
      title,
      subtitle: '',
      durationSeconds: template === 'title-hero' ? 6 : 10,
      template,
      effect: 'zoom-focus',
      visualDescription: '',
      keyPoints: [],
      script,
    });
    const scenes: Payload[] = [
      scene('無線小偵探', 'title-hero', '人走過客廳，沒留下腳印。'),
      scene('本課學習重點', 'element-composed', '這部影片你將學到三件事：第一，看見變化；第二，猜得更準；第三，安心使用。'),
      scene('關燈也知道？', 'element-composed', '這部影片你會學三件事：怎麼察覺、怎麼少猜錯、怎麼安心用。關了燈，怎麼知道有人走過？'),
      ...['看見變化', '猜得更準', '安心使用'].map((title) =>
        scene(title, 'chapter-divider', `進入${title}。`)
      ),
      scene('小偵探結案', 'summary-takeaways', '一起試試。'),
    ];

    const result = ensureCourseStructure(scenes, {
      topic: 'Wi-Fi 感測入門',
      targetSeconds: 60,
      language: 'zh-TW',
    });

    const previews = result.filter((item, index) => index > 0 && isLearningPreviewScene(item));
    expect(previews).toHaveLength(1);
    expect(previews[0]).toBe(result[1]);
    expect(previews[0].script).toMatch(/第一，.*第二，.*第三，/);
    expect(previews[0].script).toContain('關了燈，怎麼知道有人走過？');
  });

  it('repairs the learning preview after AI regeneration of Scene 2', async () => {
    clearLlmEnv();
    const scene = makeScene({
      id: 'scene-2',
      index: 1,
      title: '你將學到三件事',
      keyPoints: ['AP 與 PC', '認證流程'],
      script: '這部影片你將學到三件事：第一，AP 與 PC；第二，認證流程。',
      visualDescription: '左側文字列出二項學習目標。',
    });
    const regenerated = await regenerateSceneWithLlm({
      topic: 'Wi-Fi 握手',
      scene,
      allScenes: [
        makeScene({ id: 'chapter-1', index: 2, template: 'chapter-divider', title: '裝置辨識', chapterTitle: '裝置辨識' }),
        makeScene({ id: 'chapter-2', index: 3, template: 'chapter-divider', title: '認證流程', chapterTitle: '認證流程' }),
        makeScene({ id: 'chapter-3', index: 4, template: 'chapter-divider', title: '故障排查', chapterTitle: '故障排查' }),
      ],
      action: 'rewrite-script-no-read',
      language: 'zh-TW',
    });

    expect(regenerated.scenePatch.script).toContain('第三，故障排查');
    expect(regenerated.scenePatch.keyPoints).toEqual(['裝置辨識', '認證流程', '故障排查']);
    expect(regenerated.scenePatch.visualDescription).toContain('列出三項學習目標');
  });

  it('guards physical-signal and RF templates against unrelated cryptography or checklist content', () => {
    expect(
      enforceSemanticTemplateCompatibility(
        'signal-waveform',
        'Nonce 與熵的重要性 ANonce 與 SNonce 為 32 bytes 隨機數，重複會破壞密鑰安全性。'
      )
    ).not.toBe('signal-waveform');

    expect(
      enforceSemanticTemplateCompatibility(
        'signal-waveform',
        '使用示波器量測 100MHz REFCLK 時脈抖動與電源壓降漣波'
      )
    ).toBe('signal-waveform');

    expect(
      enforceSemanticTemplateCompatibility(
        'packet-simulator',
        '最佳實務建議：啟用 802.11r、禁止重複安裝金鑰並監控重傳率'
      )
    ).not.toBe('packet-simulator');

    expect(
      hasMatchingDiagramData('comparison-matrix', {
        comparisonHeaders: ['建議', '優先'],
        comparisonRows: [{ metric: '802.11r', optionA: '高', optionB: '低延遲', highlight: 'A' }],
      })
    ).toBe(true);
    expect(
      hasMatchingDiagramData('packet-simulator', {
        comparisonHeaders: ['建議', '優先'],
        comparisonRows: [{ metric: '802.11r', optionA: '高', optionB: '低延遲', highlight: 'A' }],
      })
    ).toBe(false);
  });

  it('prevents non-waveform scenes from receiving signal-waveform or packet-simulator during plan generation', async () => {
    clearLlmEnv();
    let fetchCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        fetchCalls += 1;
        if (fetchCalls > 1) {
          return new Response(
            JSON.stringify({
              choices: [{ message: { content: JSON.stringify({}) } }],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    title: 'EAPOL 4-Way Handshake',
                    subtitle: 'Security Essentials',
                    scenes: [
                      {
                        title: 'EAPOL 封面',
                        subtitle: 'Overview',
                        durationSeconds: 6,
                        template: 'title-hero',
                        effect: 'cascade-reveal',
                        keyPoints: ['4-Way Handshake'],
                        script: '介紹 EAPOL 四次握手的核心安全流程。',
                      },
                      {
                        title: 'Nonce 與熵的重要性',
                        subtitle: 'ANonce / SNonce',
                        durationSeconds: 8,
                        template: 'signal-waveform',
                        effect: 'sweep-scan',
                        visualDescription: '以 signal-waveform 顯示 ANonce 與 SNonce',
                        keyPoints: ['ANonce / SNonce', '隨機性'],
                        script: '技術：ANonce 與 SNonce 為 32 bytes 隨機數，提供每次握手獨特性。想像：每次交易都帶不同的紙條。',
                        diagramData: {
                          waveformChannels: [{ label: 'ANonce', color: '#0fb', type: 'data' }],
                          visualCaption: 'Nonce 隨機性',
                        },
                      },
                      {
                        title: '漫遊比較',
                        subtitle: '802.11r vs Full',
                        durationSeconds: 8,
                        template: 'comparison-matrix',
                        effect: 'zoom-focus',
                        keyPoints: ['802.11r'],
                        script: '技術：比較完整 4-Way 與 802.11r 快速漫遊差異。想像：像一般通關與快速通關。',
                        diagramData: {
                          comparisonHeaders: ['802.11r', 'Full'],
                          comparisonRows: [{ metric: '延遲', optionA: '低', optionB: '高', highlight: 'A' }],
                        },
                      },
                      {
                        title: '排查清單',
                        subtitle: 'Checklist',
                        durationSeconds: 8,
                        template: 'debug-checklist',
                        effect: 'cascade-reveal',
                        keyPoints: ['檢查 MIC'],
                        script: '技術：逐項確認金鑰與 MIC 驗證結果。想像：像起飛前的機師檢查表。',
                      },
                      {
                        title: '日誌判讀',
                        subtitle: 'Logs',
                        durationSeconds: 8,
                        template: 'code-log',
                        effect: 'sweep-scan',
                        keyPoints: ['EAPOL timeout'],
                        script: '技術：檢查驅動日誌中的逾時紀錄。想像：像翻閱黑盒子紀錄。',
                        diagramData: {
                          codeLanguage: 'log',
                          codeTitle: 'hostapd.log',
                          codeLines: [{ lineNo: 1, text: 'EAPOL-Key timeout', level: 'error' }],
                        },
                      },
                      {
                        title: '最佳實務建議',
                        subtitle: '部署與韌性強化',
                        durationSeconds: 8,
                        template: 'comparison-matrix',
                        effect: 'zoom-focus',
                        keyPoints: ['802.11r', '禁止重複安裝'],
                        script: '技術：啟用 802.11r、禁止重複安裝金鑰並監控重傳率。想像：像為建築加裝防火門與定期巡檢。',
                        diagramData: {
                          comparisonHeaders: ['建議', '優先'],
                          comparisonRows: [
                            { metric: '啟用 802.11r', optionA: '高優先', optionB: '降低漫遊延遲', highlight: 'A' },
                            { metric: '禁止重裝 PTK', optionA: '高優先', optionB: '防止 KRACK', highlight: 'A' },
                          ],
                        },
                      },
                      {
                        title: '總結要點',
                        subtitle: 'Takeaways',
                        durationSeconds: 6,
                        template: 'summary-takeaways',
                        effect: 'zoom-focus',
                        keyPoints: ['核對金鑰材料', '檢查 Nonce', '設定重試'],
                        script: '三個核心要點總結。',
                        diagramData: { nextStepText: '使用 Wireshark 實作驗證' },
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      })
    );

    const result = await generateVideoPlanWithLlm({
      topic: 'EAPOL 4-Way Handshake',
      durationSeconds: 60,
      domain: 'debug-logic',
      language: 'zh-TW',
      llmConfig: {
        provider: 'openai-compatible',
        baseUrl: 'https://api.example.com/v1',
        apiKey: 'unit-test-key',
        model: 'test-model',
      },
    });

    const nonceScene = result.scenes.find(
      (s) => s.template !== 'chapter-divider' && s.script.includes('ANonce')
    );
    expect(nonceScene).toBeDefined();
    expect(nonceScene?.template).not.toBe('signal-waveform');
    expect(nonceScene?.diagramData?.waveformChannels).toBeUndefined();

    const bestPracticeScene = result.scenes.find(
      (s) => s.template !== 'chapter-divider' && s.script.includes('防火門')
    );
    expect(bestPracticeScene).toBeDefined();
    expect(bestPracticeScene?.template).toBe('comparison-matrix');
    expect(bestPracticeScene?.diagramData?.comparisonRows?.length).toBeGreaterThan(0);

    expect(result.scenes.some((s) => s.template === 'signal-waveform')).toBe(false);
    expect(result.scenes.some((s) => s.template === 'packet-simulator')).toBe(false);
  });

  it('applies single-scene natural-language custom-tweak instructions via LLM and smart-fallback', async () => {
    clearLlmEnv();
    const fallbackRes = await regenerateSceneWithLlm({
      topic: 'EAPOL 4-Way Handshake',
      scene: makeScene({
        title: '最佳實務建議',
        keyPoints: ['啟用 802.11r', '禁止重裝金鑰', '監控重傳率'],
        script: '建議啟用快速漫遊並嚴格驗證重放計數器。',
      }),
      action: 'custom-tweak',
      customPrompt: '改成比較對照表，精簡重點成 2 項',
      language: 'zh-TW',
    });

    expect(fallbackRes.mode).toBe('smart-fallback');
    expect(fallbackRes.scenePatch.template).toBe('comparison-matrix');
    expect(fallbackRes.scenePatch.keyPoints).toHaveLength(2);
    expect(fallbackRes.scenePatch.diagramData?.comparisonRows?.length).toBeGreaterThan(0);

    let capturedBody = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url, init) => {
        capturedBody = String(init?.body || '');
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    template: 'protocol-timeline',
                    effect: 'cascade-reveal',
                    visualDescription: '依微調指令改為時間軸',
                    remotionPrimitives: ['state-card'],
                    keyPoints: ['M1 傳送 ANonce', 'M2 回傳 SNonce'],
                    script: '技術：M1 與 M2 交換亂數。想像：像雙方各自亮出一次性通關密語。',
                    diagramData: {
                      protocolSteps: [
                        { actor: 'AP', target: 'STA', message: 'ANonce', timing: 'T1' },
                        { actor: 'STA', target: 'AP', message: 'SNonce', timing: 'T2' },
                      ],
                    },
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      })
    );

    const llmRes = await regenerateSceneWithLlm({
      topic: 'EAPOL 4-Way Handshake',
      scene: makeScene({ title: 'Nonce 交換', script: 'ANonce 與 SNonce 交換流程' }),
      action: 'custom-tweak',
      customPrompt: '改用時間軸呈現 M1 與 M2 交換步驟',
      language: 'zh-TW',
      llmConfig: {
        provider: 'openai-compatible',
        baseUrl: 'https://api.example.com/v1',
        apiKey: 'unit-test-key',
        model: 'test-model',
      },
    });

    expect(capturedBody).toContain('改用時間軸呈現 M1 與 M2 交換步驟');
    expect(llmRes.mode).toBe('llm');
    expect(llmRes.scenePatch.template).toBe('protocol-timeline');
    expect(llmRes.scenePatch.diagramData?.protocolSteps).toHaveLength(2);
  });

  it('routes planning & metaphor tasks to claude-opus-5-5 and terminology/single-scene tweaks to gpt-5-mini', async () => {
    clearLlmEnv();
    process.env.GNAI_TOKEN = 'env-test-token';
    process.env.GNAI_MODEL = 'gpt-5-mini';
    process.env.LLM_MODEL_ROUTING_ENABLED = 'false';

    expect(resolveLlmConfig(undefined, 'planning').model).toBe('claude-opus-5-5');
    expect(resolveLlmConfig(undefined, 'fast').model).toBe('gpt-5-mini');
    expect(
      resolveLlmConfig({ provider: 'intel-gnai', apiKey: '', model: 'gpt-5-mini' }, 'planning').model
    ).toBe('claude-opus-5-5');

    const status = getEnvLlmStatus();
    expect(status.planningModel).toBe('claude-opus-5-5');
    expect(status.fastModel).toBe('gpt-5-mini');

    const requestedModels: string[] = [];
    let callCount = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url, init) => {
        const parsedBody = JSON.parse(String(init?.body || '{}')) as { model?: string };
        if (parsedBody.model) requestedModels.push(parsedBody.model);
        callCount += 1;
        if (callCount === 1) {
          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      title: 'PCIe Training',
                      subtitle: 'Tiered Models',
                      scenes: [
                        {
                          title: '封面',
                          subtitle: 'Overview',
                          durationSeconds: 6,
                          template: 'title-hero',
                          effect: 'cascade-reveal',
                          keyPoints: ['PCIe'],
                          script: '介紹 PCIe 基本概念。',
                        },
                        {
                          title: '鏈路訓練',
                          subtitle: 'LTSSM',
                          durationSeconds: 8,
                          template: 'state-machine',
                          effect: 'cascade-reveal',
                          keyPoints: ['Detect', 'Polling'],
                          script: '技術：LTSSM 依序完成鏈路訓練。想像：像雙方握手確認訊號速率。',
                          diagramData: {
                            stateNodes: [
                              { id: 'a', label: 'Detect', status: 'normal' },
                              { id: 'b', label: 'L0', status: 'success' },
                            ],
                            stateTransitions: [{ from: 'a', to: 'b', trigger: 'OK' }],
                          },
                        },
                        {
                          title: '總結',
                          subtitle: 'Summary',
                          durationSeconds: 6,
                          template: 'summary-takeaways',
                          effect: 'zoom-focus',
                          keyPoints: ['重點一', '重點二', '重點三'],
                          script: '總結三個重點。',
                        },
                      ],
                    }),
                  },
                },
              ],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: JSON.stringify({ upgrades: [] }) } }],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      })
    );

    const plan = await generateVideoPlanWithLlm({
      topic: 'PCIe LTSSM',
      durationSeconds: 30,
      domain: 'debug-logic',
      language: 'zh-TW',
    });
    // Call 1: master plan (planning tier -> claude-opus-5-5), Call 2: regional terminology check (fast tier -> gpt-5-mini)
    expect(requestedModels[0]).toBe('claude-opus-5-5');
    expect(requestedModels[1]).toBe('gpt-5-mini');

    requestedModels.length = 0;
    await reviewProjectMetaphorsWithLlm({
      topic: 'PCIe LTSSM',
      scenes: plan.scenes,
      language: 'zh-TW',
    });
    expect(requestedModels[0]).toBe('claude-opus-5-5');

    requestedModels.length = 0;
    await regenerateSceneWithLlm({
      topic: 'PCIe LTSSM',
      scene: makeScene({ title: 'LTSSM', script: '檢查狀態機轉換' }),
      action: 'custom-tweak',
      customPrompt: '精簡重點',
      language: 'zh-TW',
    });
    expect(requestedModels[0]).toBe('gpt-5-mini');
  });
});
