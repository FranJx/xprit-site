// Sitio con datos inventados. En esta computadora usa data/demo; publicado, exige DEMO_CLAVE.
import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { crearApp } from '../src/app.js';
import { cifrar } from '../src/auth.js';
import * as R from '../src/reglas.js';
import { aLocal, slug } from '../src/util.js';

// En esta computadora alcanza con una clave conocida. Publicada, la clave se define en DEMO_CLAVE y no queda en el código.
export const CLAVE = process.env.DEMO_CLAVE || 'pesca-demo-2026';
const port = Number(process.env.PORT) || 3000, dataDir = resolve(process.env.DATA_DIR || 'data/demo'), baseUrl = (process.env.BASE_URL || `http://localhost:${port}`).replace(/\/$/, ''), marca = resolve(dataDir, 'torneo.db');
if (process.argv.includes('--nuevo') && existsSync(marca)) rmSync(dataDir, { recursive: true });
const muestra = !['localhost', '127.0.0.1'].includes(new URL(baseUrl).hostname);
if (muestra && (process.env.DEMO_CLAVE ?? '').length < 12) { console.error('Para publicar la demo hay que definir DEMO_CLAVE, de 12 caracteres o más.'); process.exit(1); }
const { app, ctx } = crearApp({ dataDir, baseUrl, muestra, trustProxy: Number(process.env.TRUST_PROXY) || 0 }), { d } = ctx;

if (!d.get('SELECT 1 FROM users')) {
  const h = await cifrar(CLAVE), ahora = Date.now(), H = 3600e3;
  let dni = 30000000;
  const usuario = (nombre, apellido, role = 'pescador', email = `${slug(`${nombre} ${apellido}`).replace(/-/g, '.')}@example.com`) => {
    const id = Number(d.run('INSERT INTO users(email,dni,first_name,last_name,birth_date,password_hash,role,verified_at,created_at) VALUES(?,?,?,?,?,?,?,?,?)', email, String(++dni), nombre, apellido, `19${70 + (dni % 29)}-05-14`, h, role, ahora, ahora).lastInsertRowid);
    return d.get('SELECT * FROM users WHERE id=?', id);
  };
  const jefe = usuario('Super', 'Admin', 'superadmin', 'super@example.com');
  usuario('Alicia', 'Organiza', 'admin', 'admin@example.com');
  const fiscal = usuario('Rubén', 'Fiscal', 'fiscal', 'fiscal@example.com');
  const equipos = [['Los Baqueanos', 'La Porfiada', 'Marta Sosa', 'Hugo Vera', 'Iván Sosa'], ['Remanso Norte', 'Doña Elena', 'Julio Paz', 'Carla Ríos'], ['Anzuelo Terco', 'El Biguá', 'Nora Luna', 'Raúl Godoy', 'Tomás Luna'],
    ['Puerto Viejo', 'Yaguareté', 'Omar Leiva', 'Lucía Mena'], ['La Correntada', 'Camalote', 'Pedro Ayala', 'Sofía Ayala'], ['Barranca Alta', 'Martín Pescador', 'Darío Funes', 'Elsa Toledo', 'Bruno Toledo']].map(([n, barco, ...g], i) => {
    const us = g.map((x) => usuario(...x.split(' ')));
    R.crearEquipo(d, us[0], n);
    us.slice(1).forEach((u) => R.unirse(d, u, R.equipoDe(d, us[0].id).code));
    R.guardarBarco(d, us[0], { name: barco, plate: `DEMO${100 + i}`, capacity: 5, length_m: '6,2', engine_hp: 60 });
    return us[0];
  });
  d.ajustar('contact_place', 'Demostración con datos inventados'); d.ajustar('site_name', 'Club Náutico Eldorado');
  usuario('Pablo', 'Pescador', 'pescador', 'pescador@example.com');
  let semilla = 7; const az = (n) => (semilla = (semilla * 16807) % 2147483647) % n;
  const crear = (name, place, ini, horas) => {
    const [date] = aLocal(ini).split('T'), en = aLocal(Math.min(ini, ahora - 864e5));
    const id = R.guardarTorneo(d, { name, place, description: 'Competencia de ejemplo con datos inventados.', date, from: '08:00', to: '18:00', enroll_date: en.slice(0, 10), enroll_time: '07:00', min_crew: 2, max_crew: 4, grace_min: 30, live_public: 1 });
    // El horario se ajusta directo para que la demo siempre arranque con una fecha en curso.
    d.run("UPDATE tournaments SET status='publicado',starts_at=?,ends_at=?,closes_at=?,enroll_until=? WHERE id=?", ini, ini + horas * H, ini + horas * H + H / 2, ini > ahora ? ini - 864e5 : ini, id);
    R.asignarFiscales(d, id, [fiscal.id]);
    return id;
  };
  const jugar = (id, ini, horas, cuantas, quienes = equipos) => {
    const sp = d.all('SELECT species_id id FROM tournament_species WHERE tournament_id=? ORDER BY points', id);
    quienes.forEach((c) => R.resolver(d, R.inscribir(d, c, id, ini - H), 'aprobar'));
    const rs = d.all('SELECT id FROM registrations WHERE tournament_id=?', id);
    for (let i = 0; i < cuantas; i++) R.cargar(d, fiscal, id, { uid: `demo-${id}-${i}`.padEnd(20, 'x'), registration_id: rs[az(rs.length)].id, species_id: sp[Math.min(az(8), az(8))].id, quantity: 1 + az(3) }, ini + ((i + 1) / (cuantas + 1)) * horas * H);
  };
  for (const [n, l, dias] of [['Apertura de temporada', 'Bajada municipal', 90], ['Copa del Remanso', 'Club de pescadores', 40]]) {
    const ini = ahora - dias * 864e5, id = crear(n, l, ini, 8); jugar(id, ini, 8, 34); R.cambiarEstado(d, id, 'finalizar', ini + 9 * H);
  }
  // Un torneo grande, para ver la tabla con 50 equipos.
  const N = 'Agustín Ana Andrés Beatriz Carlos Cecilia Daniel Diego Elena Emilio Esteban Fabián Federico Florencia Gabriel Gastón Graciela Héctor Horacio Ignacio Irene Javier Joaquín Jorge Laura Leandro Lorena Luis Marcelo Mariana Mario Matías Mónica Néstor Norma Oscar Pamela Ramón Ricardo Rosa Sergio Silvia Teresa Walter'.split(' ');
  const A = 'Acosta Benítez Cabrera Duarte Escobar Ferreyra Giménez Herrera Ibarra Krause López Medina Núñez Ojeda Pereyra Quiroga Rojas Silva Torres Villalba Zárate Bogado Chávez'.split(' ');
  const todos = [...equipos];
  'El Anzuelo de Oro|La Boya|Aguas Arriba|Remolino|Los Dorados|Caña y Reel|La Tararira|Puerto Bonito|Los Surubíes|Isla Grande|Costa Brava|El Camalotal|Río Bravo|Los Pacuceros|La Línea Firme|Aguas Claras|El Muelle|Los del Alba|Barra del Río|La Creciente|Los Timoneles|Viento Norte|El Espinel|Monte y Río|Los Boteros|La Corredera|Tierra Colorada|El Remo|Punta Arena|Los Isleros|La Carnada|Selva y Agua|Los Mojarreros|El Pique|La Ribera|Los Garceros|Arroyo Hondo|El Yacaré|Los Navegantes|La Restinga|Sol Naciente|El Fondeadero|Los Troperos del Río|La Última Boya'.split('|').forEach((nombre, i) => {
    const us = [0, 1, 2].map((j) => { const k = i * 3 + j; return usuario(N[k % N.length], A[(k * 7 + Math.floor(k / N.length)) % A.length]); });
    R.crearEquipo(d, us[0], nombre);
    us.slice(1).forEach((u) => R.unirse(d, u, R.equipoDe(d, us[0].id).code));
    R.guardarBarco(d, us[0], { name: `Lancha ${i + 7}`, plate: `DEMO${200 + i}`, capacity: 5, length_m: '5,8', engine_hp: 50 });
    todos.push(us[0]);
  });
  const g0 = ahora - 2 * 864e5, grande = crear('Torneo Provincial de Pesca Embarcada', 'Río Paraná, Eldorado', g0, 12);
  jugar(grande, g0, 12, 260, todos); R.cambiarEstado(d, grande, 'finalizar', g0 + 13 * H);
  const ini = ahora - 3 * H; jugar(crear('Gran Final Provincial', 'Costanera central', ini, 8), ini, 3, 26);
  crear('Nocturna de verano', 'Muelle viejo', ahora + 21 * 864e5, 6);
  d.auditar(jefe, 'Datos de demostración creados');
}
app.listen(port, process.env.HOST || '127.0.0.1', (e) => {
  if (e) { console.error(e.message); process.exit(1); }
  console.log(`Demo en ${baseUrl}\nCuentas: super@example.com, admin@example.com, fiscal@example.com, pescador@example.com, marta.sosa@example.com (capitana)\nLa contraseña es DEMO_CLAVE o, en esta computadora, la que figura en scripts/demo.js. Para empezar de cero: npm run demo -- --nuevo`);
});
