#!/usr/bin/env python3
"""대본 -> AI 목소리 + 장면 + 자막 릴스.

  python3 voiceover.py 대본.json --out 폴더 [--voice 남자|남자활기|여자] [--speed 1.0] [--title --style --outro]

대본.json = {"voice": "남자", "title": "...", "lines": [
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

# 한국어 원어민 목소리. 여자(소희)는 고정 목소리, 남자는 설명으로 만든 목소리라 대본 전체를 한 번에 읽힌다.
VOICES = {
    "남자": ("Base", "namja.wav"),       # 사용자가 고른 목소리. 우리가 만든 AI 목소리 견본을 본떠 늘 같은 목소리를 낸다
    "남자활기": ("VoiceDesign", "20대 후반 한국인 남성. 서울 표준어 원어민 억양. 밝고 에너지 있는 운동 유튜버처럼 친근하고 자연스러운 말투, 조금 빠른 속도."),
    "여자": ("CustomVoice", "유튜브 나레이션처럼 또렷하고 밝고 자신감 있게, 자연스러운 한국어 표준어로 말해 주세요."),
}


def pitch(y, sr):
    import librosa
    f = librosa.pyin(y, fmin=65, fmax=350, sr=sr)[0]; f = f[~np.isnan(f)]
    return float(np.median(f)) if len(f) else 0.0


def speak_same(m, sents, ref, seed, takes=4):
    """문장마다 견본 목소리를 다시 기준으로 잡아 여러 번 읽히고, 견본과 가장 같은 것만 이어 붙인다.
    긴 대본을 한 번에 읽히면 중간부터 다른 사람 목소리로 변한다(실제로 있었던 문제)."""
    import librosa, torch
    SR = 24000; rt = ref.with_suffix(".txt").read_text().strip(); ry = librosa.load(ref, sr=SR)[0]
    emb = lambda y: (lambda e: e / e.norm())(m.model.extract_speaker_embedding(audio=y.astype(np.float32), sr=SR).float().flatten())
    R, P = emb(ry), pitch(ry, SR); prompt = m.create_voice_clone_prompt(ref_audio=str(ref), ref_text=rt)
    rate = len(re.sub(r"\W", "", rt)) / (len(ry) / SR); best = [None] * len(sents)
    for k in range(takes):
        todo = [i for i, b in enumerate(best) if b is None or b[0] > 1.6]
        if not todo: break
        torch.manual_seed(seed + k)
        for i in todo:
            o, sr = m.generate_voice_clone(text=sents[i], language="Korean", voice_clone_prompt=prompt)
            y = librosa.effects.trim(np.asarray(o[0], np.float32), top_db=38)[0]; h = len(y) // 2
            st = [abs(12 * np.log2(max(pitch(q, SR), 40) / P)) for q in (y, y[:h], y[h:])]          # 전체, 앞, 뒤 높이 차이(반음)
            sp = len(re.sub(r"\W", "", sents[i])) / (len(y) / SR) / rate
            cost = st[0] + 0.3 * max(st[1:]) + 40 * max(0, 0.985 - float(emb(y) @ R)) + 4 * max(0, abs(np.log(sp)) - 0.35)
            if best[i] is None or cost < best[i][0]: best[i] = (cost, y, st[0])
            print(f"문장 {i + 1} 시도 {k + 1}: 높이 차이 {st[0]:.1f}반음, 점수 {cost:.1f}", flush=True)
    lv = float(np.sqrt(np.mean(ry ** 2))); rng = np.random.default_rng(seed); out = []
    for _, y, _ in best:
        out += [y * lv / max(1e-4, float(np.sqrt(np.mean(y ** 2)))), np.zeros(int(SR * rng.uniform(.26, .46)), np.float32)]
    print(f"목소리 높이 차이 최대 {max(b[2] for b in best):.1f}반음 (3 넘으면 다른 사람처럼 들린다)")
    return np.concatenate(out), SR


def speak(sents, voice, wav, seed=7):
    text = " ".join(sents)
    os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
    try:
        import torch
        from qwen_tts import Qwen3TTSModel
    except ImportError:
        sys.exit("qwen-tts 가 필요해요: python3 -m venv --system-site-packages ~/.zone-tts && ~/.zone-tts/bin/pip install qwen-tts, 그다음 ~/.zone-tts/bin/python 으로 실행하세요.")
    import soundfile as sf
    kind, how = VOICES[voice]; root = os.environ.get("ZONE_TTS_MODELS", "Qwen/Qwen3-TTS-12Hz-1.7B-")
    m = Qwen3TTSModel.from_pretrained(root + kind, device_map="cpu", dtype=torch.bfloat16); torch.manual_seed(seed)
    if kind == "Base":
        w, sr = speak_same(m, sents, Path(__file__).resolve().parent / "voices" / how, seed)
        return sf.write(wav, w, sr)
    if kind == "CustomVoice": w, sr = m.generate_custom_voice(text=text, language="Korean", speaker="Sohee", instruct=how)
    else: w, sr = m.generate_voice_design(text=text, language="Korean", instruct=how)
    sf.write(wav, np.asarray(w[0], dtype=np.float32), sr)


def char_times(model, wav, text):
    """대본 글자마다 시작 시각. 받아쓴 글자와 대본 글자를 맞춰 보고, 안 맞는 글자는 앞뒤로 채운다."""
    import difflib
    r = model.transcribe(str(wav), language="ko", word_timestamps=True, fp16=False)
    heard, tm, ends = "", [], []
    for g in r["segments"]:
        for w in g["words"]:
            k = re.sub(r"\W", "", w["word"])
            for i, ch in enumerate(k):
                heard += ch; tm.append(w["start"] + (w["end"] - w["start"]) * i / len(k)); ends.append(w["start"] + (w["end"] - w["start"]) * (i + 1) / len(k))
    n = len(text); xs, a, b = [], [], []
    for bl in difflib.SequenceMatcher(None, text, heard, autojunk=False).get_matching_blocks():
        for i in range(bl.size): xs.append(bl.a + i); a.append(tm[bl.b + i]); b.append(ends[bl.b + i])
    print(f"대본과 읽은 말 일치: {len(xs) / n:.0%}  |  {r['text'].strip()}")
    if len(xs) < n * 0.8: sys.exit("대본과 다르게 읽었어요. --seed 를 바꿔서 다시 해 보세요.")
    ix = np.arange(n); return np.interp(ix, xs, a), np.interp(ix, xs, b)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("script"); ap.add_argument("--out", required=True); ap.add_argument("--voice", choices=VOICES); ap.add_argument("--speed", type=float, default=1.0)
    ap.add_argument("--seed", type=int, default=7); ap.add_argument("--align", default="turbo"); ap.add_argument("--redo-video", action="store_true", help="목소리는 그대로 두고 화면만 다시"); ap.add_argument("--title"); ap.add_argument("--style", choices=edit.STYLES, default="zone"); ap.add_argument("--outro", action="store_true")
    ap.add_argument("--crf", type=int, default=16); ap.add_argument("--preset", default="medium")
    a = ap.parse_args()
    import whisper
    sc = json.loads(Path(a.script).read_text()); base = Path(a.script).resolve().parent; out = Path(a.out).resolve(); out.mkdir(parents=True, exist_ok=True)
    voice = a.voice or sc.get("voice", "남자"); cl = lambda x: re.sub(r"\W", "", x); raw, wav = out / "raw.wav", out / "voice.wav"
    say = " ".join(p["say"].strip() for sent in sc["lines"] for p in sent)
    if not (a.redo_video and raw.exists()): speak([" ".join(p["say"].strip() for p in sent) for sent in sc["lines"]], voice, raw, a.seed)
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af", f"silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08:stop_periods=-1:stop_duration=0.5:stop_threshold=-42dB:stop_silence=0.42,atempo={a.speed},apad=pad_dur=0.4", "-ar", 48000, wav])
    st, en = char_times(whisper.load_model(a.align), wav, cl(say)); c = 0; lines, shots = [], []
    for sent in sc["lines"]:
        for p in sent:
            k = len(cl(p["say"])); x, y = float(st[c]), float(en[c + k - 1]); show = p.get("show", p["say"]).split(); m = sum(map(len, show)); acc = 0; ws = []
            for tok in show:
                q0, q1 = c + int(k * acc / m), c + max(int(k * (acc + len(tok)) / m) - 1, int(k * acc / m))
                ws.append(dict(t=tok, s=round(float(st[q0]), 3), e=round(max(float(en[q1]), float(st[q0]) + .05), 3), p=1)); acc += len(tok)
            lines.append(dict(id=len(lines) + 1, words=ws, cut=False))
            if "clip" in p: shots.append((0 if not shots else max(0, x - 0.05), p))
            c += k
    if not shots: sys.exit("첫 조각에 clip이 필요해요.")
    end = min(edit.length(wav), float(en[-1]) + 0.12); total = end + 0.4     # 마지막 말 뒤에 붙는 잡소리 자르기
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af", f"atrim=0:{end:.3f},afade=t=out:st={end - .06:.3f}:d=0.06,apad=pad_dur=0.4", "-t", total, out / "voice_end.wav"])
    ins, fc = [], []; cuts = [round(s[0] * FPS) for s in shots] + [round(total * FPS)]
    for i, (_, p) in enumerate(shots):
        n = cuts[i + 1] - cuts[i]; src = (base / p["clip"]).resolve(); z = p.get("zoom", 1); inf = edit.probe_video(src); ins += ["-ss", p.get("at", 0), "-t", n / FPS + .3, "-i", src]
        hdr = "zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p," if inf["hdr"] else ""
        fc.append(f"[{i}:v]{hdr}fps={FPS},scale={round(W*z/2)*2}:{round(H*z/2)*2}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}:(iw-{W})*{p.get('x', .5)}:(ih-{H})*{p.get('y', .5)},"
                  f"eq=contrast=1.05:saturation=1.1,setsar=1,format=yuv420p,tpad=stop_mode=clone:stop_duration=5,trim=end_frame={n},setpts=PTS-STARTPTS[v{i}]")
    fc.append("".join(f"[v{i}]" for i in range(len(shots))) + f"concat=n={len(shots)}:v=1:a=0[v]")
    run(["ffmpeg", "-y", "-loglevel", "error", *ins, "-i", out / "voice_end.wav", "-filter_complex", ";".join(fc), "-map", "[v]", "-map", f"{len(shots)}:a",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", 12, "-c:a", "aac", "-b:a", "256k", "-shortest", out / "base.mp4"])
    edit.save(out, dict(source=str(out / "base.mp4"), info=edit.probe(out / "base.mp4"), gap=99, whole=True, lines=lines))
    edit.render(argparse.Namespace(folder=out, title=a.title or sc.get("title"), style=a.style, focus=.5, no_zoom=True, outro=a.outro, crf=a.crf, preset=a.preset, note="AI 음성"))


if __name__ == "__main__":
    main()
