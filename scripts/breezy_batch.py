"""Batch BreezyVoice synthesis (loads model once).

Usage: .venv-breezy/Scripts/python.exe scripts/breezy_batch.py jobs.json
jobs.json = {"prompt": wav, "promptText": str, "jobs": [{"text": str, "out": wav}]}
Existing outputs are skipped. Output: 22.05 kHz mono WAV.
"""
import json, os, sys, time

JOBS = os.path.abspath(sys.argv[1])
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, '.breezyvoice', 'source')
sys.path.insert(0, os.path.join(ROOT, 'scripts', 'breezy_shim'))
sys.path.insert(0, SRC)
sys.path.insert(0, os.path.join(SRC, 'third_party', 'Matcha-TTS'))
os.chdir(SRC)

import torch
import torchaudio
import single_inference as si  # noqa: E402


def main():

    torch.set_num_threads(max(4, (os.cpu_count() or 8) - 2))

    spec = json.load(open(JOBS, encoding='utf-8'))
    jobs = [j for j in spec['jobs'] if not os.path.exists(j['out'])]
    print(f'{len(jobs)} jobs to run', flush=True)
    if not jobs:
            return

    cosy = si.CustomCosyVoice('MediaTek-Research/BreezyVoice-300M')
    g2pw = si.G2PWConverter()
    # g2pw's DataLoader spawns worker processes per call; on Windows each re-imports
    # the whole TTS stack (minutes per sentence). Run it in-process instead.
    g2pw.num_workers = 0
    prompt16k = si.load_wav(spec['prompt'], 16000)
    ptext = cosy.frontend.text_normalize_new(spec['promptText'], split=False)
    ptext_b = si.get_bopomofo_rare(ptext, g2pw)

    for i, j in enumerate(jobs):
        t = time.time()
        text = cosy.frontend.text_normalize_new(j['text'], split=False)
        text_b = si.get_bopomofo_rare(text, g2pw)
        out = cosy.inference_zero_shot_no_normalize(text_b, ptext_b, prompt16k)
        os.makedirs(os.path.dirname(j['out']), exist_ok=True)
        tmp = j['out'] + '.tmp.wav'
        torchaudio.save(tmp, out['tts_speech'], 22050)
        os.replace(tmp, j['out'])
        dur = out['tts_speech'].shape[1] / 22050
        print(f'[{i+1}/{len(jobs)}] {os.path.basename(j["out"])} {dur:.2f}s in {time.time()-t:.1f}s', flush=True)


if __name__ == '__main__':  # g2pw spawns worker processes; Windows re-imports this file
    main()
