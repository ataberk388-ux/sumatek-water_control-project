function publish(topic, payload) {
  return require('./client').publish(topic, payload);
}

const topic = (deviceId, cmd) => `somatek/${deviceId}/cmd/${cmd}`;

function cmdFill(deviceId, sessionId, type, volumeL) {
  publish(topic(deviceId, 'fill'), { session_id: sessionId, type, volume_l: volumeL });
}

function cmdFillCancel(deviceId, sessionId) {
  publish(topic(deviceId, 'fill_cancel'), { session_id: sessionId });
}

function cmdValveMain(deviceId, action) {
  publish(topic(deviceId, 'valve_main'), { action });
}

function cmdDosage(deviceId, pump, volumeMl) {
  publish(topic(deviceId, 'dosage'), { pump, volume_ml: volumeMl });
}

function cmdConfig(deviceId, key, value) {
  publish(topic(deviceId, 'config'), { key, value });
}

function cmdOtaUpdate(deviceId, url, version, md5) {
  publish(topic(deviceId, 'ota_update'), { url, version, md5 });
}

function cmdAdPush(deviceId, url, durationS, schedule) {
  publish(topic(deviceId, 'ad_push'), { url, duration_s: durationS, schedule });
}

module.exports = { cmdFill, cmdFillCancel, cmdValveMain, cmdDosage, cmdConfig, cmdOtaUpdate, cmdAdPush };
