create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  trial_started_at timestamptz not null,
  trial_ends_at timestamptz not null,
  paid_until timestamptz,
  created_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;

create policy "Users can read their own subscription"
  on public.subscriptions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create function public.create_subscription_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.subscriptions (user_id, trial_started_at, trial_ends_at)
  values (new.id, new.created_at, new.created_at + interval '7 days')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke all on function public.create_subscription_for_new_user() from public, anon, authenticated;

create trigger on_auth_user_created_create_subscription
  after insert on auth.users
  for each row execute function public.create_subscription_for_new_user();

insert into public.subscriptions (user_id, trial_started_at, trial_ends_at)
select id, created_at, created_at + interval '7 days'
from auth.users
on conflict (user_id) do nothing;
