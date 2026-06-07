#pragma once
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include "../config.h"

class MQTTClientWrapper {
public:
    using MessageCallback = std::function<void(const String& cmd, const JsonDocument& doc)>;

    void begin(MessageCallback cb) {
        callback = cb;
        wifi.begin(WIFI_SSID, WIFI_PASSWORD);
        while (wifi.status() != WL_CONNECTED) delay(500);

        mqttClient.setClient(wifiClient);
        mqttClient.setServer(MQTT_HOST, MQTT_PORT);
        mqttClient.setCallback([this](char* topic, uint8_t* payload, unsigned int len) {
            String topicStr(topic);
            JsonDocument doc;
            deserializeJson(doc, payload, len);
            // Extract command from topic: somatek/<id>/cmd/<command>
            int lastSlash = topicStr.lastIndexOf('/');
            String cmd = topicStr.substring(lastSlash + 1);
            if (callback) callback(cmd, doc);
        });
        connect();
    }

    void loop() {
        if (!mqttClient.connected()) connect();
        mqttClient.loop();
    }

    void publish(const char* topic, const JsonDocument& doc) {
        char buf[512];
        size_t n = serializeJson(doc, buf);
        mqttClient.publish(topic, (const uint8_t*)buf, n, false);
    }

    bool isConnected() const { return mqttClient.connected(); }

private:
    WiFiClient wifiClient;
    PubSubClient mqttClient;
    WiFiClass& wifi = WiFi;
    MessageCallback callback;

    void connect() {
        while (!mqttClient.connected()) {
            if (mqttClient.connect(DEVICE_ID, MQTT_USERNAME, MQTT_PASSWORD)) {
                mqttClient.subscribe(TOPIC_CMD_SUB, 1);
            } else {
                delay(5000);
            }
        }
    }
};
