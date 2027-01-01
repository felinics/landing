/** The same four bots as the interactive demo. Avatars live in `public/demo/bots`. */
export const botKeys = ["memoh", "research", "developer", "studio"] as const;
export type BotKey = (typeof botKeys)[number];
export const botAvatar = (bot: BotKey) => `/demo/bots/${bot}.svg`;
