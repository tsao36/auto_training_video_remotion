import { describe, expect, it } from 'vitest';
import type { MetaphorSceneSpec, SceneSpec, TrainingProject } from '../types/training';
import {
  alignMetaphorWithScript,
  detectMetaphorScriptMismatch,
  ensureTechnicalThenMetaphorScript,
  ensureUniqueMetaphorSpec,
  hasEverydayMetaphor,
  inferMetaphorFromScript,
  sanitizeMetaphorScene,
  validateMetaphorScene,
} from './metaphorInference';
import { evaluateProjectQuality } from './qualityLinter';

function makeProjectWithMetaphor(metaphorScene: MetaphorSceneSpec): TrainingProject {
  const scene: SceneSpec = {
    id: 'scene-metaphor-1',
    index: 0,
    title: 'EAPOL 門禁驗證原理',
    subtitle: 'WI-FI SECURITY',
    domain: 'wifi',
    template: 'element-composed',
    durationSeconds: 10,
    keyPoints: ['EAPOL 門禁', 'PMK / PTK 金鑰'],
    script: '想像你家門鎖。EAPOL 就像門口的門禁對話，確定是正確的金鑰再給入場權。學會它能快速定位連線失敗原因。',
    diagramData: {
      visualCaption: 'EAPOL 門鎖金鑰驗證',
      metaphorScene,
    },
    tts: {
      provider: 'openformosa',
      voiceId: 'hung_yi_lee',
      speed: 1.08,
      status: 'ready',
      actualDurationSec: 10,
    },
    animation: {
      motionStyle: 'spring-snappy',
      effect: 'cascade-reveal',
      accentColor: '#38BDF8',
      showSubtitles: true,
      showProgressHud: true,
    },
  };

  return {
    id: 'proj-metaphor-test',
    title: 'Wi-Fi EAPOL 實戰',
    subtitle: '4-Way Handshake 基礎',
    domain: 'wifi',
    targetDurationSeconds: 10,
    fps: 30,
    width: 1920,
    height: 1080,
    sourceType: 'topic-llm',
    rawSourceText: '',
    ttsConfig: {
      defaultProvider: 'openformosa',
      openformosa: { baseUrl: '', apiKey: '', model: '', voice: '' },
      mingTts: { baseUrl: '', apiKey: '', model: '', speaker: '', style: '' },
    },
    scenes: [scene],
  };
}

describe('metaphorInference & quality validation', () => {
  it('automatically maps the EAPOL door-lock transcript to lock-and-key preset', () => {
    const script =
      '想像你家門鎖。EAPOL 就像門口的門禁對話，確定是正確的金鑰再給入場權。學會它能快速定位連線失敗原因。';
    const spec = inferMetaphorFromScript(script, 'EAPOL 門禁驗證', ['EAPOL 門禁', '金鑰驗證']);

    expect(spec).toBeDefined();
    expect(spec?.mode).toBe('preset');
    expect(spec?.preset).toBe('lock-and-key');
    expect(spec?.outcome).toBe('unlock');
    expect(spec?.subjectLabel).toContain('EAPOL');
    expect(spec?.actorLabel).toContain('金鑰');
    expect(spec?.beatCaptions).toHaveLength(3);
  });

  it('detects highway, envelope, gate, pipe, and shield analogies', () => {
    expect(
      inferMetaphorFromScript('想像高速公路開通多條車道，Wi-Fi 7 MLO 讓封包並行分流。')?.preset
    ).toBe('highway-lanes');
    expect(
      inferMetaphorFromScript('就像雙方寄出封蠟信封完成握手驗證。')?.preset
    ).toBe('envelope-handshake');
    expect(
      inferMetaphorFromScript('好比路口紅綠燈與閘門，CSMA/CA 先看空閒再放行。')?.preset
    ).toBe('traffic-gate');
    expect(
      inferMetaphorFromScript('想像水管中間變細形成瓶頸，水壓就會明顯下降。')?.preset
    ).toBe('water-pipe-pressure');
    expect(
      inferMetaphorFromScript('RF 濾波器就像一層盾牌濾網，擋掉帶外雜訊只留乾淨訊號。')?.preset
    ).toBe('shield-filter');
  });

  it('sanitizes and validates custom svgMotionSpec with anchors', () => {
    const sanitized = sanitizeMetaphorScene({
      mode: 'custom',
      svgMotionSpec: {
        objects: [
          { id: 'door-lock', shape: 'lock', label: 'EAPOL 鎖', x: 760, y: 320 },
          { id: 'user-key', shape: 'key', label: 'PTK 金鑰', x: 260, y: 344 },
        ],
        steps: [
          { target: 'user-key', action: 'move-to-anchor', anchor: 'door-lock.keyhole', beat: 1 },
          { target: 'user-key', action: 'rotate', deg: 90, beat: 1 },
          { target: 'door-lock', action: 'unlock-lift', beat: 2 },
        ],
      },
    });

    expect(sanitized).toBeDefined();
    expect(sanitized?.mode).toBe('custom');
    expect(sanitized?.svgMotionSpec?.objects).toHaveLength(2);
    expect(validateMetaphorScene(sanitized!)).toEqual([]);
  });

  it('reports out-of-bounds objects and broken anchor references in qualityLinter', () => {
    const badSpec: MetaphorSceneSpec = {
      mode: 'custom',
      svgMotionSpec: {
        stageWidth: 1200,
        stageHeight: 640,
        objects: [
          { id: 'lock1', shape: 'lock', x: 1190, y: 630 },
          { id: 'key1', shape: 'key', x: 200, y: 300 },
        ],
        steps: [
          { target: 'missing-obj', action: 'pulse', beat: 0 },
          { target: 'key1', action: 'move-to-anchor', anchor: 'lock1.nonexistent', beat: 1 },
        ],
      },
    };

    const report = evaluateProjectQuality(makeProjectWithMetaphor(badSpec));
    const codes = report.issues.map((i) => i.code);
    expect(codes).toContain('metaphor-out-of-bounds');
    expect(codes).toContain('metaphor-invalid-reference');
    expect(codes).toContain('metaphor-invalid-anchor');
  });

  it('detects key-derivation preset and deduplicates repeated presets across scenes', () => {
    const derived = inferMetaphorFromScript(
      'PMK 是較長期的主鑰，透過 ANonce 與 SNonce 等原料衍生出會話用的 PTK，類似主鑰產生臨時子鑰。',
      '比喻：雙層金鑰衍生'
    );
    expect(derived?.preset).toBe('key-derivation');

    const used = new Set<'lock-and-key' | 'key-derivation' | 'highway-lanes' | 'envelope-handshake' | 'traffic-gate' | 'water-pipe-pressure' | 'shield-filter'>();
    const first = ensureUniqueMetaphorSpec(
      { mode: 'preset', preset: 'lock-and-key', subjectLabel: 'AP 門鎖', actorLabel: 'PTK 金鑰' },
      used,
      '把 EAPOL 想成門鎖。',
      '門鎖與金鑰'
    );
    expect(first.preset).toBe('lock-and-key');

    const second = ensureUniqueMetaphorSpec(
      { mode: 'preset', preset: 'lock-and-key', subjectLabel: 'PMK(大鑰)', actorLabel: 'Nonce', outcomeLabel: 'PTK(小鑰)' },
      used,
      'PMK 主鑰衍生臨時子鑰 PTK。',
      '比喻：雙層金鑰衍生'
    );
    expect(second.mode).toBe('preset');
    expect(second.preset).toBe('key-derivation');

    const third = ensureUniqueMetaphorSpec(
      { mode: 'preset', preset: 'shield-filter', subjectLabel: '第二層濾波', actorLabel: '雜訊訊號' },
      new Set(['shield-filter']),
      '再經過一層保護機制過濾異常。',
      '第二層保護'
    );
    expect(third.mode).toBe('custom');
    expect(third.svgMotionSpec?.objects.length).toBeGreaterThanOrEqual(2);
    expect(validateMetaphorScene(third)).toEqual([]);
  });

  it('auto-corrects mismatched highway-lanes on 802.11r fast transition door/key script to lock-and-key', () => {
    const script =
      '802.11r（Fast Transition）提供在漫遊時的金鑰預協商，能縮短切換延遲。就像在你到新門前先把暫時金鑰準備好，轉門瞬間就能打開，減少中斷時間。';
    const mismatched: MetaphorSceneSpec = {
      mode: 'preset',
      preset: 'highway-lanes',
    };

    expect(detectMetaphorScriptMismatch(mismatched, script, '快速重切與 802.11r（FT）')).toBeTruthy();

    const fixed = alignMetaphorWithScript(
      mismatched,
      script,
      '快速重切與 802.11r（FT）',
      ['802.11r：Fast Transition', '減少漫遊延遲']
    );
    expect(fixed.mode).toBe('preset');
    expect(fixed.preset).toBe('lock-and-key');
    expect(fixed.subjectLabel).toContain('AP');
    expect(fixed.actorLabel).toContain('802.11r');
    expect(fixed.outcomeLabel).toContain('解鎖');
    expect(detectMetaphorScriptMismatch(fixed, script, '快速重切與 802.11r（FT）')).toBeNull();

    // Even if lock-and-key was already used earlier, semantic alignment keeps lock-and-key for fast roaming
    const used = new Set<'lock-and-key'>(['lock-and-key']);
    const kept = ensureUniqueMetaphorSpec(mismatched, used, script, '快速重切與 802.11r（FT）');
    expect(kept.preset).toBe('lock-and-key');
  });

  it('enforces technical explanation first followed by a contextual day-to-day metaphor on every teaching scene', () => {
    const pureTech = 'PTK 是由 PMK 結合 ANonce 與 SNonce 透過 PRF 衍生出的會話金鑰。';
    expect(hasEverydayMetaphor(pureTech)).toBe(false);

    const enforced = ensureTechnicalThenMetaphorScript({
      script: pureTech,
      title: 'PTK 金鑰衍生',
      template: 'protocol-timeline',
      keyPoints: ['PMK', 'ANonce', 'PTK'],
      language: 'zh-TW',
    });

    expect(enforced.added).toBe(true);
    expect(enforced.script.startsWith(pureTech)).toBe(true);
    expect(hasEverydayMetaphor(enforced.script)).toBe(true);
    expect(enforced.presetHint).toBe('key-derivation');

    // Should not double-append when script already includes a metaphor
    const unchanged = ensureTechnicalThenMetaphorScript({
      script: enforced.script,
      title: 'PTK 金鑰衍生',
      template: 'protocol-timeline',
      language: 'zh-TW',
    });
    expect(unchanged.added).toBe(false);
    expect(unchanged.script).toBe(enforced.script);

    const usedMetaphorSentences = new Set([enforced.metaphorSentence!]);
    const duplicate = ensureTechnicalThenMetaphorScript({
      script: `PTK 是本次連線使用的臨時金鑰。${enforced.metaphorSentence}`,
      title: 'PTK 金鑰衍生補充',
      template: 'protocol-timeline',
      keyPoints: ['PMK', 'ANonce', 'PTK'],
      language: 'zh-TW',
      usedMetaphorSentences,
    });
    expect(duplicate.added).toBe(false);
    expect(duplicate.changed).toBe(true);
    expect(duplicate.script).toBe('PTK 是本次連線使用的臨時金鑰。');

    const legacy = ensureTechnicalThenMetaphorScript({
      script: '客廳的筆電會收到訊號。這就像機場安檢動線一樣，每個關卡都有清楚分工與核對規則，才能讓整個流程既安全又順暢。',
      title: '兩端在傳話',
      template: 'element-composed',
      keyPoints: ['送出去', '收得到'],
      language: 'zh-TW',
    });
    expect(legacy.script).toBe('客廳的筆電會收到訊號。');
    expect(legacy.changed).toBe(true);

    // Intro title-hero scenes should not be forced
    const hero = ensureTechnicalThenMetaphorScript({
      script: '歡迎來到本課程。',
      title: '課程開場',
      template: 'title-hero',
      language: 'zh-TW',
    });
    expect(hero.added).toBe(false);
  });

  it('detects cross-preset mismatches systematically across all 7 presets without borrowing unrelated labels', () => {
    const shieldScript = 'RF 濾波器就像一層盾牌濾網，擋掉帶外雜訊只留乾淨訊號。';
    expect(
      detectMetaphorScriptMismatch({ mode: 'preset', preset: 'water-pipe-pressure' }, shieldScript, 'RF 濾波')
    ).toBeTruthy();
    expect(
      alignMetaphorWithScript({ mode: 'preset', preset: 'water-pipe-pressure' }, shieldScript, 'RF 濾波').preset
    ).toBe('shield-filter');

    const envScript = '雙方就像互寄封蠟信封並核對簽章，確認沒有被竄改。';
    expect(
      detectMetaphorScriptMismatch({ mode: 'preset', preset: 'traffic-gate' }, envScript, 'MIC 驗證')
    ).toBeTruthy();
    expect(
      alignMetaphorWithScript({ mode: 'preset', preset: 'traffic-gate' }, envScript, 'MIC 驗證').preset
    ).toBe('envelope-handshake');

    const alignedEnv = alignMetaphorWithScript(
      { mode: 'preset', preset: 'envelope-handshake' },
      '雙方透過四個訊息交換封蠟信封完成驗證。',
      '4-Way 驗證流程',
      ['ANonce 交換', 'MIC 驗章']
    );
    expect(alignedEnv.preset).toBe('envelope-handshake');
    expect(alignedEnv.subjectLabel).not.toContain('門禁鎖');
  });
});
