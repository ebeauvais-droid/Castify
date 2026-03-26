-- ============================================================
--  CASTIFY — Script SQL Supabase
--  Copiez-collez ce code dans l'éditeur SQL de Supabase
-- ============================================================

-- 1. TABLE : Intermittents
create table if not exists intermittents (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz default now(),
  prenom      text not null,
  nom         text not null,
  email       text not null unique,
  telephone   text,
  metier      text,
  ville       text,
  notes       text,
  statut      text default 'non_renseigne',
  tarif       integer
);

-- 2. TABLE : Demandes
create table if not exists demandes (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz default now(),
  created_by       uuid references auth.users(id),
  nom_projet       text not null,
  date_tournage    date,
  heure_debut      text,
  lieu             text,
  type_production  text,
  profil           text,
  nb_personnes     integer default 1,
  tarif            integer,
  details          text,
  statut           text default 'en_cours'
);

-- 3. TABLE : Réponses
create table if not exists reponses (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz default now(),
  updated_at       timestamptz default now(),
  demande_id       uuid references demandes(id) on delete cascade,
  intermittent_id  uuid references intermittents(id) on delete cascade,
  reponse          text default 'en_attente',
  unique (demande_id, intermittent_id)
);

-- 4. TABLE : Disponibilités
create table if not exists disponibilites (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz default now(),
  intermittent_id  uuid references intermittents(id) on delete cascade,
  date             date not null,
  etat             text not null,
  unique (intermittent_id, date)
);

-- ============================================================
--  SÉCURITÉ (Row Level Security)
--  Permet à chacun de lire/écrire ses propres données
-- ============================================================

alter table intermittents    enable row level security;
alter table demandes         enable row level security;
alter table reponses         enable row level security;
alter table disponibilites   enable row level security;

-- Intermittents : lecture publique, écriture authentifiée
create policy "Lecture intermittents" on intermittents for select using (true);
create policy "Ajout intermittents"   on intermittents for insert with check (auth.role() = 'authenticated');
create policy "Modif intermittents"   on intermittents for update using (auth.role() = 'authenticated');

-- Demandes : lecture/écriture authentifiée
create policy "Lecture demandes" on demandes for select using (auth.role() = 'authenticated');
create policy "Créer demandes"   on demandes for insert with check (auth.role() = 'authenticated');
create policy "Modifier demandes" on demandes for update using (auth.role() = 'authenticated');

-- Réponses : lecture/écriture authentifiée
create policy "Lecture réponses" on reponses for select using (auth.role() = 'authenticated');
create policy "Créer réponses"   on reponses for insert with check (auth.role() = 'authenticated');
create policy "Modifier réponses" on reponses for update using (auth.role() = 'authenticated');

-- Disponibilités : lecture/écriture authentifiée
create policy "Lecture dispos" on disponibilites for select using (auth.role() = 'authenticated');
create policy "Gérer dispos"   on disponibilites for insert with check (auth.role() = 'authenticated');
create policy "Modifier dispos" on disponibilites for update using (auth.role() = 'authenticated');
