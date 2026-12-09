---
title: Changelog
sidebar_position: 99
description: New features, fixes and breaking changes in each SEGARK EDR platform version, with the signer image and a link to the full release notes.
---

# Changelog

A summary of each platform version is kept here. The full list of changes is in the repository's [`CHANGELOG.md`](https://github.com/SEGARK-oficial/segark-edr/blob/main/CHANGELOG.md) and in each [release](https://github.com/SEGARK-oficial/segark-edr/releases).

When applicable, each entry lists:

- **New features**
- **Fixes**
- **Breaking changes**, with what to do before upgrading

The roadmap is on the [Releases](https://www.segark.com/releases#edr) page of the website. To install a new version, follow [Upgrade the platform](operacao/atualizar-plataforma.md) (in Portuguese).

## 1.0.1 (2026-12-03)

- Platform and signer images for `x86_64` and `arm64`. Signer: `ghcr.io/segark-oficial/segark-edr-signer:1.0.1`.
- The distribution server (`dl.segark.com`, stable tracks) and the SEGARK release keys are built into the platform: there is no longer an index address or key to configure. The only options are the beta tracks, or `off` on an isolated network.
- The [installation](instalacao/plataforma.md) saves the seeds of the signer's reserve keys to the file `signer-keys.offline`, to be moved to a vault. It also edits the `.env` lines instead of duplicating them and sets `OPENEDR_NGINX_USER`, so that nginx can read the certificate key on Linux.
- [Platform upgrade](operacao/atualizar-plataforma.md) procedure (in Portuguese), with what to do when coming from 1.0.0.
- Full notes: [release v1.0.1](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.1).

## 1.0.0 (2026-12-03)

- First public release of the platform source code, in the [SEGARK-oficial/segark-edr](https://github.com/SEGARK-oficial/segark-edr) repository, under the Elastic License 2.0.
- Signer: image `ghcr.io/segark-oficial/segark-edr-signer:1.0.0`.
- Full notes: [release v1.0.0](https://github.com/SEGARK-oficial/segark-edr/releases/tag/v1.0.0).
