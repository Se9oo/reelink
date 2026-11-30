'use client';

import { useQuery } from '@tanstack/react-query';
import { SelectContent, SelectGroup, SelectItem, SelectRoot, SelectTrigger } from 'seed-design/ui/select';
import { Snackbar, useSnackbarAdapter } from 'seed-design/ui/snackbar';

import { notificationSettingsQueryOptions } from '@/entities/notification/api/get-notification-settings';
import { useUpdateReminderSchedule } from '@/entities/notification/api/update-reminder-schedule';
import { meQueryOptions } from '@/entities/user/api/get-me';

const DAYS = [
	{ value: 1, label: '월' },
	{ value: 2, label: '화' },
	{ value: 3, label: '수' },
	{ value: 4, label: '목' },
	{ value: 5, label: '금' },
	{ value: 6, label: '토' },
	{ value: 7, label: '일' },
];
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const GUEST_SCHEDULE = { reminderDays: DAYS.map(({ value }) => value), reminderHour: 9 };

function formatHour(hour: number) {
	return `${hour < 12 ? '오전' : '오후'} ${hour % 12 === 0 ? 12 : hour % 12}시`;
}

export function ReminderSchedule() {
	const { data: settings } = useQuery(notificationSettingsQueryOptions());
	const { data: me } = useQuery(meQueryOptions());
	const update = useUpdateReminderSchedule();
	const snackbar = useSnackbarAdapter();

	if (!settings || !me) {
		return null;
	}

	const { reminderDays, reminderHour } = me.isGuest ? GUEST_SCHEDULE : settings;
	const hasActiveChannel =
		(settings.notificationMethod === 'kakao' && settings.kakaoStatus === 'active') ||
		settings.pushSubscriptionCount > 0;
	const description = me.isGuest
		? '로그인하면 이때 알림을 받을 수 있어요'
		: hasActiveChannel
			? '안 본 링크가 있으면 이때 알려드려요'
			: '알림을 켜면 이때 알려드려요';

	function save(schedule: { reminderDays?: number[]; reminderHour?: number }) {
		update.mutate(schedule, {
			onError: () => {
				snackbar.create({ render: () => <Snackbar variant="critical" message="알림 받을 때를 바꾸지 못했어요" /> });
			},
		});
	}

	function toggleDay(day: number) {
		const selected = reminderDays.includes(day);

		if (selected && reminderDays.length === 1) {
			return;
		}

		save({
			reminderDays: selected
				? reminderDays.filter((value) => value !== day)
				: [...reminderDays, day].sort((a, b) => a - b),
		});
	}

	return (
		<div className={`flex flex-col gap-3 px-5 py-3.5 ${me.isGuest ? 'opacity-50' : ''}`}>
			<div>
				<p className="text-[15px] font-semibold text-[var(--seed-color-fg-neutral)]">알림 받을 때</p>
				<p className="mt-0.5 text-[13px] break-keep text-[var(--seed-color-fg-neutral-muted)]">{description}</p>
			</div>
			<div className="flex gap-1.5">
				{DAYS.map(({ value, label }) => {
					const selected = reminderDays.includes(value);

					return (
						<button
							key={value}
							type="button"
							aria-pressed={selected}
							disabled={me.isGuest}
							onClick={() => toggleDay(value)}
							className={`h-9 flex-1 cursor-pointer rounded-full text-sm font-semibold transition-colors
							disabled:cursor-not-allowed ${
								selected
									? 'bg-[var(--seed-color-bg-brand-solid)] text-[var(--seed-color-palette-static-white)]'
									: 'bg-[var(--seed-color-bg-neutral-weak)] text-[var(--seed-color-fg-neutral-muted)]'
							}`}
						>
							{label}
						</button>
					);
				})}
			</div>
			<SelectRoot
				size="medium"
				value={[String(reminderHour)]}
				disabled={me.isGuest}
				onValueChange={([hour]) => hour !== undefined && save({ reminderHour: Number(hour) })}
			>
				<SelectTrigger aria-label="알림 시각" />
				<SelectContent>
					<SelectGroup>
						{HOURS.map((hour) => (
							<SelectItem key={hour} value={String(hour)} label={formatHour(hour)} />
						))}
					</SelectGroup>
				</SelectContent>
			</SelectRoot>
		</div>
	);
}
