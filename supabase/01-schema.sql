-- CVSG Live V3.0. Run only in a new dedicated Supabase project.
-- Data API tables are private to the server key; no public client access.
begin;
create table if not exists public.cvsg_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','operator','parent')),
  display_name text not null default '',
  enabled boolean not null default true
);
create table if not exists public.cvsg_events (
  id uuid primary key default gen_random_uuid(),
  version integer not null default 1 check (version > 0),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);
create table if not exists public.cvsg_grants (
  event_id uuid not null references public.cvsg_events(id) on delete cascade,
  user_id uuid not null references public.cvsg_profiles(user_id) on delete cascade,
  student_id text not null default '',
  primary key(event_id,user_id,student_id)
);
create index if not exists cvsg_grants_user on public.cvsg_grants(user_id);
create table if not exists public.cvsg_agents (
  event_id uuid not null references public.cvsg_events(id) on delete cascade,
  slot integer not null default 1 check (slot between 1 and 8),
  primary key(event_id,slot),
  token_hash text not null check (length(token_hash)=64),
  status jsonb not null default '{}'::jsonb,
  last_seen timestamptz,
  generation uuid not null default gen_random_uuid()
);
create unique index if not exists cvsg_agents_token_unique on public.cvsg_agents(token_hash);
create table if not exists public.cvsg_commands (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.cvsg_events(id) on delete cascade,
  generation uuid not null,
  action text not null check (action in ('test_start','test_stop','pair','record_start','record_stop')),
  camera integer not null check (camera between 1 and 128),
  state text not null default 'queued' check (state in ('queued','claimed','done','failed')),
  result jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '2 minutes'
);
create index if not exists cvsg_commands_queue on public.cvsg_commands(event_id,generation,state,created_at);
create table if not exists public.cvsg_audit (
  id bigint generated always as identity primary key,
  event_id uuid references public.cvsg_events(id) on delete set null,
  actor uuid,
  action text not null,
  created_at timestamptz not null default now()
);
-- RLS default deny. All access via authenticated server API and its explicit checks.
do $$ declare t text; begin
  foreach t in array array['cvsg_profiles','cvsg_events','cvsg_grants','cvsg_agents','cvsg_commands','cvsg_audit'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on table public.%I from public, anon, authenticated',t);
    execute format('grant select,insert,update,delete on table public.%I to service_role',t);
  end loop;
end $$;
grant usage,select on sequence public.cvsg_audit_id_seq to service_role;
commit;
