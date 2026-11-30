const SCORE_TABLE_24P = {
  1: 15, 2: 12, 3: 10, 4: 9, 5: 9, 6: 8,
  7: 8, 8: 7, 9: 7, 10: 6, 11: 6, 12: 6,
  13: 5, 14: 5, 15: 5, 16: 4, 17: 4, 18: 4,
  19: 3, 20: 3, 21: 3, 22: 2, 23: 2, 24: 1
};

const SCORE_TABLE_12P = {
  1: 15, 2: 12, 3: 10, 4: 9, 5: 8, 6: 7,
  7: 6,  8: 5,  9: 4,  10: 3, 11: 2, 12: 1
};

export function is12pScoreMode(modeOrCount) {
  if (modeOrCount === 12 || modeOrCount === '12' || modeOrCount === '12p') {
    return true;
  }
  const m = String(modeOrCount || '').toLowerCase();
  return m === 'lounge12p' || m === 'mkworld12p' || m.includes('12p');
}

export function calcScore(rank, modeOrCount = null) {
  const r = Number(rank);
  const table = is12pScoreMode(modeOrCount) ? SCORE_TABLE_12P : SCORE_TABLE_24P;
  return table[r] || 0;
}

export function calcStats(records) {
  if (!records || records.length === 0) return null;

  const count = records.length;
  let totalScore = 0;
  let totalRank = 0;
  let wins = 0;
  let top3 = 0;
  let top6 = 0;
  let top12 = 0;

  for (const r of records) {
    const rank = Number(r.rank);
    const score = r.score != null ? Number(r.score) : calcScore(rank, r.mode);
    totalScore += score;
    totalRank += rank;
    if (rank === 1) wins++;
    if (rank <= 3) top3++;
    if (rank <= 6) top6++;
    if (rank <= 12) top12++;
  }

  return {
    count,
    totalScore,
    avgScore: totalScore / count,
    expected12RaceScore: (totalScore / count) * 12,
    avgRank: totalRank / count,
    winRate: (wins / count) * 100,
    top3Rate: (top3 / count) * 100,
    top6Rate: (top6 / count) * 100,
    top12Rate: (top12 / count) * 100
  };
}

export function calcCourseRanking(records, minRaces = 1) {
  const byCourse = new Map();

  for (const r of records) {
    const name = r.course || 'Unknown';
    if (!byCourse.has(name)) byCourse.set(name, []);
    byCourse.get(name).push(r);
  }

  const list = [];
  for (const [course, listRecords] of byCourse.entries()) {
    if (listRecords.length < minRaces) continue;
    const stats = calcStats(listRecords);
    list.push({
      course,
      ...stats
    });
  }

  list.sort((a, b) => b.avgScore - a.avgScore || a.avgRank - b.avgRank);
  return list;
}
