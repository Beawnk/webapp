-- Closes the RPC route to the signup trigger function.
-- Run any time: nothing in the front-end calls it.
--
-- The Supabase linter flagged handle_new_user (security definer) as callable by
-- anon/authenticated through /rest/v1/rpc/. It only exists for the
-- on_auth_user_created trigger, and Postgres doesn't check EXECUTE for whoever
-- fires a trigger, so signup keeps working.

begin;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

commit;

-- Check:
-- select has_function_privilege('anon', 'public.handle_new_user()', 'execute');  -- false
