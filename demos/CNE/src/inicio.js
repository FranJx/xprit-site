// Con DEMO_CLAVE definida arranca la muestra con datos inventados; sin ella, la web real.
await import(process.env.DEMO_CLAVE ? '../scripts/demo.js' : './servidor.js');
