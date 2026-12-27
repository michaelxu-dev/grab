// Every string the page shows. The language follows the browser: Chinese for any zh-*
// locale, English otherwise. A new string goes in both tables; `zh` is typed against
// `en`, so a missing translation fails the typecheck.
import type { Format, JobStatus } from '../shared/types.ts'

export type Lang = 'en' | 'zh'

export const LANG: Lang = navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en'

const LOCALE: Record<Lang, string> = { en: 'en-US', zh: 'zh-CN' }

const number = (n: number) => n.toLocaleString(LOCALE[LANG])
const month = (iso: string) =>
  new Date(iso).toLocaleDateString(LOCALE[LANG], { year: 'numeric', month: LANG === 'zh' ? 'long' : 'short' })

const en = {
  tagline: 'Paste a link, pick a format, save the video.',

  admin: {
    title: 'Access log',
    password: 'Admin password',
    logIn: 'Log in',
    logOut: 'Log out',
    empty: 'Nothing logged yet.',
    columns: ['Time', 'Action', 'Details', 'Status', 'IP', 'Country', 'Device'],
    kinds: { lookup: 'Lookup', download: 'Download', save: 'Save', admin: 'Admin login' } as Record<string, string>,
    tiles: { downloads: 'Videos downloaded', visitors: 'Visitors', requests: 'Requests', failed: 'Failed' },
    tilesNote: (n: number) => `Visitors, requests and failures cover the latest ${n} log lines. Refreshes every 5 seconds.`,
  },

  linkPlaceholder: 'Paste a YouTube, TikTok, Instagram… link',
  linkLabel: 'Video link',
  paste: 'Paste',
  clear: 'Clear',
  formatLegend: 'Format',
  formats: { best: 'Best', '1080p': '1080p', '720p': '720p', mp3: 'MP3 audio' } as Record<Format, string>,
  formatHints: {
    best: 'Highest quality, but iPhone Photos may refuse it. Pick 1080p to save on an iPhone.',
    mp3: 'Audio saves to the Files app, not Photos.',
  } as Partial<Record<Format, string>>,
  lookingUp: 'Looking up the video…',
  download: 'Download',
  starting: 'Starting…',
  needFullLink: 'Paste a full link that starts with https://',
  clipboardBlocked: 'Clipboard access was blocked. Long-press the box and paste instead.',
  somethingWrong: 'Something went wrong.',

  downloads: 'Downloads',
  keptOneHour: 'Files are kept on the server for one hour.',
  status: {
    queued: 'Waiting in line…',
    downloading: 'Downloading',
    processing: 'Finishing up…',
    done: 'Ready',
    error: 'Failed',
  } as Record<JobStatus, string>,
  cancel: 'Cancel',
  remove: 'Remove',
  saveToDevice: 'Save to device',

  downloadCount: (n: number, since: string) =>
    `${number(n)} ${n === 1 ? 'video' : 'videos'} downloaded since ${month(since)}`,

  /** Server messages are English; this table translates the known ones. */
  serverErrors: {} as Record<string, string>,
  requestFailed: (status: number) => `Request failed (${status})`,
}

const zh: typeof en = {
  tagline: '粘贴链接，选择格式，保存视频。',

  admin: {
    title: '访问日志',
    password: '管理员密码',
    logIn: '登录',
    logOut: '退出',
    empty: '还没有记录。',
    columns: ['时间', '操作', '内容', '状态', 'IP', '国家', '设备'],
    kinds: { lookup: '查询', download: '下载', save: '保存', admin: '管理员登录' },
    tiles: { downloads: '已下载视频', visitors: '访客', requests: '请求', failed: '失败' },
    tilesNote: (n) => `访客、请求和失败数统计最近 ${n} 条记录。每 5 秒自动刷新。`,
  },

  linkPlaceholder: '粘贴 YouTube、TikTok、Instagram… 链接',
  linkLabel: '视频链接',
  paste: '粘贴',
  clear: '清除',
  formatLegend: '格式',
  formats: { best: '最高画质', '1080p': '1080p', '720p': '720p', mp3: 'MP3 音频' },
  formatHints: {
    best: '画质最高，但 iPhone 相册可能无法保存。在 iPhone 上请选 1080p。',
    mp3: '音频会保存到"文件"App，不会进相册。',
  },
  lookingUp: '正在查找视频…',
  download: '下载',
  starting: '正在开始…',
  needFullLink: '请粘贴以 https:// 开头的完整链接',
  clipboardBlocked: '无法读取剪贴板。请长按输入框，再选择"粘贴"。',
  somethingWrong: '出错了，请重试。',

  downloads: '下载列表',
  keptOneHour: '文件在服务器上保留一小时。',
  status: {
    queued: '排队中…',
    downloading: '下载中',
    processing: '处理中…',
    done: '完成',
    error: '失败',
  },
  cancel: '取消',
  remove: '移除',
  saveToDevice: '保存到设备',

  downloadCount: (n, since) => `自 ${month(since)}起，已下载 ${number(n)} 个视频`,

  serverErrors: {
    'Wrong password.': '密码不对。',
    'Too many attempts. Try again in 15 minutes.': '尝试次数太多，请 15 分钟后再试。',
    'Paste a full http(s) link.': '请粘贴以 http(s) 开头的完整链接。',
    'Unknown format.': '不支持的格式。',
    'Too many downloads right now. Try again later.': '当前下载任务太多，请稍后再试。',
    'Download not found or expired.': '找不到这个下载，或者已经过期。',
    'File not ready or expired.': '文件还没准备好，或者已经过期。',
    'Download not found.': '找不到这个下载。',
    'This site is not supported.': '不支持这个网站。',
    'Download failed.': '下载失败。',
    'Timed out reading the video info.': '读取视频信息超时。',
    'Could not read the video info.': '无法读取视频信息。',
    'Could not read that link.': '无法读取这个链接。',
    'Server error.': '服务器出错了。',
    'Not found.': '找不到。',
    'Video unavailable': '视频不可用',
    'Private video': '这是私密视频',
  },
  requestFailed: (status) => `请求失败（${status}）`,
}

export const t = LANG === 'zh' ? zh : en

/**
 * Shows a server message in the page's language. Known messages are translated; yt-dlp's
 * own wording (it has hundreds) passes through as-is rather than being guessed at.
 */
export const translateError = (message: string) =>
  t.serverErrors[message] ??
  Object.entries(t.serverErrors).find(([known]) => message.startsWith(known))?.[1] ??
  message

document.documentElement.lang = LOCALE[LANG]
