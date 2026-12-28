const DURATION = 3000;

let message = $state('');
let timer: ReturnType<typeof setTimeout> | undefined;

export const toast = {
	get message() {
		return message;
	},
	show(text: string) {
		clearTimeout(timer);
		message = text;
		timer = setTimeout(() => (message = ''), DURATION);
	}
};
