#!/bin/sh
set -e

echo "MQTT broker baslatiliyor..."
exec mosquitto -c /mosquitto/config/mosquitto.conf
