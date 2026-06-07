#pragma once
#include <Arduino.h>
#include "../config.h"

struct LeakStatus {
    bool sensor1;
    bool sensor2;
    bool anyDetected;
};

class LeakSensor {
public:
    void begin() {
        pinMode(PIN_LEAK_1, INPUT);
        pinMode(PIN_LEAK_2, INPUT);
    }

    LeakStatus read() {
        LeakStatus s;
        // HIGH = wet for most capacitive sensors (active-high)
        s.sensor1 = digitalRead(PIN_LEAK_1) == HIGH;
        s.sensor2 = digitalRead(PIN_LEAK_2) == HIGH;
        s.anyDetected = s.sensor1 || s.sensor2;
        return s;
    }
};
