export interface GuideSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface GuideArticle {
  slug: string;
  category: string;
  title: string;
  summary: string;
  audience: string;
  readingTime: string;
  publishedAt: string;
  updatedAt: string;
  relatedToolHref: string;
  relatedToolLabel: string;
  sections: GuideSection[];
  limitations: string[];
  keyTakeaways: string[];
}

const GUIDES_DATA: Record<'zh' | 'en', GuideArticle[]> = {
  zh: [
    {
      slug: 'browser-based-file-processing',
      category: '隐私与安全',
      title: '浏览器本地文件处理是如何工作的？如何验证在线工具没有上传你的文件',
      summary:
        '拆解 File API、Canvas、Web Worker、Blob Object URL 与 localStorage 的工作机制，并教你用浏览器开发者工具亲自核验“零上传”承诺。',
      audience: '关注数据隐私的创作者、开发者与日常办公用户',
      readingTime: '6 分钟阅读',
      publishedAt: '2026-11-28',
      updatedAt: '2026-11-28',
      relatedToolHref: '/imgcompress',
      relatedToolLabel: '体验本地图片压缩器',
      sections: [
        {
          id: 'why-local-matters',
          heading: '一、传统在线工具上传文件后会发生什么？',
          paragraphs: [
            '许多传统在线图片压缩或格式转换网站采用“服务端处理”架构：你选择文件后，浏览器通过 HTTP POST 将原始文件上传到对方的云端服务器，服务器调用后端程序处理完毕后，再把结果回传供你下载。',
            '这种方式本身并非恶意，但它带来了天然的隐私与可控性问题：你无法确定文件在服务器上会保留多久、是否会被写入临时日志、或者是否经过第三方 CDN 缓存。对于包含合同截图、财务表格、证件照或未公开设计稿的文件，上传风险尤其值得警惕。',
          ],
        },
        {
          id: 'how-browser-processing-works',
          heading: '二、浏览器本地处理的四个核心组件',
          paragraphs: [
            '现代浏览器早已具备直接处理二进制文件与像素数据的能力。以本站的自研工具为例，文件从导入到导出主要依赖以下 Web 标准能力：',
          ],
          bullets: [
            'File API 与 Blob：浏览器在用户主动选择、拖拽或粘贴文件后，直接在本地内存中读取字节流，无需发往任何服务器。',
            'HTML5 Canvas 2D：用于离屏绘制、几何路径裁切（如正圆、多边形）以及将图像重新编码为 PNG、WebP 或 JPEG。',
            'Web Worker：把耗时的图片压缩与解码计算放到后台线程执行，防止主线程卡顿，保证页面依然可以流畅滚动与点击。',
            'Object URL（URL.createObjectURL）：为内存中的处理结果生成临时的 blob: 预览地址；一旦用户更换文件或关闭标签页，即通过 revokeObjectURL 释放内存。',
          ],
        },
        {
          id: 'local-vs-server',
          heading: '三、客户端本地处理 vs 服务端处理对比',
          paragraphs: [
            '本地处理并不是在所有场景下都完美无缺。理解两者的差异，能帮你为不同任务挑选最合适的工具。',
          ],
          table: {
            headers: ['维度', '浏览器本地处理', '远程服务器处理'],
            rows: [
              ['文件隐私', '文件不离开本机内存，泄露面极小', '文件必须经过网络传输与服务器暂存'],
              ['处理速度', '省去上传和下载等待，小文件几乎瞬时完成', '受限于网络带宽与服务器队列排队'],
              ['大文件与算力', '受限于当前设备内存与 CPU（尤其是移动端）', '可利用云端高性能多核或 GPU 集群'],
              ['离线可用性', '页面加载完成后断网通常仍可正常使用', '必须全程保持网络连接'],
            ],
          },
        },
        {
          id: 'how-to-verify',
          heading: '四、三步用 DevTools 亲自验证“零上传”',
          paragraphs: [
            '不要轻信任何网站的口头隐私口号。无论使用哪款宣称“纯本地处理”的工具，你都可以用不到 30 秒自行验证：',
          ],
          bullets: [
            '第 1 步：打开工具页面并按 F12（或右键「检查」），切换到 Network（网络）面板，点击清空图标。',
            '第 2 步：在页面中导入一张测试图片、执行压缩或裁剪，并点击下载导出结果。',
            '第 3 步：检查 Network 列表：如果存在体积较大的 POST/PUT 请求（如几百 KB 或数 MB 的 multipart/form-data），说明文件被上传了；如果只有零星几百字节的匿名统计或静态脚本请求，则说明计算确实发生在本地。',
          ],
        },
      ],
      limitations: [
        '浏览器内存有安全上限，单张超大分辨率图片（例如超过 20 MB 或数万像素）在手机端仍可能触发降采样或处理失败。',
        '像 AI 额度追踪器这类使用 localStorage 保存状态的工具，清理浏览器站点数据或使用无痕模式会导致未备份的数据丢失，因此定期导出 JSON 备份非常重要。',
      ],
      keyTakeaways: [
        '涉及敏感截图、内部文档或私人照片时，优先选择经过验证的浏览器本地处理工具。',
        '真正的本地工具在页面加载完成后，不会在 Network 面板中产生包含文件二进制数据的上传请求。',
        '本地工具同时需要清晰的透明边界：例如页面仍可能包含普通访问统计或广告脚本，这些与文件本地处理是相互独立的。',
      ],
    },
    {
      slug: 'image-format-compression-guide',
      category: '图片处理',
      title: 'JPG、PNG、WebP 与 HEIC 怎么选？网页图片格式与压缩实战指南',
      summary:
        '从有损与无损编码原理出发，结合实际网页性能指标（LCP），帮你为照片、截图、透明图标和 iPhone 原图选择最合理的格式与质量参数。',
      audience: '独立开发者、内容创作者、运营与前端工程师',
      readingTime: '7 分钟阅读',
      publishedAt: '2026-11-28',
      updatedAt: '2026-11-28',
      relatedToolHref: '/imgcompress',
      relatedToolLabel: '打开本地图片压缩器',
      sections: [
        {
          id: 'why-image-size-matters',
          heading: '一、为什么图片体积直接决定网页体验？',
          paragraphs: [
            '在绝大多数博客、作品集和产品落地页中，图片占据了页面总下载体积的 50% 以上。一张未经处理的手机照片动辄 4～8 MB，在移动网络下不仅会拖慢首屏最大内容绘制（LCP），还会直接增加访客的跳出率。',
            '但优化图片并不意味着“把质量拉到最低”。盲目降质会导致文字锯齿、色带断层，甚至在格式选错时出现压缩后体积反而变大的情况。',
          ],
        },
        {
          id: 'lossy-vs-lossless',
          heading: '二、有损压缩与无损压缩的核心差异',
          paragraphs: [
            '理解两种压缩策略是选对格式的前提：',
          ],
          bullets: [
            '有损压缩（如 JPEG、有损 WebP）：主动丢弃人眼不敏感的高频色彩细节，换取 60%～85% 的体积缩减。适合风景、人像、产品实拍等色彩连续过渡的照片。',
            '无损压缩（如 PNG、无损 WebP）：完整保留每一个像素值，不会产生模糊或压缩伪影，但对复杂照片的压缩率较低。适合 UI 界面截图、代码图、徽标和需要透明背景的素材。',
          ],
        },
        {
          id: 'format-matrix',
          heading: '三、四种常见格式实战选型表',
          paragraphs: [
            '在实际发布内容前，可以参考下表快速决定最终导出格式：',
          ],
          table: {
            headers: ['图片类型', '推荐格式', '建议质量 / 处理方式', '常见误区'],
            rows: [
              ['博客实拍照片 / 封面图', 'WebP 或 JPEG', '质量 75%～85%，长边控制在 1024px～1600px', '直接上传 4000px 原图或误存为 PNG'],
              ['软件界面 / 代码截图', 'PNG 或高质量 WebP', '保持 85%+ 清晰度，避免文字边缘发虚', '使用低质量 JPEG 导致文字周围出现噪点'],
              ['圆形头像 / 透明贴纸', 'PNG 或 WebP', '保留 Alpha 透明通道', '导出为 JPEG 导致透明角变成白色或黑色方块'],
              ['iPhone HEIC 原图', '本地转为 JPEG 后压缩', '在浏览器本地解码转换为 JPEG 再控质导出', '直接上传到不支持 HEIC 的网页表单导致报错'],
            ],
          },
        },
        {
          id: 'practical-workflow',
          heading: '四、一套高效的日常图片瘦身流程',
          paragraphs: [
            '发布一篇技术文章或产品介绍前，建议遵循“先定尺寸，再选格式，最后调质量”的顺序：',
          ],
          bullets: [
            '先裁剪多余留白：如果只需要画面局部或固定比例（如 16:9），先用形状裁剪器裁掉无用区域，像素越少体积天然越小。',
            '合理约束分辨率：普通正文插图在大多数桌面与移动屏幕上显示宽度不超过 800～1024px，保留 4K 原图通常没有视觉收益。',
            '用肉眼对比而非只看数字：将质量滑块从 80% 开始微调，放大检查关键文字或边缘没有明显模糊即可停止。',
          ],
        },
      ],
      limitations: [
        '浏览器端 Canvas 重编码主要面向网页与日常分享优化；如果你需要印刷级 CMYK 色彩管理或保留完整 EXIF 摄影元数据，请使用专业桌面软件。',
        '对已经用专业工具极限压过的 PNG 图标再次进行浏览器重编码，可能无法进一步缩小体积。',
      ],
      keyTakeaways: [
        '照片优先用有损压缩（JPEG / WebP，75%～85% 质量），文字截图与透明素材优先用 PNG 或高质量 WebP。',
        '控制合理的像素尺寸往往比把质量拉到 50% 以下更有效且更清晰。',
        '处理 iPhone HEIC 照片时，可在浏览器本地先转 JPEG 再压缩，兼顾兼容性与隐私。',
      ],
    },
    {
      slug: 'shape-cropping-transparent-exports',
      category: '图片处理',
      title: '圆形头像与透明背景裁剪指南：PNG 与 WebP 导出避坑',
      summary:
        '介绍正圆、超椭圆、五角星及自定义多边形裁剪的实用技巧，解释透明通道原理与常见比例规范，帮助你一次导出干净无白边的素材。',
      audience: '自媒体作者、产品经理、设计师与个人站长',
      readingTime: '5 分钟阅读',
      publishedAt: '2026-11-28',
      updatedAt: '2026-11-28',
      relatedToolHref: '/imgcrop',
      relatedToolLabel: '打开本地形状裁剪器',
      sections: [
        {
          id: 'why-shape-cropping',
          heading: '一、什么时候需要真正裁出形状，而不是靠 CSS 遮罩？',
          paragraphs: [
            '在网页开发中，我们常用 CSS 的 border-radius: 50% 把方形图片显示成圆形。但在制作 PPT、Word 文档、微信图文、海报贴纸或提交给第三方平台时，目标环境往往不支持自定义遮罩，这时就需要一张本身带有透明背景的成品图片。',
          ],
        },
        {
          id: 'common-shapes-and-ratios',
          heading: '二、常见形状与比例的应用场景',
          paragraphs: [
            '不同几何形状传递的视觉感受不同，选对比例能让页面更协调：',
          ],
          bullets: [
            '正圆（1:1）：最通用的个人头像、团队成员介绍与作者徽章形状，主体人物面部建议居中偏上留出呼吸感。',
            '超椭圆（Squircle）：类似移动应用图标的平滑圆角过渡，比普通圆角矩形更柔和，适合工具卡片与功能徽章。',
            '固定比例圆角矩形（16:9 / 4:3 / 3:2）：非常适合统一博客插图、视频封面与产品截图的外框比例，避免文章排版高低不齐。',
            '自定义多边形：当你需要沿物体轮廓粗略抠出不规则区域（例如斜切海报图、菱形拼接卡片）时，用顶点连线即可快速完成。',
          ],
        },
        {
          id: 'transparency-pitfalls',
          heading: '三、透明背景导出最常见的 3 个坑',
          paragraphs: [
            '很多用户在裁剪完圆形或多边形后，发现放进深色背景 PPT 里依然带着四个白角，原因通常出在以下三点：',
          ],
          bullets: [
            '误选 JPEG 导出：JPEG 标准不支持 Alpha 透明通道，任何透明区域都会被强行填充为不透明底色。需要透明角落时必须选择 PNG 或 WebP。',
            '微信/社交软件二次压缩：部分聊天工具在发送原图未勾选时会把透明 PNG 转成白底 JPG。传输透明素材给同事时建议以“文件”形式发送。',
            '源图过小导致锯齿：如果从一张 150×150 的小图里再局部放大裁剪，边缘会出现明显像素锯齿。尽量使用清晰度充足的原图再裁切。',
          ],
        },
      ],
      limitations: [
        '形状裁剪是基于几何路径的精准蒙版裁切，不等同于 AI 语义抠图（如发丝级背景移除）。',
        '为避免移动端内存溢出，单边超过 4096px 的超高分辨率图片会在本地等比降采样后再导出。',
      ],
      keyTakeaways: [
        '需要透明角落（正圆、五角星、自定义多边形）时，务必导出为 PNG 或 WebP。',
        '文档与博客插图尽量统一使用 16:9 或 4:3 比例，能显著提升阅读观感。',
        '自定义多边形应保持顶点顺序不自相交，才能得到干净封闭的裁切边缘。',
      ],
    },
    {
      slug: 'qr-code-and-ai-quota-workflows',
      category: '效率工作流',
      title: '静态二维码与多平台 AI 额度管理实战指南',
      summary:
        '拆解静态二维码的容错级别、留白规范与 SVG/PNG 选择标准，并分享一套低摩擦、纯本地的多平台 AI 额度追踪习惯。',
      audience: '高频 AI 工具用户、开发者、运营与活动组织者',
      readingTime: '6 分钟阅读',
      publishedAt: '2026-11-28',
      updatedAt: '2026-11-28',
      relatedToolHref: '/aiquota',
      relatedToolLabel: '打开 AI 额度追踪器',
      sections: [
        {
          id: 'static-qr-best-practices',
          heading: '一、制作可靠静态二维码的四个细节',
          paragraphs: [
            '二维码看似简单，但在实际印刷或大屏投影时依然经常出现“扫不出来”的尴尬。确保高识别率只需要守住四个工程细节：',
          ],
          bullets: [
            '优先使用静态二维码承载长期链接：只要目标网址不变，静态二维码永远不会因为第三方短链服务过期或收费而失效。',
            '保留 4 模块白边（Quiet Zone）：扫码器依赖二维码外围的空白边框定位图案，切勿把二维码紧贴彩色背景或文字边缘裁剪。',
            '控制网址长度：去掉链接中不必要的 utm 或追踪参数，能降低二维码矩阵阶数，让黑白模块更大、远距离扫码更轻松。',
            '屏幕用高清 PNG，印刷必用 SVG：1024×1024 的锐利 PNG 足以应付网页与 PPT；只要涉及名片、易拉宝或纸质手册，一律交付矢量 SVG。',
          ],
        },
        {
          id: 'why-track-ai-quotas',
          heading: '二、为什么需要手动管理多平台 AI 额度？',
          paragraphs: [
            '现在的 AI 工作流很少只依赖单一平台：你可能用 ChatGPT 或 Claude 处理长文档与代码，用 Midjourney 生成视觉素材，同时还保留着几个带每日免费额度或签到积分的工具。',
            '不同平台的刷新周期各不相同——有的是按自然日重置，有的是按月提供 Fast GPU 时长，还有的赠送积分会在 24 小时后过期。把这些状态集中在一个无需授权第三方账号的本地看板里，可以避免关键任务中途撞上限流，也减少付费额度的闲置浪费。',
          ],
        },
        {
          id: 'quota-workflow-tips',
          heading: '三、建立可持续的本地追踪习惯',
          paragraphs: [
            '手动记录工具最怕“配置太复杂导致懒得用”。结合 AI 额度追踪器的能力，建议遵循三条轻量化原则：',
          ],
          bullets: [
            '只追踪真正容易撞上限额的核心指标：例如每月 Fast GPU 时长、每日高频模型次数、或带过期时间的签到积分，不必事无巨细全部录入。',
            '善用每日自动重置与官网直达链接：给每个平台填好官方入口 URL，把追踪器当成每天打开浏览器后的 AI 效率启动页。',
            '每月末或换设备前导出一份 JSON 备份：数据存放在浏览器 localStorage 中虽然隐私安全，但养成导出备份习惯可以彻底避免误清缓存带来的重配成本。',
          ],
        },
      ],
      limitations: [
        '静态二维码无法在印制后远程修改跳转地址，如果活动链接尚未确定，应先确认最终 URL 再印刷。',
        'AI 额度追踪器不会自动读取第三方平台的实时账单或 API 用量，所有数字均依赖你的主动记录。',
      ],
      keyTakeaways: [
        '长期有效与隐私敏感的链接优先生成本地静态二维码，印刷物料务必使用 SVG 格式。',
        '管理多平台 AI 额度时，聚焦关键限额与过期签到奖励即可，保持记录动作低摩擦。',
        '纯本地存储工具兼顾了零授权隐私安全，配合定期 JSON 导出即可实现稳定的跨设备迁移。',
      ],
    },
    {
      slug: 'image-format-conversion-matrix-guide',
      category: '图片与媒体优化',
      title: 'HEIC、WebP、SVG、ICO 与 AVIF 怎么互转？浏览器本地图片格式转换实战指南',
      summary:
        '详解苹果 HEIC 色彩还原（Display P3 ICC）、网页 WebP/AVIF 兼容互转、SVG 高清光栅化与位图矢量化，以及多尺寸 favicon.ico 制作与批量 ZIP 导出实战。',
      audience: '需要跨平台处理图片、优化网站 SEO 速度或制作图标的创作者与开发者',
      readingTime: '6 分钟阅读',
      publishedAt: '2026-11-29',
      updatedAt: '2026-11-29',
      relatedToolHref: '/convert',
      relatedToolLabel: '打开图片格式互转矩阵',
      sections: [
        {
          id: 'heic-color-accuracy',
          heading: '一、iPhone HEIC 转 JPG 为什么有时会“变灰”？Display P3 色彩还原原理',
          paragraphs: [
            'iPhone 默认以 HEIC 格式拍摄并采用 Apple Display P3 广色域。许多传统在线转换器在浏览器 Canvas 中重编码 JPG 时，会丢失原图文件头里的 ICC 色彩配置文件，导致系统按普通 sRGB 渲染广色域像素，画面看起来发灰、饱和度明显下降。',
            '本站的图片格式互转矩阵在本地使用新版 libheif（兼容 iOS 18+）解码 HEIC 时，会自动提取原图 `colr` 区块中的 Display P3 ICC 配置文件，并按标准 JPEG APP2 规范回写至导出的 JPG 中，最大程度还原 iPhone 原片鲜艳色彩。',
          ],
        },
        {
          id: 'raster-format-choices',
          heading: '二、JPG、PNG、WebP 与 AVIF 互转时的避坑清单',
          paragraphs: [
            '不同格式的压缩机制差异巨大，选错目标格式不仅达不到优化目的，还可能让体积暴涨数倍：',
          ],
          table: {
            headers: ['常见互转场景', '推荐目标格式', '关键注意事项'],
            rows: [
              ['iPhone 相册跨平台分享/报名', 'HEIC → JPG', '全平台 100% 兼容，88% 画质兼顾清晰度与体积'],
              ['网站下载的 WebP/AVIF 无法导入办公软件', 'WebP/AVIF → PNG 或 JPG', '有透明背景选 PNG；纯照片选 JPG 体积更小'],
              ['网站配图 SEO 首屏提速', 'JPG/PNG → WebP / AVIF', '同等观感比 JPG 小 25%–50%，且 WebP 支持透明通道'],
              ['高像素实拍 JPG 强转无损 PNG', '慎用（建议改转 WebP）', 'PNG 为完全无损格式，2000 万像素实拍图转 PNG 体积可能增大 8–10 倍'],
            ],
          },
        },
        {
          id: 'svg-and-ico-workflows',
          heading: '三、SVG 双向转换与多尺寸 Favicon（ICO）制作',
          paragraphs: [
            '矢量图与网站图标是开发者和设计师最高频的两类格式转换需求，掌握参数选择可以显著提升成片质量：',
          ],
          bullets: [
            'SVG 转 PNG / WebP / JPG：小尺寸图标（如 24×24）建议选择 3x 或 4x 矢量倍率导出，充分利用矢量路径渲染出视网膜级锐利边缘；转 JPG 时可按需切换透明底色（白底/黑底/自定义色）。',
            'PNG / JPG / WebP 转 SVG：扁平 Logo、图标与简笔画优先使用「真实矢量化」模式（单色选 2 色、扁平图标选 8 色、丰富插画选 16 色），生成可无限缩放的 `<path>` 矢量路径；复杂实拍照片若平台硬性要求 `.svg` 后缀，可切换为「内嵌封装」模式。',
            '制作网站 favicon.ico：直接把透明 PNG 或 SVG 转为「多尺寸合集（16–256px）」ICO，单文件内嵌 6 档分辨率帧，适配浏览器标签页与 Windows 高分屏。',
          ],
        },
        {
          id: 'batch-and-compress-handoff',
          heading: '四、批量转换、ZIP 打包与「去压缩」无缝联动',
          paragraphs: [
            '当一次拖入多张图片（最多支持 30 张、单张上限 30 MB）时，所有文件会先进入待转换列表并自动生成原图缩略图，方便你先核对图片、调好目标格式与参数，再一键「开始转换」或对单张图片单独转换。',
            '如果批量队列中混入了原本就是目标格式的图片（例如在转 JPG 的批次中混入了一张 `.jpg`），工具会直接无损原图直出，并在该行提供「去压缩」按钮——点击即可通过浏览器本地 IndexedDB 零上传携带该图片直达本站的本地图片压缩器。',
          ],
        },
      ],
      limitations: [
        '浏览器本地 AVIF 编码依赖内核支持（Chrome / Edge / 新版 Firefox 支持良好）；若当前浏览器暂不支持，页面会提示一键改转 WebP。',
        'iPhone HDR 照片包含独立的 Apple HDR 增益层，转为标准 SDR JPG 后可完整保留 Display P3 广色域色彩，但极亮高光会回归标准 SDR 亮度。',
      ],
      keyTakeaways: [
        '优先按用途选目标格式：通用分享选 JPG、保留透明编辑选 PNG、网页提速选 WebP、图标与矢量缩放选 ICO / SVG。',
        '批量转换 2 张以上图片完成后，直接点击「打包下载 ZIP」可避免浏览器拦截连续多文件下载。',
        '格式已匹配但体积偏大时，直接点击记录旁的「去压缩」即可带图联动本地压缩器。',
      ],
    },
    {
      slug: 'image-grid-splitting-guide',
      category: '图片与媒体优化',
      title: '九宫格切图与长图分割实战指南：朋友圈、小红书与游戏素材切图避坑',
      summary:
        '详解如何用浏览器本地网格切图制作 3×3 朋友圈/Instagram 九宫格、拖动自定义分割线拆解不等宽拼图、避免长图发社媒被压缩发糊，以及 PNG/WebP/JPG 格式选择与 ZIP 顺序命名技巧。',
      audience: '自媒体运营、设计师、独立游戏开发者与需要制作拼图素材的创作者',
      readingTime: '5 分钟阅读',
      publishedAt: '2026-12-04',
      updatedAt: '2026-12-04',
      relatedToolHref: '/imgsplit',
      relatedToolLabel: '打开本地图片分割器',
      sections: [
        {
          id: 'common-grid-layouts',
          heading: '一、不同平台与场景该选几行几列？常用网格规格对照',
          paragraphs: [
            '图片分割的核心不只是把大图切小，而是让每一块在目标平台的展示容器里都保持清晰且无缝衔接。按常见发布场景直接套用对应网格可以省去反复试错：',
          ],
          table: {
            headers: ['使用场景', '推荐行列规格', '关键技巧'],
            rows: [
              ['朋友圈 / 微博 / Instagram 经典九宫格', '3 × 3（9 块）', '优先使用 1:1 正方形原图，每块边长 ≥ 360px 观感最清晰'],
              ['小红书 / 公众号横向连图展示', '1 × 3（3 块）', '选择宽幅 3:1 横图，左右滑动查看全景细节不断层'],
              ['长海报 / 漫画 / 信息长图防压缩分段', '3 × 1 或 4 × 1~8 × 1', '按阅读节奏纵向等分，避免超长图被平台强制压糊文字'],
              ['角色动作参考图 / 精灵图集（Sprite Sheet）', '4 × 4 / 5 × 5 等自定义网格', '利用原图放大网格预览核对切线是否压到角色边缘，再一键 ZIP 导出'],
            ],
          },
        },
        {
          id: 'pixel-exact-no-gaps',
          heading: '二、图片宽高不能被行列整除时，如何避免白边或 1px 错位？',
          paragraphs: [
            '很多简易切图脚本会直接用 `Math.floor(width / cols)` 计算单块宽度，结果如果原图宽 `1000px` 切成 3 列，每块取 `333px`，最后会凭空丢掉最右侧 `1px`，拼接时就会出现肉眼可见的错位或黑/白缝隙。',
            '本站的本地图片分割器采用连续边界取整算法（第 `i` 块起止坐标严格衔接），保证所有分块无缝拼接且总像素宽高与原图 100% 相等，不丢失任何边缘像素。',
            '遇到各子图宽窄不一的拼图（例如 4 联写真拼图或不等高海报）时，还可以点击「自定义」或直接拖动左侧原图上的红色分割线，对照实时显示的像素坐标贴合真实拼图接缝；如需恢复标准网格，点一下「恢复均分」即可重置。',
          ],
        },
        {
          id: 'format-and-quality-tips',
          heading: '三、导出 PNG、WebP 还是 JPG？为什么 PNG 没有质量滑块？',
          paragraphs: [
            '切图后的输出格式直接决定了二次发布时的清晰度与文件体积：',
          ],
          bullets: [
            'PNG（无损原画质）：完整保留透明通道与文字锐度，适合 UI 切图、透明贴纸、精灵图集与印刷拼版。由于 PNG 属于无损压缩，浏览器原生导出不会响应质量百分比参数，因此默认即为最高无损画质。',
            'WebP（轻量兼顾透明）：同等观感下体积显著小于 PNG 与 JPG，同时支持透明通道，适合网页网格排版、博客配图与小程序素材。',
            'JPG（社媒通用高兼容）：适合朋友圈、小红书与相册分享，建议质量设在 88%–95%；若原图带透明区域，导出 JPG 前工具会自动铺白底，防止透明区域发黑。',
          ],
        },
        {
          id: 'preview-and-batch-zip',
          heading: '四、单块高清核验与 ZIP 按序打包工作流',
          paragraphs: [
            '在批量导出前，可以先点击左侧「原图与分割网格」放大核对每一条红线是否精准落位（弹窗内支持一键开关网格线对照），再点击右侧「分割预览」里的任意分块放大检查细节，并按键盘左右方向键逐块浏览。',
            '确认无误后，单张需求可直接点右下角角标或弹窗内的「下载此块」；多张切片则点击顶部「打包下载全部」，浏览器会在本地以零压缩损耗打包为按行列顺序编号（`原文件名_01_r1c1.ext`）的 ZIP 文件，既防止浏览器拦截多次下载，也方便导入相册后按顺序发图。',
          ],
        },
      ],
      limitations: [
        '单文件体积上限 20 MB，单边超过 8192 px 的极端超大图会自动等比缩放至安全边长，防止移动端浏览器内存溢出。',
        '动态 GIF 受限于浏览器原生 Canvas 解码机制，目前按第一帧静态画面进行网格分割，不保留逐帧动画。',
      ],
      keyTakeaways: [
        '朋友圈/Instagram 九宫格先准备 1:1 原图并用 3×3 预设；长图文用 N×1 纵向切分可有效避免平台文字发糊。',
        '导出前善用原图与分块的大图预览功能核对切线，避免主体人物或文字被切在边界上。',
        '保留透明或设计素材选 PNG / WebP，社媒发图选 90% 左右质量的 JPG 并用 ZIP 一次性按序保存。',
      ],
    },
    {
      slug: 'barcode-formats-and-printing-guide',
      category: '效率工作流',
      title: '条形码格式选型与打印实战指南：CODE128、EAN-13、UPC-A 与 ITF-14 避坑',
      summary:
        '系统梳理 CODE128、EAN-13、UPC-A、CODE39 与 ITF-14 的适用场景、校验位规则、静默区留白与印刷清晰度要点，避免印出扫不出来的废标。',
      audience: '电商运营、仓储与物流管理员、包装设计师与独立开发者',
      readingTime: '6 分钟阅读',
      publishedAt: '2026-12-05',
      updatedAt: '2026-12-05',
      relatedToolHref: '/barcode',
      relatedToolLabel: '打开本地条形码生成器',
      sections: [
        {
          id: 'choose-right-format',
          heading: '一、五种最常见一维条形码该怎么选？',
          paragraphs: [
            '一维条形码并非“随便选一种能扫就行”，不同行业与扫码系统对字符集和长度有严格约定。按场景对号入座可以省去绝大多数对接返工：',
          ],
          bullets: [
            'CODE128（全能首选）：支持全部标准 ASCII 字符且编码密度最高，适合企业内部 SKU、资产编号、快递单号与仓储货位标签。',
            'EAN-13（全球零售标准）：固定 13 位纯数字（输入 12 位时末位校验码自动计算），用于商超零售商品包装与 POS 收银系统。',
            'UPC-A（北美零售标准）：固定 12 位纯数字，主要面向美国、加拿大等北美零售渠道。',
            'CODE39（文档与工业表单）：支持数字、大写字母 A-Z 与少量符号，无需校验位即可工作，常见于档案袋、工单与医疗表单追踪。',
            'ITF-14（物流外箱专用）：固定 14 位数字，条纹粗大耐脏污，专为瓦楞纸箱直接喷码或物流外箱大标签设计。',
          ],
        },
        {
          id: 'quiet-zone-and-contrast',
          heading: '二、为什么条码在屏幕上能扫，印出来却扫不动？',
          paragraphs: [
            '条形码识别失败 90% 不是编码错误，而是排版或印刷破坏了光学扫码器的判定边界：',
          ],
          bullets: [
            '静默区（Quiet Zone）不足：条码左右两侧必须保留足够空白（建议边距 ≥ 10px），紧贴文字、边框或色块会导致扫码枪找不到起始符。',
            '对比度过低或反色印刷：红光激光扫码枪对红色系条纹几乎“失明”。请坚持白底黑条或深蓝/深绿配浅白底，避免浅灰、黄色或渐变背景。',
            '热敏标签纸缩放发糊：不要把低分辨率截图强行拉大；普通文档用 2x 锐利 PNG，专业包装与不干胶批量印刷务必导出矢量 SVG。',
          ],
        },
        {
          id: 'retail-compliance',
          heading: '三、零售商品条码的合规与校验位提醒',
          paragraphs: [
            '在本地条形码生成器中，输入 12 位数字选择 EAN-13（或 11 位选择 UPC-A）时，编码器会自动计算最后一位 Modulo 10 校验位；如果手动输入完整 13 位但末位校验位不匹配，系统会拦截并提示格式错误，防止生成无效码。',
            '需要特别注意的是：工具负责按国际标准生成可扫描图案，但零售商品若要进入正规商超或主流电商平台，仍需先向 GS1（中国物品编码中心）申请本企业的合法厂商识别代码，切勿随意编造他人商品编号。',
          ],
        },
      ],
      limitations: [
        '一维条形码仅适合短编号与 ASCII 字符；如需承载中文说明或较长网址，请改用二维静态二维码。',
        '不同激光扫码枪与手机摄像头的最小识别条宽不同，批量印刷前请务必先打印一张样张并用目标设备实测。',
      ],
      keyTakeaways: [
        '内部仓储与通用编号选 CODE128，零售包装选 EAN-13 / UPC-A，物流外箱选 ITF-14。',
        '保留充足静默区留白 + 白底黑条高对比度 + 印刷用 SVG，是保证 100% 扫码成功率的三要素。',
        '使用纯浏览器本地工具生成条码，可避免内部 SKU 与单据编号上传至第三方服务器。',
      ],
    },
    {
      slug: 'code-and-prompt-card-guide',
      category: '开发与创作',
      title: '代码与 AI 提示词卡片出图实战指南：比例、主题、Diff 标注与格式选型',
      summary:
        '围绕技术博客、GitHub README、X/Twitter 与小红书场景，系统讲解代码截图与 Prompt 分享卡的画布比例、暗亮主题搭配、Diff 行高亮技巧以及 PNG/WebP/SVG 导出选择。',
      audience: '开发者、技术博主、AI 提示词创作者与产品文档作者',
      readingTime: '5 分钟阅读',
      publishedAt: '2026-12-05',
      updatedAt: '2026-12-05',
      relatedToolHref: '/codecard',
      relatedToolLabel: '打开代码与提示词卡片生成器',
      sections: [
        {
          id: 'why-cards-work',
          heading: '一、为什么技术内容与提示词分享更适合用卡片图？',
          paragraphs: [
            '在 X/Twitter、小红书、微信公众号或演示文稿里，直接贴大段纯文本代码或系统提示词往往会被平台折叠、破坏缩进或丢失语法高亮；而带 macOS 窗口框、柔和留白与清晰语法着色的卡片图，能在信息流中第一时间抓住读者注意力。',
            '相比直接截屏编辑器，本地代码卡片生成器可以统一字号、隐藏杂乱的侧边栏与敏感路径，并在几秒内导出适配不同平台比例的 2x/3x Retina 高清成图。',
          ],
        },
        {
          id: 'platform-ratio-matrix',
          heading: '二、不同发布平台的比例、主题与背景搭配建议',
          paragraphs: [
            '不同渠道对图片宽高比与底色融合度有各自特点，按发布目标挑选预设能大幅减少二次裁切：',
          ],
          table: {
            headers: ['发布平台', '推荐比例与背景', '推荐主题与倍率'],
            rows: [
              ['技术博客 / GitHub README', '自适应比例 + 纯白/纯黑或透明背景', 'Midnight / GitHub Light + 2x WebP 或 PNG'],
              ['X / Twitter 技术推文', '16:9 比例 + 落日霞光 / 深海极光渐变', 'Tokyo Night / Dracula + 2x PNG'],
              ['小红书 / 公众号图文', '3:4 竖屏比例 + 奶油紫雾 / 珊瑚绯红', 'Warm Paper / Midnight + 15–16px 字号 + 2x PNG'],
              ['PPT / Keynote / Figma', '4:3 或透明悬浮窗（保留留白投影）', '导出矢量 SVG 或 3x 透明 PNG'],
            ],
          },
        },
        {
          id: 'diff-and-prompt-tips',
          heading: '三、用重点行 / Diff 标注与提示词变量高亮提升可读性',
          paragraphs: [
            '一张优秀的技术配图不是把 80 行源码原样塞进去，而是用 8–20 行聚焦一个核心知识点，再配合视觉强调引导读者视线：',
          ],
          bullets: [
            '重点行与 Diff 标注：在「行高亮 / Diff 标记」中输入纯数字（如 2, 5-7）可蓝色突出核心逻辑；加 + 前缀（+8）标绿表示新增/推荐写法，加 - 前缀（-3）标红表示删除/错误示例。',
            'AI 提示词语义高亮：切换到「提示词卡片」模式后，# 标题、{{变量}}、[占位符]、<标签>、**加粗** 以及“角色：/任务：/输出要求：”等前缀会自动着色，无需手工调色。',
            '去白角技巧：若导出纯代码块（关闭背景）并用于不支持透明通道的平台（如微信或自动转 JPG 的场景），把「窗口圆角」调为 0px 即可获得零白角的纯实色矩形图。',
          ],
        },
        {
          id: 'format-and-workflow',
          heading: '四、PNG、WebP、SVG 怎么选，以及与压缩工具的协同',
          paragraphs: [
            '对大多数社交平台与文档，2x PNG 在清晰度与兼容性之间最稳妥；如果发布到个人技术博客，优先导出 2x WebP，通常能比同画质 PNG 节省 50%–70% 体积；需要放到幻灯片或 Figma 二次编辑时，直接导出矢量 SVG。',
            '如果导出 3x 超清 PNG 后觉得文件偏大，可以直接点击预览区底部的「发送到图片压缩器」，通过浏览器本地 IndexedDB 零上传接力压缩，全程不离开当前设备。',
          ],
        },
      ],
      limitations: [
        '单张卡片建议控制在 5–30 行以内；过长的代码或提示词在手机竖屏信息流中字号会被压小，建议拆分为多张卡片或用本站「本地图片分割器」切片。',
        'Canvas 本地渲染依赖系统已安装的等宽与无衬线字体，不同操作系统间字体字形可能存在轻微差异。',
      ],
      keyTakeaways: [
        '先选发布平台比例（16:9 / 3:4 / 自适应），再配暗亮主题与背景，出图效率最高。',
        '善用 2, 5-7（蓝重点）、+8（绿新增）、-3（红删除）行标记，让代码对比一目了然。',
        '所有语法分词与 Canvas/SVG 导出均在本地浏览器完成，私有代码与提示词零上传。',
      ],
    },
    {
      slug: 'video-to-gif-optimization-guide',
      category: '图片与媒体',
      title: '本地视频转 GIF 实战指南：帧率、分辨率、色数与体积控制技巧',
      summary:
        '围绕微信表情包、聊天动图、社媒分享、技术博客演示与代码录屏场景，详解如何平衡 GIF 清晰度与文件体积，以及浏览器本地转换的格式兼容性与实用技巧。',
      audience: '开发者、产品经理、自媒体创作者与日常办公用户',
      readingTime: '5 分钟阅读',
      publishedAt: '2026-12-05',
      updatedAt: '2026-12-05',
      relatedToolHref: '/videogif',
      relatedToolLabel: '打开本地视频转 GIF 工具',
      sections: [
        {
          id: 'why-gif-grows-large',
          heading: '一、为什么几秒钟的短视频转成 GIF 会变很大？',
          paragraphs: [
            '现代 MP4/WebM 视频采用帧间预测压缩（只记录相邻画面的变化区域），因此 10 秒 1080p 视频可能只有 3 MB；而 GIF 属于逐帧索引图像格式，每一帧都要完整存储 256 色以内的像素索引，文件体积与「宽度 × 高度 × 总帧数」近似成正比。',
            '这意味着：把输出宽度减半，单帧像素数直接减少 75%；把帧率从 24 fps 降到 12 fps，总帧数直接减半。抓住「时长、宽度、帧率」这三个核心杠杆，就能轻松把几十 MB 的动图压到 1–3 MB 以内。',
          ],
        },
        {
          id: 'preset-selection-matrix',
          heading: '二、6 大常见场景的参数配置建议',
          paragraphs: [
            '不同平台对动图体积和清晰度有不同要求，直接按场景选对起点，通常无需反复试错：',
          ],
          table: {
            headers: ['发布场景', '推荐宽度', '推荐帧率', '色数与抖动策略'],
            rows: [
              ['微信自定义表情', '240 px', '10 fps', '128 色 + 平滑抖动开（易控制在 1 MB 以内）'],
              ['Discord / Slack 聊天', '320 px', '12 fps', '128 色 + 平滑抖动开'],
              ['小红书 / 微博 / X 社媒', '480 px', '12 fps', '256 色 + 平滑抖动开'],
              ['技术博客 / GitHub README', '640 px', '12 fps', '256 色 + 平滑抖动开'],
              ['高细节产品演示', '800 px', '15 fps', '256 色 + 平滑抖动开'],
              ['终端 / 代码 / PPT 录屏', '640 px', '8 fps', '64 色 + 关闭抖动（文字锐利、体积小 60%）'],
            ],
          },
        },
        {
          id: 'practical-workflow-tips',
          heading: '三、让动图更清晰、更轻量的 4 个实操技巧',
          paragraphs: [
            '除了直接套用预设，在实际裁剪与导出时掌握下面几个小技巧，能让最终动图观感提升一个档次：',
          ],
          bullets: [
            '直接拖动胶片轴精准卡帧：按住红色左右把手拖动时，上方画面会实时停在对应帧并显示帧号；按住中间选区可整体平移片段，先删掉头尾多余停顿，每减少 1 秒就能省下 10–15 帧体积。',
            '用倍速压缩长操作演示：录制软件操作过程如果长达 12 秒，可以在「更多选项」中开启 1.5x 或 2x 倍速，既让演示更干脆利落，又能大幅减少总帧数。',
            '善用「减小体积」一键降档：生成后若觉得体积偏大，直接点击结果栏的「减小体积」，工具会自动按合理比例收紧宽度、帧率与色数并从原视频重新生成，既保留完整动画又避免二次压缩画质劣化。',
            '纯色界面关闭平滑抖动：对实拍风景/人像开启抖动能消除色带；但对纯色背景的代码编辑器、终端或网页截图，关闭抖动反而画面更干净、体积更小。',
          ],
        },
        {
          id: 'browser-codec-compatibility',
          heading: '四、本地浏览器转换的格式兼容性说明',
          paragraphs: [
            '为了保护视频隐私不上传服务器，本地视频转 GIF 工具直接调用当前浏览器的原生解码能力。H.264 编码的 MP4 与 WebM 在 Chrome、Edge、Firefox、Safari 中兼容性最稳妥；部分手机录屏生成的 MOV 在 Safari 中支持最好。',
            '如果遇到 MKV、AVI 或个别浏览器未授权的 HEVC (H.265) 编码文件提示无法播放，可先用系统自带相册/剪辑软件重新导出为标准 MP4 后再导入转换。',
          ],
        },
      ],
      limitations: [
        '单次导出片段限制最长 30 秒、总帧数上限 360 帧、最大输出宽度 960 px，避免长视频导致手机或浏览器内存不足。',
        'GIF 格式本身不包含音轨且单帧最多 256 色；如需导出静态封面图，生成后可直接点击「格式转换 →」一键送入格式转换器转为 PNG/WebP。',
      ],
      keyTakeaways: [
        '控制 GIF 体积的优先级：先缩短片段时长，再调低输出宽度，最后调帧率与色数。',
        '代码/终端/PPT 录屏优先用「640p · 8fps · 64色 · 关抖动」，字迹锐利且体积极小。',
        '全程在浏览器本地处理，视频不上传云端，生成后支持本页一键「减小体积」重编。',
      ],
    },
  ],
  en: [
    {
      slug: 'browser-based-file-processing',
      category: 'Privacy & Security',
      title: 'How Browser-Based File Processing Works (and How to Verify Zero Uploads)',
      summary:
        'A plain-English look at File API, HTML5 Canvas, Web Workers, Blob Object URLs, and localStorage—plus a 30-second DevTools check to verify local execution.',
      audience: 'Privacy-conscious creators, developers, and everyday users',
      readingTime: '6 min read',
      publishedAt: '2026-11-28',
      updatedAt: '2026-11-28',
      relatedToolHref: '/imgcompress',
      relatedToolLabel: 'Try Local Image Compressor',
      sections: [
        {
          id: 'why-local-matters',
          heading: '1. What Happens When You Upload a File to a Traditional Online Tool?',
          paragraphs: [
            'Most conventional image compressors and converters rely on server-side processing: you pick a file, your browser sends it via HTTP POST to a remote server, a backend script processes it, and the server sends the output back for download.',
            'While server-side processing is not inherently malicious, it forces you to trust an unknown third party with retention policies, temporary disk storage, and server logs. When you are working with screenshots of internal dashboards, contracts, invoices, or personal photos, uploading them unnecessarily creates avoidable exposure.',
          ],
        },
        {
          id: 'how-browser-processing-works',
          heading: '2. Four Web Technologies Behind Client-Side Tools',
          paragraphs: [
            'Modern browsers are capable of decoding, transforming, and re-encoding media files directly on your device. Our browser utilities rely on four standard APIs:',
          ],
          bullets: [
            'File API & Blobs: Reads binary file data directly from your local selection, drag-and-drop, or clipboard paste without making network calls.',
            'HTML5 Canvas 2D: Performs offscreen drawing, geometric clipping paths (circles, polygons, stars), and image re-encoding into PNG, WebP, or JPEG.',
            'Web Workers: Moves CPU-intensive compression off the main UI thread so the page stays smooth and responsive.',
            'Blob Object URLs: Creates temporary in-memory preview URLs (blob:...) that are revoked automatically when you switch files or close the tab.',
          ],
        },
        {
          id: 'local-vs-server',
          heading: '3. Client-Side vs. Server-Side Processing',
          paragraphs: [
            'Client-side processing is not a silver bullet for every workload. Knowing the trade-offs helps you choose the right tool for the job.',
          ],
          table: {
            headers: ['Factor', 'Browser-Local Processing', 'Remote Server Processing'],
            rows: [
              ['File Privacy', 'Files remain in local browser memory', 'Files travel over the network and touch remote storage'],
              ['Turnaround Time', 'No upload/download delay; near-instant for typical files', 'Depends on upload bandwidth and server queues'],
              ['Heavy Workloads', 'Bounded by local device RAM and CPU (especially on mobile)', 'Can leverage multi-core cloud servers or GPUs'],
              ['Offline Support', 'Works offline once the page assets are loaded', 'Requires continuous internet connectivity'],
            ],
          },
        },
        {
          id: 'how-to-verify',
          heading: '4. How to Verify "No Upload" Yourself in 30 Seconds',
          paragraphs: [
            'You never have to take any website at its word. You can verify local execution in any desktop browser:',
          ],
          bullets: [
            'Step 1: Open the tool page, press F12 (or right-click → Inspect), open the Network tab, and clear the log.',
            'Step 2: Drop a test image into the tool, run compression or cropping, and click Download.',
            'Step 3: Inspect the Network log. A large POST/PUT request (hundreds of KB or MB) indicates a file upload; only tiny static asset or anonymous counter pings confirm the file stayed local.',
          ],
        },
      ],
      limitations: [
        'Browser memory is finite: extremely large images (over 20 MB or tens of thousands of pixels) may be downscaled or rejected on mobile devices to avoid crashes.',
        'Tools that store user preferences in localStorage (such as AI Quota Tracker) lose unexported data if you clear site storage or use incognito mode—export JSON backups regularly.',
      ],
      keyTakeaways: [
        'Use verified browser-local tools whenever handling private photos, internal screenshots, or unpublished designs.',
        'You can independently confirm zero-upload claims in under a minute using the browser Network panel.',
        'Clear privacy means separating file processing (100% local) from standard website telemetry or ad scripts, and disclosing both honestly.',
      ],
    },
    {
      slug: 'image-format-compression-guide',
      category: 'Image Processing',
      title: 'JPG vs PNG vs WebP vs HEIC: A Practical Web Image Compression Guide',
      summary:
        'Learn how lossy and lossless compression work, when to pick each format, and how to shrink blog and UI images without turning text blurry.',
      audience: 'Developers, technical writers, designers, and site owners',
      readingTime: '7 min read',
      publishedAt: '2026-11-28',
      updatedAt: '2026-11-28',
      relatedToolHref: '/imgcompress',
      relatedToolLabel: 'Open Local Image Compressor',
      sections: [
        {
          id: 'why-image-size-matters',
          heading: '1. Why Image Optimization Directly Impacts Page Speed',
          paragraphs: [
            'On most blogs, documentation sites, and product landing pages, images account for more than half of total page weight. Uploading an unedited 5 MB phone photo degrades Largest Contentful Paint (LCP) and wastes mobile data.',
            'Good optimization is not about dragging the quality slider as low as possible. Picking the wrong format can introduce ugly text halos or even produce a larger file than you started with.',
          ],
        },
        {
          id: 'lossy-vs-lossless',
          heading: '2. Lossy vs. Lossless Compression Explained',
          paragraphs: [
            'Every web image format balances fidelity against compression ratio using one of two strategies:',
          ],
          bullets: [
            'Lossy compression (JPEG, lossy WebP): Discards subtle color variations the human eye barely notices, cutting photo sizes by 60%–85%. Best for photographs and rich gradients.',
            'Lossless compression (PNG, lossless WebP): Preserves every pixel verbatim with zero artifacts, at the cost of larger file sizes on complex photos. Best for UI screenshots, code blocks, icons, and transparent graphics.',
          ],
        },
        {
          id: 'format-matrix',
          heading: '3. Practical Format Selection Matrix',
          paragraphs: [
            'Use this quick reference before publishing images to the web:',
          ],
          table: {
            headers: ['Image Type', 'Recommended Format', 'Suggested Settings', 'Common Mistake'],
            rows: [
              ['Blog photos & hero banners', 'WebP or JPEG', '75%–85% quality, max width 1024px–1600px', 'Uploading 4000px originals or saving photos as PNG'],
              ['App UI & code screenshots', 'PNG or high-quality WebP', '85%+ quality to keep text edges crisp', 'Over-compressing JPEG and creating fuzzy text halos'],
              ['Circle avatars & transparent icons', 'PNG or WebP', 'Preserve Alpha transparency', 'Exporting as JPEG and getting solid white/black corners'],
              ['iPhone HEIC photos', 'Convert locally to JPEG', 'Decode HEIC to JPEG locally, then tune quality', 'Uploading raw HEIC to forms that reject the format'],
            ],
          },
        },
        {
          id: 'practical-workflow',
          heading: '4. A Simple Three-Step Optimization Workflow',
          paragraphs: [
            'Before publishing an article or uploading assets, follow this sequence: crop first, size appropriately, then tune quality.',
          ],
          bullets: [
            'Crop unnecessary margins first: Fewer pixels mean fewer bytes before compression even starts.',
            'Right-size dimensions: Most article body layouts render images under 800–1024px wide; shipping 4K originals rarely adds visible value.',
            'Inspect at 100% zoom: Start around 80% quality and adjust until file size drops noticeably without visible banding or soft text.',
          ],
        },
      ],
      limitations: [
        'Browser Canvas re-encoding targets web and everyday sharing—not CMYK print pipelines or preserving full camera EXIF metadata.',
        'Re-compressing an already heavily optimized PNG icon in the browser may yield little reduction or slightly larger output.',
      ],
      keyTakeaways: [
        'Use lossy JPEG/WebP (75%–85%) for photos and PNG/WebP for crisp screenshots or transparent graphics.',
        'Sensible resolution limits usually save more bytes than harsh low-quality compression.',
        'Convert Apple HEIC photos locally in the browser to avoid compatibility issues without exposing private photos.',
      ],
    },
    {
      slug: 'shape-cropping-transparent-exports',
      category: 'Image Processing',
      title: 'Circle Avatars & Transparent Exports: Avoiding PNG and WebP Pitfalls',
      summary:
        'Practical guidance on geometric shape cropping, aspect ratios, transparent alpha channels, and keeping custom polygon cutouts razor sharp.',
      audience: 'Creators, product teams, and website owners',
      readingTime: '5 min read',
      publishedAt: '2026-11-28',
      updatedAt: '2026-11-28',
      relatedToolHref: '/imgcrop',
      relatedToolLabel: 'Open Local Shape Cropper',
      sections: [
        {
          id: 'why-shape-cropping',
          heading: '1. When You Need an Actual Cropped Shape Instead of CSS',
          paragraphs: [
            'On your own website, CSS border-radius can mask a square image into a circle. However, when inserting visuals into slide decks, documents, newsletters, or third-party platforms that do not apply custom masks, you need an exported file with genuine transparent corners.',
          ],
        },
        {
          id: 'common-shapes-and-ratios',
          heading: '2. Matching Shapes and Ratios to Your Use Case',
          paragraphs: [
            'Consistent geometry makes documentation and profiles look intentional:',
          ],
          bullets: [
            'Circle (1:1): The standard for profile avatars, author bios, and team grids—center the subject with slight headroom.',
            'Squircle: Smooth app-icon curvature that feels softer than a standard rounded rectangle, ideal for tool badges.',
            'Fixed-ratio Rounded Rectangles (16:9 / 4:3 / 3:2): Keeps blog screenshots and tutorial illustrations visually uniform.',
            'Custom Polygons: Great for slanted editorial cutouts or irregular visual highlights using 3 or more non-intersecting vertices.',
          ],
        },
        {
          id: 'transparency-pitfalls',
          heading: '3. Three Common Transparency Mistakes',
          paragraphs: [
            'If your circular crop still shows solid corners on a dark slide, one of these three issues is usually responsible:',
          ],
          bullets: [
            'Exporting as JPEG: JPEG has no alpha channel and fills outer corners with a solid color. Always choose PNG or WebP for non-rectangular shapes.',
            'Messaging app re-compression: Some chat apps convert transparent PNGs to opaque JPEGs unless sent as an uncompressed file attachment.',
            'Over-zooming tiny sources: Cropping a tiny region from a low-res image magnifies jagged edges. Start with a reasonably sharp source.',
          ],
        },
      ],
      limitations: [
        'Geometric and polygon cropping uses clean vector clipping paths rather than AI hair-level background segmentation.',
        'Images exceeding 4096px per edge are downscaled locally to keep mobile browser memory usage safe.',
      ],
      keyTakeaways: [
        'Always pick PNG or WebP when exporting circles, stars, hexagons, or custom polygons with transparent corners.',
        'Standardize documentation screenshots on 16:9 or 4:3 ratios for cleaner layouts.',
        'Keep custom polygon edges non-intersecting to ensure clean, predictable clipping masks.',
      ],
    },
    {
      slug: 'qr-code-and-ai-quota-workflows',
      category: 'AI & Productivity',
      title: 'Static QR Codes & Multi-Platform AI Quota Workflows',
      summary:
        'How to generate reliable permanent QR codes (SVG vs PNG, quiet zones, error correction) and build a lightweight local habit for tracking AI usage limits.',
      audience: 'AI power users, developers, marketers, and event organizers',
      readingTime: '6 min read',
      publishedAt: '2026-11-28',
      updatedAt: '2026-11-28',
      relatedToolHref: '/aiquota',
      relatedToolLabel: 'Open AI Quota Tracker',
      sections: [
        {
          id: 'static-qr-best-practices',
          heading: '1. Four Rules for Reliable Static QR Codes',
          paragraphs: [
            'A QR code that fails to scan on a printed poster or conference slide is completely preventable if you follow four technical basics:',
          ],
          bullets: [
            'Use static QR codes for permanent links: Encoding your real URL directly means the code will never break if a third-party redirect service shuts down.',
            'Preserve the 4-module quiet zone: Scanners rely on the white border around the pattern to detect edges—never crop tightly into the black modules.',
            'Keep URLs short and clean: Removing unnecessary tracking parameters produces fewer modules and faster camera focus from a distance.',
            'Use PNG for screens, SVG for print: A crisp 1024×1024 PNG works great in slides and docs; always hand vector SVG files to print designers.',
          ],
        },
        {
          id: 'why-track-ai-quotas',
          heading: '2. Why Track Multi-Platform AI Quotas Manually?',
          paragraphs: [
            'Modern AI workflows rarely live on a single platform. You might combine ChatGPT or Claude for writing and code, Midjourney for imagery, and several specialized services with daily free tiers or expiring check-in credits.',
            'Because each vendor uses different reset schedules—daily message caps, monthly Fast GPU hours, or 24-hour check-in bonuses—a single local dashboard lets you see remaining capacity at a glance without handing API keys or login cookies to a third-party aggregator.',
          ],
        },
        {
          id: 'quota-workflow-tips',
          heading: '3. Keeping Your Local Quota Board Low-Friction',
          paragraphs: [
            'Manual trackers only stick when they take seconds to update:',
          ],
          bullets: [
            'Track only your bottleneck limits: Focus on quotas you actually risk hitting or check-in rewards that expire—skip unlimited features.',
            'Add official platform links to each card: Turn the tracker into your daily AI launchpad so checking remaining quota and opening the tool happen in one place.',
            'Export a JSON backup monthly: Storing everything in localStorage maximizes privacy, and a periodic JSON export protects against accidental cache clears or device switches.',
          ],
        },
      ],
      limitations: [
        'Static QR codes cannot be edited after printing—double-check the target URL with your phone camera before sending files to print.',
        'AI Quota Tracker is intentionally manual and does not pull live usage via third-party APIs.',
      ],
      keyTakeaways: [
        'Choose browser-generated static QR codes for permanent, tracker-free links, and export SVG for any print use.',
        'Track only meaningful AI limits and expiring daily check-ins to keep manual updates effortless.',
        'Pair localStorage privacy with periodic JSON exports for safe cross-device migration.',
      ],
    },
    {
      slug: 'image-format-conversion-matrix-guide',
      category: 'Image & Media',
      title: 'HEIC, WebP, SVG, ICO & AVIF: Practical Guide to Browser-Local Image Conversion',
      summary:
        'A hands-on guide to preserving Display P3 colors in HEIC-to-JPG, avoiding size blow-ups between JPG/PNG/WebP, vectorizing logos to SVG, and packing multi-size favicon.ico files locally.',
      audience: 'Creators, developers, and everyday users handling cross-platform image workflows',
      readingTime: '6 min read',
      publishedAt: '2026-11-29',
      updatedAt: '2026-11-29',
      relatedToolHref: '/convert',
      relatedToolLabel: 'Open Image Format Converter',
      sections: [
        {
          id: 'heic-color-accuracy',
          heading: '1. Why HEIC to JPG Can Look Washed Out — and How Display P3 ICC Fixes It',
          paragraphs: [
            'Modern iPhones capture HEIC photos in the Apple Display P3 wide color gamut. Many browser converters decode HEIC pixels onto an sRGB canvas and export JPEG without the original ICC color profile, causing viewers to misinterpret Display P3 numbers as sRGB and render noticeably duller, grayer colors.',
            'Our local converter decodes iOS 18+ HEIC photos with a modern libheif WebAssembly engine, extracts the original Display P3 ICC profile from the HEIF `colr` box, and injects it into the output JPEG APP2 segment so colors stay vibrant across macOS, iOS, and modern browsers.',
          ],
        },
        {
          id: 'raster-format-choices',
          heading: '2. Choosing the Right Target Format (JPG, PNG, WebP, AVIF)',
          paragraphs: [
            'Matching the target format to your actual destination avoids both compatibility errors and unexpected file-size blow-ups:',
          ],
          table: {
            headers: ['Common Scenario', 'Recommended Pair', 'Key Tip'],
            rows: [
              ['Sharing iPhone photos on Windows or upload forms', 'HEIC → JPG', 'Universal compatibility; 88% quality balances detail and size'],
              ['Opening web-saved WebP or AVIF in desktop apps', 'WebP/AVIF → PNG or JPG', 'Use PNG if transparency is needed; JPG for smaller photos'],
              ['Improving website Core Web Vitals (LCP)', 'JPG/PNG → WebP / AVIF', '25–50% smaller than JPG while WebP also keeps alpha transparency'],
              ['Converting a 20MP JPG photo to lossless PNG', 'Use WebP instead unless required', 'Lossless PNG on noisy high-res photos can expand file size 8–10×'],
            ],
          },
        },
        {
          id: 'svg-and-ico-workflows',
          heading: '3. Vector SVG Conversions & Multi-Size Favicon (ICO) Packing',
          paragraphs: [
            'Vector graphics and app/site icons need different handling than photographs:',
          ],
          bullets: [
            'SVG to PNG / WebP / JPG: Pick 3x or 4x scale for small icons so rasterization stays razor-sharp on Retina displays; set a custom background fill color when exporting transparent white logos to JPG.',
            'PNG / JPG / WebP to SVG: Use Vector Trace (2 colors for monochrome marks, 8 for flat logos, 16 for richer illustrations) to produce scalable <path> vectors; switch to Embedded mode for complex photos when an .svg file is strictly required.',
            'Multi-size favicon.ico: Export PNG or SVG with the default Multi-Size bundle (16–256px) to build a standards-compliant binary .ico container for all browsers and Windows.',
          ],
        },
        {
          id: 'batch-and-compress-handoff',
          heading: '4. Batch Queue, ZIP Export & One-Click Handoff to Image Compressor',
          paragraphs: [
            'Upload up to 30 images at once (30 MB each) to inspect thumbnails, verify detected source → target badges, tweak settings, and convert the whole batch or individual files locally. Multi-file outputs can be saved in one click as a single UTF-8 ZIP archive so browsers never block parallel downloads.',
            'When a batch contains a file that already matches the target format (such as a .jpg inside a JPG batch), the converter passes the original file through losslessly and offers a one-click Compress button that hands the image directly to our Local Image Compressor via local IndexedDB—with zero server uploads.',
          ],
        },
      ],
      limitations: [
        'Client-side AVIF encoding depends on browser support (supported in Chrome, Edge, and modern Firefox). On browsers without AVIF encoding, switch to WebP with one click.',
        'Standard SDR JPEG preserves Display P3 wide-gamut colors from iPhone HEIC photos, while Apple HDR Gain Map highlights normalize to SDR brightness.',
      ],
      keyTakeaways: [
        'Pick target formats by goal: JPG for universal photos, PNG for lossless transparency, WebP for web speed, and ICO/SVG for crisp icons.',
        'Use Download ZIP for batches of 2+ images to avoid browser multi-download prompts.',
        'Use the one-click Compress handoff whenever an image is already in the right format and just needs smaller weight.',
      ],
    },
    {
      slug: 'image-grid-splitting-guide',
      category: 'Image & Media',
      title: 'Grid Image Splitting Guide: 3×3 Social Grids, Long Strips & Sprite Sheets Without Quality Loss',
      summary:
        'Learn how to split images into pixel-exact 3×3 Instagram grids, drag custom split lines for unequal photo collages, slice crisp vertical long images, and export ordered ZIP archives right in your browser.',
      audience: 'Social media creators, designers, indie game developers, and educators',
      readingTime: '5 min read',
      publishedAt: '2026-12-04',
      updatedAt: '2026-12-04',
      relatedToolHref: '/imgsplit',
      relatedToolLabel: 'Open Local Image Splitter',
      sections: [
        {
          id: 'common-grid-layouts',
          heading: '1. Recommended Grid Presets by Platform & Use Case',
          paragraphs: [
            'Choosing the right grid layout upfront keeps every tile sharp and properly proportioned inside its destination feed or engine:',
          ],
          table: {
            headers: ['Use Case', 'Recommended Grid', 'Key Tip'],
            rows: [
              ['Instagram / WeChat Moments 9-grid', '3 × 3 (9 tiles)', 'Start with a 1:1 square photo so every tile stays evenly framed'],
              ['Seamless horizontal carousel panorama', '1 × 3 (3 tiles)', 'Use a wide 3:1 image so swiping across slides feels continuous'],
              ['Tall infographics, comics & long posters', '3 × 1 to 8 × 1', 'Slice vertically into readable cards so platforms stop blurring text'],
              ['Pose sheets, sprite sheets & tilemaps', '4 × 4, 5 × 5, or custom', 'Zoom-preview the source grid overlay to verify cut lines before exporting ZIP'],
            ],
          },
        },
        {
          id: 'pixel-exact-no-gaps',
          heading: '2. Avoiding 1px Seams When Dimensions Are Not Evenly Divisible',
          paragraphs: [
            'Naive splitters floor `width / cols` for every tile—turning a 1000 px wide image split into 3 columns into three 333 px tiles and silently dropping the final 1 px column, which introduces visible seams when stitched back together.',
            'Our Local Image Splitter computes continuous rounded boundary coordinates across the full width and height so adjacent tiles align pixel-for-pixel and sum to the exact original dimensions.',
            'For photo collages or posters whose panels are not equally sized, switch to Custom or simply drag any horizontal or vertical red split line directly on the source image using the live pixel readout—and click Reset Equal anytime to restore uniform spacing.',
          ],
        },
        {
          id: 'format-and-quality-tips',
          heading: '3. PNG vs WebP vs JPG (and Why PNG Has No Quality Slider)',
          paragraphs: [
            'Picking the right export format balances crisp edges, transparency, and file weight:',
          ],
          bullets: [
            'PNG (Lossless): Keeps alpha transparency and razor-sharp text/line art—ideal for UI slices, sprite sheets, and print tiling. Because PNG is lossless, browser Canvas export ignores quality percentages and always outputs full lossless fidelity.',
            'WebP (Compact + Alpha): Delivers much smaller files than PNG or JPG at comparable visual quality while preserving transparency—great for web grid layouts.',
            'JPG (Universal Social Compatibility): Ideal for photo grids and mobile sharing at 88%–95% quality. Transparent pixels are automatically filled with white so they never turn black.',
          ],
        },
        {
          id: 'preview-and-batch-zip',
          heading: '4. Full-Resolution Inspection & Sequentially Named ZIP Export',
          paragraphs: [
            'Before downloading, click the Source & Split Grid image to zoom-inspect cut lines at full size (with a one-click grid overlay toggle), or click any tile in Split Preview to inspect it individually and step through tiles with the left/right arrow keys.',
            'Save a single tile via its corner icon or modal button, or click Download All to package every tile locally into an uncompressed UTF-8 ZIP named sequentially (`filename_01_r1c1.ext`), avoiding browser multi-download blockers and keeping posting order effortless.',
          ],
        },
      ],
      limitations: [
        'Images up to 20 MB are supported; extreme images exceeding 8192 px on any side are downscaled safely to prevent mobile browser OOM.',
        'Animated GIFs are split using their first static frame because native Canvas decoding extracts a single frame.',
      ],
      keyTakeaways: [
        'Use 1:1 images for 3×3 social grids and vertical N×1 slices to keep long infographic text sharp on mobile feeds.',
        'Zoom-check the source grid overlay before exporting to confirm no faces or labels sit on a cut line.',
        'Choose PNG/WebP for transparent or design assets, JPG (~90% quality) for social photo grids, and ZIP export for reliable ordered saving.',
      ],
    },
    {
      slug: 'barcode-formats-and-printing-guide',
      category: 'Productivity Workflows',
      title: 'Barcode Format Selection & Printing Guide: CODE128, EAN-13, UPC-A & ITF-14',
      summary:
        'A practical walkthrough of 1D barcode standards, check-digit validation, quiet-zone margins, color contrast, and PNG vs SVG print exports.',
      audience: 'E-commerce operators, warehouse & logistics teams, packaging designers, and developers',
      readingTime: '6 min read',
      publishedAt: '2026-12-05',
      updatedAt: '2026-12-05',
      relatedToolHref: '/barcode',
      relatedToolLabel: 'Open Local Barcode Generator',
      sections: [
        {
          id: 'choose-right-format',
          heading: '1. Picking the Right 1D Barcode Standard',
          paragraphs: [
            'Every barcode standard defines strict character sets and lengths tailored to specific scanners and industries. Choosing the right one up front prevents costly relabeling:',
          ],
          bullets: [
            'CODE128 (Best all-rounder): Encodes all standard ASCII characters at high density—ideal for internal SKUs, asset tags, shipping labels, and warehouse bins.',
            'EAN-13 (Global retail): Fixed 13 numeric digits (enter 12 digits to auto-compute the check digit), standard for worldwide retail POS checkout.',
            'UPC-A (North American retail): Fixed 12 numeric digits, standard across US and Canadian retail packaging.',
            'CODE39 (Documents & forms): Supports digits, uppercase A–Z, and basic symbols; widely used for archiving, work orders, and healthcare labels.',
            'ITF-14 (Shipping cartons): Fixed 14 numeric digits with thick bars designed to survive corrugated cardboard printing and warehouse handling.',
          ],
        },
        {
          id: 'quiet-zone-and-contrast',
          heading: '2. Why a Barcode Scans on Screen but Fails on Paper',
          paragraphs: [
            'Most scan failures come from layout or print contrast issues rather than encoding bugs:',
          ],
          bullets: [
            'Missing quiet zone: Leave clear blank margins on both sides (at least 10px) so scanners can detect the start and stop patterns reliably.',
            'Low contrast or red-on-white bars: Red-laser scanners cannot read red bars against white paper. Stick to dark black bars on a solid white background.',
            'Blurry raster scaling: Use crisp 2x PNG exports for spreadsheets and documents, and always deliver vector SVG files for commercial label or packaging print runs.',
          ],
        },
        {
          id: 'retail-compliance',
          heading: '3. Check Digits & Commercial Retail Compliance',
          paragraphs: [
            'When you enter 12 digits for EAN-13 (or 11 for UPC-A), our browser-local generator automatically computes the Modulo 10 check digit. If you type a full 13-digit number with an incorrect final digit, the validator flags it immediately.',
            'Remember that while our tool generates compliant graphics, products entering official retail stores or major marketplaces must use a company prefix registered with GS1.',
          ],
        },
      ],
      limitations: [
        '1D barcodes are designed for compact IDs and ASCII strings; for URLs or Unicode/Chinese text, use a static QR code instead.',
        'Minimum scannable bar width varies by printer DPI and scanner type—always test a printed sample with your target scanner before mass production.',
      ],
      keyTakeaways: [
        'Use CODE128 for internal inventory, EAN-13 / UPC-A for retail packaging, and ITF-14 for outer shipping cartons.',
        'Ample quiet-zone margins, black-on-white contrast, and SVG exports for print are the three pillars of reliable scanning.',
        'Generating barcodes locally in your browser keeps internal SKUs and tracking numbers off third-party servers.',
      ],
    },
    {
      slug: 'code-and-prompt-card-guide',
      category: 'Dev & Writing',
      title: 'Code & AI Prompt Card Design Guide: Aspect Ratios, Diff Highlights & Export Formats',
      summary:
        'Practical recommendations for turning code snippets and AI prompts into crisp shareable visuals for tech blogs, GitHub READMEs, X/Twitter, and slides—covering ratios, themes, diff marks, and PNG/WebP/SVG exports.',
      audience: 'Developers, technical writers, prompt engineers, and creators',
      readingTime: '5 min read',
      publishedAt: '2026-12-05',
      updatedAt: '2026-12-05',
      relatedToolHref: '/codecard',
      relatedToolLabel: 'Open Code & Prompt Card Generator',
      sections: [
        {
          id: 'why-cards-work',
          heading: '1. Why Visual Cards Outperform Plain Text on Social Feeds',
          paragraphs: [
            'On X/Twitter, newsletters, and social feeds, pasting raw code blocks or multi-section AI prompts often breaks indentation and strips syntax colors. A macOS-framed card with balanced padding and crisp syntax highlighting immediately anchors reader attention.',
            'Compared to raw IDE screenshots, a browser-local card generator keeps typography uniform, hides noisy sidebars or private file paths, and exports exact 2x/3x Retina images in seconds.',
          ],
        },
        {
          id: 'platform-ratio-matrix',
          heading: '2. Recommended Ratios, Backdrops & Themes by Channel',
          paragraphs: [
            'Choosing the right canvas ratio and backdrop up front prevents awkward auto-cropping on target platforms:',
          ],
          table: {
            headers: ['Channel', 'Recommended Ratio & Backdrop', 'Theme & Scale'],
            rows: [
              ['Tech Blogs & GitHub READMEs', 'Auto ratio + Pure White / Pure Black or Transparent', 'Midnight / GitHub Light at 2x WebP or PNG'],
              ['X / Twitter Dev Threads', '16:9 ratio + Sunset or Ocean gradient', 'Tokyo Night / Dracula at 2x PNG'],
              ['Portrait Social Cards', '3:4 Portrait + Candy or Coral gradient', 'Warm Paper / Midnight, 15–16px font, 2x PNG'],
              ['Slides & Figma Decks', '4:3 or Transparent floating window', 'Vector SVG or 3x Transparent PNG'],
            ],
          },
        },
        {
          id: 'diff-and-prompt-tips',
          heading: '3. Guiding the Reader with Line Marks & Prompt Highlighting',
          paragraphs: [
            'The best code visuals focus on 8–20 lines that illustrate one clear idea rather than dumping an entire file:',
          ],
          bullets: [
            'Focus & Diff Marks: Use plain numbers (2, 5-7) for blue focus lines, + prefixes (+8) for green added/recommended lines, and - prefixes (-3) for red removed/anti-pattern lines.',
            'Prompt Mode Styling: Switching to Prompt Card automatically highlights # headings, {{variables}}, [placeholders], <tags>, **bold** text, and Role:/Goal:/Constraints: prefixes.',
            'Zero White Corners: When exporting a background-free code block for platforms that flatten alpha to white, set Window radius to 0px for a clean edge-to-edge solid rectangle.',
          ],
        },
        {
          id: 'format-and-workflow',
          heading: '4. Choosing PNG, WebP, or SVG & Local Compression Handoff',
          paragraphs: [
            '2x PNG is the safest all-around default for social feeds and READMEs. For personal tech blogs where page weight matters, 2x WebP typically cuts file size by 50%–70% with virtually identical clarity. Export SVG whenever you need infinite scaling in Keynote, PowerPoint, or Figma.',
            'If a 3x PNG feels heavier than needed, click "Send to Compressor" below the preview to hand the file straight to our Local Image Compressor via browser-local IndexedDB—still with zero server uploads.',
          ],
        },
      ],
      limitations: [
        'Keep cards to roughly 5–30 lines for comfortable mobile readability; split longer tutorials into multiple focused cards.',
        'Local Canvas rendering relies on installed system monospace and sans-serif fonts, so glyph metrics may vary slightly across operating systems.',
      ],
      keyTakeaways: [
        'Match canvas ratio to your destination first (16:9, 3:4, or Auto) before tweaking padding and font size.',
        'Use focus and + / - diff line marks to make before-and-after code comparisons immediately scannable.',
        'Everything runs 100% locally in your browser—proprietary code and private prompts never leave your device.',
      ],
    },
    {
      slug: 'video-to-gif-optimization-guide',
      category: 'Images & Media',
      title: 'Local Video to GIF Guide: Mastering FPS, Resolution & File Size',
      summary:
        'Practical presets and optimization techniques for converting MP4, WebM, and MOV clips into crisp, lightweight GIFs for chat stickers, social posts, README demos, and code screencasts.',
      audience: 'Developers, product builders, content creators, and everyday users',
      readingTime: '5 min read',
      publishedAt: '2026-12-05',
      updatedAt: '2026-12-05',
      relatedToolHref: '/videogif',
      relatedToolLabel: 'Open Local Video to GIF Converter',
      sections: [
        {
          id: 'why-gif-grows-large',
          heading: '1. Why Short Videos Turn into Large GIFs',
          paragraphs: [
            'Modern MP4 and WebM videos rely on inter-frame compression—storing only what changes between frames—so a 10-second 1080p clip can fit in 3 MB. GIF, by contrast, stores full indexed 256-color frames, so file size scales roughly with width × height × total frames.',
            'Halving the output width cuts pixel count by 75%, and dropping from 24 fps to 12 fps halves the frame count. Focusing on clip length, width, and FPS gives you the cleanest size reductions.',
          ],
        },
        {
          id: 'preset-selection-matrix',
          heading: '2. Recommended Settings Across 6 Common Use Cases',
          paragraphs: [
            'Start with a preset matched to your target channel to balance crispness and load speed:',
          ],
          table: {
            headers: ['Destination', 'Width', 'FPS', 'Palette & Dither'],
            rows: [
              ['WeChat Stickers', '240 px', '10 fps', '128 colors + Dither On (stays under 1 MB easily)'],
              ['Discord / Slack', '320 px', '12 fps', '128 colors + Dither On'],
              ['Social Posts (X / Feeds)', '480 px', '12 fps', '256 colors + Dither On'],
              ['Blog / GitHub README', '640 px', '12 fps', '256 colors + Dither On'],
              ['High-Detail UI Demo', '800 px', '15 fps', '256 colors + Dither On'],
              ['Code / Terminal Screencast', '640 px', '8 fps', '64 colors + Dither Off (sharp text, ~60% smaller)'],
            ],
          },
        },
        {
          id: 'practical-workflow-tips',
          heading: '3. Four Practical Tips for Crisper, Lighter GIFs',
          paragraphs: [
            'Small workflow adjustments during trimming and export make a noticeable difference in both quality and weight:',
          ],
          bullets: [
            'Scrub frame-accurately on the filmstrip: drag the left/right red handles to see the exact target frame and frame number live, or drag the middle selection to pan the entire window.',
            'Use 1.5x or 2x speed for UI walkthroughs: speeding up routine clicks under More Options makes product demos snappier while cutting total frames.',
            'Use the one-click Smaller button after generating: instead of lossy re-compression, it steps down width, FPS, and colors and re-encodes cleanly from the original video while preserving full animation.',
            'Turn off dithering for flat UI or terminal clips: ordered dithering smooths gradients in live-action footage, whereas turning it off on flat backgrounds keeps text crisp and shrinks LZW output.',
          ],
        },
        {
          id: 'browser-codec-compatibility',
          heading: '4. Local Browser Format Compatibility',
          paragraphs: [
            'Because processing stays 100% inside your browser without uploading files, format support follows your browser’s built-in video decoder. H.264 MP4 and WebM work reliably across Chrome, Edge, Firefox, and Safari, while MOV recordings work best in Safari.',
            'If an MKV, AVI, or unsupported HEVC (H.265) file cannot be played by your browser, re-export it as a standard H.264 MP4 first.',
          ],
        },
      ],
      limitations: [
        'Each export is capped at 30 seconds, 360 frames, and 960 px width to keep desktop and mobile browser memory stable.',
        'GIF has no audio track and supports up to 256 colors per frame. To extract a static PNG or WebP cover image, click Convert → right from the result bar.',
      ],
      keyTakeaways: [
        'Trim clip duration first, then lower width, then adjust FPS and palette colors.',
        'For terminal or code screencasts, 640p · 8fps · 64 colors · Dither Off gives sharp text and tiny files.',
        'All decoding and encoding run locally with zero uploads, plus one-click Smaller re-encoding in place.',
      ],
    },
  ],
};

export function getAllGuides(locale: string): GuideArticle[] {
  const list = GUIDES_DATA[locale === 'en' ? 'en' : 'zh'];
  return [...list].sort((a, b) => {
    const byPublished = b.publishedAt.localeCompare(a.publishedAt);
    if (byPublished !== 0) return byPublished;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function getGuideBySlug(locale: string, slug: string): GuideArticle | undefined {
  return getAllGuides(locale).find((g) => g.slug === slug);
}

export function getAllGuideSlugs(): string[] {
  return GUIDES_DATA.zh.map((g) => g.slug);
}
