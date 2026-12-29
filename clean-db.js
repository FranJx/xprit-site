#!/usr/bin/env node

require('dotenv').config({ path: '.env.local' });

const { PrismaClient } = require('@prisma/client');

// Borra los jugadores y sus resultados de la base que indique DATABASE_URL.
if (!process.env.DATABASE_URL) throw new Error('Falta DATABASE_URL.');

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL
    }
  }
});

async function cleanDatabase() {
  try {
    console.log('🗑️  Limpiando base de datos...\n');

    // Eliminar resultados primero
    const deletedResults = await prisma.gameResult.deleteMany({});
    console.log(`✅ Eliminados ${deletedResults.count} resultados de juego`);

    // Eliminar usuarios
    const deletedUsers = await prisma.gameUser.deleteMany({});
    console.log(`✅ Eliminados ${deletedUsers.count} usuarios\n`);

    console.log('🎉 Base de datos completamente limpia!');
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

cleanDatabase();
