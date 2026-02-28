const { supabase } = require('./supabase');

function must(result) {
  if (result.error) {
    throw new Error(result.error.message);
  }
  return result.data;
}

function mapAgent(row) {
  if (!row) {
    return null;
  }

  return {
    _id: row.id,
    name: row.name,
    phone: row.phone,
    isAvailable: row.is_available,
    lastCallTime: row.last_call_time,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapTeam(row, agents = []) {
  if (!row) {
    return null;
  }

  const orderedAgents = (row.agent_ids || [])
    .map((agentId) => agents.find((agent) => String(agent._id) === String(agentId)))
    .filter(Boolean);

  return {
    _id: row.id,
    name: row.name,
    virtualNumber: row.virtual_number,
    distributionMode: row.distribution_mode,
    stickyAgent: row.sticky_agent,
    agents: orderedAgents,
    agentIds: row.agent_ids || [],
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapCallLog(row) {
  if (!row) {
    return null;
  }

  return {
    _id: row.id,
    callUuid: row.call_uuid,
    callerNumber: row.caller_number,
    dialedNumber: row.dialed_number,
    duration: row.duration,
    recordingUrl: row.recording_url,
    answeredBy: row.answered_by,
    agentAnswered: row.agent_answered,
    callStatus: row.call_status,
    eventTimestamp: row.event_timestamp,
    team: row.team_id,
    teamName: row.team_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapVirtualNumber(row, team = null) {
  if (!row) {
    return null;
  }

  return {
    _id: row.id,
    number: row.number,
    countryIso: row.country_iso,
    areaCode: row.area_code,
    type: row.type,
    team,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

async function getAgentsByIds(agentIds) {
  if (!Array.isArray(agentIds) || agentIds.length === 0) {
    return [];
  }

  const rows = must(
    await supabase
      .from('agents')
      .select('*')
      .in('id', agentIds)
  );

  return rows.map(mapAgent);
}

async function listAgents() {
  const rows = must(await supabase.from('agents').select('*').order('created_at', { ascending: false }));
  return rows.map(mapAgent);
}

async function createAgent(payload) {
  const rows = must(
    await supabase
      .from('agents')
      .insert({
        name: payload.name,
        phone: payload.phone,
        is_available: payload.isAvailable ?? true,
        last_call_time: payload.lastCallTime ?? null
      })
      .select('*')
      .limit(1)
  );

  return mapAgent(rows[0]);
}

async function deleteAgent(agentId) {
  const rows = must(
    await supabase
      .from('agents')
      .delete()
      .eq('id', agentId)
      .select('*')
      .limit(1)
  );

  const deleted = mapAgent(rows[0]);
  if (!deleted) {
    return null;
  }

  const teams = await listTeamsRaw();
  const affectedTeams = teams.filter((team) => (team.agent_ids || []).includes(agentId));

  await Promise.all(
    affectedTeams.map((team) =>
      supabase
        .from('teams')
        .update({ agent_ids: (team.agent_ids || []).filter((id) => id !== agentId) })
        .eq('id', team.id)
    )
  );

  return deleted;
}

async function updateAgent(agentId, payload) {
  const update = {};
  if (payload.name !== undefined) {
    update.name = payload.name;
  }
  if (payload.phone !== undefined) {
    update.phone = payload.phone;
  }
  if (payload.isAvailable !== undefined) {
    update.is_available = payload.isAvailable;
  }
  if (payload.lastCallTime !== undefined) {
    update.last_call_time = payload.lastCallTime;
  }

  const rows = must(
    await supabase
      .from('agents')
      .update(update)
      .eq('id', agentId)
      .select('*')
      .limit(1)
  );

  return mapAgent(rows[0]);
}

async function listTeamsRaw() {
  return must(await supabase.from('teams').select('*').order('created_at', { ascending: false }));
}

async function listTeams() {
  const teams = await listTeamsRaw();
  const agentIds = [...new Set(teams.flatMap((team) => team.agent_ids || []))];
  const agents = await getAgentsByIds(agentIds);
  return teams.map((team) => mapTeam(team, agents));
}

async function findTeamById(teamId) {
  const rows = must(await supabase.from('teams').select('*').eq('id', teamId).limit(1));
  const teamRow = rows[0];
  if (!teamRow) {
    return null;
  }
  const agents = await getAgentsByIds(teamRow.agent_ids || []);
  return mapTeam(teamRow, agents);
}

async function createTeam(payload) {
  const rows = must(
    await supabase
      .from('teams')
      .insert({
        name: payload.name,
        virtual_number: payload.virtualNumber,
        agent_ids: payload.agents || [],
        distribution_mode: payload.distributionMode || 'round-robin',
        sticky_agent: Boolean(payload.stickyAgent)
      })
      .select('*')
      .limit(1)
  );

  return findTeamById(rows[0].id);
}

async function updateTeam(teamId, payload) {
  const update = {};
  if (payload.name !== undefined) {
    update.name = payload.name;
  }
  if (payload.virtualNumber !== undefined) {
    update.virtual_number = payload.virtualNumber;
  }
  if (payload.agents !== undefined) {
    update.agent_ids = payload.agents;
  }
  if (payload.distributionMode !== undefined) {
    update.distribution_mode = payload.distributionMode;
  }
  if (payload.stickyAgent !== undefined) {
    update.sticky_agent = Boolean(payload.stickyAgent);
  }

  const rows = must(
    await supabase
      .from('teams')
      .update(update)
      .eq('id', teamId)
      .select('*')
      .limit(1)
  );

  if (!rows[0]) {
    return null;
  }

  return findTeamById(rows[0].id);
}

async function deleteTeam(teamId) {
  const rows = must(
    await supabase
      .from('teams')
      .delete()
      .eq('id', teamId)
      .select('*')
      .limit(1)
  );

  return rows[0] ? mapTeam(rows[0], []) : null;
}

async function findTeamByVirtualNumber(rawNumber, normalizePhone) {
  const teams = await listTeams();
  return (
    teams.find((team) => team.virtualNumber === rawNumber) ||
    teams.find((team) => normalizePhone(team.virtualNumber) === normalizePhone(rawNumber)) ||
    null
  );
}

async function createCallLog(payload) {
  const rows = must(
    await supabase
      .from('call_logs')
      .insert({
        call_uuid: payload.callUuid,
        caller_number: payload.callerNumber,
        dialed_number: payload.dialedNumber,
        duration: payload.duration ?? 0,
        recording_url: payload.recordingUrl ?? null,
        answered_by: payload.answeredBy ?? null,
        agent_answered: payload.agentAnswered ?? null,
        call_status: payload.callStatus ?? null,
        event_timestamp: payload.eventTimestamp ?? new Date().toISOString(),
        team_id: payload.team ?? null,
        team_name: payload.teamName ?? null
      })
      .select('*')
      .limit(1)
  );

  return mapCallLog(rows[0]);
}

async function listCallLogs(filters = {}) {
  let query = supabase.from('call_logs').select('*').order('event_timestamp', { ascending: false }).limit(500);

  if (filters.teamId) {
    query = query.eq('team_id', filters.teamId);
  }
  if (filters.startDate) {
    query = query.gte('event_timestamp', filters.startDate);
  }
  if (filters.endDate) {
    query = query.lte('event_timestamp', filters.endDate);
  }

  const rows = must(await query);
  return rows.map(mapCallLog);
}

async function getSettings() {
  const rows = must(await supabase.from('settings').select('*').eq('key', 'global').limit(1));
  const row = rows[0];
  if (!row) {
    return null;
  }

  return {
    key: row.key,
    webhooks: {
      crmPopupWebhook: row.crm_popup_webhook || '',
      postCallWebhook: row.post_call_webhook || ''
    }
  };
}

async function upsertSettings(payload) {
  const rows = must(
    await supabase
      .from('settings')
      .upsert(
        {
          key: 'global',
          crm_popup_webhook: payload.crmPopupWebhook || '',
          post_call_webhook: payload.postCallWebhook || ''
        },
        { onConflict: 'key' }
      )
      .select('*')
      .limit(1)
  );

  return {
    key: rows[0].key,
    webhooks: {
      crmPopupWebhook: rows[0].crm_popup_webhook || '',
      postCallWebhook: rows[0].post_call_webhook || ''
    }
  };
}

async function listVirtualNumbersRaw() {
  return must(await supabase.from('virtual_numbers').select('*').order('created_at', { ascending: false }));
}

async function listVirtualNumbers() {
  const numbers = await listVirtualNumbersRaw();
  const teamIds = [...new Set(numbers.map((item) => item.team_id).filter(Boolean))];
  const teams = await Promise.all(teamIds.map((teamId) => findTeamById(teamId)));
  const teamById = new Map(teams.filter(Boolean).map((team) => [team._id, team]));
  return numbers.map((row) => mapVirtualNumber(row, row.team_id ? teamById.get(row.team_id) || null : null));
}

async function findVirtualNumberByNumber(number, normalizePhone) {
  const numbers = await listVirtualNumbers();
  return (
    numbers.find((item) => item.number === number) ||
    numbers.find((item) => normalizePhone(item.number) === normalizePhone(number)) ||
    null
  );
}

async function upsertVirtualNumber(payload) {
  const rows = must(
    await supabase
      .from('virtual_numbers')
      .upsert(
        {
          number: payload.number,
          country_iso: payload.countryIso || '',
          area_code: payload.areaCode || '',
          type: payload.type || 'local',
          team_id: payload.teamId || null
        },
        { onConflict: 'number' }
      )
      .select('*')
      .limit(1)
  );

  const team = rows[0].team_id ? await findTeamById(rows[0].team_id) : null;
  return mapVirtualNumber(rows[0], team);
}

async function assignVirtualNumber(identifier, teamId, normalizePhone) {
  const raw = String(identifier || '');
  const number = normalizePhone(raw);

  let rows = must(await supabase.from('virtual_numbers').select('*').eq('id', raw).limit(1));
  let row = rows[0];

  if (!row && number) {
    rows = must(await supabase.from('virtual_numbers').select('*').eq('number', number).limit(1));
    row = rows[0];
  }

  if (!row && number) {
    rows = must(
      await supabase
        .from('virtual_numbers')
        .insert({ number, team_id: teamId || null })
        .select('*')
        .limit(1)
    );
    row = rows[0];
  }

  if (!row) {
    return null;
  }

  const updatedRows = must(
    await supabase
      .from('virtual_numbers')
      .update({ team_id: teamId || null })
      .eq('id', row.id)
      .select('*')
      .limit(1)
  );

  const team = updatedRows[0].team_id ? await findTeamById(updatedRows[0].team_id) : null;
  return mapVirtualNumber(updatedRows[0], team);
}

module.exports = {
  listAgents,
  createAgent,
  deleteAgent,
  updateAgent,
  getAgentsByIds,
  listTeams,
  createTeam,
  updateTeam,
  deleteTeam,
  findTeamById,
  findTeamByVirtualNumber,
  createCallLog,
  listCallLogs,
  getSettings,
  upsertSettings,
  listVirtualNumbers,
  findVirtualNumberByNumber,
  upsertVirtualNumber,
  assignVirtualNumber
};
