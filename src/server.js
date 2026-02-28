require('dotenv').config();

const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const plivo = require('plivo');
const axios = require('axios');
const { Server } = require('socket.io');
const Agent = require('./models/Agent');
const Team = require('./models/Team');
const CallLog = require('./models/CallLog');
const Settings = require('./models/Settings');
const VirtualNumber = require('./models/VirtualNumber');
const roundRobinRouter = require('./services/RoundRobinRouter');

const app = express();
const server = http.createServer(app);
const port = process.env.PORT || 3000;
const mongoUri = process.env.MONGO_URI;
const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL;
const leadConnectorWebhookUrl = process.env.LEADCONNECTOR_WEBHOOK_URL;

const authId = process.env.AUTH_ID;
const authToken = process.env.AUTH_TOKEN;

if (!authId || !authToken) {
  console.warn('Missing AUTH_ID or AUTH_TOKEN in environment variables.');
}

const plivoClient = new plivo.Client(authId, authToken);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

function normalizePhone(value) {
  if (!value) {
    return '';
  }

  return String(value).replace(/[^\d+]/g, '');
}

function resolveBaseUrl(req) {
  return process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`;
}

async function postJsonIfConfigured(url, payload, label) {
  if (!url) {
    console.warn(`${label} not configured.`);
    return { ok: false, skipped: true };
  }

  await axios.post(url, payload, {
    headers: { 'Content-Type': 'application/json' },
    timeout: 10000
  });

  return { ok: true, skipped: false };
}

async function getWebhookSettings() {
  const settings = await Settings.findOne({ key: 'global' }).lean();
  const crmPopupWebhook = settings?.webhooks?.crmPopupWebhook || leadConnectorWebhookUrl || '';
  const postCallWebhook = settings?.webhooks?.postCallWebhook || n8nWebhookUrl || '';

  return {
    crmPopupWebhook,
    postCallWebhook
  };
}

async function findTeamByDialedNumber(rawNumber) {
  const normalized = normalizePhone(rawNumber);

  if (!normalized) {
    return null;
  }

  const ownedNumber = await VirtualNumber.findOne({
    $or: [{ number: rawNumber }, { number: normalized }]
  })
    .populate('team')
    .lean();

  if (ownedNumber?.team) {
    return ownedNumber.team;
  }

  let team = await Team.findOne({
    $or: [{ virtualNumber: rawNumber }, { virtualNumber: normalized }]
  }).lean();

  if (!team) {
    const teams = await Team.find({}, { name: 1, agents: 1, virtualNumber: 1 }).lean();
    team = teams.find((item) => normalizePhone(item.virtualNumber) === normalized) || null;
  }

  return team;
}

function toSafeDate(value) {
  const parsed = value ? new Date(value) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : new Date();
}

function isMissedDialResult(reqBody) {
  const status = String(
    reqBody.DialStatus ||
      reqBody.dial_status ||
      reqBody.DialALegStatus ||
      reqBody.DialBLegStatus ||
      reqBody.CallStatus ||
      reqBody.call_status ||
      ''
  ).toLowerCase();
  const hangupCause = String(reqBody.HangupCause || reqBody.hangup_cause || '').toLowerCase();

  const missedMarkers = ['no-answer', 'no answer', 'busy', 'rejected', 'cancel', 'failed', 'timeout'];
  return (
    missedMarkers.some((marker) => status.includes(marker)) ||
    missedMarkers.some((marker) => hangupCause.includes(marker))
  );
}

app.post('/inbound-call', async (req, res) => {
  try {
    const callerNumber = normalizePhone(req.body.From || req.body.from);
    const rawDialedNumber = req.body.To || req.body.to || req.body.Destination || req.body.destination;
    const dialedNumber = normalizePhone(rawDialedNumber);

    const response = new plivo.Response();

    if (!dialedNumber) {
      response.addSpeak('We could not identify the number dialed. Please try again later.');
      res.set('Content-Type', 'text/xml');
      return res.status(200).send(response.toXML());
    }

    const team = await findTeamByDialedNumber(rawDialedNumber || dialedNumber);

    if (!team) {
      response.addSpeak('No team is configured for this number. Please try again later.');
      res.set('Content-Type', 'text/xml');
      return res.status(200).send(response.toXML());
    }

    const availableAgents = await Agent.find({
      _id: { $in: team.agents || [] },
      isAvailable: true
    }).lean();

    // Keep team-defined ordering for true round-robin behavior.
    const orderedAgents = (team.agents || [])
      .map((id) => availableAgents.find((agent) => String(agent._id) === String(id)))
      .filter(Boolean);

    let agent = null;

    if (team.stickyAgent) {
      agent = roundRobinRouter.getStickyAgent(team._id, callerNumber, orderedAgents);
    }

    if (!agent) {
      if (team.distributionMode === 'sequential') {
        agent = orderedAgents[0] || null;
      } else {
        agent = roundRobinRouter.getNextAgent(team._id, orderedAgents);
      }
    }

    if (!agent) {
      response.addSpeak('All agents are currently unavailable. Please try again later.');
      res.set('Content-Type', 'text/xml');
      return res.status(200).send(response.toXML());
    }

    await Agent.updateOne({ _id: agent._id }, { $set: { lastCallTime: new Date() } });

    if (team.stickyAgent) {
      roundRobinRouter.setStickyAgent(team._id, callerNumber, agent._id);
    }

    const callId = req.body.CallUUID || req.body.call_uuid || req.body.RequestUUID || `call-${Date.now()}`;
    io.emit('call:started', {
      callId,
      from: callerNumber || req.body.From || req.body.from || null,
      assignedAgent: agent.name || agent.phone || null,
      team: team.name || null
    });

    const baseUrl = resolveBaseUrl(req);
    const callbackUrl = `${baseUrl}/call-status`;
    const recordingCallbackUrl = `${baseUrl}/call-status`;
    const dialActionUrl = `${baseUrl}/dial-action`;

    const dial = response.addDial({
      callbackUrl,
      callbackMethod: 'POST',
      action: dialActionUrl,
      method: 'POST',
      dialAction: dialActionUrl,
      dialActionMethod: 'POST',
      record: true,
      recordingCallbackUrl,
      recordingCallbackMethod: 'POST'
    });

    dial.addNumber(agent.phone);

    res.set('Content-Type', 'text/xml');
    return res.status(200).send(response.toXML());
  } catch (error) {
    console.error('Error in POST /inbound-call:', error);

    const response = new plivo.Response();
    response.addSpeak('We are unable to process your call at the moment. Please try again later.');

    res.set('Content-Type', 'text/xml');
    return res.status(200).send(response.toXML());
  }
});

app.post('/dial-action', async (req, res) => {
  try {
    const response = new plivo.Response();
    const missed = isMissedDialResult(req.body);

    if (!missed) {
      res.set('Content-Type', 'text/xml');
      return res.status(200).send(response.toXML());
    }

    const callUuid = req.body.CallUUID || req.body.call_uuid || req.body.RequestUUID || null;
    const from = req.body.From || req.body.from || null;
    const to = req.body.To || req.body.to || req.body.DialBLegTo || null;
    const duration = Number(req.body.Duration || req.body.duration || 0) || 0;
    const team = await findTeamByDialedNumber(to);
    const eventTimestamp = toSafeDate(req.body.EventTime || req.body.event_time);

    response.addSpeak("We're sorry, all our agents are busy. Please try again later.");
    response.addHangup();

    await CallLog.create({
      callUuid,
      callerNumber: from,
      dialedNumber: to,
      duration,
      recordingUrl: null,
      answeredBy: null,
      agentAnswered: null,
      callStatus: 'missed',
      eventTimestamp,
      team: team?._id || null,
      teamName: team?.name || null
    });

    const webhookSettings = await getWebhookSettings();
    await postJsonIfConfigured(
      webhookSettings.postCallWebhook,
      {
        CallUUID: callUuid,
        From: from,
        To: to,
        Duration: duration,
        RecordingUrl: null,
        AnsweredBy: null,
        CallStatus: 'missed',
        status: 'missed',
        Timestamp: eventTimestamp.toISOString(),
        TeamId: team?._id ? String(team._id) : null,
        TeamName: team?.name || null
      },
      'Post-Call Webhook'
    );

    io.emit('call:ended', {
      callId: callUuid,
      from,
      team: team?.name || null,
      callStatus: 'missed'
    });

    res.set('Content-Type', 'text/xml');
    return res.status(200).send(response.toXML());
  } catch (error) {
    console.error('Error in POST /dial-action:', error);
    const response = new plivo.Response();
    response.addSpeak("We're sorry, all our agents are busy. Please try again later.");
    response.addHangup();
    res.set('Content-Type', 'text/xml');
    return res.status(200).send(response.toXML());
  }
});

app.post('/call-status', async (req, res) => {
  try {
    const rawTo = req.body.To || req.body.to || null;
    const team = await findTeamByDialedNumber(rawTo);

    const durationValue = Number(req.body.Duration || req.body.duration || 0);
    const safeDuration = Number.isFinite(durationValue) ? durationValue : 0;
    const callStatus = req.body.CallStatus || req.body.call_status || req.body.HangupCause || null;
    const rawEventTime = req.body.EventTime || req.body.event_time || null;
    const eventTimestamp = toSafeDate(rawEventTime);

    const callPayload = {
      CallUUID: req.body.CallUUID || req.body.call_uuid || null,
      From: req.body.From || req.body.from || null,
      To: rawTo,
      Duration: safeDuration,
      RecordingUrl: req.body.RecordingUrl || req.body.recording_url || null,
      AnsweredBy: req.body.AnsweredBy || req.body.answered_by || null,
      CallStatus: callStatus,
      Timestamp: eventTimestamp.toISOString(),
      TeamId: team?._id ? String(team._id) : null,
      TeamName: team?.name || null
    };

    io.emit('call:ended', {
      callId: callPayload.CallUUID,
      from: callPayload.From,
      team: callPayload.TeamName,
      callStatus: callPayload.CallStatus
    });

    const crmPayload = {
      callerNumber: callPayload.From,
      dialedNumber: callPayload.To,
      callUuid: callPayload.CallUUID,
      duration: callPayload.Duration,
      recordingUrl: callPayload.RecordingUrl,
      answeredBy: callPayload.AnsweredBy
    };

    await CallLog.create({
      callUuid: callPayload.CallUUID,
      callerNumber: callPayload.From,
      dialedNumber: callPayload.To,
      duration: callPayload.Duration,
      recordingUrl: callPayload.RecordingUrl,
      answeredBy: callPayload.AnsweredBy,
      agentAnswered: callPayload.AnsweredBy,
      callStatus: callPayload.CallStatus,
      eventTimestamp: eventTimestamp,
      team: team?._id || null,
      teamName: team?.name || null
    });

    const webhookSettings = await getWebhookSettings();
    const [n8nResult, crmResult] = await Promise.allSettled([
      postJsonIfConfigured(webhookSettings.postCallWebhook, callPayload, 'Post-Call Webhook'),
      postJsonIfConfigured(webhookSettings.crmPopupWebhook, crmPayload, 'CRM Popup Webhook')
    ]);

    if (n8nResult.status === 'rejected') {
      console.error('Failed to POST call status to n8n:', n8nResult.reason?.message || n8nResult.reason);
    }

    if (crmResult.status === 'rejected') {
      console.error(
        'Failed to POST call status to LeadConnector webhook:',
        crmResult.reason?.message || crmResult.reason
      );
    }

    res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Error in POST /call-status:', error);
    res.status(200).json({ ok: true });
  }
});

app.get('/settings/webhooks', async (req, res) => {
  try {
    const webhooks = await getWebhookSettings();
    res.status(200).json(webhooks);
  } catch (error) {
    console.error('Error in GET /settings/webhooks:', error);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

app.put('/settings/webhooks', async (req, res) => {
  try {
    const crmPopupWebhook = String(req.body.crmPopupWebhook || '').trim();
    const postCallWebhook = String(req.body.postCallWebhook || '').trim();

    const updated = await Settings.findOneAndUpdate(
      { key: 'global' },
      {
        $set: {
          key: 'global',
          webhooks: {
            crmPopupWebhook,
            postCallWebhook
          }
        }
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    res.status(200).json({
      crmPopupWebhook: updated.webhooks.crmPopupWebhook || '',
      postCallWebhook: updated.webhooks.postCallWebhook || ''
    });
  } catch (error) {
    console.error('Error in PUT /settings/webhooks:', error);
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.post('/settings/webhooks/test', async (req, res) => {
  try {
    const type = req.body.type;
    const webhooks = await getWebhookSettings();

    const samplePayload = {
      event: 'test.webhook',
      timestamp: new Date().toISOString(),
      call: {
        callUuid: 'sample-call-uuid',
        from: '+14155550001',
        to: '+14155550100',
        duration: 45,
        recordingUrl: 'https://example.com/sample-recording.mp3',
        answeredBy: '+14155550099',
        status: 'completed'
      },
      team: {
        id: 'sample-team-id',
        name: 'Sample Team'
      }
    };

    if (type === 'crm') {
      await postJsonIfConfigured(webhooks.crmPopupWebhook, samplePayload, 'CRM Popup Webhook');
      return res.status(200).json({ ok: true });
    }

    if (type === 'post-call') {
      await postJsonIfConfigured(webhooks.postCallWebhook, samplePayload, 'Post-Call Webhook');
      return res.status(200).json({ ok: true });
    }

    res.status(400).json({ ok: false, error: 'Invalid type. Use "crm" or "post-call".' });
  } catch (error) {
    console.error('Error in POST /settings/webhooks/test:', error);
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.get('/call-logs', async (req, res) => {
  try {
    const { startDate, endDate, teamId } = req.query;
    const query = {};

    if (teamId) {
      query.team = teamId;
    }

    if (startDate || endDate) {
      query.eventTimestamp = {};
      if (startDate) {
        query.eventTimestamp.$gte = new Date(startDate);
      }
      if (endDate) {
        const inclusiveEnd = new Date(endDate);
        inclusiveEnd.setHours(23, 59, 59, 999);
        query.eventTimestamp.$lte = inclusiveEnd;
      }
    }

    const callLogs = await CallLog.find(query).sort({ eventTimestamp: -1 }).limit(500).lean();
    res.status(200).json(callLogs);
  } catch (error) {
    console.error('Error in GET /call-logs:', error);
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.post('/agent-answer', async (req, res) => {
  try {
    const { call_uuid: callUuid, answer } = req.body;

    // Placeholder for agent-response logic.
    res.status(200).json({
      ok: true,
      callUuid: callUuid || null,
      receivedAnswer: answer || null
    });
  } catch (error) {
    console.error('Error in /agent-answer:', error);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

app.get('/agents', async (req, res) => {
  try {
    const agents = await Agent.find().sort({ createdAt: -1 });
    res.status(200).json(agents);
  } catch (error) {
    console.error('Error in GET /agents:', error);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

app.post('/agents', async (req, res) => {
  try {
    const agent = await Agent.create(req.body);
    res.status(201).json(agent);
  } catch (error) {
    console.error('Error in POST /agents:', error);
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.delete('/agents/:id', async (req, res) => {
  try {
    const deletedAgent = await Agent.findByIdAndDelete(req.params.id);

    if (!deletedAgent) {
      return res.status(404).json({ ok: false, error: 'Agent not found' });
    }

    await Team.updateMany({}, { $pull: { agents: deletedAgent._id } });
    res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Error in DELETE /agents/:id:', error);
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.get('/teams', async (req, res) => {
  try {
    const teams = await Team.find().populate('agents').sort({ createdAt: -1 });
    res.status(200).json(teams);
  } catch (error) {
    console.error('Error in GET /teams:', error);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

app.post('/teams', async (req, res) => {
  try {
    const team = await Team.create({
      name: req.body.name,
      virtualNumber: req.body.virtualNumber,
      agents: req.body.agents || [],
      distributionMode: req.body.distributionMode || 'round-robin',
      stickyAgent: Boolean(req.body.stickyAgent)
    });
    const populatedTeam = await Team.findById(team._id).populate('agents');
    res.status(201).json(populatedTeam);
  } catch (error) {
    console.error('Error in POST /teams:', error);
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.patch('/teams/:id', async (req, res) => {
  try {
    const allowedUpdates = {
      name: req.body.name,
      virtualNumber: req.body.virtualNumber,
      agents: req.body.agents,
      distributionMode: req.body.distributionMode,
      stickyAgent: req.body.stickyAgent
    };

    const updatePayload = Object.fromEntries(
      Object.entries(allowedUpdates).filter(([, value]) => value !== undefined)
    );

    if (updatePayload.stickyAgent !== undefined) {
      updatePayload.stickyAgent = Boolean(updatePayload.stickyAgent);
    }

    const updatedTeam = await Team.findByIdAndUpdate(req.params.id, updatePayload, {
      new: true,
      runValidators: true
    }).populate('agents');

    if (!updatedTeam) {
      return res.status(404).json({ ok: false, error: 'Team not found' });
    }

    res.status(200).json(updatedTeam);
  } catch (error) {
    console.error('Error in PATCH /teams/:id:', error);
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.delete('/teams/:id', async (req, res) => {
  try {
    const deletedTeam = await Team.findByIdAndDelete(req.params.id);

    if (!deletedTeam) {
      return res.status(404).json({ ok: false, error: 'Team not found' });
    }

    res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Error in DELETE /teams/:id:', error);
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.get('/virtual-numbers/search', async (req, res) => {
  try {
    const countryIso = String(req.query.country || req.query.countryIso || 'US').toUpperCase();
    const areaCode = String(req.query.areaCode || '').trim();
    const type = String(req.query.type || 'local').toLowerCase();
    const limitValue = Number(req.query.limit || 20);
    const limit = Number.isFinite(limitValue) ? Math.min(Math.max(limitValue, 1), 50) : 20;

    let searchResults;
    try {
      searchResults = await plivoClient.numbers.search(countryIso, {
        type,
        services: 'voice',
        limit,
        ...(areaCode ? { pattern: areaCode } : {})
      });
    } catch (firstError) {
      searchResults = await plivoClient.numbers.search(countryIso, type, areaCode || '', 'voice', limit, 0);
    }

    const available = Array.isArray(searchResults?.objects) ? searchResults.objects : [];
    const formatted = available.map((item) => ({
      number: item.number || item.did || item.phone_number || '',
      region: item.region || item.lata || '',
      countryIso,
      type
    }));

    res.status(200).json(formatted);
  } catch (error) {
    console.error('Error in GET /virtual-numbers/search:', error);
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.get('/virtual-numbers', async (req, res) => {
  try {
    const storedNumbers = await VirtualNumber.find().populate('team').sort({ createdAt: -1 }).lean();
    const byNumber = new Map(storedNumbers.map((item) => [normalizePhone(item.number), item]));

    let plivoOwned = [];
    try {
      const plivoList = await plivoClient.numbers.list({ limit: 50 });
      plivoOwned = Array.isArray(plivoList?.objects) ? plivoList.objects : [];
    } catch (error) {
      // Fall back to stored numbers only if Plivo listing fails.
      plivoOwned = [];
    }

    const merged = plivoOwned.map((item) => {
      const number = normalizePhone(item.number || item.did || item.phone_number || '');
      const existing = byNumber.get(number);

      return {
        _id: existing?._id || number,
        number: existing?.number || item.number || item.did || item.phone_number || '',
        countryIso: existing?.countryIso || item.country || item.country_iso || '',
        areaCode: existing?.areaCode || '',
        type: existing?.type || item.type || 'local',
        team: existing?.team || null,
        createdAt: existing?.createdAt || null
      };
    });

    for (const stored of storedNumbers) {
      const key = normalizePhone(stored.number);
      if (!merged.find((item) => normalizePhone(item.number) === key)) {
        merged.push(stored);
      }
    }

    res.status(200).json(merged);
  } catch (error) {
    console.error('Error in GET /virtual-numbers:', error);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
});

app.post('/virtual-numbers/buy', async (req, res) => {
  try {
    const number = normalizePhone(req.body.number);
    const teamId = req.body.teamId || null;
    const countryIso = String(req.body.countryIso || 'US').toUpperCase();
    const areaCode = String(req.body.areaCode || '').trim();
    const type = String(req.body.type || 'local').toLowerCase();

    if (!number) {
      return res.status(400).json({ ok: false, error: 'number is required' });
    }

    await plivoClient.numbers.buy(number);

    const savedNumber = await VirtualNumber.findOneAndUpdate(
      { number },
      {
        $set: {
          number,
          countryIso,
          areaCode,
          type,
          team: teamId || null
        }
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).populate('team');

    res.status(201).json(savedNumber);
  } catch (error) {
    console.error('Error in POST /virtual-numbers/buy:', error);
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.patch('/virtual-numbers/:id/assign', async (req, res) => {
  try {
    const rawIdentifier = String(req.params.id || '');
    const numberIdentifier = normalizePhone(rawIdentifier);
    const teamId = req.body.teamId || null;

    if (teamId) {
      const teamExists = await Team.exists({ _id: teamId });
      if (!teamExists) {
        return res.status(404).json({ ok: false, error: 'Team not found' });
      }
    }

    let updated = null;
    if (mongoose.Types.ObjectId.isValid(rawIdentifier)) {
      updated = await VirtualNumber.findByIdAndUpdate(
        rawIdentifier,
        { $set: { team: teamId } },
        { new: true, runValidators: true }
      ).populate('team');
    }

    if (!updated && numberIdentifier) {
      updated = await VirtualNumber.findOneAndUpdate(
        { number: numberIdentifier },
        { $set: { number: numberIdentifier, team: teamId } },
        { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
      ).populate('team');
    }

    if (!updated) {
      return res.status(404).json({ ok: false, error: 'Virtual number not found' });
    }

    res.status(200).json(updated);
  } catch (error) {
    console.error('Error in PATCH /virtual-numbers/:id/assign:', error);
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.get('/health', (req, res) => {
  res.status(200).json({ ok: true });
});

async function startServer() {
  try {
    if (!mongoUri) {
      console.warn('Missing MONGO_URI in environment variables. MongoDB connection skipped.');
    } else {
      await mongoose.connect(mongoUri);
      console.log('Connected to MongoDB');
    }

    server.listen(port, () => {
      console.log(`Server listening on port ${port}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

module.exports = { app, plivoClient };



