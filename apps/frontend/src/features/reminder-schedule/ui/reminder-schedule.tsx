'use client';

import { useQuery } from '@tanstack/react-query';
import { ChipLabel, ToggleChip } from 'seed-design/ui/chip';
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
			<div className="flex items-center justify-between gap-4">
				<div className="min-w-0">
					<p className="text-[15px] font-semibold text-[var(--seed-color-fg-neutral)]">알림 받을 때</p>
					<p className="mt-0.5 text-[13px] break-keep text-[var(--seed-color-fg-neutral-muted)]">{description}</p>
				</div>
				<div className="w-32 shrink-0">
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
			</div>
			<div className="mt-1 flex gap-1.5">
				{DAYS.map(({ value, label }) => (
					<ToggleChip
						key={value}
						size="small"
						checked={reminderDays.includes(value)}
						disabled={me.isGuest}
						onCheckedChange={() => toggleDay(value)}
						className="min-w-0! flex-1 px-0! data-checked:bg-[var(--seed-color-bg-brand-solid)]!
							data-checked:hover:bg-[var(--seed-color-bg-brand-solid-pressed)]!"
					>
						<ChipLabel className="data-checked:text-[var(--seed-color-palette-static-white)]!">{label}</ChipLabel>
					</ToggleChip>
				))}
			</div>
		</div>
	);
}
