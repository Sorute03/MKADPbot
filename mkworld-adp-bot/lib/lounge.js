export async function fetchLoungePlayerStats({ name, playerId, season = '', game = 'mkworld' }) {
  const baseUrl = 'https://lounge.mkcentral.com/api/player/details';
  const params = new URLSearchParams();
  if (playerId) params.set('id', String(playerId));
  if (name) params.set('name', String(name));
  if (season) params.set('season', String(season));
  if (game) params.set('game', String(game));

  const targetUrl = `${baseUrl}?${params.toString()}`;
  const proxyUrl = process.env.LOUNGE_PROXY_URL
    ? `${process.env.LOUNGE_PROXY_URL}?url=${encodeURIComponent(targetUrl)}`
    : targetUrl;

  const res = await fetch(proxyUrl, {
    headers: { Accept: 'application/json' }
  });

  if (!res.ok) {
    throw new Error(`Lounge API returned status ${res.status}`);
  }

  const data = await res.json();
  return {
    id: data.playerId ?? data.id ?? playerId ?? '-',
    name: data.name ?? name ?? 'Unknown',
    mmr: data.mmr ?? null,
    maxMmr: data.maxMmr ?? data.peakMmr ?? null,
    rank: data.overallRank ?? data.rank ?? '-',
    eventsPlayed: data.eventsPlayed ?? 0,
    winRate: data.winRate ?? null,
    winLossLastTen: data.winLossLastTen ?? '-',
    mmrChanges: Array.isArray(data.mmrChanges) ? data.mmrChanges.slice(0, 5) : []
  };
}