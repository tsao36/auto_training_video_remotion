import { describe, expect, it } from 'vitest';
import {
  extractWorkspacePath,
  isModlyInstalled,
  normalizeModlyModels,
  sanitizeSlug,
  validateWorkspacePath,
} from './modlyService';

describe('modlyService helpers', () => {
  it('detects local .modly installation', () => {
    expect(isModlyInstalled()).toBe(true);
  });

  it('normalizes model catalog entries and marks active model', () => {
    const models = normalizeModlyModels(
      [
        { id: 'hunyuan3d-mini', name: 'Hunyuan3D 2 Mini', installed: true },
        { id: 'triposg', label: 'TripoSG', downloaded: false },
        { invalid: true },
      ],
      'hunyuan3d-mini',
    );
    expect(models).toEqual([
      { id: 'hunyuan3d-mini', name: 'Hunyuan3D 2 Mini', installed: true, active: true, description: undefined },
      { id: 'triposg', name: 'TripoSG', installed: false, active: false, description: undefined },
    ]);
  });

  it('extracts and validates Modly workspace paths safely', () => {
    expect(extractWorkspacePath({ scene_candidate: { workspace_path: 'Default/model.glb' } })).toBe('Default/model.glb');
    expect(extractWorkspacePath({ output_url: 'http://127.0.0.1:8765/workspace/Default/my%20mesh.glb' })).toBe('Default/my mesh.glb');
    expect(() => validateWorkspacePath('../secret.glb')).toThrow();
    expect(() => validateWorkspacePath('C:\\Windows\\system32\\evil.glb')).toThrow();
    expect(() => validateWorkspacePath('/etc/passwd')).toThrow();
  });

  it('sanitizes asset slugs cleanly', () => {
    expect(sanitizeSlug('Wi-Fi 8 Router (v2)!')).toBe('wi-fi-8-router-v2');
    expect(sanitizeSlug('中文資產', 'modly-asset')).toBe('modly-asset');
  });
});
