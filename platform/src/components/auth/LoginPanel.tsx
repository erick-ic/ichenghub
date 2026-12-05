'use client';

import { useTranslations } from 'next-intl';
import { GitHubIcon, GiteeIcon, GoogleIcon } from './OAuthProviderIcons';
import { signInAction } from './signInAction';
import LoginPanelClient from './LoginPanelClient';

interface LoginPanelProps {
  locale: string;
  redirectTo: string;
  error?: string;
  mounted: boolean;
}

// 登录卡片 Client Component：使用 useTranslations() 取文案。
// Next.js 14 不允许 Client Component import Server Component，
// 因此 LoginPanel 必须也是 client。signInAction 通过独立 'use server' 文件调用。
export default function LoginPanel({ locale: _locale, redirectTo, error, mounted }: LoginPanelProps) {
  const t = useTranslations('Profile.login');
  const tAccounts = useTranslations('Profile.accounts.providers');

  // 1 + 2 布局：Google 独占首行纯净白底主入口，下方双列并排 GitHub 与 Gitee。
  // 三个平台统一使用 20x20 实心品牌 SVG 图标，保证视觉大小完全一致。
  const featuredProvider = {
    id: 'google',
    label: t('providers.google'),
    redirectingLabel: t('redirecting.google'),
    icon: <GoogleIcon className="h-5 w-5" />,
    availabilityCheckUrl: '/api/auth/google-health',
    action: signInAction.bind(null, 'google', redirectTo) as () => Promise<void>,
  };

  const secondaryProviders = [
    {
      id: 'github',
      label: tAccounts('github'),
      redirectingLabel: t('redirecting.github'),
      icon: <GitHubIcon className="h-5 w-5 text-[#18181b]" />,
      availabilityCheckUrl: '/api/auth/github-health',
      action: signInAction.bind(null, 'github', redirectTo) as () => Promise<void>,
    },
    {
      id: 'gitee',
      label: tAccounts('gitee'),
      redirectingLabel: t('redirecting.gitee'),
      icon: <GiteeIcon className="h-5 w-5" />,
      availabilityCheckUrl: '/api/auth/gitee-health',
      action: signInAction.bind(null, 'gitee', redirectTo) as () => Promise<void>,
    },
  ];

  const accountNotLinked = error === 'OAuthAccountNotLinked';
  const showError = Boolean(
    error && [
      'OAuthSignin',
      'OAuthCallback',
      'OAuthSignInError',
      'OAuthCallbackError',
      'AccessDenied',
      'Configuration',
      'Default',
      'OAuthAccountNotLinked',
    ].includes(error)
  );

  return (
    <LoginPanelClient
      title={t('title')}
      subtitle={t('subtitle')}
      privacy={t('privacy')}
      dividerLabel={t('orDeveloper')}
      featuredProvider={featuredProvider}
      secondaryProviders={secondaryProviders}
      showError={showError}
      errorTitle={accountNotLinked ? t('accountNotLinked.title') : t('error.title')}
      errorMessage={accountNotLinked ? t('accountNotLinked.message') : t('error.message')}
      errorCloseLabel={t('error.close')}
      mounted={mounted}
    />
  );
}
