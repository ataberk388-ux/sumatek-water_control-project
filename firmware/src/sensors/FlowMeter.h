#pragma once
#include <Arduino.h>
#include "../config.h"

class FlowMeter {
public:
    static volatile uint32_t pulseCount;

    void begin() {
        pinMode(PIN_FLOW_METER, INPUT_PULLUP);
        attachInterrupt(digitalPinToInterrupt(PIN_FLOW_METER), onPulse, RISING);
    }

    void resetPulses() {
        noInterrupts();
        pulseCount = 0;
        interrupts();
    }

    uint32_t getPulses() {
        noInterrupts();
        uint32_t p = pulseCount;
        interrupts();
        return p;
    }

    float getLiters() {
        return getPulses() * (mlPerPulse / 1000.0f);
    }

    void setMlPerPulse(float ml) { mlPerPulse = ml; }

private:
    float mlPerPulse = FLOW_ML_PER_PULSE;

    static void IRAM_ATTR onPulse() {
        pulseCount++;
    }
};
