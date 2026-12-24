// 📖 드릴 가이드 — 수영 6 · 자전거(실내) 5 · 달리기 6. 하는 법(자세)·좋은 점·흔한 실수
(function () {
  const TS = window.TS || (window.TS = {});
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const D = {
    swim: { title: "🏊 수영 드릴", sub: "주마다 하나씩 돌아가며 해요. 워밍업·스컬링 뒤, 50m씩 천천히 — 빨리보다 '정확히'.", list: [
      { mv: "sixkick", name: "6킥 스위치", how: ["옆으로 누운 자세(한 팔은 앞으로 뻗고, 다른 팔은 옆구리)에서 시작", "그 자세로 킥 6번 — 아래쪽 어깨가 물에 잠기고 얼굴은 바닥을 봐요", "스트로크 한 번으로 반대쪽으로 몸을 굴려 다시 옆으로", "다시 킥 6번 → 반복. 숨은 옆으로 누워 있을 때 고개만 살짝 돌려서"],
        good: ["몸통 회전(롤링)과 균형이 좋아져요", "긴 스트로크·글라이딩 감각", "호흡할 때 머리를 들지 않는 습관"], miss: ["옆으로 누울 때 엉덩이가 가라앉음 → 시선은 바닥, 킥은 작고 빠르게", "고개를 들어 숨쉬기 → 귀를 팔에 붙인 채 입만 수면 위로"] },
      { mv: "fingertip", name: "핑거팁 드래그", how: ["평소 자유형처럼 수영", "팔을 앞으로 되돌릴 때(리커버리) 손끝이 수면을 '긁으며' 지나가게", "팔꿈치를 높게 들고, 손은 몸 가까이 지나가요", "손끝이 머리 앞까지 오면 입수"],
        good: ["높은 팔꿈치 리커버리 → 어깨 부담이 줄어요", "팔이 몸 옆으로 크게 도는 습관 교정", "몸통 회전과 같이 쓰는 법을 익혀요"], miss: ["손을 너무 멀리 돌림 → 손이 겨드랑이·귀 옆을 지나가게", "몸이 평평함 → 리커버리 쪽 어깨가 물 밖으로 나올 만큼 회전"] },
      { mv: "tenkick", name: "10/10 킥", how: ["한 팔은 앞으로 뻗고 옆으로 누운 글라이딩 자세", "그 자세로 킥 10번", "스트로크 한 번 하고 반대쪽 글라이딩 자세로", "다시 킥 10번 → 반복 (어려우면 오리발)"],
        good: ["글라이딩 자세에서 균형 잡기", "킥으로 몸을 수평으로 띄우는 힘", "스트로크 후 '쭉 뻗는' 감각"], miss: ["앞으로 뻗은 손이 가라앉거나 위로 올라감 → 어깨 높이, 손바닥은 아래로", "킥이 커서 무릎을 많이 굽힘 → 허벅지부터 작게"] },
      { mv: "fist", name: "피스트(주먹) 수영", how: ["양손을 가볍게 주먹 쥐고 자유형", "손바닥 대신 팔뚝 전체로 물을 뒤로 민다고 생각", "25m 주먹 → 25m 손을 펴고 수영 (차이 느끼기)"],
        good: ["팔뚝으로 물 잡기(EVF·높은 팔꿈치 캐치)", "손을 펴면 물이 '묵직하게' 잡히는 감각", "스트로크가 짧아지는 습관 교정"], miss: ["팔꿈치가 먼저 내려감 → 손목보다 팔꿈치가 높게", "속도가 안 나서 팔을 빨리 돌림 → 천천히 길게"] },
      { mv: "catchup", name: "캐치업", how: ["한 팔을 앞으로 뻗어 두고", "다른 팔이 한 바퀴 돌아와 앞의 손을 '터치'한 뒤에", "앞의 팔이 스트로크 시작", "익숙해지면 손이 반쯤 왔을 때 출발 (3/4 캐치업)"],
        good: ["스트로크 타이밍과 앞에서 '기다리는' 감각", "한 팔씩 정확한 동작 연습", "길고 여유 있는 스트로크"], miss: ["앞 손이 가라앉음 → 앞 손은 어깨 높이에 고정", "몸이 납작해짐 → 스트로크마다 몸통 회전"] },
      { mv: "onearm", name: "한팔 수영", how: ["한 팔만 젓고 다른 팔은 앞으로 뻗거나(쉬움) 옆구리에(어려움)", "숨은 젓는 팔 쪽으로 — 옆구리 팔 버전은 반대쪽으로", "25m 오른팔 → 25m 왼팔"],
        good: ["약한 쪽 팔 찾기·교정", "몸통 회전과 팔의 연결", "호흡 타이밍"], miss: ["몸이 좌우로 꿈틀거림 → 킥을 꾸준히", "젓는 팔이 몸 중앙을 넘어감 → 어깨 너비로 똑바로"] },
    ] },
    bike: { title: "🚴 실내 자전거 드릴", sub: "로라·스마트 트레이너에서 워밍업 뒤에 8분 이내로. 파워보다 '부드러운 페달링'이 목표예요.", list: [
      { mv: "oneleg", name: "한 발 페달링", how: ["가벼운 기어에서 한 발만 클릿을 끼우고(다른 발은 트레이너 뒤 받침에)", "30초 동안 한 발로만 '원'을 그리며 페달", "반대 발 30초 × 3세트"],
        good: ["데드 스팟(12시·6시) 없애기", "양다리 힘 차이 확인", "끌어올리는 근육(햄스트링·장요근) 사용"], miss: ["12시에서 '덜컥' 끊김 → 11시부터 발을 앞으로 미는 느낌", "무거운 기어 → 아주 가볍게"] },
      { mv: "spinup", name: "스핀업", how: ["가벼운 기어", "1분 동안 90 → 110 → 120rpm까지 천천히 올리기", "엉덩이가 안장에서 들썩이기 직전까지만"],
        good: ["빠른 회전에서도 부드러운 페달링", "대회 후반 다리 회전 유지", "근육 피로 대신 심폐로 타는 법"], miss: ["상체가 흔들림 → 손에 힘 빼고 상체 고정", "엉덩이 통통 튐 → 거기서 5rpm 낮추기"] },
      { mv: "lowcad", name: "저케이던스 근력", how: ["무거운 기어로 50~60rpm, Z3 강도 2분", "상체는 고정하고 다리 힘으로만", "2분 쉽게 → 2분 반복"],
        good: ["페달을 미는 근력(포스)", "언덕 대비", "무릎 부담 적은 근력 운동"], miss: ["무릎이 아프면 즉시 중단", "상체로 핸들을 당김 → 팔은 편하게"] },
      { mv: "scrape", name: "원 그리기(긁어 올리기)", how: ["9시~12시 구간에서 '신발 밑창의 흙을 뒤로 긁어내듯' 당겨 올리기", "1분 집중 → 1분 쉽게 × 3"],
        good: ["페달링 효율", "다리 근육을 고르게 써서 피로 분산"], miss: ["너무 세게 당겨서 리듬이 깨짐 → 70%만 의식"] },
      { mv: "ladder", name: "케이던스 사다리", how: ["같은 기어로 85 → 95 → 105rpm 각 1분", "다시 95 → 85rpm으로 내려오기"],
        good: ["케이던스 조절 능력", "실내 훈련이 지루하지 않게"], miss: ["기어를 바꾸지 않기 — 회전만 바꿔요"] },
    ] },
    run: { title: "🏃 러닝 드릴", sub: "워밍업 조깅 뒤 각 20m × 2, 걸어서 돌아오기 (약 8분). 쿨다운 때 해도 좋아요.", list: [
      { mv: "askip", name: "A스킵", how: ["제자리 리듬으로 '깡총(스킵)' 뛰며 한쪽 무릎을 허리 높이까지", "올린 발은 발끝을 몸 쪽으로(발목 세우기)", "발은 몸 바로 아래 앞꿈치로 '탁' 내려놓기", "팔은 90도로 다리와 반대로 크게"],
        good: ["무릎 들기·고관절 굴곡근 강화", "착지 위치(몸 아래) 교정", "리듬·협응력"], miss: ["상체가 뒤로 젖혀짐 → 몸은 곧게, 살짝 앞으로", "뒤꿈치로 착지 → 앞꿈치로 가볍게"] },
      { mv: "bskip", name: "B스킵", how: ["A스킵처럼 무릎을 올린 뒤", "다리를 앞으로 쭉 펴고(킥)", "그 다리를 '할퀴듯' 아래·뒤로 당겨 몸 아래에 착지"],
        good: ["햄스트링 강화·부상 예방", "다리를 뒤로 당기는(그래빙) 동작", "보폭이 커지는 효율적 착지"], miss: ["다리를 앞으로 차기만 함 → 아래로 '당기기'가 핵심", "허리가 굽음 → 가슴 펴고"] },
      { mv: "highknee", name: "하이니", how: ["제자리 또는 천천히 앞으로 가며", "무릎을 번갈아 빠르게 허리 높이로", "앞꿈치로 짧고 빠르게 착지, 팔도 빠르게"],
        good: ["케이던스(발 회전)↑", "고관절·코어 강화", "가벼운 착지 감각"], miss: ["뒤로 기댐 → 몸은 곧게", "발바닥 전체로 쿵쿵 → 앞꿈치로 톡톡"] },
      { mv: "buttkick", name: "버트킥", how: ["천천히 앞으로 가며", "뒤꿈치가 엉덩이에 닿을 만큼 빠르게 접어 올리기", "무릎은 아래를 향하게 (앞으로 들지 않기)"],
        good: ["다리를 빠르게 접어 앞으로 가져오는 동작(짧은 지렛대)", "햄스트링 활성화", "케이던스↑"], miss: ["무릎이 앞으로 올라감 → 허벅지는 수직 유지", "상체 숙임 → 곧게"] },
      { mv: "carioca", name: "카리오카", how: ["옆으로 이동하며", "뒷발이 앞발의 앞·뒤로 번갈아 교차 (앞-옆-뒤-옆)", "골반은 돌리고 어깨는 정면 유지", "20m 가면 반대 방향으로"],
        good: ["골반·고관절 유연성과 회전", "발목·무릎 안정성", "몸의 협응력"], miss: ["상체까지 같이 돌아감 → 어깨는 앞으로 고정", "너무 빨리 해서 엉킴 → 천천히 정확히 시작"] },
      { mv: "bounding", name: "바운딩", how: ["한 발로 힘차게 밀어 길게 '점프하듯' 달리기", "앞 무릎은 높이, 뒷다리는 끝까지 밀기", "공중에서 잠깐 머물렀다가 앞꿈치로 착지"],
        good: ["추진력·다리 탄력(파워)", "보폭과 고관절 신전", "러닝 경제성↑"], miss: ["처음부터 세게 → 가볍게 시작, 부상 주의", "착지 때 무릎이 펴짐 → 살짝 굽혀서 받기"] },
    ] },
    circuit: { title: "🏋️ 보강 서킷 (10가지)", sub: "워밍업: 스트레칭 10~15분 → 아래 10가지를 순서대로 1바퀴 = 1세트, 총 3세트. 무게(kg)는 시작 기준이에요. 자세가 무너지면 무게를 줄이거나 쉬어요.", list: [
      { mv: "bridge", mus: "엉덩이·안쪽 허벅지", name: "1. 브릿지 (발 모아서)", how: ["누워서 무릎을 세우고 두 발을 붙이기", "발끼리 서로 밀듯이, 엄지발가락으로 바닥 누르기", "엉덩이를 들어 어깨~무릎 일직선", "15회 · 휴식 1분"],
        good: ["엉덩이(둔근)·안쪽 허벅지 활성화", "골반 안정 → 달리기·페달링 자세 유지"], miss: ["허리로 들어 올림 → 엉덩이를 조이며 들기", "발이 벌어짐 → 엄지발가락끼리 계속 누르기"] },
      { mv: "deadbug", mus: "배", name: "2. 데드버그", how: ["누워서 팔은 천장, 무릎은 90도로 들기", "발을 세운(발등을 당긴) 채로 진행", "반대쪽 팔·다리를 천천히 뻗었다 돌아오기", "10회 · 휴식 1분"],
        good: ["코어 안정 — 팔다리가 움직여도 몸통은 그대로", "허리 부담 줄이기"], miss: ["허리가 바닥에서 뜸 → 배꼽을 바닥 쪽으로 눌러 고정", "빠르게 함 → 3초 뻗고 3초 돌아오기"] },
      { mv: "birddog", mus: "엉덩이·허리", name: "3. 버드독", how: ["네발 자세, 손은 어깨 아래·무릎은 골반 아래", "반대쪽 팔·다리를 뻗기", "중심이 흔들리지 않게", "10회 + 마지막에 20초 버티기 · 휴식 1분"],
        good: ["몸통 회전 안정성", "엉덩이·등 근육 협응"], miss: ["골반이 돌아감 → 허리 위에 물컵이 있다고 생각", "다리를 너무 높이 듦 → 몸과 일직선까지만"] },
      { mv: "sideup", mus: "옆구리·엉덩이 옆", name: "4. 사이드 플랭크 (팔다리 들기)", how: ["옆으로 누워 팔꿈치(또는 손)로 버티기", "위쪽 팔과 다리를 들어 뻗은 상태 유지", "40초 · 휴식 40초 (양쪽)"],
        good: ["옆구리·엉덩이 옆 근육 → 골반이 좌우로 흔들리지 않게", "무릎·장경인대 부담 줄이기"], miss: ["엉덩이가 처짐 → 머리~발 일직선", "어깨가 귀로 올라감 → 어깨를 내리기"] },
      { mv: "sldl", mus: "허벅지 뒤·엉덩이", name: "5. 싱글 레그 데드리프트 + 프레스", how: ["한 다리로 서서 덤벨(4~10kg)을 들기", "상체를 앞으로 숙이며 뒷다리를 뒤로 뻗기 (허리는 곧게)", "일어서며 덤벨을 머리 위로 밀어 올리기(프레스)", "10회 · 휴식 1분 (2~3세트는 허리 조심)"],
        good: ["햄스트링·엉덩이 + 균형", "한 다리로 버티는 힘 (달리기 착지)"], miss: ["허리가 굽음 → 엉덩이를 뒤로 빼며 숙이기", "서 있는 무릎이 안쪽으로 → 발끝 방향 유지"] },
      { mv: "backlunge", mus: "허벅지 앞·엉덩이", name: "6. 런지 (뒤로 · 대각선)", how: ["덤벨(4~10kg)을 들고 서기", "한 발을 뒤로, 다음엔 대각선 뒤로 내딛기", "두 무릎 90도까지 내려갔다 앞발로 밀어 돌아오기", "10회 · 휴식 1분"],
        good: ["여러 방향 한 다리 근력", "고관절·무릎 안정"], miss: ["상체가 앞으로 쏠림 → 몸은 곧게", "앞 무릎이 안으로 모임 → 발끝 방향"] },
      { mv: "bulgarian", mus: "허벅지 앞·엉덩이", name: "7. 불가리안 스플릿 스쿼트 + 드롭 점프", how: ["뒷발을 벤치에 올리고 덤벨(10~20kg) 들기", "앞다리로 스쿼트 6회", "덤벨을 내려놓고 높게 점프 6회", "6회 + 점프 6회 · 3명이 1조로 교대 (내 차례가 아닐 때 휴식)"],
        good: ["한 다리 근력 → 바로 순발력으로 연결", "언덕·가속 파워"], miss: ["앞 무릎이 많이 나감 → 보폭을 조금 크게", "점프 착지가 딱딱함 → 무릎을 살짝 굽혀 부드럽게"] },
      { mv: "pullup", mus: "등·팔 앞", name: "8. 점프 풀업", how: ["철봉 아래에서 점프해 턱을 봉 위로", "빠르게 점프해 올라가고", "2초 동안 천천히 내려오기", "남 10회 · 여 6회 · 3명이 1조로 교대"],
        good: ["등·팔 당기는 힘 (수영 캐치·풀)", "내려오는 동작으로 근력 강화"], miss: ["뚝 떨어짐 → 2초 세며 내려오기", "어깨가 귀로 올라감 → 날개뼈를 내리고 당기기"] },
      { mv: "plyopush", mus: "가슴·팔 뒤", name: "9. 플라이오 푸시업", how: ["원판 두 장 사이에서 푸시업 자세", "푸시업 후 반동으로 손을 가운데 원판으로 모으기", "다시 반동으로 양옆으로 돌아오기", "남 10회 · 여 6회 · 3명이 1조로 교대 (어려우면 무릎 대고)"],
        good: ["가슴·팔 순발력", "몸통을 단단히 유지하는 힘"], miss: ["엉덩이가 처짐 → 머리~발 일직선", "손목이 아픔 → 손바닥 전체로 착지"] },
      { mv: "pogo", mus: "종아리", name: "10. 포고 점프 + 턱 점프", how: ["발목 힘으로 낮게 통통 3번 (포고 점프)", "4번째에 무릎을 가슴까지 높게 (턱 점프)", "이게 1회", "5회 · 전원 교대"],
        good: ["종아리·아킬레스 탄성 → 달리기 반발력", "착지 감각"], miss: ["뒤꿈치가 닿음 → 앞꿈치로만 짧게", "높은 점프 뒤 착지가 무거움 → 조용히 착지"] },
    ] },
    str: { title: "💪 보강(맨몸) 운동", sub: "기구 없이 집에서 하는 10가지. 쉬운 훈련 뒤에 15~20분, 동작은 천천히·정확하게. 아프면 바로 멈춰요.", list: [
      { mv: "squat", mus: "허벅지 앞·엉덩이", name: "스쿼트", how: ["발을 어깨너비로, 발끝은 살짝 바깥", "의자에 앉듯 엉덩이를 뒤로 빼며 내려가기 (허벅지가 바닥과 평행까지)", "발바닥 전체로 밀며 일어나기", "15번 × 3세트"],
        good: ["허벅지·엉덩이 근력 → 언덕·후반 버티는 힘", "무릎 부상 예방"], miss: ["무릎이 안쪽으로 모임 → 무릎은 발끝 방향", "뒤꿈치가 뜸 → 체중은 발 가운데~뒤꿈치"] },
      { mv: "lunge", mus: "허벅지 앞·엉덩이", name: "런지", how: ["한 발을 크게 앞으로 내딛기", "두 무릎이 90도가 될 때까지 내려가기", "앞발로 밀어 제자리로", "한쪽 10번씩 × 3세트"],
        good: ["한 다리 힘·균형 (달리기는 한 발씩 착지해요)", "고관절 안정"], miss: ["앞 무릎이 발끝보다 많이 나감 → 보폭을 조금 크게", "상체가 앞으로 숙여짐 → 몸은 곧게"] },
      { mv: "calf", mus: "종아리", name: "한발 카프레이즈", how: ["계단 끝에 앞꿈치로 한 발 서기 (벽 짚어도 OK)", "뒤꿈치를 끝까지 들어 올리기", "천천히 3초 동안 내리기", "한쪽 15번씩 × 3세트"],
        good: ["종아리·아킬레스건 강화 → 정강이·아킬레스 부상 예방", "밀어내는 힘↑"], miss: ["빠르게 튕기기 → 내릴 때 천천히가 핵심", "무릎이 굽음 → 다리는 곧게"] },
      { mv: "sbridge", mus: "엉덩이", name: "한발 글루트 브릿지", how: ["누워서 무릎 세우고 한 다리는 들기", "바닥 발로 밀어 엉덩이를 들어 어깨~무릎 일직선", "2초 멈췄다 내리기", "한쪽 10번씩 × 3세트"],
        good: ["엉덩이 근육 → 골반 안정, 무릎·허리 부담↓", "추진력"], miss: ["허리로 들어 올림 → 엉덩이에 힘을 주고", "골반이 한쪽으로 기울어짐 → 수평 유지"] },
      { mv: "stepup", mus: "허벅지 앞·엉덩이", name: "스텝업", how: ["무릎 높이 계단·튼튼한 의자 앞에 서기", "한 발을 올리고 그 발로만 밀어 올라서기", "천천히 내려오기", "한쪽 10번씩 × 3세트"],
        good: ["언덕 오르는 힘", "한 다리 균형·고관절 힘"], miss: ["뒷발로 바닥을 차고 올라감 → 앞발로만", "무릎이 안으로 모임 → 발끝 방향 유지"] },
      { mv: "plank", mus: "배·옆구리", name: "플랭크", how: ["팔꿈치를 어깨 아래에 두고 엎드려 버티기", "머리~발뒤꿈치 일직선", "배에 힘, 숨은 편하게", "40초 × 3세트"],
        good: ["코어 → 달릴 때 몸이 흔들리지 않아요", "후반에 자세가 무너지지 않게"], miss: ["엉덩이가 처지거나 너무 높음 → 일직선", "숨 참기 → 천천히 숨쉬기"] },
      { mv: "sideplank", mus: "옆구리·엉덩이 옆", name: "사이드 플랭크", how: ["옆으로 누워 팔꿈치로 버티기", "발~머리 일직선, 엉덩이를 들기", "한쪽 30초씩 × 3세트 (어려우면 무릎 대고)"],
        good: ["옆구리·엉덩이 옆 근육 → 골반이 좌우로 흔들리지 않게", "무릎(장경인대) 통증 예방"], miss: ["엉덩이가 뒤로 빠짐 → 몸은 일직선", "어깨가 귀로 올라감 → 어깨는 내리기"] },
      { mv: "deadbug", mus: "배", name: "데드버그", how: ["누워서 팔은 천장으로, 무릎은 90도로 들기", "허리를 바닥에 붙인 채 반대쪽 팔·다리를 천천히 뻗기", "돌아와서 반대쪽", "한쪽 10번씩 × 3세트"],
        good: ["허리 안정·코어 협응 → 팔다리 움직임이 몸통에서 흔들리지 않게"], miss: ["허리가 바닥에서 뜸 → 조금만 뻗어도 OK", "빠르게 → 천천히 3초"] },
      { mv: "birddog", mus: "엉덩이·허리", name: "버드독", how: ["네발 자세 (손은 어깨 아래, 무릎은 엉덩이 아래)", "반대쪽 팔과 다리를 동시에 뻗기", "2초 멈췄다 돌아오기", "한쪽 10번씩 × 3세트"],
        good: ["허리·엉덩이 균형", "자세 유지 근육"], miss: ["허리가 꺾임 → 등은 탁자처럼 평평하게", "골반이 돌아감 → 골반 수평"] },
      { mv: "jumpsquat", mus: "허벅지 앞·엉덩이·종아리", name: "점프 스쿼트", how: ["스쿼트로 내려갔다가", "힘차게 위로 점프", "앞꿈치로 부드럽게 착지하며 바로 스쿼트", "8번 × 3세트 (강화기에만, 가볍게 시작)"],
        good: ["탄력·파워 → 스피드와 러닝 경제성", "착지 충격을 받는 힘"], miss: ["쿵 하고 착지 → 소리 안 나게 부드럽게", "피곤할 때 하기 → 쉬운 날 앞쪽에 짧게"] },
    ] },
  };
  // 🎬 동작 영상(moves/키.mp4) + 첫 장면(키.webp) + 목록 그림(키-t.webp). 영상을 다시 만들면 아래 숫자를 올려요 (폰에 저장된 옛 영상 대신 새로 받게)
  const MV = "202612241830", src = (k, ext) => `moves/${k}${ext}?v=${MV}`;
  const ico = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const TABS = [["swim", "수영"], ["bike", "자전거"], ["run", "달리기"], ["str", "맨몸"], ["circuit", "서킷"]];
  const tabIco = (k) => k === "str" ? ico('<circle cx="12" cy="4.6" r="2.1"/><path d="M4 9.2l8 1.3 8-1.3M12 10.5v4.2M12 14.7l-3.4 6.3M12 14.7l3.4 6.3"/>')
    : k === "circuit" ? ico('<path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/>') : TS.ui && TS.ui.em ? TS.ui.em(k) : "";
  let slow = false; // 0.5배속으로 보던 사람은 다음 동작도 0.5배속으로
  function open(sport, focus) {
    let d = document.getElementById("drillDlg");
    if (!d) {
      d = document.createElement("dialog"); d.id = "drillDlg"; document.body.appendChild(d);
      d.onclick = (e) => { if (e.target === d) d.close(); };
      d.addEventListener("close", () => shut(d.querySelector(".mv-c.on")));
    }
    let cur = D[sport] ? sport : "swim";
    const shut = (c) => {
      if (!c) return;
      c.classList.remove("on"); c.querySelector(".mv-h").setAttribute("aria-expanded", "false");
      const v = c.querySelector("video"); if (v) { v.pause(); v.removeAttribute("src"); v.load(); if (v._u) URL.revokeObjectURL(v._u); }
      const b = c.querySelector(".mv-b"); if (b) b.remove();
    };
    const show = (c, x) => {
      const box = d.querySelector(".mv-l"), was = c.getBoundingClientRect().top, on = c.classList.contains("on");
      shut(d.querySelector(".mv-c.on"));
      if (!on) {
        c.classList.add("on"); c.querySelector(".mv-h").setAttribute("aria-expanded", "true");
        c.insertAdjacentHTML("beforeend", body(x)); play(c, x);
      }
      box.scrollTop += c.getBoundingClientRect().top - was; // 위에 열려 있던 게 접혀도 누른 자리는 그대로
      if (on) return;
      const r = c.getBoundingClientRect(), q = box.getBoundingClientRect(), over = r.bottom - q.bottom + 12;
      if (over > 0) box.scrollBy({ top: Math.min(over, r.top - q.top), behavior: "smooth" }); // 아래가 잘리면 그만큼만 올려요
    };
    const body = (x) => `<div class="mv-b">
        <div class="mv-v" style="background-image:url('${src(x.mv, ".webp")}')"><video muted playsinline loop preload="auto" poster="${src(x.mv, ".webp")}" aria-label="${esc(x.name)} 동작"></video><i class="mv-p">${ico('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>')}</i></div>
        <div class="mv-r"><div class="mv-m">${(x.mus ? x.mus.split("·") : []).map((m) => `<span>${esc(m)}</span>`).join("")}</div>
          <div class="mv-s" role="group" aria-label="재생 속도"><button type="button" data-r="1" class="${slow ? "" : "on"}">1x</button><button type="button" data-r="0.5" class="${slow ? "on" : ""}">0.5x</button></div></div>
        <h5>하는 법</h5><ol>${x.how.map((h) => `<li>${esc(h)}</li>`).join("")}</ol>
        <h5>좋아지는 점</h5><ul>${x.good.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>
        <h5>자주 하는 실수 → 이렇게</h5><ul>${x.miss.map((h) => `<li>${esc(h)}</li>`).join("")}</ul></div>`;
    const play = (c, x) => {
      const v = c.querySelector("video"), w = c.querySelector(".mv-v"); let tried = false;
      v.muted = true; // iOS는 '소리 없음'이 속성으로도 켜져 있어야 창 안에서 바로 재생돼요
      const rate = () => { v.defaultPlaybackRate = v.playbackRate = slow ? 0.5 : 1; };
      const go = () => { rate(); const p = v.play(); if (p && p.catch) p.catch(() => {}); };
      v.onloadedmetadata = rate;
      v.onplaying = () => w.classList.add("mv-on"); v.onpause = () => w.classList.remove("mv-on");
      v.onerror = async () => { // 서버가 '조금씩 보내기'를 못 하면 아이폰은 재생을 거부해요 → 통째로 받아서 재생
        if (tried || !v.getAttribute("src")) return; tried = true;
        try { const r = await fetch(src(x.mv, ".mp4")); if (!r.ok) return; const u = URL.createObjectURL(await r.blob()); if (!v.isConnected) return URL.revokeObjectURL(u); v._u = u; v.src = u; go(); } catch (e) { /* 인터넷 없음 → 첫 장면 그림만 보여요 */ }
      };
      v.src = src(x.mv, ".mp4"); go();
      v.onclick = w.querySelector(".mv-p").onclick = () => { if (v.paused) go(); else v.pause(); };
      c.querySelectorAll("[data-r]").forEach((b) => { b.onclick = () => { slow = b.dataset.r === "0.5"; c.querySelectorAll("[data-r]").forEach((o) => o.classList.toggle("on", o === b)); go(); }; });
    };
    const draw = () => {
      const g = D[cur];
      d.innerHTML = `<div class="mv-d">
        <div class="mv-hd"><b>${cur === "str" || cur === "circuit" ? "보강 가이드" : "드릴 가이드"}</b><button type="button" class="x-btn" data-dr="x" aria-label="닫기">✕</button></div>
        <div class="mv-tab" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" aria-selected="${cur === k}" class="${cur === k ? "on" : ""}" data-drs="${k}">${tabIco(k)}<span>${l}</span></button>`).join("")}</div>
        <div class="mv-l">${g.list.map((x, i) => { const m = x.name.match(/^(\d+\.\s*)?(.+?)(?:\s*\((.+)\))?$/); return `<div class="mv-c" data-i="${i}"><button type="button" class="mv-h" aria-expanded="false"><img src="${src(x.mv, "-t.webp")}" width="56" height="56" loading="lazy" alt=""><span class="mv-n"><b>${esc((m[1] || "") + m[2])}</b>${m[3] ? `<small>${esc(m[3])}</small>` : ""}</span>${focus && x.name === focus ? '<span class="zb" style="background:#1d6bf3">이번 주</span>' : ""}<i>${ico('<path d="M6.5 9.5 12 15l5.5-5.5"/>')}</i></button></div>`; }).join("")}
          <p class="hint">${esc(g.sub)}</p></div>
      </div>`;
      d.querySelector('[data-dr="x"]').onclick = () => d.close();
      d.querySelectorAll("[data-drs]").forEach((b) => { b.onclick = () => { if (b.dataset.drs === cur) return; shut(d.querySelector(".mv-c.on")); cur = b.dataset.drs; focus = null; draw(); }; });
      d.querySelectorAll(".mv-c").forEach((c) => { c.querySelector(".mv-h").onclick = () => show(c, g.list[+c.dataset.i]); });
    };
    draw();
    if (!d.open) d.showModal();
    const f = focus ? D[cur].list.findIndex((x) => x.name === focus) : -1;
    if (f >= 0) { const c = d.querySelector(`.mv-c[data-i="${f}"]`), box = d.querySelector(".mv-l"); box.scrollTop += c.getBoundingClientRect().top - box.getBoundingClientRect().top; show(c, D[cur].list[f]); }
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-drills]");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const dv = b.closest("dialog"); if (dv && dv.id !== "drillDlg" && dv.open) dv.close();
    open(b.dataset.drills, b.dataset.focus || null);
  }, true);
  TS.drills = { open, data: D };
})();
