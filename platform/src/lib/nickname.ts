export const NICKNAME_MIN_LENGTH = 2;
export const NICKNAME_MAX_LENGTH = 20;

// 仅允许中文汉字、英文字母、数字、下划线、短横线、点号与空格
const ALLOWED_NICKNAME_REGEX = /^[\p{Script=Han}A-Za-z0-9_.\- ]+$/u;
// 至少包含一个中文、英文字母或数字，防止纯符号昵称（如 "---"、"___"）
const HAS_MEANINGFUL_CHAR_REGEX = /[\p{Script=Han}A-Za-z0-9]/u;
// 移除不可见控制字符、零宽字符与双向文本控制符
const INVISIBLE_CHARS_REGEX = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

const RESERVED_NICKNAMES = new Set([
  'admin',
  'administrator',
  'root',
  'system',
  'official',
  'support',
  'moderator',
  'ichenghub',
  '管理员',
  '系统',
  '官方',
  '客服',
  '站长',
]);

export type NicknameValidationError = 'too-short' | 'too-long' | 'invalid-chars' | 'reserved';

export type NicknameValidationResult =
  | { ok: true; value: string }
  | { ok: false; error: NicknameValidationError };

export function normalizeNickname(raw: string): string {
  return raw
    .replace(INVISIBLE_CHARS_REGEX, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function validateNickname(raw: string): NicknameValidationResult {
  const normalized = normalizeNickname(raw);
  const length = Array.from(normalized).length;

  if (length < NICKNAME_MIN_LENGTH) {
    return { ok: false, error: 'too-short' };
  }
  if (length > NICKNAME_MAX_LENGTH) {
    return { ok: false, error: 'too-long' };
  }
  if (!ALLOWED_NICKNAME_REGEX.test(normalized) || !HAS_MEANINGFUL_CHAR_REGEX.test(normalized)) {
    return { ok: false, error: 'invalid-chars' };
  }

  const canonical = normalized.toLowerCase().replace(/[\s_.\-]+/g, '');
  if (RESERVED_NICKNAMES.has(normalized.toLowerCase()) || RESERVED_NICKNAMES.has(canonical)) {
    return { ok: false, error: 'reserved' };
  }

  return { ok: true, value: normalized };
}
