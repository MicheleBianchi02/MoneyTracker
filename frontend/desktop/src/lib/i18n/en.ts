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
		dashboard: 'Dashboard',
		transactions: 'Transactions',
		reports: 'Reports',
		categories: 'Categories',
		settings: 'Settings',
		add: 'New transaction',
		logout: 'Log out',
		quit: 'Quit',
		shortcuts: 'Keyboard shortcuts'
	},

	quit: {
		title: 'Quit MoneyTracker?',
		text: 'The program stops running in the background. Your data stays on this computer.',
		failed: "MoneyTracker couldn't be closed. Please try again.",
		closedTitle: 'MoneyTracker is closed',
		closed: 'You can close this tab. To use the app again, start MoneyTracker.'
	},

	shortcuts: {
		add: 'New transaction',
		search: 'Search the transactions',
		month: 'Previous or next month on the dashboard',
		move: 'Move between transactions',
		edit: 'Edit the selected transaction',
		delete: 'Delete the selected transaction',
		saveAndNew: 'Save and start a new transaction',
		close: 'Close the panel or the dialog',
		help: 'Show this list'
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

	dashboard: {
		balance: 'Balance',
		trend: (what: string, from: string, to: string) => `${what} of each month, ${from} to ${to}`,
		currency: 'Currency of this screen',
		income: 'Income',
		expenses: 'Expenses',
		previousMonth: 'Previous month',
		nextMonth: 'Next month',
		chooseMonth: 'Choose a month',
		thisMonth: 'This month',
		/** Compared with the same days, so half a month is never compared with a whole one. */
		than: (period: string) => `than ${period}`,
		same: (period: string) => `the same as ${period}`,
		nothingBefore: (period: string) => `Nothing in ${period}`,
		spending: 'Spending during the month',
		chartDay: 'Day of the month',
		byCategory: 'Where the money went',
		noExpenses: (month: string) => `There are no expenses in ${month}.`,
		recent: 'Latest transactions',
		biggest: 'Biggest expenses',
		seeAll: 'See all',
		seeReport: 'See report',
		emptyTitle: 'Nothing here yet',
		empty: (month: string) => `There are no transactions in ${month}.`
	},

	transactions: {
		title: 'Transactions',
		emptyTitle: 'No transactions yet',
		empty: 'Record your first income or expense.',
		add: 'New transaction',
		showYear: (year: number) => `Show ${year}`,
		loadingYear: (year: number) => `Loading ${year}`,
		end: 'There is nothing older.',
		count: (count: number) => (count === 1 ? '1 transaction' : `${count} transactions`),
		day: 'Day',
		monthTotals: (code: string) => `Totals in ${code}`,
		sortBy: (column: string) => `Sort by ${column}`,
		deleteTitle: 'Delete this transaction?',
		deleteText: (name: string, amount: string) => `${name}, ${amount}. It can't be recovered.`
	},

	setup: {
		title: 'Setup',
		preparing: 'Preparing the currencies…',
		preparingText: 'This happens only the first time and takes a few seconds.',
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
		changeLater: 'You can change them at any time in Categories.',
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
		rename: (name: string) => `Rename ${name}`,
		delete: (name: string) => `Delete ${name}`,
		deleteTitle: 'Delete this category?',
		addSubOf: (name: string) => `Add a subcategory to ${name}`,
		newName: 'New name',
		count: (count: number) => (count === 1 ? '1 category' : `${count} categories`),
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
		any: 'Any period',
		kinds: { all: 'Any', month: 'Month', year: 'Year', custom: 'Dates' },
		anyText: 'Starts with this year. Older years follow at the end of the list.',
		chooseMonth: 'Choose a month',
		month: 'Month',
		year: 'Year',
		previousYear: 'Previous year',
		nextYear: 'Next year',
		from: 'From',
		to: 'To',
		apply: 'Apply',
		invalid: 'Enter two dates, the first one not after the second.'
	},

	filters: {
		search: 'Search name or notes',
		allTypes: 'Expenses and income',
		allCategories: 'All categories',
		allSubcategories: 'All subcategories',
		currency: 'Show amounts in',
		originalCurrency: 'Original currencies',
		inCurrency: (code: string) => `In ${code}`,
		typeFirst: 'Choose expenses or income first',
		clear: 'Clear filters',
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
		saveAndNew: 'Save & new',
		discardTitle: 'Discard what you typed?',
		discardText: 'The transaction in the side panel is not saved yet.',
		discard: 'Discard',
		keepEditing: 'Keep editing'
	},

	settings: {
		title: 'Settings',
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
		appearance: 'Appearance',
		fontSize: 'Text size',
		smaller: 'Smaller text',
		larger: 'Larger text',
		listView: 'Transaction list',
		listViews: { cards: 'Daily cards', tables: 'Monthly tables' },
		listViewHints: {
			cards: 'One card for each day, month by month.',
			tables: 'One table for each month, which you can sort by any column.'
		},
		listViewNote: 'Saved on this computer only.'
	},

	errors: {
		notFoundTitle: 'Page not found',
		notFound: "This page doesn't exist.",
		goHome: 'Go to the dashboard',
		title: 'Something is not working',
		appClosed: 'MoneyTracker is not running any more. Start it again, then try again here.'
	},

	reports: {
		title: 'Reports',
		types: { expense: 'Expenses', income: 'Income', both: 'Both' },
		view: 'Columns',
		views: { months: 'Months', years: 'Years' },
		total: {
			expense: (period: string) => `Spent in ${period}`,
			income: (period: string) => `Earned in ${period}`,
			both: (period: string) => `Left in ${period}`
		},
		left: 'Left',
		allCategories: 'All categories',
		other: 'Other',
		subcategory: (primary: string, secondary: string) => `${primary} · ${secondary}`,
		noSubcategory: 'No subcategory',
		showOnly: (name: string) => `Show only ${name} in the chart`,
		showAll: 'Show all categories',
		compareWith: 'Compare with',
		nothing: 'Nothing',
		years: (from: number, to: number) => (from === to ? String(from) : `${from}–${to}`),
		notOver: (year: number) => `${year} is not over yet.`,
		chooseMonth: 'Choose a month',
		openYear: 'Open a year',
		monthHint: 'Click a month to see only its categories.',
		yearHint: 'Click a year to see its months.',
		wholeYear: (year: number) => `Show all of ${year}`,
		shares: 'Shares',
		sharesOf: (period: string) => `Categories in ${period}`,
		change: {
			more: (amount: string, period: string) => `${amount} more than ${period}`,
			less: (amount: string, period: string) => `${amount} less than ${period}`
		},
		calendar: { expense: 'Spending day by day', income: 'Income day by day' },
		calendarLow: 'Less',
		calendarHigh: 'More',
		calendarNote: (day: string, amount: string) => `Highest day: ${day}, ${amount}.`,
		lines: { expense: 'Spending year against year', income: 'Income year against year' },
		linesMonth: 'Month of the year',
		tables: { expense: 'Expenses by category', income: 'Income by category' },
		category: 'Category',
		totalColumn: 'Total',
		average: 'Average',
		averageNote: {
			current: 'The average counts the months up to this one.',
			months: 'The average counts all twelve months.',
			years: 'The average counts all the years shown.'
		},
		showSubcategories: 'Subcategories',
		hideEmpty: 'Hide categories without amounts',
		open: (name: string) => `Show the subcategories of ${name}`,
		seeTransactions: (name: string, period: string) => `See the transactions of ${name}, ${period}`,
		empty: {
			expense: (period: string) => `There are no expenses in ${period}.`,
			income: (period: string) => `There is no income in ${period}.`,
			both: (period: string) => `There are no transactions in ${period}.`
		},
		never: 'There are no transactions yet.'
	}
};

export type Texts = typeof en;
