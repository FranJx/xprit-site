# Publicar la web nueva

La versión lista está en la rama local `publicar`: es lo que hoy está en línea más el rediseño, en un solo commit. Railway publica solo cuando `main` cambia en GitHub.

## 1. Cambiar la contraseña de la base (urgente, aunque no se publique)

`clean-db.js` tenía escrita la contraseña de una base de Railway y está en GitHub, público, desde el 14/5/2026. Sacarla del archivo no alcanza: sigue en el historial.

1. En Railway, abrir el servicio de Postgres y generar una contraseña nueva para la base.
2. Revisar que `DATABASE_URL`, en el servicio de la web, use la nueva.
3. Comprobar que https://xprit-robotics.com/robots siga mostrando los robots.

## 2. Hacer privado el repositorio

La versión nueva incluye los simuladores. Si el repositorio sigue público, cualquiera los descarga.

1. En GitHub: xprit-site > Settings > General > Danger Zone > Change visibility > Private.
2. En Railway, revisar que el servicio siga conectado al repositorio.

## 3. Revisar las variables en Railway

| Variable | Para qué |
|---|---|
| `DATABASE_URL` | Cuentas, cursos, ideas, robots y noticias |
| `TEAM_USERS_JSON` | Primer ingreso al panel. Al menos una cuenta con `"isAdmin":true` |
| `JWT_SECRET` | Panel anterior (`/team`). Larga y al azar. Si falta, ese panel pide entrar de nuevo en cada despliegue |
| `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Fotos del panel anterior |
| `DEMO_CLAVE` | Opcional: cuentas de prueba de /demos/CNE, 12 caracteres o más |

Las tablas nuevas se crean solas al arrancar. No se borra ni se cambia ninguna de las que ya existen.

## 4. Subir

Desde `D:\gh\xprit-site`:

```powershell
git push origin publicar:main
```

## 5. Revisar en línea

- [ ] Inicio, Equipo, Robots, Tienda, Noticias, Sponsors y Contacto abren bien, también en el celular.
- [ ] https://xprit-robotics.com/demos/CNE abre.
- [ ] https://xprit-robotics.com/simuladores/seguidor.html no abre sin cuenta.
- [ ] /panel deja entrar con una cuenta de administrador.
- [ ] Marcelo tiene su propia cuenta de administrador.

## 6. Cargar el curso

El borrador del seguidor está solo en esta computadora. Si lo corrigieron en el panel local, pasar antes los cambios a `privado/cursos/seguidor-de-linea`. Después, con la dirección pública de la base de Railway:

```powershell
$env:DATABASE_URL = 'la dirección pública de la base'; node scripts/cargar-curso.mjs privado/cursos/seguidor-de-linea; Remove-Item Env:DATABASE_URL
```

Entra como borrador: se publica desde el panel.

## Si algo sale mal

En Railway, Deployments: elegir el despliegue anterior y volver a él. Las tablas nuevas no molestan a la versión vieja.
