-- backend/src/db/schema.sql
CREATE TABLE users (
  id          SERIAL PRIMARY KEY,
  username    VARCHAR(50) UNIQUE NOT NULL,
  password    TEXT NOT NULL,             -- bcrypt hash
  created_at  TIMESTAMP DEFAULT NOW()
);

CREATE TABLE rooms (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(100) UNIQUE NOT NULL,
  created_by  INTEGER REFERENCES users(id),
  created_at  TIMESTAMP DEFAULT NOW()
);

CREATE TABLE messages (
  id          SERIAL PRIMARY KEY,
  room_id     INTEGER REFERENCES rooms(id) ON DELETE CASCADE,
  user_id     INTEGER REFERENCES users(id),
  content     TEXT NOT NULL,
  created_at  TIMESTAMP DEFAULT NOW()
);

-- Default general room
INSERT INTO rooms (name, created_by) VALUES ('general', NULL);