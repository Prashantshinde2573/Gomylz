import { LOGO } from '@/lib/assets';

/** The existing wordmark's first letter, cropped into a compact assistant mark. */
export function AssistantAvatar(){
 return <span className="assistant-avatar"><svg viewBox="0 0 40 36" aria-hidden="true" focusable="false"><image href={LOGO.src} width="103" height="36"/></svg><span className="sr-only">Mylz AI</span></span>;
}
