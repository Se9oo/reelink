import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { LandingScreen } from '@/views/landing/ui/landing-screen';

import { ROUTES } from '@/shared/config/routes';

export default async function Home() {
	if ((await cookies()).has('has_session')) {
		redirect(ROUTES.HOME);
	}

	return <LandingScreen />;
}
