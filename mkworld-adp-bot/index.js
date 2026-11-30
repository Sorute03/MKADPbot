import 'dotenv/config';
import {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  InteractionType
} from 'discord.js';
import {
  addRaceRecord,
  getUserRaces,
  deleteLastRace,
  saveCourseMemo,
  getCourseMemo,
  listCourseMemos
} from './lib/store.js';
import { calcScore, calcStats, calcCourseRanking } from './lib/score.js';
import { fetchLoungePlayerStats } from './lib/lounge.js';
import { parseHeaderInputList, processText, getMmrChangeSummaryText, buildMmrMatrixText } from './lib/mmr.js';
import {
  routeOrigins,
  is12pMode,
  buildCourseFilterRow,
  buildCourseSelectRow,
  buildRankSelectRow,
  buildActionButtonsRow,
  buildPickerEmbed
} from './lib/raceSelectUi.js';

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const raceSessions = new Map();

function renderSessionPayload(session, finalized = false) {
  const embed = buildPickerEmbed({
    username: session.username,
    state: session,
    finalized
  });

  if (finalized) {
    return { embeds: [embed], components: [] };
  }

  const rows = [];
  if (is12pMode(session)) {
    rows.push(buildCourseFilterRow(session.id, session.courseFilter));
  }
  rows.push(
    buildCourseSelectRow(session.id, session),
    buildRankSelectRow(session.id, session.draftRank),
    buildActionButtonsRow(session.id, session)
  );

  return {
    embeds: [embed],
    components: rows
  };
}

async function replyLongCodeBlock(interaction, rawText, ephemeral = false) {
  const MAX_CHUNK = 1900;
  const lines = rawText.split('\n');
  const chunks = [];
  let current = '';

  for (const line of lines) {
    if ((current + '\n' + line).length > MAX_CHUNK) {
      chunks.push(current);
      current = line;
    } else {
      current = current ? `${current}\n${line}` : line;
    }
  }
  if (current) chunks.push(current);

  await interaction.reply({
    content: '```\n' + chunks[0] + '\n```',
    ephemeral
  });

  for (let i = 1; i < chunks.length; i++) {
    await interaction.followUp({
      content: '```\n' + chunks[i] + '\n```',
      ephemeral
    });
  }
}

client.once('ready', () => {
  console.log(`Logged in as ${client.user.tag}`);
});

client.on('interactionCreate', async (interaction) => {
  try {
    // =====================================
    // 1. Slash Commands
    // =====================================
    if (interaction.isChatInputCommand()) {
      const userId = interaction.user.id;

      // /race-select
      if (interaction.commandName === 'race-select') {
        const count = interaction.options.getInteger('count', true);
        const mode = interaction.options.getString('mode') || 'lounge';
        const season = interaction.options.getString('season') || '';
        const tier = interaction.options.getString('tier') || '';

        const sessionId = `${userId}_${Date.now().toString(36)}`;
        const session = {
          id: sessionId,
          userId,
          username: interaction.user.username,
          targetCount: count,
          meta: { mode, season, tier },
          entries: [],
          draftCourse: null,
          draftRank: null,
          courseFilter: 'all',
          routeOrigin: null,
          coursePage: 0
        };

        raceSessions.set(sessionId, session);
        await interaction.reply(renderSessionPayload(session, false));
        return;
      }

      // /race-undo
      if (interaction.commandName === 'race-undo') {
        const removed = deleteLastRace(userId);
        if (!removed) {
          await interaction.reply({ content: '削除できるレース記録がありません。', ephemeral: true });
          return;
        }
        await interaction.reply({
          content: `直近の記録を削除しました: **${removed.course}** (${removed.rank}位 / ${removed.score}pts)`
        });
        return;
      }

      // /stats
      if (interaction.commandName === 'stats') {
        const filter = {
          mode: interaction.options.getString('mode'),
          season: interaction.options.getString('season'),
          tier: interaction.options.getString('tier'),
          course: interaction.options.getString('course')
        };
        const races = getUserRaces(userId, filter);
        const stats = calcStats(races);

        if (!stats) {
          await interaction.reply({ content: '条件に一致する戦績データがありません。', ephemeral: true });
          return;
        }

        const embed = new EmbedBuilder()
          .setTitle(`${interaction.user.username} の MKWorld 戦績サマリー`)
          .setColor(0x3498db)
          .addFields(
            { name: 'レース数', value: `${stats.count} 戦`, inline: true },
            { name: '平均順位', value: `${stats.avgRank.toFixed(2)} 位`, inline: true },
            { name: '平均スコア', value: `${stats.avgScore.toFixed(2)} pts`, inline: true },
            { name: '12レース換算', value: `${stats.expected12RaceScore.toFixed(1)} pts`, inline: true },
            { name: '1位率 / TOP3率', value: `${stats.winRate.toFixed(1)}% / ${stats.top3Rate.toFixed(1)}%`, inline: true },
            { name: 'TOP6率 / TOP12率', value: `${stats.top6Rate.toFixed(1)}% / ${stats.top12Rate.toFixed(1)}%`, inline: true }
          );

        await interaction.reply({ embeds: [embed] });
        return;
      }

      // /courses
      if (interaction.commandName === 'courses') {
        const mode = interaction.options.getString('mode');
        const minRaces = interaction.options.getInteger('min_races') || 1;
        const races = getUserRaces(userId, { mode });
        const ranking = calcCourseRanking(races, minRaces);

        if (ranking.length === 0) {
          await interaction.reply({ content: '集計対象のコースデータがありません。', ephemeral: true });
          return;
        }

        const lines = ranking.slice(0, 20).map(
          (c, i) =>
            `${String(i + 1).padStart(2, ' ')}. ${c.course} | 平均 ${c.avgScore.toFixed(2)}pts (${c.avgRank.toFixed(2)}位) [${c.count}戦]`
        );

        await interaction.reply({
          content: '```\n=== コース別ランキング (上位20件) ===\n' + lines.join('\n') + '\n```'
        });
        return;
      }

      // /memo
      if (interaction.commandName === 'memo') {
        const sub = interaction.options.getSubcommand();
        const category = interaction.options.getString('category');
        const course = interaction.options.getString('course');

        if (sub === 'set') {
          const text = interaction.options.getString('text', true);
          const saved = saveCourseMemo(userId, category, course, text);
          await interaction.reply({
            content: `メモを保存しました（[${saved.category}] **${saved.course}**）:\n> ${saved.text}`,
            ephemeral: true
          });
          return;
        }

        if (sub === 'get') {
          const memo = getCourseMemo(userId, category, course);
          if (!memo) {
            await interaction.reply({ content: '該当するコースメモが見つかりませんでした。', ephemeral: true });
            return;
          }
          await interaction.reply({
            content: `**[${memo.category}] ${memo.course}**\n> ${memo.text}`,
            ephemeral: true
          });
          return;
        }

        if (sub === 'list') {
          const memos = listCourseMemos(userId, category);
          if (memos.length === 0) {
            await interaction.reply({ content: '保存されているメモはありません。', ephemeral: true });
            return;
          }
          const lines = memos.map((m) => `• **[${m.category}] ${m.course}**: ${m.text}`);
          await interaction.reply({ content: lines.join('\n').slice(0, 1950), ephemeral: true });
          return;
        }
      }

      // /lounge
      if (interaction.commandName === 'lounge') {
        const name = interaction.options.getString('name');
        const id = interaction.options.getInteger('id');
        const season = interaction.options.getString('season') || '';
        const game = interaction.options.getString('game') || 'mkworld';

        if (!name && !id) {
          await interaction.reply({ content: '`name` または `id` のどちらかを指定してください。', ephemeral: true });
          return;
        }

        await interaction.deferReply();
        const info = await fetchLoungePlayerStats({ name, playerId: id, season, game });

        const embed = new EmbedBuilder()
          .setTitle(`Lounge Stats: ${info.name} (ID: ${info.id})`)
          .setColor(0xf1c40f)
          .addFields(
            { name: 'MMR', value: info.mmr != null ? String(info.mmr) : 'Unranked', inline: true },
            { name: 'Peak MMR', value: info.maxMmr != null ? String(info.maxMmr) : '-', inline: true },
            { name: 'Rank', value: String(info.rank), inline: true },
            { name: 'Events', value: String(info.eventsPlayed), inline: true },
            { name: 'Win Rate', value: info.winRate != null ? `${(info.winRate * 100).toFixed(1)}%` : '-', inline: true },
            { name: 'Last 10', value: String(info.winLossLastTen), inline: true }
          );

        await interaction.editReply({ embeds: [embed] });
        return;
      }

      // /mmr-calc
      if (interaction.commandName === 'mmr-calc') {
        const format = interaction.options.getString('format', true);
        const sortBy = interaction.options.getString('sort') || 'mmr_desc';

        const modal = new ModalBuilder()
          .setCustomId(`modal_calc:${format}:${sortBy}`)
          .setTitle(`MMR Calculation (${format.toUpperCase()})`);

        const headerInput = new TextInputBuilder()
          .setCustomId('header_input')
          .setLabel('部屋告知文 または 24人リスト (そのまま貼付可)')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true);

        const scoreInput = new TextInputBuilder()
          .setCustomId('score_input')
          .setLabel('スコアボード結果 (例: ir 92)')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true);

        modal.addComponents(
          new ActionRowBuilder().addComponents(headerInput),
          new ActionRowBuilder().addComponents(scoreInput)
        );
        await interaction.showModal(modal);
        return;
      }

      // /mmr-matrix
      if (interaction.commandName === 'mmr-matrix') {
        const format = interaction.options.getString('format', true);
        const targetRaw = interaction.options.getString('target', true).trim();
        const lang = interaction.options.getString('lang') || 'ja';
        const sortBy = interaction.options.getString('sort') || 'mmr_desc';
        const targetType = /^\d+$/.test(targetRaw) && format !== 'ffa' ? 'team' : 'player';

        const modal = new ModalBuilder()
          .setCustomId(`modal_matrix:${format}:${targetType}:${lang}:${sortBy}:${encodeURIComponent(targetRaw)}`)
          .setTitle(`MMR Matrix (${format.toUpperCase()})`);

        const headerInput = new TextInputBuilder()
          .setCustomId('header_input')
          .setLabel('部屋告知文をそのまま貼り付け (自動抽出・整列)')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true);

        modal.addComponents(new ActionRowBuilder().addComponents(headerInput));
        await interaction.showModal(modal);
        return;
      }
    }

    // =====================================
    // 2. Select Menus (Race Picker)
    // =====================================
    if (interaction.isStringSelectMenu() && interaction.customId.startsWith('rselect_')) {
      const [kind, sessionId] = interaction.customId.split(':');
      const session = raceSessions.get(sessionId);

      if (!session) {
        await interaction.reply({ content: 'この選択セッションは期限切れまたは終了しています。', ephemeral: true });
        return;
      }
      if (session.userId !== interaction.user.id) {
        await interaction.reply({ content: 'この操作パネルは実行者本人のみ使用できます。', ephemeral: true });
        return;
      }

      if (kind === 'rselect_mode') {
        session.courseFilter = interaction.values[0];
        session.routeOrigin = null;
        session.coursePage = 0;
        session.draftCourse = null;
        await interaction.update(renderSessionPayload(session, false));
        return;
      }

      if (kind === 'rselect_course') {
        const val = interaction.values[0];
        if (val !== '__none__') {
          session.draftCourse = val;
        }
        await interaction.update(renderSessionPayload(session, false));
        return;
      }

      if (kind === 'rselect_rank') {
        session.draftRank = Number(interaction.values[0]);
        await interaction.update(renderSessionPayload(session, false));
        return;
      }
    }

    // =====================================
    // 3. Buttons (Race Picker)
    // =====================================
    if (interaction.isButton() && interaction.customId.startsWith('rselect_')) {
      const [action, sessionId] = interaction.customId.split(':');
      const session = raceSessions.get(sessionId);

      if (!session) {
        await interaction.reply({ content: 'この選択セッションは期限切れまたは終了しています。', ephemeral: true });
        return;
      }
      if (session.userId !== interaction.user.id) {
        await interaction.reply({ content: 'この操作パネルは実行者本人のみ使用できます。', ephemeral: true });
        return;
      }

      if (action === 'rselect_page') {
        session.coursePage += 1;
        await interaction.update(renderSessionPayload(session, false));
        return;
      }

      if (action === 'rselect_origin') {
        if (!routeOrigins.length) {
          await interaction.update(renderSessionPayload(session, false));
          return;
        }
        if (!session.routeOrigin) {
          session.routeOrigin = routeOrigins[0];
        } else {
          const idx = routeOrigins.indexOf(session.routeOrigin);
          session.routeOrigin = idx === -1 || idx + 1 >= routeOrigins.length ? null : routeOrigins[idx + 1];
        }
        session.coursePage = 0;
        session.draftCourse = null;
        await interaction.update(renderSessionPayload(session, false));
        return;
      }

      if (action === 'rselect_add') {
        if (!session.draftCourse || !session.draftRank || session.entries.length >= session.targetCount) {
          await interaction.reply({ content: 'コースと順位の両方を選択してください。', ephemeral: true });
          return;
        }

        session.entries.push({
          course: session.draftCourse,
          rank: session.draftRank,
          score: calcScore(session.draftRank)
        });
        session.draftCourse = null;
        session.draftRank = null;

        if (session.entries.length >= session.targetCount) {
          for (const r of session.entries) {
            addRaceRecord(session.userId, {
              course: r.course,
              rank: r.rank,
              score: r.score,
              mode: session.meta.mode,
              season: session.meta.season,
              tier: session.meta.tier,
              note: ''
            });
          }
          raceSessions.delete(sessionId);
          await interaction.update(renderSessionPayload(session, true));
          return;
        }

        await interaction.update(renderSessionPayload(session, false));
        return;
      }

      if (action === 'rselect_finish') {
        for (const r of session.entries) {
          addRaceRecord(session.userId, {
            course: r.course,
            rank: r.rank,
            score: r.score,
            mode: session.meta.mode,
            season: session.meta.season,
            tier: session.meta.tier,
            note: ''
          });
        }
        raceSessions.delete(sessionId);
        await interaction.update(renderSessionPayload(session, true));
        return;
      }

      if (action === 'rselect_cancel') {
        raceSessions.delete(sessionId);
        await interaction.update({
          content: 'レース登録をキャンセルしました。',
          embeds: [],
          components: []
        });
        return;
      }
    }

    // =====================================
    // 4. Modal Submissions (MMR Calc & Matrix)
    // =====================================
    if (interaction.type === InteractionType.ModalSubmit) {
      if (interaction.customId.startsWith('modal_calc:')) {
        const [, format, sortBy = 'mmr_desc'] = interaction.customId.split(':');
        const headerText = interaction.fields.getTextInputValue('header_input');
        const scoreText = interaction.fields.getTextInputValue('score_input');

        const res = processText(headerText, scoreText, format, sortBy);
        if (!res.ok) {
          const detail =
            res.reason === 'mismatch'
              ? `\n名前不一致: ${res.mismatchedNames.join(', ')}`
              : '';
          await interaction.reply({
            content: `エラー: 入力データまたはプレイヤー人数(24人)を確認してください。${detail}`,
            ephemeral: true
          });
          return;
        }

        await interaction.reply({ content: getMmrChangeSummaryText(res.playersInfo) });
        return;
      }

      if (interaction.customId.startsWith('modal_matrix:')) {
        const [, format, targetType, lang, sortBy, encodedTarget] = interaction.customId.split(':');
        const targetVal = decodeURIComponent(encodedTarget);
        const headerText = interaction.fields.getTextInputValue('header_input');

        const matrixRes = buildMmrMatrixText(
          headerText,
          format,
          { type: targetType, value: targetVal },
          lang,
          sortBy
        );

        if (!matrixRes.ok) {
          const parsedList = parseHeaderInputList(headerText, format, sortBy);
          const candidateHint =
            parsedList.length === 24
              ? `\n抽出されたメンバー: ${parsedList.map((p) => p.name).join(', ')}`
              : '';
          await interaction.reply({
            content: `${matrixRes.message}${candidateHint}`.slice(0, 1950),
            ephemeral: true
          });
          return;
        }

        await replyLongCodeBlock(interaction, matrixRes.text, false);
        return;
      }
    }
  } catch (err) {
    console.error(err);
    const msg = `エラーが発生しました: ${err.message}`;
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp({ content: msg, ephemeral: true }).catch(() => {});
    } else {
      await interaction.reply({ content: msg, ephemeral: true }).catch(() => {});
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
