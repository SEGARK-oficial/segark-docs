import React from 'react';
import Original from '@theme-original/NavbarItem/DefaultNavbarItem';
import type {Props} from '@theme/NavbarItem/DefaultNavbarItem';
import {useSiteLink} from '../../siteLink';

export default function NavbarItem(props: Props) {
  return <Original {...props} href={useSiteLink(props.href)} />;
}
