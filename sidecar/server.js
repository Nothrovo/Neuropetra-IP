'use strict';

const dns = require('node:dns').promises;
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const { Pool } = require('pg');

function requiredSecret(name) {
  const file = process.env[`${name}_FILE`];
  const value = process.env[name];
  if (file && value) throw new Error(`${name} and ${name}_FILE cannot both be set`);
  const secret = file ? fs.readFileSync(file, 'utf8').trim() : value;
  if (!secret) throw new Error(`${name} is required`);
  return secret;
}

const pool = new Pool({ connectionString: requiredSecret('INGEST_DATABASE_URL'), max: 5, idleTimeoutMillis: 30000 });
const host = process.env.HOST || '0.0.0.0';
const port = Number.parseInt(process.env.PORT || '8899', 10);
const ttlDays = Number.parseInt(process.env.CACHE_TTL_DAYS || '7', 10);

const VALID_REP_SOURCES = new Set(['abuseipdb', 'virustotal', 'cdn_edge']);

// Smart AbuseIPDB IPv4 Edge Proxy (menghindari IP Cloudflare yang blackhole/timeout di jaringan kampus)
const ABUSE_HOST = 'api.abuseipdb.com';
const ABUSE_FALLBACK_EDGES = ['104.26.13.38', '104.26.12.38', '172.67.70.74'];
const EDGE_QUARANTINE_MS = 10 * 60 * 1000;
const DNS_CACHE_TTL_MS = 10 * 60 * 1000;
const abuseAgent = new https.Agent({ keepAlive: true, maxSockets: 8 });
const edgeState = {
  resolvedIps: [],
  resolvedAt: 0,
  activeEdge: null,
  quarantinedUntil: new Map(),
};

async function getCandidateEdges() {
  const now = Date.now();
  if (!edgeState.resolvedIps.length || now - edgeState.resolvedAt > DNS_CACHE_TTL_MS) {
    try {
      const ips = await dns.resolve4(ABUSE_HOST);
      if (Array.isArray(ips) && ips.length) {
        edgeState.resolvedIps = ips;
        edgeState.resolvedAt = now;
      }
    } catch {
      // keep previous or fallback
    }
  }
  const merged = Array.from(new Set([...edgeState.resolvedIps, ...ABUSE_FALLBACK_EDGES]));
  return merged.filter((ip) => (edgeState.quarantinedUntil.get(ip) || 0) <= now);
}

function quarantineEdge(edgeIp) {
  edgeState.quarantinedUntil.set(edgeIp, Date.now() + EDGE_QUARANTINE_MS);
  if (edgeState.activeEdge === edgeIp) edgeState.activeEdge = null;
}

function probeEdgeTls(edgeIp, timeoutMs = 2000) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        host: edgeIp,
        port: 443,
        servername: ABUSE_HOST,
        path: '/api/v2/check',
        method: 'HEAD',
        agent: abuseAgent,
        timeout: timeoutMs,
        headers: { Host: ABUSE_HOST },
      },
      (res) => {
        res.resume();
        resolve(edgeIp);
      },
    );
    req.on('timeout', () => {
      req.destroy(new Error('probe timeout'));
    });
    req.on('error', (err) => {
      quarantineEdge(edgeIp);
      reject(err);
    });
    req.end();
  });
}

async function pickHealthyAbuseEdge() {
  const now = Date.now();
  if (edgeState.activeEdge && (edgeState.quarantinedUntil.get(edgeState.activeEdge) || 0) <= now) {
    return edgeState.activeEdge;
  }
  const candidates = await getCandidateEdges();
  const list = candidates.length ? candidates : Array.from(new Set([...edgeState.resolvedIps, ...ABUSE_FALLBACK_EDGES]));
  try {
    const fastest = await Promise.any(list.map((ip) => probeEdgeTls(ip, 2000)));
    edgeState.activeEdge = fastest;
    return fastest;
  } catch {
    return list[0] || ABUSE_FALLBACK_EDGES[0];
  }
}

function callAbuseOnEdge(edgeIp, ip, apiKey, maxAgeInDays, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        host: edgeIp,
        port: 443,
        servername: ABUSE_HOST,
        path: `/api/v2/check?ipAddress=${encodeURIComponent(ip)}&maxAgeInDays=${encodeURIComponent(String(maxAgeInDays))}`,
        method: 'GET',
        agent: abuseAgent,
        timeout: timeoutMs,
        headers: {
          Host: ABUSE_HOST,
          Key: apiKey,
          Accept: 'application/json',
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => { raw += c; });
        res.on('end', () => {
          let parsed = null;
          try { parsed = JSON.parse(raw); } catch {}
          resolve({
            edgeIp,
            statusCode: res.statusCode || 0,
            rateLimitRemaining: res.headers['x-ratelimit-remaining'] ?? null,
            retryAfter: res.headers['retry-after'] ?? null,
            data: parsed?.data || null,
            error: parsed?.errors?.[0]?.detail || (res.statusCode >= 400 ? `HTTP ${res.statusCode}` : null),
          });
        });
      },
    );
    req.on('timeout', () => {
      req.destroy(new Error('ETIMEDOUT'));
    });
    req.on('error', reject);
    req.end();
  });
}

async function postAbuseCheck(req, res) {
  const body = await readBody(req);
  if (!validIp(body.ip)) return send(res, 400, { ok: false, error: 'a valid IP is required' });
  const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  if (!apiKey) return send(res, 400, { ok: false, error: 'apiKey is required' });
  const ip = normalizeIp(body.ip);
  const maxAgeInDays = Math.min(365, Math.max(1, Number.parseInt(body.maxAgeInDays || '90', 10) || 90));

  let lastErr = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const edgeIp = await pickHealthyAbuseEdge();
    try {
      const result = await callAbuseOnEdge(edgeIp, ip, apiKey, maxAgeInDays, 6000);
      return send(res, 200, {
        ok: result.statusCode >= 200 && result.statusCode < 300 && Boolean(result.data),
        ...result,
      });
    } catch (err) {
      lastErr = err;
      quarantineEdge(edgeIp);
    }
  }
  return send(res, 502, {
    ok: false,
    statusCode: 502,
    error: lastErr?.code || lastErr?.message || 'abuseipdb_unreachable',
  });
}

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

function array(value) {
  return Array.isArray(value) ? value.filter((v) => typeof v === 'string' && v.trim()) : [];
}

function json(value) {
  return value == null ? null : JSON.stringify(value);
}

function normalizeIp(value) {
  if (typeof value !== 'string') return '';
  let s = value.trim().replace(/^\[|\]$/g, '');
  const mapped = s.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i);
  if (mapped) s = mapped[1];
  if (s.includes(':')) s = s.toLowerCase();
  return s;
}

function validIp(value) {
  const s = normalizeIp(value);
  return s.length > 0 && s.length <= 45 && /^[0-9a-fA-F:.]+$/.test(s);
}

function cleanText(value) {
  if (typeof value !== 'string') return null;
  const s = value.trim();
  if (!s || /pending batch query|external network/i.test(s)) return null;
  return s;
}

function cleanReputationSource(value) {
  if (typeof value !== 'string') return null;
  const s = value.trim().toLowerCase();
  return VALID_REP_SOURCES.has(s) ? s : null;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) reject(new Error('request too large'));
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch {
        reject(new Error('invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

const MERGED_GET_SQL = `
  SELECT
    COALESCE(c.ip, r.ip) AS ip,
    c.first_seen,
    c.last_seen,
    c.last_alert_id,
    CASE
      WHEN r.ip IS NOT NULL AND r.abuse_score IS NOT NULL THEN 'abuseipdb'
      WHEN c.reputation_source IN ('abuseipdb', 'virustotal', 'cdn_edge') THEN c.reputation_source
      ELSE NULL
    END AS reputation_source,
    COALESCE(r.abuse_score, c.abuse_score) AS abuse_score,
    c.vt_malicious,
    COALESCE(r.country_code, c.country_code) AS country_code,
    COALESCE(r.isp, c.isp) AS isp,
    COALESCE(r.geo_json, c.geo_json) AS geo_json,
    COALESCE(r.reputation_json, c.reputation_json) AS reputation_json,
    COALESCE(c.attack_types, ARRAY[]::text[]) AS attack_types,
    COALESCE(c.mitre_tactics, ARRAY[]::text[]) AS mitre_tactics,
    COALESCE(c.target_hosts, ARRAY[]::text[]) AS target_hosts,
    COALESCE(c.endpoints_targeted, ARRAY[]::text[]) AS endpoints_targeted,
    COALESCE(c.http_methods_used, ARRAY[]::text[]) AS http_methods_used,
    COALESCE(c.total_alert_count, 0) AS total_alert_count,
    c.notes,
    COALESCE(r.reputation_checked_at, c.reputation_checked_at) AS reputation_checked_at
  FROM ip_intel_cache c
  FULL OUTER JOIN ip_intel_reputation r ON c.ip = r.ip
  WHERE COALESCE(c.ip, r.ip) = ANY($1)
    AND COALESCE(r.reputation_checked_at, c.reputation_checked_at) >= NOW() - ($2::int * INTERVAL '1 day')
    AND (
      (r.ip IS NOT NULL AND (r.reputation_json IS NOT NULL OR r.abuse_score IS NOT NULL))
      OR (c.reputation_source IN ('abuseipdb', 'virustotal') AND c.reputation_json IS NOT NULL)
      OR c.reputation_source = 'cdn_edge'
    )
`;

const FALLBACK_GET_SQL = `
  SELECT * FROM ip_intel_cache
  WHERE ip = ANY($1)
    AND reputation_checked_at >= NOW() - ($2::int * INTERVAL '1 day')
    AND (
      (reputation_source IN ('abuseipdb', 'virustotal') AND reputation_json IS NOT NULL)
      OR reputation_source = 'cdn_edge'
    )
`;

async function getIpIntel(req, res) {
  const rawIps = (new URL(req.url, 'http://localhost').searchParams.get('ips') || '')
    .split(',')
    .map((ip) => ip.trim())
    .filter(validIp)
    .slice(0, 100);
  if (!rawIps.length) return send(res, 200, { cached: {} });

  const normalizedIps = Array.from(new Set(rawIps.map(normalizeIp)));
  let result;
  try {
    result = await pool.query(MERGED_GET_SQL, [normalizedIps, ttlDays]);
  } catch (err) {
    if (err && (err.code === '42501' || err.code === '42P01')) {
      result = await pool.query(FALLBACK_GET_SQL, [normalizedIps, ttlDays]);
    } else {
      throw err;
    }
  }

  const cached = {};
  for (const row of result.rows) {
    cached[row.ip] = row;
  }
  send(res, 200, { cached });
}

async function postIpIntel(req, res) {
  const data = await readBody(req);
  if (!validIp(data.ip)) return send(res, 400, { error: 'a valid IP is required' });
  const ip = normalizeIp(data.ip);

  // Jangan pernah meracuni cache reputasi dengan status error sementara
  // ('rate_limited', 'unavailable', 'time_budget_exceeded').
  const repSource = cleanReputationSource(data.reputation_source);
  const abuseScore =
    repSource && data.abuse_score != null && Number.isFinite(Number(data.abuse_score))
      ? Math.round(Number(data.abuse_score))
      : null;
  const vtMalicious =
    repSource && data.vt_malicious != null && Number.isFinite(Number(data.vt_malicious))
      ? Math.round(Number(data.vt_malicious))
      : null;
  const repJson = repSource && data.reputation_json != null ? data.reputation_json : null;
  const countryCode = cleanText(data.country_code);
  const isp = cleanText(data.isp);
  const geoJson = data.geo_json && typeof data.geo_json === 'object' ? data.geo_json : null;

  const hasValidReputation = Boolean(
    repSource === 'cdn_edge' ||
    (repSource && (repJson !== null || abuseScore !== null || vtMalicious !== null)),
  );

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO ip_intel_cache (
        ip, first_seen, last_seen, reputation_checked_at, last_alert_id,
        reputation_source, abuse_score, vt_malicious, country_code, isp, geo_json, reputation_json,
        attack_types, mitre_tactics, target_hosts, endpoints_targeted, http_methods_used, total_alert_count
      ) VALUES ($1,NOW(),NOW(),$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11,$12,$13,$14,$15,1)
      ON CONFLICT (ip) DO UPDATE SET
        last_seen=NOW(),
        reputation_checked_at=COALESCE(EXCLUDED.reputation_checked_at, ip_intel_cache.reputation_checked_at),
        last_alert_id=COALESCE(EXCLUDED.last_alert_id, ip_intel_cache.last_alert_id),
        reputation_source=COALESCE(EXCLUDED.reputation_source, ip_intel_cache.reputation_source),
        abuse_score=COALESCE(EXCLUDED.abuse_score, ip_intel_cache.abuse_score),
        vt_malicious=COALESCE(EXCLUDED.vt_malicious, ip_intel_cache.vt_malicious),
        country_code=COALESCE(EXCLUDED.country_code, ip_intel_cache.country_code),
        isp=COALESCE(EXCLUDED.isp, ip_intel_cache.isp),
        geo_json=COALESCE(EXCLUDED.geo_json, ip_intel_cache.geo_json),
        reputation_json=COALESCE(EXCLUDED.reputation_json, ip_intel_cache.reputation_json),
        attack_types=(SELECT ARRAY(SELECT DISTINCT unnest(ip_intel_cache.attack_types || EXCLUDED.attack_types))),
        mitre_tactics=(SELECT ARRAY(SELECT DISTINCT unnest(ip_intel_cache.mitre_tactics || EXCLUDED.mitre_tactics))),
        target_hosts=(SELECT ARRAY(SELECT DISTINCT unnest(ip_intel_cache.target_hosts || EXCLUDED.target_hosts))),
        endpoints_targeted=(SELECT ARRAY(SELECT DISTINCT unnest(ip_intel_cache.endpoints_targeted || EXCLUDED.endpoints_targeted))),
        http_methods_used=(SELECT ARRAY(SELECT DISTINCT unnest(ip_intel_cache.http_methods_used || EXCLUDED.http_methods_used))),
        total_alert_count=ip_intel_cache.total_alert_count+1`,
      [
        ip,
        hasValidReputation ? new Date().toISOString() : null,
        data.last_alert_id || null,
        repSource,
        abuseScore,
        vtMalicious,
        countryCode,
        isp,
        json(geoJson),
        json(repJson),
        array(data.attack_types),
        array(data.mitre_tactics),
        array(data.target_hosts),
        array(data.endpoints_targeted),
        array(data.http_methods_used),
      ],
    );
    if (data.alert_type || data.attack_subtype) {
      await client.query(
        `INSERT INTO ip_intel_events (ip,seen_at,alert_type,attack_subtype,mitre,target_host,endpoint,outcome,raw_summary)
         VALUES ($1,NOW(),$2,$3,$4,$5,$6,$7,$8)`,
        [
          ip,
          data.alert_type || null,
          data.attack_subtype || null,
          array(data.mitre_tactics),
          data.target_host || null,
          data.endpoint || null,
          data.outcome || null,
          data.raw_summary || null,
        ],
      );
    }
    await client.query('COMMIT');
    send(res, 200, { ok: true, ip, reputationSaved: hasValidReputation });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

const server = http.createServer(async (req, res) => {
  const path = (req.url || '').split('?')[0];
  try {
    if (req.method === 'GET' && path === '/health') {
      await pool.query('SELECT 1');
      const now = Date.now();
      const quarantined = Array.from(edgeState.quarantinedUntil.entries())
        .filter(([, until]) => until > now)
        .map(([ip]) => ip);
      return send(res, 200, {
        ok: true,
        pg: 'connected',
        abuseProxy: { activeEdge: edgeState.activeEdge, quarantinedEdges: quarantined },
      });
    }
    if (req.method === 'GET' && path === '/ip-intel') return await getIpIntel(req, res);
    if (req.method === 'POST' && path === '/ip-intel') return await postIpIntel(req, res);
    if (req.method === 'POST' && path === '/ip-intel/abuse-check') return await postAbuseCheck(req, res);
    send(res, 404, { error: 'not found' });
  } catch (error) {
    console.error(error.message);
    send(res, 500, { error: 'internal error' });
  }
});

server.listen(port, host, () => console.log(`IP intel sidecar listening on ${host}:${port}`));
