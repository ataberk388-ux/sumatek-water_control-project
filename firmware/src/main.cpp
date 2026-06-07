#include <Arduino.h>
#include <ArduinoJson.h>
#include <Preferences.h>
#include "config.h"
#include "sensors/FlowMeter.h"
#include "sensors/UltrasonicLevel.h"
#include "sensors/LeakSensor.h"
#include "sensors/RTCModule.h"
#include "actuators/SolenoidValve.h"
#include "actuators/MotorRelay.h"
#include "actuators/DosagePump.h"
#include "comms/MQTTClient.h"
#include "comms/OTAUpdater.h"

// --- Global instances ---
FlowMeter flowMeter;
volatile uint32_t FlowMeter::pulseCount = 0;

UltrasonicLevel levelSensor;
LeakSensor leakSensor;
RTCModule rtc;
MotorRelay motor;
SolenoidValve valveMain(PIN_RELAY_VALVE_MAIN, true);
SolenoidValve valve19L(PIN_RELAY_VALVE_19L, true);
SolenoidValve valve5L(PIN_RELAY_VALVE_5L, true);
DosagePump dosagePump;
MQTTClientWrapper mqtt;
OTAUpdater ota;
Preferences prefs;

// --- Fill session state ---
struct FillSession {
    bool active = false;
    String sessionId;
    String type;       // "19L" or "5L"
    float targetL = 0;
    uint32_t startedAt = 0;
};
FillSession currentFill;

// --- Leak state ---
bool prevLeakState = false;
bool motorWasRunning = false;

// --- Last telemetry publish ---
uint32_t lastTelemetryMs = 0;

// --- Helpers ---
String getTs() { return rtc.getISOTimestamp(); }

void publishFillProgress(float dispensed) {
    JsonDocument doc;
    doc["session_id"] = currentFill.sessionId;
    doc["type"] = currentFill.type;
    doc["liters_dispensed"] = dispensed;
    doc["percent"] = (dispensed / currentFill.targetL) * 100.0f;
    doc["complete"] = false;
    doc["ts"] = getTs();
    mqtt.publish(TOPIC_FILL_SESSION, doc);
}

void endFill(float dispensed, bool complete) {
    if (currentFill.type == "19L") valve19L.close();
    else valve5L.close();

    JsonDocument doc;
    doc["session_id"] = currentFill.sessionId;
    doc["type"] = currentFill.type;
    doc["liters_dispensed"] = dispensed;
    doc["complete"] = complete;
    doc["ts"] = getTs();
    mqtt.publish(TOPIC_FILL_SESSION, doc);

    currentFill.active = false;
}

// --- MQTT command handler ---
void onCommand(const String& cmd, const JsonDocument& doc) {
    if (cmd == "fill") {
        if (currentFill.active) return; // Ignore if already filling
        currentFill.sessionId = doc["session_id"].as<String>();
        currentFill.type = doc["type"].as<String>();
        currentFill.targetL = doc["volume_l"] | 5.0f;
        currentFill.active = true;
        currentFill.startedAt = millis();
        flowMeter.resetPulses();
        if (currentFill.type == "19L") valve19L.open();
        else valve5L.open();

    } else if (cmd == "fill_cancel") {
        if (currentFill.active) {
            endFill(flowMeter.getLiters(), false);
        }

    } else if (cmd == "valve_main") {
        String action = doc["action"] | "close";
        if (action == "open") valveMain.open();
        else valveMain.close();

    } else if (cmd == "dosage") {
        float ml = doc["volume_ml"] | 0.0f;
        dosagePump.dispense(ml);
        JsonDocument resp;
        resp["pump"] = doc["pump"] | "vitamin";
        resp["ml_dispensed"] = ml;
        resp["ts"] = getTs();
        mqtt.publish(TOPIC_DOSAGE, resp);

    } else if (cmd == "config") {
        String key = doc["key"] | "";
        if (key == "flow_calibration_ml_per_pulse") {
            float v = doc["value"] | FLOW_ML_PER_PULSE;
            flowMeter.setMlPerPulse(v);
            prefs.putFloat("flow_ml_pulse", v);
        } else if (key == "tank_height_cm") {
            float v = doc["value"] | TANK_HEIGHT_CM;
            levelSensor.setTankHeight(v);
            prefs.putFloat("tank_h", v);
        } else if (key == "dosage_pump_flow_ml_per_s") {
            float v = doc["value"] | 1.0f;
            dosagePump.setFlowMlPerSec(v);
            prefs.putFloat("dose_flow", v);
        }
    }
}

void setup() {
    Serial.begin(115200);

    // Load calibration from NVS
    prefs.begin("somatek", false);
    float flowMl = prefs.getFloat("flow_ml_pulse", FLOW_ML_PER_PULSE);
    float tankH = prefs.getFloat("tank_h", TANK_HEIGHT_CM);
    float doseFlow = prefs.getFloat("dose_flow", 1.0f);
    flowMeter.setMlPerPulse(flowMl);
    levelSensor.setTankHeight(tankH);
    dosagePump.setFlowMlPerSec(doseFlow);

    // Initialize sensors and actuators
    flowMeter.begin();
    levelSensor.begin();
    leakSensor.begin();
    rtc.begin();
    motor.begin();
    valveMain.begin();
    valve19L.begin();
    valve5L.begin();
    dosagePump.begin();

    ota.begin();
    mqtt.begin(onCommand);
}

void loop() {
    ota.handle();
    mqtt.loop();

    uint32_t now = millis();

    // --- Fill session management (volume-based, ISR-driven) ---
    if (currentFill.active) {
        float dispensed = flowMeter.getLiters();
        uint32_t elapsed = now - currentFill.startedAt;

        if (dispensed >= currentFill.targetL) {
            endFill(dispensed, true);
        } else if (elapsed > (uint32_t)MAX_FILL_TIMEOUT_S * 1000) {
            // Safety timeout — close without filling target
            endFill(dispensed, false);
        } else if (now % 500 < 10) {
            // Progress report every ~500ms
            publishFillProgress(dispensed);
        }

        // Valve safety check
        valve19L.safetyCheck((uint32_t)MAX_FILL_TIMEOUT_S * 1000);
        valve5L.safetyCheck((uint32_t)MAX_FILL_TIMEOUT_S * 1000);
    }

    // --- MQTT disconnect safety: close fill valve ---
    if (!mqtt.isConnected() && currentFill.active) {
        endFill(flowMeter.getLiters(), false);
    }

    // --- Periodic telemetry ---
    if (now - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
        lastTelemetryMs = now;
        String ts = getTs();

        // Flow
        {
            JsonDocument doc;
            doc["pulses"] = flowMeter.getPulses();
            doc["liters"] = flowMeter.getLiters();
            doc["ts"] = ts;
            mqtt.publish(TOPIC_FLOW, doc);
        }

        // Level
        {
            float pct = levelSensor.getLevelPercent();
            float dist = levelSensor.getDistanceCm();
            JsonDocument doc;
            doc["percent"] = pct;
            doc["cm"] = dist;
            doc["ts"] = ts;
            mqtt.publish(TOPIC_LEVEL, doc);
        }

        // Motor
        {
            bool running = motor.isRunning();
            JsonDocument doc;
            doc["state"] = running ? "running" : "idle";
            doc["runtime_s"] = motor.getRuntimeMs() / 1000;
            doc["ts"] = ts;
            mqtt.publish(TOPIC_MOTOR, doc);
            motorWasRunning = running;
        }

        // Heartbeat
        {
            JsonDocument doc;
            doc["uptime_s"] = now / 1000;
            doc["rssi"] = WiFi.RSSI();
            doc["free_heap"] = ESP.getFreeHeap();
            doc["ts"] = ts;
            mqtt.publish(TOPIC_HEARTBEAT, doc);
        }

        // Leak check
        {
            LeakStatus leak = leakSensor.read();
            if (leak.anyDetected && !prevLeakState) {
                // New leak detected
                valveMain.close();  // Immediate protection
                JsonDocument doc;
                doc["sensor_id"] = leak.sensor1 ? "sensor_1" : "sensor_2";
                doc["detected"] = true;
                doc["ts"] = ts;
                mqtt.publish(TOPIC_LEAK, doc);
            } else if (!leak.anyDetected && prevLeakState) {
                // Leak cleared
                JsonDocument doc;
                doc["detected"] = false;
                doc["ts"] = ts;
                mqtt.publish(TOPIC_LEAK, doc);
            }
            prevLeakState = leak.anyDetected;
        }
    }
}
