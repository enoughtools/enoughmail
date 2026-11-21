// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { mailLinks, safeMailHtml } from '../apps/mail/src/ui/safe-html';
const parse = (html: string) => { const template = document.createElement('template'); template.innerHTML = safeMailHtml(html); return template.content; };

describe('Clickable email links', () => {
  it('preserves styled buttons and image links with safe new-tab navigation', () => {
    const fragment = parse('<a href="https://example.test/confirm?a=1&amp;b=2" target="_top" rel="opener" ping="https://tracker.test" download onclick="alert(1)" style="background:#123;padding:12px">Confirm <span>account</span></a><a href="http://example.test/"><img alt="Read more" src="https://images.example.test/banner.png"></a>');
    const anchors = [...fragment.querySelectorAll('a')];
    expect(anchors[0].getAttribute('href')).toBe('https://example.test/confirm?a=1&b=2');
    expect(anchors[0].style.padding).toBe('12px');
    expect(anchors[0].querySelector('span')?.textContent).toBe('account');
    expect(anchors[1].getAttribute('href')).toBe('http://example.test/');
    for (const anchor of anchors) {
      expect(anchor.getAttribute('target')).toBe('_blank');
      expect(anchor.getAttribute('rel')).toBe('noopener noreferrer');
      for (const attribute of ['onclick', 'ping', 'download']) expect(anchor.hasAttribute(attribute)).toBe(false);
    }
    expect(fragment.querySelector('img[src]')).toBeNull();
    expect(anchors[1].textContent).toBe('Read more');
  });
  it('blocks unsafe, relative, credential-bearing and non-anchor destinations', () => {
    const urls = ['javascript:alert(1)', 'java&#x73;cript:alert(1)', 'java&#10;script:alert(1)', 'data:text/html,hello', 'file:///etc/passwd', '//example.test', '/apps/mail/', '#fragment', 'https://user:pass@example.test/', 'mailto:sender@example.test'];
    for (const url of urls) {
      const anchor = parse(`<a href="${url}" target="_top">Click</a>`).querySelector('a')!;
      expect(anchor.hasAttribute('href'), url).toBe(false);
      expect(anchor.hasAttribute('target'), url).toBe(false);
    }
    expect(parse('<div href="https://example.test">Hi</div>').querySelector('div')?.hasAttribute('href')).toBe(false);
  });
  it('uses the same destination policy in the links list', () => {
    expect(mailLinks('<a href="https://example.test">Open</a><a href="javascript:alert(1)">Bad</a><a href="https://user@example.test">Bad</a>')).toEqual([{ label: 'Open', url: 'https://example.test/' }]);
  });
  it('allows user-initiated new tabs without enabling scripts, forms or top navigation', () => {
    const source = readFileSync('apps/mail/src/ui/FormattedMessage.tsx', 'utf8');
    const sandbox = source.match(/sandbox="([^"]+)"/)![1].split(' ');
    expect(sandbox.sort()).toEqual(['allow-popups', 'allow-popups-to-escape-sandbox', 'allow-same-origin']);
    const fragment = parse('<script>alert(1)</script><form action="https://example.test"><input></form>');
    expect(fragment.querySelector('script,form,input')).toBeNull();
    expect(fragment.querySelector('meta[http-equiv]')?.getAttribute('content')).toContain("default-src 'none'");
  });
});
