#pragma once
#include <NewPing.h>
#include "../config.h"

class UltrasonicLevel {
public:
    void begin() {
        sonar = new NewPing(PIN_HC_TRIG, PIN_HC_ECHO, (int)tankHeightCm + 10);
    }

    float getDistanceCm() {
        delay(50);
        unsigned int us = sonar->ping_median(5);
        return sonar->convert_cm(us);
    }

    float getLevelPercent() {
        float dist = getDistanceCm();
        if (dist <= 0 || dist > tankHeightCm) return 0.0f;
        // Closer to sensor = more water (mounted on top, measures down to surface)
        float level = ((tankHeightCm - dist) / tankHeightCm) * 100.0f;
        return constrain(level, 0.0f, 100.0f);
    }

    void setTankHeight(float h) { tankHeightCm = h; }

private:
    NewPing* sonar = nullptr;
    float tankHeightCm = TANK_HEIGHT_CM;
};
