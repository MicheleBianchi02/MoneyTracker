/**
 * Grows whenever categories change, so that a form that is open in the side panel meanwhile
 * offers the new ones.
 */
export const categoryChanges = $state({ count: 0 });
