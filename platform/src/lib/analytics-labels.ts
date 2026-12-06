const TOOL_ACTION_LABELS: Record<string, string> = {
  CLICK: '点击工具',
  VIEW: '浏览工具',
  QR_MODE_TEXT: '切换文本模式',
  QR_MODE_URL: '切换链接模式',
  QR_GENERATE_SUCCESS: '生成二维码',
  QR_GENERATE_FAILURE: '二维码生成失败',
  QR_DOWNLOAD_SVG: '下载 SVG 二维码',
  QR_DOWNLOAD_PNG: '下载 PNG 二维码',
  BARCODE_DOWNLOAD_PNG: '下载 PNG 条形码',
  BARCODE_DOWNLOAD_SVG: '下载 SVG 条形码',
  BARCODE_COPY_PNG: '复制条形码图片',
  CODECARD_DOWNLOAD_PNG: '下载 PNG 代码卡片',
  CODECARD_DOWNLOAD_WEBP: '下载 WebP 代码卡片',
  CODECARD_DOWNLOAD_SVG: '下载 SVG 代码卡片',
  CODECARD_COPY_PNG: '复制代码卡片图片',
  CODECARD_TO_COMPRESS: '代码卡片跳转压缩',
  VIDEOGIF_GENERATE_SUCCESS: '生成 GIF 动图',
  VIDEOGIF_DOWNLOAD_GIF: '下载 GIF 动图',
  VIDEOGIF_COMPRESS_SMALLER: '一键减小 GIF 体积',
  VIDEOGIF_TO_CONVERT: 'GIF 跳转格式转换',
  IMAGE_COMPRESS_SUCCESS: '压缩图片',
  IMAGE_CROP_SUCCESS: '裁剪图片',
  IMAGE_SPLIT_DOWNLOAD_SINGLE: '单张下载切图',
  IMAGE_SPLIT_DOWNLOAD_ZIP: '打包下载切图',
  IMAGE_CONVERT_SUCCESS: '转换图片格式',
  IMAGE_CONVERT_DOWNLOAD: '下载转换图片',
  IMAGE_CONVERT_DOWNLOAD_ZIP: '打包下载转换图',
  IMAGE_CONVERT_TO_COMPRESS: '转换页跳转压缩',
  AI_QUOTA_ADD_PLATFORM: '新增额度平台',
  AI_QUOTA_EDIT_PLATFORM: '编辑额度平台',
  AI_QUOTA_DELETE_PLATFORM: '删除额度平台',
  AI_QUOTA_CREATE_SAMPLES: '初始化示例平台',
  AI_QUOTA_RESET_PLATFORM: '重置平台额度',
  AI_QUOTA_RESET_ALL: '重置全部额度',
  AI_QUOTA_IMPORT: '导入额度数据',
  AI_QUOTA_OPEN_PLATFORM: '打开额度平台',
}

const RESOURCE_ACTION_LABELS: Record<string, Record<string, string>> = {
  PROMPT: {
    COPY: '复制提示词',
    MAKE_CARD: '生成提示词卡片',
    VIEW: '浏览提示词',
    LIKE: '点赞提示词',
    FAVORITE: '收藏提示词',
  },
  BLOG: {
    COPY: '复制博客代码',
    VIEW: '访问博客',
    LIKE: '点赞博客',
    FAVORITE: '收藏博客',
  },
  LINK: {
    CLICK: '点击导航',
    VIEW: '浏览导航',
  },
  PAGE: {
    VIEW: '访问页面',
    CLICK: '点击页面内容',
  },
  SUBMISSION: {
    SUBMIT_TOOL: '提交工具推荐',
    SUBMIT_DEMAND: '提交功能许愿',
  },
  ACCOUNT: {
    REGISTER: '注册账号',
    SIGN_IN: '登录账号',
    LINK_PROVIDER: '绑定平台',
    UNLINK_PROVIDER: '解绑平台',
    MERGE_ACCOUNT: '合并账号',
    DELETE_ACCOUNT: '注销账号',
  },
}

const GENERIC_ACTION_LABELS: Record<string, string> = {
  VIEW: '浏览内容',
  CLICK: '点击内容',
  COPY: '复制内容',
  LIKE: '点赞内容',
  FAVORITE: '收藏内容',
}

export function getAnalyticsActionLabel(actionType: string, resourceType: string): string {
  if (resourceType === 'TOOL' && TOOL_ACTION_LABELS[actionType]) {
    return TOOL_ACTION_LABELS[actionType]
  }

  return RESOURCE_ACTION_LABELS[resourceType]?.[actionType]
    || GENERIC_ACTION_LABELS[actionType]
    || '其他操作'
}
