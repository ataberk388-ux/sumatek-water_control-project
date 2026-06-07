#pragma once
#include <Arduino.h>

class SolenoidValve {
public:
    SolenoidValve(uint8_t pin, bool activeHigh = true)
        : pin(pin), activeHigh(activeHigh) {}

    void begin() {
        pinMode(pin, OUTPUT);
        close(); // Start safe (closed)
    }

    void open() {
        digitalWrite(pin, activeHigh ? HIGH : LOW);
        isOpen = true;
        openedAt = millis();
    }

    void close() {
        digitalWrite(pin, activeHigh ? LOW : HIGH);
        isOpen = false;
    }

    // Call in loop() — closes valve if open too long
    void safetyCheck(uint32_t maxOpenMs) {
        if (isOpen && (millis() - openedAt > maxOpenMs)) {
            close();
        }
    }

    bool getIsOpen() const { return isOpen; }

private:
    uint8_t pin;
    bool activeHigh;
    bool isOpen = false;
    uint32_t openedAt = 0;
};
