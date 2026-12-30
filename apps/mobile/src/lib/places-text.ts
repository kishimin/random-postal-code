import { NOTE_LIMIT } from "./favorites";
import type { StorageProblem } from "./storage-problem";

/**
 * The Japanese copy of what Issue #191 added: favorites, the choice of area
 * and the prefecture collection. The Web client has none of them, so unlike
 * generatorText nothing here follows it.
 */
export const placesText = {
  favoritesTitle: "お気に入り",
  favoritesLabel: "お気に入りの一覧",
  favoritesEmpty:
    "まだお気に入りはありません。気に入った結果の「お気に入りに追加」を押すと、ここに残ります。",
  favoriteLabel: (displayed: string) => `お気に入り ${displayed}`,
  add: "お気に入りに追加",
  addLabel: (displayed: string) => `郵便番号 ${displayed} をお気に入りに追加`,
  added: "お気に入りに追加しました",
  remove: "お気に入りから外す",
  removeLabel: (displayed: string) =>
    `郵便番号 ${displayed} をお気に入りから外す`,
  removed: "お気に入りから外しました",
  confirmRemoveHeading: "お気に入りから外しますか？",
  confirmRemoveBody: "書いたメモも消えます。",
  confirmRemove: "外す",
  cancel: "キャンセル",
  noteLabel: (displayed: string) => `郵便番号 ${displayed} のメモ`,
  notePlaceholder: "メモ（行ってみたい理由など）",
  noteCount: (length: number) => `${length} / ${NOTE_LIMIT}文字`,
  noteTooLong: (excess: number) =>
    `メモは${NOTE_LIMIT}文字までです。${excess}文字減らしてください。`,
  saveNote: "メモを保存",
  saveNoteLabel: (displayed: string) => `郵便番号 ${displayed} のメモを保存`,
  noteSaved: "メモを保存しました",
  areaTitle: "生成する範囲",
  areaLink: (name: string) => `生成する範囲 ${name}`,
  collectionTitle: "都道府県コレクション",
  collectionProgress: (count: number, total: number) =>
    `${total}都道府県のうち${count}が出ました`,
  collectionHint:
    "郵便番号を生成すると、その住所がある都道府県に印が付きます。",
  regionProgress: (name: string, count: number, total: number) =>
    `${name} ${total}のうち${count}`,
  collected: "出た",
  notCollected: "まだ出ていない",
  storageProblem: {
    unreadable:
      "この端末に保存したデータを読み込めませんでした。いま追加した内容は、アプリを閉じると消えます。",
    unsaved:
      "この端末に保存できませんでした。最後の変更は、アプリを閉じると消えます。",
  } satisfies Record<StorageProblem, string>,
} as const;
