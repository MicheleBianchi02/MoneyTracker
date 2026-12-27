// Every visible text of the app. Error sentences are in core/src/messages.ts.
export const en = {
	appName: 'MoneyTracker',

	common: {
		retry: 'Try again',
		close: 'Close',
		loading: 'Loading'
	},

	nav: {
		label: 'Main',
		home: 'Home',
		transactions: 'Transactions',
		add: 'Add transaction',
		reports: 'Reports',
		settings: 'Settings'
	},

	auth: {
		username: 'Username',
		password: 'Password',
		showPassword: 'Show password',
		hidePassword: 'Hide password',
		usernameRequired: 'Enter your username.',
		passwordRequired: 'Enter your password.',
		sessionExpired: 'Your session has expired. Please log in again.',

		loginTitle: 'Welcome back',
		login: 'Log in',
		noAccount: 'New here?',
		goToSignup: 'Create an account',

		signupTitle: 'Create your account',
		signup: 'Create account',
		newUsernameRequired: 'Choose a username.',
		passwordHint: (length: number) =>
			`At least ${length} characters. It can't be recovered, so choose one you will remember.`,
		passwordTooShort: (length: number) => `Use at least ${length} characters.`,
		haveAccount: 'Already have an account?',
		goToLogin: 'Log in'
	},

	home: {
		balance: 'Balance',
		income: 'Income',
		expenses: 'Expenses'
	},

	settings: {
		title: 'Settings',
		account: 'Account',
		loggedInAs: (username: string) => `Logged in as ${username}`,
		logout: 'Log out',
		theme: 'Theme',
		themes: { system: 'System', light: 'Light', dark: 'Dark' }
	},

	errors: {
		notFoundTitle: 'Page not found',
		notFound: "This page doesn't exist.",
		goHome: 'Go to Home',
		title: 'Something is not working'
	},

	// Temporary: replaced as the screens are built.
	comingSoon: {
		title: 'Coming soon',
		newTransaction: 'New transaction',
		transactions: 'Your transactions will appear here.',
		reports: 'Charts by month and category will appear here.',
		add: 'The form to record income and expenses will be here.'
	}
};

export type Texts = typeof en;
