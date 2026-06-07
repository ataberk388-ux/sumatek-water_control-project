const cron = require('node-cron');
const { pool } = require('../config/db');
const { cmdAdPush } = require('../mqtt/publisher');
const logger = require('../config/logger');

function startAdScheduler() {
  // Check every minute for ads that should be pushed
  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();
      const result = await pool.query(
        `SELECT * FROM ads
         WHERE active = true
           AND (schedule_start IS NULL OR schedule_start <= $1)
           AND (schedule_end IS NULL OR schedule_end >= $1)`,
        [now]
      );

      for (const ad of result.rows) {
        if (ad.device_id) {
          cmdAdPush(ad.device_id, ad.media_url, ad.duration_s);
        } else {
          const devices = await pool.query('SELECT device_id FROM devices');
          for (const d of devices.rows) {
            cmdAdPush(d.device_id, ad.media_url, ad.duration_s);
          }
        }
      }
    } catch (e) {
      logger.error(e, 'Ad scheduler error');
    }
  });

  logger.info('Ad scheduler started');
}

module.exports = { startAdScheduler };
