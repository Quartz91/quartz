/* =========================================================
   按 IP 的额度存储（内存固定窗口）
   - 每分钟请求数
   - 每日请求数
   - 每日 token 数
   - 每日窗口按配置的 UTC 偏移切分，默认 UTC+8
   生产环境的单进程 Node 服务可直接使用。多实例部署时，
   需要把这份存储替换为 Redis 等共享存储。
   ========================================================= */
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

export function createQuotaStore({
  perMinute,
  perDay,
  dailyTokens,
  timezoneOffsetMinutes = 480,
  now = Date.now
}) {
  const records = new Map();
  const dayOffsetMs = timezoneOffsetMinutes * MINUTE_MS;

  function minuteKeyFor(time) {
    return Math.floor(time / MINUTE_MS);
  }

  function dayKeyFor(time) {
    return Math.floor((time + dayOffsetMs) / DAY_MS);
  }

  function getRecord(ip) {
    let record = records.get(ip);
    if (!record) {
      record = {
        minuteKey: 0,
        minuteCount: 0,
        dayKey: 0,
        dayCount: 0,
        dayTokens: 0,
        lastSeen: 0
      };
      records.set(ip, record);
    }
    return record;
  }

  function refresh(record, time) {
    const minuteKey = minuteKeyFor(time);
    const dayKey = dayKeyFor(time);

    if (record.minuteKey !== minuteKey) {
      record.minuteKey = minuteKey;
      record.minuteCount = 0;
    }

    if (record.dayKey !== dayKey) {
      record.dayKey = dayKey;
      record.dayCount = 0;
      record.dayTokens = 0;
    }

    record.lastSeen = time;
  }

  function snapshot(record, time) {
    const nextMinute = (record.minuteKey + 1) * MINUTE_MS;
    const nextDay = (record.dayKey + 1) * DAY_MS - dayOffsetMs;

    return {
      minute: {
        limit: perMinute,
        used: record.minuteCount,
        remaining: Math.max(0, perMinute - record.minuteCount),
        resetAt: new Date(nextMinute).toISOString()
      },
      day: {
        limit: perDay,
        used: record.dayCount,
        remaining: Math.max(0, perDay - record.dayCount),
        resetAt: new Date(nextDay).toISOString()
      },
      tokens: {
        limit: dailyTokens,
        used: record.dayTokens,
        remaining: Math.max(0, dailyTokens - record.dayTokens),
        resetAt: new Date(nextDay).toISOString()
      }
    };
  }

  function deny(reason, retryAfterSeconds, record, time) {
    return {
      allowed: false,
      reason,
      retryAfterSeconds: Math.max(1, Math.ceil(retryAfterSeconds)),
      quota: snapshot(record, time)
    };
  }

  function consume(ip) {
    const time = now();
    const record = getRecord(ip);
    refresh(record, time);

    if (record.minuteCount >= perMinute) {
      const retryAfter = ((record.minuteKey + 1) * MINUTE_MS - time) / 1000;
      return deny('minute', retryAfter, record, time);
    }

    if (record.dayCount >= perDay) {
      const retryAfter = ((record.dayKey + 1) * DAY_MS - dayOffsetMs - time) / 1000;
      return deny('day', retryAfter, record, time);
    }

    if (record.dayTokens >= dailyTokens) {
      const retryAfter = ((record.dayKey + 1) * DAY_MS - dayOffsetMs - time) / 1000;
      return deny('tokens', retryAfter, record, time);
    }

    record.minuteCount += 1;
    record.dayCount += 1;

    return {
      allowed: true,
      quota: snapshot(record, time)
    };
  }

  // DeepSeek 请求失败时不扣请求次数。窗口刚跨分钟/跨天时只做安全递减。
  function refund(ip) {
    const record = records.get(ip);
    if (!record) return;

    const time = now();
    refresh(record, time);
    record.minuteCount = Math.max(0, record.minuteCount - 1);
    record.dayCount = Math.max(0, record.dayCount - 1);
  }

  function addTokens(ip, tokens) {
    const time = now();
    const record = getRecord(ip);
    refresh(record, time);

    const amount = Number(tokens);
    if (Number.isFinite(amount) && amount > 0) {
      record.dayTokens += Math.floor(amount);
    }

    return snapshot(record, time);
  }

  function getUsage(ip) {
    const time = now();
    const record = getRecord(ip);
    refresh(record, time);
    return snapshot(record, time);
  }

  function prune() {
    const currentDayKey = dayKeyFor(now());
    for (const [ip, record] of records) {
      if (currentDayKey - record.dayKey > 2) {
        records.delete(ip);
      }
    }
  }

  return {
    consume,
    refund,
    addTokens,
    getUsage,
    prune
  };
}
