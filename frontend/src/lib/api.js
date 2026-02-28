const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      if (data?.error) {
        message = data.error;
      }
    } catch (error) {
      // Ignore JSON parse errors and keep fallback message.
    }
    throw new Error(message);
  }

  return response.json();
}

export function getTeams() {
  return request('/teams');
}

export function getAgents() {
  return request('/agents');
}

export function createAgent(payload) {
  return request('/agents', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function deleteAgent(agentId) {
  return request(`/agents/${agentId}`, {
    method: 'DELETE'
  });
}

export function createTeam(payload) {
  return request('/teams', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function updateTeam(teamId, payload) {
  return request(`/teams/${teamId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

export function deleteTeam(teamId) {
  return request(`/teams/${teamId}`, {
    method: 'DELETE'
  });
}

export function getCallLogs({ startDate, endDate, teamId } = {}) {
  const params = new URLSearchParams();
  if (startDate) {
    params.set('startDate', startDate);
  }
  if (endDate) {
    params.set('endDate', endDate);
  }
  if (teamId) {
    params.set('teamId', teamId);
  }

  const query = params.toString();
  return request(`/call-logs${query ? `?${query}` : ''}`);
}

export function getWebhookSettings() {
  return request('/settings/webhooks');
}

export function saveWebhookSettings(payload) {
  return request('/settings/webhooks', {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

export function testWebhook(type) {
  return request('/settings/webhooks/test', {
    method: 'POST',
    body: JSON.stringify({ type })
  });
}

export function searchVirtualNumbers({ countryIso, areaCode, type = 'local' }) {
  const params = new URLSearchParams();
  if (countryIso) {
    params.set('countryIso', countryIso);
  }
  if (areaCode) {
    params.set('areaCode', areaCode);
  }
  if (type) {
    params.set('type', type);
  }

  const query = params.toString();
  return request(`/virtual-numbers/search${query ? `?${query}` : ''}`);
}

export function getOwnedVirtualNumbers() {
  return request('/virtual-numbers');
}

export function buyVirtualNumber(payload) {
  return request('/virtual-numbers/buy', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function assignVirtualNumber(numberId, teamId) {
  return request(`/virtual-numbers/${encodeURIComponent(numberId)}/assign`, {
    method: 'PATCH',
    body: JSON.stringify({ teamId })
  });
}
