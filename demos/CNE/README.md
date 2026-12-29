# Torneo Provincial de Pesca

Web del torneo: portada, cuentas, equipos con embarcación, carga de piezas por fiscales, tabla en vivo, rankings y administración. Necesita Node 24 o más nuevo. La base es SQLite, no hay que instalar nada aparte.

## Probarla

```
npm install
npm run demo
```

Abre en http://localhost:3000 con competencias y equipos inventados. Las cuentas aparecen en la terminal y la contraseña está en `scripts/demo.js`. Para empezar de cero: `npm run demo -- --nuevo`.

## Usarla de verdad

1. Copiar `.env.example` como `.env` y completar el dominio y el correo (SMTP).
2. `npm run superadmin` crea la primera cuenta de superadmin.
3. `npm start`.

Detrás de nginx o Caddy, con https: `BASE_URL` con el dominio, `TRUST_PROXY=1` y `NODE_ENV=production`. Sin SMTP los correos no se envían: quedan como archivos en `data/correos`, y en producción la app no arranca.

`data/` guarda la base y las fotos. Hay que respaldarla y tiene que estar en un disco persistente. La app corre en un solo proceso.

### Dentro de otro sitio

Si `BASE_URL` tiene una carpeta, por ejemplo `https://www.xprit-robotics.com/demos/CNE`, la web funciona entera bajo esa ruta. El sitio principal tiene que reenviar `/demos/CNE` y todo lo que cuelga de ahí, sin quitar el prefijo. La demo acepta `BASE_URL`, `DATA_DIR`, `HOST`, `PORT` y `TRUST_PROXY`.

Fuera de `localhost`, la demo exige `DEMO_CLAVE` (12 caracteres o más), no permite registrarse, recuperar contraseña ni mandar mensajes, y pide a los buscadores que no la indexen.

### Publicar la muestra en Railway

Es un segundo servicio dentro del mismo proyecto que xprit-site.

1. **New > GitHub Repo > xprit-site**. En Settings: nombre `cne`, Root Directory `/demos/CNE`, Watch Paths `/demos/CNE/**`. No hace falta dominio público ni volumen: los datos inventados se crean de nuevo en cada arranque.
2. Variables del servicio `cne`:

   ```
   BASE_URL=https://www.xprit-robotics.com/demos/CNE
   DEMO_CLAVE=(una clave propia, de 12 caracteres o más)
   HOST=::
   PORT=3000
   TRUST_PROXY=1
   ```
3. En el servicio de xprit-site, agregar `CNE_URL=http://cne.railway.internal:3000` (el nombre exacto figura en Settings > Networking de `cne`) y volver a desplegarlo: la dirección se fija al compilar.

## Roles

| Rol | Qué hace |
| --- | --- |
| Pescador | Arma o se suma a un equipo, registra la embarcación, inscribe al equipo |
| Fiscal | Carga piezas en las competencias donde lo asignaron y anula sus propias cargas |
| Admin | Competencias, puntos, inscripciones, fiscales, sponsors, correcciones, usuarios, mensajes, fotos |
| Superadmin | Todo lo anterior, más admins, textos del sitio, mantenimiento, copia de seguridad y actividad |

Todos se registran como pescadores. Un admin convierte una cuenta en fiscal, y solo el superadmin nombra admins.

## Reglas que aplica el sistema

- Una persona, un equipo o una lancha entra una sola vez por competencia. La inscripción la aprueba un admin, que asigna el número.
- Cada competencia copia los puntos por defecto al crearse. Cambiarlos en la competencia recalcula su tabla; cambiar los valores por defecto no toca las existentes.
- Se carga desde el inicio hasta el cierre más los minutos extra. Al vencer, la competencia se finaliza sola y suma al ranking.
- Desempate: más piezas y, si sigue, quien entregó antes su última pieza.
- Una competencia cerrada se reabre por dos horas para corregir. Mientras tanto sale del ranking.
- El ranking anual suma los puntos de las competencias finalizadas del año. En el de pescadores, cada integrante suma lo que hizo su equipo.
- Sin señal, las cargas del fiscal quedan en su teléfono y se envían solas al volver la conexión, sin duplicarse. La pantalla tiene que estar abierta de antes.

## Planilla de puntos

Administración > Especies > Importar planilla. Se pegan las filas desde Excel: especie, puntos y medida mínima (opcional).

## Código

- `src/reglas.js`: reglas del torneo, puntajes y rankings
- `src/rutas/`, `src/vistas/`: páginas
- `src/db.js`: esquema y valores iniciales
- `test/`: `npm test`
