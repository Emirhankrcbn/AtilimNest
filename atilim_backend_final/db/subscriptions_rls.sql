alter table subscriptions enable row level security;
alter table purchases enable row level security;

create policy "users read own subscriptions"
on subscriptions for select
using (user_id = auth.uid());

create policy "users read own purchases"
on purchases for select
using (user_id = auth.uid());
