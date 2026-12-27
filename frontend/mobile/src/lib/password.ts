/** The server accepts anything, even an empty password, so the rule lives here. */
export const MIN_PASSWORD = 8;
export const isLongEnough = (password: string) => password.trim().length >= MIN_PASSWORD;
