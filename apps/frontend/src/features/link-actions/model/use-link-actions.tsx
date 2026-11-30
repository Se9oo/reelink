'use client';

import { overlay } from 'overlay-kit';
import { Snackbar, useSnackbarAdapter } from 'seed-design/ui/snackbar';

import { EditLinkDialog } from '@/features/link-actions/ui/edit-link-dialog';
import { RemindLinkDialog } from '@/features/link-actions/ui/remind-link-dialog';

import { FolderPickerDialog } from '@/entities/folder/ui/folder-picker-dialog';
import { useDeleteLink } from '@/entities/link/api/delete-link';
import { useMoveLink } from '@/entities/link/api/move-link';
import { usePinLink } from '@/entities/link/api/pin-link';
import { useRestoreLink } from '@/entities/link/api/restore-link';
import { useSetRemindAt } from '@/entities/link/api/set-remind-at';
import { useUnviewLink } from '@/entities/link/api/unview-link';
import { useUpdateLink } from '@/entities/link/api/update-link';
import { useViewLink } from '@/entities/link/api/view-link';
import { Link } from '@/entities/link/model/types';

import { formatRemindAt } from '@/shared/lib/format-remind-at';

interface UpdatedCallback {
	onUpdated?: (link: Link) => void;
}

export function useLinkActions() {
	const deleteLink = useDeleteLink();
	const moveLink = useMoveLink();
	const updateLink = useUpdateLink();
	const pinLink = usePinLink();
	const setRemindAt = useSetRemindAt();
	const restoreLink = useRestoreLink();
	const viewLink = useViewLink();
	const unviewLink = useUnviewLink();
	const snackbar = useSnackbarAdapter();

	function showFailure(message: string) {
		snackbar.create({ render: () => <Snackbar variant="critical" message={message} /> });
	}

	function onDelete(link: Link, callbacks: { onFailed?: () => void; onRestored?: () => void } = {}) {
		deleteLink.mutate(link.id, {
			onSuccess: () => {
				snackbar.create({
					render: () => (
						<Snackbar
							message="링크를 삭제했어요"
							actionLabel="실행 취소"
							onAction={() =>
								restoreLink.mutate(link.id, {
									onSuccess: callbacks.onRestored,
									onError: () => showFailure('되돌리지 못했어요'),
								})
							}
						/>
					),
				});
			},
			onError: () => {
				callbacks.onFailed?.();
				showFailure('링크를 삭제하지 못했어요');
			},
		});
	}

	function moveTo(link: Link, folderId: string, { onUpdated }: UpdatedCallback) {
		moveLink.mutate(
			{ linkId: link.id, folderId },
			{
				onSuccess: (moved) => {
					onUpdated?.(moved);
					snackbar.create({
						render: () => (
							<Snackbar
								message="링크를 옮겼어요"
								actionLabel="실행 취소"
								onAction={() =>
									moveLink.mutate(
										{ linkId: link.id, folderId: link.folderId },
										{
											onSuccess: (restored) => {
												onUpdated?.(restored);

												if (link.pinnedAt) {
													pinLink.mutate(
														{ linkId: link.id, pinned: true },
														{ onSuccess: (repinned) => onUpdated?.(repinned) },
													);
												}
											},
											onError: () => showFailure('되돌리지 못했어요'),
										},
									)
								}
							/>
						),
					});
				},
				onError: () => showFailure('링크를 옮기지 못했어요'),
			},
		);
	}

	function onMove(link: Link, callbacks: UpdatedCallback = {}) {
		overlay.open(({ isOpen, close }) => (
			<FolderPickerDialog
				open={isOpen}
				onOpenChange={(open) => !open && close()}
				disabledId={link.folderId}
				onConfirm={(folderId) => moveTo(link, folderId, callbacks)}
			/>
		));
	}

	function onEdit(link: Link, { onUpdated }: UpdatedCallback = {}) {
		overlay.open(({ isOpen, close }) => (
			<EditLinkDialog
				open={isOpen}
				onOpenChange={(open) => !open && close()}
				link={link}
				onSave={(values) =>
					updateLink.mutate(
						{ linkId: link.id, ...values },
						{
							onSuccess: (updated) => {
								onUpdated?.(updated);
								snackbar.create({ render: () => <Snackbar message="링크를 수정했어요" /> });
							},
							onError: () => showFailure('링크를 수정하지 못했어요'),
						},
					)
				}
			/>
		));
	}

	function onRemind(link: Link, { onUpdated }: UpdatedCallback = {}) {
		overlay.open(({ isOpen, close }) => (
			<RemindLinkDialog
				open={isOpen}
				onOpenChange={(open) => !open && close()}
				link={link}
				onSave={(remindAt) =>
					setRemindAt.mutate(
						{ linkId: link.id, remindAt },
						{
							onSuccess: (updated) => {
								onUpdated?.(updated);
								snackbar.create({ render: () => <Snackbar message={`${formatRemindAt(remindAt)}에 알려드릴게요`} /> });
							},
							onError: () => showFailure('알림 시각을 저장하지 못했어요'),
						},
					)
				}
			/>
		));
	}

	function onClearRemind(link: Link, { onUpdated }: UpdatedCallback = {}) {
		const previous = link.remindAt;

		if (!previous) {
			return;
		}

		setRemindAt.mutate(
			{ linkId: link.id, remindAt: null },
			{
				onSuccess: (cleared) => {
					onUpdated?.(cleared);
					snackbar.create({
						render: () => (
							<Snackbar
								message="알림을 해제했어요"
								actionLabel="실행 취소"
								onAction={() =>
									setRemindAt.mutate(
										{ linkId: link.id, remindAt: new Date(previous) },
										{ onSuccess: (restored) => onUpdated?.(restored), onError: () => showFailure('되돌리지 못했어요') },
									)
								}
							/>
						),
					});
				},
				onError: () => showFailure('알림을 해제하지 못했어요'),
			},
		);
	}

	function onTogglePin(link: Link) {
		pinLink.mutate(
			{ linkId: link.id, pinned: link.pinnedAt === null },
			{ onError: () => showFailure('고정 상태를 바꾸지 못했어요') },
		);
	}

	function onToggleViewed(
		link: Link,
		{ viewed = link.status === 'viewed', onFailed }: { viewed?: boolean; onFailed?: () => void } = {},
	) {
		const toggle = viewed ? unviewLink : viewLink;

		toggle.mutate(link.id, {
			onError: () => {
				onFailed?.();
				showFailure('봤어요 상태를 바꾸지 못했어요');
			},
		});
	}

	function onCopy(link: Link) {
		navigator.clipboard.writeText(link.url).then(
			() => snackbar.create({ render: () => <Snackbar message="링크를 복사했어요" /> }),
			() => showFailure('링크를 복사하지 못했어요'),
		);
	}

	return { onDelete, onMove, onEdit, onTogglePin, onCopy, onRemind, onClearRemind, onToggleViewed };
}
