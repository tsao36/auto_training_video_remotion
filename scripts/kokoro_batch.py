"""Batch Kokoro-82M synthesis (loads model once).

Usage: .venv-kokoro/Scripts/python.exe scripts/kokoro_batch.py jobs.json
jobs.json = {"voice": "af_heart", "speed": 1.5, "lang": "a", "jobs": [{"text": str, "out": wav}]}
Existing outputs are skipped. Output: 24 kHz mono WAV.
"""
import json, os, sys, time
import numpy as np
import soundfile as sf
from kokoro import KPipeline

spec = json.load(open(sys.argv[1], encoding='utf-8'))
jobs = [j for j in spec['jobs'] if not os.path.exists(j['out'])]
print(f'{len(jobs)} jobs to run', flush=True)
if not jobs:
    sys.exit(0)
pipe = KPipeline(lang_code=spec.get('lang', 'a'), repo_id='hexgrad/Kokoro-82M')
for i, j in enumerate(jobs):
    t = time.time()
    audio = np.concatenate([a for _, _, a in pipe(j['text'], voice=spec['voice'], speed=spec.get('speed', 1.0))])
    os.makedirs(os.path.dirname(j['out']), exist_ok=True)
    tmp = j['out'] + '.tmp.wav'
    sf.write(tmp, audio, 24000)
    os.replace(tmp, j['out'])
    print(f'[{i+1}/{len(jobs)}] {os.path.basename(j["out"])} {len(audio)/24000:.2f}s in {time.time()-t:.1f}s', flush=True)
