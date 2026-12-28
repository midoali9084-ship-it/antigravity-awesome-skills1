"""يولّد مقاطع النطق العربي (mp3) من حقول say في ملفات الدروس، باستخدام Piper محليًا بلا إنترنت.

pip install piper-tts   ثم نزّل صوت ar_JO-kareem-medium من huggingface.co/rhasspy/piper-voices
PIPER_VOICE=/path/ar_JO-kareem-medium.onnx python tools/build_voice.py
"""
import glob, json, os, subprocess, sys, tempfile, wave
try: from piper_tts import PiperVoice
except ImportError: from piper import PiperVoice
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
voice = PiperVoice.load(os.environ['PIPER_VOICE'])
jobs = [('core', k, v['say']) for k, v in json.load(open(f'{ROOT}/src/engine/lines.json')).items()]
for f in glob.glob(f'{ROOT}/src/lessons/*.lesson.json'):
    L = json.load(open(f))
    jobs += [(L['id'], k, v['say']) for k, v in L['lines'].items()]
    jobs += [(L['id'], 'item_' + i['id'], i['say']) for i in L['items']] + [(L['id'], 'concept_' + c['id'], c['say']) for c in L['concepts']]
only = set(sys.argv[1:])

def enc(a):
    src, dst = a
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-16:TP=-1.5,apad=pad_dur=0.12', '-ac', '1', '-ar', '24000', '-b:a', '48k', dst], check=True)

out = []
tmp = tempfile.mkdtemp()
for i, (d, k, say) in enumerate(jobs):
    if only and k not in only: continue
    os.makedirs(f'{ROOT}/public/voice/{d}', exist_ok=True)
    src = f'{tmp}/{i}.wav'
    with wave.open(src, 'wb') as w: voice.synthesize_wav(say, w)
    out.append((src, f'{ROOT}/public/voice/{d}/{k}.mp3'))
with ThreadPoolExecutor(4) as ex: list(ex.map(enc, out))
print(len(out), 'مقطعًا')
