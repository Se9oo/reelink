import { eq } from 'drizzle-orm';

import { DrizzleDb } from '../src/db/drizzle.module.js';
import { folders, links, notificationChannels, pushSubscriptions, users } from '../src/db/schema.js';
import {
	KakaoApiError,
	type RefreshedKakaoTokens,
	refreshKakaoToken,
	sendKakaoMemo,
} from '../src/notifications/kakao-api.js';
import { RemindersService } from '../src/notifications/reminders.service.js';
import { sendWebPush } from '../src/notifications/web-push-api.js';

import { type E2ETestContext, setupE2EApp, teardownE2EApp } from './utils/setup-e2e-app.js';

vi.mock('../src/notifications/kakao-api.js', async (importOriginal) => ({
	...(await importOriginal<typeof import('../src/notifications/kakao-api.js')>()),
	refreshKakaoToken: vi.fn(),
	sendKakaoMemo: vi.fn(),
}));

vi.mock('../src/notifications/web-push-api.js', async (importOriginal) => ({
	...(await importOriginal<typeof import('../src/notifications/web-push-api.js')>()),
	sendWebPush: vi.fn(),
}));

const NOW = new Date('2001-01-10T00:00:00Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);
const hoursAfter = (date: Date, hours: number) => new Date(date.getTime() + hours * 60 * 60 * 1000);
const invalidGrant = () => new KakaoApiError(400, 'token refresh', 'invalid_grant');

function mockRefresh(result: RefreshedKakaoTokens | Error) {
	vi.mocked(refreshKakaoToken).mockImplementation(async (refreshToken) => {
		if (refreshToken !== 'valid-refresh') {
			throw new Error(`unexpected refresh for ${refreshToken}`);
		}
		if (result instanceof Error) {
			throw result;
		}
		return result;
	});
}

describe('RemindersService (e2e)', () => {
	let context: E2ETestContext;
	let db: DrizzleDb;
	let testUserId: string;
	let reminders: RemindersService;
	let channelId: string;
	let folderId: string;

	beforeAll(async () => {
		context = await setupE2EApp('reminders-e2e@test.com', '리마인드테스트');
		({ db, testUserId } = context);
		reminders = context.app.get(RemindersService);
		const [folder] = await db.insert(folders).values({ userId: testUserId, name: '폴더' }).returning();
		folderId = folder.id;
	});

	afterAll(async () => {
		await teardownE2EApp(context);
	});

	beforeEach(async () => {
		vi.mocked(sendKakaoMemo).mockReset().mockResolvedValue();
		vi.mocked(sendWebPush).mockReset().mockResolvedValue(true);
		vi.mocked(refreshKakaoToken).mockReset();
		await db.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, testUserId));
		await db
			.update(users)
			.set({ notificationMethod: 'kakao', lastRemindedAt: null, reminderDays: [1, 2, 3, 4, 5, 6, 7], reminderHour: 9 })
			.where(eq(users.id, testUserId));
		await db.delete(links).where(eq(links.userId, testUserId));
		await db.delete(notificationChannels).where(eq(notificationChannels.userId, testUserId));
		const [channel] = await db
			.insert(notificationChannels)
			.values({
				userId: testUserId,
				provider: 'kakao',
				externalId: '1',
				accessToken: 'valid-access',
				refreshToken: 'valid-refresh',
				tokenExpiresAt: new Date(NOW.getTime() + 60 * 60 * 1000),
				refreshTokenExpiresAt: new Date(NOW.getTime() + 50 * 24 * 60 * 60 * 1000),
			})
			.returning();
		channelId = channel.id;
	});

	async function insertLink(values: Partial<typeof links.$inferInsert> = {}) {
		await db.insert(links).values({
			userId: testUserId,
			folderId,
			url: 'https://example.com/a',
			title: '글',
			createdAt: daysAgo(8),
			...values,
		});
	}

	async function getChannel() {
		const [channel] = await db.select().from(notificationChannels).where(eq(notificationChannels.id, channelId));
		return channel;
	}

	async function getLastRemindedAt() {
		const [user] = await db.select().from(users).where(eq(users.id, testUserId));
		return user.lastRemindedAt;
	}

	test('안 본 링크가 있으면 안 본 링크 전체를 오래된 순으로 한 통에 담아 보내고 발송 시각을 남긴다.', async () => {
		await insertLink({ title: '최근 글', createdAt: daysAgo(3) });
		await insertLink({ title: '오래된 글', createdAt: daysAgo(9) });
		await insertLink({ title: null, url: 'https://n.news.naver.com/x', createdAt: daysAgo(8) });
		await insertLink({ title: '본 글', status: 'viewed' });
		await insertLink({ title: '지운 글', deletedAt: daysAgo(1) });

		await reminders.sendScheduledReminders(NOW);

		expect(sendKakaoMemo).toHaveBeenCalledTimes(1);
		expect(sendKakaoMemo).toHaveBeenCalledWith(
			'valid-access',
			'안 본 링크 3개가 기다려요\n· 오래된 글\n· n.news.naver.com\n· 최근 글',
			expect.stringMatching(/\/feed$/),
		);
		expect(await getLastRemindedAt()).toEqual(NOW);
	});

	async function setSchedule(reminderDays: number[], reminderHour: number) {
		await db.update(users).set({ reminderDays, reminderHour }).where(eq(users.id, testUserId));
	}

	test('저장한 지 하루 된 안 본 링크만 있어도 보낸다.', async () => {
		await insertLink({ createdAt: daysAgo(1) });

		await reminders.sendScheduledReminders(NOW);

		expect(sendKakaoMemo).toHaveBeenCalledTimes(1);
	});

	test('오늘 요일을 고르지 않았으면 보내지 않는다.', async () => {
		await setSchedule([1, 2], 9);
		await insertLink();

		await reminders.sendScheduledReminders(NOW);

		expect(sendKakaoMemo).not.toHaveBeenCalled();
	});

	test('고른 시보다 이르면 보내지 않는다.', async () => {
		await setSchedule([3], 10);
		await insertLink();

		await reminders.sendScheduledReminders(NOW);

		expect(sendKakaoMemo).not.toHaveBeenCalled();
	});

	test('고른 시에서 2시간까지는 보내고, 그보다 늦으면 보내지 않는다.', async () => {
		await insertLink();
		await setSchedule([3], 7);

		await reminders.sendScheduledReminders(NOW);

		expect(sendKakaoMemo).toHaveBeenCalledTimes(1);

		vi.mocked(sendKakaoMemo).mockClear();
		await db.update(users).set({ lastRemindedAt: null }).where(eq(users.id, testUserId));
		await setSchedule([3], 6);

		await reminders.sendScheduledReminders(NOW);

		expect(sendKakaoMemo).not.toHaveBeenCalled();
	});

	test('23시로 골랐으면 다음 날 0시에는 보내지 않는다(재시도가 자정을 넘지 않음).', async () => {
		await setSchedule([1, 2, 3, 4, 5, 6, 7], 23);
		await insertLink();

		await reminders.sendScheduledReminders(hoursAfter(NOW, 15));

		expect(sendKakaoMemo).not.toHaveBeenCalled();
	});

	test('오늘 이미 보냈으면 같은 날 다음 시에는 보내지 않는다.', async () => {
		await db.update(users).set({ lastRemindedAt: NOW }).where(eq(users.id, testUserId));
		await insertLink();

		await reminders.sendScheduledReminders(hoursAfter(NOW, 1));

		expect(sendKakaoMemo).not.toHaveBeenCalled();
	});

	test('어제 보냈어도 오늘 고른 시가 되면 다시 보낸다.', async () => {
		await db
			.update(users)
			.set({ lastRemindedAt: daysAgo(1) })
			.where(eq(users.id, testUserId));
		await insertLink();

		await reminders.sendScheduledReminders(NOW);

		expect(sendKakaoMemo).toHaveBeenCalledTimes(1);
	});

	describe('handleHourly', () => {
		test('새벽 3시에는 발송 뒤 refresh token 연장을 돌리고, 다른 시에는 돌리지 않는다.', async () => {
			const refresh = vi.spyOn(reminders, 'refreshExpiringTokens').mockResolvedValue();

			await reminders.handleHourly(hoursAfter(NOW, -6));

			expect(refresh).toHaveBeenCalledTimes(1);

			await reminders.handleHourly(NOW);

			expect(refresh).toHaveBeenCalledTimes(1);

			refresh.mockRestore();
		});
	});

	test('알림을 끈 사용자(manual)에게는 보내지 않는다.', async () => {
		await db.update(users).set({ notificationMethod: 'manual' }).where(eq(users.id, testUserId));
		await insertLink();

		await reminders.sendScheduledReminders(NOW);

		expect(sendKakaoMemo).not.toHaveBeenCalled();
	});

	test('revoked 채널에는 보내지 않는다.', async () => {
		await db.update(notificationChannels).set({ status: 'revoked' }).where(eq(notificationChannels.id, channelId));
		await insertLink();

		await reminders.sendScheduledReminders(NOW);

		expect(sendKakaoMemo).not.toHaveBeenCalled();
	});

	test('access token이 곧 만료되면 갱신해서 저장한 뒤 새 토큰으로 보낸다.', async () => {
		await db
			.update(notificationChannels)
			.set({ tokenExpiresAt: new Date(NOW.getTime() + 60 * 1000) })
			.where(eq(notificationChannels.id, channelId));
		mockRefresh({ accessToken: 'new-access', refreshToken: null, expiresIn: 21599, refreshTokenExpiresIn: null });
		await insertLink();

		await reminders.sendScheduledReminders(NOW);

		expect(refreshKakaoToken).toHaveBeenCalledWith('valid-refresh');
		expect(sendKakaoMemo).toHaveBeenCalledWith('new-access', expect.any(String), expect.any(String));
		expect(await getChannel()).toMatchObject({
			accessToken: 'new-access',
			refreshToken: 'valid-refresh',
			tokenExpiresAt: new Date(NOW.getTime() + 21599 * 1000),
			status: 'active',
		});
	});

	test('refresh token이 무효(invalid_grant)면 채널을 revoked로 바꾸고 보내지 않는다.', async () => {
		await db.update(notificationChannels).set({ tokenExpiresAt: NOW }).where(eq(notificationChannels.id, channelId));
		mockRefresh(invalidGrant());
		await insertLink();

		await reminders.sendScheduledReminders(NOW);

		expect(sendKakaoMemo).not.toHaveBeenCalled();
		expect((await getChannel()).status).toBe('revoked');
		expect(await getLastRemindedAt()).toBeNull();
	});

	test('갱신이 invalid_grant여도 그 사이 다른 작업이 토큰을 갱신해 뒀으면 끊지 않고 새 토큰으로 보낸다.', async () => {
		await db.update(notificationChannels).set({ tokenExpiresAt: NOW }).where(eq(notificationChannels.id, channelId));
		vi.mocked(refreshKakaoToken).mockImplementation(async (refreshToken) => {
			if (refreshToken !== 'valid-refresh') {
				throw new Error(`unexpected refresh for ${refreshToken}`);
			}
			await db
				.update(notificationChannels)
				.set({
					accessToken: 'other-job-access',
					refreshToken: 'other-job-refresh',
					tokenExpiresAt: new Date(NOW.getTime() + 60 * 60 * 1000),
				})
				.where(eq(notificationChannels.id, channelId));
			throw invalidGrant();
		});
		await insertLink();

		await reminders.sendScheduledReminders(NOW);

		expect(sendKakaoMemo).toHaveBeenCalledWith('other-job-access', expect.any(String), expect.any(String));
		expect((await getChannel()).status).toBe('active');
		expect(await getLastRemindedAt()).toEqual(NOW);
	});

	test('09:00 묶음 알림과 매분 링크 알림이 같은 채널을 동시에 갱신해도 갱신은 한 번만 나가고 연동이 끊기지 않는다.', async () => {
		await db.update(notificationChannels).set({ tokenExpiresAt: NOW }).where(eq(notificationChannels.id, channelId));
		vi.mocked(refreshKakaoToken).mockImplementation(async (refreshToken) => {
			if (refreshToken !== 'valid-refresh') {
				throw invalidGrant();
			}
			if (vi.mocked(refreshKakaoToken).mock.calls.length > 1) {
				throw invalidGrant();
			}
			await new Promise((resolve) => setTimeout(resolve, 100));
			return {
				accessToken: 'new-access',
				refreshToken: 'rotated-refresh',
				expiresIn: 21599,
				refreshTokenExpiresIn: 5183999,
			};
		});
		await insertLink({ remindAt: NOW });

		await Promise.all([reminders.sendScheduledReminders(NOW), reminders.sendLinkAlarms(NOW)]);

		expect(refreshKakaoToken).toHaveBeenCalledTimes(1);
		expect((await getChannel()).status).toBe('active');
		expect(sendKakaoMemo).toHaveBeenCalledTimes(2);
	});

	test('서버 설정 오류(invalid_client)로 갱신이 실패하면 revoked로 바꾸지 않는다.', async () => {
		await db.update(notificationChannels).set({ tokenExpiresAt: NOW }).where(eq(notificationChannels.id, channelId));
		mockRefresh(new KakaoApiError(401, 'token refresh', 'invalid_client'));
		await insertLink();

		await reminders.sendScheduledReminders(NOW);

		expect(sendKakaoMemo).not.toHaveBeenCalled();
		expect((await getChannel()).status).toBe('active');
	});

	test('발송이 일시적으로 실패하면 발송 시각을 남기지 않아 다음 시에 다시 보낸다.', async () => {
		vi.mocked(sendKakaoMemo).mockRejectedValueOnce(new KakaoApiError(500, 'memo send'));
		await db
			.update(notificationChannels)
			.set({ tokenExpiresAt: hoursAfter(NOW, 3) })
			.where(eq(notificationChannels.id, channelId));
		await insertLink();

		await reminders.sendScheduledReminders(NOW);

		expect(await getLastRemindedAt()).toBeNull();
		expect((await getChannel()).status).toBe('active');

		await reminders.sendScheduledReminders(hoursAfter(NOW, 1));

		expect(await getLastRemindedAt()).toEqual(hoursAfter(NOW, 1));
	});

	test('발송이 401로 실패하면 토큰을 갱신해 한 번 더 보낸다.', async () => {
		vi.mocked(sendKakaoMemo).mockRejectedValueOnce(new KakaoApiError(401, 'memo send'));
		mockRefresh({ accessToken: 'new-access', refreshToken: null, expiresIn: 21599, refreshTokenExpiresIn: null });
		await insertLink();

		await reminders.sendScheduledReminders(NOW);

		expect(sendKakaoMemo).toHaveBeenLastCalledWith('new-access', expect.any(String), expect.any(String));
		expect(await getLastRemindedAt()).toEqual(NOW);
		expect((await getChannel()).status).toBe('active');
	});

	test('발송이 401이고 갱신도 invalid_grant면 revoked로 바꾼다.', async () => {
		vi.mocked(sendKakaoMemo).mockRejectedValueOnce(new KakaoApiError(401, 'memo send'));
		mockRefresh(invalidGrant());
		await insertLink();

		await reminders.sendScheduledReminders(NOW);

		expect((await getChannel()).status).toBe('revoked');
		expect(await getLastRemindedAt()).toBeNull();
	});

	test('발송이 403(-402, 메시지 권한 철회)으로 실패하면 바로 revoked로 바꾼다.', async () => {
		vi.mocked(sendKakaoMemo).mockRejectedValue(new KakaoApiError(403, 'memo send', '-402'));
		await insertLink();

		await reminders.sendScheduledReminders(NOW);

		expect(refreshKakaoToken).not.toHaveBeenCalledWith('valid-refresh');
		expect((await getChannel()).status).toBe('revoked');
	});

	test('권한 철회가 아닌 403(앱 설정 문제 등)은 revoked로 바꾸지 않는다.', async () => {
		vi.mocked(sendKakaoMemo).mockRejectedValue(new KakaoApiError(403, 'memo send', '-3'));
		await insertLink();

		await reminders.sendScheduledReminders(NOW);

		expect((await getChannel()).status).toBe('active');
		expect(await getLastRemindedAt()).toBeNull();
	});

	test('한 사용자 발송이 실패해도 다른 사용자에게는 보낸다.', async () => {
		await db.delete(users).where(eq(users.email, 'reminders-other@test.com'));
		const [otherUser] = await db
			.insert(users)
			.values({ email: 'reminders-other@test.com', nickname: '다른사용자', notificationMethod: 'kakao' })
			.returning();
		const [otherFolder] = await db.insert(folders).values({ userId: otherUser.id, name: '폴더' }).returning();
		await db.insert(notificationChannels).values({
			userId: otherUser.id,
			provider: 'kakao',
			externalId: '2',
			accessToken: 'other-access',
			refreshToken: 'other-refresh',
			tokenExpiresAt: new Date(NOW.getTime() + 60 * 60 * 1000),
		});
		await db
			.insert(links)
			.values({ userId: otherUser.id, folderId: otherFolder.id, url: 'https://example.com/b', createdAt: daysAgo(8) });
		await insertLink();
		vi.mocked(sendKakaoMemo).mockImplementation(async (accessToken) => {
			if (accessToken === 'valid-access') {
				throw new KakaoApiError(500, 'memo send');
			}
		});

		await reminders.sendScheduledReminders(NOW);

		const [other] = await db.select().from(users).where(eq(users.id, otherUser.id));
		expect(other.lastRemindedAt).toEqual(NOW);
		expect(await getLastRemindedAt()).toBeNull();

		await db.delete(users).where(eq(users.id, otherUser.id));
	});

	describe('refreshExpiringTokens', () => {
		const renewed = {
			accessToken: 'new-access',
			refreshToken: 'new-refresh',
			expiresIn: 21599,
			refreshTokenExpiresIn: 5183999,
		};

		async function setRefreshTokenExpiresAt(refreshTokenExpiresAt: Date | null) {
			await db
				.update(notificationChannels)
				.set({ refreshTokenExpiresAt })
				.where(eq(notificationChannels.id, channelId));
		}

		test('refresh token 만료가 2주 안으로 다가오면, access token이 유효해도 갱신해 새 refresh token과 만료 시각을 저장한다.', async () => {
			await setRefreshTokenExpiresAt(new Date(NOW.getTime() + 13 * 24 * 60 * 60 * 1000));
			mockRefresh(renewed);

			await reminders.refreshExpiringTokens(NOW);

			expect(refreshKakaoToken).toHaveBeenCalledWith('valid-refresh');
			expect(await getChannel()).toMatchObject({
				accessToken: 'new-access',
				refreshToken: 'new-refresh',
				refreshTokenExpiresAt: new Date(NOW.getTime() + 5183999 * 1000),
			});
		});

		test('refresh token 만료까지 2주 넘게 남았으면, access token이 만료됐어도 갱신하지 않는다.', async () => {
			await db.update(notificationChannels).set({ tokenExpiresAt: NOW }).where(eq(notificationChannels.id, channelId));
			mockRefresh(renewed);

			await reminders.refreshExpiringTokens(NOW);

			expect(refreshKakaoToken).not.toHaveBeenCalledWith('valid-refresh');
		});

		test('refresh token 만료 시각을 모르면(기존 연동) 갱신하고, 새 refresh token이 안 내려오면 만료 시각은 비워둔다.', async () => {
			await setRefreshTokenExpiresAt(null);
			mockRefresh({ ...renewed, refreshToken: null, refreshTokenExpiresIn: null });

			await reminders.refreshExpiringTokens(NOW);

			expect(await getChannel()).toMatchObject({
				accessToken: 'new-access',
				refreshToken: 'valid-refresh',
				refreshTokenExpiresAt: null,
			});
		});

		test('알림을 꺼둔 사용자(manual)도 refresh token을 연장해 나중에 다시 켰을 때 연동이 살아 있게 한다.', async () => {
			await db.update(users).set({ notificationMethod: 'manual' }).where(eq(users.id, testUserId));
			await setRefreshTokenExpiresAt(NOW);
			mockRefresh(renewed);

			await reminders.refreshExpiringTokens(NOW);

			expect((await getChannel()).refreshToken).toBe('new-refresh');
		});

		test('refresh token이 무효(invalid_grant)면 revoked로 바꾼다.', async () => {
			await setRefreshTokenExpiresAt(NOW);
			mockRefresh(invalidGrant());

			await reminders.refreshExpiringTokens(NOW);

			expect((await getChannel()).status).toBe('revoked');
		});
	});

	describe('웹 푸시', () => {
		async function subscribe(endpoint = 'https://fcm.googleapis.com/fcm/send/a') {
			await db.insert(pushSubscriptions).values({ userId: testUserId, endpoint, p256dhKey: 'p', authKey: 'a' });
		}

		async function getEndpoints() {
			const rows = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, testUserId));
			return rows.map((row) => row.endpoint);
		}

		test('카카오 알림을 꺼도 구독한 기기 전부로 묶음 알림을 보내고 발송 시각을 남긴다.', async () => {
			await db.update(users).set({ notificationMethod: 'manual' }).where(eq(users.id, testUserId));
			await subscribe('https://fcm.googleapis.com/fcm/send/phone');
			await subscribe('https://web.push.apple.com/desktop');
			await insertLink({ title: '오래된 글' });

			await reminders.sendScheduledReminders(NOW);

			expect(sendKakaoMemo).not.toHaveBeenCalled();
			expect(sendWebPush).toHaveBeenCalledTimes(2);
			expect(sendWebPush).toHaveBeenCalledWith(
				expect.objectContaining({ endpoint: 'https://fcm.googleapis.com/fcm/send/phone' }),
				{
					title: 'Reelink',
					body: '안 본 링크 1개가 기다려요\n· 오래된 글',
					url: expect.stringMatching(/\/feed$/),
					tag: 'daily',
				},
				{ ttlSeconds: 12 * 60 * 60, urgency: 'normal' },
			);
			expect(await getLastRemindedAt()).toEqual(NOW);
		});

		test('카카오가 실패해도 웹 푸시가 성공하면 보낸 걸로 친다.', async () => {
			await subscribe();
			await insertLink();
			vi.mocked(sendKakaoMemo).mockRejectedValue(new KakaoApiError(500, 'memo send'));

			await reminders.sendScheduledReminders(NOW);

			expect(await getLastRemindedAt()).toEqual(NOW);
		});

		test('만료된 구독(404/410)은 지우고, 나머지 구독으로는 보낸다.', async () => {
			await subscribe('https://fcm.googleapis.com/fcm/send/gone');
			await subscribe('https://fcm.googleapis.com/fcm/send/alive');
			await insertLink();
			vi.mocked(sendWebPush).mockImplementation(async ({ endpoint }) => !endpoint.endsWith('gone'));

			await reminders.sendScheduledReminders(NOW);

			expect(await getEndpoints()).toEqual(['https://fcm.googleapis.com/fcm/send/alive']);
		});

		test('링크별 알림도 웹 푸시로 보내고, 링크를 바로 여는 주소와 링크별 tag를 담는다.', async () => {
			await db.update(users).set({ notificationMethod: 'manual' }).where(eq(users.id, testUserId));
			await subscribe();
			await insertLink({ title: '티켓팅', savedReason: '8시 오픈', remindAt: NOW });

			await reminders.sendLinkAlarms(NOW);

			expect(sendWebPush).toHaveBeenCalledWith(
				expect.anything(),
				{
					title: '티켓팅',
					body: '8시 오픈',
					url: expect.stringMatching(/\/api\/links\/[0-9a-f-]+\/go\?sig=[0-9a-f]{64}$/),
					tag: expect.stringMatching(/^link-[0-9a-f-]+$/),
				},
				{ ttlSeconds: 60 * 60, urgency: 'high' },
			);
			const [link] = await db.select().from(links).where(eq(links.userId, testUserId));
			expect(link.remindAt).toBeNull();
		});

		test('웹 푸시가 일시적으로 실패하면 링크별 알림의 remind_at을 남겨 다시 시도한다.', async () => {
			await db.update(users).set({ notificationMethod: 'manual' }).where(eq(users.id, testUserId));
			await subscribe();
			await insertLink({ remindAt: NOW });
			vi.mocked(sendWebPush).mockRejectedValue(new Error('503'));

			await reminders.sendLinkAlarms(NOW);

			const [link] = await db.select().from(links).where(eq(links.userId, testUserId));
			expect(link.remindAt).toEqual(NOW);
		});
	});

	describe('sendLinkAlarms', () => {
		const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60 * 1000);

		async function getRemindAts() {
			const rows = await db
				.select({ title: links.title, remindAt: links.remindAt })
				.from(links)
				.where(eq(links.userId, testUserId));
			return Object.fromEntries(rows.map((row) => [row.title, row.remindAt]));
		}

		test('지정 시각이 지난 링크를 열람·3일 간격과 상관없이 두 버튼과 함께 보내고 remind_at을 비운다.', async () => {
			await db.update(users).set({ lastRemindedAt: NOW }).where(eq(users.id, testUserId));
			await insertLink({ title: '티켓팅', savedReason: '8시 오픈', status: 'viewed', remindAt: minutesAgo(0) });
			await insertLink({ title: '나중', remindAt: new Date(NOW.getTime() + 60 * 1000) });

			await reminders.sendLinkAlarms(NOW);

			expect(sendKakaoMemo).toHaveBeenCalledTimes(1);
			expect(sendKakaoMemo).toHaveBeenCalledWith(
				'valid-access',
				'지정한 알림 시간이에요.\n티켓팅\n8시 오픈',
				expect.stringMatching(/\/feed$/),
				[
					{ title: '링크 바로가기', url: expect.stringMatching(/\/api\/links\/[0-9a-f-]+\/go\?sig=[0-9a-f]{64}$/) },
					{ title: 'Reelink에서 보기', url: expect.stringMatching(/\/feed$/) },
				],
			);
			expect(await getRemindAts()).toEqual({ 티켓팅: null, 나중: new Date(NOW.getTime() + 60 * 1000) });
			expect(await getLastRemindedAt()).toEqual(NOW);
		});

		test('일시적으로 실패하면 remind_at을 남겨 다음 분에 다시 시도한다.', async () => {
			await insertLink({ title: '티켓팅', remindAt: minutesAgo(1) });
			vi.mocked(sendKakaoMemo).mockRejectedValue(new KakaoApiError(500, 'memo send'));

			await reminders.sendLinkAlarms(NOW);

			expect(await getRemindAts()).toEqual({ 티켓팅: minutesAgo(1) });
		});

		test('지정 시각에서 1시간이 지난 알림은 보내지 않고 비운다.', async () => {
			await insertLink({ title: '티켓팅', remindAt: minutesAgo(61) });

			await reminders.sendLinkAlarms(NOW);

			expect(sendKakaoMemo).not.toHaveBeenCalled();
			expect(await getRemindAts()).toEqual({ 티켓팅: null });
		});

		test('삭제된 링크나 알림을 꺼둔 사용자에게는 보내지 않는다.', async () => {
			await insertLink({ title: '지운 글', remindAt: minutesAgo(1), deletedAt: minutesAgo(5) });

			await reminders.sendLinkAlarms(NOW);
			expect(sendKakaoMemo).not.toHaveBeenCalled();

			await db.update(users).set({ notificationMethod: 'manual' }).where(eq(users.id, testUserId));
			await insertLink({ title: '티켓팅', remindAt: minutesAgo(1) });

			await reminders.sendLinkAlarms(NOW);
			expect(sendKakaoMemo).not.toHaveBeenCalled();
		});

		test('메시지 권한이 철회됐으면(-402) 채널을 revoke하고, 같은 사용자의 남은 링크는 카카오로 다시 시도하지 않고 remind_at을 비운다.', async () => {
			await insertLink({ title: '티켓팅', remindAt: minutesAgo(2) });
			await insertLink({ title: '공연', remindAt: minutesAgo(1) });
			vi.mocked(sendKakaoMemo).mockRejectedValue(new KakaoApiError(403, 'memo send', '-402'));

			await reminders.sendLinkAlarms(NOW);

			expect(sendKakaoMemo).toHaveBeenCalledTimes(1);
			expect((await getChannel()).status).toBe('revoked');
			expect(await getRemindAts()).toEqual({ 티켓팅: null, 공연: null });
		});

		test('만료된 구독(404/410)은 첫 링크에서 지우고, 같은 사용자의 남은 링크는 살아 있는 구독으로만 보낸다.', async () => {
			await db.update(users).set({ notificationMethod: 'manual' }).where(eq(users.id, testUserId));
			await db.insert(pushSubscriptions).values([
				{ userId: testUserId, endpoint: 'https://fcm.googleapis.com/fcm/send/gone', p256dhKey: 'p', authKey: 'a' },
				{ userId: testUserId, endpoint: 'https://fcm.googleapis.com/fcm/send/alive', p256dhKey: 'p', authKey: 'a' },
			]);
			await insertLink({ title: '티켓팅', remindAt: minutesAgo(2) });
			await insertLink({ title: '공연', remindAt: minutesAgo(1) });
			vi.mocked(sendWebPush).mockImplementation(async ({ endpoint }) => !endpoint.endsWith('gone'));

			await reminders.sendLinkAlarms(NOW);

			expect(sendWebPush).toHaveBeenCalledTimes(3);
			const endpoints = await db
				.select({ endpoint: pushSubscriptions.endpoint })
				.from(pushSubscriptions)
				.where(eq(pushSubscriptions.userId, testUserId));
			expect(endpoints).toEqual([{ endpoint: 'https://fcm.googleapis.com/fcm/send/alive' }]);
		});

		test('보낼 채널이 하나도 없으면(카카오 끊김, 구독 없음) 1시간을 기다리지 않고 바로 remind_at을 비운다.', async () => {
			await db.update(notificationChannels).set({ status: 'revoked' }).where(eq(notificationChannels.id, channelId));
			await insertLink({ title: '티켓팅', remindAt: minutesAgo(1) });

			await reminders.sendLinkAlarms(NOW);

			expect(sendKakaoMemo).not.toHaveBeenCalled();
			expect(await getRemindAts()).toEqual({ 티켓팅: null });
		});

		test('VAPID 키가 설정되지 않았으면 웹 푸시는 보내지 않고, 서버 설정 실수라 remind_at을 남겨 다시 시도한다.', async () => {
			const original = process.env.VAPID_PRIVATE_KEY;
			await db.update(users).set({ notificationMethod: 'manual' }).where(eq(users.id, testUserId));
			await db.insert(pushSubscriptions).values({
				userId: testUserId,
				endpoint: 'https://fcm.googleapis.com/fcm/send/x',
				p256dhKey: 'p',
				authKey: 'a',
			});
			await insertLink({ title: '티켓팅', remindAt: minutesAgo(1) });

			try {
				process.env.VAPID_PRIVATE_KEY = '';
				await reminders.sendLinkAlarms(NOW);
			} finally {
				process.env.VAPID_PRIVATE_KEY = original;
			}

			expect(sendWebPush).not.toHaveBeenCalled();
			expect(await getRemindAts()).toEqual({ 티켓팅: minutesAgo(1) });
		});
	});
});
