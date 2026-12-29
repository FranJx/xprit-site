// ===================================================================
// Exportado del simulador de seguidor de línea · 2026-12-16
// Placa: Arduino Nano / Uno · Driver: TB6612FNG · Sensores: QTR analógico
// Librería necesaria: QTRSensors de Pololu (Herramientas > Administrar bibliotecas)
// ===================================================================
#include <QTRSensors.h>
#include <EEPROM.h>

// ---------- PINES: cambialos según cómo está cableado tu robot ----------
#define PWMA 5     // motor IZQUIERDO (PWM)
#define AIN1 7
#define AIN2 8
#define PWMB 6     // motor DERECHO (PWM)
#define BIN1 9
#define BIN2 10
#define STBY 4
#define BOTON 12   // pulsador a GND
#define LED 13
// Sensores de línea, de IZQUIERDA a DERECHA mirando el robot desde atrás
const uint8_t SENSOR_PINS[] = {A0, A1, A2, A3, A4, A5, A6, A7};
const uint8_t NUM_SENSORS = 8;
#define LINEA_BLANCA 1    // 1 = línea blanca sobre fondo negro (robotrace)
#define INVERTIR_MOTOR_IZQ 0   // ponelo en 1 si ese motor gira al revés
#define INVERTIR_MOTOR_DER 0
#define MARCA_IZQ 2    // sensor de marca izquierdo (digital)
#define MARCA_DER 3    // sensor de marca derecho (digital)
#define MARCA_ACTIVA HIGH   // nivel que da el sensor de marca cuando está sobre la marca blanca

// ---------- valores del simulador (pestañas PID, Tracer y Robot) ----------
const float Kp = 30.000, Kd = 0.900, MAX_PWM = 255;
const float VMAX = 4.084;          // m/s a PWM 255. MEDILO en tu robot (ver abajo)
const float LARGO_SENSOR = 110.0, ANCHO_RUEDAS = 120.0, PITCH = 9.525;  // mm
const float V_MAPEO = 1.00, A_LAT = 9.00, A_FRENO = 7.00, A_ACEL = 8.00, V_TOPE = 3.50;
const float UMBRAL_RECTA = 10.0, MARGEN = 40, SEGURIDAD = 50, ESPERA_RECTA = 0;
const bool  FRENO_FINAL = true;
const float FRENO_MS = 40, DIST_META = 600;
const float KP_ALTO = 100, KD_ALTO = 100, PRIORIDAD_GIRO = 0;
const float TAU = 50, GIRO_CAL = 100;
const bool  CARRERA[3] = {false, true, true};          // intento 1, 2, 3: false = mapeo
const float FACTOR[3]  = {1.00, 0.90, 1.05};
// CÓMO MEDIR VMAX: con PWM 150 fijo en recta, cronometrá 1 m (ya lanzado). VMAX = (1 / segundos) · 255 / 150.
// CÓMO CALIBRAR GIRO_CAL: mapeá una pista con una curva de 90°, mirá el giro por el monitor serie y corregilo.
// CÓMO CALIBRAR TAU: si el largo de las rectas medidas da corto al salir de las curvas, subí TAU.

QTRSensors qtr;
uint16_t sensorValues[8];
const float dt = 0.0020;          // período del loop en segundos (2.0 ms)
const unsigned long PERIODO_US = 2000;
const float CENTER = (NUM_SENSORS - 1) * 500.0;

void motor(int pwm, uint8_t in1, uint8_t in2, uint8_t pwmPin, bool inv) {
  if (inv) pwm = -pwm;
  if (pwm > 0)      { digitalWrite(in1, HIGH); digitalWrite(in2, LOW);  analogWrite(pwmPin, pwm); }
  else if (pwm < 0) { digitalWrite(in1, LOW);  digitalWrite(in2, HIGH); analogWrite(pwmPin, -pwm); }
  else              { digitalWrite(in1, HIGH); digitalWrite(in2, HIGH); analogWrite(pwmPin, 255); } // 0 = freno (motor en corto)
}
// igual que setMotors(izq, der) del simulador: -255 … 255
void setMotors(float l, float r) {
  motor(constrain((int)l, -255, 255), AIN1, AIN2, PWMA, INVERTIR_MOTOR_IZQ);
  motor(constrain((int)r, -255, 255), BIN1, BIN2, PWMB, INVERTIR_MOTOR_DER);
}
// igual que readLine() del simulador: 0 … (NUM_SENSORS-1)*1000, + = línea a la derecha del centro
float readLine() {
  return LINEA_BLANCA ? qtr.readLineWhite(sensorValues) : qtr.readLineBlack(sensorValues);
}
bool boton() { return digitalRead(BOTON) == LOW; }
void esperarBoton() { while (!boton()) {} delay(30); while (boton()) {} delay(300); }

void iniciarHardware() {
  pinMode(PWMA, OUTPUT); pinMode(AIN1, OUTPUT); pinMode(AIN2, OUTPUT);
  pinMode(PWMB, OUTPUT); pinMode(BIN1, OUTPUT); pinMode(BIN2, OUTPUT);
  pinMode(STBY, OUTPUT); digitalWrite(STBY, HIGH);
  pinMode(BOTON, INPUT_PULLUP); pinMode(LED, OUTPUT);
  // ADC más rápido (prescaler 32 ≈ 28 µs por lectura) para que entre en el período del loop
  ADCSRA = (ADCSRA & ~7) | 5;
  qtr.setTypeAnalog();
  qtr.setSensorPins(SENSOR_PINS, NUM_SENSORS);
  qtr.setSamplesPerSensor(1);
}
// calibración: el robot gira sobre sí mismo pasando la barra por la línea
void calibrar() {
  digitalWrite(LED, HIGH);
  for (int k = 0; k < 160; k++) {
    int s = ((k / 20) % 2) ? 70 : -70;
    setMotors(s, -s);
    qtr.calibrate();
    delay(10);
  }
  setMotors(0, 0);
  digitalWrite(LED, LOW);
}

// ---------- mapa (se guarda en la EEPROM) ----------
#define MAXT 48
float largoT[MAXT], radioT[MAXT], vmaxT[MAXT], vsalT[MAXT], vEnt0;
uint8_t nT = 0;
const uint16_t MAGIA = 0x5254;
void guardarMapa() {
  EEPROM.put(0, MAGIA); EEPROM.put(2, nT);
  for (uint8_t k = 0; k < nT; k++) {
    uint16_t l = (uint16_t)largoT[k], r = radioT[k] > 60000 ? 65535 : (uint16_t)radioT[k];
    EEPROM.put(4 + k * 4, l); EEPROM.put(6 + k * 4, r);
  }
}
bool cargarMapa() {
  uint16_t m; EEPROM.get(0, m); if (m != MAGIA) return false;
  EEPROM.get(2, nT); if (nT == 0 || nT > MAXT) { nT = 0; return false; }
  for (uint8_t k = 0; k < nT; k++) {
    uint16_t l, r; EEPROM.get(4 + k * 4, l); EEPROM.get(6 + k * 4, r);
    largoT[k] = l; radioT[k] = (r == 65535) ? 1e6 : r;
  }
  return true;
}

// ---------- estado ----------
uint8_t RUN = 0;          // 1, 2, 3
bool carrera;
float factor;
enum { AREA, VUELTA, FRENANDO, PARADO } fase;
uint8_t i;
float inicioTramo, inicioVuelta, largoVuelta, ultimaMarca, metaDist;
char pend; bool pendOk;
float ang, vObj, lastError, odo, vEst, difEst, pwmL, pwmR;
unsigned long frenoHasta;
// mapeo en línea (en el simulador se guarda todo; acá no entra en 2 KB de RAM)
float marcasD[MAXT + 1]; uint8_t nMarcas;
float rb[7]; uint8_t rbN, rbPos; float ultimoLog, rumboIni, pico; uint8_t jLog; bool logIni;
float errSuma; uint16_t errN; float errSegs[MAXT];

void planificar() {
  float aLat = A_LAT * factor, vTope = V_TOPE * factor;
  largoVuelta = 0;
  for (uint8_t k = 0; k < nT; k++) {
    vmaxT[k] = radioT[k] >= 1e6 ? vTope : min(vTope, sqrt(aLat * radioT[k] / 1000.0));
    largoVuelta += largoT[k];
  }
  float vSig = sqrt(2 * A_FRENO * DIST_META / 1000.0);
  for (int k = nT - 1; k >= 0; k--) {
    vsalT[k] = vSig;
    vSig = min(vmaxT[k], sqrt(vSig * vSig + 2 * A_FRENO * max(0.0, largoT[k] - MARGEN) / 1000.0));
  }
  vEnt0 = vSig;   // velocidad de entrada al tramo 0
}
float ventrada0() { return vEnt0; }

void cerrarTramo(uint8_t j, float giro) {
  float largo = marcasD[j + 1] - marcasD[j];
  float radio = 1e6;
  if (fabs(giro) >= UMBRAL_RECTA) {
    float medio = largo / (fabs(giro) * PI / 180.0);
    float picoR = pico > 0 ? 60.0 / (pico * PI / 180.0) : medio;
    radio = max(100.0, medio + (min(picoR, medio) - medio) * SEGURIDAD / 100.0);
  }
  largoT[j] = largo; radioT[j] = radio;
  Serial.print(j); Serial.print('\t'); Serial.print(largo, 0); Serial.print(F(" mm\t"));
  Serial.print(giro, 0); Serial.print(F(" grados\terror ")); Serial.print(errSegs[j], 0);
  Serial.print('\t'); if (radio >= 1e6) Serial.println(F("recta")); else { Serial.print(radio, 0); Serial.println(F(" mm")); }
}

void empezarIntento() {
  RUN++;
  carrera = CARRERA[RUN - 1] && nT > 0;
  factor = FACTOR[RUN - 1];
  fase = AREA; i = 0; pend = 0; ultimaMarca = -1000;
  ang = 0; vObj = 0; lastError = 0; frenoHasta = 0;
  odo = 0; vEst = 0; difEst = 0; pwmL = pwmR = 0;
  if (carrera) planificar();
  Serial.print(F("Intento ")); Serial.print(RUN); Serial.println(carrera ? ": carrera" : ": mapeo");
}

void marcaDerecha() {
  if (fase == AREA) {
    fase = VUELTA; i = 0; inicioTramo = odo; inicioVuelta = odo;
    if (!carrera) { nMarcas = 0; marcasD[nMarcas++] = odo; errSuma = 0; errN = 0; jLog = 0; logIni = false; rbN = 0; pico = 0; ultimoLog = odo; }
  } else if (fase == VUELTA) {
    if (carrera && odo - inicioVuelta < 0.8 * largoVuelta) return;   // meta falsa
    fase = FRENANDO; metaDist = odo;
    if (!carrera && nMarcas <= MAXT) { errSegs[nMarcas - 1] = errSuma; marcasD[nMarcas++] = odo; }
  }
}
void marcaIzquierda() {
  if (fase != VUELTA) return;
  if (!carrera) { if (nMarcas <= MAXT) { errSegs[nMarcas - 1] = errSuma; errSuma = 0; marcasD[nMarcas++] = odo; } }
  else if (odo - inicioTramo > 0.4 * largoT[i]) { if (i < nT - 1) i++; inicioTramo = odo; }
}

unsigned long tPrev;
void setup() {
  Serial.begin(115200);
  iniciarHardware();
  if (boton()) { EEPROM.put(0, (uint16_t)0); Serial.println(F("Mapa borrado")); while (boton()) {} }  // botón apretado al prender: borra el mapa
  if (cargarMapa()) Serial.println(F("Mapa cargado de la EEPROM"));
  esperarBoton();   // 1er toque: calibrar
  calibrar();
}

void loop() {
  // entre intentos: el botón arranca el siguiente (hasta 3)
  if (RUN == 0 || fase == PARADO) {
    setMotors(0, 0);
    if (RUN >= 3) return;
    esperarBoton();
    empezarIntento();
    tPrev = micros();
    return;
  }
  if (micros() - tPrev < PERIODO_US) return;
  tPrev += PERIODO_US;

  // ---- estimaciones con lo que se mandó a los motores en el loop anterior ----
  float k = min(1.0, dt / max(0.001, TAU / 1000.0));
  vEst += ((pwmL + pwmR) / 2 / 255 * VMAX - vEst) * k;
  difEst += ((pwmL - pwmR) / 255 * VMAX - difEst) * k;
  odo += max(0.0, vEst) * dt * 1000;
  ang += -difEst / (ANCHO_RUEDAS / 1000.0) * dt * 180 / PI * GIRO_CAL / 100;

  // ---- línea y marcas ----
  float pos = readLine();
  uint8_t ancho = 0;
  for (uint8_t s = 0; s < NUM_SENSORS; s++) {
    uint16_t v = LINEA_BLANCA ? 1000 - sensorValues[s] : sensorValues[s];
    if (v > 500) ancho++;
  }
  bool mL = digitalRead(MARCA_IZQ) == MARCA_ACTIVA, mR = digitalRead(MARCA_DER) == MARCA_ACTIVA;
  bool cruce = (mL && mR) || ancho > NUM_SENSORS / 2;
  if (!pend && (mL || mR) && odo - ultimaMarca > 60) { pend = mL ? 'L' : 'R'; pendOk = true; }
  if (pend) {
    if (cruce) pendOk = false;
    if (!mL && !mR) {
      if (pendOk) { if (pend == 'R') marcaDerecha(); else marcaIzquierda(); }
      ultimaMarca = odo; pend = 0;
    }
  }
  float error = (pos - CENTER) / 1000.0;

  // ---- mapeo en línea: giro de cada tramo, corrido LARGO_SENSOR/2 ----
  if (!carrera && fase != AREA && odo - ultimoLog >= 10) {
    ultimoLog = odo;
    float rumbo = ang - atan2(error * PITCH, LARGO_SENSOR) * 180 / PI;
    if (!logIni && odo >= marcasD[0] + LARGO_SENSOR / 2) { logIni = true; rumboIni = rumbo; }
    if (logIni) {
      while (jLog + 1 < nMarcas && odo >= marcasD[jLog + 1] + LARGO_SENSOR / 2) {
        cerrarTramo(jLog, rumbo - rumboIni);
        rumboIni = rumbo; pico = 0; rbN = 0; jLog++;
      }
      if (rbN >= 6) pico = max(pico, fabs(rumbo - rb[(rbPos + 1) % 7]));
      rbPos = (rbPos + 1) % 7; rb[rbPos] = rumbo; if (rbN < 7) rbN++;
    }
    if (fase == FRENANDO && jLog + 1 >= nMarcas && nT == 0) {
      nT = jLog; guardarMapa();
      Serial.print(F("Mapa: ")); Serial.print(nT); Serial.println(F(" tramos (guardado)"));
    }
  }

  // ---- velocidad objetivo ----
  float v = V_MAPEO;
  float pasarMeta = LARGO_SENSOR + 40;
  if (fase == FRENANDO) v = (odo - metaDist < pasarMeta) ? vObj : 0;
  else if (carrera) {
    if (fase == AREA) v = ventrada0();
    else {
      float hecho = odo - inicioTramo, resta = max(0.0, largoT[i] - MARGEN - hecho) / 1000.0;
      float tope = vmaxT[i];
      if (radioT[i] >= 1e6 && i > 0 && hecho < ESPERA_RECTA) tope = min(tope, vmaxT[i - 1]);
      v = min(tope, sqrt(vsalT[i] * vsalT[i] + 2 * A_FRENO * resta));
    }
  }
  if (v > vObj) vObj = min(v, vObj + A_ACEL * dt);
  else vObj = max(v, vObj - A_FRENO * dt);

  // ---- frenado final ----
  bool fondo = FRENO_FINAL && fase == FRENANDO && odo - metaDist >= pasarMeta;
  if (fondo && frenoHasta == 0) frenoHasta = millis() + (unsigned long)(FRENO_MS * vEst);
  if (fase == FRENANDO && ((fondo && millis() > frenoHasta) || (!FRENO_FINAL && vObj == 0 && vEst < 0.05))) {
    pwmL = pwmR = 0; setMotors(0, 0); fase = PARADO;   // motores en corto: queda frenado
    if (!carrera && nT == 0) { nT = jLog; guardarMapa(); }
    return;
  }

  // ---- PWM ----
  float base = 255 * vObj / VMAX;
  float fv = constrain((vEst - V_MAPEO) / max(0.1, V_TOPE - V_MAPEO), 0, 1);
  float kp = Kp * (1 + (KP_ALTO / 100 - 1) * fv), kd = Kd * (1 + (KD_ALTO / 100 - 1) * fv);
  float u = kp * error + kd * (error - lastError) / dt;
  lastError = error;
  if (!carrera && fase == VUELTA) { errSuma += error; errN++; }
  float b = base, reserva = fabs(u) * PRIORIDAD_GIRO / 100;
  if (fabs(b) + reserva > MAX_PWM) b = (b < 0 ? -1 : 1) * max(0.0, MAX_PWM - reserva);
  if (fondo) b = -max(0.0, MAX_PWM - fabs(u));
  pwmL = constrain(b + u, -MAX_PWM, MAX_PWM); pwmR = constrain(b - u, -MAX_PWM, MAX_PWM);
  setMotors(pwmL, pwmR);
}
