export interface NotificationSettings {
	notificationMethod: 'kakao' | 'slack' | 'pwa' | 'manual';
	kakaoStatus: 'active' | 'revoked' | null;
	pushSubscriptionCount: number;
	reminderDays: number[];
	reminderHour: number;
}
