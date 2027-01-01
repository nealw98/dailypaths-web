-- One reminder, two days after sign-up, to people who have not confirmed their address (newsletter-remind function).
-- Switched OFF here: nothing is sent until reminder_enabled is 'true' AND reminder_since is a date.
alter table public.newsletter_subscribers add column reminder_sent_at timestamptz;
comment on column public.newsletter_subscribers.reminder_sent_at is 'When the single confirmation reminder was sent. Once set, no other reminder is ever sent to this address.';

-- reminder_since: only confirmation emails sent on or after this moment are followed up. It decides what happens to older sign-ups.
insert into public.newsletter_config(key, value) values
  ('reminder_enabled', 'false'),
  ('reminder_since', '')
on conflict (key) do nothing;

-- Hourly, so each person hears about 48 hours after signing up, at around the same time of day. Does nothing while switched off.
select cron.schedule(
  'newsletter-remind',
  '20 * * * *',
  $job$select net.http_post(
    url := 'https://ofmqgqaoubsiwujgvcil.supabase.co/functions/v1/newsletter-remind',
    headers := jsonb_build_object('Content-Type','application/json','x-send-secret',(select value from public.newsletter_config where key='send_secret')),
    body := '{"mode":"send"}'::jsonb
  ) where exists (select 1 from public.newsletter_config where key='reminder_enabled' and value='true')$job$
);
