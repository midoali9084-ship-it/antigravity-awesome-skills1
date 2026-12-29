"""يولّد حزمة صوت لكل درس عام: public/voice/<درس>.mp3 مع فهرس <درس>.json، باستخدام Piper محليًا بلا إنترنت.

node tools/voice_jobs.mjs jobs.json
PIPER_VOICE=/path/ar_JO-kareem-medium.onnx python tools/build_voice_packs.py jobs.json [درس ...]
يُعاد استعمال المقاطع التي لم يتغيّر نصها من مجلد VOICE_CACHE إن حُدّد.
لاستعمال تسجيل من خدمة أخرى: ضع كل مقطع في VOICE_CACHE باسم <مفتاحه>.npy (int16 أحادي بتردد VOICE_RATE) مع VOICE_RAW=1 لإبقائه بلا معالجة.
"""
import json, os, subprocess, sys, tempfile, wave
import numpy as np
try: from piper_tts import PiperVoice
except ImportError: from piper import PiperVoice

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = f'{ROOT}/public/voice'
jobs = json.load(open(sys.argv[1])); want = sys.argv[2:] or list(jobs)
CACHE = os.environ.get('VOICE_CACHE') or tempfile.mkdtemp(); os.makedirs(CACHE, exist_ok=True)
voice = None

def clip(key, text):
    """مقطع مفرد بلا صمت في طرفيه."""
    global voice
    p = f'{CACHE}/{key}.npy'
    if os.path.exists(p): return np.load(p)
    voice = voice or PiperVoice.load(os.environ['PIPER_VOICE'])
    a = np.concatenate([c.audio_int16_array for c in voice.synthesize(text)]); loud = np.nonzero(np.abs(a) > 180)[0]
    if len(loud): a = a[max(0, loud[0] - 600):loud[-1] + 2200]
    np.save(p, a); return a

for l in want:
    cues, parts, at, gap, rate = {}, [], 0, np.zeros(4000, np.int16), int(os.environ.get('VOICE_RATE', 22050))
    for key, text in jobs[l].items():
        a = clip(key, text); cues[key] = [round(at / rate, 3), round(len(a) / rate, 3)]; parts += [a, gap]; at += len(a) + len(gap)
    wav = f'{CACHE}/{l}.wav'
    with wave.open(wav, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(np.concatenate(parts).tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, *(['-b:a', '48k'] if os.environ.get('VOICE_RAW') else ['-af', 'dynaudnorm=f=250:g=15:p=0.8', '-b:a', '24k']), '-ac', '1', '-ar', str(rate), f'{OUT}/{l}.mp3'], check=True); os.remove(wav)
    json.dump(cues, open(f'{OUT}/{l}.json', 'w'), separators=(',', ':')); print(l, len(cues), round(at / rate), 'ث', flush=True)
