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

Si `BASE_URL` tiene una carpeta, por ejemplo `https://xprit-robotics.com/demos/CNE`, la web funciona entera bajo esa ruta. El sitio principal tiene que reenviar `/demos/CNE` y todo lo que cuelga de ahí, sin quitar el prefijo. La demo acepta `BASE_URL`, `DATA_DIR`, `HOST`, `PORT` y `TRUST_PROXY`.

Fuera de `localhost`, la demo exige `DEMO_CLAVE` (12 caracteres o más), no permite registrarse, recuperar contraseña ni mandar mensajes, y pide a los buscadores que no la indexen.

### Publicar la muestra en Railway

Corre en el mismo servicio que xprit-site: la compila `scripts/build.js` y la levanta `scripts/start.js`. No hace falta configurar nada para verla.

Para poder ingresar con las cuentas de prueba, definir en ese servicio `DEMO_CLAVE`, de 12 caracteres o más. Los datos inventados se crean de nuevo en cada despliegue.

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
