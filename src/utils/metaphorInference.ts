import type {
  ContentLanguage,
  MetaphorPresetId,
  MetaphorSceneSpec,
  SvgMotionAction,
  SvgMotionObject,
  SvgMotionPrimitiveShape,
  SvgMotionSpec,
  SvgMotionStep,
  VisualTemplate,
} from '../types/training';

export const DEFAULT_SVG_STAGE_WIDTH = 1200;
export const DEFAULT_SVG_STAGE_HEIGHT = 640;
export const MAX_SVG_MOTION_OBJECTS = 6;
export const MAX_SVG_MOTION_STEPS = 8;

export const METAPHOR_PRESET_IDS: readonly MetaphorPresetId[] = [
  'lock-and-key',
  'key-derivation',
  'highway-lanes',
  'envelope-handshake',
  'traffic-gate',
  'water-pipe-pressure',
  'shield-filter',
] as const;

export const SVG_MOTION_SHAPES: readonly SvgMotionPrimitiveShape[] = [
  'lock',
  'key',
  'shield',
  'envelope',
  'packet',
  'gate',
  'pipe',
  'node',
  'chip',
  'signal-wave',
  'badge',
  'arrow',
  'rect',
  'circle',
] as const;

export const SVG_MOTION_ACTIONS: readonly SvgMotionAction[] = [
  'enter',
  'move-to-anchor',
  'move-by',
  'rotate',
  'scale',
  'pulse',
  'unlock-lift',
  'color-shift',
] as const;

export const METAPHOR_PRESET_DESCRIPTIONS: Record<MetaphorPresetId, string> = {
  'lock-and-key': '實體門鎖與鑰匙插入旋轉解鎖（適合 EAPOL 門禁、權限控管、密碼驗證）',
  'key-derivation': '主鑰與隨機數原料進入鍛造爐衍生出臨時子鑰（適合 PMK→PTK 衍生、PRF、雙層金鑰、Nonce 混入）',
  'highway-lanes': '多線道高速公路並行車流（適合 MLO 多鏈路、MIMO、PCIe Lanes、頻寬聚合）',
  'envelope-handshake': '雙端往返交換封蠟信封並驗章（適合 4-Way Handshake、MIC 簽章、TLS、TCP 交握）',
  'traffic-gate': '閘門與紅綠燈排隊放行（適合 CSMA/CA、仲裁、流控、電源門控、Replay 防重播）',
  'water-pipe-pressure': '管徑水壓與瓶頸閥門（適合阻抗、吞吐瓶頸、電流壓降、RF 鏈路餘裕）',
  'shield-filter': '多層濾網盾牌阻擋雜訊並放行乾淨訊號（適合 RF 濾波、EMI/Desense、雜訊抑制、防火牆）',
};

export function isMetaphorPresetId(value: unknown): value is MetaphorPresetId {
  return typeof value === 'string' && (METAPHOR_PRESET_IDS as readonly string[]).includes(value);
}

export function isSvgMotionShape(value: unknown): value is SvgMotionPrimitiveShape {
  return typeof value === 'string' && (SVG_MOTION_SHAPES as readonly string[]).includes(value);
}

export function isSvgMotionAction(value: unknown): value is SvgMotionAction {
  return typeof value === 'string' && (SVG_MOTION_ACTIONS as readonly string[]).includes(value);
}

export function getDefaultAnchorsForShape(shape: SvgMotionPrimitiveShape): Record<string, { dx: number; dy: number }> {
  const base: Record<string, { dx: number; dy: number }> = {
    center: { dx: 0, dy: 0 },
    left: { dx: -112, dy: 0 },
    right: { dx: 112, dy: 0 },
    top: { dx: 0, dy: -98 },
    bottom: { dx: 0, dy: 98 },
  };
  if (shape === 'lock') {
    return {
      ...base,
      keyhole: { dx: -16, dy: 24 },
      shackle: { dx: 0, dy: -82 },
    };
  }
  if (shape === 'key') {
    return {
      ...base,
      tip: { dx: 84, dy: 0 },
      bow: { dx: -64, dy: 0 },
    };
  }
  if (shape === 'gate') {
    return {
      ...base,
      entry: { dx: -118, dy: 12 },
      exit: { dx: 118, dy: 12 },
    };
  }
  if (shape === 'shield') {
    return {
      ...base,
      front: { dx: -108, dy: 0 },
      behind: { dx: 108, dy: 0 },
    };
  }
  return base;
}

function splitShortSentences(script: string): string[] {
  return script
    .split(/(?<=[。！？!?.])\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function extractTechnicalTerm(text: string, fallback: string): string {
  const acronym = text.match(/\b(EAPOL|PMK|PTK|GTK|WPA3|WPA2|MLO|PCIe|OFDMA|CSMA\/CA|TLS|TCP|EMI|RF|BLE|LTSSM|LNA|PA)\b/i);
  if (acronym) return acronym[0];
  return fallback;
}

/**
 * Deterministically detects vivid physical metaphors in a scene script so both
 * LLM post-processing and smart-fallback mode can automatically render concrete
 * animated objects (e.g., lock & key unlocking) instead of generic boxes.
 */
export function inferMetaphorFromScript(
  script: string,
  title?: string,
  keyPoints?: string[]
): MetaphorSceneSpec | undefined {
  const text = `${title || ''} ${script || ''}`.trim();
  if (!text) return undefined;
  const lower = text.toLowerCase();
  const sentences = splitShortSentences(script || '');
  // "think of" is the exact phrasing the generation prompt mandates for English scripts
  // ("Think of it like..." / "Just like..."), but the model doesn't always include "like" right
  // after it (e.g. "Think of a VIP lane..."). Missing it here meant alignMetaphorWithScript()
  // could never auto-correct a wrong preset for scripts using that (very common) phrasing.
  const hasAnalogyCue = /想像|就像|好比|宛如|比喻|類似|門鎖|鑰匙|主鑰|子鑰|衍生|高速公路|紅綠燈|閘門|信封|水管|水壓|盾牌|濾網|imagine|like a|think of|picture (it|this)|just like|metaphor|analogy|padlock|keyhole/.test(
    lower
  );
  const term = extractTechnicalTerm(text, (keyPoints?.[0] || title || '核心機制').slice(0, 18));

  if (/(主鑰|子鑰|雙層金鑰|金鑰衍生|衍生出.*(ptk|金鑰)|pmk.*ptk|prf\s*\(|key derivation|master key.*session key)/.test(lower)) {
    return {
      mode: 'preset',
      preset: 'key-derivation',
      subjectLabel: /pmk/i.test(text) ? 'PMK 主鑰' : '長期主鑰',
      actorLabel: /nonce/i.test(text) ? 'ANonce + SNonce 原料' : '隨機數原料 (Nonce)',
      outcomeLabel: /ptk/i.test(text) ? '衍生出專屬 PTK 子鑰' : '衍生出臨時會話子鑰',
      failureLabel: 'Nonce 不重複 → 每次連線金鑰唯一',
      outcome: 'unlock',
      beatCaptions: [
        sentences[0]?.slice(0, 32) || '輸入長期主鑰作為安全根基',
        sentences[1]?.slice(0, 32) || '混入雙方 Nonce 與位址原料',
        sentences[2]?.slice(0, 32) || '鍛造出本次連線專屬臨時子鑰',
      ],
    };
  }

  if (/(門鎖|新門|轉門|開門|鑰匙|鎖孔|解鎖|門禁|padlock|keyhole|unlock|lock and key)/.test(lower) || (hasAnalogyCue && /金鑰|入場權|key/.test(lower))) {
    const isReject = /失敗|拒絕|錯誤金鑰|鎖死|reject|denied|mismatch/.test(lower) && !/再給入場權|確定是正確的金鑰|unlock|解鎖|打開/.test(lower);
    const isFastRoam = /802\.11r|fast\s*transition|漫遊|重切|新門|預協商/.test(lower);
    const keyLabel = isFastRoam
      ? '802.11r 預協商金鑰'
      : /PMK|PTK|GTK/i.test(text)
      ? text.match(/\b(PMK|PTK|GTK)\b/i)![0].toUpperCase() + ' 金鑰'
      : /金鑰|key/i.test(text)
      ? `${term} 金鑰`
      : '驗證金鑰';
    return {
      mode: 'preset',
      preset: 'lock-and-key',
      subjectLabel: isFastRoam ? '新 AP 門鎖 (Target AP)' : `${term} 門禁鎖`,
      actorLabel: keyLabel,
      outcomeLabel: isFastRoam
        ? '轉門瞬間解鎖 → 減少中斷'
        : isReject
        ? '金鑰不符 → 拒絕入場'
        : '金鑰吻合 → 放行入場',
      failureLabel: isFastRoam
        ? '無預協商 → 到新門才重握手延遲'
        : /失敗|原因|錯誤|定位/.test(lower)
        ? '若金鑰不符 → 立刻鎖定連線失敗原因'
        : '金鑰錯誤 → 保持鎖定',
      outcome: isReject ? 'reject' : 'unlock',
      beatCaptions: [
        sentences[0]?.slice(0, 32) || (isFastRoam ? '漫遊前先完成新 AP 金鑰預協商' : '門鎖代表安全門禁檢查點'),
        sentences[1]?.slice(0, 32) || (isFastRoam ? '抵達新門前已備妥暫時金鑰' : '正確金鑰插入旋轉完成驗證'),
        sentences[2]?.slice(0, 32) || (isFastRoam ? '轉門瞬間立即解鎖，大幅降低切換延遲' : '解鎖放行，異常則快速定位失敗點'),
      ],
    };
  }

  if (hasAnalogyCue && /(高速公路|車道|多線道|塞車|highway|lane|tollway)/.test(lower)) {
    return {
      mode: 'preset',
      preset: 'highway-lanes',
      subjectLabel: `${term} 多線道傳輸`,
      actorLabel: '並行資料車流',
      outcomeLabel: '多通道同時分流，降低塞車延遲',
      failureLabel: '單線道壅塞 → 延遲上升',
      outcome: 'flow',
      beatCaptions: [
        sentences[0]?.slice(0, 32) || '建立多條並行傳輸車道',
        sentences[1]?.slice(0, 32) || '封包依通道狀況動態分流',
        sentences[2]?.slice(0, 32) || '總吞吐提升且尾端延遲下降',
      ],
    };
  }

  if (hasAnalogyCue && /(信封|寄信|封蠟|簽章|握手|envelope|letter|handshake)/.test(lower)) {
    return {
      mode: 'preset',
      preset: 'envelope-handshake',
      subjectLabel: `${term} 雙向驗證`,
      actorLabel: '加密憑證封包',
      outcomeLabel: '雙方驗章一致 → 建立安全通道',
      failureLabel: '驗章失敗 → 中斷握手',
      outcome: 'unlock',
      beatCaptions: [
        sentences[0]?.slice(0, 32) || '發起端送出驗證請求信封',
        sentences[1]?.slice(0, 32) || '接收端核對憑證並回傳確認',
        sentences[2]?.slice(0, 32) || '雙向驗證完成正式連線',
      ],
    };
  }

  if (hasAnalogyCue && /(紅綠燈|閘門|關卡|排隊|守門|traffic|gate|barrier|arbiter)/.test(lower)) {
    return {
      mode: 'preset',
      preset: 'traffic-gate',
      subjectLabel: `${term} 閘門仲裁`,
      actorLabel: '待傳送訊框',
      outcomeLabel: '綠燈放行 → 避免碰撞衝突',
      failureLabel: '紅燈等待 → 退避重試',
      outcome: 'flow',
      beatCaptions: [
        sentences[0]?.slice(0, 32) || '請求端在閘門前偵測通道狀態',
        sentences[1]?.slice(0, 32) || '確認空閒後閘門升起放行',
        sentences[2]?.slice(0, 32) || '有序通過確保傳輸穩定',
      ],
    };
  }

  if (hasAnalogyCue && /(水管|水壓|水流|瓶頸|漏斗|閥門|pipe|water|pressure|funnel|bottleneck)/.test(lower)) {
    return {
      mode: 'preset',
      preset: 'water-pipe-pressure',
      subjectLabel: `${term} 流量管線`,
      actorLabel: '訊號 / 能量流',
      outcomeLabel: '排除瓶頸後流量恢復平順',
      failureLabel: '管徑受限 → 壓降與塞車',
      outcome: 'flow',
      beatCaptions: [
        sentences[0]?.slice(0, 32) || '上游輸入穩定流量與能量',
        sentences[1]?.slice(0, 32) || '經過關鍵瓶頸與損耗節點',
        sentences[2]?.slice(0, 32) || '維持足夠餘裕確保下游接收',
      ],
    };
  }

  if (hasAnalogyCue && /(盾牌|濾網|過濾|防護罩|擋掉|雜訊牆|shield|filter|firewall)/.test(lower)) {
    return {
      mode: 'preset',
      preset: 'shield-filter',
      subjectLabel: `${term} 防護濾網`,
      actorLabel: '乾淨訊號 vs 雜訊干擾',
      outcomeLabel: '阻擋干擾並保留有效訊號',
      failureLabel: '防護不足 → 雜訊穿透失真',
      outcome: 'flow',
      beatCaptions: [
        sentences[0]?.slice(0, 32) || '有效訊號與環境雜訊同時進入',
        sentences[1]?.slice(0, 32) || '濾網盾牌反射帶外干擾',
        sentences[2]?.slice(0, 32) || '乾淨訊號穩定送達後端',
      ],
    };
  }

  return undefined;
}

function shapeForNarration(text: string, fallback: SvgMotionPrimitiveShape): SvgMotionPrimitiveShape {
  if (/鎖|门|門|lock/i.test(text)) return 'lock';
  if (/鑰|钥|key/i.test(text)) return 'key';
  if (/盾|防護|protect|shield/i.test(text)) return 'shield';
  if (/信封|信件|封蠟|envelope/i.test(text)) return 'envelope';
  if (/水管|水壓|pipe/i.test(text)) return 'pipe';
  if (/閘|關卡|gate/i.test(text)) return 'gate';
  if (/封包|訊框|packet/i.test(text)) return 'packet';
  if (/箱|盒|蓋|門|box|door/i.test(text)) return 'rect';
  if (/拼圖|迷宮|石頭|碎片|puzzle|maze/i.test(text)) return 'node';
  return fallback;
}

export function buildScriptAnchoredMetaphor(
  script: string,
  title?: string,
  keyPoints?: string[]
): MetaphorSceneSpec | undefined {
  const inferred = inferMetaphorFromScript(script, title, keyPoints);
  if (inferred) return inferred;

  if (!hasEverydayMetaphor(script)) return undefined;
  const captions = splitShortSentences(script).filter(Boolean).slice(0, 3).map((sentence) => sentence.slice(0, 36));
  while (captions.length < 3) {
    captions.push((keyPoints?.[captions.length - 1] || title || '概念示意').slice(0, 36));
  }
  const positions = [220, 600, 980];
  const objects: SvgMotionObject[] = captions.map((label, index) => ({
    id: `script-anchor-${index + 1}`,
    shape: shapeForNarration(label, index === 0 ? 'rect' : index === 1 ? 'node' : 'badge'),
    label,
    x: positions[index],
    y: 320,
    width: index === 2 ? 230 : 190,
    height: index === 2 ? 96 : 118,
    color: index === 0 ? '#F59E0B' : index === 1 ? '#38BDF8' : '#10B981',
  }));

  const beatCaptions: [string, string?, string?] = [captions[0], captions[1], captions[2]];
  return {
    mode: 'custom',
    subjectLabel: title?.slice(0, 24) || captions[1],
    actorLabel: captions[0],
    outcomeLabel: captions[2],
    outcome: 'compare',
    beatCaptions,
    svgMotionSpec: {
      stageWidth: DEFAULT_SVG_STAGE_WIDTH,
      stageHeight: DEFAULT_SVG_STAGE_HEIGHT,
      objects,
      steps: [
        { target: 'script-anchor-1', action: 'enter', beat: 0 },
        { target: 'script-anchor-2', action: 'enter', beat: 1 },
        { target: 'script-anchor-3', action: 'enter', beat: 2 },
      ],
      captionBeats: beatCaptions,
    },
  };
}

export function sanitizeMetaphorScene(raw: unknown): MetaphorSceneSpec | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const mode = obj.mode === 'custom' ? 'custom' : 'preset';
  const trimStr = (v: unknown, max = 44): string | undefined =>
    typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;

  const beatCaptionsRaw = Array.isArray(obj.beatCaptions)
    ? obj.beatCaptions.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).slice(0, 3).map((s) => s.trim().slice(0, 44))
    : undefined;
  const beatCaptions: [string, string?, string?] | undefined =
    beatCaptionsRaw && beatCaptionsRaw.length > 0
      ? [beatCaptionsRaw[0], beatCaptionsRaw[1], beatCaptionsRaw[2]]
      : undefined;

  const outcome =
    obj.outcome === 'unlock' || obj.outcome === 'reject' || obj.outcome === 'flow' || obj.outcome === 'compare'
      ? obj.outcome
      : undefined;

  if (mode === 'preset') {
    if (!isMetaphorPresetId(obj.preset)) return undefined;
    return {
      mode: 'preset',
      preset: obj.preset,
      subjectLabel: trimStr(obj.subjectLabel, 36),
      actorLabel: trimStr(obj.actorLabel, 36),
      outcomeLabel: trimStr(obj.outcomeLabel, 48),
      failureLabel: trimStr(obj.failureLabel, 48),
      outcome,
      beatCaptions,
    };
  }

  const specRaw = obj.svgMotionSpec as Record<string, unknown> | undefined;
  if (!specRaw || !Array.isArray(specRaw.objects)) return undefined;

  const stageWidth = typeof specRaw.stageWidth === 'number' && specRaw.stageWidth >= 600 && specRaw.stageWidth <= 1600
    ? Math.round(specRaw.stageWidth)
    : DEFAULT_SVG_STAGE_WIDTH;
  const stageHeight = typeof specRaw.stageHeight === 'number' && specRaw.stageHeight >= 360 && specRaw.stageHeight <= 800
    ? Math.round(specRaw.stageHeight)
    : DEFAULT_SVG_STAGE_HEIGHT;

  const objects: SvgMotionObject[] = [];
  const seenIds = new Set<string>();
  for (const item of specRaw.objects.slice(0, MAX_SVG_MOTION_OBJECTS)) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const id = trimStr(o.id, 32);
    if (!id || seenIds.has(id) || !isSvgMotionShape(o.shape)) continue;
    const x = typeof o.x === 'number' && Number.isFinite(o.x) ? Math.max(80, Math.min(stageWidth - 80, o.x)) : stageWidth / 2;
    const y = typeof o.y === 'number' && Number.isFinite(o.y) ? Math.max(80, Math.min(stageHeight - 100, o.y)) : stageHeight / 2;
    const anchors: Record<string, { dx: number; dy: number }> = {};
    if (o.anchors && typeof o.anchors === 'object') {
      for (const [k, v] of Object.entries(o.anchors as Record<string, unknown>)) {
        if (v && typeof v === 'object') {
          const av = v as Record<string, unknown>;
          if (typeof av.dx === 'number' && typeof av.dy === 'number' && Number.isFinite(av.dx) && Number.isFinite(av.dy)) {
            anchors[k.slice(0, 24)] = {
              dx: Math.max(-300, Math.min(300, av.dx)),
              dy: Math.max(-240, Math.min(240, av.dy)),
            };
          }
        }
      }
    }
    seenIds.add(id);
    objects.push({
      id,
      shape: o.shape,
      label: trimStr(o.label, 32),
      x,
      y,
      width: typeof o.width === 'number' && Number.isFinite(o.width) ? Math.max(48, Math.min(360, o.width)) : undefined,
      height: typeof o.height === 'number' && Number.isFinite(o.height) ? Math.max(48, Math.min(320, o.height)) : undefined,
      color: typeof o.color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(o.color) ? o.color : undefined,
      anchors: Object.keys(anchors).length > 0 ? anchors : undefined,
    });
  }

  if (objects.length === 0) return undefined;

  const steps: SvgMotionStep[] = [];
  if (Array.isArray(specRaw.steps)) {
    for (const item of specRaw.steps.slice(0, MAX_SVG_MOTION_STEPS)) {
      if (!item || typeof item !== 'object') continue;
      const st = item as Record<string, unknown>;
      const target = trimStr(st.target, 32);
      if (!target || !seenIds.has(target) || !isSvgMotionAction(st.action)) continue;
      const beatNum = Number(st.beat);
      const beat: 0 | 1 | 2 = beatNum <= 0 ? 0 : beatNum === 1 ? 1 : 2;
      steps.push({
        target,
        action: st.action,
        beat,
        anchor: trimStr(st.anchor, 48),
        dx: typeof st.dx === 'number' && Number.isFinite(st.dx) ? Math.max(-600, Math.min(600, st.dx)) : undefined,
        dy: typeof st.dy === 'number' && Number.isFinite(st.dy) ? Math.max(-400, Math.min(400, st.dy)) : undefined,
        deg: typeof st.deg === 'number' && Number.isFinite(st.deg) ? Math.max(-360, Math.min(360, st.deg)) : undefined,
        scale: typeof st.scale === 'number' && Number.isFinite(st.scale) ? Math.max(0.4, Math.min(2.0, st.scale)) : undefined,
        toColor: typeof st.toColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(st.toColor) ? st.toColor : undefined,
        caption: trimStr(st.caption, 44),
      });
    }
  }

  const captionBeatsRaw = Array.isArray(specRaw.captionBeats)
    ? specRaw.captionBeats.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).slice(0, 3).map((s) => s.trim().slice(0, 44))
    : undefined;
  const captionBeats: [string, string?, string?] | undefined =
    captionBeatsRaw && captionBeatsRaw.length > 0
      ? [captionBeatsRaw[0], captionBeatsRaw[1], captionBeatsRaw[2]]
      : beatCaptions;

  const svgMotionSpec: SvgMotionSpec = {
    stageWidth,
    stageHeight,
    objects,
    steps,
    captionBeats,
  };

  return {
    mode: 'custom',
    subjectLabel: trimStr(obj.subjectLabel, 36),
    actorLabel: trimStr(obj.actorLabel, 36),
    outcomeLabel: trimStr(obj.outcomeLabel, 48),
    failureLabel: trimStr(obj.failureLabel, 48),
    outcome,
    beatCaptions,
    svgMotionSpec,
  };
}

export interface MetaphorValidationIssue {
  level: 'error' | 'warning';
  code: string;
  message: string;
}

export function validateMetaphorScene(spec: MetaphorSceneSpec): MetaphorValidationIssue[] {
  const issues: MetaphorValidationIssue[] = [];

  if (spec.mode === 'preset') {
    if (!isMetaphorPresetId(spec.preset)) {
      issues.push({
        level: 'error',
        code: 'metaphor-invalid-preset',
        message: `隱喻場景指定了不支援的 preset（${String(spec.preset || 'undefined')}）。`,
      });
    }
    return issues;
  }

  const svg = spec.svgMotionSpec;
  if (!svg || !Array.isArray(svg.objects) || svg.objects.length === 0) {
    issues.push({
      level: 'error',
      code: 'metaphor-empty-objects',
      message: '自訂 SVG 隱喻動畫缺少 objects 物件定義。',
    });
    return issues;
  }

  // Defensive: a malformed/un-sanitized spec (e.g. one that bypassed sanitizeMetaphorScene())
  // can have valid `objects` but a missing or non-array `steps`. Report it as a lint error
  // instead of crashing the whole quality-lint pass.
  if (!Array.isArray(svg.steps)) {
    issues.push({
      level: 'error',
      code: 'metaphor-invalid-steps',
      message: '自訂 SVG 隱喻動畫的 steps 欄位缺失或格式錯誤（非陣列）。',
    });
    return issues;
  }

  const stageW = svg.stageWidth || DEFAULT_SVG_STAGE_WIDTH;
  const stageH = svg.stageHeight || DEFAULT_SVG_STAGE_HEIGHT;

  if (svg.objects.length > MAX_SVG_MOTION_OBJECTS) {
    issues.push({
      level: 'warning',
      code: 'metaphor-too-many-objects',
      message: `自訂 SVG 隱喻包含 ${svg.objects.length} 個物件（建議不超過 ${MAX_SVG_MOTION_OBJECTS} 個），畫面可能過於擁擠。`,
    });
  }

  if (svg.steps.length > MAX_SVG_MOTION_STEPS) {
    issues.push({
      level: 'warning',
      code: 'metaphor-too-many-steps',
      message: `自訂 SVG 隱喻包含 ${svg.steps.length} 個動作步驟（建議不超過 ${MAX_SVG_MOTION_STEPS} 個）。`,
    });
  }

  const objectMap = new Map<string, SvgMotionObject>();
  for (const obj of svg.objects) {
    objectMap.set(obj.id, obj);
    if (!isSvgMotionShape(obj.shape)) {
      issues.push({
        level: 'error',
        code: 'metaphor-invalid-shape',
        message: `物件 "${obj.id}" 使用了不支援的形狀 "${String(obj.shape)}"。`,
      });
    }
    if (obj.x < 40 || obj.x > stageW - 40 || obj.y < 40 || obj.y > stageH - 60) {
      issues.push({
        level: 'warning',
        code: 'metaphor-out-of-bounds',
        message: `物件 "${obj.id}" 座標 (${obj.x}, ${obj.y}) 超出安全畫布範圍（40..${stageW - 40}, 40..${stageH - 60}），可能被裁切或遮擋字幕。`,
      });
    }
  }

  for (const step of svg.steps) {
    if (!objectMap.has(step.target)) {
      issues.push({
        level: 'error',
        code: 'metaphor-invalid-reference',
        message: `動作步驟引用了不存在的物件 target "${step.target}"。`,
      });
    }
    if (step.action === 'move-to-anchor' && step.anchor) {
      const [anchorObjId, anchorName] = step.anchor.split('.');
      const targetObj = objectMap.get(anchorObjId);
      if (!targetObj) {
        issues.push({
          level: 'warning',
          code: 'metaphor-invalid-anchor',
          message: `動作步驟的錨點 "${step.anchor}" 找不到對應物件 "${anchorObjId}"。`,
        });
      } else if (anchorName) {
        const mergedAnchors = {
          ...getDefaultAnchorsForShape(targetObj.shape),
          ...(targetObj.anchors || {}),
        };
        if (!mergedAnchors[anchorName]) {
          issues.push({
            level: 'warning',
            code: 'metaphor-invalid-anchor',
            message: `物件 "${anchorObjId}" 未定義錨點 "${anchorName}"。`,
          });
        }
      }
    }
  }

  return issues;
}

const PRESET_SEMANTIC_CUES: Record<MetaphorPresetId, RegExp> = {
  'lock-and-key': /(門鎖|新門|轉門|開門|鑰匙|鎖孔|解鎖|門禁|鎖到門|padlock|keyhole|unlock|lock and key)/i,
  'key-derivation': /(主鑰|子鑰|雙層金鑰|金鑰衍生|衍生出.*(ptk|金鑰)|pmk.*ptk|prf\s*\(|key derivation|master key|香料|配方|原料.*融合)/i,
  'highway-lanes': /(高速公路|多線道|車道|塞車|分流|highway|lane|tollway)/i,
  'envelope-handshake': /(信封|寄信|封蠟|簽章|掛號信|密封信|郵差|envelope|letter|seal|handshake)/i,
  'traffic-gate': /(紅綠燈|閘門|關卡|排隊|守門|收費站|號碼牌|通行證|traffic|gate|barrier|arbiter)/i,
  'water-pipe-pressure': /(水管|水壓|水流|瓶頸|漏斗|閥門|管徑|pipe|water|pressure|funnel|bottleneck)/i,
  'shield-filter': /(盾牌|濾網|過濾|防護罩|擋掉|雜訊牆|降噪|耳機|shield|filter|firewall)/i,
};

export function detectMetaphorScriptMismatch(
  spec: MetaphorSceneSpec,
  script: string,
  title?: string
): string | null {
  if (spec.mode !== 'preset' || !spec.preset) return null;
  const text = `${title || ''} ${script || ''}`.trim();
  if (!text) return null;

  // If the current preset matches its own semantic cues in the script, it is aligned.
  if (PRESET_SEMANTIC_CUES[spec.preset].test(text)) {
    return null;
  }

  // Otherwise check if the script explicitly describes a DIFFERENT concrete physical metaphor.
  for (const presetId of METAPHOR_PRESET_IDS) {
    if (presetId === spec.preset) continue;
    if (PRESET_SEMANTIC_CUES[presetId].test(text)) {
      return `台詞語意指向 "${presetId}" 比喻，但圖形套用了不符語意的 "${spec.preset}"。`;
    }
  }

  return null;
}

/**
 * Aligns a MetaphorSceneSpec with the scene's actual script so graphics never contradict
 * the narration across ALL 7 presets (e.g., never showing highway-lanes when the script describes
 * a door lock & key), and fills in any missing scene-specific labels without borrowing labels
 * from an unrelated preset.
 */
export function alignMetaphorWithScript(
  spec: MetaphorSceneSpec,
  script: string,
  title?: string,
  keyPoints?: string[]
): MetaphorSceneSpec {
  const inferred = inferMetaphorFromScript(script, title, keyPoints);
  const mismatch = detectMetaphorScriptMismatch(spec, script, title);

  if (mismatch && inferred) {
    return inferred;
  }

  if (spec.mode === 'preset') {
    const samePresetInferred = inferred?.preset === spec.preset ? inferred : undefined;
    const sentences = splitShortSentences(script || '');
    const fallbackTitle = (title || keyPoints?.[0] || '').slice(0, 22);
    return {
      ...spec,
      subjectLabel: spec.subjectLabel || samePresetInferred?.subjectLabel || fallbackTitle || undefined,
      actorLabel: spec.actorLabel || samePresetInferred?.actorLabel || keyPoints?.[0]?.slice(0, 22) || undefined,
      outcomeLabel: spec.outcomeLabel || samePresetInferred?.outcomeLabel || keyPoints?.[1]?.slice(0, 28) || undefined,
      failureLabel: spec.failureLabel || samePresetInferred?.failureLabel,
      beatCaptions: spec.beatCaptions || samePresetInferred?.beatCaptions || (
        sentences.length > 0
          ? [sentences[0]?.slice(0, 32), sentences[1]?.slice(0, 32), sentences[2]?.slice(0, 32)]
          : undefined
      ),
    };
  }

  const hasActionableCustomSpec = Boolean(
    spec.svgMotionSpec?.objects.length &&
    spec.svgMotionSpec.steps.length &&
    (spec.beatCaptions?.length || spec.svgMotionSpec.captionBeats?.length)
  );
  if (!hasActionableCustomSpec && hasEverydayMetaphor(script)) {
    return buildScriptAnchoredMetaphor(script, title, keyPoints) || spec;
  }
  return spec;
}

/**
 * Ensures a project keeps metaphor visuals semantically faithful first, while reducing unnecessary
 * duplicate presets across scenes. Semantic alignment (such as door/lock/key scenes using lock-and-key)
 * always takes precedence over forcing an unrelated preset.
 */
export function ensureUniqueMetaphorSpec(
  spec: MetaphorSceneSpec,
  usedPresets: Set<MetaphorPresetId>,
  script: string,
  title?: string,
  keyPoints?: string[]
): MetaphorSceneSpec {
  const aligned = alignMetaphorWithScript(spec, script, title, keyPoints);
  if (aligned.mode === 'custom') return aligned;
  const preset = aligned.preset;
  if (!preset) return aligned;

  // Prefer key-derivation whenever text is specifically about master-to-session key derivation
  const lower = `${title || ''} ${script || ''} ${aligned.subjectLabel || ''} ${aligned.outcomeLabel || ''}`.toLowerCase();
  if (
    preset === 'lock-and-key' &&
    /(主鑰|子鑰|雙層金鑰|衍生|大鑰|小鑰|pmk.*ptk|nonce.*ptk|prf)/.test(lower) &&
    !usedPresets.has('key-derivation')
  ) {
    usedPresets.add('key-derivation');
    return {
      ...aligned,
      preset: 'key-derivation',
    };
  }

  if (!usedPresets.has(preset)) {
    usedPresets.add(preset);
    return aligned;
  }

  // If the script explicitly describes a physical door/lock/key analogy (e.g., 802.11r fast transition
  // preparing a temporary key before reaching the new door), keep the crisp lock-and-key visual
  // with this scene's tailored labels instead of degrading to an unrelated shape.
  if (preset === 'lock-and-key' && /(門鎖|新門|轉門|開門|鑰匙|鎖孔|解鎖|門禁|padlock|keyhole|unlock)/.test(lower)) {
    return aligned;
  }

  // Preset already used in an earlier scene -> synthesize a tailored custom SvgMotionSpec
  const subjectLabel = aligned.subjectLabel || title?.slice(0, 18) || '目標機制';
  const actorLabel = aligned.actorLabel || '輸入訊號';
  const outcomeLabel = aligned.outcomeLabel || '完成驗證';
  const isSecurity = /lock|key|shield|envelope/.test(preset);

  return {
    mode: 'custom',
    subjectLabel,
    actorLabel,
    outcomeLabel,
    failureLabel: aligned.failureLabel,
    outcome: aligned.outcome,
    beatCaptions: aligned.beatCaptions,
    svgMotionSpec: {
      stageWidth: DEFAULT_SVG_STAGE_WIDTH,
      stageHeight: DEFAULT_SVG_STAGE_HEIGHT,
      objects: [
        {
          id: 'source-actor',
          shape: isSecurity ? 'key' : 'packet',
          label: actorLabel,
          x: 230,
          y: 320,
          color: '#F59E0B',
        },
        {
          id: 'core-engine',
          shape: isSecurity ? 'shield' : 'chip',
          label: subjectLabel,
          x: 610,
          y: 320,
          color: '#38BDF8',
        },
        {
          id: 'outcome-node',
          shape: 'badge',
          label: outcomeLabel,
          x: 970,
          y: 320,
          width: 210,
          height: 88,
          color: '#10B981',
        },
      ],
      steps: [
        { target: 'core-engine', action: 'enter', beat: 0 },
        { target: 'source-actor', action: 'move-to-anchor', anchor: 'core-engine.left', beat: 1 },
        { target: 'core-engine', action: 'pulse', beat: 1 },
        { target: 'outcome-node', action: 'enter', beat: 2 },
        { target: 'outcome-node', action: 'color-shift', toColor: aligned.outcome === 'reject' ? '#F43F5E' : '#10B981', beat: 2 },
      ],
      captionBeats: aligned.beatCaptions,
    },
  };
}

const EVERYDAY_METAPHOR_CUE_RE =
  /就像|好比|想想|想像|想象|宛如|比喻|把.{1,24}想成|彷彿|仿佛|如同|猶如|犹如|就像在|好比在|像.{1,18}(一樣|一般|時|般)|think of|just like|imagine |similar to|like a |as if |analogy|metaphor/i;

export function hasEverydayMetaphor(script: string): boolean {
  return EVERYDAY_METAPHOR_CUE_RE.test((script || '').trim());
}

export function buildContextualEverydayMetaphor(params: {
  title: string;
  script: string;
  keyPoints?: string[];
  language?: ContentLanguage;
}): { metaphorSentence: string; presetHint?: MetaphorPresetId } | null {
  const combined = `${params.title || ''} ${(params.keyPoints || []).join(' ')} ${params.script || ''}`.toLowerCase();
  const isEnglish = params.language === 'en-US';

  if (/(prf|kdf|nonce|主鑰|子鑰|金鑰衍生|衍生|pmk.*ptk|ptk.*pmk)/.test(combined)) {
    return {
      presetHint: 'key-derivation',
      metaphorSentence: isEnglish
        ? 'Think of it like taking one master house key plus a fresh daily date stamp to forge a one-time guest key for this visit.'
        : '這就像用家裡的主鑰匙加上今天的日期戳章，臨時打造一把只限這次使用的訪客鑰匙。',
    };
  }
  if (/(eapol|認證|驗證|門禁|授權|psk|wpa|sae|加密|金鑰|auth|security|key)/.test(combined)) {
    return {
      presetHint: 'lock-and-key',
      metaphorSentence: isEnglish
        ? 'Think of it like a smart front door lock that checks whether the key teeth match before letting you inside.'
        : '這就像家門口的智慧門鎖，必須確認鑰匙齒紋完全吻合才會開門放行。',
    };
  }
  if (/(handshake|握手|交握|mic|簽章|封包|header|packet|frame|ack|radius|tls|tcp)/.test(combined)) {
    return {
      presetHint: 'envelope-handshake',
      metaphorSentence: isEnglish
        ? 'Think of it like exchanging wax-sealed registered letters where both sides verify the stamp before trusting the message.'
        : '這就像雙方互寄蓋有封蠟印章的掛號信，確認印章沒被拆改過才正式採信。',
    };
  }
  if (/(mlo|mimo|多鏈路|頻寬|通道|lane|pcie|ofdm|ofdma|副載波|吞吐|throughput|bandwidth)/.test(combined)) {
    return {
      presetHint: 'highway-lanes',
      metaphorSentence: isEnglish
        ? 'Think of it like opening multiple highway lanes at once so traffic spreads out instead of getting stuck behind one car.'
        : '這就像把單線道拓寬成多線道高速公路，車流可以同時分流前進，大幅減少塞車延遲。',
    };
  }
  if (/(noise|干擾|雜訊|emi|desense|snr|evm|qam|filter|濾波|天線|beamforming|波束)/.test(combined)) {
    return {
      presetHint: 'shield-filter',
      metaphorSentence: isEnglish
        ? 'Think of it like wearing noise-canceling headphones in a crowded cafe so background chatter is blocked while the voice stays clear.'
        : '這就像在吵雜的咖啡廳戴上降噪耳機，把周圍雜音擋在外面，只留下清晰的目標聲音。',
    };
  }
  if (/(replay|重放|重傳|時序|逾時|仲裁|排隊|csma|狀態機|state|timeout|delay|latency|queue)/.test(combined)) {
    return {
      presetHint: 'traffic-gate',
      metaphorSentence: isEnglish
        ? 'Think of it like a toll gate with a traffic light and ticket number: only the next valid ticket gets the green light to pass.'
        : '這就像收費站的紅綠燈與號碼牌閘門，只有輪到正確且未重複的號碼才會亮綠燈放行。',
    };
  }
  if (/(power|電源|電壓|droop|壓降|阻抗|損耗|link\s*budget|熱|thermal|瓶頸|bottleneck|waveform|波形|jitter|抖動)/.test(combined)) {
    return {
      presetHint: 'water-pipe-pressure',
      metaphorSentence: isEnglish
        ? 'Think of it like water flowing through a household pipe: any narrow kink drops the pressure and makes the faucet sputter.'
        : '這就像家裡的水管輸送水流，只要中段管徑變細或出現阻礙，末端水壓就會立刻下降不穩。',
    };
  }
  if (/(wireshark|tcpdump|log|debug|排查|除錯|抓包|故障|失敗|checklist|診斷|fault)/.test(combined)) {
    return {
      metaphorSentence: isEnglish
        ? 'Think of it like a mechanic checking the dashboard error codes step by step instead of taking the whole engine apart.'
        : '這就像修車技師先接上診斷電腦看故障碼，按順序逐項排除，而不用把整顆引擎拆開瞎猜。',
    };
  }
  // No topical match: a generic filler analogy is worse than none.
  return null;
}

/**
 * Guarantees every teaching scene follows the two-part cadence:
 * 1) Technical term / mechanism explanation FIRST
 * 2) Common day-to-day metaphor SECOND
 */
const LEGACY_GENERIC_METAPHOR_SENTENCE =
  '這就像機場安檢動線一樣，每個關卡都有清楚分工與核對規則，才能讓整個流程既安全又順暢。';

function normalizeSpokenSentence(sentence: string): string {
  return sentence.trim().replace(/\s+/g, ' ');
}

function spokenSentences(script: string): string[] {
  return script.split(/(?<=[。！？!?.])\s*/).map(normalizeSpokenSentence).filter(Boolean);
}

export function ensureTechnicalThenMetaphorScript(params: {
  script: string;
  title: string;
  template: VisualTemplate;
  keyPoints?: string[];
  language?: ContentLanguage;
  usedMetaphorSentences?: Set<string>;
}): {
  script: string;
  added: boolean;
  changed: boolean;
  presetHint?: MetaphorPresetId;
  metaphorSentence?: string;
} {
  let trimmed = (params.script || '').replaceAll(LEGACY_GENERIC_METAPHOR_SENTENCE, '').trim();
  const removedLegacyMetaphor = trimmed !== (params.script || '').trim();
  if (
    !trimmed ||
    params.template === 'pptx-slide' ||
    params.template === 'title-hero' ||
    params.template === 'chapter-divider' ||
    params.template === 'golden-quote' ||
    params.template === 'summary-takeaways'
  ) {
    return { script: trimmed, added: false, changed: removedLegacyMetaphor };
  }

  const usedMetaphorSentences = params.usedMetaphorSentences;
  const sentences = spokenSentences(trimmed);
  const uniqueSentences = sentences.filter((sentence) => {
    if (!EVERYDAY_METAPHOR_CUE_RE.test(sentence)) return true;
    return !usedMetaphorSentences?.has(normalizeSpokenSentence(sentence));
  });
  const removedDuplicateMetaphor = uniqueSentences.length !== sentences.length;
  if (removedDuplicateMetaphor) trimmed = uniqueSentences.join(' ').trim();

  if (hasEverydayMetaphor(trimmed)) {
    for (const sentence of spokenSentences(trimmed)) {
      if (EVERYDAY_METAPHOR_CUE_RE.test(sentence)) {
        usedMetaphorSentences?.add(normalizeSpokenSentence(sentence));
      }
    }
    return {
      script: trimmed,
      added: false,
      changed: removedLegacyMetaphor || removedDuplicateMetaphor,
    };
  }

  const metaphor = buildContextualEverydayMetaphor({
    title: params.title,
    script: trimmed,
    keyPoints: params.keyPoints,
    language: params.language,
  });
  if (!metaphor || usedMetaphorSentences?.has(normalizeSpokenSentence(metaphor.metaphorSentence))) {
    return {
      script: trimmed,
      added: false,
      changed: removedLegacyMetaphor || removedDuplicateMetaphor,
    };
  }
  const { metaphorSentence, presetHint } = metaphor;
  usedMetaphorSentences?.add(normalizeSpokenSentence(metaphorSentence));

  const endsWithPunctuation = /[。！？!?.]$/.test(trimmed);
  const sep = params.language === 'en-US'
    ? (endsWithPunctuation ? ' ' : '. ')
    : (endsWithPunctuation ? '' : '。');

  return {
    script: `${trimmed}${sep}${metaphorSentence}`,
    added: true,
    changed: true,
    presetHint,
    metaphorSentence,
  };
}

