-- Remember whether a subscription cancels at period end so Account can say
-- "Cancels on" instead of "Renews on". The flag is written only by the
-- Stripe entitlement function. Authenticated clients can read it and cannot
-- update it.

alter table public.profiles
  add column if not exists cancel_at_period_end boolean not null default false;

alter table private.stripe_entitlement_events
  add column if not exists cancel_at_period_end boolean not null default false;

-- Replace the previous signature. CREATE OR REPLACE cannot add an argument,
-- so the old function has to be dropped before the new one is created.
drop function if exists public.apply_stripe_entitlement_event(
  text,
  bigint,
  text,
  text,
  text,
  text,
  text,
  timestamptz
);

create or replace function public.apply_stripe_entitlement_event(
  p_event_id text,
  p_event_created bigint,
  p_event_type text,
  p_customer_id text,
  p_subscription_id text,
  p_status text,
  p_plan text,
  p_current_period_end timestamptz,
  p_cancel_at_period_end boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid;
  v_inserted_event_id text;
  v_latest_subscription_event_id text;
  v_snapshot record;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_server_now bigint := pg_catalog.floor(
    extract(epoch from v_now)
  )::bigint;
begin
  if p_event_id is null
    or pg_catalog.length(p_event_id) = 0
    or pg_catalog.length(p_event_id) > 255 then
    raise exception using
      errcode = '22023',
      message = 'invalid Stripe event id';
  end if;

  if p_customer_id is null
    or pg_catalog.length(p_customer_id) = 0
    or pg_catalog.length(p_customer_id) > 255 then
    raise exception using
      errcode = '22023',
      message = 'invalid Stripe customer id';
  end if;

  if p_subscription_id is null
    or pg_catalog.length(p_subscription_id) = 0
    or pg_catalog.length(p_subscription_id) > 255 then
    raise exception using
      errcode = '22023',
      message = 'invalid Stripe subscription id';
  end if;

  if p_event_created is null
    or p_event_created <= 0
    or p_event_created > v_server_now + 300 then
    raise exception using
      errcode = '22023',
      message = 'invalid Stripe event timestamp';
  end if;

  if p_event_type not in (
    'customer.subscription.created',
    'customer.subscription.updated',
    'customer.subscription.deleted',
    'customer.subscription.paused',
    'customer.subscription.resumed'
  ) then
    raise exception using
      errcode = '22023',
      message = 'unsupported Stripe event type';
  end if;

  if p_status not in ('trialing', 'active', 'canceled', 'past_due') then
    raise exception using
      errcode = '22023',
      message = 'invalid subscription status';
  end if;

  if p_plan is not null and p_plan not in ('monthly', 'yearly') then
    raise exception using
      errcode = '22023',
      message = 'invalid subscription plan';
  end if;

  if p_cancel_at_period_end is null then
    raise exception using
      errcode = '22023',
      message = 'invalid cancellation flag';
  end if;

  if p_status in ('active', 'trialing')
    and (p_plan is null or p_current_period_end is null) then
    raise exception using
      errcode = '22023',
      message = 'entitled subscriptions require a known plan and period end';
  end if;

  -- Serialize all subscription events for a Stripe customer. Hash collisions
  -- only cause harmless extra serialization.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_customer_id, 112927087)
  );

  select p.id
  into v_profile_id
  from public.profiles as p
  where p.stripe_customer_id = p_customer_id
  for update;

  if not found then
    return 'missing_profile';
  end if;

  insert into private.stripe_entitlement_events (
    event_id,
    profile_id,
    event_created,
    event_type,
    stripe_customer_id,
    stripe_subscription_id,
    status,
    plan,
    current_period_end,
    cancel_at_period_end
  ) values (
    p_event_id,
    v_profile_id,
    p_event_created,
    p_event_type,
    p_customer_id,
    p_subscription_id,
    p_status,
    p_plan,
    p_current_period_end,
    p_cancel_at_period_end
  )
  on conflict (event_id) do nothing
  returning event_id into v_inserted_event_id;

  if v_inserted_event_id is null then
    return 'duplicate';
  end if;

  -- Stripe event timestamps have one-second precision. At an exact tie,
  -- non-entitled state wins; event_id is only a deterministic tie-breaker
  -- inside the same entitlement class, not a claim of chronology.
  select e.event_id
  into v_latest_subscription_event_id
  from private.stripe_entitlement_events as e
  where e.profile_id = v_profile_id
    and e.stripe_customer_id = p_customer_id
    and e.stripe_subscription_id = p_subscription_id
  order by
    e.event_created desc,
    e.entitled asc,
    e.event_id desc
  limit 1;

  if v_latest_subscription_event_id <> p_event_id then
    return 'stale';
  end if;

  -- Keep the account entitled while any of its current Codewire
  -- subscriptions is entitled. This prevents cancellation of an older
  -- subscription from revoking a newer active subscription.
  with latest_per_subscription as (
    select distinct on (e.stripe_subscription_id)
      e.event_id,
      e.event_created,
      e.stripe_subscription_id,
      e.status,
      e.plan,
      e.current_period_end,
      e.cancel_at_period_end,
      e.entitled
    from private.stripe_entitlement_events as e
    where e.profile_id = v_profile_id
      and e.stripe_customer_id = p_customer_id
    order by
      e.stripe_subscription_id,
      e.event_created desc,
      e.entitled asc,
      e.event_id desc
  )
  select
    current.status,
    current.plan,
    current.current_period_end,
    current.cancel_at_period_end
  into v_snapshot
  from latest_per_subscription as current
  order by
    (
      current.entitled
      and current.current_period_end > v_now
    ) desc,
    case
      when current.entitled
        and current.current_period_end > v_now
      then case current.status
        when 'active' then 2
        when 'trialing' then 1
        else 0
      end
      else 0
    end desc,
    current.event_created desc,
    current.current_period_end desc nulls last,
    current.event_id desc
  limit 1;

  update public.profiles
  set status = v_snapshot.status,
      plan = v_snapshot.plan,
      current_period_end = v_snapshot.current_period_end,
      cancel_at_period_end = v_snapshot.cancel_at_period_end,
      updated_at = v_now
  where id = v_profile_id;

  return 'applied';
end;
$$;


revoke all on function public.apply_stripe_entitlement_event(
  text,
  bigint,
  text,
  text,
  text,
  text,
  text,
  timestamptz,
  boolean
) from public, anon, authenticated, service_role;

grant execute on function public.apply_stripe_entitlement_event(
  text,
  bigint,
  text,
  text,
  text,
  text,
  text,
  timestamptz,
  boolean
) to service_role;

create or replace function private.reject_profile_cancel_flag_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_role text := pg_catalog.current_user;
  v_claims text := pg_catalog.current_setting('request.jwt.claims', true);
  v_jwt_role text := nullif(
    pg_catalog.current_setting('request.jwt.claim.role', true),
    ''
  );
begin
  -- PostgREST identifies the caller with the JWT role. A security-definer
  -- update (the webhook) keeps current_user as the function owner, so the
  -- JWT role is what distinguishes a user write from that path.
  if v_role not in ('anon', 'authenticated') then
    if v_jwt_role is null
      and v_claims is not null
      and pg_catalog.left(pg_catalog.btrim(v_claims), 1) = '{' then
      v_jwt_role := nullif(v_claims::jsonb ->> 'role', '');
    end if;
    if v_jwt_role in ('anon', 'authenticated') then
      v_role := v_jwt_role;
    end if;
  end if;

  if tg_op = 'UPDATE'
    and new.cancel_at_period_end is distinct from old.cancel_at_period_end
    and v_role in ('anon', 'authenticated') then
    raise exception using
      errcode = '42501',
      message = 'cancel_at_period_end is read-only';
  end if;

  if tg_op = 'INSERT'
    and new.cancel_at_period_end
    and v_role in ('anon', 'authenticated') then
    raise exception using
      errcode = '42501',
      message = 'cancel_at_period_end is read-only';
  end if;

  return new;
end;
$$;

revoke all on function private.reject_profile_cancel_flag_write()
  from public, anon, authenticated;

drop trigger if exists profiles_reject_cancel_flag_write on public.profiles;
create trigger profiles_reject_cancel_flag_write
  before insert or update on public.profiles
  for each row
  execute function private.reject_profile_cancel_flag_write();
