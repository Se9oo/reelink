import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SnackbarProvider } from 'seed-design/ui/snackbar';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { ReminderSchedule } from '@/features/reminder-schedule/ui/reminder-schedule';

import { NotificationSettings } from '@/entities/notification/model/types';

import { apiClient } from '@/shared/api/client';

vi.mock('@/shared/api/client', () => ({
	apiClient: { get: vi.fn(), patch: vi.fn() },
}));

const defaultSettings: NotificationSettings = {
	notificationMethod: 'kakao',
	kakaoStatus: 'active',
	pushSubscriptionCount: 0,
	reminderDays: [1, 2, 3, 4, 5, 6, 7],
	reminderHour: 9,
};

function mockApi(overrides: Partial<NotificationSettings> = {}, { isGuest = false } = {}) {
	const settings = { ...defaultSettings, ...overrides };
	const responses: Record<string, unknown> = {
		'auth/me': { id: 'u', email: '', nickname: '테스터', avatarUrl: null, isGuest },
	};
	vi.mocked(apiClient.get).mockImplementation(((url: string) => ({
		json: async () => responses[url] ?? settings,
	})) as never);
	vi.mocked(apiClient.patch).mockImplementation(((_url: string, { json }: { json: Partial<NotificationSettings> }) => ({
		json: async () => ({ ...settings, ...json }),
	})) as never);
}

function renderSchedule() {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

	render(
		<QueryClientProvider client={queryClient}>
			<SnackbarProvider>
				<ReminderSchedule />
			</SnackbarProvider>
		</QueryClientProvider>,
	);
}

describe('ReminderSchedule', () => {
	beforeEach(() => {
		vi.mocked(apiClient.patch).mockReset();
	});

	test('저장된 요일과 시각을 보여준다', async () => {
		mockApi({ reminderDays: [1, 3, 5], reminderHour: 21 });
		renderSchedule();

		expect(await screen.findByRole('checkbox', { name: '월' })).toBeChecked();
		expect(screen.getByRole('checkbox', { name: '화' })).not.toBeChecked();
		expect(screen.getByLabelText('알림 시각')).toHaveTextContent('오후 9시');
	});

	test('요일을 누르면 전체 요일 배열을 오름차순으로 저장한다', async () => {
		const user = userEvent.setup();
		mockApi({ reminderDays: [1, 3] });
		renderSchedule();

		await user.click(await screen.findByRole('checkbox', { name: '금' }));

		await waitFor(() =>
			expect(apiClient.patch).toHaveBeenCalledWith('notifications/settings', { json: { reminderDays: [1, 3, 5] } }),
		);
		expect(screen.getByRole('checkbox', { name: '금' })).toBeChecked();
	});

	test('요일을 빠르게 연달아 누르면 앞 요청의 응답이 와도 뒤에 누른 요일이 꺼지지 않는다', async () => {
		const user = userEvent.setup();
		mockApi({ reminderDays: [1, 3] });
		const pending: Array<(settings: NotificationSettings) => void> = [];
		vi.mocked(apiClient.patch).mockImplementation((() => ({
			json: () => new Promise<NotificationSettings>((resolve) => pending.push(resolve)),
		})) as never);
		renderSchedule();

		await user.click(await screen.findByRole('checkbox', { name: '금' }));
		await user.click(screen.getByRole('checkbox', { name: '토' }));
		await waitFor(() => expect(pending).toHaveLength(1));

		pending[0]({ ...defaultSettings, reminderDays: [1, 3, 5] });

		await waitFor(() => expect(pending).toHaveLength(2));
		expect(screen.getByRole('checkbox', { name: '토' })).toBeChecked();
		expect(apiClient.patch).toHaveBeenLastCalledWith('notifications/settings', {
			json: { reminderDays: [1, 3, 5, 6] },
		});

		pending[1]({ ...defaultSettings, reminderDays: [1, 3, 5, 6] });

		await waitFor(() => expect(screen.getByRole('checkbox', { name: '금' })).toBeChecked());
		expect(screen.getByRole('checkbox', { name: '토' })).toBeChecked();
	});

	test('마지막 남은 요일은 해제되지 않고 저장 요청도 보내지 않는다', async () => {
		const user = userEvent.setup();
		mockApi({ reminderDays: [3] });
		renderSchedule();

		await user.click(await screen.findByRole('checkbox', { name: '수' }));

		expect(screen.getByRole('checkbox', { name: '수' })).toBeChecked();
		expect(apiClient.patch).not.toHaveBeenCalled();
	});

	test('시각을 바꾸면 저장한다', async () => {
		const user = userEvent.setup();
		mockApi();
		renderSchedule();

		await user.click(await screen.findByLabelText('알림 시각'));
		await user.click(await screen.findByRole('option', { name: '오전 7시' }));

		await waitFor(() =>
			expect(apiClient.patch).toHaveBeenCalledWith('notifications/settings', { json: { reminderHour: 7 } }),
		);
	});

	test('저장에 실패하면 원래 값으로 돌아오고 실패 스낵바를 띄운다', async () => {
		const user = userEvent.setup();
		mockApi({ reminderDays: [1, 3] });
		vi.mocked(apiClient.patch).mockReturnValue({ json: () => Promise.reject(new Error('fail')) } as never);
		renderSchedule();

		await user.click(await screen.findByRole('checkbox', { name: '금' }));

		expect(await screen.findByText('알림 받을 때를 바꾸지 못했어요')).toBeInTheDocument();
		expect(screen.getByRole('checkbox', { name: '금' })).not.toBeChecked();
	});

	test('시각 저장에 실패하면 원래 시각으로 돌아온다', async () => {
		const user = userEvent.setup();
		mockApi({ reminderHour: 9 });
		vi.mocked(apiClient.patch).mockReturnValue({ json: () => Promise.reject(new Error('fail')) } as never);
		renderSchedule();

		await user.click(await screen.findByLabelText('알림 시각'));
		await user.click(await screen.findByRole('option', { name: '오전 7시' }));

		expect(await screen.findByText('알림 받을 때를 바꾸지 못했어요')).toBeInTheDocument();
		expect(screen.getByLabelText('알림 시각')).toHaveTextContent('오전 9시');
	});

	test('켜진 알림이 있으면 안 본 링크가 있을 때 이때 알려준다고 안내한다', async () => {
		mockApi();
		renderSchedule();

		expect(await screen.findByText('안 본 링크가 있으면 이때 알려드려요')).toBeInTheDocument();
	});

	test('켜진 알림이 없으면 알림을 켜면 이때 알려준다고 안내한다', async () => {
		mockApi({ notificationMethod: 'manual', pushSubscriptionCount: 0 });
		renderSchedule();

		expect(await screen.findByText('알림을 켜면 이때 알려드려요')).toBeInTheDocument();
	});

	test('게스트는 매일 오전 9시를 잠긴 채로 보여주고 로그인 안내를 한다', async () => {
		mockApi({ reminderDays: [1], reminderHour: 20 }, { isGuest: true });
		renderSchedule();

		expect(await screen.findByText('로그인하면 이때 알림을 받을 수 있어요')).toBeInTheDocument();
		for (const day of ['월', '화', '수', '목', '금', '토', '일']) {
			const chip = screen.getByRole('checkbox', { name: day });
			expect(chip).toBeChecked();
			expect(chip).toBeDisabled();
		}
		const hour = screen.getByLabelText('알림 시각');
		expect(hour).toBeDisabled();
		expect(hour).toHaveTextContent('오전 9시');
	});
});
