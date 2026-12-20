// The one list of tabs; the native and Quick view layouts both map over it.
export const tabs = [
  { name: "index", title: "Lounge", sf: { default: "sofa", selected: "sofa.fill" }, md: "chair", web: "chair" },
  { name: "music", title: "Music", sf: { default: "music.note", selected: "music.note" }, md: "music_note", web: "music_note" },
  { name: "diary", title: "Diary", sf: { default: "book", selected: "book.fill" }, md: "menu_book", web: "menu_book" },
  { name: "games", title: "Games", sf: { default: "gamecontroller", selected: "gamecontroller.fill" }, md: "sports_esports", web: "sports_esports" },
] as const;

export const accent = "#a78bfa";
export const accentTint = "#2b2470";
