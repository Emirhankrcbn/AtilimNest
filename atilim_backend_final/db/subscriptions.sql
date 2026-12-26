-- SUBSCRIPTIONS
create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text,
  status text,
  current_period_end timestamp,
  created_at timestamp default now()
);

-- PURCHASES
create table purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id),
  stripe_payment_intent text,
  amount numeric,
  currency text,
  created_at timestamp default now()
);

create index idx_subscriptions_user on subscriptions(user_id);
create index idx_purchases_user on purchases(user_id);
