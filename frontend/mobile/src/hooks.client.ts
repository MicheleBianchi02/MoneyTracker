import { dev } from '$app/env';
import { errorMessage } from '@moneytracker/core';
import type { HandleClientError } from '@sveltejs/kit/hooks';

/** Errors thrown while loading a page, turned into a sentence for +error.svelte. */
export const handleError: HandleClientError = ({ error }) => {
	if (dev) console.error(error);
	return { message: errorMessage(error) };
};
