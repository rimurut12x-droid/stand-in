CREATE TABLE standins (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  admin_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT '',
  away_from DATE NOT NULL,
  away_to DATE NOT NULL,
  raw_notes TEXT NOT NULL,
  handoff JSONB NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Answers the owner adds later (gap patches, replies to unanswered questions).
-- The stand-in reads these on every question, so it learns while you are away.
CREATE TABLE facts (
  id SERIAL PRIMARY KEY,
  standin_id INTEGER NOT NULL REFERENCES standins(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'owner',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Every question a colleague asks, with how well the stand-in could answer it.
CREATE TABLE questions (
  id SERIAL PRIMARY KEY,
  standin_id INTEGER NOT NULL REFERENCES standins(id) ON DELETE CASCADE,
  asker TEXT NOT NULL DEFAULT '',
  question TEXT NOT NULL,
  answer TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('answered', 'partial', 'unknown')),
  topic TEXT NOT NULL DEFAULT '',
  owner_reply TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);
CREATE INDEX questions_standin_idx ON questions (standin_id, created_at DESC);

-- Pre-departure stress test: questions colleagues will likely ask, graded against the handoff.
CREATE TABLE gaps (
  id SERIAL PRIMARY KEY,
  standin_id INTEGER NOT NULL REFERENCES standins(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  verdict TEXT NOT NULL CHECK (verdict IN ('covered', 'thin', 'missing')),
  why TEXT NOT NULL DEFAULT '',
  patched BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE briefings (
  id SERIAL PRIMARY KEY,
  standin_id INTEGER NOT NULL REFERENCES standins(id) ON DELETE CASCADE,
  body JSONB NOT NULL,
  question_count INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fixed-window rate limits for the public AI endpoints.
CREATE TABLE rate_hits (
  bucket TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  hits INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, window_start)
);
