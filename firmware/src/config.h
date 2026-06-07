#pragma once

// --- WiFi ---
#define WIFI_SSID        "YOUR_WIFI_SSID"
#define WIFI_PASSWORD    "YOUR_WIFI_PASSWORD"

// --- MQTT ---
#define MQTT_HOST        "192.168.1.100"   // VPS IP or local broker
#define MQTT_PORT        1883
#define MQTT_USERNAME    "device_001"
#define MQTT_PASSWORD    "device_password"
#define DEVICE_ID        "device_001"

// --- GPIO Pins ---
#define PIN_FLOW_METER   34   // Input-only, ISR
#define PIN_HC_TRIG      26
#define PIN_HC_ECHO      25
#define PIN_LEAK_1       36
#define PIN_LEAK_2       39
#define PIN_RELAY_MOTOR  32
#define PIN_RELAY_VALVE_MAIN  33
#define PIN_RELAY_VALVE_19L  27
#define PIN_RELAY_VALVE_5L   14
#define PIN_RELAY_VITAMIN    12

// --- Sensor Calibration (override via MQTT cmd/config) ---
#define FLOW_ML_PER_PULSE   2.25f     // YF-S201 default, calibrate per unit
#define TANK_HEIGHT_CM      100.0f    // Distance sensor to tank bottom
#define TANK_CAPACITY_L     200.0f

// --- Safety Limits ---
#define MAX_FILL_TIMEOUT_S  120       // Force-close valve after this many seconds
#define MAX_MOTOR_RUNTIME_S 900       // Alert if motor runs longer
#define TELEMETRY_INTERVAL_MS 5000   // Publish interval

// --- MQTT Topics ---
#define TOPIC_FLOW      "somatek/" DEVICE_ID "/telemetry/flow"
#define TOPIC_LEVEL     "somatek/" DEVICE_ID "/telemetry/level"
#define TOPIC_MOTOR     "somatek/" DEVICE_ID "/telemetry/motor"
#define TOPIC_LEAK      "somatek/" DEVICE_ID "/telemetry/leak"
#define TOPIC_WATER_ENTRY "somatek/" DEVICE_ID "/telemetry/water_entry"
#define TOPIC_FILL_SESSION "somatek/" DEVICE_ID "/telemetry/fill_session"
#define TOPIC_DOSAGE    "somatek/" DEVICE_ID "/telemetry/dosage"
#define TOPIC_HEARTBEAT "somatek/" DEVICE_ID "/status/heartbeat"
#define TOPIC_CMD_SUB   "somatek/" DEVICE_ID "/cmd/#"
