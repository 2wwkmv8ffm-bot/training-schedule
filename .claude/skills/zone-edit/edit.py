#!/usr/bin/env python3
"""말하는 영상 자동 편집: 쉬는 구간 자르기 + 한국어 단어 자막 + 제목 박스 + 9:16.

  python3 edit.py analyze 영상 [--out 폴더] [--model turbo] [--lang ko] [--gap 0.35] [--prompt "용어, 용어"]
      -> 폴더/project.json (사람이나 Claude가 고칠 수 있는 자막과 컷)
  python3 edit.py render 폴더 [--title "줄1|*강조* 줄2"] [--style zone|clean] [--focus 0.5] [--no-zoom] [--outro]
      -> 폴더/final.mp4
  python3 edit.py show 폴더          자막을 번호와 함께 출력
"""
import argparse, json, os, re, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
FONT = HERE / "fonts" / "BlackHanSans-Regular.ttf"
W, H, FPS = 1080, 1920, 30
PAD_IN, PAD_OUT = 0.08, 0.14          # 말 앞뒤로 남기는 여유(초)
STYLES = {                             # 글자색, 강조색, 외곽선
    "zone": dict(size=92, hi="#4D94FF", y=1240),
    "clean": dict(size=76, hi="#FFFFFF", y=1280),
}


def run(cmd, **kw):
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, **kw)
    if r.returncode:
        sys.exit(f"실패: {' '.join(map(str, cmd))[:300]}\n{r.stderr[-1500:]}")
    return r


def probe_video(path):
    return probe(path, need_audio=False)


def probe(path, need_audio=True):
    d = json.loads(run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path]).stdout)
    v = next((s for s in d["streams"] if s["codec_type"] == "video"), None)
    if not v:
        sys.exit("영상이 들어 있지 않은 파일이에요.")
    if need_audio and not any(s["codec_type"] == "audio" for s in d["streams"]):
        sys.exit("소리가 없는 영상이라 자막을 만들 수 없어요.")
    w, h = int(v["width"]), int(v["height"])
    rot = next((abs(int(float(s["rotation"]))) for s in v.get("side_data_list", []) if "rotation" in s), 0)
    if rot in (90, 270):
        w, h = h, w
    hdr = v.get("color_transfer") in ("arib-std-b67", "smpte2084") and "10" in v.get("pix_fmt", "")
    return dict(w=w, h=h, dur=float(d["format"]["duration"]), hdr=hdr)


def length(path):
    return float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]).stdout)


def silences(path, db, min_len):
    err = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-vn", "-af",
                          f"silencedetect=noise={db}dB:d={min_len}", "-f", "null", "-"], capture_output=True, text=True).stderr
    s = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", err)]
    e = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    return [(max(0, a), e[i] if i < len(e) else 1e9) for i, a in enumerate(s)]


def noise_floor(path):
    """평균 음량보다 충분히 작은 소리만 '쉼'으로 본다."""
    err = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-vn", "-af", "volumedetect", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    m = re.search(r"mean_volume: (-?[\d.]+)", err)
    return max(-50, min(-26, (float(m.group(1)) if m else -24) - 12))


def keep_ranges(words, sil, dur, gap):
    """단어 시각과 실제 무음을 함께 봐서 남길 구간을 정한다. 말소리는 절대 자르지 않는다."""
    out = []
    for w in words:
        a, b = w["s"], w["e"]
        for x, y in sil:                       # Whisper가 쉼까지 단어 길이에 넣은 경우 줄이기
            if x <= a < y < b: a = y
            if a < x < b <= y: b = x
        w["s"], w["e"] = round(a, 3), round(max(b, a + 0.05), 3)
        a, b = max(0, a - PAD_IN), min(dur, w["e"] + PAD_OUT)
        if out and a - out[-1][1] < max(0.05, gap - PAD_IN - PAD_OUT):
            out[-1][1] = max(out[-1][1], b)
        else:
            out.append([a, b])
    return [[round(a, 3), round(b, 3)] for a, b in out]


def lines_of(words, max_chars=12, max_gap=0.45):
    """짧은 자막 한 줄씩으로 묶기: 글자 수, 문장 끝, 쉼 기준."""
    lines, cur = [], []
    for w in words:
        n = sum(len(x["t"]) + 1 for x in cur) + len(w["t"])
        if cur and (n > max_chars or w["s"] - cur[-1]["e"] > max_gap or cur[-1]["t"][-1] in ".?!,"):
            lines.append(cur); cur = []
        cur.append(w)
    if cur:
        lines.append(cur)
    return [dict(id=i + 1, words=l, cut=False) for i, l in enumerate(lines)]


def analyze(a):
    src = Path(a.video).resolve()
    if not src.exists():
        sys.exit(f"파일이 없어요: {src}")
    out = Path(a.out or f"zone-edit-{src.stem}").resolve(); out.mkdir(parents=True, exist_ok=True)
    info = probe(src)
    wav = out / "voice.wav"
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-vn", "-ac", 1, "-ar", 16000, "-af", "highpass=f=80", wav])
    import whisper
    m = whisper.load_model(a.model)
    r = m.transcribe(str(wav), language=a.lang, word_timestamps=True, fp16=False, condition_on_previous_text=False,
                     initial_prompt=a.prompt, hallucination_silence_threshold=2.0)
    words = [dict(t=w["word"].strip(), s=float(w["start"]), e=float(w["end"]), p=round(float(w["probability"]), 2))
             for s in r["segments"] if s["no_speech_prob"] < 0.8 for w in s.get("words", []) if w["word"].strip()]
    if not words:
        sys.exit("말소리를 찾지 못했어요. 음악만 있는 영상이면 이 스킬 대신 marketing/instagram/tools 를 쓰세요.")
    sil = silences(wav, noise_floor(wav), 0.18)
    quiet = lambda w: sum(max(0, min(w["e"], y) - max(w["s"], x)) for x, y in sil) / max(0.01, w["e"] - w["s"])
    words = [w for w in words if quiet(w) < 0.85]        # 조용한 곳에서 지어낸 말 버리기
    if not words:
        sys.exit("말소리를 찾지 못했어요.")
    keep_ranges(words, sil, info["dur"], a.gap)          # 단어 시각 다듬기
    proj = dict(source=str(src), info=info, gap=a.gap, lines=lines_of(words))
    save(out, proj); show(out)
    ks = keep_ranges(words, [], info["dur"], a.gap); left = sum(b - x for x, b in ks)
    print(f"\n원본 {info['dur']:.1f}초 -> 편집 후 {left:.1f}초 (컷 {len(ks)}개)\n작업 폴더: {out}")


def save(out, proj):
    (Path(out) / "project.json").write_text(json.dumps(proj, ensure_ascii=False, indent=1))


def load(out):
    return json.loads((Path(out) / "project.json").read_text())


def show(out):
    for l in load(out)["lines"]:
        low = " (확인)" if min(w["p"] for w in l["words"]) < 0.5 else ""
        print(f"{l['id']:>3} {'[삭제] ' if l.get('cut') else ''}{l['words'][0]['s']:6.2f}s  {' '.join(w['t'] for w in l['words'])}{low}")


def rounded_title(spec, path):
    """'줄1|*강조* 줄2' -> 검은 둥근 상자 제목 PNG"""
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(im); y = 260
    for line in spec.split("|"):
        parts = [(p.strip("*"), p.startswith("*")) for p in re.split(r"(\*[^*]+\*)", line.strip()) if p]
        size = 96
        while True:
            f = ImageFont.truetype(str(FONT), size); tw = sum(d.textlength(t, font=f) for t, _ in parts)
            if tw <= 860 or size <= 44: break
            size -= 2
        x = (W - tw) / 2; top, bot = f.getbbox("가힣A")[1], f.getbbox("가힣A")[3]
        d.rounded_rectangle([x - 32, y, x + tw + 32, y + bot - top + 40], 24, fill=(0, 0, 0, 235))
        for t, hi in parts:
            d.text((x, y + 20 - top), t, font=f, fill="#FFE14D" if hi else "white"); x += d.textlength(t, font=f)
        y += bot - top + 50
    im.save(path)


def ass_time(t):
    t = max(0, t); cs = round(t * 100); return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"


def ass_color(hexa):
    return f"&H00{hexa[5:7]}{hexa[3:5]}{hexa[1:3]}&".upper()


def captions(lines, tmap, style, path, note=None, total=0):
    s = STYLES[style]
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name,Fontname,Fontsize,PrimaryColour,OutlineColour,BackColour,Bold,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding
Style: C,Black Han Sans,{s['size']},&H00FFFFFF,&H00000000,&H80000000,0,1,7,2,5,60,60,0,1

[Events]
Format: Layer,Start,End,Style,Text
"""
    ev = []
    if note:                                              # 작은 안내 글자 (예: AI 음성)
        ev.append(f"Dialogue: 0,{ass_time(0)},{ass_time(total)},C,{{\\an7\\pos(48,1392)\\fs34\\bord3\\shad0\\alpha&H30&}}{note}")
    for i, l in enumerate(lines):
        ws = l["words"]; esc = [re.sub(r"[{}\\]", "", w["t"]).rstrip(".,") for w in ws]
        nxt = tmap(lines[i + 1]["words"][0]["s"]) if i + 1 < len(lines) else 1e9
        end = min(tmap(ws[-1]["e"]) + 0.35, nxt)
        size = min(s["size"], int(s["size"] * 13 / max(13, len(" ".join(esc)))))
        for k, w in enumerate(ws):
            a = tmap(w["s"]); b = tmap(ws[k + 1]["s"]) if k + 1 < len(ws) else end
            if b - a < 0.02: continue
            txt = " ".join(f"{{\\c{ass_color(s['hi'])}}}{t}{{\\c&H00FFFFFF&}}" if j == k else t for j, t in enumerate(esc))
            pop = "\\fscx82\\fscy82\\t(0,90,\\fscx100\\fscy100)" if k == 0 else ""
            ev.append(f"Dialogue: 0,{ass_time(a)},{ass_time(b)},C,{{\\pos({W // 2},{s['y']})\\fs{size}{pop}}}{txt}")
    Path(path).write_text(head + "\n".join(ev) + "\n")


def retext(l):
    """줄에 "text"가 있으면 그 문장으로 바꾸고, 단어 시각은 글자 수에 맞춰 나눈다."""
    new = str(l.get("text") or "").split()
    if new:
        x, y = l["words"][0]["s"], l["words"][-1]["e"]; n = sum(map(len, new)); acc = 0; ws = []
        for t in new:
            ws.append(dict(t=t, s=x + (y - x) * acc / n, e=x + (y - x) * (acc + len(t)) / n, p=1)); acc += len(t)
        l["words"] = ws


def render(a):
    out = Path(a.folder).resolve(); pr = load(out); info = pr["info"]
    for l in pr["lines"]: retext(l)
    lines = [l for l in pr["lines"] if not l.get("cut")]
    if not lines:
        sys.exit("남은 자막이 없어요.")
    ks = []                                              # 삭제한 줄을 건너뛰며 남길 구간 계산
    allw = [(w, bool(l.get("cut"))) for l in pr["lines"] for w in l["words"]]
    for i, (w, cut) in enumerate(allw):
        if cut: continue
        lo = allw[i - 1][0]["e"] if i and allw[i - 1][1] else 0
        hi = allw[i + 1][0]["s"] if i + 1 < len(allw) and allw[i + 1][1] else info["dur"]
        x, y = max(lo, w["s"] - PAD_IN), min(hi, w["e"] + PAD_OUT)
        joined = ks and not (i and allw[i - 1][1]) and x - ks[-1][1] < max(0.05, pr["gap"] - PAD_IN - PAD_OUT)
        if joined: ks[-1][1] = max(ks[-1][1], y)
        else: ks.append([max(x, ks[-1][1]) if ks else x, y])
    if pr.get("whole"): ks = [[0, info["dur"]]]            # AI 목소리 영상은 자르지 않는다
    ks = [[round(x * FPS) / FPS, round(y * FPS) / FPS] for x, y in ks]
    ks = [k for k in ks if k[1] - k[0] >= 2 / FPS]

    def tmap(t):
        acc = 0
        for x, y in ks:
            if t < x: return acc
            if t <= y: return acc + t - x
            acc += y - x
        return acc
    total = sum(y - x for x, y in ks)
    captions(lines, tmap, a.style, out / "captions.ass", getattr(a, "note", None), total)

    pre = ("zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,"
           if info["hdr"] else "")
    fc = []; n = len(ks)
    fc.append(f"[0:v]{pre}fps={FPS},split={n}" + "".join(f"[s{i}]" for i in range(n)))
    fc.append(f"[0:a]aresample=48000,asplit={n}" + "".join(f"[t{i}]" for i in range(n)))
    for i, (x, y) in enumerate(ks):
        z = 1.09 if (i % 2 and not a.no_zoom) else 1.0    # 컷마다 번갈아 살짝 당겨서 끊김을 자연스럽게
        w, h = round(W * z / 2) * 2, round(H * z / 2) * 2
        fc.append(f"[s{i}]trim={x:.4f}:{y:.4f},setpts=PTS-STARTPTS,scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos,"
                  f"crop={W}:{H}:(iw-{W})*{a.focus}:(ih-{H})*0.4,setsar=1,format=yuv420p[v{i}]")
        d = y - x
        fc.append(f"[t{i}]atrim={x:.4f}:{y:.4f},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st={max(0, d - .012):.4f}:d=0.012[a{i}]")
    fc.append("".join(f"[v{i}][a{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=1[cv][ca]")
    esc = lambda p: str(p).replace("\\", "/").replace(":", "\\:").replace("'", "\\'")
    inputs = ["-i", pr["source"]]; last = "cv"; idx = 1
    if a.title:
        rounded_title(a.title, out / "title.png"); inputs += ["-i", out / "title.png"]
        fc.append(f"[cv][{idx}:v]overlay=0:0:format=auto[tv]"); last = "tv"; idx += 1
    fc.append(f"[{last}]ass=filename='{esc(out / 'captions.ass')}':fontsdir='{esc(HERE / 'fonts')}'[main]")
    fc.append("[ca]highpass=f=80,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[mainA]")
    vlab, alab = "main", "mainA"
    if a.outro:
        frames = sorted((HERE.parents[2] / "marketing/instagram/tools/outro").glob("o*.png"))
        if not frames:
            sys.exit("앱 엔딩 이미지를 찾지 못했어요: marketing/instagram/tools/outro")
        for f in frames: inputs += ["-loop", 1, "-t", 1.8, "-i", f]
        for j in range(len(frames)): fc.append(f"[{idx + j}:v]fps={FPS},scale={W}:{H},setsar=1,format=yuv420p[o{j}]")
        fc.append("[main]" + "".join(f"[o{j}]" for j in range(len(frames))) + f"concat=n={len(frames) + 1}:v=1:a=0[ov]")
        fc.append(f"[mainA]apad=pad_dur={1.8 * len(frames)}[oa]"); vlab, alab = "ov", "oa"
        total += 1.8 * len(frames)
    (out / "graph.txt").write_text(";\n".join(fc))
    final = out / "final.mp4"
    run(["ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex_script", out / "graph.txt", "-map", f"[{vlab}]", "-map", f"[{alab}]",
         "-c:v", "libx264", "-preset", a.preset, "-crf", a.crf, "-profile:v", "high", "-pix_fmt", "yuv420p", "-colorspace", "bt709",
         "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "192k", "-t", f"{total:.3f}", "-movflags", "+faststart", final])
    print(f"완성: {final}\n길이 {total:.1f}초 (원본 {info['dur']:.1f}초), 컷 {n}개, 자막 {len(lines)}줄")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("analyze"); p.add_argument("video"); p.add_argument("--out"); p.add_argument("--model", default="turbo")
    p.add_argument("--lang", default="ko"); p.add_argument("--gap", type=float, default=0.35)
    p.add_argument("--prompt", default="철인3종, 러닝, 자유형, 케이던스, 역치, 템포, 보강운동, 브릭, ZONE 앱, 유챌린지.")
    p = sp.add_parser("render"); p.add_argument("folder"); p.add_argument("--title"); p.add_argument("--style", choices=STYLES, default="zone")
    p.add_argument("--focus", type=float, default=0.5); p.add_argument("--no-zoom", action="store_true"); p.add_argument("--outro", action="store_true")
    p.add_argument("--crf", type=int, default=16); p.add_argument("--preset", default="medium"); p.add_argument("--note")
    p = sp.add_parser("show"); p.add_argument("folder")
    a = ap.parse_args()
    {"analyze": analyze, "render": render, "show": lambda x: show(x.folder)}[a.cmd](a)


if __name__ == "__main__":
    main()
