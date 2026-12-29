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
