/**
 * 规范化提示词图片列表：
 * - 优先读取 imageUrls（保持顺序、去空白、去重）
 * - 兼容历史仅包含 imageUrl 的数据，确保返回至少包含封面图的有序数组
 */
export function normalizePromptImages(
  imageUrl?: string | null,
  imageUrls?: readonly unknown[] | null
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  const pushUrl = (raw: unknown) => {
    if (typeof raw !== 'string') return;
    const trimmed = raw.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    result.push(trimmed);
  };

  if (Array.isArray(imageUrls) && imageUrls.length > 0) {
    for (const item of imageUrls) {
      pushUrl(item);
    }
  }

  // 若 imageUrls 为空，则回退使用历史单图字段 imageUrl
  if (result.length === 0) {
    pushUrl(imageUrl);
  }

  return result;
}

/**
 * 解析表单或 JSON 导入中的图片链接输入：
 * - 支持 string[]、JSON 数组字符串、或按换行分隔的多行文本
 */
export function parsePromptImagesInput(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return normalizePromptImages(null, raw);
  }

  if (typeof raw !== 'string') {
    return [];
  }

  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return normalizePromptImages(null, parsed);
      }
    } catch {
      // 回退为按行拆分
    }
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return normalizePromptImages(null, lines);
}

/**
 * 从 FormData 中解析多图列表，兼容旧版仅提交 imageUrl 的表单
 */
export function extractPromptImagesFromFormData(formData: FormData): string[] {
  const rawList = formData.get('imageUrls');
  const parsedList = parsePromptImagesInput(rawList);
  if (parsedList.length > 0) {
    return parsedList;
  }

  const single = formData.get('imageUrl');
  return parsePromptImagesInput(single);
}
