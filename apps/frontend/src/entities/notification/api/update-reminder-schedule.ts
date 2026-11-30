import { useMutation, useQueryClient } from '@tanstack/react-query';

import { notificationKeys } from '@/entities/notification/api/notification-keys';
import { NotificationSettings } from '@/entities/notification/model/types';

import { apiClient } from '@/shared/api/client';

type ReminderSchedule = Partial<Pick<NotificationSettings, 'reminderDays' | 'reminderHour'>>;

function updateReminderSchedule(schedule: ReminderSchedule) {
	return apiClient.patch('notifications/settings', { json: schedule }).json<NotificationSettings>();
}

export function useUpdateReminderSchedule() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: updateReminderSchedule,
		onMutate: (schedule) => {
			const previous = queryClient.getQueryData<NotificationSettings>(notificationKeys.settings);

			if (previous) {
				queryClient.setQueryData(notificationKeys.settings, { ...previous, ...schedule });
			}

			return { previous };
		},
		onError: (_error, _schedule, context) => {
			if (context?.previous) {
				queryClient.setQueryData(notificationKeys.settings, context.previous);
			}
		},
		onSuccess: (settings) => {
			queryClient.setQueryData(notificationKeys.settings, settings);
		},
	});
}
