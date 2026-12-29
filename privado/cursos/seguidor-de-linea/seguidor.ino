// ===================================================================
// Seguidor de línea con PID · XpriT
// Placa: Arduino Nano · Driver: TB6612FNG · Sensores: QTR analógico
// Librería necesaria: QTRSensors de Pololu (Herramientas > Administrar bibliotecas)
// ===================================================================
#include <QTRSensors.h>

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
#define LINEA_BLANCA 0    // 0 = línea negra sobre fondo blanco; 1 = línea blanca sobre fondo negro
#define INVERTIR_MOTOR_IZQ 0   // ponelo en 1 si ese motor gira al revés
#define INVERTIR_MOTOR_DER 0

// ---------- AJUSTES: lo que vas a cambiar en la pista ----------
float Kp = 45.0, Ki = 0.0, Kd = 0.8;
float BASE = 60, MAX_PWM = 180;   // velocidad en recta y tope de cada motor (0 a 255)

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
// velocidad de cada rueda: -255 … 255
void setMotors(float l, float r) {
  motor(constrain((int)l, -255, 255), AIN1, AIN2, PWMA, INVERTIR_MOTOR_IZQ);
  motor(constrain((int)r, -255, 255), BIN1, BIN2, PWMB, INVERTIR_MOTOR_DER);
}
// posición de la línea: 0 … (NUM_SENSORS-1)*1000, + = línea a la derecha del centro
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

float integral = 0, lastError = 0;
unsigned long tPrev;

void setup() {
  iniciarHardware();
  esperarBoton();   // 1er toque: calibrar
  calibrar();
  esperarBoton();   // 2do toque: arrancar
  tPrev = micros();
}

void loop() {
  if (micros() - tPrev < PERIODO_US) return;
  tPrev += PERIODO_US;
  if (boton()) { setMotors(0, 0); while (1) {} }   // tocar el botón lo detiene

  float error = (readLine() - CENTER) / 1000.0;     // en sensores, + = línea a la derecha
  integral = constrain(integral + error * dt, -20, 20);
  float derivative = (error - lastError) / dt;
  lastError = error;
  float u = Kp * error + Ki * integral + Kd * derivative;
  setMotors(constrain(BASE + u, -MAX_PWM, MAX_PWM), constrain(BASE - u, -MAX_PWM, MAX_PWM));
}
