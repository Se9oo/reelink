import type { ReactNode } from 'react';

import Link from 'next/link';

import { KakaoBotConnect, KakaoBotDescription } from '@/features/connect-kakao-bot/ui/kakao-bot-connect';
import { KakaoNotificationConnect } from '@/features/connect-kakao-notification/ui/kakao-notification-connect';
import { ReminderSchedule } from '@/features/reminder-schedule/ui/reminder-schedule';
import { ThemeSwitch } from '@/features/toggle-theme/ui/theme-switch';
import { WebPushDescription, WebPushToggle } from '@/features/web-push-notification/ui/web-push-toggle';
import { WithdrawButton } from '@/features/withdraw-account/ui/withdraw-button';

import { GuestDataNotice } from '@/entities/user/ui/guest-data-notice';

import { ROUTES } from '@/shared/config/routes';

export default function SettingsPage() {
	return (
		<div className="min-h-full bg-[var(--app-bg-canvas)]">
			<div className="mx-auto flex w-full max-w-[640px] flex-col gap-7 px-4 pt-5 pb-24 md:px-8 md:pt-8 lg:pb-16">
				<h1 className="text-xl font-bold text-[var(--seed-color-fg-neutral)]">설정</h1>

				<GuestDataNotice />

				<SettingsGroup label="화면">
					<SettingsRow label="다크 모드">
						<ThemeSwitch />
					</SettingsRow>
				</SettingsGroup>

				<SettingsGroup label="알림">
					<SettingsRow label="카카오톡 알림" description="안 본 링크가 있으면 카카오톡으로 알려드려요">
						<KakaoNotificationConnect />
					</SettingsRow>
					<SettingsRow label="이 기기에서 알림 받기" description={<WebPushDescription />}>
						<WebPushToggle />
					</SettingsRow>
					<ReminderSchedule />
				</SettingsGroup>

				<SettingsGroup label="링크 등록">
					<SettingsRow label="카카오톡 봇 연동" description={<KakaoBotDescription />}>
						<KakaoBotConnect />
					</SettingsRow>
				</SettingsGroup>

				<div className="flex justify-center gap-4">
					<Link href={ROUTES.PRIVACY} className="text-[13px] text-[var(--seed-color-fg-neutral-muted)] underline">
						개인정보 처리방침
					</Link>
					<WithdrawButton />
				</div>
			</div>
		</div>
	);
}

function SettingsGroup({ label, children }: { label: string; children: ReactNode }) {
	return (
		<section aria-label={label} className="flex flex-col gap-2.5">
			<h2 className="px-1 text-[13px] font-bold text-[var(--seed-color-fg-neutral-muted)]">{label}</h2>
			<div
				className="divide-y divide-[var(--seed-color-stroke-neutral-subtle)] rounded-[20px] border
					border-[var(--seed-color-stroke-neutral-subtle)] bg-[var(--seed-color-bg-layer-default)]"
			>
				{children}
			</div>
		</section>
	);
}

function SettingsRow({
	label,
	description,
	children,
}: {
	label: string;
	description?: ReactNode;
	children: ReactNode;
}) {
	return (
		<div className="flex min-h-16 items-center justify-between gap-4 px-5 py-3.5">
			<div className="min-w-0">
				<p className="text-[15px] font-semibold text-[var(--seed-color-fg-neutral)]">{label}</p>
				{description && (
					<p className="mt-0.5 text-[13px] break-keep text-[var(--seed-color-fg-neutral-muted)]">{description}</p>
				)}
			</div>
			<div className="shrink-0">{children}</div>
		</div>
	);
}
