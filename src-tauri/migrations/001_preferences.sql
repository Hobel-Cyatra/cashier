CREATE TABLE preferences (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    theme TEXT NOT NULL CHECK (theme IN ('system', 'light', 'dark'))
) STRICT;

INSERT INTO preferences (id, theme) VALUES (1, 'system');
