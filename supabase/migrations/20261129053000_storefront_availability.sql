create table public.storefront_availability (
 id boolean primary key default true check (id),
 online boolean not null default true
);
alter table public.storefront_availability enable row level security;
revoke all on public.storefront_availability from public, anon, authenticated;
grant select on public.storefront_availability to anon, authenticated;
create policy read_availability on public.storefront_availability for select using (true);
grant select, update on public.storefront_availability to service_role;
insert into public.storefront_availability (online) values (true);
