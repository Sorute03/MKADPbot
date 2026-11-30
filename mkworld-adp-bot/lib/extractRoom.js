/**
 * Discordの部屋告知テキスト全体から24人を抽出し、必要に応じて整列する
 * @param {string} rawText
 * @param {object} options
 * @param {number} options.teamSize
 * @param {'mmr_desc' | 'index'} options.sortBy
 */
export function extractPlayersFromMessage(rawText, { teamSize = 1, sortBy = 'mmr_desc' } = {}) {
  const text = String(rawText || '')
    .replace(/\r\n/g, '\n')
    // "`1.`\nPlayer (5000 MMR)" のような改行分かれを1行に結合
    .replace(/(^|\n)\s*`?(\d{1,2})\.`?\s*\n+\s*([^\n]+?\(\d+\s*MMR\))/gi, '$1$2. $3');

  const lines = text.split('\n');
  const rawPlayers = [];
  let globalIndex = 1;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // ノイズ行をスキップ
    if (/^(<@!?\d+>\s*)+$/.test(line)) continue;
    if (/^RandomBot Scoreboard:/i.test(line)) continue;
    if (/^Table:\s*`/i.test(line)) continue;
    if (/^Room\s+\d+\s*-\s*Player List/i.test(line)) continue;
    if (/^\*\*Room\s+\d+\s+MMR:/i.test(line)) continue;
    if (/^No one in the room queued as host/i.test(line)) continue;
    if (/^Room open at\b/i.test(line)) continue;
    if (/^If you need staff's assistance/i.test(line)) continue;

    // "`1.` wow 24p (6569 MMR)" 形式にマッチ
    const match = line.match(/^`?(\d{1,2})\.`?\s+(.+?)\s*\((\d+)\s*MMR\)\s*$/i);
    if (!match) continue;

    const namesPart = match[2].replace(/\\/g, '').trim();
    const mmrVal = Number(match[3]);
    const names = namesPart
      .split(',')
      .map((n) => n.trim())
      .filter((n) => n.length > 0);

    for (const name of names) {
      rawPlayers.push({
        originalIndex: globalIndex++,
        name,
        mmr: mmrVal
      });
    }
  }

  // 整列処理（デフォルトはMMR降順・同値は元順維持）
  const sorted = [...rawPlayers];
  if (sortBy === 'mmr_desc') {
    sorted.sort((a, b) => (b.mmr !== a.mmr ? b.mmr - a.mmr : a.originalIndex - b.originalIndex));
  }

  // 整列後の順番で index と teamId を振り直す
  const players = sorted.map((p, idx) => {
    const index = idx + 1;
    const teamId = Math.floor((index - 1) / teamSize) + 1;
    return {
      index,
      name: p.name,
      mmr: p.mmr,
      teamId
    };
  });

  const roomMatch = text.match(/Room\s+(\d+)\s+MMR:\s*(\d+)(?:\s*-\s*([^\n*]+))?/i);
  const meta = roomMatch
    ? {
        roomNumber: Number(roomMatch[1]),
        roomMmr: Number(roomMatch[2]),
        tier: roomMatch[3] ? roomMatch[3].trim() : null
      }
    : null;

  return { players, meta };
}