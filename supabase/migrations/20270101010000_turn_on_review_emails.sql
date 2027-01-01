-- Turns on the daily review request emails. The job has failed every day because pg_net, which
-- lets the database call a web address, was never enabled. It also never proved who it was.
-- Safe to run more than once.

create extension if not exists pg_net;

-- A random key made here and kept in the vault. Nobody needs to see or copy it.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'review_job_key') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'review_job_key', 'Lets the daily job run send-review-email');
  end if;
end $$;

create or replace function public.is_review_job(p_key text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'review_job_key' and decrypted_secret = p_key);
$$;
revoke execute on function public.is_review_job(text) from public, anon, authenticated;
grant execute on function public.is_review_job(text) to service_role;

-- Same name as the old job, so this replaces it. 15:00 UTC is mid morning in Indiana.
select cron.schedule('send-review-emails', '0 15 * * *', $job$
  select net.http_post(
    url := 'https://rwvdvobopcfzalfausxg.supabase.co/functions/v1/send-review-email',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-job-key', (select decrypted_secret from vault.decrypted_secrets where name = 'review_job_key')
    ),
    body := '{}'::jsonb
  );
$job$);
