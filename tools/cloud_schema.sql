-- 云端同步用的后端结构。
-- 用法：Supabase 控制台左侧 SQL Editor → New query → 整段粘贴 → Run。
--
-- 做的事：一张照片登记表 + 一个公开可读的存储桶，并用「暗号」把不同的树隔开。
-- 暗号就是页面配置里的 tree，页面每次请求都会带上 x-tree 请求头；
-- 只有暗号对得上，才能读到那棵树的照片、往那棵树里加照片。
-- 换句话说：拿到某个网页 = 知道那棵树的暗号 = 能往那棵树上挂图（这是「人人可上传」的代价）。

-- 0) 从请求头里取暗号，取不到就返回 null（宁可拒绝，也不要报错）
create or replace function public.req_tree() returns text
language plpgsql stable as $$
declare h text;
begin
  h := current_setting('request.headers', true);
  if h is null or h = '' then return null; end if;
  return h::json ->> 'x-tree';
exception when others then
  return null;
end;
$$;

-- 1) 照片登记表
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  tree text not null,              -- 这棵树的暗号
  path text not null unique,       -- 存储桶里的对象路径
  caption text not null default '',
  created_at timestamptz not null default now()
);
alter table public.photos enable row level security;

-- 1b) 显式授权。新建项目默认不再自动把 public 里的新表开放给 API
--     （创建项目时的「Grant API access to new tables automatically」默认不勾），
--     不写这几句的话页面会一直 permission denied。
--     只给 anon「读」和「插入」；改、删、清空一律不给。
grant usage on schema public to anon;
grant select, insert on public.photos to anon;
revoke update, delete, truncate on public.photos from anon;

-- 2) 存储桶：公开可读、单文件上限 1 MB、只收图片
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tree', 'tree', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 1048576,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- 3) 读：只能读暗号对得上的那一棵树
drop policy if exists "tree read" on public.photos;
create policy "tree read" on public.photos
  for select to anon
  using (tree = public.req_tree());

-- 4) 写：只能往暗号对得上的那棵树里加，说明文字不超过 40 字
drop policy if exists "tree insert" on public.photos;
create policy "tree insert" on public.photos
  for insert to anon
  with check (
    tree = public.req_tree()
    and char_length(caption) <= 40
  );

-- 5) 每棵树最多 12 张（页面自己也会拦，这里防的是绕过页面直接调接口）
create or replace function public.enforce_tree_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.photos where tree = new.tree) >= 12 then
    raise exception '这棵树上已经挂满 12 张照片了';
  end if;
  return new;
end;
$$;
drop trigger if exists photos_tree_limit on public.photos;
create trigger photos_tree_limit
  before insert on public.photos
  for each row execute function public.enforce_tree_limit();

-- 6) 存储：只能往自己暗号的文件夹里上传；没有 update / delete 策略，所以谁也改不了、删不了
drop policy if exists "tree upload" on storage.objects;
create policy "tree upload" on storage.objects
  for insert to anon
  with check (
    bucket_id = 'tree'
    and (storage.foldername(name))[1] = public.req_tree()
  );

-- 7) 自检：跑完应该看到两行，ok 都是 1
select 'photos 表' as item, count(*)::text as ok from information_schema.tables
  where table_schema = 'public' and table_name = 'photos'
union all
select 'tree 存储桶', count(*)::text from storage.buckets where id = 'tree';
