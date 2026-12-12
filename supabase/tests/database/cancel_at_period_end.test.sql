begin;

select plan(14);

select col_not_null('public', 'profiles', 'cancel_at_period_end', 'profiles store the cancellation flag');
select col_type_is('public', 'profiles', 'cancel_at_period_end', 'boolean', 'the cancellation flag is a boolean');
select col_not_null(
  'private',
  'stripe_entitlement_events',
  'cancel_at_period_end',
  'entitlement events store the cancellation flag'
);

select ok(
  pg_catalog.has_column_privilege(
    'authenticated',
    'public.profiles',
    'cancel_at_period_end',
    'SELECT'
  ),
  'authenticated can read cancel_at_period_end'
);

select ok(
  not pg_catalog.has_column_privilege(
    'authenticated',
    'public.profiles',
    'cancel_at_period_end',
    'UPDATE'
  )
  and not pg_catalog.has_column_privilege(
    'anon',
    'public.profiles',
    'cancel_at_period_end',
    'UPDATE'
  )
  and not pg_catalog.has_table_privilege('authenticated', 'public.profiles', 'UPDATE')
  and not pg_catalog.has_table_privilege('anon', 'public.profiles', 'UPDATE'),
  'anonymous and authenticated roles cannot write profiles'
);

select ok(
  pg_catalog.to_regprocedure(
    'public.apply_stripe_entitlement_event(text,bigint,text,text,text,text,text,timestamptz)'
  ) is null,
  'the entitlement function without the cancellation flag is gone'
);

select ok(
  pg_catalog.to_regprocedure(
    'public.apply_stripe_entitlement_event(text,bigint,text,text,text,text,text,timestamptz,boolean)'
  ) is not null,
  'the entitlement function accepts cancel_at_period_end'
);

insert into auth.users (id, email)
values (
  '33333333-3333-4333-8333-333333333333'::uuid,
  'cancel-flag@example.test'
);

update public.profiles
set stripe_customer_id = 'cus_cancel_flag'
where id = '33333333-3333-4333-8333-333333333333'::uuid;

select pg_catalog.set_config(
  'codewire.cancel_test_epoch',
  pg_catalog.floor(
    extract(epoch from pg_catalog.clock_timestamp())
  )::bigint::text,
  true
);

select is(
  public.apply_stripe_entitlement_event(
    'evt_cancel_flag_on',
    pg_catalog.current_setting('codewire.cancel_test_epoch')::bigint,
    'customer.subscription.updated',
    'cus_cancel_flag',
    'sub_cancel_flag',
    'active',
    'yearly',
    pg_catalog.clock_timestamp() + interval '30 days',
    true
  ),
  'applied',
  'a canceling subscription event is applied'
);

select is(
  (
    select cancel_at_period_end
    from public.profiles
    where id = '33333333-3333-4333-8333-333333333333'::uuid
  ),
  true,
  'the profile records that the subscription cancels at period end'
);

select is(
  public.apply_stripe_entitlement_event(
    'evt_cancel_flag_off',
    pg_catalog.current_setting('codewire.cancel_test_epoch')::bigint + 1,
    'customer.subscription.updated',
    'cus_cancel_flag',
    'sub_cancel_flag',
    'active',
    'yearly',
    pg_catalog.clock_timestamp() + interval '30 days',
    false
  ),
  'applied',
  'a later renewal event is applied'
);

select is(
  (
    select cancel_at_period_end
    from public.profiles
    where id = '33333333-3333-4333-8333-333333333333'::uuid
  ),
  false,
  'the profile records that the subscription renews'
);

select is(
  public.apply_stripe_entitlement_event(
    'evt_cancel_flag_stale',
    pg_catalog.current_setting('codewire.cancel_test_epoch')::bigint,
    'customer.subscription.updated',
    'cus_cancel_flag',
    'sub_cancel_flag',
    'active',
    'yearly',
    pg_catalog.clock_timestamp() + interval '30 days',
    true
  ),
  'stale',
  'an older event does not replace the current cancellation flag'
);

-- Prove the trigger still rejects the flag if a future grant opens profile
-- updates. RLS would otherwise hide the row (auth.uid() is unset) and the
-- UPDATE would succeed by changing nothing, which never fires the trigger.
-- These grants live only in the test transaction.
alter table public.profiles disable row level security;
grant update on public.profiles to authenticated;
grant execute on function private.reject_profile_cancel_flag_write() to authenticated;
select pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);

set local role authenticated;

do $do$
begin
  update public.profiles
  set cancel_at_period_end = true
  where id = '33333333-3333-4333-8333-333333333333'::uuid;
  raise exception using
    errcode = 'P0001',
    message = 'cancel flag update was allowed';
exception
  when insufficient_privilege then
    if sqlerrm is distinct from 'cancel_at_period_end is read-only' then
      raise;
    end if;
end;
$do$;

reset role;

select ok(true, 'an authenticated update cannot change the cancellation flag');

select is(
  (
    select cancel_at_period_end
    from public.profiles
    where id = '33333333-3333-4333-8333-333333333333'::uuid
  ),
  false,
  'the rejected update did not store a cancellation'
);

select * from finish();
rollback;
