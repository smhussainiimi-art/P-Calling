class RoundRobinRouter {
  constructor() {
    this.teamIndexMap = new Map();
    this.stickyAgentMap = new Map();
  }

  getNextAgent(teamId, agents) {
    if (!teamId || !Array.isArray(agents) || agents.length === 0) {
      return null;
    }

    const key = String(teamId);
    const currentIndex = this.teamIndexMap.get(key) ?? 0;
    const agent = agents[currentIndex % agents.length];
    this.teamIndexMap.set(key, (currentIndex + 1) % agents.length);
    return agent;
  }

  getStickyAgent(teamId, callerNumber, agents) {
    if (!teamId || !callerNumber || !Array.isArray(agents) || agents.length === 0) {
      return null;
    }

    const key = `${String(teamId)}:${String(callerNumber)}`;
    const stickyAgentId = this.stickyAgentMap.get(key);
    if (!stickyAgentId) {
      return null;
    }

    return agents.find((agent) => String(agent._id) === String(stickyAgentId)) || null;
  }

  setStickyAgent(teamId, callerNumber, agentId) {
    if (!teamId || !callerNumber || !agentId) {
      return;
    }

    const key = `${String(teamId)}:${String(callerNumber)}`;
    this.stickyAgentMap.set(key, String(agentId));
  }
}

module.exports = new RoundRobinRouter();
