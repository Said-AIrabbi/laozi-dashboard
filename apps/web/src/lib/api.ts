/**
 * 與後端 API 溝通的共用工具。
 *
 * 資料來源模式：
 *   - 'api'：呼叫後端（本機開發、客戶主機）
 *   - 'mock'：使用 src/mock 的假資料，不需要後端（GitHub Pages 展示站）
 * 建置時以環境變數 VITE_USE_MOCK=1 切換到 mock。
 */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === '1';

const TOKEN_KEY = 'laozi.accessToken';

// 通行證存在 sessionStorage：重新整理頁面仍保持登入，關閉分頁就登出（共用電腦較安全）
export const tokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (t: string) => sessionStorage.setItem(TOKEN_KEY, t),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
};

/** 後端回傳錯誤時丟出，message 是後端給的中文訊息 */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** 通行證失效（過期、帳號停用）時通知 RoleContext 登出 */
export const UNAUTHORIZED_EVENT = 'laozi:unauthorized';

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = tokenStore.get();
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  let res: Response;
  try {
    res = await fetch(`/api${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, '無法連線到伺服器，請確認網路或聯絡系統管理員');
  }

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const message = Array.isArray(body?.message) ? body.message.join('、') : body?.message;
    if (res.status === 401 && token) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    if (res.status === 429) throw new ApiError(429, '嘗試次數過多，請稍候一分鐘再試');
    throw new ApiError(res.status, message ?? `伺服器錯誤（${res.status}）`);
  }
  return res.json() as Promise<T>;
}
