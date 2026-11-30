import {
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} from 'discord.js';
import { calcScore, calcStats } from './score.js';

const RAW_COURSE_LIST = [
  "マリオブラザーズサーキット",
  "マリオブラザーズサーキット2",
  "トロフィーシティ",
  "シュポポコースター",
  "DKうちゅうセンター",
  "サンサンさばく",
  "サンサンさばく2",
  "ヘイホーカーニバル",
  "ヘイホーカーニバル2",
  "ワリオスタジアム",
  "ワリオスタジアム2",
  "キラーシップ",
  "キラーシップ2",
  "DKスノーマウンテン",
  "DKスノーマウンテン2",
  "ロゼッタてんもんだい",
  "アイスビルディング",
  "バニラレイク",
  "ワリオシップ",
  "ノコノコビーチ",
  "ノコノコビーチ2",
  "SFCノコノコビーチ",
  "リバーサイドサファリ",
  "ピーチスタジアム",
  "ピーチビーチ",
  "ソルティータウン",
  "ソルティータウン2",
  "ディノディノジャングル",
  "ハテナしんでん",
  "プクプクフォールズ",
  "ショーニューロード",
  "おばけシネマ",
  "おばけぬま1",
  "おばけぬま2",
  "おばけぬま3",
  "ホネホネツイスター",
  "モーモーカントリー",
  "チョコマウンテン",
  "チョコレーとう1",
  "チョコレーとう2",
  "キノピオファクトリー",
  "クッパキャッスル",
  "どんぐりツリーハウス",
  "マリオサーキット",
  "SFCマリオサーキット1",
  "SFCマリオサーキット2",
  "SFCマリオサーキット3",
  "レインボーロード",

  // ここから遷移データ
  "マリオブラザーズサーキット→トロフィーシティ",
  "マリオブラザーズサーキット→シュポポコースター",
  "マリオブラザーズサーキット→サンサンさばく",
  "マリオブラザーズサーキット→ヘイホーカーニバル",
  "マリオブラザーズサーキット→ワリオスタジアム",
  "マリオブラザーズサーキット→チョコマウンテン",
  "マリオブラザーズサーキット→キノピオファクトリー",

  "トロフィーシティ→マリオブラザーズサーキット",
  "トロフィーシティ→シュポポコースター",
  "トロフィーシティ→DKうちゅうセンター",
  "トロフィーシティ→サンサンさばく",
  "トロフィーシティ→ワリオスタジアム",
  "トロフィーシティ→ノコノコビーチ",
  "トロフィーシティ→リバーサイドサファリ",
  "トロフィーシティ→モーモーカントリー",
  "トロフィーシティ→チョコマウンテン",
  "トロフィーシティ→ピーチスタジアム",

  "シュポポコースター→マリオブラザーズサーキット",
  "シュポポコースター→トロフィーシティ",
  "シュポポコースター→DKうちゅうセンター",
  "シュポポコースター→サンサンさばく",
  "シュポポコースター→ノコノコビーチ",
  "シュポポコースター→チョコマウンテン",

  "DKうちゅうセンター→マリオブラザーズサーキット",
  "DKうちゅうセンター→トロフィーシティ",
  "DKうちゅうセンター→シュポポコースター",
  "DKうちゅうセンター→サンサンさばく",
  "DKうちゅうセンター→ノコノコビーチ",
  "DKうちゅうセンター→ピーチスタジアム",

  "サンサンさばく→マリオブラザーズサーキット",
  "サンサンさばく→トロフィーシティ",
  "サンサンさばく→シュポポコースター",
  "サンサンさばく→ヘイホーカーニバル",
  "サンサンさばく→ノコノコビーチ",

  "ヘイホーカーニバル→マリオブラザーズサーキット",
  "ヘイホーカーニバル→サンサンさばく",
  "ヘイホーカーニバル→ワリオスタジアム",
  "ヘイホーカーニバル→キラーシップ",
  "ヘイホーカーニバル→チョコマウンテン",

  "ワリオスタジアム→マリオブラザーズサーキット",
  "ワリオスタジアム→トロフィーシティ",
  "ワリオスタジアム→ヘイホーカーニバル",
  "ワリオスタジアム→キラーシップ",
  "ワリオスタジアム→ホネホネツイスター",
  "ワリオスタジアム→チョコマウンテン",
  "ワリオスタジアム→キノピオファクトリー",
  "ワリオスタジアム→クッパキャッスル",

  "キラーシップ→ヘイホーカーニバル",
  "キラーシップ→ワリオスタジアム",
  "キラーシップ→ホネホネツイスター",
  "キラーシップ→キノピオファクトリー",
  "キラーシップ→クッパキャッスル",

  "DKスノーマウンテン→ロゼッタてんもんだい",
  "DKスノーマウンテン→アイスビルディング",
  "DKスノーマウンテン→ワリオシップ",
  "DKスノーマウンテン→ソルティータウン",
  "DKスノーマウンテン→プクプクフォールズ",
  "DKスノーマウンテン→ショーニューロード",
  "DKスノーマウンテン→モーモーカントリー",

  "ロゼッタてんもんだい→DKスノーマウンテン",
  "ロゼッタてんもんだい→アイスビルディング",
  "ロゼッタてんもんだい→ワリオシップ",
  "ロゼッタてんもんだい→プクプクフォールズ",
  "ロゼッタてんもんだい→ショーニューロード",
  "ロゼッタてんもんだい→おばけシネマ",
  "ロゼッタてんもんだい→マリオサーキット",

  "アイスビルディング→DKスノーマウンテン",
  "アイスビルディング→ロゼッタてんもんだい",
  "アイスビルディング→ワリオシップ",
  "アイスビルディング→ソルティータウン",
  "アイスビルディング→プクプクフォールズ",
  "アイスビルディング→ショーニューロード",

  "ワリオシップ→DKスノーマウンテン",
  "ワリオシップ→ロゼッタてんもんだい",
  "ワリオシップ→アイスビルディング",
  "ワリオシップ→ピーチビーチ",
  "ワリオシップ→ソルティータウン",
  "ワリオシップ→プクプクフォールズ",

  "ノコノコビーチ→トロフィーシティ",
  "ノコノコビーチ→DKうちゅうセンター",
  "ノコノコビーチ→リバーサイドサファリ",
  "ノコノコビーチ→ディノディノジャングル",
  "ノコノコビーチ→ピーチスタジアム",

  "リバーサイドサファリ→トロフィーシティ",
  "リバーサイドサファリ→ノコノコビーチ",
  "リバーサイドサファリ→ピーチビーチ",
  "リバーサイドサファリ→ソルティータウン",
  "リバーサイドサファリ→ディノディノジャングル",
  "リバーサイドサファリ→ハテナしんでん",
  "リバーサイドサファリ→プクプクフォールズ",
  "リバーサイドサファリ→ピーチスタジアム",

  "ピーチビーチ→ワリオシップ",
  "ピーチビーチ→リバーサイドサファリ",
  "ピーチビーチ→ソルティータウン",
  "ピーチビーチ→ディノディノジャングル",
  "ピーチビーチ→ハテナしんでん",

  "ソルティータウン→DKスノーマウンテン",
  "ソルティータウン→ワリオシップ",
  "ソルティータウン→リバーサイドサファリ",
  "ソルティータウン→ピーチビーチ",
  "ソルティータウン→ディノディノジャングル",
  "ソルティータウン→ハテナしんでん",
  "ソルティータウン→プクプクフォールズ",

  "ディノディノジャングル→ノコノコビーチ",
  "ディノディノジャングル→リバーサイドサファリ",
  "ディノディノジャングル→ピーチビーチ",
  "ディノディノジャングル→ソルティータウン",
  "ディノディノジャングル→ハテナしんでん",

  "ハテナしんでん→ノコノコビーチ",
  "ハテナしんでん→リバーサイドサファリ",
  "ハテナしんでん→ピーチビーチ",
  "ハテナしんでん→ソルティータウン",
  "ハテナしんでん→ディノディノジャングル",

  "プクプクフォールズ→DKスノーマウンテン",
  "プクプクフォールズ→ロゼッタてんもんだい",
  "プクプクフォールズ→ワリオシップ",
  "プクプクフォールズ→リバーサイドサファリ",
  "プクプクフォールズ→ソルティータウン",
  "プクプクフォールズ→ショーニューロード",
  "プクプクフォールズ→モーモーカントリー",
  "プクプクフォールズ→チョコマウンテン",
  "プクプクフォールズ→ピーチスタジアム",

  "ショーニューロード→DKスノーマウンテン",
  "ショーニューロード→ロゼッタてんもんだい",
  "ショーニューロード→アイスビルディング",
  "ショーニューロード→プクプクフォールズ",
  "ショーニューロード→おばけシネマ",
  "ショーニューロード→モーモーカントリー",
  "ショーニューロード→キノピオファクトリー",
  "ショーニューロード→どんぐりツリーハウス",
  "ショーニューロード→マリオサーキット",

  "おばけシネマ→ロゼッタてんもんだい",
  "おばけシネマ→ショーニューロード",
  "おばけシネマ→ホネホネツイスター",
  "おばけシネマ→どんぐりツリーハウス",
  "おばけシネマ→マリオサーキット",

  "ホネホネツイスター→ワリオスタジアム",
  "ホネホネツイスター→キラーシップ",
  "ホネホネツイスター→おばけシネマ",
  "ホネホネツイスター→モーモーカントリー",
  "ホネホネツイスター→キノピオファクトリー",
  "ホネホネツイスター→クッパキャッスル",
  "ホネホネツイスター→どんぐりツリーハウス",
  "ホネホネツイスター→マリオサーキット",

  "モーモーカントリー→トロフィーシティ",
  "モーモーカントリー→DKスノーマウンテン",
  "モーモーカントリー→プクプクフォールズ",
  "モーモーカントリー→ショーニューロード",
  "モーモーカントリー→ホネホネツイスター",
  "モーモーカントリー→チョコマウンテン",
  "モーモーカントリー→キノピオファクトリー",
  "モーモーカントリー→マリオサーキット",
  "モーモーカントリー→ピーチスタジアム",

  "チョコマウンテン→マリオブラザーズサーキット",
  "チョコマウンテン→トロフィーシティ",
  "チョコマウンテン→シュポポコースター",
  "チョコマウンテン→ヘイホーカーニバル",
  "チョコマウンテン→ワリオスタジアム",
  "チョコマウンテン→プクプクフォールズ",
  "チョコマウンテン→モーモーカントリー",
  "チョコマウンテン→キノピオファクトリー",
  "チョコマウンテン→クッパキャッスル",
  "チョコマウンテン→ピーチスタジアム",

  "キノピオファクトリー→マリオブラザーズサーキット",
  "キノピオファクトリー→ワリオスタジアム",
  "キノピオファクトリー→キラーシップ",
  "キノピオファクトリー→ショーニューロード",
  "キノピオファクトリー→ホネホネツイスター",
  "キノピオファクトリー→モーモーカントリー",
  "キノピオファクトリー→チョコマウンテン",
  "キノピオファクトリー→クッパキャッスル",
  "キノピオファクトリー→どんぐりツリーハウス",
  "キノピオファクトリー→マリオサーキット",
  "キノピオファクトリー→ピーチスタジアム",

  "クッパキャッスル→ワリオスタジアム",
  "クッパキャッスル→キラーシップ",
  "クッパキャッスル→ホネホネツイスター",
  "クッパキャッスル→チョコマウンテン",
  "クッパキャッスル→キノピオファクトリー",
  "クッパキャッスル→マリオサーキット",

  "どんぐりツリーハウス→ショーニューロード",
  "どんぐりツリーハウス→おばけシネマ",
  "どんぐりツリーハウス→ホネホネツイスター",
  "どんぐりツリーハウス→キノピオファクトリー",
  "どんぐりツリーハウス→マリオサーキット",

  "マリオサーキット→ロゼッタてんもんだい",
  "マリオサーキット→ショーニューロード",
  "マリオサーキット→おばけシネマ",
  "マリオサーキット→ホネホネツイスター",
  "マリオサーキット→モーモーカントリー",
  "マリオサーキット→キノピオファクトリー",
  "マリオサーキット→クッパキャッスル",
  "マリオサーキット→どんぐりツリーハウス",
  "マリオサーキット→ピーチスタジアム",

  "ピーチスタジアム→トロフィーシティ",
  "ピーチスタジアム→ノコノコビーチ",
  "ピーチスタジアム→リバーサイドサファリ",
  "ピーチスタジアム→プクプクフォールズ",
  "ピーチスタジアム→モーモーカントリー",
  "ピーチスタジアム→チョコマウンテン",
  "ピーチスタジアム→キノピオファクトリー",
  "ピーチスタジアム→レインボーロード"
];

export const courseList = RAW_COURSE_LIST.map((c) => c.trim());
export const soloCourses = courseList.filter((c) => !c.includes('→'));
export const routeCourses = courseList.filter((c) => c.includes('→'));
export const routeOrigins = [...new Set(routeCourses.map((c) => c.split('→')[0].trim()))];

export function is12pMode(state) {
  const mode = String(state?.meta?.mode || '').toLowerCase();
  return mode === 'mkworld12p' || mode === 'lounge12p';
}

export function getFilteredCourses(state) {
  if (!is12pMode(state)) {
    return courseList;
  }

  const filterMode = state.courseFilter || 'all';
  if (filterMode === 'solo') return soloCourses;
  if (filterMode === 'route') {
    if (state.routeOrigin) {
      return routeCourses.filter((c) => c.startsWith(`${state.routeOrigin}→`));
    }
    return routeCourses;
  }
  return courseList;
}

export function buildCourseFilterRow(sessionId, filterMode = 'all') {
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`rselect_mode:${sessionId}`)
    .setPlaceholder('コース種別を絞り込み (Lounge 12P)')
    .addOptions([
      {
        label: `すべて: 単体＋道コース (${courseList.length}件)`,
        value: 'all',
        default: filterMode === 'all'
      },
      {
        label: `単体コースのみ (${soloCourses.length}件)`,
        value: 'solo',
        default: filterMode === 'solo'
      },
      {
        label: `道コース(遷移)のみ (${routeCourses.length}件)`,
        value: 'route',
        default: filterMode === 'route'
      }
    ]);

  return new ActionRowBuilder().addComponents(menu);
}

export function buildCourseSelectRow(sessionId, state) {
  const candidates = getFilteredCourses(state);
  const PAGE_SIZE = 25;
  const totalPages = Math.max(1, Math.ceil(candidates.length / PAGE_SIZE));
  const safePage = ((state.coursePage % totalPages) + totalPages) % totalPages;
  const slice = candidates.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const options =
    slice.length > 0
      ? slice.map((course) => ({
          label: course.slice(0, 100),
          value: course.slice(0, 100),
          default: state.draftCourse === course
        }))
      : [{ label: '該当コースなし', value: '__none__' }];

  const menu = new StringSelectMenuBuilder()
    .setCustomId(`rselect_course:${sessionId}:${safePage}`)
    .setPlaceholder(
      state.draftCourse
        ? `選択中: ${state.draftCourse} (${safePage + 1}/${totalPages})`
        : `コースを選択 (${safePage + 1}/${totalPages}ページ / 全${candidates.length}件)`
    )
    .setDisabled(slice.length === 0 || options[0].value === '__none__')
    .addOptions(options);

  return new ActionRowBuilder().addComponents(menu);
}

export function buildRankSelectRow(sessionId, selectedRank = null, mode = 'lounge') {
  const is12p = String(mode || '').toLowerCase() === 'lounge12p' || String(mode || '').toLowerCase() === 'mkworld12p';
  const maxRank = is12p ? 12 : 24;

  const options = Array.from({ length: maxRank }, (_, idx) => {
    const rank = idx + 1;
    const pts = calcScore(rank, mode);
    return {
      label: `${rank}位 (${pts} pts)`,
      value: String(rank),
      default: selectedRank === rank
    };
  });

  const menu = new StringSelectMenuBuilder()
    .setCustomId(`rselect_rank:${sessionId}`)
    .setPlaceholder(selectedRank ? `選択中の順位: ${selectedRank}位` : `順位を選択 (1位〜${maxRank}位)`)
    .addOptions(options);

  return new ActionRowBuilder().addComponents(menu);
}

export function buildActionButtonsRow(sessionId, state) {
  const currentNum = state.entries.length + 1;
  const canConfirmOne = Boolean(state.draftCourse && state.draftRank);
  const isFull = state.entries.length >= state.targetCount;
  const enable12pFilter = is12pMode(state);

  const buttons = [];

  const pageBtn = new ButtonBuilder()
    .setCustomId(`rselect_page:${sessionId}`)
    .setLabel('コース次ページ')
    .setStyle(ButtonStyle.Secondary)
    .setDisabled(isFull);
  buttons.push(pageBtn);

  if (enable12pFilter && state.courseFilter === 'route') {
    const originBtn = new ButtonBuilder()
      .setCustomId(`rselect_origin:${sessionId}`)
      .setLabel(state.routeOrigin ? `出発: ${state.routeOrigin.slice(0, 12)}…` : '出発コース切替')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(isFull);
    buttons.push(originBtn);
  }

  const addBtn = new ButtonBuilder()
    .setCustomId(`rselect_add:${sessionId}`)
    .setLabel(`Race ${currentNum} 確定`)
    .setStyle(ButtonStyle.Primary)
    .setDisabled(!canConfirmOne || isFull);
  buttons.push(addBtn);

  const finishBtn = new ButtonBuilder()
    .setCustomId(`rselect_finish:${sessionId}`)
    .setLabel(`保存 (${state.entries.length}/${state.targetCount})`)
    .setStyle(ButtonStyle.Success)
    .setDisabled(state.entries.length === 0);
  buttons.push(finishBtn);

  const cancelBtn = new ButtonBuilder()
    .setCustomId(`rselect_cancel:${sessionId}`)
    .setLabel('取消')
    .setStyle(ButtonStyle.Danger);
  buttons.push(cancelBtn);

  return new ActionRowBuilder().addComponents(...buttons);
}

export function buildPickerEmbed({ username, state, finalized = false }) {
  const currentSlot = state.entries.length + 1;

  const confirmedLines = state.entries.map((r, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const rankStr = `${String(r.rank).padStart(2, ' ')}位`;
    const ptsStr = `${String(r.score).padStart(2, ' ')} pts`;
    return `**#${num}** \`${rankStr}\` \`${ptsStr}\` — **${r.course}**`;
  });

  const pendingLines = !finalized
    ? Array.from({ length: Math.max(0, state.targetCount - state.entries.length) }, (_, i) => {
        const slotIdx = state.entries.length + i + 1;
        const num = String(slotIdx).padStart(2, '0');
        if (slotIdx === currentSlot) {
          const cLabel = state.draftCourse || 'コース未選択';
          const rLabel = state.draftRank ? `${state.draftRank}位` : '順位未選択';
          return `-# **#${num}** ▸ 編集中: **${cLabel}** / **${rLabel}**`;
        }
        return `-# **#${num}** ▸ 未入力`;
      })
    : [];

  const metaParts = [
    `進捗: **${state.entries.length} / ${state.targetCount} レース**`,
    state.meta.mode ? `Mode: **${state.meta.mode}**` : null,
    state.meta.season ? `Season: **${state.meta.season}**` : null,
    state.meta.tier ? `Tier: **${state.meta.tier}**` : null
  ];

  if (is12pMode(state)) {
    const filterLabel =
      state.courseFilter === 'solo'
        ? '単体のみ'
        : state.courseFilter === 'route'
          ? state.routeOrigin
            ? `道コース (${state.routeOrigin}→)`
            : '道コースのみ'
          : '全コース';
    metaParts.push(`表示: **${filterLabel}**`);
  }

  const embed = new EmbedBuilder()
    .setTitle(
      finalized
        ? `${username} のレース登録完了 (${state.entries.length} レース)`
        : `${username} のレース選択中 (目標: ${state.targetCount} レース)`
    )
    .setColor(finalized ? 0x2ecc71 : 0x3498db)
    .setDescription(`${metaParts.filter(Boolean).join(' | ')}\n\n${[...confirmedLines, ...pendingLines].join('\n')}`);

  if (state.entries.length > 0) {
    const stats = calcStats(state.entries);
    embed.addFields(
      { name: '合計スコア', value: `${stats.totalScore} pts`, inline: true },
      { name: '平均順位', value: `${stats.avgRank.toFixed(2)} 位`, inline: true },
      { name: '平均スコア', value: `${stats.avgScore.toFixed(2)} pts`, inline: true }
    );
  }

  return embed;
}
