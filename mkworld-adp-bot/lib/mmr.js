import { extractPlayersFromMessage } from './extractRoom.js';

export const FORMAT_SETTINGS = {
  ffa:     { teamSize: 1,  totalTeams: 24, C: 30,  D: 10,  P: 9500, labelJa: 'FFA (24人 個人戦)', labelEn: 'FFA (24p Solo)' },
  '2v2':   { teamSize: 2,  totalTeams: 12, C: 60,  D: 20,  P: 5500, labelJa: '2v2 (12チーム)',    labelEn: '2v2 (12 Teams)' },
  '3v3':   { teamSize: 3,  totalTeams: 8,  C: 90,  D: 30,  P: 5100, labelJa: '3v3 (8チーム)',     labelEn: '3v3 (8 Teams)' },
  '4v4':   { teamSize: 4,  totalTeams: 6,  C: 120, D: 40,  P: 4800, labelJa: '4v4 (6チーム)',     labelEn: '4v4 (6 Teams)' },
  '6v6':   { teamSize: 6,  totalTeams: 4,  C: 180, D: 60,  P: 4650, labelJa: '6v6 (4チーム)',     labelEn: '6v6 (4 Teams)' },
  '8v8':   { teamSize: 8,  totalTeams: 3,  C: 240, D: 80,  P: 4550, labelJa: '8v8 (3チーム)',     labelEn: '8v8 (3 Teams)' },
  '12v12': { teamSize: 12, totalTeams: 2,  C: 300, D: 100, P: 4500, labelJa: '12v12 (2チーム)',   labelEn: '12v12 (2 Teams)' }
};

export function formatOrdinalEn(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function parseHeaderInputList(input, formatKey = 'ffa', sortBy = 'mmr_desc') {
  const config = FORMAT_SETTINGS[formatKey] || FORMAT_SETTINGS.ffa;
  const { players } = extractPlayersFromMessage(input, {
    teamSize: config.teamSize,
    sortBy
  });
  return players;
}

export function parseHeaderInput(input, formatKey = 'ffa', sortBy = 'mmr_desc') {
  const nameMmrMap = new Map();
  const list = parseHeaderInputList(input, formatKey, sortBy);
  for (const item of list) {
    nameMmrMap.set(item.name, item.mmr);
  }
  return nameMmrMap;
}

export function parseScoreboardInput(input) {
  const nameScoreMap = new Map();
  const linesArr = String(input || '').split(/\r?\n/);

  for (const line of linesArr) {
    const cleanLine = line.trim();
    if (!cleanLine) continue;

    const matchTeamFormat = cleanLine.match(/^(.+?)\s*\[.*?\]\s*(\d+)(\s*\+\s*(\d+))?$/);
    if (matchTeamFormat) {
      const name = matchTeamFormat[1].replace(/\\/g, '').trim();
      let score = Number(matchTeamFormat[2]);
      if (matchTeamFormat[4]) score += Number(matchTeamFormat[4]);
      nameScoreMap.set(name, score);
      continue;
    }

    const matchFFA = cleanLine.match(/^\s*([^\+]+?)\s+(\d+)(\s*\+\s*(\d+))?\s*$/);
    if (matchFFA) {
      const name = matchFFA[1].replace(/\\/g, '').trim();
      let score = Number(matchFFA[2]);
      if (matchFFA[4]) score += Number(matchFFA[4]);
      nameScoreMap.set(name, score);
    }
  }
  return nameScoreMap;
}

export function calculateMmrAdjustment(mmrA, mmrB, decision, config) {
  const cap = config.C;
  const baseline = config.D;
  const scaling_factor = config.P;
  const logistic_base = 11;

  if (decision === 0) {
    return (
      Math.sign(mmrB - mmrA) *
      (cap / (1 + (cap / baseline - 1) * Math.pow(logistic_base, -Math.abs(mmrB - mmrA) / scaling_factor)) -
        cap / 3)
    );
  }
  return (
    (Math.sign(decision) * cap) /
    (1 + (cap / baseline - 1) * Math.pow(logistic_base, (-Math.sign(decision) * (mmrB - mmrA)) / scaling_factor))
  );
}

function findTargetPlayer(headerList, rawQuery) {
  const q = String(rawQuery || '').trim();
  if (!q) return null;

  // 1. 完全一致
  let found = headerList.find((m) => m.name === q);
  if (found) return found;

  // 2. 大文字小文字を無視した完全一致
  const qLower = q.toLowerCase();
  found = headerList.find((m) => m.name.toLowerCase() === qLower);
  if (found) return found;

  // 3. 部分一致（先頭一致優先、または一意に決まるもの）
  const partialMatches = headerList.filter((m) => m.name.toLowerCase().includes(qLower));
  if (partialMatches.length === 1) return partialMatches[0];
  if (partialMatches.length > 1) {
    return partialMatches.find((m) => m.name.toLowerCase().startsWith(qLower)) || partialMatches[0];
  }

  return null;
}

export function processText(headerText, scoreboardText, format = 'ffa', sortBy = 'mmr_desc') {
  const config = FORMAT_SETTINGS[format] || FORMAT_SETTINGS.ffa;

  const headerList = parseHeaderInputList(headerText, format, sortBy);
  const nameMmrMap = parseHeaderInput(headerText, format, sortBy);
  const nameScoreMap = parseScoreboardInput(scoreboardText);
  const playersInfo = [];
  const mismatchedNames = [];

  if (headerList.length !== 24 || nameScoreMap.size !== 24) {
    return { ok: false, reason: 'count' };
  }

  for (const [name] of nameScoreMap) {
    if (!nameMmrMap.has(name)) mismatchedNames.push(name);
  }
  if (mismatchedNames.length > 0) {
    return { ok: false, reason: 'mismatch', mismatchedNames };
  }

  const playerTeamMap = new Map();
  const teamScoreMap = new Map();
  const teamAvgMmrMap = new Map();

  headerList.forEach((item) => {
    playerTeamMap.set(item.name, item.teamId);
    const score = nameScoreMap.get(item.name) || 0;
    teamScoreMap.set(item.teamId, (teamScoreMap.get(item.teamId) || 0) + score);
  });

  if (config.teamSize > 1) {
    for (let tId = 1; tId <= config.totalTeams; tId++) {
      const members = headerList.filter((m) => m.teamId === tId);
      if (members.length > 0) {
        const avg = members.reduce((sum, m) => sum + m.mmr, 0) / members.length;
        teamAvgMmrMap.set(tId, avg);
      }
    }
  }

  for (const item1 of headerList) {
    const name1 = item1.name;
    const mmr1 = item1.mmr;
    const player = {
      name: name1,
      mmrBefore: mmr1,
      mmrChange: 0,
      mmrAfter: 0,
      score: nameScoreMap.get(name1),
      place: 0
    };

    const team1 = playerTeamMap.get(name1);
    const team1Score = teamScoreMap.get(team1);

    if (config.teamSize > 1) {
      const myTeamAvgMmr = teamAvgMmrMap.get(team1);

      for (let tId = 1; tId <= config.totalTeams; tId++) {
        if (tId === team1) continue;
        const team2Score = teamScoreMap.get(tId);
        const decision = Math.sign(team1Score - team2Score);
        const opponentAvgMmr = teamAvgMmrMap.get(tId);

        player.place += decision === -1 ? 1 : 0;
        player.mmrChange += calculateMmrAdjustment(myTeamAvgMmr, opponentAvgMmr, decision, config);
      }
    } else {
      for (const item2 of headerList) {
        if (item1.name === item2.name) continue;
        const decision = Math.sign(player.score - nameScoreMap.get(item2.name));
        player.place += decision === -1 ? 1 : 0;
        player.mmrChange += calculateMmrAdjustment(player.mmrBefore, item2.mmr, decision, config);
      }
    }

    player.mmrChange = Math.trunc(player.mmrChange);
    player.mmrAfter = Math.max(player.mmrBefore + player.mmrChange, 0);
    player.mmrChange = player.mmrAfter - player.mmrBefore;
    playersInfo.push(player);
  }

  playersInfo.sort((a, b) => (a.place !== b.place ? a.place - b.place : a.mmrBefore - b.mmrBefore));

  return { ok: true, playersInfo };
}

export function getMmrChangeSummaryText(playersInfo) {
  let longestNameLength = 0;
  let longestMmrBeforeLength = 0;
  let longestMmrAfterLength = 0;
  let longestMmrDeltaLength = 0;
  const mmrDeltaTextMap = new Map();

  for (const player of playersInfo) {
    if (player.name.length > longestNameLength) longestNameLength = player.name.length;
    if (String(player.mmrBefore).length > longestMmrBeforeLength) longestMmrBeforeLength = String(player.mmrBefore).length;
    if (String(player.mmrAfter).length > longestMmrAfterLength) longestMmrAfterLength = String(player.mmrAfter).length;
    const mmrDeltaText = (player.mmrChange > 0 ? '+' : '') + player.mmrChange;
    if (mmrDeltaText.length > longestMmrDeltaLength) longestMmrDeltaLength = mmrDeltaText.length;
    mmrDeltaTextMap.set(player.name, mmrDeltaText);
  }

  let mmrAdjustmentText = '```Expected MMR Changes (unofficial)';
  for (const player of playersInfo) {
    const mmrDeltaText = mmrDeltaTextMap.get(player.name);
    mmrAdjustmentText +=
      '\n' +
      player.name +
      ' '.repeat(longestNameLength - player.name.length) +
      ': ' +
      ' '.repeat(longestMmrBeforeLength - String(player.mmrBefore).length) +
      player.mmrBefore +
      ' --> ' +
      ' '.repeat(longestMmrAfterLength - String(player.mmrAfter).length) +
      player.mmrAfter +
      ' (' +
      ' '.repeat(longestMmrDeltaLength - mmrDeltaText.length) +
      mmrDeltaText +
      ')';
  }

  mmrAdjustmentText += '```\n-# Generated using custom calculator. No warranty implied. May contain errors.';
  return mmrAdjustmentText;
}

export function buildMmrMatrixText(headerText, formatKey = 'ffa', target, lang = 'ja', sortBy = 'mmr_desc') {
  const isEn = lang === 'en';
  const config = FORMAT_SETTINGS[formatKey] || FORMAT_SETTINGS.ffa;
  const headerList = parseHeaderInputList(headerText, formatKey, sortBy);

  if (headerList.length !== 24) {
    return {
      ok: false,
      message: isEn
        ? 'Error: Player list does not contain exactly 24 players.'
        : 'エラー: プレイヤーリストが24人分正しく読み込めていません。'
    };
  }

  let targetMembers = [];
  if (target?.type === 'team') {
    const teamId = Number(target.value);
    targetMembers = headerList.filter((item) => item.teamId === teamId);
  } else if (target?.type === 'player') {
    const member = findTargetPlayer(headerList, target.value);
    if (member) {
      if (config.teamSize > 1) {
        targetMembers = headerList.filter((item) => item.teamId === member.teamId);
      } else {
        targetMembers.push(member);
      }
    }
  }

  if (targetMembers.length === 0) {
    return {
      ok: false,
      message: isEn ? 'Error: Target player or team not found.' : 'エラー: 対象のプレイヤーまたはチームが見つかりません。'
    };
  }

  const teamAvgMmrs = new Map();
  if (config.teamSize > 1) {
    for (let tId = 1; tId <= config.totalTeams; tId++) {
      const members = headerList.filter((m) => m.teamId === tId);
      if (members.length > 0) {
        const avg = members.reduce((sum, m) => sum + m.mmr, 0) / members.length;
        teamAvgMmrs.set(tId, avg);
      }
    }
  }

  let fullOutputText = '';
  const isTeamMode = config.teamSize > 1;
  const fmtLabel = isEn ? config.labelEn : config.labelJa;

  targetMembers.forEach((targetItem, memberIdx) => {
    const selectedName = targetItem.name;
    const targetMmr = targetItem.mmr;
    const targetTeamId = targetItem.teamId;

    const opponentMmrs = [];
    if (isTeamMode) {
      for (let tId = 1; tId <= config.totalTeams; tId++) {
        if (tId !== targetTeamId) opponentMmrs.push(teamAvgMmrs.get(tId));
      }
    } else {
      headerList.forEach((item) => {
        if (item.name !== selectedName) opponentMmrs.push(item.mmr);
      });
    }

    opponentMmrs.sort((a, b) => a - b);

    if (memberIdx > 0) fullOutputText += '\n' + '='.repeat(60) + '\n\n';

    if (isTeamMode) {
      fullOutputText += isEn
        ? `=== [Team ${targetTeamId} / ${selectedName} (${targetMmr} MMR)] ${fmtLabel} Matrix ===\nTeam Place | Expected Range\n----------------------------------------\n`
        : `=== 【Team ${targetTeamId} / ${selectedName} (${targetMmr} MMR)】 ${fmtLabel} 早見表 ===\nチーム順位 | 予想変動レンジ\n----------------------------------------\n`;
    } else {
      fullOutputText += isEn
        ? `=== [${selectedName} (${targetMmr} MMR)] ${fmtLabel} Matrix ===\nPlace      | Expected Range            | Est. New MMR\n----------------------------------------------------------\n`
        : `=== 【${selectedName} (${targetMmr} MMR)】 ${fmtLabel} 早見表 ===\n順位       | 予想変動レンジ            | 変動後MMR目安\n----------------------------------------------------------\n`;
    }

    const numTeams = config.totalTeams;
    const totalOpponents = opponentMmrs.length;

    for (let place = 1; place <= numTeams; place++) {
      const winningCount = isTeamMode ? numTeams - place : 24 - place;
      const losingCount = isTeamMode ? place - 1 : place - 1;

      let realisticMaxChange = 0;
      let realisticMinChange = 0;

      for (let i = 0; i < totalOpponents; i++) {
        const oppMmr = opponentMmrs[i];

        if (i >= losingCount) {
          realisticMaxChange += calculateMmrAdjustment(targetMmr, oppMmr, 1, config);
        } else {
          realisticMaxChange += calculateMmrAdjustment(targetMmr, oppMmr, -1, config);
        }

        if (i < winningCount) {
          realisticMinChange += calculateMmrAdjustment(targetMmr, oppMmr, 1, config);
        } else {
          realisticMinChange += calculateMmrAdjustment(targetMmr, oppMmr, -1, config);
        }
      }

      const valMax = Math.round(Math.max(realisticMaxChange, realisticMinChange));
      const valMin = Math.round(Math.min(realisticMaxChange, realisticMinChange));

      const maxText = (valMax > 0 ? '+' : '') + valMax;
      const minText = (valMin > 0 ? '+' : '') + valMin;

      const placeStr = isEn
        ? formatOrdinalEn(place).padStart(4, ' ')
        : String(place).padStart(2, ' ') + '位';

      const rangeStr =
        valMin === valMax
          ? `${maxText.padStart(5, ' ')} MMR`
          : `${minText.padStart(5, ' ')} ～ ${maxText.padStart(5, ' ')} MMR`;

      if (isTeamMode) {
        fullOutputText += `${placeStr.padEnd(10, ' ')} | ${rangeStr}\n`;
      } else {
        const finalMaxMmr = Math.max(targetMmr + valMax, 0);
        const finalMinMmr = Math.max(targetMmr + valMin, 0);
        const afterMmrStr = finalMinMmr === finalMaxMmr ? `${finalMaxMmr}` : `${finalMinMmr} ～ ${finalMaxMmr}`;
        fullOutputText += `${placeStr.padEnd(11, ' ')} | ${rangeStr.padEnd(24, ' ')} | ${afterMmrStr}\n`;
      }
    }
  });

  return { ok: true, text: fullOutputText };
}