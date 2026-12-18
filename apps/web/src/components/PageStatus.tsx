import { Button, Result, Spin } from 'antd';
import AppHeader from './AppHeader';
import { ApiError } from '../lib/api';

/** 整頁載入中 */
export function PageLoading() {
  return (
    <div style={{ minHeight: '100vh', background: '#f0f4f8' }}>
      <AppHeader />
      <div style={{ padding: 80, textAlign: 'center' }}>
        <Spin size="large" tip="載入中…">
          <div style={{ height: 40 }} />
        </Spin>
      </div>
    </div>
  );
}

/** 整頁錯誤：顯示後端給的訊息，並可重試 */
export function PageError({ error }: { error: unknown }) {
  const forbidden = error instanceof ApiError && error.status === 403;
  const message = error instanceof ApiError ? error.message : '發生未預期的錯誤';
  return (
    <div style={{ minHeight: '100vh', background: '#f0f4f8' }}>
      <AppHeader />
      <Result
        status={forbidden ? '403' : 'error'}
        title={forbidden ? '沒有權限' : '無法載入資料'}
        subTitle={message}
        extra={
          <Button type="primary" onClick={() => (forbidden ? window.history.back() : window.location.reload())}>
            {forbidden ? '返回' : '重新整理'}
          </Button>
        }
      />
    </div>
  );
}
