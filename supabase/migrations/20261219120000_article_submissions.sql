-- Articles sent through dailypaths.org/submit/. Private: only the server-side
-- function (service role) can read or write them. Nothing here is published;
-- the editor publishes an accepted piece from the article editor.
create table if not exists public.article_submissions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  title text not null check (char_length(title) between 1 and 140),
  author_name text not null check (char_length(author_name) between 1 and 60),
  email text not null check (char_length(email) <= 254),
  body text not null check (char_length(body) between 200 and 40000),
  status text not null default 'new' check (status in ('new', 'accepted', 'declined')),
  sender_bucket text not null
);
alter table public.article_submissions enable row level security;
revoke all on public.article_submissions from anon, authenticated;
create index if not exists article_submissions_bucket_idx on public.article_submissions (sender_bucket, created_at);
