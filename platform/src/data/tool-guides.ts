export interface ToolFeature {
  title: string;
  desc: string;
}

export interface ToolStep {
  title: string;
  desc: string;
}

export interface ToolComparison {
  title: string;
  description: string;
  headers: string[];
  rows: string[][];
}

export interface ToolFaq {
  question: string;
  answer: string;
}

export interface RelatedToolLink {
  name: string;
  desc: string;
  href: string;
}

export interface RelatedGuideLink {
  title: string;
  desc: string;
  href: string;
}

export interface ToolGuideContent {
  slug: 'imgcompress' | 'imgcrop' | 'imgsplit' | 'qrcode' | 'barcode' | 'codecard' | 'videogif' | 'aiquota';
  path: string;
  name: string;
  applicationCategory: string;
  overviewTitle: string;
  overview: string;
  features: ToolFeature[];
  howToTitle: string;
  steps: ToolStep[];
  comparison?: ToolComparison;
  howItWorksTitle: string;
  howItWorksParagraphs: string[];
  privacyTitle: string;
  privacyPoints: string[];
  useCases: string[];
  limitations: string[];
  faqs: ToolFaq[];
  relatedTools: RelatedToolLink[];
  relatedGuides: RelatedGuideLink[];
}

const TOOL_GUIDES: Record<'zh' | 'en', Record<ToolGuideContent['slug'], ToolGuideContent>> = {
  zh: {
    imgcompress: {
      slug: 'imgcompress',
      path: '/imgcompress',
      name: '本地图片压缩器',
      applicationCategory: 'MultimediaApplication',
      overviewTitle: '浏览器本地图片体积优化',
      overview:
        '在浏览器本地完成图片压缩与尺寸优化，支持实时调节质量并对比前后画质，原图全程不上传服务器。',
      features: [
        {
          title: '多格式输入支持',
          desc: '支持 JPG、PNG、WebP、BMP，以及 iPhone 拍摄的 HEIC / HEIF 照片（在本地自动转为 JPEG 后压缩）。',
        },
        {
          title: '质量滑块实时调节',
          desc: '可按需求调节压缩质量系数，在文件体积与画面清晰度之间找到合适平衡。',
        },
        {
          title: '原图与压缩图对比',
          desc: '并排展示压缩前后的文件大小、压缩率以及大图预览，方便肉眼检查细节损失。',
        },
        {
          title: '拖拽、点击与剪贴板粘贴',
          desc: '支持直接拖拽文件、选择本地文件或使用快捷键粘贴截图，减少操作步骤。',
        },
      ],
      howToTitle: '如何使用图片压缩器',
      steps: [
        {
          title: '导入本地图片',
          desc: '将图片拖入虚线区域、点击选择文件，或直接 Ctrl/Cmd + V 粘贴剪贴板中的截图（单文件上限 20 MB）。',
        },
        {
          title: '等待本地解码',
          desc: '普通格式会立即开始压缩；如果是 HEIC / HEIF 照片，浏览器会先在本地将其解码转换为标准 JPEG。',
        },
        {
          title: '调整压缩质量',
          desc: '拖动质量滑块观察压缩后文件大小变化，点击预览图可放大对比原图与压缩图的细节差异。',
        },
        {
          title: '导出优化后的图片',
          desc: '确认画质和体积符合要求后，点击下载按钮即可将结果保存到本地设备。',
        },
      ],
      comparison: {
        title: '常见图片格式与压缩特性对比',
        description:
          '不同图片格式的编码原理不同，选择合适的原始格式与压缩质量，往往比一味拉低质量滑块更有效。',
        headers: ['格式', '压缩方式', '透明通道', '典型适用场景'],
        rows: [
          ['JPEG / JPG', '有损压缩', '不支持', '实拍照片、博客配图、色彩渐变丰富的封面图'],
          ['PNG', '无损压缩', '支持', '界面截图、图标、需要保留清晰文字边缘或透明背景的图片'],
          ['WebP', '支持有损与无损', '支持', '现代网站配图，同等观感下通常比 JPG 和 PNG 更小'],
          ['HEIC / HEIF', '高效有损压缩', '支持', '苹果设备相册原图，本工具会在本地转为 JPEG 以便跨平台使用'],
        ],
      },
      howItWorksTitle: 'Web Worker 与本地 Canvas 重编码',
      howItWorksParagraphs: [
        '页面通过浏览器 File API 读取图片，在独立的 Web Worker 线程中调用 browser-image-compression 完成尺寸约束（长边上限 1024px）与质量重编码，避免卡顿页面。',
        '针对 HEIC / HEIF 照片，按需加载 heic2any 在本地解码，并通过临时 Blob Object URL 渲染预览。',
      ],
      privacyTitle: '你的图片始终留在本地设备',
      privacyPoints: [
        '原图与压缩结果全程留在本机浏览器内存，不上传至任何服务器。',
        '页面不持久化保存图片，刷新或关闭标签页后内存自动释放。',
        '服务端仅记录匿名访问与下载次数，不含文件名或图像数据。',
      ],
      useCases: [
        '博客文章与技术文档配图瘦身，加快网页首屏加载速度（LCP）。',
        '将手机拍摄的高体积 HEIC / JPG 照片快速压缩，满足招聘、报销或表单系统的文件大小限制。',
        '处理包含合同、证件或内部界面信息的敏感截图时，避免将原图上传到不可控的在线压缩网站。',
      ],
      limitations: [
        '当前版本每次处理单张图片，暂不支持多文件批量打包压缩。',
        '为兼顾网页加载与移动端内存安全，压缩时会限制输出图片的最大边长为 1024px，不适合需要保留超高清印刷分辨率的场景。',
        '单张输入文件大小上限为 20 MB；对已经高度压缩过的 PNG/WebP 图标，再次压缩可能出现体积变化不大甚至略微增大的情况。',
      ],
      faqs: [
        {
          question: '如何选择适合网页使用的压缩质量？',
          answer:
            '对于普通博客配图和照片，将质量设置在 75%～85% 通常能显著减小体积，同时肉眼几乎看不出明显噪点。如果图片包含细小文字或代码截图，建议保持在 85% 以上并放大预览检查边缘清晰度。',
        },
        {
          question: '压缩图片会改变原始分辨率吗？',
          answer:
            '会视原图尺寸而定。本工具为了控制网页加载体积与浏览器内存占用，会将长边超过 1024px 的图片按原比例缩放至 1024px 以内；小于该尺寸的图片则保持原有像素尺寸。',
        },
        {
          question: '为什么有些图片压缩后体积变化很小，甚至变大了？',
          answer:
            '如果原图本身已经经过高强度有损压缩，或是色彩极简的索引色 PNG，在浏览器 Canvas 重新编码为标准 24/32 位位图时，重编码开销可能导致体积反而略大于原文件。此时建议保留原图或改用更合适的格式。',
        },
        {
          question: '如何验证图片真的没有上传到服务器？',
          answer:
            '你可以打开浏览器的开发者工具（F12），切换到 Network（网络）面板，在导入和压缩图片的过程中观察请求列表：除了页面自身静态资源和可选的匿名计数请求外，不会有任何包含图片二进制数据的上传请求。',
        },
      ],
      relatedTools: [
        {
          name: '图片格式互转矩阵',
          desc: '纯浏览器本地批量互转 HEIC、WebP、SVG、PNG、JPG、ICO 与 AVIF 等 27 种高频格式。',
          href: '/convert',
        },
        {
          name: '本地形状裁剪器',
          desc: '在浏览器本地裁剪正圆、多边形或自定义形状，并支持透明 PNG/WebP 导出。',
          href: '/imgcrop',
        },
        {
          name: '本地图片分割器',
          desc: '按自定义行列或九宫格切分大图，支持实时预览与一键 ZIP 批量打包。',
          href: '/imgsplit',
        },
        {
          name: '本地二维码生成器',
          desc: '无需上传内容，离线生成高清 PNG 与矢量 SVG 静态二维码。',
          href: '/qrcode',
        },
      ],
      relatedGuides: [
        {
          title: 'JPG、PNG、WebP 与 HEIC 怎么选？网页图片格式与压缩实战指南',
          desc: '系统了解有损与无损压缩差异，避免越压越糊或体积反增。',
          href: '/guides/image-format-compression-guide',
        },
        {
          title: '浏览器本地文件处理是如何工作的？',
          desc: '拆解 Canvas、Web Worker 与 Object URL，教你用 DevTools 验证零上传。',
          href: '/guides/browser-based-file-processing',
        },
      ],
    },
    imgcrop: {
      slug: 'imgcrop',
      path: '/imgcrop',
      name: '本地形状裁剪器',
      applicationCategory: 'MultimediaApplication',
      overviewTitle: '精准裁剪几何形状与自定义多边形',
      overview:
        '内置 8 种几何形状与自由多边形裁剪，支持旋转、镜像与透明 PNG / WebP 导出，全部在本地完成。',
      features: [
        {
          title: '8 种预设几何形状',
          desc: '内置正圆、圆角矩形（支持自由/1:1/16:9/4:3/9:16/3:2 比例与圆角半径）、正六边形、超椭圆、正三角形、菱形、五角星与正八边形。',
        },
        {
          title: '自定义多边形顶点裁剪',
          desc: '在图片上依次点击添加顶点（至少 3 个），支持拖拽微调与撤销，并自动检测边线自相交。',
        },
        {
          title: '旋转、镜像与无级缩放',
          desc: '支持左右 90° 旋转、水平/垂直镜像、缩放以及一键复位，方便快速构图。',
        },
        {
          title: '多格式导出与剪贴板复制',
          desc: '支持导出 PNG、WebP（保留透明背景）或 JPEG，并提供一键复制到剪贴板功能。',
        },
      ],
      howToTitle: '如何裁剪出清晰的形状图片',
      steps: [
        {
          title: '导入图片素材',
          desc: '拖拽、选择或粘贴本地静态图片（支持 JPG、PNG、WebP、HEIC，上限 20 MB，暂不支持动图 GIF）。',
        },
        {
          title: '选择形状或绘制多边形',
          desc: '在左侧工具栏选择正圆、五角星等预设形状，或切换「自定义」模式在画布上逐点绘制多边形。',
        },
        {
          title: '微调选框与画面姿态',
          desc: '拖动选框及控制点调整构图，按需使用缩放、90° 旋转、镜像或圆角半径滑块，右侧可实时预览。',
        },
        {
          title: '选择格式并下载或复制',
          desc: '需要透明背景时优先选择 PNG 或 WebP；确认右侧预览无误后点击下载或直接复制到剪贴板。',
        },
      ],
      comparison: {
        title: '导出格式选择建议',
        description:
          '形状裁剪后，选区之外的角落属于透明区域。不同导出格式对透明通道的处理方式不同。',
        headers: ['导出格式', '是否保留透明背景', '画质与体积特点', '推荐使用场景'],
        rows: [
          ['PNG', '支持（透明）', '无损清晰，体积相对较大', '圆形头像、五角星贴纸、透明徽章、PPT 素材'],
          ['WebP', '支持（透明）', '支持透明且体积更小', '现代网页配图、博客图标、轻量前端资源'],
          ['JPEG', '不支持（自动填充底色）', '有损压缩，体积小', '直角矩形照片裁剪、不需要透明背景的封面图'],
        ],
      },
      howItWorksTitle: 'HTML5 Canvas 2D 路径裁切',
      howItWorksParagraphs: [
        '所有预设几何图形与自定义多边形均通过数学路径构建 Canvas 2D clip() 蒙版，在离屏画布中应用旋转、镜像与缩放后直接导出。',
        '为防止移动端内存溢出，读写画布均设 4096px 单边上限，并借助 requestIdleCallback 保持拖拽预览流畅。',
      ],
      privacyTitle: '纯本地画布渲染，图片不离开浏览器',
      privacyPoints: [
        '解码、裁切与导出全部在本机浏览器完成，原图与成品不上传服务器。',
        '剪贴板复制直接调用浏览器 Clipboard API，不经第三方中转。',
        '仅记录匿名工具使用计数，不采集任何图像元信息或像素内容。',
      ],
      useCases: [
        '快速制作微信、GitHub、博客或论坛所需的正圆或超椭圆头像。',
        '将产品截图裁剪为圆角矩形或 16:9 / 4:3 固定比例，统一文档与幻灯片视觉风格。',
        '利用自定义多边形裁出不规则主体区域，导出透明 PNG 直接用于海报或演示文稿。',
      ],
      limitations: [
        '仅支持静态图片，暂不支持保留 GIF 动图帧动画。',
        '源图与导出单边像素上限为 4096px，超过该尺寸会按比例自动降采样以防浏览器内存溢出。',
        '部分较旧浏览器或非 HTTPS 环境下可能不支持一键复制图片到剪贴板，请改用下载按钮。',
      ],
      faqs: [
        {
          question: '为什么我裁了圆形，导出后四个角却不是透明的？',
          answer:
            '请检查导出格式是否选择了 JPEG。JPEG 格式本身不支持 Alpha 透明通道，四个角会被填充为实色背景。需要透明背景时，请选择 PNG 或 WebP 格式。',
        },
        {
          question: '自定义多边形为什么提示「边线交叉」？',
          answer:
            '为了确保生成的裁切区域是明确、封闭的简单多边形，工具会自动检测非相邻边是否相交。如果出现交叉，点击「撤销」或拖动顶点调整顺序即可解除提示。',
        },
        {
          question: '裁剪后图片会变模糊吗？',
          answer:
            '工具会根据实际选区映射到原始图像像素尺寸进行导出（最高 4096px），只要原图本身清晰且未过度放大极小局部，导出结果都会保持与原图一致的清晰度。',
        },
      ],
      relatedTools: [
        {
          name: '本地图片压缩器',
          desc: '裁剪完成后需要进一步减小文件体积？一键在本地完成质量优化。',
          href: '/imgcompress',
        },
        {
          name: '本地图片分割器',
          desc: '将大图或长图按自定义行列、九宫格精准切分并打包为 ZIP 下载。',
          href: '/imgsplit',
        },
        {
          name: '本地二维码生成器',
          desc: '离线生成高清 PNG 与矢量 SVG 二维码，不经过任何跳转服务器。',
          href: '/qrcode',
        },
      ],
      relatedGuides: [
        {
          title: '圆形头像与透明背景裁剪指南：PNG 与 WebP 导出避坑',
          desc: '了解透明通道、常见比例规范以及保持导出清晰度的实用技巧。',
          href: '/guides/shape-cropping-transparent-exports',
        },
        {
          title: '浏览器本地文件处理是如何工作的？',
          desc: '了解 Canvas 离屏渲染与前端隐私保护机制。',
          href: '/guides/browser-based-file-processing',
        },
      ],
    },
    imgsplit: {
      slug: 'imgsplit',
      path: '/imgsplit',
      name: '本地图片分割器',
      applicationCategory: 'MultimediaApplication',
      overviewTitle: '一键将大图精准切分为等分网格或自定义不等分拼图',
      overview:
        '无需上传任何图片，在浏览器本地即可按预设九宫格、自定义行列数或直接拖动红线不等分拆解拼图，支持原图与分块高清放大预览、单张下载与一键 ZIP 打包。',
      features: [
        {
          title: '快捷预设与自定义行列',
          desc: '自由调节 1~12 行与 1~12 列（最多 144 块），内置 2×2、3×3 九宫格、4×4 及横向/竖向 3 图预设，也支持切换到「自定义」模式。',
        },
        {
          title: '拖动分割线自由不等分切图',
          desc: '针对各子图宽窄不一的拼图或海报，可直接拖动原图上的水平/垂直红线微调切分位置，实时显示精确像素坐标并支持一键「恢复均分」。',
        },
        {
          title: '原图与分块高清放大预览',
          desc: '拖动切线或滑块即时刷新右侧按比例排布的切块预览；点击原图或任意分块均可打开高清放大弹窗核对细节。',
        },
        {
          title: '多格式导出与 ZIP 顺序打包',
          desc: '支持无损 PNG、高压缩 WebP 及自定义质量 JPG（透明区域自动补白），支持单张下载或按行列编号一键打包为 ZIP。',
        },
      ],
      howToTitle: '如何使用本地图片分割器',
      steps: [
        {
          title: '上传或粘贴原图',
          desc: '点击上传区域、拖拽图片文件或直接使用 Ctrl+V / Cmd+V 粘贴剪贴板图片（支持 JPG、PNG、WebP、GIF、BMP、HEIC）。',
        },
        {
          title: '选择预设、调行列或拖动自定义分割线',
          desc: '通过顶部预设一键套用 2×2 / 3×3 / 4×4 等网格，或微调行数/列数；若拼图并非完全均分，可直接拖动左侧原图上的红线对齐真实接缝（随时可点「恢复均分」）。',
        },
        {
          title: '放大核对细节并选择输出格式',
          desc: '点击原图或右侧任意分块放大检查切线是否精准，在顶部右侧选择 PNG、WebP 或 JPG 并按需调节压缩质量。',
        },
        {
          title: '单张保存或打包下载全部',
          desc: '通过分块右下角图标或放大弹窗内的按钮单独保存单张，或点击「打包下载全部」一键获取按顺序命名的 ZIP 压缩包。',
        },
      ],
      comparison: {
        title: '分割输出格式选择参考',
        description: '不同使用场景对清晰度、透明通道和文件体积的要求不同，可参考下表选择：',
        headers: ['输出格式', '透明通道', '体积表现', '推荐场景'],
        rows: [
          ['PNG', '完整保留', '偏大（无损）', 'UI 切图、设计素材、透明图标、印刷拼版'],
          ['WebP', '完整保留', '极小（高画质）', '网页网格布局、博客配图、小程序素材'],
          ['JPG', '自动补白底', '较小（可调质量）', '朋友圈/小红书/Instagram 九宫格、照片拼图'],
        ],
      },
      howItWorksTitle: '为什么切图既快又不会失真？',
      howItWorksParagraphs: [
        '工具在预览阶段采用纯 CSS 视口映射展示网格切块，拖动行列滑块时无需反复重绘位图，因此在手机端也能保持流畅响应。',
        '点击下载时，浏览器会基于原图真实像素分辨率，通过离屏 Canvas 按四舍五入的边界坐标精准切片，确保相邻切块无缝拼接、总像素宽高与原图完全一致，最后由内置的零依赖 ZIP 打包器直接生成压缩包。',
      ],
      privacyTitle: '100% 本地处理与隐私承诺',
      privacyPoints: [
        '原图和切分后的所有分块仅在您的浏览器内存中生成，绝不上传至任何服务器。',
        '支持在页面加载完成后断网使用，无水印、无次数限制、无需登录。',
        '关闭页面或点击「清除图片」后，浏览器会自动回收对应内存与临时对象引用。',
      ],
      useCases: [
        '社交平台配图：制作朋友圈、小红书、微博、Instagram 3×3 九宫格或 1×3 横向拼图。',
        '长图分段发布：将长图文、海报或漫画按竖向等分切割，避免社交平台过度压缩变模糊。',
        '游戏与教学素材：将精灵图集（Sprite Sheet）、瓷砖贴图或拼图课件快速拆分为独立小图。',
        '印刷拼版与网页布局：把大尺寸设计稿拆分后用于拼接打印或响应式网格展示。',
      ],
      limitations: [
        '单张图片体积限制在 20 MB 以内，单边超过 8192 px 的极端超大图会自动等比缩放以防移动端内存溢出。',
        '上传动态 GIF 时仅会提取第一帧静态画面进行分割，不保留逐帧动画。',
      ],
      faqs: [
        {
          question: '图片无法被行数或列数整除时会丢像素吗？',
          answer:
            '不会。工具采用连续边界取整算法计算每块坐标，相邻切块严格衔接且所有分块拼接后的总宽高与原图完全一致，不会产生白边或像素丢失。',
        },
        {
          question: '打包下载的 ZIP 文件里图片是怎么命名的？',
          answer:
            '按从左到右、从上到下的顺序自动编号，格式为「原文件名_序号_r行c列.扩展名」，方便在手机相册或设计软件中按顺序导入发布。',
        },
        {
          question: '为什么批量下载要用 ZIP 压缩包？',
          answer:
            '现代浏览器通常会拦截同一时间触发的多次连续文件下载。将多张切图在本地打包为一个无损存储的 ZIP 文件，既能一键全部保存，也无需等待服务器压缩。',
        },
      ],
      relatedTools: [
        {
          name: '本地形状裁剪器',
          desc: '支持圆形、星形与自定义多边形裁剪，导出透明背景头像与贴纸。',
          href: '/imgcrop',
        },
        {
          name: '本地图片压缩器',
          desc: '切图前后批量压缩 JPG、PNG、WebP 体积，兼顾画质与加载速度。',
          href: '/imgcompress',
        },
        {
          name: '图片格式互转矩阵',
          desc: '纯浏览器本地批量互转 HEIC、WebP、SVG、PNG、JPG 与 ICO 等格式。',
          href: '/convert',
        },
      ],
      relatedGuides: [
        {
          title: '九宫格切图与长图分割实战指南：朋友圈、小红书与游戏素材切图避坑',
          desc: '掌握不同社交平台网格规格、无缝像素切分与 PNG/WebP/JPG 导出选择。',
          href: '/guides/image-grid-splitting-guide',
        },
        {
          title: '浏览器本地文件处理是如何工作的？',
          desc: '了解 Canvas 离屏渲染与前端隐私保护机制。',
          href: '/guides/browser-based-file-processing',
        },
      ],
    },
    qrcode: {
      slug: 'qrcode',
      path: '/qrcode',
      name: '本地二维码生成器',
      applicationCategory: 'UtilitiesApplication',
      overviewTitle: '生成永不过期的纯净静态二维码',
      overview:
        '在本地直接将文本或网址编码为标准静态二维码，无短链劫持与追踪，支持矢量 SVG 与高清 PNG 下载。',
      features: [
        {
          title: '纯静态编码，不做短链劫持',
          desc: '严格保留你输入的原始文本或 URL，不插入追踪参数，生成后永久有效，不依赖第三方服务器存活。',
        },
        {
          title: '完整 UTF-8 中文与 Emoji 支持',
          desc: '以 UTF-8 Byte 模式编码，确保中文文本、多语言字符及常见符号都能被主流扫码器正确识别。',
        },
        {
          title: '标准 M 级容错与 4 模块留白',
          desc: '内置约 15% 纠错能力（ECC Level M）及规范的 4 模块静默区白边，兼顾识别率与点阵密度。',
        },
        {
          title: '同源矢量 SVG 与高清 PNG 导出',
          desc: '预览与下载来自同一份锁定数据快照：SVG 可无限无损放大用于印刷，PNG 固定 1024×1024 像素且边缘锐利。',
        },
      ],
      howToTitle: '如何生成并测试二维码',
      steps: [
        {
          title: '选择内容模式',
          desc: '根据需要切换「文本」或「网址」模式，输入待编码的内容（工具不会擅自删改空格或补全协议）。',
        },
        {
          title: '点击生成二维码',
          desc: '点击生成按钮后，浏览器本地引擎会立即计算二维码矩阵并锁定当前结果快照。',
        },
        {
          title: '手机扫码实测',
          desc: '在下载或印刷前，建议先用手机自带相机或微信扫一扫右侧预览区，确认跳转或文本内容完全正确。',
        },
        {
          title: '下载 SVG 或 PNG',
          desc: '网页、PPT 或日常分享可选 1024×1024 PNG；海报、易拉宝等印刷物料请优先下载矢量 SVG。',
        },
      ],
      comparison: {
        title: '静态二维码 vs 动态二维码 / SVG vs PNG 对比',
        description:
          '在决定使用哪种二维码和导出格式前，先明确你的使用场景是否需要后续改链或大幅面印刷。',
        headers: ['对比维度', '本工具输出（静态二维码）', '常见动态短链二维码'],
        rows: [
          ['内容存储方式', '原始文本/网址直接编入黑白矩阵', '编入第三方短链，扫码后再重定向'],
          ['有效期与可靠性', '永久有效，不依赖任何网站运行', '若服务商停运或欠费，二维码立即失效'],
          ['隐私安全性', '无扫码追踪，内容不上传服务器', '服务商可记录扫码时间、设备与来源'],
          ['推荐导出格式', '屏幕展示用 PNG（1024px）；印刷排版用 SVG 矢量图', '通常受限于平台导出清晰度'],
        ],
      },
      howItWorksTitle: '本地矩阵编码与锐利栅格化',
      howItWorksParagraphs: [
        '基于 qr.js 在浏览器本地自动匹配二维码阶数与 M 级纠错码，输出带 crispEdges 渲染属性的矢量 SVG。',
        '导出 PNG 时将同一份 SVG 1:1 绘制到 1024×1024 离屏 Canvas 并关闭抗锯齿平滑，确保边缘绝对锐利。',
      ],
      privacyTitle: '输入内容绝不发送至服务器',
      privacyPoints: [
        '网址与文本仅在本地浏览器内存中编码，不调用任何后端生成接口。',
        '输入内容不写入数据库或日志，重新点击生成前不会覆盖当前快照。',
        '仅记录匿名按钮点击次数，绝不采集二维码载荷内容。',
      ],
      useCases: [
        '为开源项目文档、个人博客、产品手册或演示文稿制作永不失效的跳转二维码。',
        '在内网测试或临时传文本场景下，将敏感链接或短文本转为二维码供手机扫码，避免数据外泄。',
        '导出 SVG 矢量文件交给平面设计师排版到名片、海报或包装盒上，保证印刷清晰度。',
      ],
      limitations: [
        '静态二维码一旦印制，内容无法在后台修改；修改目标网址后必须重新生成二维码。',
        '受 QR Code 规范最大容量限制，输入过长文本（尤其是多字节中文）时会提示内容超长，建议精简内容或缩短链接。',
        '当前版本采用固定高对比度黑白配色与 M 级容错，暂不支持嵌入自定义 Logo 或彩色渐变，以优先保障跨设备扫码成功率。',
      ],
      faqs: [
        {
          question: '印刷海报应该下载 PNG 还是 SVG？',
          answer:
            '优先下载 SVG。SVG 是矢量格式，无论放大到名片还是数米宽的展板，模块边缘始终绝对锐利；如果你只需要插入微信文章、PPT 或 Word 文档，1024×1024 的高清 PNG 已经足够清晰。',
        },
        {
          question: '为什么文本很长时二维码看起来特别密、不好扫？',
          answer:
            '静态二维码的信息量直接决定矩阵阶数（Version）。字符越多，黑白小格越密集，对手机摄像头对焦和印刷精度的要求就越高。建议网址尽量精简掉不必要的追踪参数。',
        },
        {
          question: '生成的二维码会过期吗？',
          answer:
            '不会。因为本工具直接把你的原始内容编码进图案中，不经过任何中转服务器，只要目标网址本身还能打开，这个二维码就永久有效。',
        },
      ],
      relatedTools: [
        {
          name: '本地条形码生成器',
          desc: '纯浏览器本地生成 CODE128、EAN-13、UPC-A、ITF-14 等 20 种标准条形码。',
          href: '/barcode',
        },
        {
          name: '本地图片压缩器',
          desc: '在浏览器本地压缩 JPG、PNG、WebP 与 HEIC 图片。',
          href: '/imgcompress',
        },
        {
          name: 'AI 额度追踪器',
          desc: '在本地记录多个 AI 平台的套餐配额、剩余用量与每日签到。',
          href: '/aiquota',
        },
      ],
      relatedGuides: [
        {
          title: '静态二维码与多平台 AI 额度管理实战指南',
          desc: '了解容错级别、静默区规范，以及如何用本地工具管理日常数字工作流。',
          href: '/guides/qr-code-and-ai-quota-workflows',
        },
        {
          title: '浏览器本地文件处理是如何工作的？',
          desc: '理解为什么离线本地工具更能保护你的日常数据隐私。',
          href: '/guides/browser-based-file-processing',
        },
      ],
    },
    videogif: {
      slug: 'videogif',
      path: '/videogif',
      name: '本地视频转 GIF 工具',
      applicationCategory: 'MultimediaApplication',
      overviewTitle: '浏览器本地快速把短视频转为高清 GIF',
      overview:
        '无需上传视频到云端，直接在浏览器本地将 MP4 / WebM / MOV 片段裁剪并导出为轻量动图，适用于产品演示、技术文档与聊天表情包。',
      features: [
        {
          title: '可视化拖动时间轴裁剪',
          desc: '自动生成视频缩略图条，直接拖动起止把手或整体平移选区即可精准截取片段，并在选定区间内循环预览。',
        },
        {
          title: '流畅本地处理不卡顿',
          desc: '逐帧在后台线程完成转换并即时释放内存，转换过程中页面依然保持顺滑，随时可取消操作。',
        },
        {
          title: '6 套场景预设与灵活控制',
          desc: '内置微信表情、聊天动图、社媒分享、博客演示、高清展示与代码录屏 6 套通用预设，并可展开调节倍速、倒放、往返循环、调色板色数与平滑抖动。',
        },
        {
          title: '实时体积预估与防溢出护栏',
          desc: '实时计算输出分辨率、总帧数与预估文件大小，并在超出安全阈值前给出提示，兼顾画质与跨设备流畅度。',
        },
      ],
      howToTitle: '如何使用本地视频转 GIF 工具',
      steps: [
        {
          title: '导入本地视频',
          desc: '拖拽或点击选择浏览器可播放的 MP4、WebM 或 MOV 视频（最大支持 200 MB 本地文件）。',
        },
        {
          title: '拖动时间轴截取片段',
          desc: '直接拖动胶片条两侧红色把手或整体平移选区即可精准定位起止帧，上方画面会实时显示对应帧号（单次上限 30 秒）。',
        },
        {
          title: '选择预设或微调参数',
          desc: '一键应用 6 套场景预设，或调节输出宽度与帧率；需要倍速、倒放、往返循环、调色板色数或平滑抖动时可展开「更多选项」。',
        },
        {
          title: '生成、放大预览与导出',
          desc: '点击「生成 GIF 动图」后可在原位查看并点击放大预览；若觉得体积偏大可一键点击「减小体积」智能降档重编，或点击「格式转换 →」提取静图封面。',
        },
      ],
      comparison: {
        title: '常见场景参数推荐',
        description: 'GIF 体积与分辨率平方和总帧数成正比，直接对照内置 6 套场景预设选择参数即可。',
        headers: ['使用场景', '推荐宽度', '推荐帧率', '色数 / 抖动', '典型体积'],
        rows: [
          ['微信表情', '240 px', '10 fps', '128 色 · 抖动开', '300 KB – 1 MB'],
          ['聊天动图（Discord/Slack）', '320 px', '12 fps', '128 色 · 抖动开', '500 KB – 1.8 MB'],
          ['社媒分享（小红书/微博/X）', '480 px', '12 fps', '256 色 · 抖动开', '1 MB – 3 MB'],
          ['博客 / README 演示', '640 px', '12 fps', '256 色 · 抖动开', '1.5 MB – 4.5 MB'],
          ['高清细节展示', '800 px', '15 fps', '256 色 · 抖动开', '3 MB – 8 MB'],
          ['代码 / 终端录屏', '640 px', '8 fps', '64 色 · 抖动关', '400 KB – 1.5 MB'],
        ],
      },
      howItWorksTitle: '技术实现原理',
      howItWorksParagraphs: [
        '视频文件通过浏览器的 Blob URL 挂载到离屏 HTMLVideoElement 进行原生硬件/软件解码，按目标帧率和倍速依次定位时间点并绘制到缩放后的 Canvas 上。',
        '每提取一帧 RGBA 像素缓冲后，立即通过 postMessage 的 Transferable 机制零拷贝移交给独立 Web Worker，在后台线程中执行可选的 4×4 Bayer 有序抖动、RGB565 调色板量化与 LZW 压缩，再流式写入 GIF89a 字节流，确保页面交互不卡顿且内存占用平稳。',
      ],
      privacyTitle: '隐私与安全说明',
      privacyPoints: [
        '视频解码、抽帧、调色板量化与 GIF 封装全部在你的本地浏览器完成，零服务器上传。',
        '页面关闭或更换视频时会自动释放临时 Object URL 与 Worker 线程，不留存任何视频内容。',
      ],
      useCases: [
        '为技术博客、GitHub README 和产品更新日志制作轻量功能演示动图。',
        '截取手机录屏或短视频片段制作微信、Discord、Slack 聊天表情包。',
        '制作倒放或往返（Boomerang）循环趣味动图。',
      ],
      limitations: [
        '依赖浏览器原生视频解码能力，不支持 MKV、AVI、FLV 或当前浏览器未授权的 HEVC/H.265 编码视频（建议转为 H.264 MP4）。',
        '为防止浏览器尤其是移动端内存溢出，单次导出限制最长 30 秒、最多 360 帧、最大输出宽度 960 px。',
        'GIF 格式本身不支持音频，且单帧最多 256 色；复杂渐变画面建议开启平滑抖动。',
      ],
      faqs: [
        {
          question: '为什么有些 MOV 或 MP4 视频提示浏览器无法解码？',
          answer:
            '部分设备录制的视频采用 HEVC (H.265) 或冷门编码，不同浏览器对编码器的原生支持有差异。Chrome/Edge/Firefox 对 H.264 (AVC) MP4 与 WebM 支持最稳定；Safari 对苹果设备拍摄的 MOV 支持更好。',
        },
        {
          question: '如何让生成的 GIF 体积更小？',
          answer:
            '最有效的方法是按优先级依次调整：1）缩短截取时长；2）降低输出宽度（宽度减半，像素数减少 75%）；3）将帧率降到 8–10 fps；4）对录屏类画面降低色数至 64/128 色并关闭平滑抖动。',
        },
        {
          question: '为什么单次导出限制在 30 秒和 360 帧以内？',
          answer:
            'GIF 属于无帧间预测压缩的逐帧图像格式，超过 30 秒或数百帧不仅在本地编码耗时较长，最终文件也容易超过几十 MB，不利于网页加载与社交分享。',
        },
      ],
      relatedTools: [
        {
          name: '图片格式转换矩阵',
          desc: '将导出的 GIF 首帧转换为 PNG、JPG 或 WebP 静图封面。',
          href: '/convert',
        },
        {
          name: '图片裁剪工坊',
          desc: '对静态图片进行预设形状与多边形透明背景裁剪。',
          href: '/imgcrop',
        },
        {
          name: '本地图片压缩器',
          desc: '在浏览器本地无上传压缩 JPG、PNG、WebP 图片体积。',
          href: '/imgcompress',
        },
      ],
      relatedGuides: [
        {
          title: '本地视频转 GIF 实战指南：帧率、分辨率与体积控制技巧',
          desc: '系统拆解 6 大场景预设选型、卡帧技巧与无损减体积方法。',
          href: '/guides/video-to-gif-optimization-guide',
        },
        {
          title: '浏览器本地文件处理是如何工作的？',
          desc: '了解为什么纯前端解码与 Web Worker 编码既快又保护隐私。',
          href: '/guides/browser-based-file-processing',
        },
      ],
    },
    aiquota: {
      slug: 'aiquota',
      path: '/aiquota',
      name: 'AI 额度追踪器',
      applicationCategory: 'ProductivityApplication',
      overviewTitle: '本地统一管理多平台 AI 配额与签到',
      overview:
        '手动配置各平台每日次数、积分余额与签到有效期，在浏览器本地统一追踪，支持跨天自动重置与 JSON 备份。',
      features: [
        {
          title: '灵活的自定义指标模式',
          desc: '支持按「已用 / 总量」计数或按「剩余百分比」记录，可自由设置单位、预警阈值和每日自动重置。',
        },
        {
          title: '签到奖励与有效期追踪',
          desc: '支持配置每日签到奖励、有效期时长（按当天零点或签到时刻起算），自动结算过期记录。',
        },
        {
          title: '跨天自动重置与筛选',
          desc: '按本地自然日自动重置标记为每日刷新的配额与签到状态，并支持按状态筛选、搜索与拖拽排序。',
        },
        {
          title: 'JSON 备份与跨设备迁移',
          desc: '支持将全部平台配置导出为 JSON 文件或复制到剪贴板，在新浏览器中选择「替换」或「合并」恢复。',
        },
      ],
      howToTitle: '如何开始追踪你的 AI 额度',
      steps: [
        {
          title: '查看或替换示例平台',
          desc: '首次打开页面会加载一组 Midjourney Standard 套餐示例数据，帮助你快速熟悉进度条颜色与操作方式。',
        },
        {
          title: '添加常用 AI 平台',
          desc: '点击新增平台，填入中英文名称、官网快捷链接、主题色，以及你关注的配额指标或签到规则。',
        },
        {
          title: '日常点击微调记录',
          desc: '每次使用或签到后，通过卡片上的加减按钮、快捷百分比调整（按住 Shift 可步进 10%）或签到弹窗更新进度。',
        },
        {
          title: '定期导出 JSON 备份',
          desc: '由于数据仅存在当前浏览器本地，建议在清理浏览器缓存或更换设备前通过「数据同步」导出 JSON 备份。',
        },
      ],
      comparison: {
        title: '支持的记录类型说明',
        description:
          '不同 AI 服务的计费与限额机制差异很大，你可以根据平台规则组合使用以下记录模块。',
        headers: ['记录模块', '适用计费方式', '跨天行为'],
        rows: [
          ['用量型指标（已用 / 上限）', '每日对话次数、每月 Fast GPU 时长、并发任务数', '勾选「每日重置」后跨天归零，否则保留累计'],
          ['剩余百分比指标', '以剩余电量/百分比形式展示的限额窗口', '支持 1% / Shift+10% 快捷调整，可按需开启每日重置'],
          ['积分余额（Credit Balance）', '按次扣减的免费或付费积分池', '可配置是否每日重置为初始余额'],
          ['每日签到与有效期', '需要每日打卡领取、且带有过期时间的赠金或额度', '跨天自动刷新签到状态，到期后自动结算失效额度'],
        ],
      },
      howItWorksTitle: '纯前端手动看板与本地持久化',
      howItWorksParagraphs: [
        '所有平台配置、配额进度与签到历史均以 JSON 格式存储在浏览器 localStorage（键名 ichenghub_ai_quotas）中。',
        '跨过本地自然日午夜或次日重新打开页面时，前端脚本会自动刷新每日指标并结算过期签到。',
      ],
      privacyTitle: '无需授权第三方账号，数据仅存本地',
      privacyPoints: [
        '不连接第三方 AI 平台，无需输入任何 API Key、Cookie 或账号密码。',
        '所有配置与记录仅存在当前浏览器本地，不上传云端服务器。',
        '跨设备迁移完全由你通过 JSON 文件或剪贴板手动完成。',
      ],
      useCases: [
        '同时管理多个免费与付费 AI 工具的每日限额，避免高频任务中途触发限流。',
        '集中提醒带有「每日签到领积分」机制的 AI 绘图或视频平台，减少漏签和积分过期浪费。',
        '为团队或个人整理一份自带官网快捷入口的 AI 常用工作台，一目了然查看各平台余量。',
      ],
      limitations: [
        '用量数据需由用户手动更新，无法自动与第三方平台后台实时同步。',
        '数据依赖浏览器 localStorage，若使用无痕模式或清除站点数据，未导出的记录将会丢失。',
        '不同浏览器或手机/电脑之间不会自动云同步，需要手动使用内置的 JSON 导入导出功能迁移。',
      ],
      faqs: [
        {
          question: '这个工具能自动读取我的 ChatGPT 或 Midjourney 剩余额度吗？',
          answer:
            '不能。出于隐私安全与第三方平台接口限制，本工具不要求你授权任何 AI 账号，所有额度指标均由你根据自己的套餐手动配置和记录。',
        },
        {
          question: '为什么换一台电脑打开后，之前添加的平台不见了？',
          answer:
            '因为数据默认只保存在原设备的浏览器本地存储（localStorage）中，不会上传到服务器。你可以在原设备点击「数据同步」导出 JSON，再在新设备导入即可完整恢复。',
        },
        {
          question: '每日重置是按什么时区计算的？',
          answer:
            '按你当前设备操作系统的本地日期（YYYY-MM-DD）判断。只要本地日期发生变化，标记为每日重置的指标与签到状态就会自动刷新。',
        },
      ],
      relatedTools: [
        {
          name: 'AI 工具分类导航',
          desc: '按场景浏览经过筛选的 AI 与效率工具，了解适用人群与定位。',
          href: '/tools',
        },
        {
          name: '本地二维码生成器',
          desc: '离线生成高清 PNG 与矢量 SVG 静态二维码。',
          href: '/qrcode',
        },
      ],
      relatedGuides: [
        {
          title: '静态二维码与多平台 AI 额度管理实战指南',
          desc: '如何为多平台 AI 订阅建立清晰的配额追踪习惯，避免浪费与超限。',
          href: '/guides/qr-code-and-ai-quota-workflows',
        },
        {
          title: '浏览器本地文件处理是如何工作的？',
          desc: '了解 localStorage 与前端本地存储的隐私边界及备份建议。',
          href: '/guides/browser-based-file-processing',
        },
      ],
    },
    barcode: {
      slug: 'barcode',
      path: '/barcode',
      name: '本地条形码生成器',
      applicationCategory: 'UtilitiesApplication',
      overviewTitle: '浏览器本地生成专业、可印刷的标准条形码',
      overview:
        '无需注册与上传数据，直接在浏览器本地生成 CODE128、EAN-13、UPC-A、CODE39、ITF-14、MSI 等 20 种标准一维条形码，支持自定义宽高、边距与配色，并可一键导出高清 PNG、矢量 SVG 或复制到剪贴板。',
      features: [
        {
          title: '20 种行业标准条码格式',
          desc: '覆盖 CODE128（含 A/B/C 子集）、CODE39、EAN-13/8/5/2、UPC-A/E、ITF-14、MSI、Pharmacode 与 Codabar，满足零售、仓储与物流场景。',
        },
        {
          title: '实时预览与外观全自定义',
          desc: '可精细调节线条宽度、条码高度、文本显示开关、字体大小、静默区边距以及背景与线条配色，所见即所得。',
        },
        {
          title: '高清 PNG、矢量 SVG 与一键复制',
          desc: '导出 2x 锐利边缘 PNG 用于文档与标签打印，同时提供无损矢量 SVG 与剪贴板直接复制图片能力。',
        },
        {
          title: '格式规则校验与对比度提醒',
          desc: '输入不符合当前格式字符集或长度时给出清晰指引；配色对比度过低时主动提示，减少打印后无法扫码的返工风险。',
        },
      ],
      howToTitle: '条形码生成器使用步骤',
      steps: [
        {
          title: '输入编码内容',
          desc: '在左侧输入需要编码的文本、数字或产品 ID，也可以直接点击「快速示例」快速体验不同标准格式。',
        },
        {
          title: '选择条形码格式',
          desc: '根据使用场景挑选合适格式：通用编号选 CODE128，零售商品选 EAN-13 / UPC-A，物流外箱选 ITF-14。',
        },
        {
          title: '调整尺寸与配色',
          desc: '按打印标签规格调整条宽、高度、字体大小与静默区留白，建议使用白底黑条保持高对比度。',
        },
        {
          title: '导出或复制使用',
          desc: '点击「下载 PNG」「下载 SVG」或「复制图片」，即可直接粘贴进 Word、Excel、标签排版或库存管理系统。',
        },
      ],
      comparison: {
        title: '常见条形码格式适用场景对比',
        description: '不同条码标准对字符集、长度与校验位有各自规范，按业务场景选择可避免扫码枪不兼容：',
        headers: ['格式', '支持字符与长度', '典型应用场景'],
        rows: [
          ['CODE128', '全部标准 ASCII 字符，变长高密度', '企业内部库存管理、资产标签、快递单号与通用编号'],
          ['EAN-13', '12 或 13 位纯数字（自动算校验位）', '全球零售商品包装、超市收银 POS 系统'],
          ['UPC-A', '11 或 12 位纯数字（自动算校验位）', '北美地区零售商品条码标准'],
          ['CODE39', '数字、大写字母 A-Z 与部分符号', '文档归档、表单追踪、工业零件与医疗内部标识'],
          ['ITF-14', '13 或 14 位纯数字', '物流运输外箱、托盘与仓储大包装'],
        ],
      },
      howItWorksTitle: '纯前端矢量编码与高清栅格化原理',
      howItWorksParagraphs: [
        '你在左侧修改文本或参数时，浏览器本地的 JsBarcode 编码器会按照对应条码国际标准计算条空宽度序列与校验位，并直接生成带 crispEdges 锐利渲染属性的矢量 SVG。',
        '导出 PNG 或复制图片时，工具会将同一份 SVG 在浏览器离屏 Canvas 上按 2 倍分辨率 1:1 栅格化并关闭抗锯齿平滑，确保条纹边缘清晰锐利，适合标签机打印与各类扫码设备识别。',
      ],
      privacyTitle: '零上传、全本地处理承诺',
      privacyPoints: [
        '所有条码编码、预览渲染、PNG/SVG 导出与剪贴板复制均在当前设备浏览器内存中完成。',
        '你的商品 SKU、内部编号或单据文本不会通过网络发送到任何后端服务器。',
        '免费开放且无需登录，生成的条形码不加水印，可用于个人与商业标签制作。',
      ],
      useCases: [
        '零售商品标签：为产品外包装、货架价签与收银系统制作标准 EAN-13 或 UPC-A 条码。',
        '仓储与库存管理：生成高密度 CODE128 条码，用于入库扫描、固定资产盘点与货位管理。',
        '物流运输外箱：为运输纸箱与批量包装生成 ITF-14 条码，适配自动化分拣设备。',
        '文档与表单追踪：为合同、档案袋、化验单或工单添加 CODE39 条码，快速扫码归档。',
      ],
      limitations: [
        '本工具专注于一维条形码（1D Barcode），如需生成网址或中文文本二维码，请使用本站「本地二维码生成器」。',
        '零售商品若需进入商超或电商平台正规流通，请先向 GS1（中国物品编码中心）注册合法厂商前缀后再生成 EAN-13。',
        '批量打印前请务必预留充足的静默区边距（建议 ≥ 10px），并使用白底黑条高对比度配色后用实际扫码枪实测。',
      ],
      faqs: [
        {
          question: '我应该选择哪种条形码格式？',
          answer:
            '通用文本或内部编号优先选 CODE128；全球零售商品选 EAN-13（13 位数字）；北美零售商品选 UPC-A（12 位数字）；文档/工单编号常用 CODE39；物流外箱推荐 ITF-14（14 位数字）。',
        },
        {
          question: '生成的条形码可以用于商业用途吗？',
          answer:
            '可以。所有通过本工具生成的条形码均无水印、无使用次数限制，可免费用于个人与商业印刷或系统集成。',
        },
        {
          question: '为什么输入数字后提示无法按 EAN-13 或 UPC 生成？',
          answer:
            'EAN-13、UPC-A、ITF-14 等格式有严格的长度与校验位要求（例如 EAN-13 必须为 12 位纯数字，或第 13 位校验位正确的 13 位数字）。你可以输入 12 位让工具自动补全校验位，或先点击「快速示例」查看合法格式。',
        },
        {
          question: 'PNG 和 SVG 导出应该怎么选？',
          answer:
            '如果直接插入文档、表格或发送给同事，选「下载 PNG」或「复制图片」最方便；如果需要交付印刷厂或在 AI/Illustrator 等设计软件中无损缩放，建议选择「下载 SVG」。',
        },
      ],
      relatedTools: [
        {
          name: '本地二维码生成器',
          desc: '离线生成永不过期的静态二维码，支持中文文本与网址，导出高清 PNG 与矢量 SVG。',
          href: '/qrcode',
        },
        {
          name: '本地图片压缩器',
          desc: '纯浏览器本地压缩 JPG、PNG、WebP 与 HEIC 图片，无上传风险。',
          href: '/imgcompress',
        },
      ],
      relatedGuides: [
        {
          title: '条形码格式选型与打印实战指南：CODE128、EAN-13、UPC-A 与 ITF-14 避坑',
          desc: '系统梳理主流条码标准、校验位规则、静默区留白与印刷清晰度要点。',
          href: '/guides/barcode-formats-and-printing-guide',
        },
        {
          title: '浏览器本地文件处理是如何工作的？',
          desc: '了解 Canvas 离屏渲染与纯前端零上传隐私保护机制。',
          href: '/guides/browser-based-file-processing',
        },
      ],
    },
    codecard: {
      slug: 'codecard',
      path: '/codecard',
      name: '代码与提示词卡片生成器',
      applicationCategory: 'DeveloperApplication',
      overviewTitle: '浏览器本地版 Ray.so / Carbon 代码与 Prompt 分享图生成器',
      overview:
        '将代码片段或 AI 提示词一键排版为带 macOS 窗口框、流光渐变背景与语法高亮的高清卡片图，支持 1x/2x/3x PNG、WebP、矢量 SVG 导出以及无缝发送到本地图片压缩器，全程零上传。',
      features: [
        {
          title: '代码与提示词双模式渲染',
          desc: '代码模式内置 PrismJS 支持 TypeScript、Python、Go、Rust、SQL 等 16 种语言语法高亮；提示词模式专为 AI Prompt 设计，自动高亮 # 标题、{{变量}}、[占位符]、**加粗** 与角色前缀。',
        },
        {
          title: '9 套高质感主题与 8 款流光背景',
          desc: '提供 Midnight、Dracula、Nord、Monokai、Tokyo Night、Catppuccin、GitHub Light、Warm Paper 与 Solarized 暗/亮色主题，搭配 8 款多层次渐变与透明背景，满足深色技术风与明亮图文风。',
        },
        {
          title: '社交比例预设与重点行 / Diff 标注',
          desc: '支持自适应、16:9（博客/X）、4:3（PPT）、3:4（小红书竖屏）与 1:1 比例，并可通过“2, 5-7, +8, -3”语法精准标注蓝色重点行、绿色新增行与红色删除行。',
        },
        {
          title: '高清 PNG / WebP / 矢量 SVG 与跨工具协同',
          desc: '支持 1x/2x/3x Retina 倍率导出、一键复制图片到剪贴板，以及通过本地 IndexedDB 一键发送到「本地图片压缩器」继续瘦身。',
        },
      ],
      howToTitle: '代码与提示词卡片使用步骤',
      steps: [
        {
          title: '选择模式并粘贴内容',
          desc: '切换「代码卡片」或「提示词卡片」模式，粘贴你的代码或 AI Prompt，也可点击「快速示例」立即预览效果。',
        },
        {
          title: '挑选主题与渐变背景',
          desc: '选择编程语言或自定义卡片标签、窗口文件名，并挑选契合发布平台的渐变背景与暗/亮卡片配色。',
        },
        {
          title: '微调比例与重点行高亮',
          desc: '展开「画布比例、窗口框与排版」，按需选择 16:9 / 3:4 比例、macOS 窗口样式、留白字号以及需要突出的重点行号。',
        },
        {
          title: '导出高清图片或直接复制',
          desc: '选择 1x / 2x / 3x 清晰度后，一键下载 PNG、WebP、SVG 或复制图片直接粘贴到技术博客、GitHub README、X 或小红书。',
        },
      ],
      comparison: {
        title: '不同导出格式适用场景对比',
        description: '本工具同时提供 PNG、WebP 与 SVG 三种纯前端导出格式，可按发布平台灵活选择：',
        headers: ['导出格式', '核心特点', '推荐发布场景'],
        rows: [
          ['PNG（2x / 3x）', '无损清晰、支持透明背景、兼容性最好', 'GitHub README、X/Twitter、小红书、微信公众号与技术文档'],
          ['WebP（2x）', '同画质下体积比 PNG 小 50%–70%', '个人技术博客、独立站配图与对加载速度敏感的网页'],
          ['SVG（矢量）', '无限放大不模糊、保留独立文本层', 'Keynote/PPT 演示、Figma 二次排版与高清印刷材料'],
        ],
      },
      howItWorksTitle: '纯前端 Canvas 2D 与原生 SVG 双引擎渲染原理',
      howItWorksParagraphs: [
        '与依赖 DOM 截图（html2canvas / foreignObject）容易出现字体错位、阴影裁切或 Safari 跨域污染的方案不同，本工具采用纯前端词法分析 + Canvas 2D 排版引擎。代码模式通过浏览器内嵌的 PrismJS 将代码拆分为精确的语义 Token，提示词模式则通过轻量规则识别标题、角色前缀与模板变量占位符。',
        '排版引擎实时测量中英文混排宽度并执行自动换行，随后按你选择的 1x/2x/3x Retina 倍率在 Canvas 上绘制多层流光渐变、柔和投影、macOS 窗口栏与锐利文字；导出 SVG 时则直接输出标准矢量节点，保证每张图片在各类屏幕上都清晰锐利。',
      ],
      privacyTitle: '零上传、纯本地处理承诺',
      privacyPoints: [
        '所有代码解析、Prompt 分词、Canvas/SVG 渲染、文件导出与剪贴板复制均在当前浏览器内存中完成。',
        '你的业务源码、私有配置或未公开的提示词工程绝不会发送到任何远程服务器。',
        '无需注册登录、无强制水印，底部署名可自由编辑或一键关闭。',
      ],
      useCases: [
        '技术博客与 GitHub README：为关键代码片段与架构配置制作高颜值配图，提升文档阅读体验。',
        'X / Twitter 与技术社区分享：用 16:9 或自适应卡片搭配重点行高亮，直观展示核心实现思路。',
        '小红书 / 公众号 AI 提示词干货：用提示词模式 + 3:4 竖屏比例，自动突出变量占位符与角色结构。',
        '团队分享与 PPT 演示：导出矢量 SVG 或透明背景 PNG，直接嵌入幻灯片中无损放大。',
      ],
      limitations: [
        'Canvas 字体渲染依赖本机已安装的等宽与系统无衬线字体（如 JetBrains Mono、SF Mono、PingFang SC、Microsoft YaHei）。',
        '单张卡片建议控制在 5–35 行以内，过长的代码片段会导致图片高度过大，不利于社交平台阅读。',
      ],
      faqs: [
        {
          question: '代码卡片和提示词卡片有什么区别？',
          answer:
            '代码模式使用 PrismJS 按编程语言进行语法高亮并默认显示行号；提示词模式采用更适合阅读的无衬线排版，自动为 # 标题、{{变量}}、[占位符]、**加粗** 与“角色：/任务：”等结构化前缀着色。',
        },
        {
          question: '如何高亮指定的几行代码或标注 Diff 改动？',
          answer:
            '展开「画布比例、窗口框与排版」，在「行高亮 / Diff 标记」输入框中填写行号或区间：纯数字（如 2, 5-7）显示蓝色重点高亮，+ 前缀（如 +8）显示绿色新增，- 前缀（如 -3）显示红色删除。',
        },
        {
          question: '2x 和 3x 导出有什么区别？',
          answer:
            '2x 适配绝大多数 Retina 屏幕、博客与社交媒体，文件体积与清晰度最均衡；3x 适合超高分屏展示或需要大幅裁切放大的场景。',
        },
        {
          question: '我的私有代码或提示词会被上传吗？',
          answer:
            '不会。本工具 100% 在你的浏览器本地运行，不产生任何内容上传请求，即使断网也能正常渲染与导出。',
        },
      ],
      relatedTools: [
        {
          name: '本地图片压缩器',
          desc: '将导出的高清卡片图在浏览器本地无损或有损压缩，进一步减小博客配图体积。',
          href: '/imgcompress',
        },
        {
          name: '本地图片分割器',
          desc: '将长代码卡片或长图按自定义分割线切成多张适合小红书/朋友圈发布的小图。',
          href: '/imgsplit',
        },
      ],
      relatedGuides: [
        {
          title: '代码与 AI 提示词卡片出图实战指南：比例、主题、Diff 标注与格式选型',
          desc: '按博客、GitHub README、X/Twitter 与小红书场景梳理比例、主题、Diff 标记与导出格式选择。',
          href: '/guides/code-and-prompt-card-guide',
        },
        {
          title: 'JPG、PNG、WebP 与 HEIC 怎么选？网页图片格式与压缩实战指南',
          desc: '掌握不同图片格式在技术博客与社交媒体中的画质与体积平衡。',
          href: '/guides/image-format-compression-guide',
        },
      ],
    },
  },
  en: {
    imgcompress: {
      slug: 'imgcompress',
      path: '/imgcompress',
      name: 'Local Image Compressor',
      applicationCategory: 'MultimediaApplication',
      overviewTitle: 'Optimize Images Locally in Your Browser',
      overview:
        'Compress and resize images directly in browser memory with live quality controls and before-and-after previews—no server uploads required.',
      features: [
        {
          title: 'Broad Format Support',
          desc: 'Works with JPG, PNG, WebP, BMP, and Apple HEIC/HEIF photos (automatically decoded to JPEG locally before compression).',
        },
        {
          title: 'Adjustable Quality Control',
          desc: 'Fine-tune output quality with a live slider to balance visual clarity against smaller file size.',
        },
        {
          title: 'Side-by-Side Comparison',
          desc: 'Compare original and compressed file sizes, savings percentage, and zoomable previews before saving.',
        },
        {
          title: 'Drag, Select, or Paste',
          desc: 'Drop files directly onto the page, pick from disk, or paste screenshots straight from your clipboard.',
        },
      ],
      howToTitle: 'How to Compress an Image',
      steps: [
        {
          title: 'Add a Local Image',
          desc: 'Drag an image into the drop zone, click to browse, or press Ctrl/Cmd + V to paste from your clipboard (up to 20 MB).',
        },
        {
          title: 'Local Decoding',
          desc: 'Standard formats begin compressing immediately. HEIC/HEIF files are decoded to JPEG locally first.',
        },
        {
          title: 'Adjust Quality & Compare',
          desc: 'Move the quality slider to see the updated file size and click either preview to inspect fine details.',
        },
        {
          title: 'Download the Result',
          desc: 'Once the size and clarity look right, click Download to save the optimized image to your device.',
        },
      ],
      comparison: {
        title: 'Image Formats & Compression Behavior',
        description:
          'Choosing the right format often saves more bytes than aggressively lowering quality. Here is how common formats behave.',
        headers: ['Format', 'Compression Type', 'Transparency', 'Best Suited For'],
        rows: [
          ['JPEG / JPG', 'Lossy', 'No', 'Photographs, blog hero images, and scenes with rich color gradients'],
          ['PNG', 'Lossless', 'Yes', 'UI screenshots, icons, sharp text graphics, and transparent overlays'],
          ['WebP', 'Lossy & Lossless', 'Yes', 'Modern web assets that need smaller sizes than JPG or PNG'],
          ['HEIC / HEIF', 'High-efficiency lossy', 'Yes', 'iPhone/iPad photos; converted locally to JPEG for broad compatibility'],
        ],
      },
      howItWorksTitle: 'Web Workers & Local Canvas Re-encoding',
      howItWorksParagraphs: [
        'The page reads your file via the browser File API and runs browser-image-compression in a Web Worker (capped at 1024px on the longest edge) without freezing the UI.',
        'For HEIC/HEIF photos, heic2any is loaded on demand locally, and previews render via temporary in-memory Blob Object URLs.',
      ],
      privacyTitle: 'Your Files Stay on Your Device',
      privacyPoints: [
        'Images are processed strictly in browser memory and never uploaded to any server.',
        'Files are not persisted to disk; refreshing or closing the tab releases them automatically.',
        'Only anonymous view and download counters are logged—never file names or image data.',
      ],
      useCases: [
        'Shrinking blog illustrations and documentation screenshots to improve Largest Contentful Paint (LCP).',
        'Converting and compressing heavy iPhone HEIC/JPG photos to fit email or web form upload limits.',
        'Optimizing sensitive screenshots (contracts, invoices, internal dashboards) without sending them to unknown servers.',
      ],
      limitations: [
        'Processes one image at a time; batch ZIP compression is not currently supported.',
        'Constrains the longest edge to 1024px to keep web assets light and prevent mobile memory spikes—not intended for high-DPI print masters.',
        'Input files are capped at 20 MB. Already heavily optimized PNGs or WebPs may show minimal reduction or slightly larger output after Canvas re-encoding.',
      ],
      faqs: [
        {
          question: 'What quality setting works best for websites?',
          answer:
            'For most photographs and blog images, 75% to 85% delivers substantial file size savings with minimal visible artifacts. For UI screenshots with small text, keep quality at 85% or higher and inspect the zoom preview.',
        },
        {
          question: 'Does compression change image resolution?',
          answer:
            'If your image is larger than 1024px on its longest side, the tool scales it proportionally down to 1024px to keep web file sizes practical. Smaller images retain their original dimensions.',
        },
        {
          question: 'Why is a compressed image occasionally larger than the original?',
          answer:
            'If the source file was already aggressively compressed or uses an indexed PNG palette, re-encoding it through the browser Canvas can add overhead. In that case, keep the original file or switch formats.',
        },
        {
          question: 'How can I verify my image is not being uploaded?',
          answer:
            'Open your browser DevTools (F12), switch to the Network tab, and drop an image into the tool. You will see no multipart upload or image payload leaving your browser.',
        },
      ],
      relatedTools: [
        {
          name: 'Image Format Converter Matrix',
          desc: 'Batch convert HEIC, WebP, SVG, PNG, JPG, ICO & AVIF locally across 27 dedicated tools.',
          href: '/convert',
        },
        {
          name: 'Local Shape Cropper',
          desc: 'Crop images into circles, polygons, or custom shapes with transparent PNG/WebP export.',
          href: '/imgcrop',
        },
        {
          name: 'Local Image Splitter',
          desc: 'Split photos into custom grids or 3×3 tiles with live preview and one-click ZIP export.',
          href: '/imgsplit',
        },
        {
          name: 'Local QR Code Generator',
          desc: 'Generate permanent static QR codes in SVG and 1024px PNG completely offline.',
          href: '/qrcode',
        },
      ],
      relatedGuides: [
        {
          title: 'JPG vs PNG vs WebP vs HEIC: Practical Web Image Guide',
          desc: 'Understand lossy vs lossless trade-offs and choose the right format before compressing.',
          href: '/guides/image-format-compression-guide',
        },
        {
          title: 'How Browser-Based File Processing Works',
          desc: 'A plain-English breakdown of Canvas, Web Workers, Object URLs, and verifying local execution.',
          href: '/guides/browser-based-file-processing',
        },
      ],
    },
    imgcrop: {
      slug: 'imgcrop',
      path: '/imgcrop',
      name: 'Local Shape Cropper',
      applicationCategory: 'MultimediaApplication',
      overviewTitle: 'Crop Geometric Shapes and Custom Polygons',
      overview:
        'Cut clean avatars and custom polygons locally on HTML5 Canvas with 8 preset shapes, rotation/flip tools, and transparent PNG or WebP exports.',
      features: [
        {
          title: '8 Preset Geometric Shapes',
          desc: 'Includes Circle, Rounded Rectangle (with Free, 1:1, 16:9, 4:3, 9:16, 3:2 aspect ratios & corner radius), Hexagon, Squircle, Triangle, Diamond, Star, and Octagon.',
        },
        {
          title: 'Custom Polygon Drawing',
          desc: 'Click directly on the image to place 3 or more vertices, drag points to refine, undo steps, and get automatic self-intersection checks.',
        },
        {
          title: 'Rotate, Flip & Zoom Controls',
          desc: 'Rotate 90° left/right, flip horizontally or vertically, zoom smoothly, and reset transformations in one click.',
        },
        {
          title: 'PNG, WebP, JPEG & Clipboard Copy',
          desc: 'Export transparent cutouts as PNG or WebP, standard photos as JPEG, or copy the cropped image straight to your clipboard.',
        },
      ],
      howToTitle: 'How to Crop an Image into a Shape',
      steps: [
        {
          title: 'Load Your Image',
          desc: 'Drag, browse, or paste a static image (JPG, PNG, WebP, or HEIC up to 20 MB; animated GIFs are not supported).',
        },
        {
          title: 'Pick a Shape or Draw a Polygon',
          desc: 'Choose a preset shape like Circle or Star, or switch to Custom mode to place polygon vertices directly on the canvas.',
        },
        {
          title: 'Adjust Framing & Orientation',
          desc: 'Drag the selection box or handles, tweak corner radius, zoom, rotate, or flip while checking the live preview.',
        },
        {
          title: 'Export or Copy',
          desc: 'Select PNG or WebP to preserve transparent corners (or JPEG for opaque rectangular crops), then download or copy.',
        },
      ],
      comparison: {
        title: 'Choosing the Right Export Format',
        description:
          'Areas outside a circular or polygon crop require transparency. Pick your export format accordingly.',
        headers: ['Format', 'Transparent Background', 'Quality & Size', 'Recommended Use'],
        rows: [
          ['PNG', 'Yes', 'Lossless crisp edges, larger file size', 'Circle avatars, star badges, transparent stickers, slide decks'],
          ['WebP', 'Yes', 'Supports alpha transparency at smaller sizes', 'Modern websites, blog thumbnails, lightweight UI assets'],
          ['JPEG', 'No (solid fill)', 'Lossy compression, compact file size', 'Rectangular photos and opaque cover images'],
        ],
      },
      howItWorksTitle: 'HTML5 Canvas 2D Clipping',
      howItWorksParagraphs: [
        'Every preset shape and custom polygon builds a mathematical Canvas 2D clip() mask, rendering rotations, flips, and crops onto an offscreen canvas locally.',
        'Source and export canvases enforce a 4096px edge limit to prevent mobile memory spikes, using requestIdleCallback to keep previews smooth.',
      ],
      privacyTitle: '100% Local Canvas Rendering',
      privacyPoints: [
        'Decoding, clipping, and export run entirely in your browser with zero server uploads.',
        'Clipboard copy uses the native Clipboard API directly without any relay service.',
        'Only anonymous usage counts are recorded, with zero image metadata or pixel data.',
      ],
      useCases: [
        'Generating circular or squircle avatars for GitHub, social profiles, and team pages.',
        'Trimming product screenshots to consistent 16:9 or 4:3 rounded rectangles for documentation.',
        'Cutting irregular custom polygons with transparent backgrounds for slides and banners.',
      ],
      limitations: [
        'Static images only; animated GIFs are rejected to avoid silent frame loss.',
        'Source and exported dimensions are capped at 4096px per edge to protect browser memory.',
        'Clipboard image copy depends on browser Clipboard API support; use Download if unsupported.',
      ],
      faqs: [
        {
          question: 'Why are the corners not transparent after cropping a circle?',
          answer:
            'Check your selected export format. JPEG does not support transparency and fills outer areas with a solid background. Switch to PNG or WebP to keep transparent corners.',
        },
        {
          question: 'Why does Custom mode warn about crossing edges?',
          answer:
            'To guarantee a clean, valid clipping mask, the tool checks whether non-adjacent polygon edges intersect. Use Undo or drag a vertex to untangle the shape.',
        },
        {
          question: 'Does shape cropping reduce image sharpness?',
          answer:
            'Exports map your crop box to the source pixels (up to 4096px). As long as you are not heavily zooming into a tiny low-resolution region, the output retains the source clarity.',
        },
      ],
      relatedTools: [
        {
          name: 'Local Image Compressor',
          desc: 'Shrink your exported PNG, WebP, or JPEG right in the browser before publishing.',
          href: '/imgcompress',
        },
        {
          name: 'Local Image Splitter',
          desc: 'Slice images into custom rows, columns, or 3×3 grids locally with batch ZIP download.',
          href: '/imgsplit',
        },
        {
          name: 'Local QR Code Generator',
          desc: 'Create permanent static QR codes in SVG and 1024px PNG without server tracking.',
          href: '/qrcode',
        },
      ],
      relatedGuides: [
        {
          title: 'Circle Avatars & Transparent Exports: PNG vs WebP Guide',
          desc: 'Avoid common transparency pitfalls and keep cropped graphics crisp across platforms.',
          href: '/guides/shape-cropping-transparent-exports',
        },
        {
          title: 'How Browser-Based File Processing Works',
          desc: 'See how Canvas and local APIs protect your files during everyday editing.',
          href: '/guides/browser-based-file-processing',
        },
      ],
    },
    imgsplit: {
      slug: 'imgsplit',
      path: '/imgsplit',
      name: 'Local Image Splitter',
      applicationCategory: 'MultimediaApplication',
      overviewTitle: 'Split Images into Equal Grids or Drag Custom Cut Lines Locally',
      overview:
        'Divide photos into equal grids, 3×3 social layouts, or drag custom split lines for unequal collages right inside your browser—with full-size zoom inspection, single-tile saving, and one-click ZIP export.',
      features: [
        {
          title: 'Quick Presets & Custom Rows/Columns',
          desc: 'Configure anywhere from 1×1 up to 12×12 (144 tiles), pick 2×2, 3×3, 4×4, 1×3, or 3×1 presets, or switch to Custom mode.',
        },
        {
          title: 'Draggable Split Lines for Unequal Collages',
          desc: 'Grab any horizontal or vertical red line on the source image to adjust cut positions freely with live pixel readouts—plus one-click Reset Equal.',
        },
        {
          title: 'Full-Resolution Source & Tile Zoom Preview',
          desc: 'Inspect proportional split tiles in real time, and click either the source grid or any tile to open a high-resolution lightbox modal.',
        },
        {
          title: 'Flexible Formats & Ordered ZIP Export',
          desc: 'Export as lossless PNG, compact WebP, or adjustable-quality JPG (with white fill for transparency), individually or bundled in a sequentially named ZIP.',
        },
      ],
      howToTitle: 'How to Use the Local Image Splitter',
      steps: [
        {
          title: 'Upload or Paste an Image',
          desc: 'Drop a file, browse your device, or press Ctrl+V / Cmd+V to paste directly from the clipboard (JPG, PNG, WebP, GIF, BMP, HEIC).',
        },
        {
          title: 'Pick a Preset or Drag Custom Split Lines',
          desc: 'Choose 2×2, 3×3, 4×4, or strip presets and adjust rows/columns; for unequal collages, drag the red split lines directly on the source photo (or click Reset Equal anytime).',
        },
        {
          title: 'Zoom-Inspect & Choose Format',
          desc: 'Click the source grid or any preview tile to inspect edges up close, then pick PNG, WebP, or JPG and quality settings.',
        },
        {
          title: 'Download Individual Tiles or All as ZIP',
          desc: 'Save a single tile via its corner icon or preview modal, or click Download All to bundle every tile into a sequentially named ZIP archive.',
        },
      ],
      comparison: {
        title: 'Output Format Reference',
        description: 'Pick the export format that best matches your publishing or design workflow:',
        headers: ['Format', 'Transparency', 'File Size', 'Best For'],
        rows: [
          ['PNG', 'Preserved', 'Larger (Lossless)', 'UI slices, design assets, sprite sheets, print tiling'],
          ['WebP', 'Preserved', 'Smallest', 'Web grids, blog galleries, lightweight assets'],
          ['JPG', 'White background', 'Small (Adjustable)', 'Instagram / social 3×3 grids, photo collages'],
        ],
      },
      howItWorksTitle: 'Fast Preview & Pixel-Exact Slicing',
      howItWorksParagraphs: [
        'During slider adjustments, the preview grid uses pure CSS viewport mapping rather than re-encoding canvases on every frame, keeping interactions smooth even on mobile devices.',
        'When you export, off-screen Canvas slices directly from the full-resolution source using continuous rounded boundaries so adjacent tiles fit together seamlessly with zero missing pixels, then packages them locally with a zero-dependency ZIP builder.',
      ],
      privacyTitle: '100% Browser-Local Privacy',
      privacyPoints: [
        'Your source photos and exported tiles stay strictly in browser memory and are never uploaded to any server.',
        'No watermarks, no usage caps, and no account required—works offline once loaded.',
        'Clearing the image or closing the tab immediately releases object URLs and temporary canvas memory.',
      ],
      useCases: [
        'Social Media Grids: Create seamless 3×3 or 1×3 carousel grids for Instagram, WeChat Moments, and Xiaohongshu.',
        'Long Image Slicing: Split tall infographics, comics, or posters vertically so platforms keep text crisp.',
        'Game & Teaching Assets: Slice sprite sheets, tilemaps, or puzzle pieces into clean individual images.',
        'Print Tiling & Web Layouts: Break oversized artwork into printable sheets or structured web grid cards.',
      ],
      limitations: [
        'Files up to 20 MB are supported; images exceeding 8192 px on any edge are safely downscaled to prevent mobile browser OOM.',
        'Animated GIF files are split using their first static frame rather than preserving frame animation.',
      ],
      faqs: [
        {
          question: 'Will pixels be lost if image dimensions are not evenly divisible?',
          answer:
            'No. Boundary coordinates are computed continuously across the full width and height so every pixel is preserved and all tiles stitch back together seamlessly.',
        },
        {
          question: 'How are tiles named inside the downloaded ZIP?',
          answer:
            'Tiles are numbered left-to-right, top-to-bottom as `filename_01_r1c1.ext`, making it easy to sort and post them in exact order.',
        },
        {
          question: 'Why does batch export download a ZIP file?',
          answer:
            'Browsers often block or prompt repeatedly when a page triggers many simultaneous downloads. Bundling tiles locally into a single ZIP ensures fast, reliable one-click saving.',
        },
      ],
      relatedTools: [
        {
          name: 'Local Shape Cropper',
          desc: 'Crop circles, stars, or custom polygons with transparent PNG / WebP export.',
          href: '/imgcrop',
        },
        {
          name: 'Local Image Compressor',
          desc: 'Shrink JPG, PNG, and WebP file sizes locally before or after splitting.',
          href: '/imgcompress',
        },
        {
          name: 'Image Format Converter',
          desc: 'Batch convert HEIC, WebP, SVG, PNG, JPG, and ICO locally in your browser.',
          href: '/convert',
        },
      ],
      relatedGuides: [
        {
          title: 'Grid Image Splitting Guide: 3×3 Social Grids, Long Strips & Sprite Sheets',
          desc: 'Choose ideal grid layouts, avoid 1px seams, and pick PNG, WebP, or JPG for each platform.',
          href: '/guides/image-grid-splitting-guide',
        },
        {
          title: 'How Browser-Based File Processing Works',
          desc: 'See how Canvas and local APIs protect your files during everyday editing.',
          href: '/guides/browser-based-file-processing',
        },
      ],
    },
    qrcode: {
      slug: 'qrcode',
      path: '/qrcode',
      name: 'Local QR Code Generator',
      applicationCategory: 'UtilitiesApplication',
      overviewTitle: 'Create Permanent Static QR Codes Offline',
      overview:
        'Encode your exact text or URL directly into a standard static QR code with zero redirect tracking—exportable as vector SVG or 1024px PNG.',
      features: [
        {
          title: 'Pure Static Encoding',
          desc: 'Encodes your exact input without redirect links, tracking parameters, or expiration dates.',
        },
        {
          title: 'Full UTF-8 & Multilingual Support',
          desc: 'Encodes payloads in UTF-8 Byte mode so international characters, Chinese text, and symbols scan reliably.',
        },
        {
          title: 'Level M Error Correction & Quiet Zone',
          desc: 'Uses ~15% error recovery (ECC Level M) plus a standard 4-module white quiet zone for reliable scanning.',
        },
        {
          title: 'Matching SVG & 1024px PNG Exports',
          desc: 'Preview, SVG, and PNG all come from the same locked snapshot—crisp vector SVG for print and 1024×1024 PNG for screens.',
        },
      ],
      howToTitle: 'How to Generate and Verify a QR Code',
      steps: [
        {
          title: 'Choose Text or URL Mode',
          desc: 'Enter your exact text or web address. The generator preserves your input verbatim without altering protocols or whitespace.',
        },
        {
          title: 'Generate the Snapshot',
          desc: 'Click Generate to compute the QR matrix locally and lock the preview snapshot.',
        },
        {
          title: 'Test with a Phone Camera',
          desc: 'Before printing or sharing widely, scan the preview with your phone camera to confirm the destination or text.',
        },
        {
          title: 'Download SVG or PNG',
          desc: 'Choose 1024×1024 PNG for slides, docs, and web pages; choose vector SVG for print posters and packaging.',
        },
      ],
      comparison: {
        title: 'Static QR Codes vs. Dynamic Redirect QR Codes',
        description:
          'Understand the trade-offs between permanent static QR codes and hosted dynamic redirect links.',
        headers: ['Dimension', 'This Tool (Static QR)', 'Hosted Dynamic QR'],
        rows: [
          ['Encoded Data', 'Your exact text or URL stored in the matrix', 'A third-party short URL that redirects'],
          ['Expiration Risk', 'Never expires as long as your target URL works', 'Stops working if the provider shuts down or paywalls'],
          ['Privacy', 'No scan analytics or server-side payload logging', 'Provider logs scan times, IPs, and devices'],
          ['Export Quality', 'Vector SVG + sharp 1024×1024 PNG', 'Often watermarked or resolution-limited on free plans'],
        ],
      },
      howItWorksTitle: 'Client-Side Matrix Generation',
      howItWorksParagraphs: [
        'Runs qr.js locally with auto QR version matching and Level M error correction to build a crispEdges vector SVG.',
        'PNG downloads rasterize that exact SVG onto a 1024×1024 offscreen Canvas with image smoothing disabled so every module stays razor-sharp.',
      ],
      privacyTitle: 'Your Input Never Leaves Your Browser',
      privacyPoints: [
        'URLs and text are encoded strictly in local browser memory with no backend API.',
        'Payloads are never logged or stored; editing text will not overwrite your locked snapshot until you regenerate.',
        'Only anonymous button click counters are recorded—never your QR content.',
      ],
      useCases: [
        'Adding permanent, non-expiring QR links to open-source docs, product manuals, and slide decks.',
        'Transferring sensitive local URLs or short snippets from desktop to phone without using cloud clipboards.',
        'Exporting clean vector SVG files for print designers working on business cards, flyers, or signage.',
      ],
      limitations: [
        'Static QR codes cannot change their destination after printing; updating a URL requires generating a new code.',
        'Very long inputs (especially multi-byte Unicode text) can exceed QR specification capacity and trigger a length warning.',
        'Uses high-contrast black-on-white styling with fixed Level M error correction (no embedded logos) to maximize scanner compatibility.',
      ],
      faqs: [
        {
          question: 'Should I download PNG or SVG for printing?',
          answer:
            'Always choose SVG for print materials such as flyers, posters, or packaging—it scales to any physical size with razor-sharp edges. Use the 1024×1024 PNG for presentations, documents, and web pages.',
        },
        {
          question: 'Why does a long URL produce a denser, harder-to-scan QR code?',
          answer:
            'Static QR codes store every character directly in the pattern. More characters require a higher QR version with smaller modules. Stripping unnecessary tracking parameters from URLs makes codes cleaner and faster to scan.',
        },
        {
          question: 'Will my generated QR code ever expire?',
          answer:
            'No. Because the data is encoded directly into the image without a redirect service, it will work indefinitely as long as the destination URL remains online.',
        },
      ],
      relatedTools: [
        {
          name: 'Local Barcode Generator',
          desc: 'Generate 20 standard 1D barcode formats (CODE128, EAN-13, UPC-A, ITF-14) locally in your browser.',
          href: '/barcode',
        },
        {
          name: 'Local Image Compressor',
          desc: 'Compress JPG, PNG, WebP, and HEIC images locally in your browser.',
          href: '/imgcompress',
        },
        {
          name: 'AI Quota Tracker',
          desc: 'Track usage limits and daily check-ins across AI platforms using localStorage.',
          href: '/aiquota',
        },
      ],
      relatedGuides: [
        {
          title: 'Static QR Codes & Multi-Platform AI Quota Workflows',
          desc: 'Learn QR error correction basics and practical habits for managing AI subscriptions.',
          href: '/guides/qr-code-and-ai-quota-workflows',
        },
        {
          title: 'How Browser-Based File Processing Works',
          desc: 'Why client-side utilities reduce privacy exposure for everyday digital tasks.',
          href: '/guides/browser-based-file-processing',
        },
      ],
    },
    videogif: {
      slug: 'videogif',
      path: '/videogif',
      name: 'Local Video to GIF Converter',
      applicationCategory: 'MultimediaApplication',
      overviewTitle: 'Turn Short Videos into Crisp GIFs Locally in Your Browser',
      overview:
        'Trim and convert MP4, WebM, and MOV clips into lightweight animated GIFs directly in your browser — zero server uploads.',
      features: [
        {
          title: 'Direct-Drag Filmstrip Trimmer',
          desc: 'Drag the start and end handles or slide the whole selection across the thumbnail strip with looped preview playback.',
        },
        {
          title: 'Smooth Local Processing',
          desc: 'Processes frames smoothly in the background while keeping memory usage low, with instant cancel support.',
        },
        {
          title: '6 Scene Presets & Flexible Controls',
          desc: 'Includes WeChat, Discord/Slack, Social Post, Blog/Docs, Crisp HD, and Screencast presets, plus expandable controls for speed, reverse, boomerang, palette colors, and dithering.',
        },
        {
          title: 'Live Size Estimate & Safety Guards',
          desc: 'Estimates frame count and approximate output size in real time and enforces safe duration/frame caps to avoid mobile browser crashes.',
        },
      ],
      howToTitle: 'How to Convert Video to GIF Locally',
      steps: [
        {
          title: 'Load a Local Video',
          desc: 'Drop or pick a browser-playable MP4, WebM, or MOV file (up to 200 MB).',
        },
        {
          title: 'Drag to Trim on the Filmstrip',
          desc: 'Drag the red start/end handles or pan the selection directly across the thumbnail strip while watching live frame previews (30s cap).',
        },
        {
          title: 'Pick a Preset or Tune Settings',
          desc: 'Apply one of 6 quick presets or adjust width and FPS. Expand More Options for speed, reverse, boomerang, palette colors, and dithering.',
        },
        {
          title: 'Generate, Zoom Preview & Export',
          desc: 'Click Generate GIF to preview in place or zoom fullscreen. Use Smaller for one-click lighter re-encoding, or click Convert → to extract static covers.',
        },
      ],
      comparison: {
        title: 'Recommended Presets by Use Case',
        description: 'GIF size scales with pixel area and total frames; match one of the 6 built-in presets to your channel.',
        headers: ['Use Case', 'Width', 'FPS', 'Colors / Dither', 'Typical Size'],
        rows: [
          ['WeChat Stickers', '240 px', '10 fps', '128 colors · Dither On', '300 KB – 1 MB'],
          ['Discord / Slack', '320 px', '12 fps', '128 colors · Dither On', '500 KB – 1.8 MB'],
          ['Social Posts', '480 px', '12 fps', '256 colors · Dither On', '1 MB – 3 MB'],
          ['Blog / README Demos', '640 px', '12 fps', '256 colors · Dither On', '1.5 MB – 4.5 MB'],
          ['Crisp HD Clips', '800 px', '15 fps', '256 colors · Dither On', '3 MB – 8 MB'],
          ['Code / Terminal Screencast', '640 px', '8 fps', '64 colors · Dither Off', '400 KB – 1.5 MB'],
        ],
      },
      howItWorksTitle: 'How It Works Under the Hood',
      howItWorksParagraphs: [
        'Your local file is attached via an in-memory Blob URL to an offscreen HTMLVideoElement so the browser decodes frames natively without uploading a single byte.',
        'Each sampled frame is scaled on Canvas and transferred zero-copy (Transferable ArrayBuffer) to a dedicated Web Worker running optional 4x4 Bayer ordered dithering, RGB565 palette quantization, and LZW GIF89a compression.',
      ],
      privacyTitle: 'Privacy & Security',
      privacyPoints: [
        'Video decoding, frame sampling, quantization, and GIF packaging run 100% locally in your browser.',
        'Temporary Object URLs and Worker threads are released automatically when you switch files or close the tab.',
      ],
      useCases: [
        'Creating lightweight product demos for technical blogs, documentation, and GitHub READMEs.',
        'Turning short screen recordings or clips into chat stickers for WeChat, Slack, or Discord.',
        'Making reverse or boomerang loop animations without installing desktop software.',
      ],
      limitations: [
        'Relies on native browser video decoding, so MKV, AVI, FLV, or unsupported HEVC/H.265 streams cannot be decoded (prefer H.264 MP4 or WebM).',
        'Capped at 30 seconds, 360 frames, and 960 px width per export to keep memory stable across desktop and mobile browsers.',
        'GIF does not store audio and supports up to 256 colors per frame.',
      ],
      faqs: [
        {
          question: 'Why does a MOV or MP4 file say the browser cannot decode it?',
          answer:
            'Some devices record in HEVC (H.265) or specialized codecs that not every browser decodes natively. H.264 (AVC) MP4 and WebM work most reliably across Chrome, Edge, Firefox, and Safari.',
        },
        {
          question: 'How can I reduce the exported GIF file size?',
          answer:
            'Trim the clip shorter, reduce output width (halving width cuts pixels by 75%), lower FPS to 8–10, and for clean UI/code screencasts reduce palette colors to 64–128 with dithering turned off.',
        },
        {
          question: 'Why are exports capped at 30 seconds and 360 frames?',
          answer:
            'GIF stores full indexed frames without modern inter-frame video compression. Longer clips quickly grow to tens of megabytes and risk exhausting mobile browser memory.',
        },
      ],
      relatedTools: [
        {
          name: 'Image Format Converter',
          desc: 'Extract a static PNG, JPG, or WebP cover frame from your GIF.',
          href: '/convert',
        },
        {
          name: 'Shape Cropper',
          desc: 'Crop static images into preset shapes or custom polygons.',
          href: '/imgcrop',
        },
        {
          name: 'Local Image Compressor',
          desc: 'Compress JPG, PNG, and WebP images locally without uploads.',
          href: '/imgcompress',
        },
      ],
      relatedGuides: [
        {
          title: 'Local Video to GIF Guide: Mastering FPS, Resolution & File Size',
          desc: 'Practical presets, frame-accurate trimming, and one-click size reduction tips.',
          href: '/guides/video-to-gif-optimization-guide',
        },
        {
          title: 'How Browser-Based File Processing Works',
          desc: 'Why client-side decoding and Web Workers protect everyday file privacy.',
          href: '/guides/browser-based-file-processing',
        },
      ],
    },
    aiquota: {
      slug: 'aiquota',
      path: '/aiquota',
      name: 'AI Quota Tracker',
      applicationCategory: 'ProductivityApplication',
      overviewTitle: 'Manage Multi-Platform AI Quotas Locally',
      overview:
        'Manually configure and track daily limits, credit balances, and check-in rewards in your browser, with automatic daily resets and JSON backup.',
      features: [
        {
          title: 'Flexible Usage & Remaining Modes',
          desc: 'Track either Used / Limit counters or Remaining Percentage bars with custom units, color coding, and optional daily reset.',
        },
        {
          title: 'Daily Check-Ins & Expiry Tracking',
          desc: 'Log recurring check-in rewards with configurable validity windows (from midnight or check-in time) and automatic expiration settlement.',
        },
        {
          title: 'Automatic Local-Day Reset & Filtering',
          desc: 'Automatically resets daily-flagged indicators when your local calendar date rolls over, plus search, status filters, and drag-to-reorder.',
        },
        {
          title: 'JSON Export & Merge Import',
          desc: 'Back up all platform configurations as JSON or copy to clipboard, and restore or merge them on another device.',
        },
      ],
      howToTitle: 'How to Track Your AI Quotas',
      steps: [
        {
          title: 'Explore or Clear the Sample Card',
          desc: 'First-time visitors see a sample Midjourney Standard plan card demonstrating normal, warning, and depleted states.',
        },
        {
          title: 'Add Your AI Platforms',
          desc: 'Click Add Platform to enter names, an optional official link, card color, usage indicators, credit balance, or check-in rules.',
        },
        {
          title: 'Update Progress as You Work',
          desc: 'Use +/- buttons, remaining percentage controls (hold Shift for 10% steps), or the daily check-in dialog to keep counts current.',
        },
        {
          title: 'Export JSON Backups Periodically',
          desc: 'Because data stays in your browser localStorage, export a JSON backup via Data Sync before clearing browser storage or switching devices.',
        },
      ],
      comparison: {
        title: 'Supported Tracking Modules',
        description:
          'Mix and match these tracking types to match how each AI service structures its limits.',
        headers: ['Tracking Module', 'Best For', 'Daily Rollover Behavior'],
        rows: [
          ['Usage Counter (Used / Limit)', 'Daily prompt caps, monthly Fast GPU hours, concurrent job slots', 'Resets to 0 on new local day if Daily Reset is enabled'],
          ['Remaining Percentage', 'Rolling quota bars shown as remaining %', 'Quick 1% / Shift+10% adjustments; optional daily reset'],
          ['Credit Balance', 'Prepaid or free credit pools deducted per generation', 'Can optionally reset to initial balance each day'],
          ['Daily Check-In & Expiry', 'Daily login bonuses with limited validity windows', 'Refreshes check-in status daily and settles expired rewards automatically'],
        ],
      },
      howItWorksTitle: 'Client-Side Board & Local Persistence',
      howItWorksParagraphs: [
        'All platform configs, usage counts, and check-in records are saved as JSON in your browser localStorage under ichenghub_ai_quotas.',
        'When your local calendar date rolls over past midnight, the client script automatically resets daily indicators and settles expired check-ins.',
      ],
      privacyTitle: 'No Third-Party Account Access Required',
      privacyPoints: [
        'Never connects to third-party AI accounts or asks for API keys, cookies, or passwords.',
        'All configurations and usage records remain strictly in local browser storage.',
        'Cross-device transfers happen only when you manually export and import JSON.',
      ],
      useCases: [
        'Monitoring multiple free and paid AI subscriptions in one place to avoid hitting rate limits mid-project.',
        'Keeping track of daily check-in bonuses and short-lived promotional credits before they expire.',
        'Building a quick-launch personal AI workspace with official links and live manual usage indicators.',
      ],
      limitations: [
        'Usage numbers must be updated manually; automatic live syncing with third-party AI providers is not supported.',
        'Data relies on browser localStorage—clearing site data or using incognito mode will erase unexported changes.',
        'No automatic cloud sync across devices; use the built-in JSON export/import tool to move your setup.',
      ],
      faqs: [
        {
          question: 'Can this tool automatically fetch my remaining ChatGPT or Midjourney quota?',
          answer:
            'No. For privacy reasons and because third-party platforms do not expose universal client-side quota APIs, all limits and usage updates are entered manually by you.',
        },
        {
          question: 'Why did my saved platforms not appear on another computer?',
          answer:
            'All data is stored locally in your browser localStorage rather than on our servers. Open Data Sync on your original device to export a JSON file, then import it on the new device.',
        },
        {
          question: 'Which timezone controls the daily reset?',
          answer:
            'Daily resets follow your device local calendar date (YYYY-MM-DD). Once your local date advances, indicators marked for daily reset and daily check-ins refresh automatically.',
        },
      ],
      relatedTools: [
        {
          name: 'AI Tools Directory',
          desc: 'Explore reviewed AI and productivity tools organized by practical category.',
          href: '/tools',
        },
        {
          name: 'Local QR Code Generator',
          desc: 'Create permanent static QR codes in SVG and 1024px PNG completely offline.',
          href: '/qrcode',
        },
      ],
      relatedGuides: [
        {
          title: 'Static QR Codes & Multi-Platform AI Quota Workflows',
          desc: 'Practical habits for tracking AI subscriptions and avoiding wasted credits.',
          href: '/guides/qr-code-and-ai-quota-workflows',
        },
        {
          title: 'How Browser-Based File Processing Works',
          desc: 'Understand localStorage privacy boundaries and when to back up browser data.',
          href: '/guides/browser-based-file-processing',
        },
      ],
    },
    barcode: {
      slug: 'barcode',
      path: '/barcode',
      name: 'Local Barcode Generator',
      applicationCategory: 'UtilitiesApplication',
      overviewTitle: 'Create Print-Ready Standard Barcodes Locally in Your Browser',
      overview:
        'Generate 20 standard 1D barcode formats—including CODE128, EAN-13, UPC-A, CODE39, ITF-14, and MSI—entirely in your browser with zero uploads. Customize dimensions, margins, and colors, then export crisp PNG/SVG or copy directly to your clipboard.',
      features: [
        {
          title: '20 Industry-Standard Formats',
          desc: 'Covers CODE128 (A/B/C), CODE39, EAN-13/8/5/2, UPC-A/E, ITF-14, ITF, MSI variants, Pharmacode, and Codabar for retail, warehouse, and logistics.',
        },
        {
          title: 'Live Preview & Full Style Control',
          desc: 'Fine-tune bar width, height, human-readable text toggle, font size, quiet-zone margin, and background/line colors with instant visual feedback.',
        },
        {
          title: 'Crisp PNG, Vector SVG & One-Click Copy',
          desc: 'Export 2x sharp-edged PNGs for documents and labels, download lossless vector SVGs for print design, or copy PNG directly to your clipboard.',
        },
        {
          title: 'Built-In Validation & Contrast Checks',
          desc: 'Real-time format validation explains exact character and length rules, while contrast checks warn you before printing hard-to-scan color combinations.',
        },
      ],
      howToTitle: 'How to Create a Barcode',
      steps: [
        {
          title: 'Enter Content to Encode',
          desc: 'Type the text, numeric code, or product ID you want to encode—or click a Quick Example pill to load a valid sample immediately.',
        },
        {
          title: 'Choose the Barcode Format',
          desc: 'Pick the standard that fits your workflow: CODE128 for general use, EAN-13 / UPC-A for retail items, or ITF-14 for shipping cartons.',
        },
        {
          title: 'Customize Appearance',
          desc: 'Adjust bar width, height, font size, quiet zone margin, and colors to match your label size and printer specifications.',
        },
        {
          title: 'Download or Copy',
          desc: 'Export as high-resolution PNG or vector SVG, or copy the image to your clipboard for direct pasting into documents and inventory tools.',
        },
      ],
      comparison: {
        title: 'Common Barcode Formats at a Glance',
        description: 'Each barcode standard enforces specific character sets and lengths. Pick the right one for your scanner and workflow:',
        headers: ['Format', 'Allowed Characters & Length', 'Typical Use Cases'],
        rows: [
          ['CODE128', 'All standard ASCII characters, variable length', 'Inventory tracking, internal asset tags, shipping labels'],
          ['EAN-13', '12 or 13 digits (auto check digit for 12)', 'Global retail packaging and POS checkout systems'],
          ['UPC-A', '11 or 12 digits (auto check digit for 11)', 'North American retail product barcodes'],
          ['CODE39', 'Digits, uppercase A-Z, and basic symbols', 'Document archiving, forms, industrial & healthcare labels'],
          ['ITF-14', '13 or 14 digits', 'Outer shipping cartons, pallets, and warehouse logistics'],
        ],
      },
      howItWorksTitle: 'Client-Side Vector Encoding & Sharp Rasterization',
      howItWorksParagraphs: [
        'As you edit the input or sliders, the local JsBarcode engine calculates bar/space patterns and check digits directly in your browser and outputs a crisp vector SVG with sharp edge rendering.',
        'When you click Download PNG or Copy Image, the same SVG is rasterized onto an offscreen 2x HTML5 Canvas with image smoothing disabled so bar edges stay razor-sharp for thermal and laser printers.',
      ],
      privacyTitle: 'Zero Uploads, 100% Browser-Local',
      privacyPoints: [
        'All encoding, preview rendering, PNG/SVG generation, and clipboard operations happen strictly in your browser memory.',
        'Your product SKUs, asset IDs, or tracking numbers are never sent to any remote server.',
        'Free for both personal and commercial use with no watermarks, signup, or usage caps.',
      ],
      useCases: [
        'Retail packaging: create standard EAN-13 or UPC-A labels for store shelves and POS checkout.',
        'Inventory & asset management: generate compact CODE128 labels for stockrooms and equipment.',
        'Shipping & logistics: produce ITF-14 barcodes for outer cartons and automated warehouse sorting.',
        'Document & form tracking: add CODE39 barcodes to invoices, folders, and lab sheets.',
      ],
      limitations: [
        'This tool generates 1D linear barcodes. For URLs or Unicode/Chinese text QR codes, use our Local QR Code Generator instead.',
        'For official retail distribution, always register your GS1 company prefix before generating commercial EAN-13 or UPC-A codes.',
        'Before mass printing, keep a sufficient quiet zone margin (at least 10px), use high-contrast black-on-white colors, and test with your target scanner.',
      ],
      faqs: [
        {
          question: 'Which barcode format should I use?',
          answer:
            'Use CODE128 for general text or internal IDs, EAN-13 (13 digits) for global retail, UPC-A (12 digits) for North American retail, CODE39 for alphanumeric forms/documents, and ITF-14 (14 digits) for shipping cartons.',
        },
        {
          question: 'Can I use these barcodes commercially?',
          answer:
            'Yes. Every barcode generated here is watermark-free and free to use for both personal and commercial projects.',
        },
        {
          question: 'Why does EAN-13 or UPC-A say my input is invalid?',
          answer:
            'Retail standards require exact digit counts and valid check digits (e.g., 12 digits for EAN-13 so the check digit is computed automatically, or 13 digits with a valid final check digit). Click a Quick Example to test a valid code.',
        },
        {
          question: 'Should I download PNG or SVG?',
          answer:
            'Choose PNG or Copy Image for spreadsheets, Word docs, and quick sharing. Choose SVG when sending artwork to a print shop or scaling freely in vector editors like Illustrator or Figma.',
        },
      ],
      relatedTools: [
        {
          name: 'Local QR Code Generator',
          desc: 'Create permanent offline static QR codes in SVG and 1024px PNG with zero tracking.',
          href: '/qrcode',
        },
        {
          name: 'Local Image Compressor',
          desc: 'Compress JPG, PNG, WebP, and HEIC images locally in your browser without uploads.',
          href: '/imgcompress',
        },
      ],
      relatedGuides: [
        {
          title: 'Barcode Format Selection & Printing Guide: CODE128, EAN-13, UPC-A & ITF-14',
          desc: 'Learn 1D barcode standards, check digits, quiet-zone margins, and PNG vs SVG print tips.',
          href: '/guides/barcode-formats-and-printing-guide',
        },
        {
          title: 'How Browser-Based File Processing Works',
          desc: 'Understand offscreen Canvas rendering and browser-local privacy guarantees.',
          href: '/guides/browser-based-file-processing',
        },
      ],
    },
    codecard: {
      slug: 'codecard',
      path: '/codecard',
      name: 'Code & Prompt Card Generator',
      applicationCategory: 'DeveloperApplication',
      overviewTitle: 'Browser-Local Ray.so & Carbon Alternative for Code and AI Prompts',
      overview:
        'Render code snippets or structured AI prompts into polished macOS-framed cards with gradient backgrounds, syntax highlighting, and line emphasis—exported locally as Retina PNG, WebP, or vector SVG with zero uploads.',
      features: [
        {
          title: 'Dual Code & AI Prompt Modes',
          desc: 'Code mode uses PrismJS across 16 languages with optional line numbers; Prompt mode highlights headings, {{variables}}, [placeholders], **bold**, and role prefixes for readable AI prompt cards.',
        },
        {
          title: '9 Curated Themes & 8 Gradient Backdrops',
          desc: 'Switch between Midnight, Dracula, Nord, Monokai, Tokyo Night, Catppuccin, GitHub Light, Warm Paper, and Solarized paired with multi-stop mesh gradients or transparent output.',
        },
        {
          title: 'Social Aspect Ratios & Focus / Diff Marks',
          desc: 'Lock output to Auto, 16:9 (blogs/X), 4:3 (slides), 3:4 (portrait social), or 1:1 square, and annotate lines with "2, 5-7, +8, -3" for blue focus, green added, and red removed lines.',
        },
        {
          title: 'Retina PNG / WebP / SVG & Compressor Handoff',
          desc: 'Export at 1x, 2x, or 3x DPR, copy directly to clipboard, or hand off the rendered PNG straight to our local Image Compressor via IndexedDB.',
        },
      ],
      howToTitle: 'How to Create a Code or Prompt Card',
      steps: [
        {
          title: 'Pick Mode & Paste Content',
          desc: 'Choose Code Card or Prompt Card, paste your snippet or AI prompt, or click a Quick Template to try ready-made examples.',
        },
        {
          title: 'Choose Theme & Backdrop',
          desc: 'Select the syntax language or prompt badge, customize the window title, and pick a gradient backdrop and light/dark theme.',
        },
        {
          title: 'Fine-Tune Ratio & Line Emphasis',
          desc: 'Expand Appearance & Layout to set aspect ratio, macOS window chrome, padding, font size, watermark, and highlighted line numbers.',
        },
        {
          title: 'Export or Copy Instantly',
          desc: 'Choose 1x/2x/3x resolution and download PNG, WebP, SVG, or copy the image directly into your blog, README, X post, or slide deck.',
        },
      ],
      comparison: {
        title: 'Export Format Comparison',
        description: 'Pick the best format for where you plan to publish your card:',
        headers: ['Format', 'Key Strengths', 'Best Use Cases'],
        rows: [
          ['PNG (2x / 3x)', 'Lossless sharpness, transparency support, universal compatibility', 'GitHub READMEs, X/Twitter posts, docs, and social media'],
          ['WebP (2x)', '50%–70% smaller than PNG at virtually identical clarity', 'Technical blogs, personal websites, and fast-loading articles'],
          ['SVG (Vector)', 'Infinitely scalable with crisp vector shapes and text', 'Keynote/PowerPoint slides, Figma editing, and print layouts'],
        ],
      },
      howItWorksTitle: 'Pure Frontend Canvas 2D & Native SVG Rendering',
      howItWorksParagraphs: [
        'Unlike DOM-to-image approaches (html2canvas or SVG foreignObject) that often suffer from clipped shadows, inconsistent fonts, or Safari canvas tainting, this tool runs a deterministic tokenizer and layout engine directly in your browser.',
        'Code snippets are tokenized with PrismJS while AI prompts use semantic pattern matching for variables, headings, and roles. The layout engine measures mixed Latin/CJK widths accurately, then renders multi-stop gradients, soft shadows, macOS window chrome, and crisp typography onto a Retina Canvas or standalone SVG.',
      ],
      privacyTitle: '100% Browser-Local Privacy Guarantee',
      privacyPoints: [
        'All syntax highlighting, layout calculation, Canvas/SVG rendering, and clipboard copy happen strictly inside local browser memory.',
        'Proprietary code, internal configs, and private prompt engineering drafts are never transmitted to any server.',
        'No account required and no forced branding—the footer signature can be customized or turned off with one click.',
      ],
      useCases: [
        'Tech blogs & GitHub READMEs: turn key snippets into crisp visual anchors that stand out in feeds.',
        'X / Twitter developer threads: highlight the exact lines that matter using 16:9 or Auto cards.',
        'AI prompt sharing: format system prompts with clear variable pills and role labels in 3:4 portrait cards.',
        'Talks & slide decks: export transparent PNGs or vector SVGs that stay razor-sharp on large projectors.',
      ],
      limitations: [
        'Canvas typography uses locally installed system monospace and sans-serif fonts (e.g. JetBrains Mono, SF Mono, Inter, PingFang SC).',
        'For best readability on social feeds, keep cards between 5 and 35 lines.',
      ],
      faqs: [
        {
          question: 'What is the difference between Code mode and Prompt mode?',
          answer:
            'Code mode uses PrismJS language grammars with monospace typography and optional line numbers. Prompt mode uses readable sans-serif typography and highlights # headings, {{variables}}, [placeholders], **bold** text, and role prefixes.',
        },
        {
          question: 'How do I highlight lines or show Diff additions/removals?',
          answer:
            'Open "Frame & Layout" and enter comma-separated line numbers or ranges in "Line highlight / Diff marks": plain numbers (2, 5-7) show blue focus, + prefixes (+8) show green additions, and - prefixes (-3) show red removals.',
        },
        {
          question: 'Should I export at 2x or 3x scale?',
          answer:
            '2x is ideal for Retina displays, blogs, and social platforms with a great balance of sharpness and file size. Use 3x when you need ultra-high-DPI assets or plan to crop/zoom later.',
        },
        {
          question: 'Is my code or prompt uploaded anywhere?',
          answer:
            'No. Everything runs 100% locally in your browser with zero network requests for your content.',
        },
      ],
      relatedTools: [
        {
          name: 'Local Image Compressor',
          desc: 'Shrink exported PNG or WebP cards even further locally in your browser.',
          href: '/imgcompress',
        },
        {
          name: 'Local Image Splitter',
          desc: 'Slice long cards into multi-slide carousels with draggable split lines.',
          href: '/imgsplit',
        },
      ],
      relatedGuides: [
        {
          title: 'Code & AI Prompt Card Design Guide: Aspect Ratios, Diff Highlights & Export Formats',
          desc: 'Channel-by-channel recommendations for ratios, themes, diff marks, and PNG/WebP/SVG exports.',
          href: '/guides/code-and-prompt-card-guide',
        },
        {
          title: 'JPG, PNG, WebP & HEIC: Choosing the Right Format and Compression',
          desc: 'Learn how to balance visual clarity and file size for blogs and social posts.',
          href: '/guides/image-format-compression-guide',
        },
      ],
    },
  },
};

export function getToolGuide(locale: string, slug: ToolGuideContent['slug']): ToolGuideContent {
  const lang = locale === 'en' ? 'en' : 'zh';
  return TOOL_GUIDES[lang][slug];
}
