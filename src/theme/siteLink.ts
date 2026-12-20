import useDocusaurusContext from '@docusaurus/useDocusaurusContext';

export function useSiteLink(href?: string) {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const url = 'https://www.segark.com';
  if (href !== url && href !== url + '/releases') return href;
  return url + '/' + currentLocale.toLowerCase() + href.slice(url.length);
}
