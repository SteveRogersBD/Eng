CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (email = lower(email)),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX invitations_email_idx ON invitations (email);

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions (user_id);
CREATE INDEX sessions_expiry_idx ON sessions (expires_at);

CREATE TABLE auth_attempts (
  key_hash text PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 1,
  reset_at timestamptz NOT NULL
);
CREATE INDEX auth_attempts_expiry_idx ON auth_attempts (reset_at);

CREATE TABLE papers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id),
  title text NOT NULL CHECK (length(title) BETWEEN 3 AND 240),
  abstract text NOT NULL CHECK (length(abstract) BETWEEN 20 AND 10000),
  publication_date date NOT NULL,
  file_key text NOT NULL UNIQUE,
  file_size integer NOT NULL CHECK (file_size > 0 AND file_size <= 20971520),
  file_sha256 text NOT NULL,
  search_terms text NOT NULL,
  search_document tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', title), 'A') ||
    setweight(to_tsvector('english', search_terms), 'B') ||
    setweight(to_tsvector('english', abstract), 'C')
  ) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX papers_search_idx ON papers USING gin (search_document);
CREATE INDEX papers_publication_idx ON papers (publication_date DESC, id);
CREATE INDEX papers_owner_idx ON papers (owner_id);

CREATE TABLE paper_authors (
  paper_id uuid NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position >= 0),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  PRIMARY KEY (paper_id, position)
);
CREATE TABLE keywords (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE CHECK (length(name) BETWEEN 1 AND 60 AND name = lower(name))
);
CREATE TABLE paper_keywords (
  paper_id uuid NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
  keyword_id bigint NOT NULL REFERENCES keywords(id),
  PRIMARY KEY (paper_id, keyword_id)
);
CREATE INDEX paper_keywords_keyword_idx ON paper_keywords (keyword_id);

CREATE TABLE uploads (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES users(id),
  staging_key text NOT NULL UNIQUE,
  final_key text NOT NULL UNIQUE,
  expected_size integer NOT NULL CHECK (expected_size BETWEEN 1 AND 20971520),
  expected_sha256 text NOT NULL,
  expires_at timestamptz NOT NULL,
  paper_id uuid REFERENCES papers(id) ON DELETE SET NULL,
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX uploads_expiry_idx ON uploads (expires_at);
CREATE INDEX uploads_owner_idx ON uploads (owner_id);

-- A transactional outbox makes cross-provider file deletion retryable.
CREATE TABLE file_cleanup (
  file_key text PRIMARY KEY,
  available_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX file_cleanup_available_idx ON file_cleanup (available_at);

-- Private tables even if accidentally exposed through the temporary host's REST API.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE papers ENABLE ROW LEVEL SECURITY;
ALTER TABLE paper_authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE keywords ENABLE ROW LEVEL SECURITY;
ALTER TABLE paper_keywords ENABLE ROW LEVEL SECURITY;
ALTER TABLE uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE file_cleanup ENABLE ROW LEVEL SECURITY;
