// Every visible text of the app. Error sentences are in core/src/messages.ts.
export const en = {
	appName: 'MoneyTracker',

	common: {
		retry: 'Try again',
		close: 'Close',
		loading: 'Loading',
		cancel: 'Cancel',
		delete: 'Delete',
		save: 'Save',
		saved: 'Saved',
		deleted: 'Deleted',
		today: 'Today',
		yesterday: 'Yesterday',
		rateWarning: 'Some exchange rates are not up to date, so totals may be slightly off.'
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

	server: {
		title: 'Your server',
		text: 'MoneyTracker keeps your data on your own server. Enter its address to connect.',
		address: 'Server address',
		hint: 'For example server.your-network.ts.net',
		required: 'Enter the address of your server.',
		invalid: "This address isn't valid.",
		insecure: 'This address is not encrypted. Use one that starts with https://.',
		vpn: 'If you reach your server through Tailscale or another VPN, check that it is on.',
		changeNote: 'Connecting to another server logs you out of this one.',
		connect: 'Connect',
		change: 'Change server'
	},

	home: {
		balance: 'Balance',
		currency: 'Currency of this screen',
		income: 'Income',
		expenses: 'Expenses',
		previousMonth: 'Previous month',
		nextMonth: 'Next month',
		topExpenses: 'Top expenses',
		byCategory: 'By category',
		spending: 'Spending during the month',
		chartDay: 'Day of the month',
		recent: 'Recent',
		seeAll: 'See all',
		emptyTitle: 'Nothing here yet',
		empty: (month: string) => `There are no transactions in ${month}.`
	},

	transactions: {
		title: 'Transactions',
		emptyTitle: 'No transactions yet',
		empty: 'Record your first income or expense.',
		add: 'Add transaction',
		loadingMore: 'Loading more',
		day: 'Day'
	},

	setup: {
		title: 'Setup',
		step: (step: number, count: number) => `Step ${step} of ${count}`,
		currencyTitle: 'Your main currency',
		currencyText: 'Totals are shown in this currency. You can add others later in Settings.',
		next: 'Continue',
		categoriesTitle: 'Your categories',
		categoriesText: 'They tell you where your money goes.',
		skip: 'Skip for now',

		types: { expense: 'Expenses', income: 'Income' },
		subcategoriesOf: (name: string) => `Subcategories of ${name}`,
		own: { expense: 'Another expense category', income: 'Another income category' },
		addOwn: { expense: 'Add expense category', income: 'Add income category' },
		changeLater: 'You can change them at any time in Settings.',
		chooseOne: 'Choose at least one category.',
		saveCategories: 'Save categories',

		emptyYear: (year: number) => `There are no categories for ${year} yet.`,
		emptyYearText: 'Every year has its own, so changing them never touches the past.',
		copyFrom: (year: number) => `Copy from ${year}`,
		startFresh: 'Start fresh',
		homeText: 'You need them to record transactions.',
		homeAction: 'Set up categories',

		/** common: chosen from the start. */
		suggestions: {
			expense: [
				{ name: 'Food', common: true, secondaries: ['Groceries', 'Restaurant', 'Bar'] },
				{ name: 'Home', common: true, secondaries: ['Rent', 'Bills'] },
				{ name: 'Transport', common: true, secondaries: ['Fuel', 'Public transport'] },
				{ name: 'Health', common: true, secondaries: [] },
				{ name: 'Leisure', common: true, secondaries: [] },
				{ name: 'Shopping', common: false, secondaries: ['Clothes', 'Electronics'] },
				{ name: 'Travel', common: false, secondaries: [] },
				{ name: 'Education', common: false, secondaries: [] },
				{ name: 'Gifts', common: false, secondaries: [] }
			],
			income: [
				{ name: 'Salary', common: true, secondaries: [] },
				{ name: 'Gifts received', common: false, secondaries: [] },
				{ name: 'Other income', common: false, secondaries: [] }
			]
		} satisfies Record<string, { name: string; common: boolean; secondaries: string[] }[]>
	},

	categories: {
		title: 'Categories',
		yearNote: (year: number) => `These are the categories of ${year}. Every year has its own.`,
		none: {
			expense: 'There are no expense categories yet.',
			income: 'There are no income categories yet.'
		},
		add: 'Add category',
		addTo: { expense: 'New expense category', income: 'New income category' },
		addSub: 'Add subcategory',
		addSubTo: (name: string) => `New subcategory of ${name}`,
		new: 'Add',
		edit: 'Edit category',
		editSub: 'Edit subcategory',
		editName: (name: string) => `Edit ${name}`,
		renameHint: 'The new name also appears on its transactions.',
		deleteText: (name: string) => `Delete "${name}"? It can't be recovered.`,
		deleteChildrenFirst: 'To delete this category, delete its subcategories first.',
		problems: {
			empty: 'Enter a name.',
			duplicate: 'A category with this name already exists.'
		}
	},

	period: {
		label: 'Period',
		kinds: { all: 'All', month: 'Month', year: 'Year', custom: 'Custom' },
		chooseMonth: 'Choose a month',
		month: 'Month',
		year: 'Year',
		previousYear: 'Previous year',
		nextYear: 'Next year',
		from: 'From',
		to: 'To',
		invalid: 'Enter two dates, the first one not after the second.'
	},

	filters: {
		title: 'Filters',
		search: 'Search name or notes',
		allTypes: 'All',
		allCategories: 'All categories',
		allSubcategories: 'All subcategories',
		currency: 'Show amounts in',
		originalCurrency: 'Their original currency',
		inCurrency: (code: string) => `In ${code}`,
		typeFirst: 'To filter by category, choose Expense or Income first.',
		apply: 'Show transactions',
		clear: 'Clear filters',
		remove: (name: string) => `Remove filter: ${name}`,
		noneTitle: 'No matching transactions',
		none: 'Try another search or fewer filters.'
	},

	form: {
		newExpense: 'New expense',
		newIncome: 'New income',
		editExpense: 'Edit expense',
		editIncome: 'Edit income',
		type: 'Type',
		types: { expense: 'Expense', income: 'Income' },
		amount: 'Amount',
		amountInvalid: 'Enter an amount above 0, for example 12.50.',
		currency: 'Currency',
		category: 'Category',
		categoryOf: (year: number) => `Category (${year})`,
		categoryRequired: 'Choose a category.',
		categoryMissing: (name: string, year: number) =>
			`"${name}" doesn't exist in ${year}. Choose another category.`,
		subcategoryMissing: (name: string, year: number) =>
			`The subcategory "${name}" doesn't exist in ${year}.`,
		subcategory: 'Subcategory',
		noSubcategory: 'None',
		name: 'Name',
		date: 'Date',
		dateInvalid: 'Enter a valid date.',
		notes: 'Notes',
		optional: 'Optional',
		deleteTitle: 'Delete this transaction?',
		deleteText: "It can't be recovered."
	},

	settings: {
		title: 'Settings',
		categoriesText: 'Add, rename and delete, year by year',
		currencies: 'Currencies',
		mainCurrency: 'Main currency',
		otherCurrencies: 'Other currencies',
		addCurrency: 'Add a currency',
		chooseCurrency: 'Choose…',
		add: 'Add',
		removeCurrency: (code: string) => `Remove ${code}`,
		removeCurrencyNote: 'Removing a currency keeps the transactions that use it.',
		numberFormat: 'Number format',
		account: 'Account',
		loggedInAs: (username: string) => `Logged in as ${username}`,
		logout: 'Log out',
		changeUsername: 'Change username',
		newUsername: 'New username',
		changePassword: 'Change password',
		currentPassword: 'Current password',
		newPassword: 'New password',
		deleteAccount: 'Delete account',
		deleteAccountText:
			"All your transactions, categories and settings will be deleted. They can't be recovered.",
		deleteEverything: 'Delete everything',
		theme: 'Theme',
		themes: { system: 'System', light: 'Light', dark: 'Dark' },
		listView: 'Transaction list',
		listViews: { cards: 'Cards', table: 'Table' },
		listViewHint: 'Saved on this device only.'
	},

	errors: {
		notFoundTitle: 'Page not found',
		notFound: "This page doesn't exist.",
		goHome: 'Go to Home',
		title: 'Something is not working'
	},

	// Temporary: replaced as the screens are built.
	reports: {
		total: {
			expense: (period: string) => `Spent in ${period}`,
			income: (period: string) => `Earned in ${period}`
		},
		chartCategory: 'Shown in the chart',
		allCategories: 'All categories',
		subcategory: (primary: string, secondary: string) => `${primary} · ${secondary}`,
		compareWith: 'Compare with',
		nothing: 'Nothing',
		view: 'Period',
		views: { year: 'One year', years: 'All years' },
		from: 'From',
		to: 'To',
		years: (from: number, to: number) => (from === to ? String(from) : `${from}–${to}`),
		openYear: 'Open a year',
		yearHint: 'Tap a year to see its months.',
		notOver: (year: number) => `${year} is not over yet.`,
		never: {
			expense: 'There are no expenses yet.',
			income: 'There is no income yet.'
		},
		chooseMonth: 'Choose a month',
		monthHint: 'Tap a month to see only its categories.',
		wholeYear: (year: number) => `Show all of ${year}`,
		noSubcategory: 'No subcategory',
		seeTransactions: 'See transactions',
		empty: {
			expense: (period: string) => `There are no expenses in ${period}.`,
			income: (period: string) => `There is no income in ${period}.`
		}
	}
};

export type Texts = typeof en;
