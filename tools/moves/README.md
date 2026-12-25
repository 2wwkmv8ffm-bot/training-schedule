# 드릴·보강 가이드 동작 영상 만드는 도구

앱은 이 폴더를 쓰지 않아요. `moves/` 안의 영상·그림을 다시 만들거나 동작을 고칠 때만 필요해요.

## 출처
사람 모양은 MakeHuman 프로젝트의 CC0 1.0(공개) 자산 — 기본 몸 메시·체형 조절값·뼈대·가중치 — 만 써요. 프로그램 코드(AGPL)는 쓰지 않아요. 근육 무늬·자세·소품은 여기 있는 코드가 직접 만들어요.

## 준비
1. `python3 -m venv v && v/bin/pip install bpy numpy scipy pillow` (bpy = 블렌더), `ffmpeg`
2. `mh/` 폴더에 `makehumancommunity/makehuman`의 `makehuman/data` 자산을 받아요 (이 폴더 안 `mh/makehuman/data/`)
3. `mkdir -p o fr outm`

## 순서
- `moves_*.py` 동작 하나 = 함수 하나. `t`(0~1)를 받아 그 순간의 자세를 돌려줘요
  - `moves_str` 맨몸 · `moves_cir` 서킷 · `moves_run` 달리기 · `moves_bike` 자전거 · `moves_swim` 수영 · `moves_roll` 폼롤러(롤러를 따라 몸이 미끄러지게 맞춤) · `moves_warm` 체조(이름이 `w`로 시작)
- 미리 보기: `bash prev.sh 이름 0.1,0.5 squat lunge` → `o/이름.png`
- 폼롤러가 살을 뚫거나 뜨는지 확인: `v/bin/python chkroll.py`
- 튀는 곳 확인: `v/bin/python smooth.py 0` 과 `smooth.py 1`
- 본 그림: `v/bin/python final.py i 4` (i = 0~3을 동시에, 뒤에 `키,키`를 붙이면 그것만, 고친 동작은 앞에 `AGAIN=1`. 손이 한 칸에 10cm 넘게 가는 빠른 동작은 `FAST`·`RUN40`에 넣어 번지지 않게) → `fr/키/*.png`
- 영상·그림: `v/bin/python enc.py ../../moves squat lunge`
- 이음매·규격 확인: `v/bin/python seam.py 폴더` (안 적으면 `outm/`)
- 끝나면 drills.js의 `MV` 숫자를 올려요

파일: `body.py` 몸·뼈대 · `muscle.py` 근육 무늬 · `scene.py` 조명·재질·렌더 · `pose.py` 자세(IK) · `propset.py` 소품·물 · `run.py` 공통 실행
