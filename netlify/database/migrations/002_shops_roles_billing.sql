-- Aligne la base sur src/db/schema.ts : connexion Google, rôles, isolation par boutique et paiements SasPay.
ALTER TABLE sessions DROP CONSTRAINT sessions_user_id_fkey;
ALTER TABLE subscriptions DROP CONSTRAINT subscriptions_user_id_fkey;

-- Les comptes Google n'ont ni numéro international ni mot de passe.
ALTER TABLE users DROP CONSTRAINT users_phone_check;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

ALTER TABLE users ALTER COLUMN id DROP DEFAULT;
ALTER TABLE users ALTER COLUMN id TYPE TEXT USING id::text;
ALTER TABLE sessions ALTER COLUMN user_id TYPE TEXT USING user_id::text;
ALTER TABLE subscriptions ALTER COLUMN user_id TYPE TEXT USING user_id::text;

ALTER TABLE users
  ADD COLUMN shop_id TEXT,
  ADD COLUMN uid TEXT UNIQUE,
  ADD COLUMN email TEXT,
  ADD COLUMN name TEXT NOT NULL DEFAULT 'Propriétaire',
  ADD COLUMN role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'manager', 'cashier')),
  ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN trial_ends_at TEXT,
  ADD COLUMN paid_until TEXT;

-- Chaque compte existant devient propriétaire de sa propre boutique et garde son abonnement.
UPDATE users SET shop_id = id;

UPDATE users
SET trial_ends_at = to_char(s.trial_ends_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    paid_until = to_char(s.paid_until AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
FROM subscriptions s
WHERE s.user_id = users.id;

UPDATE users
SET trial_ends_at = to_char((created_at + INTERVAL '7 days') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
WHERE trial_ends_at IS NULL;

ALTER TABLE users ALTER COLUMN shop_id SET NOT NULL;
ALTER TABLE users ALTER COLUMN trial_ends_at SET NOT NULL;
CREATE INDEX users_shop_id_idx ON users (shop_id);

-- Les abonnements sont désormais portés par les comptes (copiés ci-dessus).
DROP TABLE subscriptions;

-- Horodatages en UTC sans fuseau, comme dans le schéma Drizzle.
ALTER TABLE users ALTER COLUMN created_at TYPE TIMESTAMP USING created_at AT TIME ZONE 'UTC';
ALTER TABLE sessions ALTER COLUMN created_at TYPE TIMESTAMP USING created_at AT TIME ZONE 'UTC';
ALTER TABLE sessions ALTER COLUMN expires_at TYPE TIMESTAMP USING expires_at AT TIME ZONE 'UTC';
ALTER TABLE auth_attempts ALTER COLUMN resets_at TYPE TIMESTAMP USING resets_at AT TIME ZONE 'UTC';

ALTER TABLE sessions
  ADD CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE;

CREATE TABLE checkouts (
  session_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  checkout_url TEXT NOT NULL,
  amount TEXT NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  kind TEXT NOT NULL DEFAULT 'checkout',
  payment_id TEXT,
  charged TEXT,
  net_amount TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE INDEX checkouts_user_id_idx ON checkouts (user_id);

-- Une référence de paiement ne peut prolonger un abonnement qu'une seule fois.
CREATE TABLE processed_payments (
  payment_ref TEXT PRIMARY KEY,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);
