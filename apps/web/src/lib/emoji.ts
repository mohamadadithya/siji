// Whether a message is nothing but emoji, so the chat can show it large and without a bubble.
// Digits count as emoji parts in Unicode, hence the check for a real picture as well.
export const isEmoji = (text: string) =>
  /^[\p{Extended_Pictographic}\p{Emoji_Component}\s]+$/u.test(text) &&
  /\p{Extended_Pictographic}/u.test(text) &&
  !/[0-9#*]/.test(text);
