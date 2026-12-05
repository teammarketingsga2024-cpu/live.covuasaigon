-- Only for a V2.2 database. Backup first; stop agents during upgrade.
begin;
alter table public.cvsg_agents add column if not exists slot integer not null default 1 check(slot between 1 and 8);
alter table public.cvsg_agents drop constraint if exists cvsg_agents_pkey;
alter table public.cvsg_agents add primary key(event_id,slot);
create unique index if not exists cvsg_agents_token_unique on public.cvsg_agents(token_hash);
alter table public.cvsg_commands drop constraint if exists cvsg_commands_camera_check;
alter table public.cvsg_commands add constraint cvsg_commands_camera_check check(camera between 1 and 128);
commit;
