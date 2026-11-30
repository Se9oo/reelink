import { useMutation, useQueryClient } from '@tanstack/react-query';

import { notificationKeys } from '@/entities/notification/api/notification-keys';
import { NotificationSettings } from '@/entities/notification/model/types';

import { apiClient } from '@/shared/api/client';

type ReminderSchedule = Partial<Pick<NotificationSettings, 'reminderDays' | 'reminderHour'>>;

const mutationKey = ['reminder-schedule'];

function updateReminderSchedule(schedule: ReminderSchedule) {
	return apiClient.patch('notifications/settings', { json: schedule }).json<NotificationSettings>();
}

export function useUpdateReminderSchedule() {
	const queryClient = useQueryClient();
	const isLastMutation = () => queryClient.isMutating({ mutationKey }) === 1;

	return useMutation({
		mutationKey,
		scope: { id: 'reminder-schedule' },
		mutationFn: updateReminderSchedule,
		onMutate: async (schedule) => {
			await queryClient.cancelQueries({ queryKey: notificationKeys.settings });
			const previous = queryClient.getQueryData<NotificationSettings>(notificationKeys.settings);

			if (previous) {
				queryClient.setQueryData(notificationKeys.settings, { ...previous, ...schedule });
			}

			return { previous };
		},
		onError: (_error, _schedule, context) => {
			if (!isLastMutation()) {
				return;
			}

			if (context?.previous) {
				queryClient.setQueryData(notificationKeys.settings, context.previous);
			}

			queryClient.invalidateQueries({ queryKey: notificationKeys.settings });
		},
		onSuccess: (settings) => {
			if (isLastMutation()) {
				queryClient.setQueryData(notificationKeys.settings, settings);
			}
		},
	});
}
