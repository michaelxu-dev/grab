// The page language follows the browser: Chinese for any zh-* locale, English otherwise.
// Only the counter is translated so far; new strings go in both tables.
export type Lang = 'en' | 'zh'

export const LANG: Lang = navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en'

const LOCALE: Record<Lang, string> = { en: 'en-US', zh: 'zh-CN' }

const number = (n: number) => n.toLocaleString(LOCALE[LANG])
const month = (iso: string) =>
  new Date(iso).toLocaleDateString(LOCALE[LANG], { year: 'numeric', month: LANG === 'zh' ? 'long' : 'short' })

const STRINGS = {
  en: {
    downloadCount: (n: number, since: string) =>
      `${number(n)} ${n === 1 ? 'video' : 'videos'} downloaded since ${month(since)}`,
  },
  zh: {
    downloadCount: (n: number, since: string) => `自 ${month(since)}起，已下载 ${number(n)} 个视频`,
  },
} satisfies Record<Lang, Record<string, unknown>>

export const t = STRINGS[LANG]
