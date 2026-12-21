import React from 'react';
import Original from '@theme-original/Footer/LinkItem';
import type {Props} from '@theme/Footer/LinkItem';
import {useSiteLink} from '../../siteLink';

export default function LinkItem({item}: Props) {
  const href = useSiteLink('href' in item ? item.href : undefined);
  return <Original item={href ? {...item, href} : item} />;
}
