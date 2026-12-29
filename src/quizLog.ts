// 問題に答えた記録。おうちの人が見る「もんだいの ようす」（status.ts）のために残す。難しさの調整には使わない
import type { MissionType } from './missions';

/** 答え1つ。段*10 に、1回目で正解なら 1 を足した数（保存を小さくするため） */
type Entry = number;
const RECENT = 20; // 種類ごとに覚えておく、さいきんの答えの数
const DAYS = 60; // 日ごとの数を覚えておく日数（日付は「2026-12-9」の形で文字の順に並ばないので、入れた順で古いほうから消す）

export interface QuizLog {
  types: Partial<Record<MissionType, { total: number; first: number; recent: Entry[] }>>;
  days: Record<string, [total: number, first: number]>;
}

export const emptyLog = (): QuizLog => ({ types: {}, days: {} });
export const entryLevel = (e: Entry) => Math.floor(e / 10);
export const entryFirst = (e: Entry) => e % 10 === 1;

export function logAnswer(log: QuizLog, type: MissionType, level: number, firstTry: boolean, date: string): void {
  const add = firstTry ? 1 : 0;
  const t = (log.types[type] ??= { total: 0, first: 0, recent: [] });
  t.total++;
  t.first += add;
  t.recent = [...t.recent, level * 10 + add].slice(-RECENT);
  const d = (log.days[date] ??= [0, 0]);
  d[0]++;
  d[1] += add;
  for (const old of Object.keys(log.days).slice(0, -DAYS)) delete log.days[old];
}
