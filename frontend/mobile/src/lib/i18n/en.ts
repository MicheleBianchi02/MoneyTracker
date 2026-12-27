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
		noCategories: (year: number) => `There are no categories for ${year} yet.`,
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
		account: 'Account',
		loggedInAs: (username: string) => `Logged in as ${username}`,
		logout: 'Log out',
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
	comingSoon: {
		title: 'Coming soon',
		reports: 'Charts by month and category will appear here.'
	}
};

export type Texts = typeof en;
