#pragma once
#include <Arduino.h>
#include "../config.h"

class DosagePump {
public:
    void begin() {
        pinMode(PIN_RELAY_VITAMIN, OUTPUT);
        digitalWrite(PIN_RELAY_VITAMIN, LOW);
    }

    // Dispense target volume by running pump for calculated duration
    void dispense(float volumeMl) {
        if (volumeMl <= 0) return;
        uint32_t durationMs = (uint32_t)((volumeMl / flowMlPerSec) * 1000);
        digitalWrite(PIN_RELAY_VITAMIN, HIGH);
        delay(durationMs); // Blocking — keep short (typ < 10s)
        digitalWrite(PIN_RELAY_VITAMIN, LOW);
        lastDispensedMl = volumeMl;
    }

    float getLastDispensedMl() const { return lastDispensedMl; }
    void setFlowMlPerSec(float f) { flowMlPerSec = f; }

private:
    float flowMlPerSec = 1.0f; // Calibrated peristaltic pump flow rate
    float lastDispensedMl = 0;
};
