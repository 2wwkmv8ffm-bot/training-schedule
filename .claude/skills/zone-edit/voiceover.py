#!/usr/bin/env python3
"""대본 -> AI 목소리 + 장면 + 자막 릴스.

  python3 voiceover.py 대본.json --out 폴더 [--voice M3] [--speed 1.12] [render 옵션: --title --style --outro ...]
  python3 voiceover.py --samples 폴더            목소리 비교용 파일 만들기

대본.json = {"voice": "M3", "title": "...", "lines": [
   [{"say": "오 킬로부터 뛰면", "show": "5km부터 뛰면", "clip": "영상.mov", "at": 1.0, "y": 0.4, "zoom": 1}, ...],   한 문장 = 조각 목록
 ]}
say: 읽는 말(숫자는 한글로), show: 자막(없으면 say), clip이 없으면 앞 장면을 이어 쓴다.
"""
import argparse, json, os, re, subprocess, sys
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.dont_write_bytecode = True
import edit
from edit import W, H, FPS, run

GAP, LEAD = 0.22, 0.10


def engine():
    os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
    try:
        from supertonic import TTS
    except ImportError:
        sys.exit("pip3 install supertonic 이 필요해요.")
    return TTS(auto_download=True)


def speak(tts, text, voice, speed):
    w, _ = tts.synthesize(text, tts.get_voice_style(voice), total_steps=20, speed=speed, lang="ko")
    w = np.asarray(w, dtype=np.float32).squeeze(); on = np.where(np.abs(w) > 0.012)[0]
    if not len(on): sys.exit(f"소리가 만들어지지 않았어요: {text}")
    p = int(0.04 * tts.sample_rate); return w[max(0, on[0] - p):on[-1] + p]


def samples(out):
    import soundfile as sf
    tts = engine(); out = Path(out); out.mkdir(parents=True, exist_ok=True); sr = tts.sample_rate; parts = []
    for i, v in enumerate(tts.voice_style_names, 1):
        num = "일 이 삼 사 오 육 칠 팔 구 십".split()[i - 1]
        parts += [speak(tts, f"{num} 번 목소리입니다. 매일 뛰는데 기록이 안 줄어든다면, 계획이 틀린 겁니다.", v, 1.1), np.zeros(int(sr * .7), np.float32)]
        print(f"{i}번 = {v}")
    sf.write(out / "voices.wav", np.concatenate(parts), sr); print(out / "voices.wav")


def char_times(model, wav, sr, n):
    """문장 소리에서 n글자 각각의 시각. Whisper 단어 시각을 글자 비율로 옮긴다."""
    import soundfile as sf
    tmp = wav.with_suffix(".tmp.wav"); d = sf.info(str(wav)).duration
    r = model.transcribe(str(wav), language="ko", word_timestamps=True, fp16=False)
    ws = [w for s in r["segments"] for w in s["words"] if re.sub(r"\W", "", w["word"])]
    if not ws: return np.linspace(0, d, n + 1)
    xs, ts, c = [0], [ws[0]["start"]], 0
    for w in ws:
        k = len(re.sub(r"\W", "", w["word"])); ts.append(max(ts[-1], w["start"])); xs.append(c + 1e-6); c += k; xs.append(c); ts.append(max(ts[-1], w["end"]))
    return np.interp(np.linspace(0, 1, n + 1), np.array(xs) / c, ts)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("script", nargs="?"); ap.add_argument("--samples"); ap.add_argument("--out"); ap.add_argument("--voice"); ap.add_argument("--speed", type=float, default=1.12)
    ap.add_argument("--align", default="small"); ap.add_argument("--title"); ap.add_argument("--style", choices=edit.STYLES, default="zone"); ap.add_argument("--outro", action="store_true")
    ap.add_argument("--crf", type=int, default=16); ap.add_argument("--preset", default="medium")
    a = ap.parse_args()
    if a.samples: return samples(a.samples)
    if not a.script or not a.out: ap.error("대본과 --out 이 필요해요")
    import soundfile as sf, whisper
    sc = json.loads(Path(a.script).read_text()); base = Path(a.script).resolve().parent; out = Path(a.out).resolve(); out.mkdir(parents=True, exist_ok=True)
    voice = a.voice or sc.get("voice", "M3"); tts = engine(); sr = tts.sample_rate; al = whisper.load_model(a.align)
    track = [np.zeros(int(LEAD * sr), np.float32)]; t = LEAD; lines, shots = [], []
    for si, sent in enumerate(sc["lines"]):
        say = " ".join(p["say"].strip() for p in sent); w = speak(tts, say, voice, a.speed); f = out / f"s{si:02d}.wav"; sf.write(f, w, sr)
        cl = lambda s: re.sub(r"\W", "", s); ct = char_times(al, f, sr, len(cl(say))); c = 0; dur = len(w) / sr
        for pi, p in enumerate(sent):
            k = len(cl(p["say"])); x, y = t + ct[c], t + ct[c + k]; show = p.get("show", p["say"]).split(); m = sum(map(len, show)); acc = 0; ws = []
            for tok in show:
                ws.append(dict(t=tok, s=round(x + (y - x) * acc / m, 3), e=round(x + (y - x) * (acc + len(tok)) / m, 3), p=1)); acc += len(tok)
            lines.append(dict(id=len(lines) + 1, words=ws, cut=False))
            if "clip" in p: shots.append((0 if not shots else (t if pi == 0 else x), p))
            c += k
        track += [w, np.zeros(int(GAP * sr), np.float32)]; t += dur + GAP
    if not shots: sys.exit("첫 조각에 clip이 필요해요.")
    total = t + 0.35; track.append(np.zeros(int(0.35 * sr), np.float32)); sf.write(out / "voice.wav", np.concatenate(track), sr)
    ins, fc = [], []; cuts = [round(s[0] * FPS) for s in shots] + [round(total * FPS)]
    for i, (_, p) in enumerate(shots):
        n = cuts[i + 1] - cuts[i]; src = (base / p["clip"]).resolve(); z = p.get("zoom", 1); inf = edit.probe_video(src); ins += ["-ss", p.get("at", 0), "-t", n / FPS + .3, "-i", src]
        hdr = "zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p," if inf["hdr"] else ""
        fc.append(f"[{i}:v]{hdr}fps={FPS},scale={round(W*z/2)*2}:{round(H*z/2)*2}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}:(iw-{W})*{p.get('x', .5)}:(ih-{H})*{p.get('y', .5)},"
                  f"eq=contrast=1.05:saturation=1.1,setsar=1,format=yuv420p,tpad=stop_mode=clone:stop_duration=5,trim=end_frame={n},setpts=PTS-STARTPTS[v{i}]")
    fc.append("".join(f"[v{i}]" for i in range(len(shots))) + f"concat=n={len(shots)}:v=1:a=0[v]")
    run(["ffmpeg", "-y", "-loglevel", "error", *ins, "-i", out / "voice.wav", "-filter_complex", ";".join(fc), "-map", "[v]", "-map", f"{len(shots)}:a",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", 12, "-c:a", "aac", "-b:a", "256k", "-shortest", out / "base.mp4"])
    edit.save(out, dict(source=str(out / "base.mp4"), info=edit.probe(out / "base.mp4"), gap=99, whole=True, lines=lines))
    edit.render(argparse.Namespace(folder=out, title=a.title or sc.get("title"), style=a.style, focus=.5, no_zoom=True, outro=a.outro, crf=a.crf, preset=a.preset, note="AI 음성"))


if __name__ == "__main__":
    main()
