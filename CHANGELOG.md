# Changelog

## [5.35.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.35.1...v5.35.2) (2026-12-31)


### Bug Fixes

* keep the install path out of the sign-in command line ([658f9d1](https://github.com/michaelinghilterra-creator/trajecktory/commit/658f9d1f49335d1eb39d992fad554b926ac619fa))
* keep the install path out of the sign-in command line ([12c6099](https://github.com/michaelinghilterra-creator/trajecktory/commit/12c60995ac1bbedb50a6ca908fe3b767abf347e6))

## [5.35.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.35.0...v5.35.1) (2026-12-18)


### Bug Fixes

* stop correspondence reads from rerunning a whole-table query per contact ([#570](https://github.com/michaelinghilterra-creator/trajecktory/issues/570)) ([12a63cb](https://github.com/michaelinghilterra-creator/trajecktory/commit/12a63cb1c6bce79169252c37a9b46f5443073777))

## [5.35.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.34.7...v5.35.0) (2026-12-15)


### Features

* faster, safer final public version with current guides ([#568](https://github.com/michaelinghilterra-creator/trajecktory/issues/568)) ([407ac08](https://github.com/michaelinghilterra-creator/trajecktory/commit/407ac08b1ab6daad446b40c376402022d41eea28))

## [5.34.7](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.34.6...v5.34.7) (2026-12-14)


### Bug Fixes

* hide contacted-today people from the follow-up queue ([#566](https://github.com/michaelinghilterra-creator/trajecktory/issues/566)) ([c7c79ed](https://github.com/michaelinghilterra-creator/trajecktory/commit/c7c79ed37ef0ade20b1dbba52d0410e039cdc41f))

## [5.34.6](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.34.5...v5.34.6) (2026-12-14)


### Bug Fixes

* do not retry an eval batch after an expired or missing Claude login ([#564](https://github.com/michaelinghilterra-creator/trajecktory/issues/564)) ([ba4b06b](https://github.com/michaelinghilterra-creator/trajecktory/commit/ba4b06b65a915b2325a33349d16d314d01b6f784))

## [5.34.5](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.34.4...v5.34.5) (2026-12-11)


### Bug Fixes

* **audit:** count logged merge drops as decisions, not lost evaluations ([d1a01bf](https://github.com/michaelinghilterra-creator/trajecktory/commit/d1a01bf092707d72205327062241a5905a13ae17))
* **followups:** keep drafted rows on screen and add a held list ([d1a01bf](https://github.com/michaelinghilterra-creator/trajecktory/commit/d1a01bf092707d72205327062241a5905a13ae17))

## [5.34.4](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.34.3...v5.34.4) (2026-12-03)


### Bug Fixes

* **installer:** require bundle generation 4 for the Playwright 1.65 Chromium ([#558](https://github.com/michaelinghilterra-creator/trajecktory/issues/558)) ([2215dc3](https://github.com/michaelinghilterra-creator/trajecktory/commit/2215dc3a23d2b4378cea26744d0bd4839e663459))

## [5.34.3](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.34.2...v5.34.3) (2026-12-03)


### Bug Fixes

* **deps:** bump playwright to 1.65 ([#556](https://github.com/michaelinghilterra-creator/trajecktory/issues/556)) ([137cc1a](https://github.com/michaelinghilterra-creator/trajecktory/commit/137cc1a71b117419605edbe3862b362ba413f786))

## [5.34.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.34.1...v5.34.2) (2026-12-03)


### Bug Fixes

* **deps:** move to js-yaml 5 and express-rate-limit 8, drop unused dotenv ([#554](https://github.com/michaelinghilterra-creator/trajecktory/issues/554)) ([d0fcbf3](https://github.com/michaelinghilterra-creator/trajecktory/commit/d0fcbf314d7ec435e1b62a51e461208fea3698f2))

## [5.34.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.34.0...v5.34.1) (2026-12-01)


### Bug Fixes

* Agent Scan reliability and per-tenant Workday rate limits ([#551](https://github.com/michaelinghilterra-creator/trajecktory/issues/551)) ([6aa2d4f](https://github.com/michaelinghilterra-creator/trajecktory/commit/6aa2d4fbf7d4ee3afc77c644132e21353c9242f4))

## [5.34.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.33.2...v5.34.0) (2026-11-27)


### Features

* decode base64 and hex runs in the PII blind-spot checker ([#549](https://github.com/michaelinghilterra-creator/trajecktory/issues/549)) ([dbc2c91](https://github.com/michaelinghilterra-creator/trajecktory/commit/dbc2c91bf5bddc3c6826c73e24b61db66abd2e8b))

## [5.33.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.33.1...v5.33.2) (2026-11-23)


### Bug Fixes

* re-home Agent Scan boards proposed on the wrong ATS ([#547](https://github.com/michaelinghilterra-creator/trajecktory/issues/547)) ([ce2a21f](https://github.com/michaelinghilterra-creator/trajecktory/commit/ce2a21f7cfe4b530baf9458247186b717c2d25b1))

## [5.33.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.33.0...v5.33.1) (2026-11-22)


### Bug Fixes

* one identity for percent-encoded paths and careers-page job embeds ([#545](https://github.com/michaelinghilterra-creator/trajecktory/issues/545)) ([87303aa](https://github.com/michaelinghilterra-creator/trajecktory/commit/87303aa9a432243d65d750012796da37df695a92))

## [5.33.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.32.4...v5.33.0) (2026-11-20)


### Features

* probability readout judge and location fixes for the Spark pre-filter ([#543](https://github.com/michaelinghilterra-creator/trajecktory/issues/543)) ([8147b43](https://github.com/michaelinghilterra-creator/trajecktory/commit/8147b43ed809caf3bde46ff447b15394fd4ea058))

## [5.32.4](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.32.3...v5.32.4) (2026-11-19)


### Bug Fixes

* read dashboard env settings saved with Windows line endings ([#541](https://github.com/michaelinghilterra-creator/trajecktory/issues/541)) ([f52fcb4](https://github.com/michaelinghilterra-creator/trajecktory/commit/f52fcb4caea03e92c290c586e26ef3f4559fc803))

## [5.32.3](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.32.2...v5.32.3) (2026-11-19)


### Bug Fixes

* make the contact search entry lookup provably safe from prototype writes ([#539](https://github.com/michaelinghilterra-creator/trajecktory/issues/539)) ([05a5adc](https://github.com/michaelinghilterra-creator/trajecktory/commit/05a5adc190c9b77f98ee8fc297ece7c2b0773eb7))

## [5.32.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.32.1...v5.32.2) (2026-11-19)


### Bug Fixes

* make the follow-up queue respond at once after each action ([#537](https://github.com/michaelinghilterra-creator/trajecktory/issues/537)) ([d87bde4](https://github.com/michaelinghilterra-creator/trajecktory/commit/d87bde4e32bb71c308ae40091be8cb9b38656e4e))

## [5.32.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.32.0...v5.32.1) (2026-11-19)


### Bug Fixes

* retry Widen via Claude search when the agent returns no company list ([#535](https://github.com/michaelinghilterra-creator/trajecktory/issues/535)) ([f5399e1](https://github.com/michaelinghilterra-creator/trajecktory/commit/f5399e17f429757d62aae55471eb0503a8d670d3))

## [5.32.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.31.0...v5.32.0) (2026-11-19)


### Features

* screen contact suggestions and let the scanner compact its own history ([#533](https://github.com/michaelinghilterra-creator/trajecktory/issues/533)) ([89f114d](https://github.com/michaelinghilterra-creator/trajecktory/commit/89f114d24e785a468b600a9acebec8c678b42850))

## [5.31.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.30.2...v5.31.0) (2026-11-18)


### Features

* find more contacts in the app, add Discovery health views, and harden scanning and data writes ([#531](https://github.com/michaelinghilterra-creator/trajecktory/issues/531)) ([5c022b1](https://github.com/michaelinghilterra-creator/trajecktory/commit/5c022b1fbf05ac1167a2e35384a5c66cf903b563))

## [5.30.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.30.1...v5.30.2) (2026-11-17)


### Bug Fixes

* ignore subagent transcripts in the nightly model check and steer comp research to WebSearch ([#529](https://github.com/michaelinghilterra-creator/trajecktory/issues/529)) ([9414d58](https://github.com/michaelinghilterra-creator/trajecktory/commit/9414d58ae1429db31fe5bdcb9659d11379caac7a))

## [5.30.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.30.0...v5.30.1) (2026-11-11)


### Bug Fixes

* revive contacts on live statuses, match legal-suffix names, hide muted and excluded items ([#526](https://github.com/michaelinghilterra-creator/trajecktory/issues/526)) ([92eb8ca](https://github.com/michaelinghilterra-creator/trajecktory/commit/92eb8cacc89084f8fa94890cc798899a2d97a24d))

## [5.30.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.29.2...v5.30.0) (2026-11-10)


### Features

* check search-found postings before queueing, let the comp cap be switched off, and match title forms on whole words ([#524](https://github.com/michaelinghilterra-creator/trajecktory/issues/524)) ([2c5d7aa](https://github.com/michaelinghilterra-creator/trajecktory/commit/2c5d7aa38b4e1b250a0821a9f34eea45c0158dda))

## [5.29.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.29.1...v5.29.2) (2026-11-10)


### Bug Fixes

* stop the scan location gate passing onsite, hybrid and non-US roles ([#522](https://github.com/michaelinghilterra-creator/trajecktory/issues/522)) ([08c494f](https://github.com/michaelinghilterra-creator/trajecktory/commit/08c494fbdcbbe9defb4c8327f66fe9f46102545a))

## [5.29.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.29.0...v5.29.1) (2026-11-10)


### Bug Fixes

* resync tracker scores for orphan-merged rows and declare ceilingBasis in the batch prompt ([#520](https://github.com/michaelinghilterra-creator/trajecktory/issues/520)) ([e6627a3](https://github.com/michaelinghilterra-creator/trajecktory/commit/e6627a3653dd61dd10ba771218124867e4deec8f))

## [5.29.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.28.0...v5.29.0) (2026-11-09)


### Features

* stop liveness checks from discarding live postings, add a spot-check log ([#518](https://github.com/michaelinghilterra-creator/trajecktory/issues/518)) ([46662b8](https://github.com/michaelinghilterra-creator/trajecktory/commit/46662b83bfbd0590335028fc4260600488c8c8bc))

## [5.28.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.27.2...v5.28.0) (2026-11-09)


### Features

* tag nightly sourcer finds as auto-sourced, not self-sourced ([#516](https://github.com/michaelinghilterra-creator/trajecktory/issues/516)) ([0a6ae4c](https://github.com/michaelinghilterra-creator/trajecktory/commit/0a6ae4c411c7e06c7751ddda48bfba30d7711deb))

## [5.27.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.27.1...v5.27.2) (2026-11-09)


### Bug Fixes

* catch cross-board reposts in the nightly prep step ([#514](https://github.com/michaelinghilterra-creator/trajecktory/issues/514)) ([9377ad4](https://github.com/michaelinghilterra-creator/trajecktory/commit/9377ad468fb636b657b936e91606c6153f00e249))

## [5.27.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.27.0...v5.27.1) (2026-11-09)


### Bug Fixes

* clean person names in linear time and patch minimatch ([#512](https://github.com/michaelinghilterra-creator/trajecktory/issues/512)) ([cd96b61](https://github.com/michaelinghilterra-creator/trajecktory/commit/cd96b61237e1aac4856aad34829cd74093d4370a))

## [5.27.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.26.2...v5.27.0) (2026-11-08)


### Features

* skip duplicate postings, derive score caps in code, and speed up the dashboard ([#510](https://github.com/michaelinghilterra-creator/trajecktory/issues/510)) ([99e0c85](https://github.com/michaelinghilterra-creator/trajecktory/commit/99e0c8562bcd3d67b06c66b11416bb21ad2d9eeb))

## [5.26.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.26.1...v5.26.2) (2026-11-04)


### Bug Fixes

* record an apply date when agent-edit moves a row to Applied ([#508](https://github.com/michaelinghilterra-creator/trajecktory/issues/508)) ([727e398](https://github.com/michaelinghilterra-creator/trajecktory/commit/727e398a444894d2ae4241f90f76199d9d663f90))

## [5.26.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.26.0...v5.26.1) (2026-11-04)


### Bug Fixes

* launch liveness browsers in sandboxed, installed Chrome ([#506](https://github.com/michaelinghilterra-creator/trajecktory/issues/506)) ([3c1769c](https://github.com/michaelinghilterra-creator/trajecktory/commit/3c1769c2470781158c5e848826d01f179a29642f))

## [5.26.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.25.0...v5.26.0) (2026-10-26)


### Features

* faster dashboard reads and agent-edit --report none ([#503](https://github.com/michaelinghilterra-creator/trajecktory/issues/503)) ([1d935af](https://github.com/michaelinghilterra-creator/trajecktory/commit/1d935afefa07944c2f4e29a40724ddb39b756e57))

## [5.25.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.24.0...v5.25.0) (2026-10-22)


### Features

* read ADP Workforce Now job postings through ADP's public posting API ([#500](https://github.com/michaelinghilterra-creator/trajecktory/issues/500)) ([b4d7414](https://github.com/michaelinghilterra-creator/trajecktory/commit/b4d7414ce06a510369aaa6fbaaa9b3be160115b8))
* record title-matched roles per company and report boards with none in 90 days ([#499](https://github.com/michaelinghilterra-creator/trajecktory/issues/499)) ([2eb20a7](https://github.com/michaelinghilterra-creator/trajecktory/commit/2eb20a7cf1dd79fb2ba35763318a76b62fbb7510))

## [5.24.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.23.0...v5.24.0) (2026-10-22)


### Features

* scan BambooHR career boards through their public job list ([#497](https://github.com/michaelinghilterra-creator/trajecktory/issues/497)) ([ca59cbb](https://github.com/michaelinghilterra-creator/trajecktory/commit/ca59cbb6de5ebaeeff6fda68f3c6106cac91138c))

## [5.23.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.22.0...v5.23.0) (2026-10-22)


### Features

* owned_elsewhere companies are never re-added to tracked_companies ([#495](https://github.com/michaelinghilterra-creator/trajecktory/issues/495)) ([6a98950](https://github.com/michaelinghilterra-creator/trajecktory/commit/6a98950cb2b157e07200c620bc71507bfb9dad26))

## [5.22.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.21.0...v5.22.0) (2026-10-21)


### Features

* add a Find emails button to the contacts table ([#493](https://github.com/michaelinghilterra-creator/trajecktory/issues/493)) ([bb6491d](https://github.com/michaelinghilterra-creator/trajecktory/commit/bb6491d06c91ecffbb97c5ba11c8b9b37afcf3a4))

## [5.21.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.20.2...v5.21.0) (2026-10-21)


### Features

* one bucket per contact (Referral &gt; DM &gt; TA) ([#491](https://github.com/michaelinghilterra-creator/trajecktory/issues/491)) ([4c4110f](https://github.com/michaelinghilterra-creator/trajecktory/commit/4c4110ff14deebbdccfdd02cfbeb056ab4f907e0))

## [5.20.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.20.1...v5.20.2) (2026-10-19)


### Bug Fixes

* treat a retried self-sourced evaluation as superseded in the orphan audit ([#489](https://github.com/michaelinghilterra-creator/trajecktory/issues/489)) ([c99009d](https://github.com/michaelinghilterra-creator/trajecktory/commit/c99009dc9ba2b06589dfdbf80c002833e02d620e))

## [5.20.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.20.0...v5.20.1) (2026-10-18)


### Bug Fixes

* revive auto-archived contacts when a company reopens and match company aliases in the contact nudges ([#487](https://github.com/michaelinghilterra-creator/trajecktory/issues/487)) ([6e50776](https://github.com/michaelinghilterra-creator/trajecktory/commit/6e50776f220e1875998520047ac950e2655b9cc2))

## [5.20.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.19.0...v5.20.0) (2026-10-18)


### Features

* No Response closes a company's contacts, a debrief marks the interview held, receipts no longer block ([#485](https://github.com/michaelinghilterra-creator/trajecktory/issues/485)) ([9731c86](https://github.com/michaelinghilterra-creator/trajecktory/commit/9731c86661c98e3a44183ec482ad5f94d6f44ac4))

## [5.19.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.18.1...v5.19.0) (2026-10-16)


### Features

* show recorded dates on repeat postings and fix reply matching across name variants ([#483](https://github.com/michaelinghilterra-creator/trajecktory/issues/483)) ([f4b4ce4](https://github.com/michaelinghilterra-creator/trajecktory/commit/f4b4ce42e79bd52f722bf7a8b54e0e4532f86eeb))

## [5.18.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.18.0...v5.18.1) (2026-10-15)


### Bug Fixes

* match ATS relay replies and keep a held Rejected's status flip ([#481](https://github.com/michaelinghilterra-creator/trajecktory/issues/481)) ([d09c734](https://github.com/michaelinghilterra-creator/trajecktory/commit/d09c734436456b432c042a5623f76ac76ebb0aed))

## [5.18.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.17.0...v5.18.0) (2026-10-14)


### Features

* disposition any email from Reply Review in one click ([#479](https://github.com/michaelinghilterra-creator/trajecktory/issues/479)) ([ce8c61c](https://github.com/michaelinghilterra-creator/trajecktory/commit/ce8c61c11fca8c04ace1bc898f5dad9349c909a3))

## [5.17.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.16.0...v5.17.0) (2026-10-13)


### Features

* add a backfill mode for logging an old message on a person ([#476](https://github.com/michaelinghilterra-creator/trajecktory/issues/476)) ([a9c9436](https://github.com/michaelinghilterra-creator/trajecktory/commit/a9c94369c230ce4da91d68b041071638c896f682))
* offer to create the missing contact from Reply Review and log the earlier emails ([#478](https://github.com/michaelinghilterra-creator/trajecktory/issues/478)) ([8bbf888](https://github.com/michaelinghilterra-creator/trajecktory/commit/8bbf8888b439b20ad2fb3ec6bf69845121e496c3))

## [5.16.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.15.1...v5.16.0) (2026-10-13)


### Features

* log every message on the person it was sent to or received from ([#474](https://github.com/michaelinghilterra-creator/trajecktory/issues/474)) ([c9ee556](https://github.com/michaelinghilterra-creator/trajecktory/commit/c9ee5569b91df336ae49e05127f55f4055ed64b8))

## [5.15.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.15.0...v5.15.1) (2026-10-12)


### Bug Fixes

* count LinkedIn messages toward the weekly LinkedIn floor ([#472](https://github.com/michaelinghilterra-creator/trajecktory/issues/472)) ([854d24d](https://github.com/michaelinghilterra-creator/trajecktory/commit/854d24d8d23e464177dd716b83a5bdc6ff9b0e77))

## [5.15.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.14.1...v5.15.0) (2026-10-11)


### Features

* **dashboard:** add one-click Repeats chip to the Roles filter bar ([#469](https://github.com/michaelinghilterra-creator/trajecktory/issues/469)) ([eafa24b](https://github.com/michaelinghilterra-creator/trajecktory/commit/eafa24bce2c4aa94ae1aa6e52e8ce7100ef171bb))


### Bug Fixes

* stop automated application receipts counting as positive human replies ([#470](https://github.com/michaelinghilterra-creator/trajecktory/issues/470)) ([3cad423](https://github.com/michaelinghilterra-creator/trajecktory/commit/3cad423827b793ae7f906a9ea2e4498dba5834f6))

## [5.14.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.14.0...v5.14.1) (2026-10-09)


### Bug Fixes

* keep the comp cap when an OTE-only band tops out below the floor ([#467](https://github.com/michaelinghilterra-creator/trajecktory/issues/467)) ([c8c896d](https://github.com/michaelinghilterra-creator/trajecktory/commit/c8c896d6047893c9de33f1b5e62d121c7262f78d))

## [5.14.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.13.1...v5.14.0) (2026-10-09)


### Features

* add a tool that repairs stored Workday links, and register unrun test suites ([#465](https://github.com/michaelinghilterra-creator/trajecktory/issues/465)) ([6dd964b](https://github.com/michaelinghilterra-creator/trajecktory/commit/6dd964ba08d8a4fef0cd25687529d7867cd41a73))

## [5.13.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.13.0...v5.13.1) (2026-10-09)


### Bug Fixes

* build Workday posting links with the careers-site segment ([#463](https://github.com/michaelinghilterra-creator/trajecktory/issues/463)) ([ee070f0](https://github.com/michaelinghilterra-creator/trajecktory/commit/ee070f0df34590756abad6df7f0a72be9233dc59))

## [5.13.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.12.0...v5.13.0) (2026-10-09)


### Features

* record why an agent run wrote nothing ([#461](https://github.com/michaelinghilterra-creator/trajecktory/issues/461)) ([d1c28c7](https://github.com/michaelinghilterra-creator/trajecktory/commit/d1c28c7436fdf14869017b0bd862a0b66c6c5f7c))

## [5.12.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.11.0...v5.12.0) (2026-10-09)


### Features

* show the skipped count in the API Scan summary ([#459](https://github.com/michaelinghilterra-creator/trajecktory/issues/459)) ([bd60521](https://github.com/michaelinghilterra-creator/trajecktory/commit/bd60521a058bdc5b84bff3a968c922d3f8ef261f))

## [5.11.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.10.0...v5.11.0) (2026-10-09)


### Features

* export an interview run sheet to a Word doc ([#457](https://github.com/michaelinghilterra-creator/trajecktory/issues/457)) ([4f61ea2](https://github.com/michaelinghilterra-creator/trajecktory/commit/4f61ea273a0fe413d2f8b82d55af609e07005c2d))

## [5.10.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.9.1...v5.10.0) (2026-10-08)


### Features

* link repeat postings and skip evaluating duplicate job descriptions ([#455](https://github.com/michaelinghilterra-creator/trajecktory/issues/455)) ([0177b90](https://github.com/michaelinghilterra-creator/trajecktory/commit/0177b9065249f008135d0f40961992f973c45cb0))

## [5.9.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.9.0...v5.9.1) (2026-10-07)


### Bug Fixes

* stop re-queuing a contact already on file under another company label ([#453](https://github.com/michaelinghilterra-creator/trajecktory/issues/453)) ([9d51a25](https://github.com/michaelinghilterra-creator/trajecktory/commit/9d51a252d1d8f0a4f61bbde19edd92483a11b46a))

## [5.9.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.8.1...v5.9.0) (2026-10-06)


### Features

* add check-outreach CLI so headless outreach hits the same caps ([#450](https://github.com/michaelinghilterra-creator/trajecktory/issues/450)) ([a49e4e9](https://github.com/michaelinghilterra-creator/trajecktory/commit/a49e4e9525f889f892d7be29e83a63aa91209b7e))

## [5.8.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.8.0...v5.8.1) (2026-10-05)


### Bug Fixes

* retire the follow-up split test and its misleading drawer badge ([#447](https://github.com/michaelinghilterra-creator/trajecktory/issues/447)) ([eeb058e](https://github.com/michaelinghilterra-creator/trajecktory/commit/eeb058e73fee486574bd20002306ba56ed3d740c))

## [5.8.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.7.1...v5.8.0) (2026-10-05)


### Features

* record classified email_received events for logged replies ([#445](https://github.com/michaelinghilterra-creator/trajecktory/issues/445)) ([bebf08d](https://github.com/michaelinghilterra-creator/trajecktory/commit/bebf08d8d594d9ef7279a1fa58a64c8225ebce56))

## [5.7.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.7.0...v5.7.1) (2026-10-05)


### Bug Fixes

* refresh the Pipeline right after a reply is logged or a change is undone ([#443](https://github.com/michaelinghilterra-creator/trajecktory/issues/443)) ([e4c527b](https://github.com/michaelinghilterra-creator/trajecktory/commit/e4c527b9f0ef752ad830bda0a8c08b07369457d2))

## [5.7.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.6.3...v5.7.0) (2026-10-05)


### Features

* stamp which scoring rules produced each derived score ([#441](https://github.com/michaelinghilterra-creator/trajecktory/issues/441)) ([f3d88a4](https://github.com/michaelinghilterra-creator/trajecktory/commit/f3d88a4a8ae121322f85f0e98bb6817dcfad7eb4))

## [5.6.3](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.6.2...v5.6.3) (2026-10-04)


### Bug Fixes

* stop the coach and the withdrawal guard from offering the retired Discarded label ([#439](https://github.com/michaelinghilterra-creator/trajecktory/issues/439)) ([4ce4df4](https://github.com/michaelinghilterra-creator/trajecktory/commit/4ce4df4e4c2bd963b6d17931b9b84980828b5809))

## [5.6.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.6.1...v5.6.2) (2026-10-04)


### Bug Fixes

* **interview:** render the rules panel on the in-app Live board ([#437](https://github.com/michaelinghilterra-creator/trajecktory/issues/437)) ([061799e](https://github.com/michaelinghilterra-creator/trajecktory/commit/061799e073db28a08eebcf301143c9ab4bb2f958))

## [5.6.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.6.0...v5.6.1) (2026-10-04)


### Bug Fixes

* keep reply decisions in the file until the one-time cutover has run ([#435](https://github.com/michaelinghilterra-creator/trajecktory/issues/435)) ([78cb6db](https://github.com/michaelinghilterra-creator/trajecktory/commit/78cb6dbd5f6bb4625bfa9fb354e4cf90ea09418d))

## [5.6.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.5.8...v5.6.0) (2026-10-04)


### Features

* record reply decisions as events so an undo is a void ([#432](https://github.com/michaelinghilterra-creator/trajecktory/issues/432)) ([f1fce28](https://github.com/michaelinghilterra-creator/trajecktory/commit/f1fce289697ec8d270d8b2591154cf696b83f842))


### Bug Fixes

* list Passed instead of the four retired statuses and show the reason on its badge ([#433](https://github.com/michaelinghilterra-creator/trajecktory/issues/433)) ([151e1da](https://github.com/michaelinghilterra-creator/trajecktory/commit/151e1da8a91b9d2aa4290a95bebf5df554c34a2a))

## [5.5.8](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.5.7...v5.5.8) (2026-10-03)


### Bug Fixes

* replace bc with portable awk and fix test coverage ([#430](https://github.com/michaelinghilterra-creator/trajecktory/issues/430)) ([0402d3d](https://github.com/michaelinghilterra-creator/trajecktory/commit/0402d3d254445cc957ca24c64718d40cfa9a9833))

## [5.5.7](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.5.6...v5.5.7) (2026-10-01)


### Bug Fixes

* bring the in-app day-to-day guide up to date with the current tabs ([#427](https://github.com/michaelinghilterra-creator/trajecktory/issues/427)) ([5680f4d](https://github.com/michaelinghilterra-creator/trajecktory/commit/5680f4d621b70608f5767f8fc69c2d90cc5ef893))

## [5.5.6](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.5.5...v5.5.6) (2026-10-01)


### Bug Fixes

* lay out the metric tooltip rows in a two column grid ([#424](https://github.com/michaelinghilterra-creator/trajecktory/issues/424)) ([30a7d36](https://github.com/michaelinghilterra-creator/trajecktory/commit/30a7d368719a11c7794c6642af812cd092e93ac6))
* stop listing closed Greenhouse, Lever and Ashby postings as "couldn't read" ([#423](https://github.com/michaelinghilterra-creator/trajecktory/issues/423)) ([0fe7df5](https://github.com/michaelinghilterra-creator/trajecktory/commit/0fe7df505960ecb6a19567272bd1414fedc74505))

## [5.5.5](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.5.4...v5.5.5) (2026-09-28)


### Bug Fixes

* interpret interview schedule times in the viewer's time zone ([#421](https://github.com/michaelinghilterra-creator/trajecktory/issues/421)) ([d1a1e9d](https://github.com/michaelinghilterra-creator/trajecktory/commit/d1a1e9d1fdd8212fe2a107a193e0eec37bc3708b))

## [5.5.4](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.5.3...v5.5.4) (2026-09-28)


### Bug Fixes

* referral email duplication and runsheet opener/layout cleanup ([#419](https://github.com/michaelinghilterra-creator/trajecktory/issues/419)) ([106ce1b](https://github.com/michaelinghilterra-creator/trajecktory/commit/106ce1b09b02ce0ca5fb4369bf59e24dc732c9c1))

## [5.5.3](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.5.2...v5.5.3) (2026-09-28)


### Bug Fixes

* **batch:** workers no longer try to allocate report numbers, and the prompt drops stale PDF wording ([#417](https://github.com/michaelinghilterra-creator/trajecktory/issues/417)) ([73d06bc](https://github.com/michaelinghilterra-creator/trajecktory/commit/73d06bc61304f2d07b0154ca6ec057052d5bb6a4))

## [5.5.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.5.1...v5.5.2) (2026-09-28)


### Bug Fixes

* match LinkedIn connections to renamed and legal-name companies ([#415](https://github.com/michaelinghilterra-creator/trajecktory/issues/415)) ([5fb2937](https://github.com/michaelinghilterra-creator/trajecktory/commit/5fb293781f81bc1af5489f331f14d1254c956426))

## [5.5.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.5.0...v5.5.1) (2026-09-28)


### Bug Fixes

* **dashboard:** report drawer Comp tab no longer crashes the app ([#412](https://github.com/michaelinghilterra-creator/trajecktory/issues/412)) ([dd80e69](https://github.com/michaelinghilterra-creator/trajecktory/commit/dd80e6974f2505be575bb6f6b3dacb628c3f40a1))

## [5.5.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.4.3...v5.5.0) (2026-09-27)


### Features

* **batch:** unattended Obsidian nightly chain with sandboxed workers ([#410](https://github.com/michaelinghilterra-creator/trajecktory/issues/410)) ([04ffae6](https://github.com/michaelinghilterra-creator/trajecktory/commit/04ffae63e7c95b565d1cbacd2fc6d1ee62c2237b))

## [5.4.3](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.4.2...v5.4.3) (2026-09-27)


### Bug Fixes

* ship every root script and the test suites through self-update ([#408](https://github.com/michaelinghilterra-creator/trajecktory/issues/408)) ([18ca61c](https://github.com/michaelinghilterra-creator/trajecktory/commit/18ca61cccac65af0f12b729f479258a3a8b02f21))

## [5.4.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.4.1...v5.4.2) (2026-09-27)


### Bug Fixes

* let stage descriptors outrank round numbers in prep validator ([#406](https://github.com/michaelinghilterra-creator/trajecktory/issues/406)) ([c3a523d](https://github.com/michaelinghilterra-creator/trajecktory/commit/c3a523d5edfd17296e92ceb66660d2c1b55720d7))

## [5.4.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.4.0...v5.4.1) (2026-09-27)


### Bug Fixes

* **pii:** match tracker terms at word edges even when they end in punctuation ([#403](https://github.com/michaelinghilterra-creator/trajecktory/issues/403)) ([b97fc64](https://github.com/michaelinghilterra-creator/trajecktory/commit/b97fc641626588a0b801a2cfcf4bf6408eaf8a5f))

## [5.4.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.3.0...v5.4.0) (2026-09-27)


### Features

* **dashboard:** rebuild metrics, charts and KPIs on one checked core ([#401](https://github.com/michaelinghilterra-creator/trajecktory/issues/401)) ([4e67178](https://github.com/michaelinghilterra-creator/trajecktory/commit/4e67178e9130b81788a3bb67981618bfd2b642e6))

## [5.3.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.2.0...v5.3.0) (2026-09-27)


### Features

* add spark-compare to test local pre-filter models head to head ([#399](https://github.com/michaelinghilterra-creator/trajecktory/issues/399)) ([6ab7801](https://github.com/michaelinghilterra-creator/trajecktory/commit/6ab780132fbdb049e4182527b487450da01b6b5c))

## [5.2.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.1.0...v5.2.0) (2026-09-25)


### Features

* hold back a share of Spark pre-filter discards for full evaluation ([#397](https://github.com/michaelinghilterra-creator/trajecktory/issues/397)) ([13d11fc](https://github.com/michaelinghilterra-creator/trajecktory/commit/13d11fc584ed4d5943f6b0a282f2dc20ba8f79b2))

## [5.1.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v5.0.0...v5.1.0) (2026-09-25)


### Features

* rotate Expand Coverage search queries ([#395](https://github.com/michaelinghilterra-creator/trajecktory/issues/395)) ([c2a64fe](https://github.com/michaelinghilterra-creator/trajecktory/commit/c2a64fe294cafa0b3142760ece906d854a5151f8))

## [5.0.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.9.3...v5.0.0) (2026-09-25)


### ⚠ BREAKING CHANGES

* the Triage workflow step, the /trajecktory triage mode and the TJK_TRIAGE_MODEL setting are removed.

### Features

* report shape gate, 3.5 discard line, and Triage removal ([#393](https://github.com/michaelinghilterra-creator/trajecktory/issues/393)) ([7c7360c](https://github.com/michaelinghilterra-creator/trajecktory/commit/7c7360c8c8cdaf9395fb24e121fa0286a326878d))

## [4.9.3](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.9.2...v4.9.3) (2026-09-24)


### Bug Fixes

* keep Discovery inbox rows on one line ([#391](https://github.com/michaelinghilterra-creator/trajecktory/issues/391)) ([4aafbff](https://github.com/michaelinghilterra-creator/trajecktory/commit/4aafbff8be380b3e23fc4b22ea0ce0c7ffd34098))

## [4.9.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.9.1...v4.9.2) (2026-09-24)


### Bug Fixes

* mark posts published when Buffer reports them sent ([#389](https://github.com/michaelinghilterra-creator/trajecktory/issues/389)) ([edca766](https://github.com/michaelinghilterra-creator/trajecktory/commit/edca76657a572a1115d915e90d7c1c4cc466d05d))

## [4.9.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.9.0...v4.9.1) (2026-09-23)


### Bug Fixes

* speed up slow dashboard endpoints and stop the bounce scan erasing reply dismissals ([#387](https://github.com/michaelinghilterra-creator/trajecktory/issues/387)) ([e399eea](https://github.com/michaelinghilterra-creator/trajecktory/commit/e399eeae036acb8b2ee03167bec027613daec595))

## [4.9.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.8.0...v4.9.0) (2026-09-22)


### Features

* compute scoring ceilings in code and add an optional local pre-filter ([#385](https://github.com/michaelinghilterra-creator/trajecktory/issues/385)) ([d441538](https://github.com/michaelinghilterra-creator/trajecktory/commit/d44153841925ec5cd8e9a0c6d2729ac8d368225e))

## [4.8.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.7.0...v4.8.0) (2026-09-21)


### Features

* **outreach:** start the application cadence automatically and use the local date everywhere ([#382](https://github.com/michaelinghilterra-creator/trajecktory/issues/382)) ([8380c5e](https://github.com/michaelinghilterra-creator/trajecktory/commit/8380c5e033f78a6971c9a0e98c8c5c2527e404be))

## [4.7.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.6.0...v4.7.0) (2026-09-21)


### Features

* **data:** make app-notes.json event-store-backed ([#379](https://github.com/michaelinghilterra-creator/trajecktory/issues/379)) ([779cd01](https://github.com/michaelinghilterra-creator/trajecktory/commit/779cd01785e8eaeea84032845b1cd47e7aa9be0c))
* **outreach:** add the day 0/1/5/12 application cadence ([#378](https://github.com/michaelinghilterra-creator/trajecktory/issues/378)) ([760b415](https://github.com/michaelinghilterra-creator/trajecktory/commit/760b415139aea081f9e5aa61a2a81fdb7deda0d5))
* **release:** add a release-time dry run against real user-layer data ([#377](https://github.com/michaelinghilterra-creator/trajecktory/issues/377)) ([21d8e43](https://github.com/michaelinghilterra-creator/trajecktory/commit/21d8e43184e546b6b8cf9d713c30b9a095899c8c))


### Bug Fixes

* **test:** stop event-actions-route.test.mjs from hardcoding a timezone ([#380](https://github.com/michaelinghilterra-creator/trajecktory/issues/380)) ([24d00fc](https://github.com/michaelinghilterra-creator/trajecktory/commit/24d00fc084a622ad8314ba31ec365a1dc9c8370a))

## [4.6.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.5.0...v4.6.0) (2026-09-20)


### Features

* show every interview line on the weekly review, and let an item be excluded with a reason ([#375](https://github.com/michaelinghilterra-creator/trajecktory/issues/375)) ([42d9051](https://github.com/michaelinghilterra-creator/trajecktory/commit/42d9051ac9f548421b514735c3057456d44cbde3))

## [4.5.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.4.0...v4.5.0) (2026-09-20)


### Features

* ask for the schedule before an interview stage, and what happened after ([#373](https://github.com/michaelinghilterra-creator/trajecktory/issues/373)) ([92a150d](https://github.com/michaelinghilterra-creator/trajecktory/commit/92a150d874704a3f8597b4569a7a09fe37af52ce))

## [4.4.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.3.0...v4.4.0) (2026-09-20)


### Features

* ask before a reply is attached, keep unmatched replies, and undo changes ([#371](https://github.com/michaelinghilterra-creator/trajecktory/issues/371)) ([0456697](https://github.com/michaelinghilterra-creator/trajecktory/commit/0456697e7e0ae0130f2518317f888a6e4260b7cf))

## [4.3.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.2.0...v4.3.0) (2026-09-20)


### Features

* write Passed with a reason and read it back as the old labels ([#369](https://github.com/michaelinghilterra-creator/trajecktory/issues/369)) ([07b64be](https://github.com/michaelinghilterra-creator/trajecktory/commit/07b64be792c75bc1d8a3948b463e23a3311b29a6))

## [4.2.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.1.0...v4.2.0) (2026-09-20)


### Features

* count only recorded interviews, hold the export on open items, accept Passed ([#367](https://github.com/michaelinghilterra-creator/trajecktory/issues/367)) ([60c8777](https://github.com/michaelinghilterra-creator/trajecktory/commit/60c877753d1a010df516585e844844314ca176da))

## [4.1.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.0.4...v4.1.0) (2026-09-20)


### Features

* **setup:** count interviews only when held with evidence and warn before a log is sent ([#365](https://github.com/michaelinghilterra-creator/trajecktory/issues/365)) ([08638f1](https://github.com/michaelinghilterra-creator/trajecktory/commit/08638f17c25ddeecbe1bfc953e9cfb2d4b3b2d11))

## [4.0.4](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.0.3...v4.0.4) (2026-09-20)


### Bug Fixes

* **pipeline:** ask before a rejected or no response change is saved without evidence ([#363](https://github.com/michaelinghilterra-creator/trajecktory/issues/363)) ([d0e3ce6](https://github.com/michaelinghilterra-creator/trajecktory/commit/d0e3ce6e6dabad432c712889ede55a6bdaa20c58))

## [4.0.3](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.0.2...v4.0.3) (2026-09-20)


### Bug Fixes

* **followups:** remove the 45 day ghosted feature, the expired tile and the application reminder ([#361](https://github.com/michaelinghilterra-creator/trajecktory/issues/361)) ([5725e3c](https://github.com/michaelinghilterra-creator/trajecktory/commit/5725e3c8b7c781b9211fcf3143ea8809a5eedac4))

## [4.0.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.0.1...v4.0.2) (2026-09-19)


### Bug Fixes

* **twc:** stop the repair script from closing applications as no response ([#355](https://github.com/michaelinghilterra-creator/trajecktory/issues/355)) ([e7789fd](https://github.com/michaelinghilterra-creator/trajecktory/commit/e7789fd92b6ce7f749e27e98c732f2bd720a9bd0))

## [4.0.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v4.0.0...v4.0.1) (2026-09-17)


### Bug Fixes

* **gmail:** stop preselecting an application when the reply match is unsure ([#342](https://github.com/michaelinghilterra-creator/trajecktory/issues/342)) ([37e305d](https://github.com/michaelinghilterra-creator/trajecktory/commit/37e305d3cb7959b288e7191867e8fdb24debfec7))

## [4.0.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.15.2...v4.0.0) (2026-09-16)


### ⚠ BREAKING CHANGES

* every existing install (bundle generation 1 or 2) must run the new installer to keep receiving updates, and running from source needs Node.js 24.21 or newer.

### Features

* require Node.js 24.21 and add the event store foundation ([#332](https://github.com/michaelinghilterra-creator/trajecktory/issues/332)) ([4f3de6b](https://github.com/michaelinghilterra-creator/trajecktory/commit/4f3de6b1a7b4e75de3770745cf9af2c15e763474))

## [3.15.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.15.1...v3.15.2) (2026-09-16)


### Bug Fixes

* exclude No Response from outreach eligibility ([#330](https://github.com/michaelinghilterra-creator/trajecktory/issues/330)) ([7379bff](https://github.com/michaelinghilterra-creator/trajecktory/commit/7379bffafe7cdf5aabce130db37439bbee9975b6))

## [3.15.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.15.0...v3.15.1) (2026-09-15)


### Bug Fixes

* cap server heap and evict stale agent jobs to prevent OOM kill ([c5565db](https://github.com/michaelinghilterra-creator/trajecktory/commit/c5565dbe0457ccb97db42e8a74e6ef0c3f98aa74))

## [3.15.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.14.2...v3.15.0) (2026-09-15)


### Features

* log TWC activities the tracker cannot see, and correct the export ([#326](https://github.com/michaelinghilterra-creator/trajecktory/issues/326)) ([e745959](https://github.com/michaelinghilterra-creator/trajecktory/commit/e7459596fc854daa8a8cdcce05d26c4aeff55e03))


### Bug Fixes

* add a one-time TWC data repair driven by an evidence ledger ([#327](https://github.com/michaelinghilterra-creator/trajecktory/issues/327)) ([860478d](https://github.com/michaelinghilterra-creator/trajecktory/commit/860478d96ca42b0db3eae34fab01f57cc84c0e89))
* count each real work-search action once in the TWC activity export ([#325](https://github.com/michaelinghilterra-creator/trajecktory/issues/325)) ([55c929e](https://github.com/michaelinghilterra-creator/trajecktory/commit/55c929ecd1f9687caa29c17d1ede83a04c131fec))
* flag real compensation figures in the PII gate ([#323](https://github.com/michaelinghilterra-creator/trajecktory/issues/323)) ([63d1065](https://github.com/michaelinghilterra-creator/trajecktory/commit/63d1065051f25eff5e3944543834770e95a5eddd))
* match Gmail replies to applications by whole words ([#322](https://github.com/michaelinghilterra-creator/trajecktory/issues/322)) ([7e7308d](https://github.com/michaelinghilterra-creator/trajecktory/commit/7e7308d6deff7251c65436525956b05c0ee11e78))

## [3.14.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.14.1...v3.14.2) (2026-09-14)


### Bug Fixes

* eliminate polynomial-redos in normalizeForMatch and TIER_TAG_RE ([#320](https://github.com/michaelinghilterra-creator/trajecktory/issues/320)) ([1bc49d6](https://github.com/michaelinghilterra-creator/trajecktory/commit/1bc49d6d8946dfffd7fc5a2eb9f43faad5ec56e7))

## [3.14.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.14.0...v3.14.1) (2026-09-14)


### Bug Fixes

* hide invite-pending contacts from all outreach queues ([c812790](https://github.com/michaelinghilterra-creator/trajecktory/commit/c8127900a0235aa11650db6579ef11b043a8960c))

## [3.14.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.13.1...v3.14.0) (2026-09-14)


### Features

* surface LinkedIn invite-pending state on follow-up cards ([28fc49a](https://github.com/michaelinghilterra-creator/trajecktory/commit/28fc49afae8813fa7bb4192e6e762447bc1f72fc))

## [3.13.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.13.0...v3.13.1) (2026-09-11)


### Bug Fixes

* auto-restart dev server on unexpected exit ([0fc386d](https://github.com/michaelinghilterra-creator/trajecktory/commit/0fc386dace7fd6302ee27c7775e0556a9c438b24))

## [3.13.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.12.0...v3.13.0) (2026-09-11)


### Features

* add an outreach A/B harness with blind rating and grader stability ([#311](https://github.com/michaelinghilterra-creator/trajecktory/issues/311)) ([393811f](https://github.com/michaelinghilterra-creator/trajecktory/commit/393811f6143de13871c80c816f4edac0d8b4fe9f))
* ground outreach in the applied role and ship the rated August voice on shared facts ([#312](https://github.com/michaelinghilterra-creator/trajecktory/issues/312)) ([d180d83](https://github.com/michaelinghilterra-creator/trajecktory/commit/d180d836def9eef8ff88c87943a20c466b1d7841))
* write outreach drafts in one call and grade them in the background ([#307](https://github.com/michaelinghilterra-creator/trajecktory/issues/307)) ([c8a7888](https://github.com/michaelinghilterra-creator/trajecktory/commit/c8a7888b3fd204f8653849a03d4e5289c7f02b91))


### Bug Fixes

* enlarge interview board detail text ([#309](https://github.com/michaelinghilterra-creator/trajecktory/issues/309)) ([9dc656c](https://github.com/michaelinghilterra-creator/trajecktory/commit/9dc656c95a2c2f415576fd313275351799f65539))
* record Agent Scan discovery results in the run log ([#308](https://github.com/michaelinghilterra-creator/trajecktory/issues/308)) ([cac9b12](https://github.com/michaelinghilterra-creator/trajecktory/commit/cac9b125a80f2057914aab904d3883564a130435))

## [3.12.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.11.0...v3.12.0) (2026-09-10)


### Features

* honor forceRight on runsheet sections to pin to right column ([#305](https://github.com/michaelinghilterra-creator/trajecktory/issues/305)) ([48df70f](https://github.com/michaelinghilterra-creator/trajecktory/commit/48df70fb7c00496269e834c5e8cc11e9fe5b500c))

## [3.11.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.10.0...v3.11.0) (2026-09-08)


### Features

* independent draft grading and side-by-side rewrite panel ([483e936](https://github.com/michaelinghilterra-creator/trajecktory/commit/483e936bf05267e5a73ba8037f2b18b73274deff))

## [3.10.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.9.0...v3.10.0) (2026-09-08)


### Features

* add sortable Connected date column and fix improve-draft scoring ([#301](https://github.com/michaelinghilterra-creator/trajecktory/issues/301)) ([e77bec0](https://github.com/michaelinghilterra-creator/trajecktory/commit/e77bec00165b872cda92298370ce0d74b89737c2))

## [3.9.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.8.1...v3.9.0) (2026-09-08)


### Features

* add sortable Connected date column to referrals follow-up queue ([#299](https://github.com/michaelinghilterra-creator/trajecktory/issues/299)) ([f8a9fbc](https://github.com/michaelinghilterra-creator/trajecktory/commit/f8a9fbc04c60b85b721adca7787d0fb60a07ce67))

## [3.8.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.8.0...v3.8.1) (2026-09-08)


### Bug Fixes

* quota error handling, sweep ref, and case-study fixture correctness ([#297](https://github.com/michaelinghilterra-creator/trajecktory/issues/297)) ([dc3c2a3](https://github.com/michaelinghilterra-creator/trajecktory/commit/dc3c2a306d452fd1a9418ee8fa1636b4bf15b969))

## [3.8.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.7.0...v3.8.0) (2026-09-07)


### Features

* ship 16-chapter Day-to-day guide with Command Palette chapter and expanded Network coverage ([#295](https://github.com/michaelinghilterra-creator/trajecktory/issues/295)) ([18cbec7](https://github.com/michaelinghilterra-creator/trajecktory/commit/18cbec739e2a290cd42b8de23bfc2891d64066f4))

## [3.7.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.6.0...v3.7.0) (2026-09-06)


### Features

* ground outreach generation in the rubric, company research, and enforced asks ([#292](https://github.com/michaelinghilterra-creator/trajecktory/issues/292)) ([8aa9b4e](https://github.com/michaelinghilterra-creator/trajecktory/commit/8aa9b4e9266f472d45299fa7d25dc857d3c888ea))

## [3.6.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.5.0...v3.6.0) (2026-09-06)


### Features

* add outreach rubric engine with self-critique and independent grading ([#290](https://github.com/michaelinghilterra-creator/trajecktory/issues/290)) ([d3d8564](https://github.com/michaelinghilterra-creator/trajecktory/commit/d3d85645ae165325de0b5c158b05860a96b8750c))

## [3.5.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.4.0...v3.5.0) (2026-09-05)


### Features

* prune-gated deletion safety, plus regression coverage ([#289](https://github.com/michaelinghilterra-creator/trajecktory/issues/289)) ([5a46f76](https://github.com/michaelinghilterra-creator/trajecktory/commit/5a46f763799808794ec5e3120fa67278492ee7fd))


### Bug Fixes

* close gitignore exposure gaps in reports/, batch/ and installer/ ([#287](https://github.com/michaelinghilterra-creator/trajecktory/issues/287)) ([1cf4391](https://github.com/michaelinghilterra-creator/trajecktory/commit/1cf439166f60ca299313a6f80537e51c028a87cd))
* ignore all of reports/, not just top-level .md ([69d0974](https://github.com/michaelinghilterra-creator/trajecktory/commit/69d0974b03ac3c63a883ed0045611ce3832a0166))


### Reverts

* fix: ignore all of reports/, not just top-level .md ([#285](https://github.com/michaelinghilterra-creator/trajecktory/issues/285)) ([d53001a](https://github.com/michaelinghilterra-creator/trajecktory/commit/d53001a608cc6572a6d5d8e5f02b902c685ff758))

## [3.4.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.3.1...v3.4.0) (2026-09-05)


### Features

* **referrals:** soft-archive stale referrals, cooldown for reach-out rows, rank by JD score ([#281](https://github.com/michaelinghilterra-creator/trajecktory/issues/281)) ([12680e0](https://github.com/michaelinghilterra-creator/trajecktory/commit/12680e070e8597ba5071ba4aab1ce6e02f5def0f))

## [3.3.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.3.0...v3.3.1) (2026-09-05)


### Bug Fixes

* **dashboard:** harden debrief detection, fix bounce flip, split reconcile, remove overdue pill ([#279](https://github.com/michaelinghilterra-creator/trajecktory/issues/279)) ([5732e0f](https://github.com/michaelinghilterra-creator/trajecktory/commit/5732e0f33b2064c994133206b7166324b95d6209))

## [3.3.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.2.1...v3.3.0) (2026-09-05)


### Features

* **dashboard:** add persistent server logging and crash diagnostics ([#277](https://github.com/michaelinghilterra-creator/trajecktory/issues/277)) ([bae2b5d](https://github.com/michaelinghilterra-creator/trajecktory/commit/bae2b5dfa21688a927d62cac7e5967cbcbc46651))

## [3.2.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.2.0...v3.2.1) (2026-09-03)


### Bug Fixes

* **dashboard:** remove unused columns from Pipeline, TA Outreach, and Decision Makers tables ([#275](https://github.com/michaelinghilterra-creator/trajecktory/issues/275)) ([a7dfafe](https://github.com/michaelinghilterra-creator/trajecktory/commit/a7dfafe9510bd14861820cd3b68ed6092253c6ac))

## [3.2.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.1.0...v3.2.0) (2026-09-02)


### Features

* Customize subtab, outreach/interview fixes, and prototype-pollution security patch ([#272](https://github.com/michaelinghilterra-creator/trajecktory/issues/272)) ([e16aade](https://github.com/michaelinghilterra-creator/trajecktory/commit/e16aade7dc8cb7f0c65b982b47ba6675dff4ff1a))

## [3.1.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.0.1...v3.1.0) (2026-09-01)


### Features

* harden Network tab contact search targeting and consumption ([#270](https://github.com/michaelinghilterra-creator/trajecktory/issues/270)) ([c735b6e](https://github.com/michaelinghilterra-creator/trajecktory/commit/c735b6ee612b6fe66bbef7451fd7dcfd025887a1))

## [3.0.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v3.0.0...v3.0.1) (2026-08-30)


### Bug Fixes

* align follow-up email ask with LinkedIn prompt (no meeting ask) ([#268](https://github.com/michaelinghilterra-creator/trajecktory/issues/268)) ([830958b](https://github.com/michaelinghilterra-creator/trajecktory/commit/830958ba5ef460f90469064855634777060fdb2b))
* count all LinkedIn connects in the Activity Tracker ([#267](https://github.com/michaelinghilterra-creator/trajecktory/issues/267)) ([b8547bb](https://github.com/michaelinghilterra-creator/trajecktory/commit/b8547bb5dadc565559b1a5e09c94e6d4f9a166ca))

## [3.0.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.44.0...v3.0.0) (2026-08-27)


### ⚠ BREAKING CHANGES

* two canonical application states (Responded, 4th Interview) are removed from templates/states.yml. Existing rows are auto-migrated by normalize-statuses; downstream tooling that hardcodes those labels should read the states file instead.

### Features

* beta-tester feedback across pipeline stages, reconcile, referrals, discovery, and Today ([#265](https://github.com/michaelinghilterra-creator/trajecktory/issues/265)) ([b4e34d5](https://github.com/michaelinghilterra-creator/trajecktory/commit/b4e34d523f0951d03923c452582784f1edf0d3eb))

## [2.44.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.43.0...v2.44.0) (2026-08-27)


### Features

* Obsidian batch-eval prep/postfix scripts and bounce-apply cursor fix ([#263](https://github.com/michaelinghilterra-creator/trajecktory/issues/263)) ([56242d6](https://github.com/michaelinghilterra-creator/trajecktory/commit/56242d618b82c2fce254e692021ebcd4d5721e06))

## [2.43.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.42.0...v2.43.0) (2026-08-25)


### Features

* LinkedIn draft intent tuning and in-place contact drawer for follow-ups ([#261](https://github.com/michaelinghilterra-creator/trajecktory/issues/261)) ([45b4524](https://github.com/michaelinghilterra-creator/trajecktory/commit/45b452482684d1a56faa98f01d577c00fd8944ac))

## [2.42.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.41.0...v2.42.0) (2026-08-25)


### Features

* widen outreach cadence and fix follow-up queue surfacing ([#259](https://github.com/michaelinghilterra-creator/trajecktory/issues/259)) ([592e38a](https://github.com/michaelinghilterra-creator/trajecktory/commit/592e38aa024d7b8c5da9bb088bcf6a999f614099))

## [2.41.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.40.0...v2.41.0) (2026-08-24)


### Features

* run contact discovery in the background, and share one implementation ([#257](https://github.com/michaelinghilterra-creator/trajecktory/issues/257)) ([5b9e33d](https://github.com/michaelinghilterra-creator/trajecktory/commit/5b9e33d6e896a7ac70a6fe884433acf45278c82c))

## [2.40.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.39.0...v2.40.0) (2026-08-24)


### Features

* make the contact book tell the truth about who has been reached ([#255](https://github.com/michaelinghilterra-creator/trajecktory/issues/255)) ([079ea16](https://github.com/michaelinghilterra-creator/trajecktory/commit/079ea163f6f1eadf26e80a24da215492c2614ca9))
* validate report frontmatter at write time ([#254](https://github.com/michaelinghilterra-creator/trajecktory/issues/254)) ([c8dd351](https://github.com/michaelinghilterra-creator/trajecktory/commit/c8dd351f7bf513c96b76eb371d32118b7b6b67e1))

## [2.39.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.38.1...v2.39.0) (2026-08-24)


### Features

* check the ship gate's blind spots and make a failed preflight diagnosable ([#252](https://github.com/michaelinghilterra-creator/trajecktory/issues/252)) ([78efc4b](https://github.com/michaelinghilterra-creator/trajecktory/commit/78efc4b30d9be3f351344bddf8a97c5b1f399b39))

## [2.38.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.38.0...v2.38.1) (2026-08-24)


### Bug Fixes

* reject a crafted message id before it can steer a Gmail request ([#250](https://github.com/michaelinghilterra-creator/trajecktory/issues/250)) ([f203dd3](https://github.com/michaelinghilterra-creator/trajecktory/commit/f203dd3af693e2b59d53726f9f32b69e2fc486a2))

## [2.38.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.37.1...v2.38.0) (2026-08-24)


### Features

* rank and source contacts by their influence over a hire ([#248](https://github.com/michaelinghilterra-creator/trajecktory/issues/248)) ([edbac39](https://github.com/michaelinghilterra-creator/trajecktory/commit/edbac391292150ea0a8a1bd50eae5415276b1192))

## [2.37.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.37.0...v2.37.1) (2026-08-24)


### Bug Fixes

* classify scanner-found roles correctly and parse legacy report briefs ([#246](https://github.com/michaelinghilterra-creator/trajecktory/issues/246)) ([93281e6](https://github.com/michaelinghilterra-creator/trajecktory/commit/93281e67f8bdc8d2d3a12b9248418e8b6721fc87))

## [2.37.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.36.1...v2.37.0) (2026-08-23)


### Features

* instrument the follow-up split test and the scan-found weekly target ([#241](https://github.com/michaelinghilterra-creator/trajecktory/issues/241)) ([04a62e4](https://github.com/michaelinghilterra-creator/trajecktory/commit/04a62e4d3836fc9f02f0a1dd1b73a9fbf3bbf9c0))
* make the prep templates and the debrief capture the answer ([#242](https://github.com/michaelinghilterra-creator/trajecktory/issues/242)) ([a0c8399](https://github.com/michaelinghilterra-creator/trajecktory/commit/a0c839951054bd70c270aa347dc624a19ef0982b))
* replace average days to rejection with metrics that measure progress ([#238](https://github.com/michaelinghilterra-creator/trajecktory/issues/238)) ([0119a48](https://github.com/michaelinghilterra-creator/trajecktory/commit/0119a481a8d3e60165f4534039cb887ed7d10e2a))
* score how much hands-on building a req demands, and cap when it does ([#235](https://github.com/michaelinghilterra-creator/trajecktory/issues/235)) ([e8289ac](https://github.com/michaelinghilterra-creator/trajecktory/commit/e8289ac96e72aec245ea229c530fd8a9b6513f94))
* stand down the X channel and keep its published posts as history ([#239](https://github.com/michaelinghilterra-creator/trajecktory/issues/239)) ([9db9c74](https://github.com/michaelinghilterra-creator/trajecktory/commit/9db9c742c3a96c1d980783f0bcf8573987d30517))
* stop grading influencer engagement as a search motion, keep the asset ([#240](https://github.com/michaelinghilterra-creator/trajecktory/issues/240)) ([51d3185](https://github.com/michaelinghilterra-creator/trajecktory/commit/51d318595b7ddc588f352c2ac415929ee79c8634))


### Bug Fixes

* give the score-drift guard a recovery that actually works ([#245](https://github.com/michaelinghilterra-creator/trajecktory/issues/245)) ([c11ac31](https://github.com/michaelinghilterra-creator/trajecktory/commit/c11ac312d961bc154fcb9d37012992f717e70146))
* put the ghosted-candidate gate on the one shared apply anchor ([#244](https://github.com/michaelinghilterra-creator/trajecktory/issues/244)) ([4fd8696](https://github.com/michaelinghilterra-creator/trajecktory/commit/4fd869687cccc80bede14d95631695e9935bbd7c))
* route every discovery path through the shared title matcher ([#234](https://github.com/michaelinghilterra-creator/trajecktory/issues/234)) ([7f1dff7](https://github.com/michaelinghilterra-creator/trajecktory/commit/7f1dff7548d7edfeb2b9b6945782a813a32c24b2))
* stop the sync-cursor reader from silently deleting keys it does not know ([#243](https://github.com/michaelinghilterra-creator/trajecktory/issues/243)) ([47f80e3](https://github.com/michaelinghilterra-creator/trajecktory/commit/47f80e33da6d3ddb6a00570c38c8588f5815c85b))
* store the whole inbound reply, not the first 200 characters ([#237](https://github.com/michaelinghilterra-creator/trajecktory/issues/237)) ([5b723dd](https://github.com/michaelinghilterra-creator/trajecktory/commit/5b723dd9131a71c4cd338b973c46cc5947a58a3e))

## [2.36.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.36.0...v2.36.1) (2026-08-23)


### Bug Fixes

* match ranked titles when a qualifier sits between the words ([#230](https://github.com/michaelinghilterra-creator/trajecktory/issues/230)) ([f72f400](https://github.com/michaelinghilterra-creator/trajecktory/commit/f72f400ea0f3b59fc3f76352038e9049d58d97de))

## [2.36.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.35.0...v2.36.0) (2026-08-23)


### Features

* add referral conversion KPI and fix free-DM detection for referrals ([#228](https://github.com/michaelinghilterra-creator/trajecktory/issues/228)) ([8d918d9](https://github.com/michaelinghilterra-creator/trajecktory/commit/8d918d9d7275dc3c6ece695e0774307eceace41b))

## [2.35.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.34.0...v2.35.0) (2026-08-23)


### Features

* make the follow-up queue a worklist again ([#226](https://github.com/michaelinghilterra-creator/trajecktory/issues/226)) ([f31ec1d](https://github.com/michaelinghilterra-creator/trajecktory/commit/f31ec1da57c39fba6c30453246855c14b3d7073a))

## [2.34.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.33.1...v2.34.0) (2026-08-23)


### Features

* unify contacts into one person record with outreach guardrails ([#223](https://github.com/michaelinghilterra-creator/trajecktory/issues/223)) ([71422ff](https://github.com/michaelinghilterra-creator/trajecktory/commit/71422ffaee2d27bc5e83e2f2a99a107c37d9dfc3))

## [2.33.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.33.0...v2.33.1) (2026-08-23)


### Bug Fixes

* escape the env-key name in writeEnvKey's line matcher (regex injection) ([#221](https://github.com/michaelinghilterra-creator/trajecktory/issues/221)) ([b91b386](https://github.com/michaelinghilterra-creator/trajecktory/commit/b91b386a8ff5d6c2dc7ab6b29c61ed17a9bf8a4a))

## [2.33.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.32.0...v2.33.0) (2026-08-23)


### Features

* one-click rolling Evaluate with spend gate, live meter, retry, and non-blocking concurrency ([#219](https://github.com/michaelinghilterra-creator/trajecktory/issues/219)) ([c25e0c3](https://github.com/michaelinghilterra-creator/trajecktory/commit/c25e0c3b66718cb2592caea483605bdb718d5606))

## [2.32.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.31.1...v2.32.0) (2026-08-22)


### Features

* log scanner rejects and per-company coverage outcomes ([#214](https://github.com/michaelinghilterra-creator/trajecktory/issues/214)) ([9cb58d9](https://github.com/michaelinghilterra-creator/trajecktory/commit/9cb58d924c9de25e010a3c4862454e42029fe894))
* single-rail billing, honest labels, and model version pinning ([#217](https://github.com/michaelinghilterra-creator/trajecktory/issues/217)) ([1ee0b7b](https://github.com/michaelinghilterra-creator/trajecktory/commit/1ee0b7be725017c4c34ed69caa94cc1b40f4aa70))


### Bug Fixes

* raise auto-discard threshold to &lt; 3.0 with a broken-eval retry guard ([#216](https://github.com/michaelinghilterra-creator/trajecktory/issues/216)) ([d961d4d](https://github.com/michaelinghilterra-creator/trajecktory/commit/d961d4d27de431bfb4fbdcd46a8fce5c6c8fca31))
* stop the "associate" negative from vetoing Associate Director titles ([#215](https://github.com/michaelinghilterra-creator/trajecktory/issues/215)) ([df75555](https://github.com/michaelinghilterra-creator/trajecktory/commit/df755552b4b01b6cd050b78187a948eb7930be8b))

## [2.31.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.31.0...v2.31.1) (2026-08-22)


### Bug Fixes

* dedupe LinkedIn referral imports on a canonical profile URL ([#212](https://github.com/michaelinghilterra-creator/trajecktory/issues/212)) ([d08ccc0](https://github.com/michaelinghilterra-creator/trajecktory/commit/d08ccc097c901276a58d269fef8f83a0f6b3f94b))

## [2.31.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.30.0...v2.31.0) (2026-08-21)


### Features

* Follow-Ups queue accuracy, sent-invites reconcile, and Agent Scan hardening ([#210](https://github.com/michaelinghilterra-creator/trajecktory/issues/210)) ([4fce2ce](https://github.com/michaelinghilterra-creator/trajecktory/commit/4fce2ce695aa91c9c1a7b0491f991ad328a125b4))

## [2.30.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.29.1...v2.30.0) (2026-08-20)


### Features

* unify Contacts into one follow-up queue with acceptance-aware, capped outreach ([#208](https://github.com/michaelinghilterra-creator/trajecktory/issues/208)) ([1a193fb](https://github.com/michaelinghilterra-creator/trajecktory/commit/1a193fb3ff09d8d6b058bd1c235048006e2f0f68))

## [2.29.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.29.0...v2.29.1) (2026-08-19)


### Bug Fixes

* **batch:** don't title-cap Manager+ roles; repoint eval archetypes to profile.yml ([#206](https://github.com/michaelinghilterra-creator/trajecktory/issues/206)) ([68ab8aa](https://github.com/michaelinghilterra-creator/trajecktory/commit/68ab8aa7cc037c8905eb8a53c38710220dcbc1f9))

## [2.29.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.28.0...v2.29.0) (2026-08-17)


### Features

* Follow-Ups alert count reflects what you can act on now ([#204](https://github.com/michaelinghilterra-creator/trajecktory/issues/204)) ([e19f165](https://github.com/michaelinghilterra-creator/trajecktory/commit/e19f16595fd163e61fde947e5730c370c1639db7))

## [2.28.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.27.0...v2.28.0) (2026-08-17)


### Features

* smarter Follow-Ups queue (real follow-up messages, same-day hold, InMail budget) ([#202](https://github.com/michaelinghilterra-creator/trajecktory/issues/202)) ([1505f76](https://github.com/michaelinghilterra-creator/trajecktory/commit/1505f76758daf36d03cdaed03360401ce42dd845))


### Bug Fixes

* never downgrade Manager+ titles on the level score ([#201](https://github.com/michaelinghilterra-creator/trajecktory/issues/201)) ([71be61e](https://github.com/michaelinghilterra-creator/trajecktory/commit/71be61e0f907a92c5403c3fab2eb628f76d7f2e5))

## [2.27.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.26.0...v2.27.0) (2026-08-16)


### Features

* unify Follow-Ups into one contacts-only source of truth ([#199](https://github.com/michaelinghilterra-creator/trajecktory/issues/199)) ([6c99dea](https://github.com/michaelinghilterra-creator/trajecktory/commit/6c99dea4aabc564a12a893802130772021b4ae81))

## [2.26.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.25.1...v2.26.0) (2026-08-15)


### Features

* unify contacts into one shared card and streamline follow-ups ([#197](https://github.com/michaelinghilterra-creator/trajecktory/issues/197)) ([e455dc5](https://github.com/michaelinghilterra-creator/trajecktory/commit/e455dc51fd51cbbf8696f4ec6491de826865e9a7))

## [2.25.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.25.0...v2.25.1) (2026-08-14)


### Bug Fixes

* **triage:** resolve local:jds snapshots against the repo root, not data/jds ([#195](https://github.com/michaelinghilterra-creator/trajecktory/issues/195)) ([ef8c658](https://github.com/michaelinghilterra-creator/trajecktory/commit/ef8c658554419a7093500676a289581c3afebee9))

## [2.25.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.24.0...v2.25.0) (2026-08-14)


### Features

* **style:** plain-language flags + fold word choice into the revise pass ([#193](https://github.com/michaelinghilterra-creator/trajecktory/issues/193)) ([a68c68c](https://github.com/michaelinghilterra-creator/trajecktory/commit/a68c68c87dd9e91122284fa99cf6ea98f7eb74ed))

## [2.24.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.23.0...v2.24.0) (2026-08-14)


### Features

* rework the job-discovery funnel end to end ([#191](https://github.com/michaelinghilterra-creator/trajecktory/issues/191)) ([ef3c430](https://github.com/michaelinghilterra-creator/trajecktory/commit/ef3c430cde490c000054f759b6fbc1e1acb0c1a5))

## [2.23.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.22.0...v2.23.0) (2026-08-14)


### Features

* **cadence:** resume rhythm flag + coach on the Launchpad ([#189](https://github.com/michaelinghilterra-creator/trajecktory/issues/189)) ([290d9c6](https://github.com/michaelinghilterra-creator/trajecktory/commit/290d9c6636ce97e44585745ad43bf101f37f9a16))

## [2.22.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.21.0...v2.22.0) (2026-08-14)


### Features

* **cadence:** auto-revise generated drafts for varied sentence rhythm ([#187](https://github.com/michaelinghilterra-creator/trajecktory/issues/187)) ([1a51c59](https://github.com/michaelinghilterra-creator/trajecktory/commit/1a51c59a21251b57a8b8e1e9d8e97cd0bddec2c8))

## [2.21.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.20.0...v2.21.0) (2026-08-12)


### Features

* **hygiene:** text-hygiene layer across all generation surfaces ([#184](https://github.com/michaelinghilterra-creator/trajecktory/issues/184)) ([151f96c](https://github.com/michaelinghilterra-creator/trajecktory/commit/151f96c39ff5c72ef32cb4e2879a9f74bb3a84c3))

## [2.20.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.19.0...v2.20.0) (2026-08-12)


### Features

* **referrals:** structured LinkedIn/email columns, email enrichment, and a unified contact drawer ([#182](https://github.com/michaelinghilterra-creator/trajecktory/issues/182)) ([00834e5](https://github.com/michaelinghilterra-creator/trajecktory/commit/00834e5a7968dc346d1d5c8bb48379015fb47d13))

## [2.19.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.18.0...v2.19.0) (2026-08-11)


### Features

* unify Follow-Ups queue and Contacts table, add recruiter email verification ([#180](https://github.com/michaelinghilterra-creator/trajecktory/issues/180)) ([94ee26d](https://github.com/michaelinghilterra-creator/trajecktory/commit/94ee26db877110bb6fa46c6c871c07063ed46afc))

## [2.18.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.17.1...v2.18.0) (2026-08-11)


### Features

* sharpen analytics accuracy and cross-log TA outreach to the pipeline ([#178](https://github.com/michaelinghilterra-creator/trajecktory/issues/178)) ([4424ed3](https://github.com/michaelinghilterra-creator/trajecktory/commit/4424ed3396b778ec78764744f3cd9db31a8c5e2c))

## [2.17.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.17.0...v2.17.1) (2026-08-11)


### Bug Fixes

* treat junk local: urls as unresolvable so distinct postings can't collapse ([#176](https://github.com/michaelinghilterra-creator/trajecktory/issues/176)) ([c172a12](https://github.com/michaelinghilterra-creator/trajecktory/commit/c172a120d16d0095b74758c8137086cb5a0cedad))

## [2.17.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.16.1...v2.17.0) (2026-08-10)


### Features

* **activity-tracker:** rename TWC tab to Activity Tracker and split weekly counts by type ([#173](https://github.com/michaelinghilterra-creator/trajecktory/issues/173)) ([9c2cb6b](https://github.com/michaelinghilterra-creator/trajecktory/commit/9c2cb6b8aea5eb7e8b2c85d44afba336e314c614))
* **search:** add a universal top-bar search for contacts and companies ([#174](https://github.com/michaelinghilterra-creator/trajecktory/issues/174)) ([02fcb4c](https://github.com/michaelinghilterra-creator/trajecktory/commit/02fcb4c81a3f4c83ab73deaa2fe749c0226e39b5))

## [2.16.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.16.0...v2.16.1) (2026-08-10)


### Bug Fixes

* unblock Agent Scan discovery via server-side validated portal merge ([#171](https://github.com/michaelinghilterra-creator/trajecktory/issues/171)) ([2c29719](https://github.com/michaelinghilterra-creator/trajecktory/commit/2c297192cd3d183fe7e26f9dafac2e839427bf84))

## [2.16.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.15.1...v2.16.0) (2026-08-09)


### Features

* scan text inside PDF and Office documents in the PII gate ([#168](https://github.com/michaelinghilterra-creator/trajecktory/issues/168)) ([6e8a1c3](https://github.com/michaelinghilterra-creator/trajecktory/commit/6e8a1c3f1a653262d0fd06fef54a93a09054f76b))

## [2.15.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.15.0...v2.15.1) (2026-08-09)


### Bug Fixes

* check off triage-scored pipeline rows after every agent run ([#166](https://github.com/michaelinghilterra-creator/trajecktory/issues/166)) ([ee6dfda](https://github.com/michaelinghilterra-creator/trajecktory/commit/ee6dfdaf6a4ebaf159741d128481194f486a0bac))

## [2.15.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.14.0...v2.15.0) (2026-08-07)


### Features

* high-value (both-channel) contact queue, contact card, and outreach signals ([#163](https://github.com/michaelinghilterra-creator/trajecktory/issues/163)) ([d13b321](https://github.com/michaelinghilterra-creator/trajecktory/commit/d13b321d99cdf5d80ebdaa62178663201168ccbf))

## [2.14.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.13.0...v2.14.0) (2026-08-07)


### Features

* show git SHA next to the version in the sidebar (dev checkouts) ([#159](https://github.com/michaelinghilterra-creator/trajecktory/issues/159)) ([6d74de9](https://github.com/michaelinghilterra-creator/trajecktory/commit/6d74de95a428a977ea89de6d2d54ed2f4228e539))

## [2.13.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.12.5...v2.13.0) (2026-08-07)


### Features

* contact-centric multi-channel outreach engine ([#160](https://github.com/michaelinghilterra-creator/trajecktory/issues/160)) ([ca8e186](https://github.com/michaelinghilterra-creator/trajecktory/commit/ca8e1868c96940847990289378ac995dd42c25f2))

## [2.12.5](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.12.4...v2.12.5) (2026-08-07)


### Bug Fixes

* resolve all three jds/ snapshot URL header formats, not just the newest ([#156](https://github.com/michaelinghilterra-creator/trajecktory/issues/156)) ([90fcc36](https://github.com/michaelinghilterra-creator/trajecktory/commit/90fcc36c4282ad5eac730896935839f4d2fd9b9d))

## [2.12.4](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.12.3...v2.12.4) (2026-08-07)


### Bug Fixes

* make triage/liveness writes agent-proof and add durable audit trails ([#154](https://github.com/michaelinghilterra-creator/trajecktory/issues/154)) ([f32b612](https://github.com/michaelinghilterra-creator/trajecktory/commit/f32b612e8858c2730b87d7181b6927a0523f95e3))
* rewrite stale pipeline mode file and add a numbering drift guard ([#153](https://github.com/michaelinghilterra-creator/trajecktory/issues/153)) ([88cb88e](https://github.com/michaelinghilterra-creator/trajecktory/commit/88cb88eb0e13f1b5d2d2e8a4d37ee68f22bfe091))

## [2.12.3](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.12.2...v2.12.3) (2026-08-06)


### Bug Fixes

* make pipeline.md check-off single-source, CRLF-safe, and self-healing ([#151](https://github.com/michaelinghilterra-creator/trajecktory/issues/151)) ([f56783a](https://github.com/michaelinghilterra-creator/trajecktory/commit/f56783a6f635018b91606efafe6e8c0ca3198c16))

## [2.12.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.12.1...v2.12.2) (2026-08-05)


### Bug Fixes

* **dashboard:** show true billing in Models & Cost (agent steps run on Claude plan, not API) ([#149](https://github.com/michaelinghilterra-creator/trajecktory/issues/149)) ([d3a3061](https://github.com/michaelinghilterra-creator/trajecktory/commit/d3a30615cc962302d24bf890d76f51ff43659a85))

## [2.12.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.12.0...v2.12.1) (2026-08-04)


### Bug Fixes

* refetch triage results so they appear in Pipeline without a reload ([#147](https://github.com/michaelinghilterra-creator/trajecktory/issues/147)) ([3b7e74f](https://github.com/michaelinghilterra-creator/trajecktory/commit/3b7e74f72ac3261da8c9816d75f2a9fe6439f357))

## [2.12.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.11.0...v2.12.0) (2026-08-03)


### Features

* in-app day-to-day guide and refreshed onboarding for v2.12.0 ([#145](https://github.com/michaelinghilterra-creator/trajecktory/issues/145)) ([66ac559](https://github.com/michaelinghilterra-creator/trajecktory/commit/66ac55987141f4f2f94e53769c47c38e71169fdf))

## [2.11.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.10.0...v2.11.0) (2026-08-03)


### Features

* snapshot SPA-hosted JDs via ATS APIs before triage and eval ([#143](https://github.com/michaelinghilterra-creator/trajecktory/issues/143)) ([5f7e0ac](https://github.com/michaelinghilterra-creator/trajecktory/commit/5f7e0ac61ecc12797b27cec9faf21caa279cc4d4))

## [2.10.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.9.4...v2.10.0) (2026-08-03)


### Features

* add SmartRecruiters and Workable ATS parsers to scanner ([#141](https://github.com/michaelinghilterra-creator/trajecktory/issues/141)) ([7b13897](https://github.com/michaelinghilterra-creator/trajecktory/commit/7b13897f1d2d6486bebf4d5f3a69aa3489ad22c1))

## [2.9.4](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.9.3...v2.9.4) (2026-08-02)


### Bug Fixes

* bump Playwright to 1.62.1 for a patched Chromium (refs [#51](https://github.com/michaelinghilterra-creator/trajecktory/issues/51)) ([#138](https://github.com/michaelinghilterra-creator/trajecktory/issues/138)) ([3e290c7](https://github.com/michaelinghilterra-creator/trajecktory/commit/3e290c73625307baba2b686dcf7cd1b042c364d2))

## [2.9.3](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.9.2...v2.9.3) (2026-08-02)


### Bug Fixes

* post scheduling, Visibility de-brand, and capture tooling ([#136](https://github.com/michaelinghilterra-creator/trajecktory/issues/136)) ([4923a13](https://github.com/michaelinghilterra-creator/trajecktory/commit/4923a13719fca1392d7c689cedd15fcbf9295bcb))

## [2.9.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.9.1...v2.9.2) (2026-08-01)


### Bug Fixes

* **docx:** enforce the master summary length cap on tailored resumes ([#134](https://github.com/michaelinghilterra-creator/trajecktory/issues/134)) ([d0cc224](https://github.com/michaelinghilterra-creator/trajecktory/commit/d0cc224c83befc7aed0e2935477c03d2a1990249))

## [2.9.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.9.0...v2.9.1) (2026-08-01)


### Bug Fixes

* **dashboard:** campaign-readiness UI polish across all themes ([#129](https://github.com/michaelinghilterra-creator/trajecktory/issues/129)) ([03ac149](https://github.com/michaelinghilterra-creator/trajecktory/commit/03ac149b98d91f6b6b3b7c1712e9182bdc327296))
* **dashboard:** data-logic and reliability audit fixes ([#130](https://github.com/michaelinghilterra-creator/trajecktory/issues/130)) ([27f327f](https://github.com/michaelinghilterra-creator/trajecktory/commit/27f327f69487596f9313a3bc8e2c24928f75c96d))
* **security:** eval-sandbox, SSRF, CSRF-GET, CSV, token and path-traversal hardening ([#133](https://github.com/michaelinghilterra-creator/trajecktory/issues/133)) ([db145de](https://github.com/michaelinghilterra-creator/trajecktory/commit/db145de475b2968f2db07240589123cc4e78cb1d))

## [2.9.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.8.0...v2.9.0) (2026-07-31)


### Features

* **dashboard:** add TWC work-search activity report to Setup ([#128](https://github.com/michaelinghilterra-creator/trajecktory/issues/128)) ([eb59b1d](https://github.com/michaelinghilterra-creator/trajecktory/commit/eb59b1dca0a884d0e9ccae20749670e358453e9d))
* LinkedIn warm-channel reconcile with Stage 1/2 referral subtabs ([#126](https://github.com/michaelinghilterra-creator/trajecktory/issues/126)) ([b98c6ee](https://github.com/michaelinghilterra-creator/trajecktory/commit/b98c6ee00753d81e7141351125532c32f7ad419b))

## [2.8.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.7.0...v2.8.0) (2026-07-31)


### Features

* **dashboard:** persist agent run duration and add per-day cost/time rollup ([#125](https://github.com/michaelinghilterra-creator/trajecktory/issues/125)) ([1942fd9](https://github.com/michaelinghilterra-creator/trajecktory/commit/1942fd959c83718a6d09721b04cfef4c0638cee8))
* draft a follow-up from your last sent email to a contact ([#123](https://github.com/michaelinghilterra-creator/trajecktory/issues/123)) ([cd298ed](https://github.com/michaelinghilterra-creator/trajecktory/commit/cd298ed693839cbfdeb8f84be1df07610447f15d))

## [2.7.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.6.0...v2.7.0) (2026-07-31)


### Features

* **social:** publish posts to Buffer and auto-sync engagement ([#121](https://github.com/michaelinghilterra-creator/trajecktory/issues/121)) ([46ed5af](https://github.com/michaelinghilterra-creator/trajecktory/commit/46ed5af6099f900be1187b71ddb2f8bc70bb6497))

## [2.6.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.5.0...v2.6.0) (2026-07-30)


### Features

* **content:** track post performance and draft AI replies to comments ([#119](https://github.com/michaelinghilterra-creator/trajecktory/issues/119)) ([74c8d8b](https://github.com/michaelinghilterra-creator/trajecktory/commit/74c8d8b884d674a319be773e497fc13db9154478))

## [2.5.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.4.2...v2.5.0) (2026-07-30)


### Features

* reply drafting and follow-up dashboard improvements ([#115](https://github.com/michaelinghilterra-creator/trajecktory/issues/115)) ([90a7a69](https://github.com/michaelinghilterra-creator/trajecktory/commit/90a7a69a726f208b466069c43c24b88000b7e759))

## [2.4.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.4.1...v2.4.2) (2026-07-29)


### Bug Fixes

* reconcile keeps No-Response TA contacts instead of archiving them ([d66928f](https://github.com/michaelinghilterra-creator/trajecktory/commit/d66928ffabd897224b84987675ac4af6252c4264))
* self-heal rotated auth token in connect/email queue outreach ([a594332](https://github.com/michaelinghilterra-creator/trajecktory/commit/a594332aae0fb13207c61f07114a6a1fdc212316))

## [2.4.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.4.0...v2.4.1) (2026-07-28)


### Bug Fixes

* widen the AI Coach and add quick-start prompts beside the chat ([#111](https://github.com/michaelinghilterra-creator/trajecktory/issues/111)) ([294e5d3](https://github.com/michaelinghilterra-creator/trajecktory/commit/294e5d353882a9e690f99cd2108c206dcad10026))

## [2.4.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.3.0...v2.4.0) (2026-07-28)


### Features

* AI Coach, plus same-company outreach context in the queues ([#109](https://github.com/michaelinghilterra-creator/trajecktory/issues/109)) ([a5e2b0c](https://github.com/michaelinghilterra-creator/trajecktory/commit/a5e2b0c6e84301caf6040d6adec00f3308b0c0ae))

## [2.3.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.2.0...v2.3.0) (2026-07-28)


### Features

* ATS-API JD reads, trustworthy eval status, and per-run summary ([#107](https://github.com/michaelinghilterra-creator/trajecktory/issues/107)) ([dc9638d](https://github.com/michaelinghilterra-creator/trajecktory/commit/dc9638d97259311db39ae3d24c4dc29f2a5f0414))
* connect + email outreach queues, AI Reply, and dashboard agent fixes ([#108](https://github.com/michaelinghilterra-creator/trajecktory/issues/108)) ([e098e01](https://github.com/michaelinghilterra-creator/trajecktory/commit/e098e014301b85471e52412b7396333a3d88c9ad))
* recover remote roles, suppress reposts, and streamline the dashboard ([#105](https://github.com/michaelinghilterra-creator/trajecktory/issues/105)) ([9562951](https://github.com/michaelinghilterra-creator/trajecktory/commit/9562951af1cdce97152be54e82a10fcc93dd60d3))

## [2.2.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.1.0...v2.2.0) (2026-07-27)


### Features

* add Network/Referrals tab, rolling outreach floor, and Buffer docs ([#100](https://github.com/michaelinghilterra-creator/trajecktory/issues/100)) ([1a7bdbc](https://github.com/michaelinghilterra-creator/trajecktory/commit/1a7bdbc344784e5fb6a39315be19f567f831feb8))


### Bug Fixes

* dashboard UX, accessibility, and correctness pass ([#102](https://github.com/michaelinghilterra-creator/trajecktory/issues/102)) ([c0943bc](https://github.com/michaelinghilterra-creator/trajecktory/commit/c0943bcf43fa9e96d94a122aeb9d79e3ce5de17b))
* harden self-update (real checkout failures + UI rebuild) ([#104](https://github.com/michaelinghilterra-creator/trajecktory/issues/104)) ([75cef83](https://github.com/michaelinghilterra-creator/trajecktory/commit/75cef83a4145c4f8ed31e1bcddc4a08eb09f6570))

## [2.1.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.0.2...v2.1.0) (2026-07-26)


### Features

* bullet tailoring, posts composer, editable drafts, interview summary, and a product-led README ([#98](https://github.com/michaelinghilterra-creator/trajecktory/issues/98)) ([970b316](https://github.com/michaelinghilterra-creator/trajecktory/commit/970b3165dfdf20015435248bb7624772319452f6))

## [2.0.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.0.1...v2.0.2) (2026-07-26)


### Bug Fixes

* show a dash, not "null%", for a send-week with no applications ([#96](https://github.com/michaelinghilterra-creator/trajecktory/issues/96)) ([e1efac2](https://github.com/michaelinghilterra-creator/trajecktory/commit/e1efac25ea24a9009a290e2be28052da482b0efd))

## [2.0.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v2.0.0...v2.0.1) (2026-07-25)


### Bug Fixes

* **update:** clean installs no longer silently fail to self-update ([#93](https://github.com/michaelinghilterra-creator/trajecktory/issues/93)) ([fd0fe9b](https://github.com/michaelinghilterra-creator/trajecktory/commit/fd0fe9bcbbf025f3d893870806d9ae2a9fa0eacc))

## [2.0.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.24.1...v2.0.0) (2026-07-25)


### Features

* the 2.0 relaunch (scoring, Gmail, weekly review, gating, security hardening) ([bd9a601](https://github.com/michaelinghilterra-creator/trajecktory/commit/bd9a60118a168fc0f29c3b0098d584cf59451a86))

## [1.24.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.24.0...v1.24.1) (2026-07-22)


### Bug Fixes

* **onboarding:** bring the three guides up to the current app ([#89](https://github.com/michaelinghilterra-creator/trajecktory/issues/89)) ([81a28ee](https://github.com/michaelinghilterra-creator/trajecktory/commit/81a28ee4d4aaa4ba907ecef6f1ac079070ae7dc3))

## [1.24.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.23.1...v1.24.0) (2026-07-22)


### Features

* **release:** check release notes against the house format ([#87](https://github.com/michaelinghilterra-creator/trajecktory/issues/87)) ([163c496](https://github.com/michaelinghilterra-creator/trajecktory/commit/163c496484fae0e8d36e901f487d64f55a30ba4f))

## [1.23.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.23.0...v1.23.1) (2026-07-22)


### Bug Fixes

* **audit:** match a lost report to its TSV by company, not just by number ([#82](https://github.com/michaelinghilterra-creator/trajecktory/issues/82)) ([0798ae7](https://github.com/michaelinghilterra-creator/trajecktory/commit/0798ae7869358a9775d369f591d7091c9aa1949f))
* **identity:** route the last callers through one posting identity ([#84](https://github.com/michaelinghilterra-creator/trajecktory/issues/84)) ([979d01d](https://github.com/michaelinghilterra-creator/trajecktory/commit/979d01d6e9597162d84b719e5a10b3489a2e523a))

## [1.23.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.22.0...v1.23.0) (2026-07-22)


### Features

* **doctor:** report evaluations that have no tracker row ([#81](https://github.com/michaelinghilterra-creator/trajecktory/issues/81)) ([a822db0](https://github.com/michaelinghilterra-creator/trajecktory/commit/a822db0220956d72a27e07162fc492b3d69c525f))
* **tracker:** backfill evaluated URLs into the tracker ([#78](https://github.com/michaelinghilterra-creator/trajecktory/issues/78)) ([244715a](https://github.com/michaelinghilterra-creator/trajecktory/commit/244715a674c05f52d2d1823912fcbb8359a1177b))


### Bug Fixes

* **merge:** stop dropping distinct postings that share a job title ([#80](https://github.com/michaelinghilterra-creator/trajecktory/issues/80)) ([08520b0](https://github.com/michaelinghilterra-creator/trajecktory/commit/08520b0f90aff78541ebb45b5716ea9030802335))

## [1.22.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.21.0...v1.22.0) (2026-07-22)


### Bug Fixes

* **identity:** make one canonical URL the only answer to "is this the same posting?" ([#75](https://github.com/michaelinghilterra-creator/trajecktory/issues/75)) ([7f11078](https://github.com/michaelinghilterra-creator/trajecktory/commit/7f110785dd2e290c5ecfaef54d2dfe02215e654b))


### Documentation

* **agents:** record the squash-title version trap ([#77](https://github.com/michaelinghilterra-creator/trajecktory/issues/77)) ([cb220c0](https://github.com/michaelinghilterra-creator/trajecktory/commit/cb220c0faa37edc19e9bb2ed612a9ee1073a04e3))

## [1.21.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.20.1...v1.21.0) (2026-07-22)


### Features

* **setup:** record where setup time goes, and make a poisoned config recoverable ([#73](https://github.com/michaelinghilterra-creator/trajecktory/issues/73)) ([59f7f95](https://github.com/michaelinghilterra-creator/trajecktory/commit/59f7f95967812f8de4cc33d0f29ca4b0d438f616))

## [1.20.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.20.0...v1.20.1) (2026-07-22)


### Bug Fixes

* **setup:** scroll the panel into view, case place names, capitalise paired labels ([#71](https://github.com/michaelinghilterra-creator/trajecktory/issues/71)) ([a8741ef](https://github.com/michaelinghilterra-creator/trajecktory/commit/a8741efca97f64821e17ab022bfa7afef3a23593))

## [1.20.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.19.0...v1.20.0) (2026-07-22)


### Features

* **dashboard:** keep the job posting, surface unprepped interviews, and finish the setup forms ([#69](https://github.com/michaelinghilterra-creator/trajecktory/issues/69)) ([065c65a](https://github.com/michaelinghilterra-creator/trajecktory/commit/065c65a2eb29bc7bb68ce2f289ee0566b01e7b7d))

## [1.19.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.18.0...v1.19.0) (2026-07-21)


### Features

* **dashboard:** explain the score, signpost setup, and close a leak-gate gap ([#67](https://github.com/michaelinghilterra-creator/trajecktory/issues/67)) ([ee974fa](https://github.com/michaelinghilterra-creator/trajecktory/commit/ee974fa7dcb77943d0b5d117554f53a7954a9600))

## [1.18.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.17.7...v1.18.0) (2026-07-21)


### Features

* **onboarding:** answer "so what?" on every setup step ([#65](https://github.com/michaelinghilterra-creator/trajecktory/issues/65)) ([376c3ac](https://github.com/michaelinghilterra-creator/trajecktory/commit/376c3ac14db139a81214c59a137048ded09803af))
* **onboarding:** make a new user's first run actually produce results ([#64](https://github.com/michaelinghilterra-creator/trajecktory/issues/64)) ([590c101](https://github.com/michaelinghilterra-creator/trajecktory/commit/590c101227ed569fa5751b29bfa10a36af657bb1))


### Bug Fixes

* block agent runs when the workspace is untrusted ([#62](https://github.com/michaelinghilterra-creator/trajecktory/issues/62)) ([e4ef318](https://github.com/michaelinghilterra-creator/trajecktory/commit/e4ef3185778f9c50e7230f51161a982dbba72bf9))
* **setup:** stop labelling generated search words as titles ([#66](https://github.com/michaelinghilterra-creator/trajecktory/issues/66)) ([bb0a4ed](https://github.com/michaelinghilterra-creator/trajecktory/commit/bb0a4edebc902ebd8492a0bf41d6d3d62a2d2e57))

## [1.17.7](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.17.6...v1.17.7) (2026-07-21)


### Bug Fixes

* **ci:** rename release SBOM asset to trajecktory-source-sbom.spdx.json ([#57](https://github.com/michaelinghilterra-creator/trajecktory/issues/57)) ([c6c86b0](https://github.com/michaelinghilterra-creator/trajecktory/commit/c6c86b08c9c0c933359799d51531eb12696af5eb))
* **installer:** bump bundled Git for Windows to 2.55.0(3) ([#56](https://github.com/michaelinghilterra-creator/trajecktory/issues/56)) ([09a7f7a](https://github.com/michaelinghilterra-creator/trajecktory/commit/09a7f7a32b9eba37f4e3f3c3cfe456e9a1b7a005))
* **installer:** make the bundled payload's origin fetch-only ([#54](https://github.com/michaelinghilterra-creator/trajecktory/issues/54)) ([fb9a2ca](https://github.com/michaelinghilterra-creator/trajecktory/commit/fb9a2cae366aedde001b03b770469667205513f7))
* **installer:** move bundled Node to 24.18.0 LTS off EOL 20.x ([#58](https://github.com/michaelinghilterra-creator/trajecktory/issues/58)) ([1d19b94](https://github.com/michaelinghilterra-creator/trajecktory/commit/1d19b94e30414e1c5ea0dc467ebb032ab2e97d27))

## [1.17.6](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.17.5...v1.17.6) (2026-07-21)


### Bug Fixes

* **discover:** dedupe tracked companies by name, not ATS slug alone ([#45](https://github.com/michaelinghilterra-creator/trajecktory/issues/45)) ([a489009](https://github.com/michaelinghilterra-creator/trajecktory/commit/a4890095ffcaba37abc8f1f0c21ff9b500351de4))
* **runsheet:** align documented panic-net answer key with the worked example ([#44](https://github.com/michaelinghilterra-creator/trajecktory/issues/44)) ([caebd8c](https://github.com/michaelinghilterra-creator/trajecktory/commit/caebd8c5bc32c35b2e1f0348fafe3ca71901e932))

## [1.17.5](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.17.4...v1.17.5) (2026-07-20)


### Bug Fixes

* **dashboard:** render release-note paragraphs as prose, not bullets ([#42](https://github.com/michaelinghilterra-creator/trajecktory/issues/42)) ([16c53d8](https://github.com/michaelinghilterra-creator/trajecktory/commit/16c53d8b9ee367ff841df30d7ee4e5d61b324ea0))
* **dashboard:** stop sentence-casing the brand in release notes ([#40](https://github.com/michaelinghilterra-creator/trajecktory/issues/40)) ([c87e7fa](https://github.com/michaelinghilterra-creator/trajecktory/commit/c87e7fafeebdf02d8892e1d0012c7489a3af6bae))

## [1.17.4](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.17.3...v1.17.4) (2026-07-20)


### Bug Fixes

* close interview-surface data leaks and ship mode fixes to installs ([#36](https://github.com/michaelinghilterra-creator/trajecktory/issues/36)) ([3484329](https://github.com/michaelinghilterra-creator/trajecktory/commit/348432966edeb6a92775bbdc2451627c456aa997))

## [1.17.3](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.17.2...v1.17.3) (2026-07-20)


### Bug Fixes

* keep tracker rows at 10 columns when a field contains a pipe ([e59f3cd](https://github.com/michaelinghilterra-creator/trajecktory/commit/e59f3cdea62a23c922f9020460a63f5e0c1747bd))
* read and write tracker rows through lib/tracker.mjs in the rewrite scripts ([e648227](https://github.com/michaelinghilterra-creator/trajecktory/commit/e6482276e86d230ccb119d8c2eeb814b01f08da4))

## [1.17.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.17.1...v1.17.2) (2026-07-20)


### Bug Fixes

* **dashboard:** show written release notes in the update banner too ([c905d13](https://github.com/michaelinghilterra-creator/trajecktory/commit/c905d133e17e144e1f73683c1065d3e9c60a96ea))

## [1.17.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.17.0...v1.17.1) (2026-07-20)


### Bug Fixes

* **dashboard:** show written release notes in the Change Log, not commit subjects ([36f14c8](https://github.com/michaelinghilterra-creator/trajecktory/commit/36f14c8dda7b1a70f523fb693720f92ea6504eb4))

## [1.17.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.16.2...v1.17.0) (2026-07-20)


### Features

* **dashboard:** record real status-change dates and unify metric definitions ([8500c15](https://github.com/michaelinghilterra-creator/trajecktory/commit/8500c1509165d3b8c082fe6408fc4a09f5b76edc))
* **verify-no-pii:** flag a tracker company named beside an outreach verb ([bacbf2c](https://github.com/michaelinghilterra-creator/trajecktory/commit/bacbf2cba409c0b5691dfe44ca39e597aaad3d37))


### Bug Fixes

* archive-ghosted wrote every status event twice ([8500c15](https://github.com/michaelinghilterra-creator/trajecktory/commit/8500c1509165d3b8c082fe6408fc4a09f5b76edc))

## [1.16.2](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.16.1...v1.16.2) (2026-07-20)


### Bug Fixes

* **linkedin-ssi:** bound the CSV import loop ([fd84ea0](https://github.com/michaelinghilterra-creator/trajecktory/commit/fd84ea0978e284fec620f95e58159f1bb248318f))
* **linkedin-ssi:** stop inventing a score, and make the tab possible to populate ([e98c43b](https://github.com/michaelinghilterra-creator/trajecktory/commit/e98c43b7842d6329c8fca94a3b60d21d187398b3))
* **linkedin-ssi:** stop inventing a score, and make the tab possible to populate ([360de8d](https://github.com/michaelinghilterra-creator/trajecktory/commit/360de8d36e50ebe4cf292be4173b3dd70a9849b7))
* **recruiters:** make the two dead controls on the landing views work ([9095907](https://github.com/michaelinghilterra-creator/trajecktory/commit/9095907638bc34a9b895bdc5c344c0727e64fabd))
* **recruiters:** make the two dead controls on the landing views work ([d3caf26](https://github.com/michaelinghilterra-creator/trajecktory/commit/d3caf2650ec8fa5aabc4ce79ce867933d0152149))
* **target-talent:** remove the Reconcile Undo that never undid anything ([b450c63](https://github.com/michaelinghilterra-creator/trajecktory/commit/b450c6346bd6b73ed21aad07aca286a8cf9ee813))
* **target-talent:** remove the Reconcile Undo that never undid anything ([dfb3325](https://github.com/michaelinghilterra-creator/trajecktory/commit/dfb3325708e65eaf808659f0cfcc4cb95065093b))

## [1.16.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.16.0...v1.16.1) (2026-07-19)


### Bug Fixes

* **security:** pass git arguments as argv, not interpolated into a shell ([0f82392](https://github.com/michaelinghilterra-creator/trajecktory/commit/0f8239208109412275bec2e5b25ae5aad886c13f))

## [1.16.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.15.1...v1.16.0) (2026-07-19)


### Features

* **interview:** sectioned prep view, offline printing, and company documents ([10b43b6](https://github.com/michaelinghilterra-creator/trajecktory/commit/10b43b69614a587d05799d4f22d3ca50ee50f392))
* **security:** add a pre-commit hook gating staged file content ([58b2661](https://github.com/michaelinghilterra-creator/trajecktory/commit/58b26619f8aa3a7d1318619732b621b57cf66572))


### Bug Fixes

* **deps:** upgrade adm-zip to 0.6.0 to clear GHSA-xcpc-8h2w-3j85 ([189cf35](https://github.com/michaelinghilterra-creator/trajecktory/commit/189cf35c6afcd445d5dc79d8a408b9066e9e6c16))
* **lint:** attach cause to the run-sheet frontmatter error ([f2f641a](https://github.com/michaelinghilterra-creator/trajecktory/commit/f2f641adbb8e15f69dce9706abf05ea35b565cce))
* **privacy:** use invented content in shipped examples, not a scrubbed real one ([d342c6b](https://github.com/michaelinghilterra-creator/trajecktory/commit/d342c6b0bbd75ddd07af42a5f0a6e14ca68bb267))
* **runsheet:** parse CRLF frontmatter, and pin run sheets to LF ([f990769](https://github.com/michaelinghilterra-creator/trajecktory/commit/f9907692c9ed529a9b1491b5a5dc1f8e77368bc6))
* **verify:** check the shipped run-sheet example, not just user boards ([f03bf95](https://github.com/michaelinghilterra-creator/trajecktory/commit/f03bf956d7b38552404cdc491b4c004ae328352a))

## [1.15.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.14.1...v1.15.0) (2026-07-17)


### Features

* maintenance and hardening release: strengthened the personal-data ship gate (now covers commit messages, CV content, profile values, and report-path correspondence, with a derivation-health self-check), and the self-update now removes stale content-matched files from existing installs. Update recommended for all installs.

## [1.14.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.14.0...v1.14.1) (2026-07-16)


### Bug Fixes

* **discover:** make writePortals line-ending tolerant; ship discovery scripts in self-update ([9756566](https://github.com/michaelinghilterra-creator/trajecktory/commit/9756566d9211a195da44d88d84ee5f4aef480bbb))
* **gate:** resolve Workday job liveness via CXS API instead of Playwright ([8ec7522](https://github.com/michaelinghilterra-creator/trajecktory/commit/8ec7522c670e4be9e1fd73faa7d84d2f4a028b15))
* **merge:** tighten role match and dedup additions within a batch ([654c076](https://github.com/michaelinghilterra-creator/trajecktory/commit/654c0760af987f595187827c93631b27f7dc13de))
* **scan:** fold spelled-out 'Vice President' into 'vp' in title normalization ([c5bfe38](https://github.com/michaelinghilterra-creator/trajecktory/commit/c5bfe389be1662b4b2a158bcbb8737faf977cc69))
* **scan:** preserve gh_jid job id in normalizeUrl dedup key ([2759b87](https://github.com/michaelinghilterra-creator/trajecktory/commit/2759b87fdea60d09bf12ac493b9fe8ee9ab3d588))
* **scan:** treat city-less location strings as unknown, not blocked ([8c6a00c](https://github.com/michaelinghilterra-creator/trajecktory/commit/8c6a00ccb45096670d635e14dea5141244346dc0))

## [1.14.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.13.0...v1.14.0) (2026-07-14)


### Features

* **build:** gate installer payload on interview-prep layout ([d8157d8](https://github.com/michaelinghilterra-creator/trajecktory/commit/d8157d8724777fbf2a97d30cc8e3ec11f9a53b7e))
* **interview-prep:** add organize-interview-prep.mjs backstop ([41ddf48](https://github.com/michaelinghilterra-creator/trajecktory/commit/41ddf485fcb7a3002049c4e3c7cebe00de3d9a20))
* **interview-prep:** file cheat sheets into per-company subfolders ([ad30cb0](https://github.com/michaelinghilterra-creator/trajecktory/commit/ad30cb0fedc7742c1381cddc1736d8956280ff7a))


### Bug Fixes

* **dashboard:** write cadence log entries into a fresh object literal ([20dbb7d](https://github.com/michaelinghilterra-creator/trajecktory/commit/20dbb7d6b66679f141fea6f45e7e6c77aa1f61ec))

## [1.13.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.12.0...v1.13.0) (2026-07-13)


### Features

* **dashboard:** add Today tab for daily cadence, pomodoro, and to-dos ([a883a50](https://github.com/michaelinghilterra-creator/trajecktory/commit/a883a5079731e55271a8e0cbb746e6a50e522cc3))
* **dashboard:** two-column Today with editable to-dos and notes previews ([ee76357](https://github.com/michaelinghilterra-creator/trajecktory/commit/ee76357440d37bc191555d1879f89e7270a4800f))


### Bug Fixes

* **dashboard:** guard cadence taskId and de-taint the pitch system prompt ([391e01c](https://github.com/michaelinghilterra-creator/trajecktory/commit/391e01c44edf4d6cb1e6307b89cc071774594f3b))
* **dashboard:** honest billing display; never route triage/scan to API key ([db9243d](https://github.com/michaelinghilterra-creator/trajecktory/commit/db9243db1bbb7589ef2788df3831c232db396f5b))
* **next-jd:** scan the merged tracker-additions archive for the id floor ([e056666](https://github.com/michaelinghilterra-creator/trajecktory/commit/e056666f4b114d26697ea3bc3cb12119fdadcc0a))
* persist triage card dismissals server-side ([3b2f450](https://github.com/michaelinghilterra-creator/trajecktory/commit/3b2f45082647a06c3dfef6c3db3eb3a0b12d6c00))

## [1.12.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.11.0...v1.12.0) (2026-07-06)


### Features

* **dashboard:** decouple cover letter into its own button; rename Manual Apply to Tailor CV ([c1114aa](https://github.com/michaelinghilterra-creator/trajecktory/commit/c1114aad158b29cef3d3aba5e24048a541d3d68b))

## [1.11.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.10.1...v1.11.0) (2026-07-06)


### Features

* **dashboard:** add dim slate theme ([aa9885e](https://github.com/michaelinghilterra-creator/trajecktory/commit/aa9885eb46aeba282cadf76358073eeb0c528d0d))
* **dashboard:** per-section model selection with cost estimates ([d54ea62](https://github.com/michaelinghilterra-creator/trajecktory/commit/d54ea6249a72c512b3d3ad4da534c8136fe50237))
* **dashboard:** plan/key billing toggle; retire deep-mode checkbox ([29ec719](https://github.com/michaelinghilterra-creator/trajecktory/commit/29ec719966f83ec47d9eac19b4fa9cf16fbe2f66))


### Bug Fixes

* **dashboard:** show all releases in the Change Log with clean, trimmed notes ([5621b02](https://github.com/michaelinghilterra-creator/trajecktory/commit/5621b0253421f7748630cf8b9cf63ee515da3a03))
* **dashboard:** sparkline window 75-&gt;60 days ([61e4f23](https://github.com/michaelinghilterra-creator/trajecktory/commit/61e4f236b4a2d31271dfaffcd027a9487228ed3b))
* **dashboard:** surface interrupted agent runs instead of a frozen spinner ([1401c3b](https://github.com/michaelinghilterra-creator/trajecktory/commit/1401c3b733ca8c807c06ac32399e243a6f9719c6))
* **dashboard:** trim Overview activity sparkline to 75 days ([1c4fb38](https://github.com/michaelinghilterra-creator/trajecktory/commit/1c4fb38d90eaec5e3736e639ee649bdbcd56f150))

## [1.10.1](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.10.0...v1.10.1) (2026-07-02)


### Bug Fixes

* **dashboard:** migrate to Express 5 (named SPA wildcard route) ([51b9150](https://github.com/michaelinghilterra-creator/trajecktory/commit/51b9150c974c19a5aa06be3b4bef8652b7be19f0))
* **dashboard:** upgrade to React 19 (bundle vendored React via esbuild, drop UMD) ([6ebf4a9](https://github.com/michaelinghilterra-creator/trajecktory/commit/6ebf4a9f2e0420db271aae6a0ab43ffa2b3a29b3))
* resolve CodeQL correctness findings (incomplete sanitization + double escaping) ([8fe9dd9](https://github.com/michaelinghilterra-creator/trajecktory/commit/8fe9dd9a2f8b595edc30bb62dd5a09262990c59b))

## [1.10.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.9.0...v1.10.0) (2026-07-02)


### Features

* **update:** verify SSH-signed release tags before self-updating (opt-in) ([9b4a4b4](https://github.com/michaelinghilterra-creator/trajecktory/commit/9b4a4b44404bcad5d176102aa2efb7a6d0820439))


### Bug Fixes

* **deps:** bump js-yaml to 4.3.0 to resolve quadratic-DoS advisory ([f63306b](https://github.com/michaelinghilterra-creator/trajecktory/commit/f63306b85ea11fab26a12950589b9569f1b7e246))

## [1.9.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.8.0...v1.9.0) (2026-07-02)


### Features

* **dashboard:** widen activity sparkline to 90 days, drop sidebar streak and stats ([c4036ec](https://github.com/michaelinghilterra-creator/trajecktory/commit/c4036ecc14e80f0cf096501984cb668f478949bd))
* **update:** tokenless self-healing self-update for the public repo ([d63cdda](https://github.com/michaelinghilterra-creator/trajecktory/commit/d63cdda87538177cb730c95c606a57eea96948ef))


### Bug Fixes

* **dashboard:** advance Evaluate meter as reports land, clamped to batch size ([df17611](https://github.com/michaelinghilterra-creator/trajecktory/commit/df176119a8694cfd5626416f919d2283ccdb9227))
* **merge-tracker:** make self-sourced source enforcement symmetric ([d4fb37b](https://github.com/michaelinghilterra-creator/trajecktory/commit/d4fb37b7ec8ce2689aea22f78db5f8f24227dfcb))
* **security:** allow-list agent model and sanitize report link hrefs ([cca0970](https://github.com/michaelinghilterra-creator/trajecktory/commit/cca09704553cea9d8577922c7093a0e0875162ba))

## [1.8.0](https://github.com/michaelinghilterra-creator/trajecktory/compare/v1.7.32...v1.8.0) (2026-06-30)


### Features

* 60-day activity sparkline and slimmer analytics layout ([2c7bb60](https://github.com/michaelinghilterra-creator/trajecktory/commit/2c7bb60d768fa03bb6b5aae0fa51ba1634bf564e))
* add CSV Template and Import to Recruiters with a shared importer ([eaba6fb](https://github.com/michaelinghilterra-creator/trajecktory/commit/eaba6fbdb50d80bd9cc2e06e9d5af03a8bd3889b))
* add phone and company URL to TA Outreach import and drawer ([8f7e1f6](https://github.com/michaelinghilterra-creator/trajecktory/commit/8f7e1f6e50aa9d762bdc69d39fb49d0f9c41bd79))
* drop Triage from the API-key workflow ([d37fd3c](https://github.com/michaelinghilterra-creator/trajecktory/commit/d37fd3cce3373910419ea44e0ba021994a2eb4e6))
* hide the Triage results panel on the API-key workflow ([3484d99](https://github.com/michaelinghilterra-creator/trajecktory/commit/3484d990c14c67555bcc7e1d42f79b0e9383fd49))
* restructure Setup into sub-tabs with a Tell Me About Yourself pitch builder ([626c5b1](https://github.com/michaelinghilterra-creator/trajecktory/commit/626c5b194eb47a9bf4839e21dcd9243ffdba02b3))
* split Insights into Overview / What's working / What's not / Recommended moves sub-tabs ([d2ada79](https://github.com/michaelinghilterra-creator/trajecktory/commit/d2ada79e8540757ad5d49a2567574e6d49b3aabe))
* split the workflow sidebar into Claude-plan and API-key variants ([711c145](https://github.com/michaelinghilterra-creator/trajecktory/commit/711c1454c26049bb3c5c73b3d2814f7cd53e531a))


### Bug Fixes

* open the Pipeline drawer from Insights citations and command palette ([4bcc27d](https://github.com/michaelinghilterra-creator/trajecktory/commit/4bcc27dc1b213bb0dc59bce987a9265d1dd5e102))
* remove hardcoded absolute path from onboarding resize-shots script ([26f7f8b](https://github.com/michaelinghilterra-creator/trajecktory/commit/26f7f8b33064257ba8a31259f216bd35727883de))
* ship next-jd.mjs via auto-update + make merge-tracker crash-proof without it ([973b873](https://github.com/michaelinghilterra-creator/trajecktory/commit/973b8736763ae86e46a017dfd5b67f039d78cd67))

## [1.7.32] - 2026-06-29

### Fixed
- Job postings are now labeled correctly by how they were found. A role discovered by a scan can no longer be mislabeled as "self-sourced," and anything you paste yourself (in the dashboard or in Claude) stays marked self-sourced. The label is now set deterministically at merge time instead of being guessed during evaluation.

## [1.7.31] - 2026-06-29

### Fixed
- The dashboard is now crash-resistant. A transient error in a single request (for example, a file read that lands while a scan, merge, or update is rewriting data underneath it) can no longer take the whole dashboard down. it logs the problem and keeps running.

### Changed
- JD numbers are never reused. Report files and tracker entries now draw from a single persistent counter, so a number always points to one posting and the report number matches the tracker id. Previously, numbers could repeat after old reports were cleaned up, which made the pipeline confusing.

## [1.7.30] - 2026-06-29

### Changed
- AI writing features (outreach and follow-up emails, cover letters, CV tailoring, the Insights summary, and TA contact discovery) now run on your Claude plan by default and no longer require an Anthropic API key. If a key is set, it is used as a faster path.

## [1.7.29] - 2026-06-28

### Changed
- Version bump to validate the first-launch self-update (no functional changes from 1.7.28).

## [1.7.28] - 2026-06-28

### Fixed
- The update banner now appears on the very first launch after install. The updater locates Git for Windows via the registry (and common install paths), so it no longer depends on git having propagated onto the PATH yet.

## [1.7.27] - 2026-06-28

### Changed
- Version bump to validate the one-click self-update end to end (no functional changes from 1.7.26).

## [1.7.26] - 2026-06-28

### Fixed
- Updates are now genuinely one-click: after "Update now" the dashboard restarts itself and reloads, with no manual server restarts. A fresh install also shows the update banner on first launch (the bundled git is found immediately, instead of only after a restart).

## [1.7.25] - 2026-06-28

### Added
- The sidebar now shows the running version number (e.g. v1.7.25) instead of a static label, so you can confirm at a glance which version you are on after an update.

## [1.7.24] - 2026-06-28

### Added
- One-click in-app updates. The dashboard now checks for a newer version on launch and shows an "Update available" banner with the changelog and an "Update now" button. Updates pull system files only, so your CV, profile, tracker, and reports are never touched, and rollback stays available.

## [Unreleased]

Hardening pass from the repo audit (see `AUDIT.md`). Not yet versioned.

### Security
- Dashboard binds to `127.0.0.1` by default and requires a per-session token (SameSite cookie, or `x-tjk-token` header) on state-changing requests; CORS scoped to localhost; added `dashboard-web/.env.example`.

### Added
- Single canonical `applications.md` parser (`lib/tracker.mjs`) shared by every script and the dashboard.
- Slash command renamed to `/trajecktory` (Claude skill + Gemini commands); the legacy `/career-ops` command was retired.
- ESLint gate, committed lockfiles with `npm ci`, dashboard-web build, and unit tests for the core ingest/merge logic, all wired into CI.

### Fixed
- `Closed` and `Not a Fit` no longer inflate analytics conversion-rate denominators.
- `analyze-patterns.mjs` read the wrong tracker column (the Resume cell), so archetype enrichment was dead; it now reads the report link correctly.
- Scanner dedup key (`normalizeUrl`) now strips the query string before the `/application` segment, so a `.../application?utm=...` URL dedupes against the clean posting instead of being re-added.

### Changed
- Removed the legacy Go dashboard; `dashboard-web` is the single dashboard.
- Removed the standalone Gemini API evaluator (`gemini-eval.mjs`) and the `@google/generative-ai` dependency; Claude is the single LLM backend. Gemini CLI support (running trajecktory inside Gemini CLI) is unaffected.
- Rebranded to lowercase `trajecktory` across docs and UI.
- Fixed pervasive doc drift: eval format (A-F scoring + Block G), docx-first CV flow, dead links, and the AGENTS.md schema (10-column tracker, 10 canonical states).

## [1.7.0] - 2026-05-08

Synced to upstream career-ops v1.7.0 via `update-system.mjs` (this bundles the
upstream 1.6.0 and 1.7.0 releases). These versions were not cut from this repo,
so their detailed notes live in the upstream project's releases:
https://github.com/santifer/career-ops/releases

## [1.5.0](https://github.com/santifer/career-ops/compare/v1.4.0...v1.5.0) (2026-04-14)


### Features

* add --min-score flag to batch runner ([#249](https://github.com/santifer/career-ops/issues/249)) ([cb0c7f7](https://github.com/santifer/career-ops/commit/cb0c7f7d7d3b9f3f1c3dc75ccac0a08d2737c01e))
* add {{PHONE}} placeholder to CV template ([#287](https://github.com/santifer/career-ops/issues/287)) ([e71595f](https://github.com/santifer/career-ops/commit/e71595f8ba134971ecf1cc3c3420d9caf21eed43))
* **dashboard:** add manual refresh shortcut ([#246](https://github.com/santifer/career-ops/issues/246)) ([4b5093a](https://github.com/santifer/career-ops/commit/4b5093a8ef1733c449ec0821f722f996625fcb84))


### Bug Fixes

* add stopword filtering and overlap ratio to roleMatch ([#248](https://github.com/santifer/career-ops/issues/248)) ([4da772d](https://github.com/santifer/career-ops/commit/4da772d3a4996bc9ecbe2d384d1e9d2ed75b9819))
* **dashboard:** show dates in pipeline list ([#298](https://github.com/santifer/career-ops/issues/298)) ([e5e2a6c](https://github.com/santifer/career-ops/commit/e5e2a6cffe9a5b9f3cec862df25410d02ecc9aa4))
* ensure data/ and output/ dirs exist before writing in scripts ([#261](https://github.com/santifer/career-ops/issues/261)) ([4b834f6](https://github.com/santifer/career-ops/commit/4b834f6f7f8f1b647a6bf76e43b017dcbe9cd52f))
* remove wellfound, lever and remotefront from portals.example.yml ([#286](https://github.com/santifer/career-ops/issues/286)) ([ecd013c](https://github.com/santifer/career-ops/commit/ecd013cc6f59e3a1a8ef77d34e7abc15e8075ed3))

## [1.4.0](https://github.com/santifer/career-ops/compare/v1.3.0...v1.4.0) (2026-04-13)


### Features

* add GitHub Actions CI + auto-labeler + welcome bot + /run skill ([2ddf22a](https://github.com/santifer/career-ops/commit/2ddf22a6a2731b38bcaed5786c4855c4ab9fe722))
* **dashboard:** add Catppuccin Latte light theme with auto-detection ([ff686c8](https://github.com/santifer/career-ops/commit/ff686c8af97a7bf93565fe8eeac677f998cc9ece))
* **dashboard:** add progress analytics screen ([623c837](https://github.com/santifer/career-ops/commit/623c837bf3155fd5b7413554240071d40585dd7e))
* **dashboard:** add vim motions to pipeline screen ([#262](https://github.com/santifer/career-ops/issues/262)) ([d149e54](https://github.com/santifer/career-ops/commit/d149e541402db0c88161a71c73899cd1836a1b2d))
* **dashboard:** aligned tables and markdown syntax rendering in viewer ([dbd1d3f](https://github.com/santifer/career-ops/commit/dbd1d3f7177358d0384d6e661d1b0dfc1f60bd4e))


### Bug Fixes

* **ci:** use pull_request_target for labeler on fork PRs ([#260](https://github.com/santifer/career-ops/issues/260)) ([2ecf572](https://github.com/santifer/career-ops/commit/2ecf57206c2eb6e35e2a843d6b8365f7a04c53d6))
* correct _shared.md → _profile.md reference in CUSTOMIZATION.md (closes [#137](https://github.com/santifer/career-ops/issues/137)) ([a91e264](https://github.com/santifer/career-ops/commit/a91e264b6ea047a76d8c033aa564fe01b8f9c1d9))
* replace grep -P with POSIX-compatible grep in batch-runner.sh ([637b39e](https://github.com/santifer/career-ops/commit/637b39e383d1174c8287f42e9534e9e3cdfabb19))
* test-all.mjs scans only git-tracked files, avoids false positives ([47c9f98](https://github.com/santifer/career-ops/commit/47c9f984d8ddc70974f15c99b081667b73f1bb9a))
* use execFileSync to prevent shell injection in test-all.mjs ([c99d5a6](https://github.com/santifer/career-ops/commit/c99d5a6526f923b56c3790b79b0349f402fa00e2))
