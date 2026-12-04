-- 🐞 12/4 버그 수정 · 여러 번 실행해도 안전
-- 수파베이스 → SQL Editor → 칸을 비우고 전부 붙여 넣고 Run
--
-- ① 좋아요를 눌렀다 취소했다 반복하면 글 주인에게 알림이 계속 쌓이던 문제
--    → 같은 사람이 같은 글에 누른 좋아요 알림은 한 번만 보내요
-- ② 신고 10개로 숨겨진 글이 앱 화면에서만 가려지고, 서버에서는 여전히 누구나 받아 볼 수 있던 문제
--    → 서버에서도 숨겨요 (글 쓴 본인과 운영자만 보여요)

-- ① 좋아요 알림 한 번만
create or replace function public.notify_add(p_post uuid, p_actor uuid, p_kind text, p_body text)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare owner uuid; on_ boolean;
begin
  select p.user_id into owner from public.posts p where p.id = p_post;
  if owner is null or owner = p_actor then return; end if;
  select coalesce(m.notify_on, true) into on_ from public.members m where m.id = owner;
  if on_ is false then return; end if;
  if p_kind = 'like' and exists (select 1 from public.notifications n
       where n.user_id = owner and n.actor_id = p_actor and n.post_id = p_post and n.kind = 'like') then
    return; -- 이미 이 사람의 좋아요 알림이 있어요
  end if;
  insert into public.notifications (user_id, actor_id, kind, post_id, body) values (owner, p_actor, p_kind, p_post, p_body);
end;
$function$;
revoke all on function public.notify_add(uuid, uuid, text, text) from public, anon, authenticated;

-- ② 숨긴 글은 서버에서도 숨기기
create or replace function public.zone_post_hidden(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.hidden_posts h where h.post_id = pid::text)
$$;
grant execute on function public.zone_post_hidden(uuid) to anon, authenticated;

drop policy if exists "hidden posts only owner or admin" on public.posts;
create policy "hidden posts only owner or admin" on public.posts as restrictive for select to anon, authenticated
  using (user_id = auth.uid() or not public.zone_post_hidden(id) or public.zone_is_admin());

notify pgrst, 'reload schema';
