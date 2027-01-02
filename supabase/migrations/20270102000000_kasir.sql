create table public.kasir (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{"bills":[]}',
  version int not null default 0,
  last_ping timestamptz not null default now()
);
insert into public.kasir (id) values (1);
-- tanpa policy: hanya bisa diakses Edge Function pakai secret key
alter table public.kasir enable row level security;
grant select, update on public.kasir to service_role;
