// Prueba de sensores: muestra las 8 lecturas en el Monitor Serie (9600 baudios)
// Sobre blanco dan números bajos; sobre la línea negra, altos.

const uint8_t SENSORES[] = {A0, A1, A2, A3, A4, A5, A6, A7};   // de izquierda a derecha

void setup() {
  Serial.begin(9600);
}

void loop() {
  for (uint8_t i = 0; i < 8; i++) {
    Serial.print(analogRead(SENSORES[i]));
    Serial.print('\t');
  }
  Serial.println();
  delay(150);
}
