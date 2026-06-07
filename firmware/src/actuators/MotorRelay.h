#pragma once
#include <Arduino.h>
#include "../config.h"

class MotorRelay {
public:
    void begin() {
        pinMode(PIN_RELAY_MOTOR, OUTPUT);
        off();
    }

    void on() {
        if (running) return;
        digitalWrite(PIN_RELAY_MOTOR, HIGH);
        running = true;
        startedAt = millis();
    }

    void off() {
        digitalWrite(PIN_RELAY_MOTOR, LOW);
        if (running) {
            lastRuntimeMs = millis() - startedAt;
        }
        running = false;
    }

    bool isRunning() const { return running; }
    uint32_t getRuntimeMs() const {
        return running ? (millis() - startedAt) : lastRuntimeMs;
    }

private:
    bool running = false;
    uint32_t startedAt = 0;
    uint32_t lastRuntimeMs = 0;
};
