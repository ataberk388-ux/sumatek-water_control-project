#pragma once
#include <ArduinoOTA.h>

class OTAUpdater {
public:
    void begin() {
        ArduinoOTA.setHostname(DEVICE_ID);
        ArduinoOTA.onStart([]() {});
        ArduinoOTA.onEnd([]() { ESP.restart(); });
        ArduinoOTA.onError([](ota_error_t) {});
        ArduinoOTA.begin();
    }

    void handle() {
        ArduinoOTA.handle();
    }
};
