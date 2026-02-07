-- Create tables
create table categories (
  id uuid primary key,
  user_id uuid not null references auth.users(id),
  name text not null,
  "order" int not null default 0,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table links (
  id uuid primary key,
  category_id uuid not null references categories(id) on delete cascade,
  title text not null,
  url text not null,
  icon_data text,
  "order" int not null default 0,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS
alter table categories enable row level security;
alter table links enable row level security;

create policy "Users can manage their own categories" on categories
  for all using (auth.uid() = user_id);

create policy "Users can manage links of their categories" on links
  for all using (
    category_id in (select id from categories where user_id = auth.uid())
  )
  with check (
    category_id in (select id from categories where user_id = auth.uid())
  );

-- Realtime
alter publication supabase_realtime add table categories;
alter publication supabase_realtime add table links;
