-- 🧹 스트라바 접속 열쇠 지우기 (선택 · 되돌릴 수 없어요)
-- 스트라바 연결은 2026-11-23에 앱에서 뺐어요. 그런데 회원들의 스트라바 접속 열쇠(access_token · refresh_token)가
-- strava_tokens 표에 그대로 남아 있어요. 쓰지 않는 열쇠는 새어 나가면 위험하기만 해서 지워요.
-- 운동 기록(activities)은 그대로 남아요. 열쇠만 지워요.
-- 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run

delete from public.strava_tokens;
