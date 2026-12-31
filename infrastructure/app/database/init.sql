CREATE TABLE IF NOT EXISTS stories (
    id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO stories (title, content)
VALUES
    ('The First Adventure', 'Every great adventure begins with a small step.'),
    ('A New Beginning', 'Today is a new opportunity to create something great.');
