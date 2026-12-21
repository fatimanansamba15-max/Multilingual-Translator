import * as SQLite from 'expo-sqlite';
import type { LangCode } from '../i18n/languages';

export interface HistoryItem {
  id: number;
  source_text: string;
  translated_text: string;
  source_language: string;
  target_language: string;
  created_at: string;
}

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb() {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('translator.db').then(async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          source_text TEXT NOT NULL,
          translated_text TEXT NOT NULL,
          source_language TEXT NOT NULL,
          target_language TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_lookup
        ON history (source_language, target_language, source_text);
      `);
      return db;
    });
  }
  return dbPromise;
}

export async function saveTranslation(item: Omit<HistoryItem, 'id' | 'created_at'>) {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO history (source_text, translated_text, source_language, target_language, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    item.source_text,
    item.translated_text,
    item.source_language,
    item.target_language,
    new Date().toISOString()
  );
}

export async function lookupOfflineTranslation(
  sourceText: string,
  targetLanguage: LangCode,
  sourceLanguage?: LangCode | null
): Promise<string | null> {
  const db = await getDb();
  const row = sourceLanguage
    ? await db.getFirstAsync<{ translated_text: string }>(
        `SELECT translated_text FROM history
         WHERE source_text = ? AND target_language = ? AND source_language = ?
         ORDER BY id DESC LIMIT 1`,
        sourceText.trim(),
        targetLanguage,
        sourceLanguage
      )
    : await db.getFirstAsync<{ translated_text: string }>(
        `SELECT translated_text FROM history
         WHERE source_text = ? AND target_language = ?
         ORDER BY id DESC LIMIT 1`,
        sourceText.trim(),
        targetLanguage
      );
  return row?.translated_text ?? null;
}

export async function getRecentHistory(limit = 30): Promise<HistoryItem[]> {
  const db = await getDb();
  return db.getAllAsync<HistoryItem>(
    `SELECT * FROM history ORDER BY id DESC LIMIT ?`,
    limit
  );
}
