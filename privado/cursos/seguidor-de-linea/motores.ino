// Prueba de motores: Arduino Nano + TB6612FNG
// Tocá el botón: anda el izquierdo, después el derecho y después los dos.

#define PWMA 5     // motor IZQUIERDO
#define AIN1 7
#define AIN2 8
#define PWMB 6     // motor DERECHO
#define BIN1 9
#define BIN2 10
#define STBY 4
#define BOTON 12   // pulsador a GND

const int VELOCIDAD = 80;   // de 0 a 255

void izquierdo(int pwm) {
  digitalWrite(AIN1, HIGH);
  digitalWrite(AIN2, LOW);
  analogWrite(PWMA, pwm);
}

void derecho(int pwm) {
  digitalWrite(BIN1, HIGH);
  digitalWrite(BIN2, LOW);
  analogWrite(PWMB, pwm);
}

void setup() {
  pinMode(PWMA, OUTPUT); pinMode(AIN1, OUTPUT); pinMode(AIN2, OUTPUT);
  pinMode(PWMB, OUTPUT); pinMode(BIN1, OUTPUT); pinMode(BIN2, OUTPUT);
  pinMode(STBY, OUTPUT); digitalWrite(STBY, HIGH);   // despierta al driver
  pinMode(BOTON, INPUT_PULLUP);
}

void loop() {
  while (digitalRead(BOTON) == HIGH) {}   // espera el botón
  delay(500);

  izquierdo(VELOCIDAD); delay(1000); izquierdo(0); delay(500);
  derecho(VELOCIDAD);   delay(1000); derecho(0);   delay(500);

  izquierdo(VELOCIDAD); derecho(VELOCIDAD); delay(1000);
  izquierdo(0); derecho(0);
}
