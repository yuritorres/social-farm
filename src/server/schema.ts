/** O que o esquema usa do banco. O `node:sqlite` do Mac e o SQLite do Android (`src/android/db.ts`) atendem. */
export interface SchemaDatabase {
  exec: (sql: string) => void
  prepare: (sql: string) => { get: () => Record<string, unknown> | undefined }
  readonly isTransaction: boolean
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS personas (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    about TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS photos (
    id INTEGER PRIMARY KEY,
    persona_id INTEGER NOT NULL REFERENCES personas(id) ON DELETE CASCADE,
    file TEXT NOT NULL,
    is_main INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY,
    persona_id INTEGER NOT NULL REFERENCES personas(id) ON DELETE CASCADE,
    handle TEXT NOT NULL UNIQUE,
    nickname TEXT,
    bio TEXT,
    avatar_file TEXT,
    followers INTEGER,
    likes INTEGER,
    video_count INTEGER,
    last_attempt_at INTEGER,
    last_synced_at INTEGER,
    last_error TEXT
  );
  CREATE TABLE IF NOT EXISTS account_snapshots (
    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    day TEXT NOT NULL,
    followers INTEGER NOT NULL,
    likes INTEGER NOT NULL,
    video_count INTEGER NOT NULL,
    PRIMARY KEY (account_id, day)
  ) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS videos (
    id TEXT PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    posted_at INTEGER NOT NULL,
    duration INTEGER,
    cover_file TEXT,
    views INTEGER NOT NULL,
    likes INTEGER NOT NULL,
    comments INTEGER NOT NULL,
    shares INTEGER NOT NULL,
    saves INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS videos_by_account ON videos (account_id, posted_at DESC);
  CREATE TABLE IF NOT EXISTS video_snapshots (
    video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
    day TEXT NOT NULL,
    views INTEGER NOT NULL,
    likes INTEGER NOT NULL,
    comments INTEGER NOT NULL,
    shares INTEGER NOT NULL,
    saves INTEGER NOT NULL,
    PRIMARY KEY (video_id, day)
  ) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS warmup_sessions (
    id INTEGER PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    started_at INTEGER NOT NULL,
    minutes INTEGER NOT NULL,
    videos_watched INTEGER NOT NULL DEFAULT 0,
    likes INTEGER NOT NULL DEFAULT 0,
    comments INTEGER NOT NULL DEFAULT 0,
    follows INTEGER NOT NULL DEFAULT 0,
    saves INTEGER NOT NULL DEFAULT 0,
    searches TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    warning TEXT NOT NULL DEFAULT '',
    UNIQUE (account_id, started_at)
  );
  CREATE TABLE IF NOT EXISTS warmup_rule (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    days INTEGER NOT NULL,
    minutes INTEGER NOT NULL,
    pause_days INTEGER NOT NULL
  );
  INSERT OR IGNORE INTO warmup_rule (id, days, minutes, pause_days) VALUES (1, 7, 100, 7);
`

// Alterações em tabelas que já existem. A posição na lista é a versão do banco: só acrescente no fim.
const MIGRATIONS = [
  'ALTER TABLE accounts ADD COLUMN marked_warm_at INTEGER',
  'ALTER TABLE warmup_sessions ADD COLUMN videos_partial INTEGER NOT NULL DEFAULT 0',
  // A restrição UNIQUE antiga valia para o @ sozinho. Mantenha os IDs de vídeos, medições e sessões.
  `CREATE TABLE accounts_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    persona_id INTEGER NOT NULL REFERENCES personas(id) ON DELETE CASCADE,
    platform TEXT NOT NULL DEFAULT 'tiktok' CHECK (platform IN ('tiktok', 'instagram')),
    handle TEXT NOT NULL,
    nickname TEXT,
    bio TEXT,
    avatar_file TEXT,
    followers INTEGER,
    likes INTEGER,
    video_count INTEGER,
    last_attempt_at INTEGER,
    last_synced_at INTEGER,
    last_error TEXT,
    marked_warm_at INTEGER,
    UNIQUE (platform, handle)
  );
  INSERT INTO accounts_new (id, persona_id, handle, nickname, bio, avatar_file, followers, likes,
    video_count, last_attempt_at, last_synced_at, last_error, marked_warm_at)
  SELECT id, persona_id, handle, nickname, bio, avatar_file, followers, likes,
    video_count, last_attempt_at, last_synced_at, last_error, marked_warm_at FROM accounts;
  DROP TABLE accounts;
  ALTER TABLE accounts_new RENAME TO accounts`,
  `CREATE TABLE posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    caption TEXT NOT NULL DEFAULT '',
    scheduled_at INTEGER NOT NULL,
    video_file TEXT,
    video_name TEXT,
    published_at INTEGER
  )`,
]

export const migrate = (database: SchemaDatabase): void => {
  const schemaVersion = (): number => Number(database.prepare('PRAGMA user_version').get()?.user_version)
  if (schemaVersion() >= MIGRATIONS.length) return
  // Evita que DROP TABLE apague os registros dependentes por ON DELETE CASCADE.
  database.exec('PRAGMA foreign_keys = OFF')
  try {
    database.exec('BEGIN IMMEDIATE')
    const version = schemaVersion()
    for (const [index, sql] of MIGRATIONS.entries()) {
      if (index >= version) database.exec(`${sql}; PRAGMA user_version = ${index + 1}`)
    }
    if (version < MIGRATIONS.length && database.prepare('PRAGMA foreign_key_check').get())
      throw new Error('A migração encontrou registros sem vínculo.')
    database.exec('COMMIT')
  } catch (error) {
    if (database.isTransaction) database.exec('ROLLBACK')
    throw error
  } finally {
    database.exec('PRAGMA foreign_keys = ON')
  }
}

/** Cria as tabelas que faltam e aplica as migrações pendentes. */
export const prepareSchema = (database: SchemaDatabase): void => {
  database.exec(SCHEMA)
  migrate(database)
}
