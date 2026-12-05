# GitHub / Google OAuth 服务端反代（Cloudflare Worker）

用于解决国内阿里云 ECS 直连 `github.com` / `api.github.com` 及 Google OIDC 端点偶发超时、无法直连导致登录失败的问题。

## 白名单转发接口

仅转发 NextAuth GitHub / Google Provider 服务端所需的接口与健康检查端点：

### GitHub OAuth
- `GET/HEAD /health` -> 探测 `https://github.com/login/oauth/authorize` 连通性
- `POST /login/oauth/access_token` -> `https://github.com/login/oauth/access_token`
- `GET /user` -> `https://api.github.com/user`
- `GET /user/emails` -> `https://api.github.com/user/emails`

### Google OIDC
- `GET/HEAD /google/health` -> 探测 `https://accounts.google.com/.well-known/openid-configuration` 连通性
- `GET /google/.well-known/openid-configuration` -> `https://accounts.google.com/.well-known/openid-configuration`
- `POST /google/token` -> `https://oauth2.googleapis.com/token`
- `GET /google/oauth2/v3/certs` -> `https://www.googleapis.com/oauth2/v3/certs`
- `GET /google/v1/userinfo` -> `https://openidconnect.googleapis.com/v1/userinfo`

所有请求均需携带 `X-Proxy-Secret` 请求头，未携带或密钥不匹配一律返回 `401`。

## 部署步骤

### 方式一：Cloudflare Dashboard 直接部署（最快）

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/) -> **Workers & Pages** -> **Create** -> **Create Worker**。
2. 命名（例如 `ichenghub-github-oauth-proxy`）并部署后，点击 **Edit code**，将 `src/index.js` 完整代码粘贴进去并点击 **Deploy**。
3. 在 Worker 的 **Settings -> Variables and Secrets** 中新增一个 **Secret**：
   - 名称：`PROXY_SECRET`
   - 值：随机生成的长字符串（可用 `openssl rand -hex 32` 生成）
4. 在 Worker 的 **Settings -> Domains & Routes** 中绑定一个**自定义子域名**（例如 `gh-oauth.你的域名.com`）。
   > 不要使用默认的 `*.workers.dev`，国内服务器访问默认域名通常会被阻断。

### 方式二：Wrangler CLI 部署

```bash
cd workers/github-oauth-proxy
npx wrangler login
npx wrangler secret put PROXY_SECRET
npx wrangler deploy
```

部署后在 Cloudflare 后台绑定自定义子域名（或在 `wrangler.jsonc` 中取消 `routes` 注释后重新 `deploy`）。

## 配置到阿里云服务器

在阿里云服务器的 `platform/.env` 中添加以下两项：

```env
GITHUB_OAUTH_PROXY_BASE="https://gh-oauth.你的域名.com"
GITHUB_OAUTH_PROXY_SECRET="与 Worker 中一致的 PROXY_SECRET"
# 可选：Google 默认自动复用上述反代地址与密钥；如需独立反代可单独配置：
# GOOGLE_OAUTH_PROXY_BASE="https://google-oauth.你的域名.com"
# GOOGLE_OAUTH_PROXY_SECRET="与 Google Worker 一致的 PROXY_SECRET"
```

保存后重启 PM2 进程即可生效：

```bash
pm2 restart ai-tool-portal --update-env
```

如需回滚为直连 GitHub，只需删除或注释上述两个环境变量并重启 PM2。

## 验证反代是否生效

在阿里云服务器上执行：

```bash
curl -i -H "X-Proxy-Secret: 你的PROXY_SECRET" https://gh-oauth.你的域名.com/health
curl -i -H "X-Proxy-Secret: 你的PROXY_SECRET" https://gh-oauth.你的域名.com/google/health
```

返回 `HTTP/2 200` 且响应体为 `{"ok":true,...}` 即说明链路畅通。
