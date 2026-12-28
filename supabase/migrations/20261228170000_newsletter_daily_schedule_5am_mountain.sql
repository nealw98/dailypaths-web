-- Daily email at 5:00 AM Mountain, all year (Neal, Dec 28). Supersedes 20261003010000 (5:00 AM Eastern).
-- The job fires at BOTH 11:00 and 12:00 UTC; the "where" lets only the run that lands on 5 AM in Denver call the function.
-- The call is not marked "scheduled", because the function's own clock check expects 5 AM in New York.
select cron.schedule(
  'newsletter-daily',
  '0 11,12 * * *',
  $job$select net.http_post(
    url := 'https://ofmqgqaoubsiwujgvcil.supabase.co/functions/v1/newsletter-daily',
    headers := jsonb_build_object('Content-Type','application/json','x-send-secret',(select value from public.newsletter_config where key='send_secret')),
    body := '{"mode":"send"}'::jsonb
  )
  where extract(hour from now() at time zone 'America/Denver') = 5$job$
);
