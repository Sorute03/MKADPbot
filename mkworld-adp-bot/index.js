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
import { processText, getMmrChangeSummaryText, buildMmrMatrixText } from './lib/mmr.js';

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

/**
 * 2000文字を超える長文（6v6以上の全メンバー早見表など）をコードブロックを保ったまま分割送信する
 */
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

      // /race
      if (interaction.commandName === 'race') {
        const course = interaction.options.getString('course', true);
        const rank = interaction.options.getInteger('rank', true);
        const mode = interaction.options.getString('mode') || 'lounge';
        const season = interaction.options.getString('season') || '';
        const tier = interaction.options.getString('tier') || '';
        const note = interaction.options.getString('note') || '';
        const score = calcScore(rank);

        addRaceRecord(userId, { course, rank, score, mode, season, tier, note });

        const embed = new EmbedBuilder()
          .setTitle('レース結果を記録しました')
          .setColor(0x2ecc71)
          .addFields(
            { name: 'コース', value: course, inline: true },
            { name: '順位 / 点数', value: `${rank}位 (${score} pts)`, inline: true },
            { name: 'モード', value: mode, inline: true }
          );

        if (season || tier) {
          embed.addFields({ name: 'Season / Tier', value: `${season || '-'} / ${tier || '-'}`, inline: true });
        }
        if (note) {
          embed.addFields({ name: 'メモ', value: note, inline: false });
        }

        await interaction.reply({ embeds: [embed] });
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

      // /mmr-calc -> Modal表示
      if (interaction.commandName === 'mmr-calc') {
        const format = interaction.options.getString('format', true);
        const modal = new ModalBuilder()
          .setCustomId(`modal_calc:${format}`)
          .setTitle(`MMR Calculation (${format.toUpperCase()})`);

        const headerInput = new TextInputBuilder()
          .setCustomId('header_input')
          .setLabel('24人部屋リスト (例: 1. PlayerA (5000 MMR))')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true);

        const scoreInput = new TextInputBuilder()
          .setCustomId('score_input')
          .setLabel('スコアボード結果 (例: PlayerA 82)')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true);

        modal.addComponents(
          new ActionRowBuilder().addComponents(headerInput),
          new ActionRowBuilder().addComponents(scoreInput)
        );
        await interaction.showModal(modal);
        return;
      }

      // /mmr-matrix -> Modal表示
      if (interaction.commandName === 'mmr-matrix') {
        const format = interaction.options.getString('format', true);
        const targetRaw = interaction.options.getString('target', true).trim();
        const lang = interaction.options.getString('lang') || 'ja';
        const targetType = /^\d+$/.test(targetRaw) && format !== 'ffa' ? 'team' : 'player';

        const modal = new ModalBuilder()
          .setCustomId(`modal_matrix:${format}:${targetType}:${lang}:${encodeURIComponent(targetRaw)}`)
          .setTitle(`MMR Matrix (${format.toUpperCase()})`);

        const headerInput = new TextInputBuilder()
          .setCustomId('header_input')
          .setLabel('24人部屋リスト (例: 1. PlayerA (5000 MMR))')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true);

        modal.addComponents(new ActionRowBuilder().addComponents(headerInput));
        await interaction.showModal(modal);
        return;
      }
    }

    // =====================================
    // 2. Modal Submissions (MMR Calc & Matrix)
    // =====================================
    if (interaction.type === InteractionType.ModalSubmit) {
      if (interaction.customId.startsWith('modal_calc:')) {
        const format = interaction.customId.split(':')[1];
        const headerText = interaction.fields.getTextInputValue('header_input');
        const scoreText = interaction.fields.getTextInputValue('score_input');

        const res = processText(headerText, scoreText, format);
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
        const [, format, targetType, lang, encodedTarget] = interaction.customId.split(':');
        const targetVal = decodeURIComponent(encodedTarget);
        const headerText = interaction.fields.getTextInputValue('header_input');

        const matrixRes = buildMmrMatrixText(
          headerText,
          format,
          { type: targetType, value: targetVal },
          lang
        );

        if (!matrixRes.ok) {
          await interaction.reply({ content: matrixRes.message, ephemeral: true });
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