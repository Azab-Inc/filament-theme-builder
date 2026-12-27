import { clarityTagUrl } from '@/utils/clarity-tag-url'
import { isValidClarityProjectId } from '@/utils/clarity-project-id'

// A data document has no inherited base URL. Never interpolate editor state here.
export function clarityFrame(projectId: string): string {
  if (!isValidClarityProjectId(projectId)) throw new Error('Invalid analytics project')
  const markup: string = `<!doctype html><meta name="referrer" content="no-referrer">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' https://*.clarity.ms; connect-src https://*.clarity.ms; img-src https://*.clarity.ms; base-uri 'none'">
    <script>
      window.clarity = function(){ (window.clarity.q ||= []).push(arguments) };
      clarity('consentv2', { ad_Storage:'denied', analytics_Storage:'granted' });
      clarity('event','builder_open');
      addEventListener('message', e => {
        if (e.source === parent && (e.data === 'export_open' || e.data === 'inspector_toggle')) clarity('event',e.data);
      });
    </script><script async referrerpolicy="no-referrer" src="${clarityTagUrl(projectId)}"></script>`
  return `data:text/html;charset=utf-8,${encodeURIComponent(markup)}`
}
