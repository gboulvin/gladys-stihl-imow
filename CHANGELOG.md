# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Fixed

- A STIHL iMOW server that never answers no longer blocks the integration for up to five minutes: every request now gives up after 15 seconds.

## [1.1.0] - 2026-12-02

### Added

- STIHL iMOW integration: sign in with the STIHL account (cloud), discover the mowers, read their battery and status, start mowing or send them back to the dock from the "Mowing" switch.
- Scene triggers (mowing started, back at the dock, error, battery low), scene actions (start mowing, return to dock, refresh) and a "Mowers" dashboard widget.
- Manifest texts and documentation in English, French, German and Spanish.

### Changed

- Checked the SDK: `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).

### Removed

- The demo devices, the Open-Meteo example and their tests from the template.

[Unreleased]: https://github.com/gboulvin/gladys-stihl-imow/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-stihl-imow/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-stihl-imow/releases/tag/v1.1.0
