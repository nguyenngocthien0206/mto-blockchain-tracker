-- 0003: create a profile for every new auth user (SPEC section 4).
-- While no admin exists, the next person to sign up becomes admin; everyone
-- after that starts with role = null and waits for an admin.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  -- Two sign-ups at the same moment must not both become admin.
  perform pg_advisory_xact_lock(727002);

  if not exists (select 1 from public.profiles where role = 'admin') then
    v_role := 'admin';
  end if;

  insert into public.profiles (id, email, full_name, organization, role)
  values (
    new.id,
    new.email,
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'organization'), ''),
    v_role
  );

  if v_role = 'admin' then
    -- No one is signed in during sign-up, so the block's actor is 'system'.
    perform public.append_ledger(
      null,
      'user_role_set',
      'user ' || new.email,
      jsonb_build_object('email', new.email, 'old_role', null, 'new_role', 'admin', 'reason', 'first_user')
    );
  end if;

  return new;
end
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
