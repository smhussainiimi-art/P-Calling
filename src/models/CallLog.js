const mongoose = require('mongoose');

const callLogSchema = new mongoose.Schema(
  {
    callUuid: { type: String, index: true },
    callerNumber: { type: String, trim: true },
    dialedNumber: { type: String, trim: true },
    duration: { type: Number, default: 0 },
    recordingUrl: { type: String, trim: true, default: null },
    answeredBy: { type: String, trim: true, default: null },
    agentAnswered: { type: String, trim: true, default: null },
    callStatus: { type: String, trim: true, default: null },
    eventTimestamp: { type: Date, default: Date.now },
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
    teamName: { type: String, trim: true, default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model('CallLog', callLogSchema);
