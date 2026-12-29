// Crea la primera cuenta de superadmin, o le da ese rol a una cuenta existente.
import { createInterface } from 'node:readline/promises';
import { mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { abrir } from '../src/db.js';
import { crearUsuario } from '../src/auth.js';

const dir = resolve(process.env.DATA_DIR || './data');
mkdirSync(dir, { recursive: true });
const d = abrir(join(dir, 'torneo.db')), rl = createInterface({ input: process.stdin, output: process.stdout });
const p = async (t) => (await rl.question(`${t}: `)).trim();
try {
  const email = (await p('Correo')).toLowerCase(), u = d.get('SELECT * FROM users WHERE email=?', email);
  if (u) {
    if (d.get('SELECT 1 FROM team_members WHERE user_id=?', u.id)) throw new Error('Esa cuenta está en un equipo. Tiene que salir antes.');
    if ((await p(`${u.first_name} ${u.last_name} ya tiene cuenta. ¿Hacerla superadmin? (si/no)`)).toLowerCase().replace('í', 'i') !== 'si') throw new Error('Sin cambios.');
    d.run("UPDATE users SET role='superadmin',verified_at=COALESCE(verified_at,?),active=1 WHERE id=?", Date.now(), u.id);
  } else {
    const b = { email, first_name: await p('Nombre'), last_name: await p('Apellido'), dni: await p('DNI'), birth_date: await p('Fecha de nacimiento (AAAA-MM-DD)') };
    console.log('La contraseña se ve mientras la escribís.');
    b.password = await p('Contraseña (10 caracteres o más)'); b.password2 = await p('Repetir contraseña');
    await crearUsuario(d, b, { role: 'superadmin', verificado: true });
  }
  d.auditar(null, 'Superadmin creado', email);
  console.log('Listo. Ya podés ingresar.');
} catch (e) { console.error(e.message); process.exitCode = 1; }
rl.close(); d.raw.close();
