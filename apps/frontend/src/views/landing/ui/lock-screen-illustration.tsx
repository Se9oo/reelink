import type { ReactNode } from 'react';

import { ReelinkSymbol } from '@/shared/ui/logo/reelink-logo';

const TITLES = [
	'리액트 서버 컴포넌트 제대로 이해하기',
	'10분 만에 만드는 원팬 파스타',
	'제주 동쪽 2박 3일 코스 총정리',
];

function Notification({ time, children }: { time: string; children: ReactNode }) {
	return (
		<div className="w-full rounded-[20px] bg-white/85 p-3.5 text-[#15171c] shadow-lg backdrop-blur">
			<div className="flex items-center gap-2 text-[13px]">
				<span className="grid size-6 place-items-center rounded-md bg-white">
					<ReelinkSymbol size={18} />
				</span>
				<b className="font-semibold">Reelink</b>
				<span className="ml-auto text-[#15171c]/50">{time}</span>
			</div>
			<div className="mt-2 text-sm leading-snug">{children}</div>
		</div>
	);
}

export function LockScreenIllustration() {
	return (
		<div
			aria-hidden="true"
			className="flex flex-col items-center gap-2 rounded-[28px]
				bg-[linear-gradient(160deg,#0d1424,#0b3a78_60%,#0062d1)] px-4 pt-8 pb-6 text-white"
		>
			<p className="text-[13px] font-semibold opacity-80">12월 4일 금요일</p>
			<p className="mt-0.5 mb-6 text-[64px] leading-none font-bold tracking-[-0.03em]">20:00</p>
			<Notification time="지금">
				<p className="truncate font-semibold">연말 콘서트 티켓팅 오픈</p>
				<p className="truncate text-[#15171c]/70">8시 정각, 미리 대기하기</p>
			</Notification>
			<Notification time="11시간 전">
				<p className="font-semibold">안 본 링크 {TITLES.length}개가 기다려요</p>
				<ul className="text-[#15171c]/70">
					{TITLES.map((title) => (
						<li key={title} className="truncate">
							· {title}
						</li>
					))}
				</ul>
			</Notification>
		</div>
	);
}
