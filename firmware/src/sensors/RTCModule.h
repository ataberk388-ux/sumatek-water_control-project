#pragma once
#include <RTClib.h>

class RTCModule {
public:
    bool begin() {
        if (!rtc.begin()) return false;
        if (rtc.lostPower()) {
            rtc.adjust(DateTime(F(__DATE__), F(__TIME__)));
        }
        return true;
    }

    String getISOTimestamp() {
        DateTime now = rtc.now();
        char buf[25];
        snprintf(buf, sizeof(buf), "%04d-%02d-%02dT%02d:%02d:%02dZ",
                 now.year(), now.month(), now.day(),
                 now.hour(), now.minute(), now.second());
        return String(buf);
    }

    DateTime now() { return rtc.now(); }

private:
    RTC_DS3231 rtc;
};
