import { AXE, type ItemId, STICK } from "../inventory/Inventory.js";

/** Things to carry: the prompt's picture and the words of its one spoken line. */
export const QUEST_ITEMS = {
  present: { glyph: "🎁", name: "A present" },
  flowers: { glyph: "💐", name: "Flowers" },
  letter: { glyph: "✉️", name: "A letter" },
  bread: { glyph: "🍞", name: "Bread" },
  "ice-cream": { glyph: "🍦", name: "Ice cream" },
  medicine: { glyph: "💊", name: "Medicine" },
  book: { glyph: "📕", name: "A book" },
  hat: { glyph: "⛑️", name: "A hat" },
  wrench: { glyph: "🔧", name: "A wrench" },
  ladder: { glyph: "🪜", name: "A ladder" },
  apple: { glyph: "🍎", name: "An apple" },
  hand: { glyph: "🖐️", name: "A high five" },
  "watering-can": { glyph: "💧", name: "A watering can" },
  flower: { glyph: "🌷", name: "A flower" },
  branch: { glyph: "🪵", name: "A branch" },
  litter: { glyph: "🗑️", name: "Litter" },
  cake: { glyph: "🎂", name: "A cake" },
  friend: { glyph: "🧒", name: "A friend" },
  picnic: { glyph: "🧺", name: "A picnic" },
  sapling: { name: "A sapling" },
  "young-tree": { name: "A young tree" },
  taper: { name: "A taper" },
  lantern: { name: "A lantern" },
  "lit-lantern": { name: "A lit lantern" },
  "torn-teddy": { name: "A torn teddy" },
  "bandaged-teddy": { name: "A bandaged teddy" },
  clinic: { name: "A clinic" },
  letters: { name: "Letters" },
  "mailbox-flag": { name: "A raised mailbox flag" },
  suitcase: { name: "A suitcase" },
  train: { name: "A train" },
  firewood: { name: "Firewood" },
  "fire-circle": { name: "A fire circle" },
  "lit-fire-circle": { name: "A lit campfire" },
  "treasure-map": { name: "A treasure map" },
  "sand-x": { name: "An X in the sand" },
  "dug-shell": { name: "A shell in a dig hole" },
  "dug-bottle": { name: "A bottle in a dig hole" },
  "dug-chest": { name: "An open treasure chest" },
  "beach-ball": { name: "A beach ball" },
  "red-tulip": { name: "A red tulip" },
  "yellow-daisy": { name: "A yellow daisy" },
  "blue-bell": { name: "A blue bellflower" },
  "potted-red-tulip": { name: "A potted red tulip" },
  "potted-yellow-daisy": { name: "A potted yellow daisy" },
  "potted-blue-bell": { name: "A potted blue bellflower" },
  hen: { name: "A hen" },
  "hen-pen": { name: "A hen pen" },
} as const;
export type QuestItem = keyof typeof QUEST_ITEMS;
export const isQuestItem = (picture: string): picture is QuestItem => picture in QUEST_ITEMS;

/** Hotbar tools a `use` step can ask for; every player carries them. */
export const QUEST_TOOLS = {
  axe: { item: AXE, glyph: "🪓" },
  stick: { item: STICK, glyph: "🏒" },
} as const satisfies Record<string, { item: ItemId; glyph: string }>;
export type QuestTool = keyof typeof QUEST_TOOLS;
