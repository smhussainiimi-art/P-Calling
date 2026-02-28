create extension if not exists pgcrypto;

create table if not exists agents (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  is_available boolean not null default true,
  last_call_time timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  virtual_number text not null,
  agent_ids uuid[] not null default '{}',
  distribution_mode text not null default 'round-robin',
  sticky_agent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  crm_popup_webhook text not null default '',
  post_call_webhook text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists virtual_numbers (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  country_iso text not null default '',
  area_code text not null default '',
  type text not null default 'local',
  team_id uuid null references teams(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists call_logs (
  id uuid primary key default gen_random_uuid(),
  call_uuid text null,
  caller_number text null,
  dialed_number text null,
  duration integer not null default 0,
  recording_url text null,
  answered_by text null,
  agent_answered text null,
  call_status text null,
  event_timestamp timestamptz not null default now(),
  team_id uuid null references teams(id) on delete set null,
  team_name text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_call_logs_event_timestamp on call_logs(event_timestamp desc);
create index if not exists idx_call_logs_team_id on call_logs(team_id);
create index if not exists idx_call_logs_call_uuid on call_logs(call_uuid);
create index if not exists idx_virtual_numbers_number on virtual_numbers(number);
create index if not exists idx_teams_virtual_number on teams(virtual_number);
