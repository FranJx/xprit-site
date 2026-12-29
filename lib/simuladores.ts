/** Cada simulador es una página independiente en privado/simuladores/<slug>.html. */
export const SIMULADORES = [
  { slug: 'seguidor', nombre: 'Seguidor', titulo: 'Seguidor de línea y robotracer', texto: 'Seguidor con PID y robotracer, con o sin encoders. Pistas propias y código para tu Arduino.', lugar: '50% 50%' },
  { slug: 'laberinto', nombre: 'Laberinto', titulo: 'Laberinto y micromouse', texto: 'Micromouse y robots de laberinto, con sensores infrarrojos, láser o ultrasonido.', lugar: '50% 85%' },
  { slug: 'robomission', nombre: 'RoboMission', titulo: 'WRO RoboMission', texto: 'Robots SPIKE y EV3 en la mesa de la WRO, con pinza, puntaje y dos minutos de reloj.', lugar: '66% 50%' },
  { slug: 'future-engineers', nombre: 'Engineers', titulo: 'WRO Future Engineers', texto: 'El auto autónomo de la WRO: desafío abierto y con obstáculos, cámara y LiDAR.', lugar: '88% 50%' },
]
export type Simulador = (typeof SIMULADORES)[number]
