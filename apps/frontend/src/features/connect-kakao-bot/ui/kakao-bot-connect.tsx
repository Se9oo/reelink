'use client';

import Link from 'next/link';

import { IconCheckmarkFill } from '@karrotmarket/react-monochrome-icon';
import { useQuery } from '@tanstack/react-query';
import { overlay } from 'overlay-kit';
import { ActionButton } from 'seed-design/ui/action-button';

import { KakaoBotLinkDialog } from '@/features/connect-kakao-bot/ui/kakao-bot-link-dialog';

import { linkStatusQueryOptions } from '@/entities/kakao-bot/api/get-link-status';
import { meQueryOptions } from '@/entities/user/api/get-me';

import { ROUTES } from '@/shared/config/routes';

function openLinkDialog() {
	overlay.open(({ isOpen, close }) => <KakaoBotLinkDialog open={isOpen} onOpenChange={(open) => !open && close()} />);
}

function useLinkStatus() {
	const { data: me } = useQuery(meQueryOptions());
	const { data: status } = useQuery({ ...linkStatusQueryOptions(), enabled: me?.isGuest === false });

	return { me, status };
}

export function KakaoBotDescription() {
	const { status } = useLinkStatus();

	return (
		<>
			봇 채팅방에 링크를 보내면 바로 저장돼요
			{status?.linked && (
				<button
					type="button"
					onClick={openLinkDialog}
					className="mt-1.5 block text-[13px] text-[var(--seed-color-fg-neutral-subtle)] underline"
				>
					다시 연동하기
				</button>
			)}
		</>
	);
}

export function KakaoBotConnect() {
	const { me, status } = useLinkStatus();

	if (me?.isGuest) {
		return (
			<ActionButton asChild size="small" variant="neutralWeak">
				<Link href={ROUTES.LOGIN}>로그인</Link>
			</ActionButton>
		);
	}

	if (!status) {
		return null;
	}

	if (status.linked) {
		return (
			<span className="flex items-center gap-1 text-sm font-semibold text-[var(--seed-color-fg-brand)]">
				<IconCheckmarkFill size={14} />
				연동됨
			</span>
		);
	}

	return (
		<ActionButton size="small" variant="neutralWeak" onClick={openLinkDialog}>
			연동하기
		</ActionButton>
	);
}
