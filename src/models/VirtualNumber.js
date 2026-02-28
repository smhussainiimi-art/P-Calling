const mongoose = require('mongoose');

const virtualNumberSchema = new mongoose.Schema(
  {
    number: { type: String, required: true, unique: true, trim: true },
    countryIso: { type: String, trim: true, default: '' },
    areaCode: { type: String, trim: true, default: '' },
    type: { type: String, trim: true, default: 'local' },
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model('VirtualNumber', virtualNumberSchema);
