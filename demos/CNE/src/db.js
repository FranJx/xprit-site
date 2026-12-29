import { DatabaseSync } from 'node:sqlite';

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, dni TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL, last_name TEXT NOT NULL, birth_date TEXT NOT NULL, phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'pescador' CHECK(role IN('pescador','fiscal','admin','superadmin')),
  verified_at INTEGER, active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL, flash TEXT);
CREATE TABLE IF NOT EXISTS email_tokens(
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN('verificar','clave')), expires_at INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS teams(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  captain_id INTEGER REFERENCES users(id) ON DELETE SET NULL, code TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS team_members(
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE, joined_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS boats(
  team_id INTEGER PRIMARY KEY REFERENCES teams(id) ON DELETE CASCADE,
  name TEXT NOT NULL, plate TEXT NOT NULL UNIQUE, length_m REAL, engine_hp REAL, capacity INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS species(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, points REAL NOT NULL CHECK(points>=0),
  min_cm REAL, active INTEGER NOT NULL DEFAULT 1);

CREATE TABLE IF NOT EXISTS tournaments(
  id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, place TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  year INTEGER NOT NULL, starts_at INTEGER NOT NULL, ends_at INTEGER NOT NULL, grace_min INTEGER NOT NULL DEFAULT 30,
  closes_at INTEGER NOT NULL, enroll_until INTEGER NOT NULL,
  min_crew INTEGER NOT NULL DEFAULT 2, max_crew INTEGER NOT NULL DEFAULT 4,
  live_public INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'borrador' CHECK(status IN('borrador','publicado','finalizado','cancelado')),
  finalized_at INTEGER);
CREATE TABLE IF NOT EXISTS tournament_species(
  tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  species_id INTEGER NOT NULL REFERENCES species(id), points REAL NOT NULL CHECK(points>=0), min_cm REAL,
  active INTEGER NOT NULL DEFAULT 1, PRIMARY KEY(tournament_id,species_id));
CREATE TABLE IF NOT EXISTS tournament_fiscals(
  tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(tournament_id,user_id));

CREATE TABLE IF NOT EXISTS registrations(
  id INTEGER PRIMARY KEY, tournament_id INTEGER NOT NULL REFERENCES tournaments(id), team_id INTEGER NOT NULL REFERENCES teams(id),
  team_name TEXT NOT NULL, boat_name TEXT NOT NULL, boat_plate TEXT NOT NULL, number INTEGER,
  status TEXT NOT NULL DEFAULT 'pendiente' CHECK(status IN('pendiente','aprobada','rechazada','baja','descalificada')),
  reason TEXT, created_at INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS reg_equipo ON registrations(tournament_id,team_id) WHERE status IN('pendiente','aprobada','descalificada');
CREATE UNIQUE INDEX IF NOT EXISTS reg_barco ON registrations(tournament_id,boat_plate) WHERE status IN('pendiente','aprobada','descalificada');
CREATE UNIQUE INDEX IF NOT EXISTS reg_numero ON registrations(tournament_id,number);
CREATE TABLE IF NOT EXISTS registration_members(
  registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  tournament_id INTEGER NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id),
  PRIMARY KEY(tournament_id,user_id));

CREATE TABLE IF NOT EXISTS catches(
  id INTEGER PRIMARY KEY, uid TEXT NOT NULL UNIQUE, tournament_id INTEGER NOT NULL,
  registration_id INTEGER NOT NULL REFERENCES registrations(id), species_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity>0), size_cm REAL,
  fiscal_id INTEGER NOT NULL REFERENCES users(id), delivered_at INTEGER NOT NULL, created_at INTEGER NOT NULL,
  voided_at INTEGER, voided_by INTEGER REFERENCES users(id), void_reason TEXT,
  FOREIGN KEY(tournament_id,species_id) REFERENCES tournament_species(tournament_id,species_id));
CREATE INDEX IF NOT EXISTS catches_reg ON catches(registration_id);
CREATE INDEX IF NOT EXISTS catches_torneo ON catches(tournament_id,created_at);

CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS messages(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS gallery(id INTEGER PRIMARY KEY, file TEXT NOT NULL, caption TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sponsors(
  id INTEGER PRIMARY KEY, tournament_id INTEGER REFERENCES tournaments(id) ON DELETE CASCADE, -- sin competencia: sponsor general
  name TEXT NOT NULL, url TEXT NOT NULL DEFAULT '', file TEXT NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS audit(
  id INTEGER PRIMARY KEY, at INTEGER NOT NULL, user_id INTEGER, who TEXT NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '');
`;

// Valores provisorios: se reemplazan desde Administración > Especies cuando llegue la planilla oficial.
const ESPECIES = [
  ['Dorado', 100, 65], ['Surubí', 90, 85], ['Pacú', 80, 45], ['Tararira', 50, 35],
  ['Patí', 45, 45], ['Boga', 40, 35], ['Armado', 30, 35], ['Sábalo', 20, 34],
];

const AJUSTES = {
  site_name: 'Torneo Provincial de Pesca',
  tagline: 'Pesca embarcada por equipos, con puntaje en vivo.',
  about: 'Los equipos salen con su embarcación, llevan cada pieza viva al fiscal y suman puntos según la especie. La tabla se actualiza con cada carga y cualquiera puede seguirla desde su teléfono.',
  contact_email: '', contact_phone: '', contact_place: '',
  rules: `Compiten equipos inscriptos, cada uno con una sola embarcación.
Una persona o una embarcación no puede figurar en dos equipos de la misma competencia.
Solo suman las piezas que llegan vivas al fiscal, dentro de la franja horaria.
El fiscal registra especie y cantidad, y el sistema calcula los puntos.
Si hay empate en puntos, queda primero el equipo con más piezas. Si sigue el empate, el que entregó antes su última pieza.
Una carga equivocada se anula con motivo y queda registrada.
El ranking anual suma los puntos de todas las competencias finalizadas del año.`,
  cover: '', maintenance: '0', provisional: '1',
};

export function abrir(ruta) {
  const raw = new DatabaseSync(ruta, { timeout: 5000 });
  raw.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
  raw.exec(ESQUEMA);
  const cache = new Map();
  const st = (sql) => { let s = cache.get(sql); if (!s) cache.set(sql, s = raw.prepare(sql)); return s; };
  const v = (p) => p.map((x) => (x === undefined ? null : typeof x === 'boolean' ? +x : x));
  let dentro = false;
  const d = {
    raw,
    all: (sql, ...p) => st(sql).all(...v(p)),
    get: (sql, ...p) => st(sql).get(...v(p)),
    run: (sql, ...p) => st(sql).run(...v(p)),
    // fn tiene que ser síncrona: así ninguna otra petición se mete en el medio.
    tx(fn) {
      if (dentro) return fn();
      raw.exec('BEGIN IMMEDIATE'); dentro = true;
      try { const r = fn(); raw.exec('COMMIT'); return r; }
      catch (e) { raw.exec('ROLLBACK'); throw e; }
      finally { dentro = false; }
    },
    ajustes: () => Object.fromEntries(d.all('SELECT key,value FROM settings').map((r) => [r.key, r.value])),
    ajustar: (k, val) => d.run('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, String(val)),
    auditar: (u, accion, detalle = '') => d.run('INSERT INTO audit(at,user_id,who,action,detail) VALUES(?,?,?,?,?)',
      Date.now(), u?.id, u ? `${u.first_name} ${u.last_name}` : 'Sistema', accion, detalle),
  };
  // Bases creadas cuando todo sponsor pertenecía a una competencia.
  if (d.all('PRAGMA table_info(sponsors)').find((c) => c.name === 'tournament_id').notnull) d.tx(() => {
    raw.exec('ALTER TABLE sponsors RENAME TO sponsors_viejo');
    raw.exec(ESQUEMA);
    raw.exec('INSERT INTO sponsors SELECT * FROM sponsors_viejo; DROP TABLE sponsors_viejo;');
  });
  d.tx(() => {
    if (!d.get('SELECT 1 FROM settings LIMIT 1'))
      for (const e of ESPECIES) d.run('INSERT INTO species(name,points,min_cm) VALUES(?,?,?)', ...e);
    for (const [k, val] of Object.entries(AJUSTES)) d.run('INSERT OR IGNORE INTO settings VALUES(?,?)', k, val);
  });
  return d;
}
