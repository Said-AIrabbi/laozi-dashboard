import { USE_MOCK } from '../lib/api';
import { apiSource } from './apiSource';
import type { DataSource } from './dataSource';

/**
 * 取得目前的資料來源。
 *
 * mock 模式用動態 import：USE_MOCK 在建置時就是固定值，
 * 正式版（USE_MOCK=false）建置時這段會被整個移除，假資料與 demo 密碼不會出現在客戶拿到的檔案裡。
 */
let mockPromise: Promise<DataSource> | null = null;

export function dataSource(): Promise<DataSource> {
  if (USE_MOCK) {
    mockPromise ??= import('./mockSource').then((m) => m.mockSource);
    return mockPromise;
  }
  return Promise.resolve(apiSource);
}

/** 展示站 demo 帳號（只在 mock 模式呼叫） */
export async function loadMockUsers() {
  const m = await import('./mockSource');
  return m.mockUsers;
}
