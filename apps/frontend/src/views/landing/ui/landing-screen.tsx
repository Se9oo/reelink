import type { ComponentType, ReactNode, SVGProps } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import {
	IconArrowRightLine,
	IconArrowUpRightLine,
	IconBellFill,
	IconDot3HorizontalChatbubbleLeftFill,
	IconMobileFill,
	IconSparkle2Fill,
} from '@karrotmarket/react-monochrome-icon';

import { LockScreenIllustration } from '@/views/landing/ui/lock-screen-illustration';

import { ROUTES } from '@/shared/config/routes';
import { IconFolderFill } from '@/shared/ui/icons/icon-folder-fill';
import { ReelinkSymbol, ReelinkWordmark } from '@/shared/ui/logo/reelink-logo';

const STATS = [
	{ value: 'AI 정리', label: '알맞은 폴더로 나눠줘요' },
	{ value: '보내면 끝', label: '카톡에 링크만 보내요' },
	{ value: '원할 때만', label: '고른 시간에 알려줘요' },
];

const LOGOS = [
	{ name: 'youtube', label: 'YouTube' },
	{ name: 'instagram', label: 'Instagram' },
	{ name: 'threads', label: 'Threads' },
	{ name: 'naver', label: 'Naver' },
	{ name: 'velog', label: 'velog' },
	{ name: 'medium', label: 'Medium' },
	{ name: 'github', label: 'GitHub' },
];

const FEATURES: { Icon: ComponentType<SVGProps<SVGSVGElement>>; title: string; description: string }[] = [
	{
		Icon: IconDot3HorizontalChatbubbleLeftFill,
		title: '카톡으로 저장',
		description: 'Reelink 채널에 링크를 붙여넣으면 바로 저장돼요',
	},
	{ Icon: IconSparkle2Fill, title: 'AI 폴더 정리', description: '정리하기 한 번이면 내용을 보고 폴더를 추천해요' },
	{ Icon: IconMobileFill, title: '리마인드 피드', description: '안 본 링크를 쇼츠처럼 넘기며 보거나 지워요' },
	{ Icon: IconBellFill, title: '잊기 전에 알림', description: '고른 요일과 시각에 카톡이나 웹 푸시로 알려요' },
];

const STEPS = [
	{ title: '카톡 채널 연결', description: '설정에서 코드 한 번' },
	{ title: '링크 보내기', description: '나에게 보내던 그대로' },
	{ title: '피드에서 다시 보기', description: '알림이 오면 넘겨보기' },
];

function StartButton({ inverted = false }: { inverted?: boolean }) {
	return (
		<Link
			href={ROUTES.LOGIN}
			className={`inline-flex h-12 items-center gap-3 rounded-full pr-2 pl-6 text-base font-bold transition-transform
				duration-200 hover:-translate-y-0.5 active:scale-[0.98] ${
					inverted
						? 'bg-white text-[#15171c]'
						: 'bg-[var(--seed-color-fg-neutral)] text-[var(--seed-color-bg-layer-default)]'
				}`}
		>
			시작하기
			<span
				className={`grid size-8 place-items-center rounded-full ${
					inverted
						? 'bg-[#007fff] text-white'
						: 'bg-[var(--seed-color-bg-layer-default)] text-[var(--seed-color-fg-neutral)]'
					}`}
			>
				<IconArrowRightLine width={16} height={16} />
			</span>
		</Link>
	);
}

function LoopVideo({
	name,
	label,
	width,
	height,
	className = '',
}: {
	name: string;
	label: string;
	width: number;
	height: number;
	className?: string;
}) {
	return (
		<>
			<video
				aria-label={label}
				src={`/landing/${name}.mp4`}
				poster={`/landing/${name}-poster.png`}
				width={width}
				height={height}
				autoPlay
				muted
				loop
				playsInline
				className={`block h-full w-full object-cover motion-reduce:hidden ${className}`}
			/>
			<Image
				src={`/landing/${name}-poster.png`}
				alt={label}
				width={width}
				height={height}
				className={`hidden h-full w-full object-cover motion-reduce:block ${className}`}
			/>
		</>
	);
}

function Plus() {
	return (
		<span aria-hidden="true" className="align-top text-[0.7em] font-normal text-[#66b0ff]">
			+
		</span>
	);
}

const SHOWCASE_TONES = {
	dark: { panel: 'bg-[#0d1424] text-white', description: 'text-[#a9b3c6]' },
	brand: { panel: 'bg-[var(--seed-color-bg-brand-weak)]', description: 'text-[var(--seed-color-fg-neutral-muted)]' },
	canvas: { panel: 'bg-[var(--app-bg-canvas)]', description: 'text-[var(--seed-color-fg-neutral-muted)]' },
};

function Showcase({
	tone,
	title,
	description,
	reverse = false,
	children,
}: {
	tone: keyof typeof SHOWCASE_TONES;
	title: string;
	description: string;
	reverse?: boolean;
	children: ReactNode;
}) {
	return (
		<section
			className={`landing-reveal grid items-center gap-10 overflow-hidden rounded-[30px] px-6 py-12 md:grid-cols-2
				md:rounded-[36px] md:px-14 md:py-16 ${SHOWCASE_TONES[tone].panel}`}
		>
			<div className={reverse ? 'md:order-last' : ''}>
				<h3 className="text-[26px] leading-snug font-extrabold tracking-[-0.02em] break-keep md:text-[34px]">
					{title}
				</h3>
				<p
					className={`mt-3 max-w-[34ch] text-base leading-relaxed break-keep md:text-lg
						${SHOWCASE_TONES[tone].description}`}
				>
					{description}
				</p>
			</div>
			<div className="flex justify-center">{children}</div>
		</section>
	);
}

const PHONE_BUTTONS = [
	'top-[16%] -left-[3px] h-[5%] rounded-l-sm',
	'top-[24%] -left-[3px] h-[9%] rounded-l-sm',
	'top-[35%] -left-[3px] h-[9%] rounded-l-sm',
	'top-[27%] -right-[3px] h-[13%] rounded-r-sm',
];

function Phone({ className, children }: { className: string; children: ReactNode }) {
	return (
		<div className={`relative ${className}`}>
			{PHONE_BUTTONS.map((position) => (
				<span key={position} aria-hidden="true" className={`absolute w-[3px] bg-[#3a3e45] ${position}`} />
			))}
			<div
				className="relative overflow-hidden rounded-[17%/8%] border-[6px] border-[#1d1f24] bg-[#1d1f24]
					shadow-[0_30px_60px_-24px_rgb(13_20_36/0.45)] ring-1 ring-[#4b5058]"
			>
				{children}
				<span
					aria-hidden="true"
					className="absolute top-[1.4%] left-1/2 aspect-[3.4/1] w-[31%] -translate-x-1/2 rounded-full bg-black"
				/>
			</div>
		</div>
	);
}

function Pill({ className, transform }: { className: string; transform: string }) {
	return (
		<svg aria-hidden="true" viewBox="0 0 200 100" className={`absolute ${className}`}>
			<rect x="10" y="20" width="180" height="60" rx="30" fill="currentColor" transform={transform} />
		</svg>
	);
}

export function LandingScreen() {
	return (
		<div
			className="min-h-dvh overflow-x-clip bg-[var(--seed-color-bg-layer-default)] text-[var(--seed-color-fg-neutral)]"
		>
			<div className="mx-auto max-w-[1180px] px-4 md:px-7">
				<header className="flex h-[72px] items-center justify-between">
					<Link href="/" className="flex items-center gap-2 text-xl">
						<ReelinkSymbol size={28} />
						<ReelinkWordmark />
					</Link>
					<Link
						href={ROUTES.LOGIN}
						className="inline-flex h-10 items-center rounded-full border border-[var(--seed-color-stroke-neutral-weak)]
							px-4 text-sm font-semibold"
					>
						로그인
					</Link>
				</header>

				<section
					className="landing-enter grid gap-4 rounded-[28px] bg-[var(--seed-color-bg-brand-weak)] p-3 md:gap-5
						md:rounded-[36px] md:p-7 lg:grid-cols-[1.3fr_1fr] lg:grid-rows-[1fr_auto]"
				>
					<div
						className="flex flex-col items-start justify-center rounded-[22px] bg-[var(--seed-color-bg-layer-default)]
							px-5 py-9 md:rounded-[28px] md:p-10"
					>
						<h1 className="text-[clamp(23px,7.2vw,46px)] leading-[1.3] font-extrabold tracking-[-0.03em] break-keep">
							카톡에{' '}
							<span
								aria-hidden="true"
								className="relative -top-[0.08em] mx-0.5 inline-grid h-[0.85em] w-[1.2em] place-items-center
									rounded-full bg-[#fee500] align-middle text-[#191919]"
							>
								<IconDot3HorizontalChatbubbleLeftFill className="size-[0.5em]" />
							</span>
							<br className="sm:hidden" /> 쌓아둔 링크,
							<br />
							<span className="whitespace-nowrap">
								<span
									aria-hidden="true"
									className="relative -top-[0.08em] mr-1.5 inline-grid h-[0.85em] w-[1.2em] place-items-center
										rounded-full bg-[#007fff] align-middle text-white"
								>
									<IconFolderFill className="size-[0.5em]" />
								</span>
								<span className="landing-underline text-[var(--seed-color-fg-brand)]">이제 다시 보세요</span>
								<Plus />
							</span>
						</h1>
						<p
							className="mt-5 mb-8 max-w-[30ch] text-base leading-relaxed break-keep
								text-[var(--seed-color-fg-neutral-muted)] md:text-lg"
						>
							링크를 보내면 AI가 폴더로 정리하고, 잊기 전에 다시 꺼내 보여드려요
						</p>
						<StartButton />
					</div>

					<div className="flex justify-center py-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
						<Phone className="w-[280px] lg:w-[300px]">
							<LoopVideo
								name="save"
								label="영상 앱에서 링크를 복사해 카카오톡 Reelink 채팅방에 보내면 폴더에 저장되는 모습"
								width={780}
								height={1688}
							/>
						</Phone>
					</div>

					<ul className="grid gap-3 sm:grid-cols-3 md:gap-3.5">
						{STATS.map(({ value, label }, index) => (
							<li
								key={value}
								className={`relative rounded-[20px] p-5 ${
									index === 0
										? 'bg-[#007fff] text-white'
										: 'bg-[var(--seed-color-bg-layer-default)] text-[var(--seed-color-fg-neutral)]'
								}`}
							>
								<span aria-hidden="true" className="absolute top-3 right-4 text-xl text-[#66b0ff]">
									+
								</span>
								<strong className="block text-2xl font-extrabold tracking-[-0.02em] md:text-[28px]">{value}</strong>
								<span className="mt-1.5 block text-sm leading-snug break-keep opacity-80 md:text-[15px]">{label}</span>
							</li>
						))}
					</ul>
				</section>

				<div className="landing-reveal mt-14 text-center text-sm text-[var(--seed-color-fg-neutral-subtle)]">
					어디서 저장한 링크든
					<ul className="mt-5 flex flex-wrap justify-center gap-x-7 gap-y-5 opacity-70 md:gap-x-12">
						{LOGOS.map(({ name, label }) => (
							<li key={name}>
								<Image src={`/landing/logos/${name}.svg`} alt={label} width={26} height={26} />
							</li>
						))}
					</ul>
				</div>

				<section className="pt-24 text-center md:pt-28">
					<h2 className="text-[28px] leading-snug font-extrabold tracking-[-0.03em] break-keep md:text-[40px]">
						보내기만 하면,{' '}
						<span className="landing-underline text-[var(--seed-color-fg-brand)]">나머지는 Reelink가</span>
					</h2>
					<p
						className="mx-auto mt-3.5 max-w-[46ch] text-base leading-relaxed break-keep
							text-[var(--seed-color-fg-neutral-muted)] md:text-lg"
					>
						저장부터 정리, 다시 보기, 알림까지 링크 하나가 지나가는 길을 다 챙겨요
					</p>
					<ul className="mt-11 grid gap-3 text-left min-[380px]:grid-cols-2 md:gap-4 lg:grid-cols-4">
						{FEATURES.map(({ Icon, title, description }, index) => {
							const on = index === 1;
							return (
								<li
									key={title}
									className={`landing-reveal flex min-h-[190px] flex-col rounded-[22px] p-5 md:rounded-[26px] md:px-6
									md:pt-6 md:pb-7 lg:min-h-[230px] ${on ? 'bg-[#007fff] text-white' : 'bg-[var(--app-bg-canvas)]'}`}
								>
									<span
										className={`mb-auto grid size-11 place-items-center rounded-[14px] ${
											on ? 'bg-white/20' : 'bg-[var(--seed-color-bg-layer-default)] text-[var(--seed-color-fg-brand)]'
										}`}
									>
										<Icon width={22} height={22} />
									</span>
									<h3 className="mt-8 text-lg font-extrabold break-keep md:text-xl">{title}</h3>
									<p
										className={`mt-2 text-sm leading-relaxed break-keep md:text-[15px] ${
											on ? 'text-[#dbeaff]' : 'text-[var(--seed-color-fg-neutral-muted)]'
										}`}
									>
										{description}
									</p>
								</li>
							);
						})}
					</ul>
				</section>

				<div className="grid gap-4 pt-4">
					<Showcase
						tone="dark"
						title="폴더 정리는 AI가 해요"
						description="정리하기를 누르면 링크마다 맞는 폴더를 추천해요. 확인하고 옮기기만 하면 돼요."
					>
						<Phone className="w-[260px] md:w-[320px]">
							<LoopVideo name="auto-sort" label="AI가 링크를 분석해 폴더로 옮기는 모습" width={780} height={1688} />
						</Phone>
					</Showcase>
					<Showcase
						tone="brand"
						reverse
						title="쇼츠처럼 넘기며 다시 보기"
						description="안 본 링크가 저장한 이유와 함께 한 장씩 떠요. 넘기면서 보거나 그 자리에서 지워요."
					>
						<Phone className="w-[260px] md:w-[320px]">
							<LoopVideo name="feed" label="리마인드 피드에서 링크 카드를 넘기는 모습" width={780} height={1688} />
						</Phone>
					</Showcase>
					<Showcase
						tone="canvas"
						title="알림은 원하는 때만"
						description="요일과 시각을 고르면, 안 본 링크가 있을 때만 알려줘요"
					>
						<div className="w-full max-w-[400px]">
							<LockScreenIllustration />
						</div>
					</Showcase>
				</div>

				<section className="pt-24 text-center md:pt-28">
					<h2 className="text-[28px] leading-snug font-extrabold tracking-[-0.03em] break-keep md:text-[40px]">
						3분이면 시작해요
					</h2>
					<ol className="relative mt-12 grid gap-10 md:grid-cols-3 md:gap-0">
						<span
							aria-hidden="true"
							className="absolute top-4 right-[16%] left-[16%] hidden border-t-2 border-dashed
								border-[var(--seed-color-stroke-neutral-weak)] md:block"
						/>
						{STEPS.map(({ title, description }, index) => (
							<li key={title} className="landing-reveal relative">
								<span
									className="inline-grid size-8 place-items-center rounded-full bg-[var(--seed-color-fg-neutral)]
										text-sm font-bold text-[var(--seed-color-bg-layer-default)]"
								>
									{index + 1}
								</span>
								<strong className="mt-4 block text-lg">{title}</strong>
								<span className="text-sm text-[var(--seed-color-fg-neutral-subtle)] md:text-[15px]">{description}</span>
							</li>
						))}
					</ol>
				</section>

				<section
					className="landing-reveal relative mt-24 mb-8 overflow-hidden rounded-[28px]
						bg-[linear-gradient(135deg,#0062d1,#007fff_60%,#3d9bff)] px-6 py-16 text-center text-white md:mt-28 md:mb-12
						md:rounded-[36px] md:py-20"
				>
					<Pill className="-bottom-12 -left-10 w-[220px] text-white/15" transform="rotate(-18 100 50)" />
					<Pill
						className="bottom-6 left-[150px] hidden w-[110px] text-[#9fd0ff]/55 md:block"
						transform="rotate(-18 100 50)"
					/>
					<Pill className="-top-8 -right-8 w-[260px] text-white/15" transform="rotate(-18 100 50)" />
					<Pill
						className="right-[120px] bottom-7 hidden w-[100px] text-[#c0e0ff]/50 md:block"
						transform="rotate(-18 100 50)"
					/>
					<h2 className="relative text-[28px] leading-snug font-extrabold tracking-[-0.03em] break-keep md:text-[40px]">
						쌓아두기만 하던 링크,
						<br />
						이제 다시 보세요
					</h2>
					<div className="relative mt-8">
						<StartButton inverted />
					</div>
				</section>

				<footer className="pb-4 text-sm md:pb-6">
					<div className="flex items-center justify-between gap-4 py-6 md:py-7">
						<div className="flex items-center gap-2 text-xl">
							<ReelinkSymbol size={26} />
							<ReelinkWordmark />
						</div>
						<a href="mailto:rreelink@gmail.com" className="flex items-center gap-2 font-semibold">
							문의하기
							<span
								className="grid size-5 place-items-center rounded-full bg-[var(--seed-color-fg-neutral)]
									text-[var(--seed-color-bg-layer-default)]"
							>
								<IconArrowUpRightLine width={12} height={12} />
							</span>
						</a>
					</div>
					<div
						className="flex items-center justify-between gap-4 border-t border-[var(--seed-color-stroke-neutral-weak)]
							py-5 text-[var(--seed-color-fg-neutral-muted)] md:py-6"
					>
						<p>© 2026 Reelink</p>
						<Link href={ROUTES.PRIVACY} className="text-[var(--seed-color-fg-neutral)] underline underline-offset-4">
							개인정보 처리방침
						</Link>
					</div>
				</footer>
			</div>
		</div>
	);
}
