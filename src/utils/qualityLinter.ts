import {narrationSeconds,sceneTimeline} from './teachingTimeline';
import {
  DEFAULT_CONTENT_LANGUAGE,
  getContentLanguage,
  QualityIssue,
  QualityReport,
  SceneSpec,
  TrainingProject,
  VisualTemplate,
} from '../types/training';
import { collectSceneTextForTermCheck, findRegionalTermMatches } from './regionalTerms';
import { detectMetaphorScriptMismatch, validateMetaphorScene } from './metaphorInference';
import {
  claimsThreeLearningItems,
  hasLearningVisualCountMismatch,
  hasThreeOrderedLearningItems,
} from './learningPreview';
import {
  isFullViewportPrimitive,
  isStructuredDiagramTemplate,
} from '../remotion/lib/scene-layout-policy';

const INTERNAL_TEMPLATE_IDS: ReadonlySet<string> = new Set<VisualTemplate>([
  'title-hero',
  'chapter-divider',
  'architecture-flow',
  'signal-waveform',
  'protocol-timeline',
  'comparison-matrix',
  'debug-checklist',
  'packet-frame',
  'state-machine',
  'code-log',
  'kpi-metrics',
  'fault-tree',
  'tradeoff-spectrum',
  'golden-quote',
  'element-composed',
  'summary-takeaways',
  'pptx-slide',
]);

export interface QualityLintOptions {
  /** When true, missing TTS audio on scenes with scripts becomes an error instead of a warning. */
  requireAudio?: boolean;
}

function isCjkLanguage(language?: string): boolean {
  const code = getContentLanguage(language || DEFAULT_CONTENT_LANGUAGE).value;
  return code === 'zh-TW' || code === 'zh-CN' || code === 'ja-JP' || code === 'ko-KR';
}

function isMostlyLatinAllCaps(text: string): boolean {
  const letters = text.match(/[A-Za-z]/g) || [];
  if (letters.length < 12) return false;
  return text === text.toUpperCase();
}

function getSceneDiagramItemCount(scene: SceneSpec): number {
  const diagram = scene.diagramData;
  if (!diagram) return 0;
  return Math.max(
    diagram.nodes?.length || 0,
    diagram.waveformChannels?.length || 0,
    diagram.protocolSteps?.length || 0,
    diagram.comparisonRows?.length || 0,
    diagram.packetFields?.length || 0,
    diagram.stateNodes?.length || 0,
    diagram.stateTransitions?.length || 0,
    diagram.codeLines?.length || 0,
    diagram.kpiMetrics?.length || 0,
    diagram.faultBranches?.length || 0,
    diagram.simChannels?.length || 0,
    diagram.simPackets?.length || 0,
    diagram.ofdmRuBlocks?.length || 0,
    diagram.mloLinks?.length || 0,
    diagram.rfLinkStages?.length || 0
  );
}

export function evaluateProjectQuality(
  project: Pick<TrainingProject, 'scenes' | 'language' | 'title'> &
    Partial<Pick<TrainingProject, 'brief' | 'researchSources' | 'backgroundMusic' | 'scene3dMode'>>,
  options: QualityLintOptions = {}
): QualityReport {
  const issues: QualityIssue[] = [];
  const scenes: SceneSpec[] = Array.isArray(project.scenes) ? project.scenes : [];
  const langMeta = getContentLanguage(project.language || DEFAULT_CONTENT_LANGUAGE);
  const cjk = isCjkLanguage(project.language);

  if (scenes.length === 0) {
    issues.push({
      level: 'error',
      code: 'empty-scenes',
      message: '專案沒有任何場景，無法預覽或輸出影片。',
    });
  }

  const declaredSourceUrls = project.brief?.sourceUrls || [];
  const researchedUrls = new Set((project.researchSources || []).flatMap((source) =>
    source.requestedUrl ? [source.url, source.requestedUrl] : [source.url]
  ));
  const missingSources = declaredSourceUrls.filter((url) => !researchedUrls.has(url));
  if (missingSources.length > 0) {
    issues.push({
      level: 'warning',
      code: 'research-provenance-missing',
      message: `${missingSources.length} 個已宣告的參考網址沒有已保存的來源讀取紀錄，請在輸出前重新研究或移除未使用網址。`,
    });
  }

  if (project.backgroundMusic?.url && !project.backgroundMusic.licenseNote?.trim()) {
    issues.push({
      level: 'warning',
      code: 'music-license-note-missing',
      message: '背景音樂缺少授權來源備註；請在輸出前確認並記錄使用權利。',
    });
  }

  const learningPreviewIndex = scenes.findIndex(
    (scene, index) => index > 0 && !['title-hero', 'chapter-divider', 'summary-takeaways', 'pptx-slide'].includes(scene.template)
  );

  if (project.scene3dMode === 'blender-models') {
    const teachingScenes = scenes.filter((scene) =>
      !['title-hero', 'chapter-divider', 'summary-takeaways', 'golden-quote'].includes(scene.template)
    );
    const concreteScenes = teachingScenes.filter((scene) =>
      scene.diagramData?.modelScene?.visualMode === 'concrete-3d'
    );
    const concreteShare = teachingScenes.length ? concreteScenes.length / teachingScenes.length : 0;
    if (teachingScenes.length >= 5 && concreteShare < 0.8) {
      issues.push({
        level: 'warning',
        code: 'concrete-3d-share-low',
        message: `教學與應用場景只有 ${Math.round(concreteShare * 100)}% 指定為具體 3D，低於 80% 目標；請依畫面描述補上可辨識物件、關係與動作。`,
      });
    }
  }

  const maxTitleLen = cjk ? 34 : 72;
  const maxPointLen = cjk ? 42 : 84;
  const nonPptxScenes: SceneSpec[] = [];

  for (let index = 0; index < scenes.length; index++) {
    const scene = scenes[index];
    const sceneNo = index + 1;
    const isPptx = scene.template === 'pptx-slide';
    if (!isPptx) {
      nonPptxScenes.push(scene);
    }

    const title = (scene.title || '').trim();
    const subtitle = (scene.subtitle || '').trim();
    const script = (scene.script || '').trim();
    const duration = Number(scene.durationSeconds) || 0;
    const modelScene = scene.diagramData?.modelScene;

    if (project.scene3dMode === 'blender-models' && modelScene) {
      if (modelScene.visualMode === 'concrete-3d' && !(modelScene.concreteObjects?.length)) {
        issues.push({
          level: 'warning',
          code: 'concrete-3d-objects-missing',
          message: `場景 ${sceneNo} 已指定具體 3D，但畫面描述沒有輸出 concreteObjects。`,
          sceneIndex: index,
          sceneId: scene.id,
        });
      }
      if (modelScene.visualMode === 'abstract-remotion' && !(modelScene.remotionElements?.length)) {
        issues.push({
          level: 'warning',
          code: 'abstract-remotion-elements-missing',
          message: `場景 ${sceneNo} 已指定抽象 Remotion，但沒有指定 remotionElements。`,
          sceneIndex: index,
          sceneId: scene.id,
        });
      }
    }

    if (index === learningPreviewIndex) {
      const previewClaim = `${title}\n${script}\n${scene.visualDescription || ''}`;
      const visualCountMismatch = hasLearningVisualCountMismatch(scene.visualDescription || '');
      if (
        claimsThreeLearningItems(previewClaim) &&
        (!hasThreeOrderedLearningItems(script, langMeta.value) || !Array.isArray(scene.keyPoints) || scene.keyPoints.length !== 3 || visualCountMismatch)
      ) {
        issues.push({
          level: 'warning',
          code: 'learning-preview-mismatch',
          message: '第二幕宣稱會介紹三項學習內容，但旁白、畫面重點或視覺描述未一致列出三項。',
          sceneIndex: index,
          sceneId: scene.id,
        });
      }
    }

    if (!isPptx && !title) {
      issues.push({
        level: 'error',
        code: 'scene-title-missing',
        message: `場景 ${sceneNo} (${scene.id}) 缺少標題。`,
        sceneIndex: index,
        sceneId: scene.id,
      });
    }

    if (!isPptx && title.length > maxTitleLen) {
      issues.push({
        level: 'warning',
        code: 'headline-too-long',
        message: `場景 ${sceneNo} 標題長度為 ${title.length} 字（建議不超過 ${maxTitleLen} 字），可能導致排版過擠。`,
        sceneIndex: index,
        sceneId: scene.id,
      });
    }

    if (!isPptx && isMostlyLatinAllCaps(title)) {
      issues.push({
        level: 'warning',
        code: 'all-caps-headline',
        message: `場景 ${sceneNo} 標題為全大寫英文，建議改用正常大小寫以提升可讀性。`,
        sceneIndex: index,
        sceneId: scene.id,
      });
    }

    if (
      INTERNAL_TEMPLATE_IDS.has(title.toLowerCase()) ||
      INTERNAL_TEMPLATE_IDS.has(subtitle.toLowerCase())
    ) {
      issues.push({
        level: 'error',
        code: 'implementation-label',
        message: `場景 ${sceneNo} 標題或副標題暴露了內部模板識別字（${title || subtitle}），請改為面向觀眾的文字。`,
        sceneIndex: index,
        sceneId: scene.id,
      });
    }

    if (!isPptx) {
      const points = Array.isArray(scene.keyPoints) ? scene.keyPoints : [];
      if (points.length > 5) {
        issues.push({
          level: 'warning',
          code: 'too-many-points',
          message: `場景 ${sceneNo} 包含 ${points.length} 個重點條目（建議 5 個以內），畫面資訊過密。`,
          sceneIndex: index,
          sceneId: scene.id,
        });
      }
      for (const point of points) {
        if (typeof point === 'string' && point.trim().length > maxPointLen) {
          issues.push({
            level: 'warning',
            code: 'point-too-long',
            message: `場景 ${sceneNo} 有重點條目超過 ${maxPointLen} 字，建議精簡以提高投影片掃讀效率。`,
            sceneIndex: index,
            sceneId: scene.id,
          });
          break;
        }
      }

      const primitiveCount = scene.remotionPrimitives?.length || 0;
      const diagramItemCount = getSceneDiagramItemCount(scene);
      const visualUnitCount = points.length + primitiveCount + diagramItemCount;
      if (primitiveCount > 4) {
        issues.push({
          level: 'warning',
          code: 'too-many-primitives',
          message: `場景 ${sceneNo} 同時使用 ${primitiveCount} 個 Remotion 元素，建議保留 4 個以內，避免視覺焦點競爭。`,
          sceneIndex: index,
          sceneId: scene.id,
        });
      }
      if (visualUnitCount > 10) {
        issues.push({
          level: 'warning',
          code: 'scene-too-dense',
          message: `場景 ${sceneNo} 同時呈現約 ${visualUnitCount} 個視覺單位，建議拆分場景或移除次要資訊，保留單一清楚焦點。`,
          sceneIndex: index,
          sceneId: scene.id,
        });
      }

      if (isStructuredDiagramTemplate(scene.template)) {
        const occluding = (scene.remotionPrimitives || []).filter(isFullViewportPrimitive);
        if (occluding.length > 0) {
          issues.push({
            level: 'warning',
            code: 'primitive-occludes-diagram',
            message: `場景 ${sceneNo} 的全畫面元素（${occluding.join('、')}）會覆蓋 ${scene.template} 技術圖表，建議移除以維持畫面清晰。`,
            sceneIndex: index,
            sceneId: scene.id,
          });
        }
      }

      if (scene.diagramData?.metaphorScene) {
        const metaphorIssues = validateMetaphorScene(scene.diagramData.metaphorScene);
        for (const mi of metaphorIssues) {
          issues.push({
            level: mi.level,
            code: mi.code,
            message: `場景 ${sceneNo} 視覺隱喻檢查：${mi.message}`,
            sceneIndex: index,
            sceneId: scene.id,
          });
        }
        const mismatchReason = detectMetaphorScriptMismatch(
          scene.diagramData.metaphorScene,
          scene.script,
          scene.title
        );
        if (mismatchReason) {
          issues.push({
            level: 'warning',
            code: 'metaphor-script-mismatch',
            message: `場景 ${sceneNo} 圖文不符：${mismatchReason}`,
            sceneIndex: index,
            sceneId: scene.id,
          });
        }
      }
    }

    if (scene.tts?.speed && scene.tts.speed < 1.0) {
      issues.push({
        level: 'warning',
        code: 'tts-tempo-too-slow',
        message: `場景 ${sceneNo} 語速設定為 ${scene.tts.speed}x（低於 1.0x），觀看節奏偏慢，建議調整為 1.05x–1.15x。`,
        sceneIndex: index,
        sceneId: scene.id,
      });
    }

    const effectiveDurationSec = narrationSeconds(scene);
    if(scene.beats?.length){
      const {missing,frames}=sceneTimeline(scene);
      const warn=(code:string,message:string)=>issues.push({level:'warning',code,message,sceneIndex:index,sceneId:scene.id});
      if(frames/30>duration+.05)warn('teaching-over-budget',`第 ${sceneNo} 幕包含練習共 ${(frames/30).toFixed(1)} 秒，已超出 ${duration} 秒目標。`);
      for(const beat of scene.beats){
        if(missing.includes(beat.id))warn('teaching-anchor-missing',`「${beat.label}」原句已變更，請重新選取句段。`);
        if(beat.kind!=='photo'&&beat.kind!=='footage')continue;
        if(!beat.media?.url)warn('teaching-media-missing',`「${beat.label}」尚未指定${beat.kind==='photo'?'照片':'實拍'}，目前沿用底圖。`);
        else if(!beat.media.credit||!beat.media.license)warn('teaching-credit-missing',`「${beat.label}」缺少署名或授權。`);
        if(beat.media?.outSec!==undefined && beat.media.outSec<=(beat.media.inSec??0))warn('teaching-invalid-trim',`「${beat.label}」出點應晚於入點。`);
      }
    }
    const lastCaptionEndMs = scene.captions?.at(-1)?.endMs ?? 0;
    if (
      effectiveDurationSec > 0 &&
      lastCaptionEndMs > 0 &&
      Math.abs(lastCaptionEndMs - effectiveDurationSec * 1000) / (effectiveDurationSec * 1000) > 0.15
    ) {
      issues.push({
        level: 'warning',
        code: 'caption-audio-desync',
        message: `場景 ${sceneNo} 字幕結束時間（${(lastCaptionEndMs / 1000).toFixed(1)}s）與實際語音時長（${effectiveDurationSec.toFixed(1)}s）落差過大，建議重新對齊字幕。`,
        sceneIndex: index,
        sceneId: scene.id,
      });
    }

    if (scene.captions && scene.captions.length > 0) {
      const degenerateCount = scene.captions.filter(
        (c, ci) =>
          c.endMs - c.startMs < 250 ||
          (ci > 0 && c.startMs < scene.captions![ci - 1].startMs)
      ).length;
      if (degenerateCount > 0) {
        issues.push({
          level: 'warning',
          code: 'caption-timing-degenerate',
          message: `場景 ${sceneNo} 有 ${degenerateCount} 段字幕時長過短（<0.25s）或重疊歸零，觀眾將無法閱讀完整字幕，建議重新對齊。`,
          sceneIndex: index,
          sceneId: scene.id,
        });
      }
    }

    if (duration < 3) {
      issues.push({
        level: 'warning',
        code: 'scene-too-short',
        message: `場景 ${sceneNo} 時長僅 ${duration} 秒，建議至少 3 秒以上。`,
        sceneIndex: index,
        sceneId: scene.id,
      });
    } else if (!scene.pptxSlide && effectiveDurationSec > 10.5) {
      issues.push({
        level: 'warning',
        code: 'scene-too-long',
        message: `場景 ${sceneNo} 時長達 ${effectiveDurationSec.toFixed(1)} 秒（超過 10 秒），觀看節奏偏慢，建議精簡旁白或拆分為兩幕。`,
        sceneIndex: index,
        sceneId: scene.id,
      });
    }

    if (script.length > 0) {
      const audioReady = scene.tts?.status === 'ready' && Boolean(scene.tts?.audioUrl);
      if (!audioReady) {
        issues.push({
          level: options.requireAudio ? 'error' : 'warning',
          code: 'narration-audio-missing',
          message: `場景 ${sceneNo} 有旁白稿但尚未完成語音合成，渲染結果將缺少此幕配音。`,
          sceneIndex: index,
          sceneId: scene.id,
        });
      }

      if (duration >= 6 && !scene.tts?.actualDurationSec) {
        const estimatedSec = script.length / langMeta.charsPerSecond;
        if (estimatedSec > duration * 1.9) {
          issues.push({
            level: 'warning',
            code: 'script-too-long-for-duration',
            message: `場景 ${sceneNo} 旁白預估需約 ${Math.round(estimatedSec)} 秒，但場景時長僅 ${duration} 秒，語音可能被截斷。`,
            sceneIndex: index,
            sceneId: scene.id,
          });
        }
      }
    }

    const termMatches = findRegionalTermMatches(collectSceneTextForTermCheck(scene), langMeta.value);
    if (termMatches.length > 0) {
      const summary = termMatches
        .slice(0, 4)
        .map((m) => `「${m.wrong}」→「${m.preferred}」`)
        .join('、');
      const more = termMatches.length > 4 ? ` 等 ${termMatches.length} 項` : '';
      issues.push({
        level: 'warning',
        code: 'regional-terminology',
        message: `場景 ${sceneNo} 偵測到不符合「${langMeta.label}」的技術術語：${summary}${more}。`,
        sceneIndex: index,
        sceneId: scene.id,
      });
    }
  }

  if (nonPptxScenes.length >= 4) {
    const distinctTemplates = new Set(nonPptxScenes.map((s) => s.template));
    if (distinctTemplates.size < 3) {
      issues.push({
        level: 'warning',
        code: 'weak-scene-differentiation',
        message: `目前 ${nonPptxScenes.length} 個非 PPTX 場景僅使用 ${distinctTemplates.size} 種視覺模板，建議至少搭配 3 種模板避免視覺單調。`,
      });
    }
  }

  const anyScript = scenes.some((s) => (s.script || '').trim().length > 0);
  if (scenes.length > 0 && !anyScript) {
    issues.push({
      level: 'info',
      code: 'intentional-silence',
      message: '所有場景皆無旁白稿，將輸出靜音影片。',
    });
  }

  const errorCount = issues.filter((i) => i.level === 'error').length;
  const warningCount = issues.filter((i) => i.level === 'warning').length;
  const infoCount = issues.filter((i) => i.level === 'info').length;

  return {
    passed: errorCount === 0,
    errorCount,
    warningCount,
    infoCount,
    issues,
  };
}
