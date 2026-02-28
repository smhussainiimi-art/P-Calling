const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    webhooks: {
      crmPopupWebhook: { type: String, trim: true, default: '' },
      postCallWebhook: { type: String, trim: true, default: '' }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', settingsSchema);
