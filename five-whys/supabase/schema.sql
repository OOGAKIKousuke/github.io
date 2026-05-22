-- =====================================================
-- 5WHYs コーチングアプリ Supabase スキーマ
-- =====================================================

-- セッション
create table sessions (
  id          text primary key,
  title       text not null,              -- 課題の問い
  strength_question text not null,        -- 強みの問い（AI）
  created_by  text not null,
  phase       text not null default 'socialization',
  created_at  timestamptz default now()
);

-- メンバー
create table members (
  id           text primary key,
  session_id   text references sessions(id) on delete cascade,
  name         text not null,
  color        text not null,
  is_anonymous boolean default false,
  joined_at    timestamptz default now()
);

-- WHYノード（問題ツリー・強みツリー共通）
create table why_nodes (
  id                   text primary key,
  session_id           text references sessions(id) on delete cascade,
  parent_id            text references why_nodes(id) on delete cascade,
  question             text not null default '',
  depth                integer not null check (depth between 1 and 5),
  tree_type            text not null check (tree_type in ('problem','strength')),
  seci_phase           text not null,
  coaching_prompt      text not null default '',
  is_convergence_point boolean default false,
  created_at           timestamptz default now()
);

-- 意見（各ノードへの複数人の声）
create table opinions (
  id           text primary key,
  node_id      text references why_nodes(id) on delete cascade,
  member_id    text references members(id) on delete cascade,
  member_name  text not null,
  member_color text not null,
  content      text not null,
  created_at   timestamptz default now()
);

-- リアクション
create table reactions (
  opinion_id  text references opinions(id) on delete cascade,
  member_id   text references members(id) on delete cascade,
  type        text not null check (type in ('empathy','insight')),
  primary key (opinion_id, member_id, type)
);

-- ナラティブ（AI生成）
create table narratives (
  id           text primary key,
  session_id   text references sessions(id) on delete cascade,
  content      text not null,
  generated_at timestamptz default now()
);

-- =====================================================
-- Realtime 有効化
-- =====================================================
alter publication supabase_realtime add table sessions;
alter publication supabase_realtime add table members;
alter publication supabase_realtime add table why_nodes;
alter publication supabase_realtime add table opinions;
alter publication supabase_realtime add table reactions;

-- =====================================================
-- RLS（全員が読み書き可能 — セッションIDが知識）
-- =====================================================
alter table sessions  enable row level security;
alter table members   enable row level security;
alter table why_nodes enable row level security;
alter table opinions  enable row level security;
alter table reactions enable row level security;
alter table narratives enable row level security;

create policy "public read"  on sessions  for select using (true);
create policy "public write" on sessions  for insert with check (true);
create policy "public update" on sessions for update using (true);

create policy "public read"  on members   for select using (true);
create policy "public write" on members   for insert with check (true);

create policy "public read"  on why_nodes for select using (true);
create policy "public write" on why_nodes for insert with check (true);
create policy "public update" on why_nodes for update using (true);

create policy "public read"  on opinions  for select using (true);
create policy "public write" on opinions  for insert with check (true);

create policy "public read"  on reactions for select using (true);
create policy "public write" on reactions for insert with check (true);
create policy "public delete" on reactions for delete using (true);

create policy "public read"  on narratives for select using (true);
create policy "public write" on narratives for insert with check (true);
