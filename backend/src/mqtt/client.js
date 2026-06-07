const mqtt = require('mqtt');
const logger = require('../config/logger');

let client = null;

function initMqtt() {
  const url = `mqtt://${process.env.MQTT_HOST || 'localhost'}:${process.env.MQTT_PORT || 1883}`;
  client = mqtt.connect(url, {
    clientId: process.env.MQTT_CLIENT_ID || 'somatek-backend',
    username: process.env.MQTT_USERNAME,
    password: process.env.MQTT_PASSWORD,
    reconnectPeriod: 5000,
    connectTimeout: 10000,
    clean: true,
  });

  client.on('connect', () => {
    logger.info('MQTT connected');
    client.subscribe('somatek/#', { qos: 1 }, (err) => {
      if (err) logger.error(err, 'MQTT subscribe error');
      else logger.info('Subscribed to somatek/#');
    });
  });

  client.on('message', (topic, payload) => {
    try {
      const data = JSON.parse(payload.toString());
      // Lazy require breaks the circular dependency:
      // client → subscriber → publisher → client
      const { handleMessage } = require('./subscriber');
      handleMessage(topic, data);
    } catch (e) {
      logger.warn({ topic, err: e.message }, 'Failed to parse MQTT message');
    }
  });

  client.on('error', (err) => logger.error(err, 'MQTT error'));
  client.on('reconnect', () => logger.warn('MQTT reconnecting...'));
  client.on('offline', () => logger.warn('MQTT offline'));
  logger.info({ url }, 'MQTT client initialized, connecting in background...');
}

function publish(topic, payload, opts = { qos: 1 }) {
  if (!client || !client.connected) {
    logger.warn({ topic }, 'MQTT not connected, cannot publish');
    return;
  }
  client.publish(topic, JSON.stringify(payload), opts);
}

module.exports = { initMqtt, publish };
