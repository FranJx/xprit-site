-- Tablas del panel privado. Se puede correr todas las veces que haga falta: no borra ni pisa nada.
CREATE TABLE IF NOT EXISTS "PanelUsuario" (
  "id" TEXT NOT NULL,
  "usuario" TEXT NOT NULL,
  "nombre" TEXT NOT NULL,
  "clave" TEXT NOT NULL,
  "rol" TEXT NOT NULL DEFAULT 'miembro',
  "activo" BOOLEAN NOT NULL DEFAULT true,
  "cambiarClave" BOOLEAN NOT NULL DEFAULT false,
  "creado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PanelUsuario_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PanelUsuario_usuario_key" ON "PanelUsuario"("usuario");

CREATE TABLE IF NOT EXISTS "PanelSesion" (
  "id" TEXT NOT NULL,
  "usuarioId" TEXT NOT NULL,
  "vence" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PanelSesion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PanelSesion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "PanelUsuario"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "PanelSesion_usuarioId_idx" ON "PanelSesion"("usuarioId");

CREATE TABLE IF NOT EXISTS "PanelIdea" (
  "id" TEXT NOT NULL,
  "titulo" TEXT NOT NULL,
  "formato" TEXT NOT NULL DEFAULT 'reel',
  "estado" TEXT NOT NULL DEFAULT 'idea',
  "fecha" DATE,
  "texto" TEXT NOT NULL DEFAULT '',
  "falta" TEXT NOT NULL DEFAULT '',
  "enlace" TEXT NOT NULL DEFAULT '',
  "responsableId" TEXT,
  "autorId" TEXT,
  "creada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "cambiada" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PanelIdea_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PanelIdea_responsableId_fkey" FOREIGN KEY ("responsableId") REFERENCES "PanelUsuario"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "PanelIdea_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "PanelUsuario"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "PanelIdea_responsableId_idx" ON "PanelIdea"("responsableId");
CREATE INDEX IF NOT EXISTS "PanelIdea_autorId_idx" ON "PanelIdea"("autorId");

-- Cuentas de alumnos: qué simuladores puede abrir cada uno y los registros que esperan ser habilitados.
ALTER TABLE "PanelUsuario" ADD COLUMN IF NOT EXISTS "simuladores" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "PanelUsuario" ADD COLUMN IF NOT EXISTS "pendiente" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PanelUsuario" ADD COLUMN IF NOT EXISTS "contacto" TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS "PanelCurso" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "titulo" TEXT NOT NULL,
  "resumen" TEXT NOT NULL DEFAULT '',
  "robot" TEXT NOT NULL DEFAULT '',
  "materiales" TEXT NOT NULL DEFAULT '',
  "simulador" TEXT NOT NULL DEFAULT '',
  "acceso" TEXT NOT NULL DEFAULT 'cuentas',
  "publicado" BOOLEAN NOT NULL DEFAULT false,
  "portada" TEXT NOT NULL DEFAULT '',
  "pasos" JSONB NOT NULL DEFAULT '[]',
  "creado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "cambiado" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PanelCurso_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PanelCurso_slug_key" ON "PanelCurso"("slug");

CREATE TABLE IF NOT EXISTS "PanelFoto" (
  "id" TEXT NOT NULL,
  "cursoId" TEXT NOT NULL,
  "tipo" TEXT NOT NULL,
  "datos" BYTEA NOT NULL,
  "creada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PanelFoto_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PanelFoto_cursoId_fkey" FOREIGN KEY ("cursoId") REFERENCES "PanelCurso"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "PanelFoto_cursoId_idx" ON "PanelFoto"("cursoId");
