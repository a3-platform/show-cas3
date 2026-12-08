# A3 Christmas film: one ElevenLabs score (music_v1), same account and key as ../../a3-film-terminal/zvuk/generuj.py.
# Usage: python zvuk/generuj.py
import os, requests

HERE = os.path.dirname(os.path.abspath(__file__))
for l in open(os.path.expanduser('~/.claude/env/elevenlabs.env'), encoding='utf-8'):
    if '=' in l and not l.startswith('#'):
        k, v = l.strip().split('=', 1)
        os.environ[k] = v.strip().strip('"')
H = {'xi-api-key': os.environ['ELEVENLABS_API_KEY'], 'Content-Type': 'application/json'}

BODY = {
    'model_id': 'music_v1',
    'composition_plan': {
        'positive_global_styles': ['instrumental', 'cinematic Christmas', 'warm', 'nostalgic', 'restrained', 'clean mix'],
        'negative_global_styles': ['vocals', 'choir singing lyrics', 'cheesy jingle', 'Jingle Bells melody', 'EDM drop', 'trap'],
        'sections': [
            {'section_name': 'Archive', 'duration_ms': 20000, 'lines': [],
             'positive_local_styles': ['1950s documentary feel', 'soft celesta and music box notes', 'felt piano',
                                       'gentle low strings', 'faint vinyl and tape hiss', 'slow, quiet, wintry'],
             'negative_local_styles': ['drums', 'loud']},
            {'section_name': 'Screen', 'duration_ms': 5000, 'lines': [],
             'positive_local_styles': ['magical shimmering swell', 'glockenspiel and soft bells rise', 'anticipation'],
             'negative_local_styles': ['drums']},
            {'section_name': 'A3', 'duration_ms': 14000, 'lines': [],
             'positive_local_styles': ['warm minimal electronic pulse 100 BPM', 'soft kick', 'light sleigh bells shaker',
                                       'celesta melody returns over the pulse', 'modern and calm'],
             'negative_local_styles': ['aggressive', 'heavy bass']},
            {'section_name': 'Greeting', 'duration_ms': 5000, 'lines': [],
             'positive_local_styles': ['pulse drops away', 'final warm chord with bells', 'gentle fade to silence'],
             'negative_local_styles': ['drums']},
        ],
    },
}
r = requests.post('https://api.elevenlabs.io/v1/music', headers=H, json=BODY, timeout=600)
if r.status_code != 200:
    raise SystemExit(f'HTTP {r.status_code} {r.text[:400]}')
open(os.path.join(HERE, 'hudba_vianoce.mp3'), 'wb').write(r.content)
print('hudba_vianoce.mp3', len(r.content) // 1024, 'KB')
