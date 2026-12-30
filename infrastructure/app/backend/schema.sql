CREATE TABLE IF NOT EXISTS images (
    image_key TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('cover', 'hero')),
    mime_type TEXT NOT NULL CHECK (mime_type = 'image/jpeg'),
    image_data BYTEA NOT NULL
);
ALTER TABLE stories ADD COLUMN IF NOT EXISTS genre VARCHAR(40) NOT NULL DEFAULT 'General';
ALTER TABLE stories ADD COLUMN IF NOT EXISTS cover_key TEXT REFERENCES images(image_key);
ALTER TABLE stories ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;
CREATE UNIQUE INDEX IF NOT EXISTS users_single_admin ON users(role) WHERE role = 'admin';
CREATE TABLE IF NOT EXISTS favorites (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    story_id INTEGER NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, story_id)
);
CREATE TABLE IF NOT EXISTS auth_sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    csrf_token TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_sessions_expiry ON auth_sessions(expires_at);
