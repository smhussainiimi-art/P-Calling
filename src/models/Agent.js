const mongoose = require('mongoose');

const agentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    isAvailable: { type: Boolean, default: true },
    lastCallTime: { type: Date, default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Agent', agentSchema);
