import 'dotenv/config';
import { REST, Routes, SlashCommandBuilder } from 'discord.js';

const formatChoices = [
  { name: 'FFA (24p)', value: 'ffa' },
  { name: '2v2', value: '2v2' },
  { name: '3v3', value: '3v3' },
  { name: '4v4', value: '4v4' },
  { name: '6v6', value: '6v6' },
  { name: '8v8', value: '8v8' },
  { name: '12v12', value: '12v12' }
];

const modeChoices = [
  { name: 'Lounge 24P (Lounge 24P)', value: 'lounge' },
  { name: 'Lounge 12P (MKWorld 12P)', value: 'lounge12p' },
  { name: '大会 (Tournament)', value: 'tournament' },
  { name: '野良 (Worldwide)', value: 'ww' }
];

const commands = [
  new SlashCommandBuilder()
    .setName('race')
    .setDescription('レース結果を1件記録します')
    .addStringOption((o) => o.setName('course').setDescription('コース名').setRequired(true))
    .addIntegerOption((o) => o.setName('rank').setDescription('順位 (1〜24)').setMinValue(1).setMaxValue(24).setRequired(true))
    .addStringOption((o) => o.setName('mode').setDescription('モード').addChoices(...modeChoices))
    .addStringOption((o) => o.setName('season').setDescription('シーズン (例: 1)'))
    .addStringOption((o) => o.setName('tier').setDescription('Tier (例: A, B, Master)'))
    .addStringOption((o) => o.setName('note').setDescription('メモ')),

  new SlashCommandBuilder()
    .setName('race-undo')
    .setDescription('直近で記録したレースを1件削除します'),

  new SlashCommandBuilder()
    .setName('stats')
    .setDescription('自分の戦績サマリーを表示します')
    .addStringOption((o) => o.setName('mode').setDescription('モード絞り込み').addChoices(...modeChoices))
    .addStringOption((o) => o.setName('season').setDescription('シーズン絞り込み'))
    .addStringOption((o) => o.setName('tier').setDescription('Tier絞り込み'))
    .addStringOption((o) => o.setName('course').setDescription('コース名部分一致絞り込み')),

  new SlashCommandBuilder()
    .setName('courses')
    .setDescription('コース別の平均スコア・順位ランキングを表示します')
    .addStringOption((o) => o.setName('mode').setDescription('モード絞り込み').addChoices(...modeChoices))
    .addIntegerOption((o) => o.setName('min_races').setDescription('最低レース数 (デフォルト: 1)').setMinValue(1)),

  new SlashCommandBuilder()
    .setName('memo')
    .setDescription('コースごとのメモを保存・閲覧します')
    .addSubcommand((sub) =>
      sub
        .setName('set')
        .setDescription('コースメモを保存・上書きします')
        .addStringOption((o) =>
          o
            .setName('category')
            .setDescription('カテゴリ')
            .setRequired(true)
            .addChoices({ name: '大会・ラウンジ', value: 'comp' }, { name: '野良', value: 'ww' })
        )
        .addStringOption((o) => o.setName('course').setDescription('コース名').setRequired(true))
        .addStringOption((o) => o.setName('text').setDescription('メモ内容').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('get')
        .setDescription('コースメモを表示します')
        .addStringOption((o) =>
          o
            .setName('category')
            .setDescription('カテゴリ')
            .setRequired(true)
            .addChoices({ name: '大会・ラウンジ', value: 'comp' }, { name: '野良', value: 'ww' })
        )
        .addStringOption((o) => o.setName('course').setDescription('コース名').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('list')
        .setDescription('保存済みコースメモ一覧を表示します')
        .addStringOption((o) =>
          o
            .setName('category')
            .setDescription('カテゴリ絞り込み')
            .addChoices({ name: '大会・ラウンジ', value: 'comp' }, { name: '野良', value: 'ww' })
        )
    ),

  new SlashCommandBuilder()
    .setName('lounge')
    .setDescription('MKCentral Lounge の戦績を取得します')
    .addStringOption((o) => o.setName('name').setDescription('プレイヤー名'))
    .addIntegerOption((o) => o.setName('id').setDescription('Lounge Player ID'))
    .addStringOption((o) => o.setName('season').setDescription('シーズン番号 (空欄で最新)'))
    .addStringOption((o) =>
      o
        .setName('game')
        .setDescription('ゲーム種別')
        .addChoices({ name: 'MKWorld (24P)', value: 'mkworld' }, { name: 'MKWorld (12P)', value: 'mkworld12p' }, { name: 'MK8DX', value: 'mk8dx' })
    ),

  new SlashCommandBuilder()
    .setName('mmr-calc')
    .setDescription('24人リストとスコアボードから確定MMR変動を計算します')
    .addStringOption((o) => o.setName('format').setDescription('対戦形式').setRequired(true).addChoices(...formatChoices)),

  new SlashCommandBuilder()
    .setName('mmr-matrix')
    .setDescription('順位ごとのMMR変動早見表を生成します')
    .addStringOption((o) => o.setName('format').setDescription('対戦形式').setRequired(true).addChoices(...formatChoices))
    .addStringOption((o) => o.setName('target').setDescription('プレイヤー名 または チーム番号（例: 1）').setRequired(true))
    .addStringOption((o) =>
      o
        .setName('lang')
        .setDescription('出力言語')
        .addChoices({ name: '日本語', value: 'ja' }, { name: 'English', value: 'en' })
    )
].map((cmd) => cmd.toJSON());

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: commands });
console.log('Slash commands registered.');
