// Whether the game is at the night market, the look of the version for adults. App.svelte sets it;
// the cards and characters read it, and the rest follows the `night` class on the page.
export const theme = $state({ night: false });
