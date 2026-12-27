import { describe, expect, it } from 'vitest';
import { inferAssetEnglishName, UNKNOWN_ENGLISH_ASSET_NAME } from './assetEnglishNames';

describe('assetEnglishNames', () => {
  it.each([
    ['小偵探', undefined, 'Little detective'],
    ['工程師', undefined, 'Engineer'],
    ['小學生', undefined, 'Student'],
    ['工程實驗室背景', undefined, 'Engineering laboratory'],
    ['PC 筆電', undefined, 'Laptop computer (PC)'],
    ['實驗桌', undefined, 'Work desk / table'],
    ['Wi-Fi 無線基地台', undefined, 'Wi-Fi router / access point'],
    ['桌上螢幕', undefined, 'Desktop monitor'],
    ['辦公椅', undefined, 'Office chair'],
    ['資料封包箱', undefined, 'Data packet'],
    ['USB 裝置', undefined, 'USB dongle'],
    ['除錯主機板', undefined, 'Debug circuit board'],
    ['示波器', undefined, 'Oscilloscope'],
    ['檯燈', undefined, 'Desk lamp'],
    ['筆記本', undefined, 'Notebook'],
    ['終端機 AI 素材', undefined, 'Computer terminal / command console'],
    ['手錶 AI 素材', undefined, 'Wristwatch'],
    ['工程師小林 AI 素材', undefined, 'Engineer Kobayashi'],
    ['攻擊者 AI 素材', undefined, 'Attacker / hacker'],
    ['防禦者 AI 素材', undefined, 'Defender / security specialist'],
    ['系統管理員 AI 素材', undefined, 'System administrator / operator'],
    ['軟體工程師 AI 素材', undefined, 'Software developer'],
    ['受害者 AI 素材', undefined, 'Victim'],
  ])('infers %s as %s', (name, stored, expected) => {
    expect(inferAssetEnglishName(name, { storedEnglishName: stored })).toBe(expected);
  });

  it('repairs a stored fallback instead of trusting it', () => {
    expect(inferAssetEnglishName('工程師小林 AI 素材', {
      storedEnglishName: UNKNOWN_ENGLISH_ASSET_NAME,
      category: 'character',
    })).toBe('Engineer Kobayashi');
  });

  it('uses category-aware fallbacks for genuinely unknown objects', () => {
    expect(inferAssetEnglishName('未知裝置', { category: 'item' })).toBe('Scene object: 未知裝置');
    expect(inferAssetEnglishName('未知角色', { category: 'character' })).toBe('Character: 未知角色');
    expect(inferAssetEnglishName('未知場景', { category: 'background' })).toBe('Scene background: 未知場景');
  });
});
