const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    agents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Agent' }],
    virtualNumber: { type: String, required: true, trim: true },
    distributionMode: {
      type: String,
      enum: ['round-robin', 'sequential'],
      default: 'round-robin'
    },
    stickyAgent: { type: Boolean, default: false }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Team', teamSchema);
