import type { ContentLanguage } from '../types/training';
import type { ChapterRoadmapEntry } from './chapterRoadmap';

export interface LearningPreviewSource {
  template: string;
  title: string;
  chapterTitle?: string;
  keyPoints?: string[];
}

interface LearningPreviewScene {
  script: string;
  durationSeconds: number;
  keyPoints: string[];
  visualDescription?: string;
  diagramData?: { chapterList?: ChapterRoadmapEntry[] };
}

export function claimsThreeLearningItems(text: string): boolean {
  return /(?:學到|学到|學會|学会|學|学|學習|学习)(?:了)?\s*(?:三|3)\s*件事/.test(text) ||
    /\b(?:you(?:(?:'|’)ll| will) learn|learn)\s+(?:three|3)\s+things\b/i.test(text);
}

export function isLearningPreviewScene(scene: { title?: string; script?: string }): boolean {
  return claimsThreeLearningItems(scene.script || '') ||
    /(?:學到|学到|學習|学习).*三|本(?:課|集).{0,8}(?:三|3)\s*件事|learning preview|three things/i.test(scene.title || '');
}

export function hasThreeOrderedLearningItems(text: string, language?: ContentLanguage): boolean {
  const markers = language === 'en-US'
    ? [...text.matchAll(/\b(first|second|third)\b/gi)]
    : [...text.matchAll(/第[一二三]/g)];
  if (markers.length < 3) return false;

  const expected = language === 'en-US' ? ['first', 'second', 'third'] : ['第一', '第二', '第三'];
  const orderedMarkers = expected.map((label) =>
    markers.find((marker) => marker[0].toLowerCase() === label.toLowerCase())
  );
  if (orderedMarkers.some((marker) => !marker)) return false;

  return orderedMarkers.every((marker, index) => {
    const start = (marker?.index || 0) + (marker?.[0].length || 0);
    const next = orderedMarkers[index + 1];
    const sentenceEnd = text.slice(start).search(/[。.!?！？\n]/);
    const end = next?.index ?? (sentenceEnd >= 0 ? start + sentenceEnd : text.length);
    const item = text.slice(start, end < start ? text.length : end)
      .replace(/^[\s,，:：]+/, '')
      .replace(/[\s,，;；。.!?！？]+$/, '');
    return /[\p{L}\p{N}]/u.test(item);
  });
}

export function hasLearningVisualCountMismatch(text: string): boolean {
  return /(?:列出|呈現|显示|顯示)[^。；;]{0,20}?(?:一|二|兩|两|四|五|1|2|4|5)(?:項|项)(?:學習|学习)?(?:目標|目标|重點|重点)/.test(text) ||
    /\b(?:lists?|shows?|displays?)\s+(?:one|two|four|five|1|2|4|5)\s+(?:learning\s+)?(?:goals?|objectives?|points?)\b/i.test(text);
}

export function ensureCoverIntroduction<T extends LearningPreviewScene>(
  cover: T,
  topic: string,
  language?: ContentLanguage
): T {
  const introduction = removeExistingLearningPreview(cover.script, language);
  const fallback = language === 'en-US'
    ? `Welcome to ${topic}. Let's build a clear, practical view of the subject from the first concept to the real-world workflow.`
    : language === 'zh-CN'
      ? `欢迎来到「${topic}」。本课程将从核心概念一路带你掌握实际运作与应用。`
      : `歡迎來到「${topic}」。本課將從核心概念一路帶你掌握實際運作與應用。`;

  return {
    ...cover,
    script: introduction || fallback,
  };
}

export function ensureThreeThingLearningPreview<T extends LearningPreviewScene>(
  scene: T,
  otherScenes: LearningPreviewSource[],
  language?: ContentLanguage
): T {
  const isEnglish = language === 'en-US';
  const isSimplifiedChinese = language === 'zh-CN';
  const candidates = [
    ...(scene.diagramData?.chapterList || []).map((entry) =>
      typeof entry === 'string' ? entry : entry?.title || ''
    ),
    ...otherScenes
      .filter((source) => source.template === 'chapter-divider')
      .map((source) => source.chapterTitle || source.title),
    ...(scene.keyPoints || []),
    ...otherScenes
      .filter((source) => !['title-hero', 'chapter-divider', 'summary-takeaways'].includes(source.template))
      .flatMap((source) => [source.title, ...(source.keyPoints || [])]),
  ];
  const learningItems: string[] = [];
  const seen = new Set<string>();
  for (const candidate of candidates) {
    const cleaned = candidate.replace(/[「」『』]/g, '').trim();
    const normalized = cleaned.toLocaleLowerCase();
    if (cleaned && !seen.has(normalized)) {
      seen.add(normalized);
      learningItems.push(cleaned);
      if (learningItems.length === 3) break;
    }
  }

  const fallbackItems = isEnglish
    ? ['core concepts and how they work', 'common failure scenarios', 'practical debugging steps']
    : isSimplifiedChinese
      ? ['核心概念与运作方式', '常见失败情境', '实用排查步骤']
      : ['核心概念與運作方式', '常見失敗情境', '實務除錯步驟'];
  for (const fallback of fallbackItems) {
    if (learningItems.length === 3) break;
    if (!seen.has(fallback.toLocaleLowerCase())) learningItems.push(fallback);
  }

  const existingScript = scene.script || '';
  const complete = claimsThreeLearningItems(existingScript) &&
    hasThreeOrderedLearningItems(existingScript, language) &&
    learningItems.every((item) => existingScript.toLocaleLowerCase().includes(item.toLocaleLowerCase()));
  const script = complete
    ? existingScript
    : `${formatLearningPreview(learningItems, language)} ${removeExistingLearningPreview(existingScript, language)}`.trim();

  return {
    ...scene,
    script,
    keyPoints: learningItems,
    visualDescription: normalizeLearningVisualDescription(scene.visualDescription || '', language),
  };
}

function formatLearningPreview(items: string[], language?: ContentLanguage): string {
  if (language === 'en-US') {
    return `In this video, you'll learn three things: first, ${items[0]}; second, ${items[1]}; and third, ${items[2]}.`;
  }
  if (language === 'zh-CN') {
    return `这部影片你将学到三件事：第一，${items[0]}；第二，${items[1]}；第三，${items[2]}。`;
  }
  return `這部影片你將學到三件事：第一，${items[0]}；第二，${items[1]}；第三，${items[2]}。`;
}

export function removeExistingLearningPreview(script: string, language?: ContentLanguage): string {
  const trimmed = script.trim();
  const prefix = language === 'en-US'
    ? /in this video,\s*you(?:(?:'|’)ll| will) learn (?:three|3) things\s*:/i
    : /(?:這部影片|这部影片)你(?:將|将|會|会)?(?:學到|学到|學會|学会|學|学)(?:了)?(?:三|3)件事[：:]/;
  const match = prefix.exec(trimmed);
  if (!match) return trimmed;

  const start = match.index;
  const remainder = trimmed.slice(start + match[0].length);
  const thirdMarker = language === 'en-US' ? /\bthird\b/i : /第三/;
  const thirdMatch = thirdMarker.exec(remainder);
  const thirdSentenceEnd = thirdMatch
    ? remainder.slice(thirdMatch.index).search(/[。！？.!?]/)
    : -1;
  const hookCue = language === 'en-US'
    ? /\b(?:why|imagine|what if|what happens)\b/i
    : /(?:為何|為什麼|为什么|想像|想象|如果)/;
  const hookIndex = remainder.search(hookCue);
  const thirdBoundary = thirdSentenceEnd >= 0
    ? thirdMatch!.index + thirdSentenceEnd + 1
    : Number.POSITIVE_INFINITY;
  const firstSentenceEnd = remainder.search(/[。！？.!?]/);
  const firstSentenceBoundary = firstSentenceEnd >= 0
    ? firstSentenceEnd + 1
    : Number.POSITIVE_INFINITY;
  const previewEnd = Math.min(
    hookIndex >= 0 ? hookIndex : Number.POSITIVE_INFINITY,
    thirdBoundary,
    firstSentenceBoundary,
  );
  const boundedPreviewEnd = Number.isFinite(previewEnd) ? previewEnd : remainder.length;
  const end = start + match[0].length + boundedPreviewEnd;
  return `${trimmed.slice(0, start)} ${trimmed.slice(end)}`
    .replace(/\s+/g, ' ')
    .replace(/^[\s，,；;。.!?！？]+/, '')
    .trim();
}

function normalizeLearningVisualDescription(description: string, language?: ContentLanguage): string {
  if (language === 'en-US') {
    return description.replace(
      /\b(lists?|shows?|displays?)\s+(?:one|two|three|four|five|1|2|3|4|5)\s+(?:learning\s+)?(?:goals?|objectives?|points?)\b/gi,
      '$1 three learning goals'
    );
  }
  if (language === 'zh-CN') {
    return description.replace(
      /(列出|呈现|显示)[^。；;]{0,20}?(?:一|二|两|三|四|五|1|2|3|4|5)项(?:学习)?(?:目标|重点)/g,
      '$1三项学习目标'
    );
  }
  return description.replace(
    /(列出|呈現|顯示)[^。；;]{0,20}?(?:一|二|兩|三|四|五|1|2|3|4|5)項(?:學習)?(?:目標|重點)/g,
    '$1三項學習目標'
  );
}