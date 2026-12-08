# A3 Christmas film (16:9, 44 s): public domain winter archive, a SAGE operator, his scope turns into the A3 Christmas
# animation (../src/vianoce.js), which then fills the frame and ends on the greeting.
#   python film/zostav.py prep    graded frames of the archival shots -> work/zabery/, timeline -> work/strih.json
#   node film/render.mjs          picture -> work/obraz.mp4 (Chromium draws film/film.js frame by frame)
#   python film/zostav.py mux     picture + zvuk/hudba_vianoce.mp3 -> dist/show-cas3.mp4
import os, sys, json, subprocess

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK, RAW, DIST = (os.path.join(HERE, d) for d in ('work', 'archiv/raw', 'dist'))
FPS, END = 30, 44.0
A3_FROM, A3_AT = 19.6, 7.5   # film time where the scope shot starts, and the A3 animation time shown then

# (id, source file, in point s, film start, film end, push from, push to, focus y 0..1, year)
SHOTS = [
    ('s1', 'PlayInTheSno.mpeg', 13.2, 0.0, 3.6, 1.00, 1.06, 0.40, 1945),   # snowy town with two church spires
    ('s2', 'PlayInTheSno.mpeg', 75.5, 3.6, 6.4, 1.05, 1.00, 0.45, 1945),   # house with snowy firs
    ('s3', 'PatheNew1950.mpeg', 199.0, 6.4, 8.8, 1.00, 1.05, 0.40, 1950),  # newsreel cameraman in a snowy square
    ('s4', 'PatheNew1950.mpeg', 20.0, 8.8, 11.2, 1.00, 1.05, 0.50, 1950),  # choir from above
    ('s5', 'PlayInTheSno.mpeg', 282.0, 11.2, 13.2, 1.00, 1.04, 0.50, 1945),# fir forest, children in snow
    ('s6', 'PatheNew1950.mpeg', 229.5, 13.2, 14.8, 1.04, 1.00, 0.50, 1950),# choir girls singing
    ('s7', 'PlayInTheSno.mpeg', 329.0, 14.8, 16.2, 1.00, 1.03, 0.55, 1945),# children pull sleds up a hill
    ('s8', 'OnGuard1956.mp4', 277.4, 16.2, 19.6, 1.00, 1.06, 0.50, 1956),  # operator at his console in the dark
    ('s9', 'OnGuard1956.mp4', 271.8, 19.6, 24.4, 1.00, 1.00, 0.50, 1956),  # the round scope; A3 lights up in it
]
# Scope disc in the 640 x 480 source frame of s9: centre and radii.
SCOPE = dict(cx=294, cy=242, rx=206, ry=218)

TEXTS = [
    (0.9, 5.9, ['Kedysi sa aj Vianoce', 'chystali ručne.']),
    (6.8, 11.0, ['Každý darček', 'prešiel inou cestou.']),
    (11.6, 15.9, ['A každý rok sa', 'na niečo zabudlo.']),
    (16.6, 19.4, ['Tento rok to bolo inak.']),
]

INK, PAPER, CAP = (0x17, 0x12, 0x1D), (0xF6, 0xF0, 0xEA), 0.86
GRADE = ('normalize=smoothing=20:independence=0:strength=0.6,format=gray,'
         "curves=all='0/0.03 0.25/0.14 0.5/0.38 0.8/0.72 1/0.92',format=rgb24,lutrgb="
         + ':'.join(f"{c}='{lo}+({hi}-{lo})*{CAP}*val/255'" for c, lo, hi in zip('rgb', INK, PAPER)))


def sh(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode:
        raise SystemExit(' '.join(cmd[:4]) + ' failed:\n' + r.stderr[-1500:])


def prep():
    for i, src, tin, a, b, *_ in SHOTS:
        out = os.path.join(WORK, 'zabery', i)
        os.makedirs(out, exist_ok=True)
        for f in os.listdir(out):
            os.remove(os.path.join(out, f))
        sh(['ffmpeg', '-v', 'error', '-ss', f'{tin:.3f}', '-t', f'{b - a + 2 / FPS:.3f}', '-i', os.path.join(RAW, src),
            '-vf', f'fps={FPS},scale=1920:1440:flags=lanczos,{GRADE}', '-q:v', '2', os.path.join(out, '%04d.jpg')])
        print(i, len(os.listdir(out)), 'frames')
    d = dict(fps=FPS, dur=END, a3From=A3_FROM, a3At=A3_AT, scope=SCOPE,
             shots=[dict(id=i, start=a, end=b, z0=z0, z1=z1, fy=fy, year=y, frames=len(os.listdir(os.path.join(WORK, 'zabery', i))))
                    for i, _, _, a, b, z0, z1, fy, y in SHOTS],
             texts=[dict(start=a, end=b, lines=l) for a, b, l in TEXTS])
    json.dump(d, open(os.path.join(WORK, 'strih.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def mux():
    os.makedirs(DIST, exist_ok=True)
    # Music starts with the film, fades out over the last 2 s, loudness to -16 LUFS like the A3 film.
    sh(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(WORK, 'obraz.mp4'), '-i', os.path.join(HERE, 'zvuk', 'hudba_vianoce.mp3'),
        '-filter_complex', f'[1:a]atrim=0:{END},afade=t=in:d=0.4,afade=t=out:st={END - 2}:d=2,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000[a]',
        '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart',
        os.path.join(DIST, 'show-cas3.mp4')])
    print('dist/show-cas3.mp4')


if __name__ == '__main__':
    {'prep': prep, 'mux': mux}[sys.argv[1]]()
