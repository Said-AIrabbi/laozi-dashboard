import { Test, type TestingModule } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { setupApp } from './../src/setup.js';

// 需要本機資料庫正在執行，且已跑過 pnpm db:seed（demo 帳號見 PRD §4.6）
describe('API (e2e)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());

  const login = async (username: string, password: string) => {
    const res = await http().post('/api/auth/login').send({ username, password }).expect(200);
    return res.body.accessToken as string;
  };
  const tokens: Record<string, string> = {};

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();
    tokens.admin = await login('admin', 'admin123');
    tokens.director = await login('director', 'dir123');
    tokens.supervisor = await login('supervisor', 'sup123');
    tokens.manager = await login('manager', 'mgr123');
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (path: string, who: string) => http().get(path).set('Authorization', `Bearer ${tokens[who]}`);

  describe('健康檢查', () => {
    it('GET /health 不用登入，回報 API 與資料庫正常', async () => {
      const res = await http().get('/health').expect(200);
      expect(res.body).toMatchObject({ status: 'ok', db: 'up' });
    });
  });

  describe('登入', () => {
    it('成功：回傳通行證與使用者（不含密碼）', async () => {
      const res = await http().post('/api/auth/login').send({ username: 'manager', password: 'mgr123' }).expect(200);
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.user).toEqual({ id: 'u-mgr', username: 'manager', name: '王小明', role: 'manager', storeIds: ['s-pz'] });
      expect(JSON.stringify(res.body)).not.toMatch(/password/i);
    });

    it('密碼錯與帳號不存在：回同一句話', async () => {
      const a = await http().post('/api/auth/login').send({ username: 'manager', password: 'wrong' }).expect(401);
      const b = await http().post('/api/auth/login').send({ username: 'nobody', password: 'wrong' }).expect(401);
      expect(a.body.message).toBe('帳號或密碼錯誤');
      expect(b.body.message).toBe(a.body.message);
    });

    it('欄位缺漏：400', async () => {
      await http().post('/api/auth/login').send({ username: 'manager' }).expect(400);
    });
  });

  describe('JWT', () => {
    it('沒帶通行證：401', async () => {
      await http().get('/api/stores').expect(401);
    });

    it('通行證被竄改：401', async () => {
      const t = tokens.admin;
      const tampered = t.slice(0, -4) + (t.endsWith('AAAA') ? 'BBBB' : 'AAAA');
      await http().get('/api/stores').set('Authorization', `Bearer ${tampered}`).expect(401);
    });

    it('GET /api/auth/me 回傳督導的分區', async () => {
      const res = await get('/api/auth/me', 'supervisor').expect(200);
      expect(res.body).toMatchObject({ username: 'supervisor', role: 'supervisor', regionIds: ['r-ty'] });
    });
  });

  describe('資料範圍（user_scope）', () => {
    const storeIds = async (who: string) => (await get('/api/stores', who).expect(200)).body.map((s: { id: string }) => s.id).sort();

    it('admin、director 看全部 6 家', async () => {
      expect(await storeIds('admin')).toHaveLength(6);
      expect(await storeIds('director')).toHaveLength(6);
    });

    it('督導只看桃園區 4 家', async () => {
      expect(await storeIds('supervisor')).toEqual(['s-bd', 's-pz', 's-ty', 's-zl']);
    });

    it('店長只看平鎮店', async () => {
      expect(await storeIds('manager')).toEqual(['s-pz']);
    });

    it('店長直接查別家門市：403', async () => {
      await get('/api/stores/s-pz', 'manager').expect(200);
      await get('/api/stores/s-ty', 'manager').expect(403);
    });

    it('督導查新竹區門市：403', async () => {
      await get('/api/stores/s-hc', 'supervisor').expect(403);
    });

    it('查不存在的門市也是 403（不透露是否存在）', async () => {
      await get('/api/stores/s-nope', 'manager').expect(403);
    });

    it('分區列表也依範圍過濾', async () => {
      expect((await get('/api/regions', 'supervisor').expect(200)).body).toEqual([{ id: 'r-ty', name: '桃園區' }]);
      expect((await get('/api/regions', 'admin').expect(200)).body).toHaveLength(2);
    });
  });

  describe('角色', () => {
    it('admin 可以看帳號列表', async () => {
      const res = await get('/api/users', 'admin').expect(200);
      expect(res.body).toHaveLength(4);
      expect(JSON.stringify(res.body)).not.toMatch(/password/i);
    });

    it('director 不可進後台：403', async () => {
      await get('/api/users', 'director').expect(403);
      await get('/api/users', 'manager').expect(403);
    });
  });

  describe('報表（第 3 步：目前為示範資料）', () => {
    it('期間列表', async () => {
      const res = await get('/api/periods', 'manager').expect(200);
      expect(res.body).toEqual({ periods: ['2026-02', '2026-01', '2025-12'], openPeriod: '2026-02' });
    });

    it('平鎮店 2026-02 月報與客戶 Excel 一致', async () => {
      const res = await get('/api/stores/s-pz/detail?period=2026-02', 'manager').expect(200);
      expect(res.body).toMatchObject({ storeId: 's-pz', period: '2026-02', revenue: 312734 });
    });

    it('店長查別家月報：403', async () => {
      await get('/api/stores/s-ty/detail?period=2026-02', 'manager').expect(403);
    });

    it('期間格式錯誤：400；沒有資料的月份：404', async () => {
      await get('/api/stores/s-pz/detail?period=2026-13', 'manager').expect(400);
      await get('/api/stores/s-pz/detail?period=2020-01', 'manager').expect(404);
    });

    it('總覽資料依範圍過濾', async () => {
      const ids = async (path: string, who: string) =>
        (await get(path, who).expect(200)).body.map((r: { storeId: string }) => r.storeId).sort();
      expect(await ids('/api/monthly?period=2026-02', 'admin')).toHaveLength(6);
      expect(await ids('/api/monthly?period=2026-02', 'supervisor')).toEqual(['s-bd', 's-pz', 's-ty', 's-zl']);
      expect(await ids('/api/details?period=2026-02', 'manager')).toEqual(['s-pz']);
    });

    it('沒帶 period：400', async () => {
      await get('/api/monthly', 'admin').expect(400);
    });
  });

  // 放最後：會用光這個 IP 本分鐘的登入次數
  describe('防暴力破解', () => {
    it('同一 IP 一分鐘內連續登入失敗，最後回 429', async () => {
      const statuses: number[] = [];
      for (let i = 0; i < 12; i++) {
        statuses.push((await http().post('/api/auth/login').send({ username: 'admin', password: `guess${i}` })).status);
      }
      expect(statuses).toContain(429);
    });
  });
});
