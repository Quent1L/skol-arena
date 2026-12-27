# Changelog

## [2.9.1](https://github.com/Quent1L/skol-arena/compare/2.9.0...2.9.1) (2026-12-27)

### 🐛 Bug Fixes

* **ranked:** scope the running season check to the organization ([3e75ed3](https://github.com/Quent1L/skol-arena/commit/3e75ed34c145346387d5afcc2cf661cda6e55ead))

## [2.9.0](https://github.com/Quent1L/skol-arena/compare/2.8.1...2.9.0) (2026-12-27)

### ✨ New Features

* **admin:** fit the user list on screen and freeze table actions ([da2d4a7](https://github.com/Quent1L/skol-arena/commit/da2d4a7a1ed38931bfc8af16798983f1bc2a9604))
* **auth:** accept login=native on the sign-up link ([7e965b4](https://github.com/Quent1L/skol-arena/commit/7e965b402740a584274e16064198cbe264463ff0))
* **organizations:** select every user at once when adding members ([38065c1](https://github.com/Quent1L/skol-arena/commit/38065c1ecfabf335f04acb45d45b95440bfeb6bf))
* **tournaments:** let owners choose co-admins and open the admin area to them ([d48534d](https://github.com/Quent1L/skol-arena/commit/d48534d38eaf8183d8143f02b134d4a3afe2dc85))

### 🐛 Bug Fixes

* **auth:** let the native bypass reach sign-up ([fd244ab](https://github.com/Quent1L/skol-arena/commit/fd244abcd72fdff3d621266c009bbaf0e2873a5b))
* **players:** hide players of organizations the viewer cannot access ([bff3a78](https://github.com/Quent1L/skol-arena/commit/bff3a78709c9d224492d694da76eeb169d45d35f))
* **ranked:** show the edit button on finished seasons ([a0a2eeb](https://github.com/Quent1L/skol-arena/commit/a0a2eeb0cda4269be63da0ba90dc4b40753414fe))
* **tournaments:** apply the organization chosen at creation ([b1a8bc5](https://github.com/Quent1L/skol-arena/commit/b1a8bc55c58403c1c2cfe01d0da9c7d43b22cbc9))
* **tournaments:** keep the game rules chosen at creation ([a13c5fe](https://github.com/Quent1L/skol-arena/commit/a13c5fe7ba019952eef8fb975c021d23e0481ac8))

### 🎨 Style

* **admin:** drop the frozen column line on phones ([aecc4e7](https://github.com/Quent1L/skol-arena/commit/aecc4e715f52ca50cb975ecb97d174b203cfa183))

### 📝 Documentation

* **release-notes:** condense the notes of the next release ([a3f08cf](https://github.com/Quent1L/skol-arena/commit/a3f08cfe19232e4f80235b061a3e959b111746f7))

## [2.8.1](https://github.com/Quent1L/skol-arena/compare/2.8.0...2.8.1) (2026-12-14)

### 🐛 Bug Fixes

* **nav:** stop the bottom bar stuttering and flashing on scroll ([b14f603](https://github.com/Quent1L/skol-arena/commit/b14f603bce8bc4dc89bf537a90b03b95bd1c3e66))

## [2.8.0](https://github.com/Quent1L/skol-arena/compare/2.7.0...2.8.0) (2026-12-14)

### ✨ New Features

* **nav:** stop the glass bar flashing and split its settings ([3a98ed2](https://github.com/Quent1L/skol-arena/commit/3a98ed253eb4cd3dc4e9774fdf169deabaf278aa))

### 🐛 Bug Fixes

* **match:** show which player is the MVP on match cards ([395a4f8](https://github.com/Quent1L/skol-arena/commit/395a4f83e029f4fa342168fb634f0491d0b7f998))

## [2.7.0](https://github.com/Quent1L/skol-arena/compare/2.6.1...2.7.0) (2026-12-14)

### ✨ New Features

* **bracket:** browse the bracket round by round ([767fdd3](https://github.com/Quent1L/skol-arena/commit/767fdd3bfd08c449e1d3765f65f44840e2f773a9))
* **bracket:** show the player's round or elimination on the home page ([fb83647](https://github.com/Quent1L/skol-arena/commit/fb836475aee199af28c590cdea43d57153cb3f0c))
* **challenge:** let admins set up challenges and clear read notifications ([1558eb7](https://github.com/Quent1L/skol-arena/commit/1558eb77fe07bea57a02929a1c54c7bebea8aaa5))
* **challenge:** put my challenges first and let a match leave its window ([0175fa7](https://github.com/Quent1L/skol-arena/commit/0175fa74d934bd9ad5a22ea6e7a0af480ab6f82d))
* **challenges:** challenge lifecycle API ([360af3d](https://github.com/Quent1L/skol-arena/commit/360af3d610800d90f1ce3d01ae656822255cdd54))
* **challenges:** challenge pages, match cards and profile actions ([875f7d8](https://github.com/Quent1L/skol-arena/commit/875f7d87e2162a0fdee57b814bac1cbc9ddce411))
* **challenges:** challenge screens ([70cf250](https://github.com/Quent1L/skol-arena/commit/70cf25068ead1e842f1452eeb38dfd771c444256))
* **challenge:** scroll through finished challenges and link players to their profile ([501f0d8](https://github.com/Quent1L/skol-arena/commit/501f0d843f0bdcb58dc6dfe4c34b5bd2b00b1601))
* **challenges:** freeze the terms when the challenge is sent ([37f9d57](https://github.com/Quent1L/skol-arena/commit/37f9d579280a65001b262f8e69c9e437599cad32))
* **challenge:** show who is available from the player selection ([857766f](https://github.com/Quent1L/skol-arena/commit/857766f340b33797975a9aa1920c5405bb3ed5a1))
* **challenges:** launch a challenge from the list, record its matches ([e4c3e69](https://github.com/Quent1L/skol-arena/commit/e4c3e6951c02f395915fb11b59f9ee6fa3a3d928))
* **challenges:** link matches to a challenge, restore cancelled matches ([52b14b8](https://github.com/Quent1L/skol-arena/commit/52b14b857198d4436bc008e17912d5d341259c47))
* **challenges:** rules-engine facts, restore button, e2e and release notes ([6492303](https://github.com/Quent1L/skol-arena/commit/649230352d94bbfea98bf311112e442de18f9ce1))
* **challenges:** season settings and data model ([a80754b](https://github.com/Quent1L/skol-arena/commit/a80754b338d7ee0d01985140620463daa194b622))
* **challenges:** settle challenges in the MMR replay ([dab4d8f](https://github.com/Quent1L/skol-arena/commit/dab4d8f28a2ec24d6b6dcc40d514a004a3fcd14d))
* **challenges:** show the stake and the shield in the MMR animation ([15def0c](https://github.com/Quent1L/skol-arena/commit/15def0c194d1d28c52d99bd6f7fe7d8bba03a679))
* **challenges:** stake pricing and shield settlement ([677be5f](https://github.com/Quent1L/skol-arena/commit/677be5f0905dafdc16d1c538b16aef88297f7278))
* **demo:** add a kart racing ranked season with N-way races ([63e2acb](https://github.com/Quent1L/skol-arena/commit/63e2acb5c0dd884de67e5199a663e81e997f2190))
* **demo:** add challenges to the pool ranked season ([b77437e](https://github.com/Quent1L/skol-arena/commit/b77437e6cf75e4c6db3b5066473745e67c364c56))
* **demo:** fanny outcome for pool, x5 MMR ([c230e12](https://github.com/Quent1L/skol-arena/commit/c230e12335659fafdb1fb18e117f0e9f6d1a834d))
* **home:** hide the mode filter when there is a single mode ([30d4861](https://github.com/Quent1L/skol-arena/commit/30d48618936b9ee79d3cb9bb435418e9c946a144))
* **home:** keep the greeting on one line ([becf42d](https://github.com/Quent1L/skol-arena/commit/becf42db1b54daac13e696f7464553c8daef2513))
* **matches:** accept your results from the home screen ([bcaf1c7](https://github.com/Quent1L/skol-arena/commit/bcaf1c7336f00414b7559f9d09f4b1bb144a976e))
* **matches:** create, report and correct N-way matches ([1027baa](https://github.com/Quent1L/skol-arena/commit/1027baaec5a092940db9fe7e9434a3430e28163a))
* **matches:** keep the answer to a result in thumb reach ([71defde](https://github.com/Quent1L/skol-arena/commit/71defde3adecf5719be66af9aa4d6e6d6171b615))
* **matches:** pick N sides and rank them when entering a match ([9a13c09](https://github.com/Quent1L/skol-arena/commit/9a13c09f34fbe61230f2c8d6907a2ff8b3f881ac))
* **matches:** say how a match ended when your answer settles it ([5c4493b](https://github.com/Quent1L/skol-arena/commit/5c4493bd779ef71ac1138005417ed5fa86d6dc41))
* **matches:** shorten the format of matches with four sides or more ([5f40541](https://github.com/Quent1L/skol-arena/commit/5f40541438801d06be5572b60adb6c34eebaa131))
* **matches:** show N-way results as a ranking ([926afea](https://github.com/Quent1L/skol-arena/commit/926afead94d5d990c80865095383371a793a0d85))
* **matches:** state the N-way format when picking players ([e0269ef](https://github.com/Quent1L/skol-arena/commit/e0269ef9ba900c49164e254979d42ed418f48bf6))
* **matches:** take the winner from the score when reporting ([33d7a4f](https://github.com/Quent1L/skol-arena/commit/33d7a4f9e84eab3f22d97f6c1cd8de051bafbbdc))
* **match:** fill in the first day when the tournament has not started ([b61f45f](https://github.com/Quent1L/skol-arena/commit/b61f45fd433f677875faba9fce0d8348bb8ee2f0))
* **match:** make the result of a scheduled match easy to enter ([4e12ce3](https://github.com/Quent1L/skol-arena/commit/4e12ce335f92f08f672ba3611423eab28c33103c))
* **ranked:** compute MMR for N-way matches ([d6f8de8](https://github.com/Quent1L/skol-arena/commit/d6f8de8bcc637036e0a10ee555d0607c183c7662))
* **ranked:** count the rating gain up in the reveal ([c5da4b1](https://github.com/Quent1L/skol-arena/commit/c5da4b18572170f66fb9d3982b3891435d645189))
* **ranked:** explain the MMR of N-way matches in the settings tab ([b601857](https://github.com/Quent1L/skol-arena/commit/b6018576a0e6fea50192a7f4836727ad0cbcbfa8))
* **ranked:** home card leads with the tier, place as on the leaderboard ([b7712c0](https://github.com/Quent1L/skol-arena/commit/b7712c0a778cd65479960bba1bfb1c6ab64df4f9))
* **ranked:** open the MMR reveal as soon as a match is saved ([8d56d37](https://github.com/Quent1L/skol-arena/commit/8d56d3717e05ae714991d6ab7d966851a64f6c01))
* **settings:** adjust or turn off the glass effect of the bottom nav ([9751787](https://github.com/Quent1L/skol-arena/commit/9751787de1a1808dcb9213b8acd726970c0d6854))
* **standings:** rank N-way matches in standings and stats ([5cc3ba3](https://github.com/Quent1L/skol-arena/commit/5cc3ba349012289cf0fc53c6ed06b8e66155e920))
* **standings:** show the team's place on the home page and drop Live once over ([7a7f942](https://github.com/Quent1L/skol-arena/commit/7a7f9426fac2708cb08a3e8e9f9265dd3ea30727))
* **stats:** count N-way matches as their own format in the win rate per format ([0c4c450](https://github.com/Quent1L/skol-arena/commit/0c4c4508f7b86a58df8de7004b75d694ff07e965))
* **stats:** group the record and the streaks on player profiles ([56e9a18](https://github.com/Quent1L/skol-arena/commit/56e9a18a8c2ec720b97b2f36b913b92ded0cc4d8))
* **stats:** rate matches of several sides on the opponents beaten ([a8e683f](https://github.com/Quent1L/skol-arena/commit/a8e683fc4115d8826a1720245a8fcaec5532e3e5))
* **tournaments:** answer challenges from the home screen ([23cea9f](https://github.com/Quent1L/skol-arena/commit/23cea9f6045eed7ab04b683f5b17c26ed80d3801))
* **tournaments:** say where the player is on phone screens ([89a2b97](https://github.com/Quent1L/skol-arena/commit/89a2b975e676a18b333d0f9d6b71cba374093c03))
* **tournaments:** show the player's place in big on their home cards ([7da7344](https://github.com/Quent1L/skol-arena/commit/7da7344834f9481ee021cf1c1d244242add411d6))
* **tournaments:** show the player's place on their home cards ([b188f08](https://github.com/Quent1L/skol-arena/commit/b188f08e474df7c0027e75d32f060f827a9a43f6))
* **ui:** animate ranking moves and carry the tournament title ([06068b0](https://github.com/Quent1L/skol-arena/commit/06068b0138257d4fb901023ec86335a15d388253))
* **ui:** slide to confirm player actions instead of a dialog ([c0ab9fb](https://github.com/Quent1L/skol-arena/commit/c0ab9fb9f8ed21fab352a3149c0d0af0adac1aa2))
* **ui:** use plainer words and unambiguous dates ([52fee20](https://github.com/Quent1L/skol-arena/commit/52fee20c05e1974c4b93288e442dc2cae31ef1a2))
* **ui:** vibrate on slide-to-confirm ([34f3ef9](https://github.com/Quent1L/skol-arena/commit/34f3ef941d4b4f783dec1aa6f64e43de0399f7fa))

### 🐛 Bug Fixes

* **auth:** drop everything held in memory on logout ([191fa10](https://github.com/Quent1L/skol-arena/commit/191fa10aaa320e6cf5bed44d56f3d696d611f9c2))
* **bracket:** return the generated bracket and keep match dates in range ([b70a689](https://github.com/Quent1L/skol-arena/commit/b70a68978dd301345d02784fc4fadebca4c344ed))
* **challenges:** address the code review of the challenge feature ([c49e5a3](https://github.com/Quent1L/skol-arena/commit/c49e5a365a0363a797599ee092a552c21d6b0ee3))
* **challenges:** never lapse a challenge answered during the sweep ([40d26ad](https://github.com/Quent1L/skol-arena/commit/40d26ad43a3c6f5b403428998a9edf064e3e2f08))
* **home:** stop clipping the tier name on ranked cards ([f6a0127](https://github.com/Quent1L/skol-arena/commit/f6a0127125e97f2e5d6300e612f50da6eacc319a))
* **matches:** describe the majority rule of strict validation ([2f6c31d](https://github.com/Quent1L/skol-arena/commit/2f6c31d03ce9fb4ade415c0f6d515c67d4262a84))
* **matches:** keep the line-up changed when editing a match ([23aeb74](https://github.com/Quent1L/skol-arena/commit/23aeb74cca61af91aa4152d10a0077f57932b736))
* **matches:** never pick the winner from the score ([8b69dad](https://github.com/Quent1L/skol-arena/commit/8b69dad392405b57a0f9b3e4e0bacfbf972dc448))
* **match:** keep team labels in a 2v1 and let a dragged player follow the finger ([882e9d7](https://github.com/Quent1L/skol-arena/commit/882e9d7f97f2ab6e99713b0224977b68209a0ee9))
* **match:** no side numbers when each side is one player ([9328673](https://github.com/Quent1L/skol-arena/commit/932867358da6de2d0f4e53d8c3c9622fb7b477b6))
* **match:** offer and accept only the competition's ruleset outcome types ([#29](https://github.com/Quent1L/skol-arena/issues/29)) ([1e9b42c](https://github.com/Quent1L/skol-arena/commit/1e9b42c511081698560d0f98b3a558c6248fac73))
* **mmr:** keep N-way matches zero-sum when rounding ([6ed0d85](https://github.com/Quent1L/skol-arena/commit/6ed0d85a8a3c9eb240b3e98c5891fe34dd2f4632))
* **nav:** keep the bottom nav readable over busy content ([b13a473](https://github.com/Quent1L/skol-arena/commit/b13a473fc205626c49b810fc1b697394da9891c7))
* **ranked:** answer a season creation with the documented season ([52ce588](https://github.com/Quent1L/skol-arena/commit/52ce5887bafdb929404b86ced453505c4d55e037))
* **ranked:** keep the page from scrolling behind the MMR recap ([44bbd26](https://github.com/Quent1L/skol-arena/commit/44bbd265cdc0f9a7e2eb74ed843ad20058f40e97))
* **ranked:** ranking moves after every full-screen moment, vote after ([927b437](https://github.com/Quent1L/skol-arena/commit/927b43799b163777efbaf37ff4e969482dd98d67))
* **stats:** stop clipping the accent on the low sample badge ([e82f980](https://github.com/Quent1L/skol-arena/commit/e82f980556a035ce7ff1c79cad47cdc71c54409c))
* **tournaments:** tell an ended tournament apart from one ending soon ([08f7f96](https://github.com/Quent1L/skol-arena/commit/08f7f968f05315d7f9cedac0ae3060a1ea008509))
* **tournament:** stop a bracket opened after another tournament from loading forever ([08e7ad5](https://github.com/Quent1L/skol-arena/commit/08e7ad5d05668a18da3728250521d9bd688189da))
* **ui:** home screen links, retryable load errors, larger chips ([93eecc4](https://github.com/Quent1L/skol-arena/commit/93eecc49ac695d0455476b307963724abbe0903d))
* **ui:** home strip opens a result instead of accepting it blind ([62b9230](https://github.com/Quent1L/skol-arena/commit/62b9230223c736b410a7c07273c4342c2603735d))
* **ui:** keep stacked avatars under the sticky title bar ([dce5943](https://github.com/Quent1L/skol-arena/commit/dce5943f7b48a01530644813efc435f05f6c7680))
* **ui:** reload on the first return of late-mounted components ([7f9c584](https://github.com/Quent1L/skol-arena/commit/7f9c58432097f950b4710fd8193633c3107565a5))
* **ui:** visible option highlight and button press feedback ([f9460b7](https://github.com/Quent1L/skol-arena/commit/f9460b70071035726c5feda559a9b0014cc0e697))
* **votes:** offer fair-play and MVP votes on every side of an N-way match ([f4c4d22](https://github.com/Quent1L/skol-arena/commit/f4c4d222647159b3d03ad8be3c68e43ddcfb9d3c))

### ⚡ Performance

* **challenges:** replay a season from the changed match, not from scratch ([e818e39](https://github.com/Quent1L/skol-arena/commit/e818e3905c9879853a9a5857616b53a6aaac2384))

### ♻️ Refactoring

* **demo:** share the challenge builder with the showcase seed ([dfcfb4e](https://github.com/Quent1L/skol-arena/commit/dfcfb4e230a6bff426d69c37a10aece822cd4cb1))

### 🎨 Style

* **challenges:** quiet the chrome around the series ([00742f6](https://github.com/Quent1L/skol-arena/commit/00742f600d7f6c9919d7c7d7808ba181e24401d4))
* **match:** accept slide bottom right on phones ([1ce395b](https://github.com/Quent1L/skol-arena/commit/1ce395b4188e3ba0973c9e2a285906cde7562634))
* **matches:** compact match cards read as a scoreboard ([94322b2](https://github.com/Quent1L/skol-arena/commit/94322b2c156bef4242511dbdaeea79bd764260e0))
* **matches:** keep side names readable in the composition step ([6e679e5](https://github.com/Quent1L/skol-arena/commit/6e679e573811b6b73ace32019df7d7fe46ea0c2e))
* **matches:** line up both sides and keep answers in thumb reach ([0ac7391](https://github.com/Quent1L/skol-arena/commit/0ac739177b9f0ba35a8920ab8199fcfbf6a9c39a))
* **matches:** settle the winner crown without overshoot ([03e3fca](https://github.com/Quent1L/skol-arena/commit/03e3fcac3efd1974d5575f81bdc42bee63c01e6e))
* **nav:** smoked glass dock and solid match button ([00a20ac](https://github.com/Quent1L/skol-arena/commit/00a20ac579f5375bd26245886de7d5c5258412a8))
* **notifications:** drop the side stripe, open cards from the keyboard ([7455b93](https://github.com/Quent1L/skol-arena/commit/7455b93169e6550914ba993730f952852414e9a7))
* **players:** sentence-case section labels, toggle chips announce state ([c982738](https://github.com/Quent1L/skol-arena/commit/c982738fca67ff7274e08363f6b17fdcfc4bdd6f))
* **ranked:** restyle the MMR reveal, recap and badge reveal ([9579dee](https://github.com/Quent1L/skol-arena/commit/9579dee82715bfb493480c0340c261d11e0626fe))
* **settings:** share the app's section panels, unsqueeze the language row ([08626a6](https://github.com/Quent1L/skol-arena/commit/08626a613cac91128db97d9aec96c48547e6f084))
* **standings:** quieter tiers, form chips and row help ([1292fda](https://github.com/Quent1L/skol-arena/commit/1292fda2f86e4d8070b174bc0bffff22e0bd4e70))
* **tournament:** drop the border above the desktop tabs ([328e755](https://github.com/Quent1L/skol-arena/commit/328e7559c625d7b3a4765ee3f3795a81afaf71e7))
* **ui:** empty comparison opens the filters, 404 drops a duplicate link ([1e05b90](https://github.com/Quent1L/skol-arena/commit/1e05b902d9eb0ec1289cafc91bd81e725265cfa3))
* **ui:** quiet the shared chrome ([ec57d7c](https://github.com/Quent1L/skol-arena/commit/ec57d7ccb13ea0c7af71b7d677ab53fdea729d1e))
* **ui:** redesign the player screens ([a4438a8](https://github.com/Quent1L/skol-arena/commit/a4438a80dafd97702df58e8c3f0cb2f10e5643eb))
* **ui:** stronger colours and value-based win rates ([0a15358](https://github.com/Quent1L/skol-arena/commit/0a15358a19e3fcad92b7b64f819368f633c262ad))
* **ui:** two typefaces, readable labels and contrast ([15d326f](https://github.com/Quent1L/skol-arena/commit/15d326f41297840340c995d9ec7879e9ecd30b0e))
* **ui:** use the same saturated colours for results on bars, dots and charts ([ed20190](https://github.com/Quent1L/skol-arena/commit/ed20190f8ea3a34f0baa76785d8e1b7e03ad9a70))
* **votes:** make the vote prompt stand out from the page ([4d28907](https://github.com/Quent1L/skol-arena/commit/4d2890758cf9360fffdf5ab05b5d18bb5d0f8ec4))

### 📝 Documentation

* **blog:** present version 2.7 with before and after screenshots ([39b02ca](https://github.com/Quent1L/skol-arena/commit/39b02ca0817ca0e3b69d3841a1e1f92bc462b46c))
* **blog:** show covers on the list and enlarge article images ([531ed9e](https://github.com/Quent1L/skol-arena/commit/531ed9eebeba10cf3a05eddaec22fde949d08a87))
* describe N-way matches ([9fd4fed](https://github.com/Quent1L/skol-arena/commit/9fd4fedcb41854ced54d8a2b61ddbee82f110b9a))
* describe ranked challenges ([9bec282](https://github.com/Quent1L/skol-arena/commit/9bec2820c505ab5ff6540c0e49d7fa93b991aad9))
* record the product context for design work ([089dd2e](https://github.com/Quent1L/skol-arena/commit/089dd2e76918c4bbb027287566d3fbd4ed8bd2db))
* release notes for N-way matches and the line-up edit fix ([52d9efb](https://github.com/Quent1L/skol-arena/commit/52d9efb4ec42f1960bc2ffda302c10340a9b3d2e))
* **site:** give the showcase site the look of the app ([54a3b32](https://github.com/Quent1L/skol-arena/commit/54a3b3275b68ccbe0afee05b6fef971e7fd4ee2a))
* **site:** target self-hosted tournament and bracket searches ([f99cbd1](https://github.com/Quent1L/skol-arena/commit/f99cbd1dffa1615681e13a69ffb7c9cf575d99ec))
* **site:** tighten the homepage and serve the fonts ourselves ([96afcc4](https://github.com/Quent1L/skol-arena/commit/96afcc4a6f369e9fa238777e1571511e9eee1b24))

## [2.6.1](https://github.com/Quent1L/skol-arena/compare/2.6.0...2.6.1) (2026-12-02)

### 🐛 Bug Fixes

* **deps:** bump prosemirror overrides past the paste XSS ([a4ec56e](https://github.com/Quent1L/skol-arena/commit/a4ec56e28996b1e4d8845ca74d28473e5a169a8b))
* **match:** reveal match page panels top to bottom ([864990c](https://github.com/Quent1L/skol-arena/commit/864990c428a049987d80dd756d7dcefa9d541a0c))
* **ui:** let components drop the global focus outline ([51bcbc7](https://github.com/Quent1L/skol-arena/commit/51bcbc70a252c7777c925eb6213fe03fca879ee3))
* **votes:** count the players of the week on the calendar week ([745cab6](https://github.com/Quent1L/skol-arena/commit/745cab6e89cb948b7d51dae343b94e1561604684))

## [2.6.0](https://github.com/Quent1L/skol-arena/compare/2.5.0...2.6.0) (2026-11-22)

### ✨ New Features

* **auth:** migrate to Better Auth 1.7 and support any OpenID Connect provider ([90b1bde](https://github.com/Quent1L/skol-arena/commit/90b1bde38d90ceef7e2ae48eb882f1692c523ccf))
* **backend:** load demo data on first boot with INIT_DEMO_DATA ([608792d](https://github.com/Quent1L/skol-arena/commit/608792d0257ec9b6e3985d2e4d80366de4c68e81))
* **backend:** play about 200 matches in the demo ranked season ([9ce7fce](https://github.com/Quent1L/skol-arena/commit/9ce7fce1e45f91f5da01b56a1478e0156f73ab9a))
* **demo:** default rank tiers and fair-play/MVP votes in the seeds ([3f059a2](https://github.com/Quent1L/skol-arena/commit/3f059a26d0a982cdf03a04b502eb919bff19194f))
* **demo:** play the demo ranked season 1v1 to 2v2 ([5bb091c](https://github.com/Quent1L/skol-arena/commit/5bb091cab36641ba2713b2b63ac862921030f719))
* **demo:** show the demo sign-in on the login page ([b8ea596](https://github.com/Quent1L/skol-arena/commit/b8ea596a96896ab5f7a43613e054ab14b9d3d969))
* **docs:** preview the next release on /changelog and title its bullets ([e3636ce](https://github.com/Quent1L/skol-arena/commit/e3636ce255df14b3c114e131a32efe9346682820))
* **frontend:** pick static teams like players in match entry ([db7134e](https://github.com/Quent1L/skol-arena/commit/db7134e61c8283c037a1bc43dc947b8d7fc9bb1f))
* **invitations:** custom and unlimited codes, optional open sign-up ([a4aee3a](https://github.com/Quent1L/skol-arena/commit/a4aee3a302170f8485b73b90fd4af9e372bb90c3))
* **matches:** team names on match cards ([ae99731](https://github.com/Quent1L/skol-arena/commit/ae997316e7c3612193fb56d5d556c9a9c987e5d4))
* **match:** state the match format upfront and flag player counts early ([2b16513](https://github.com/Quent1L/skol-arena/commit/2b16513cfe9196612406afc9bfd53959bc19066b))
* **notifications:** announcements to the players of a ranked season ([4dea814](https://github.com/Quent1L/skol-arena/commit/4dea814d9a5891ab9f8ee0a65cbd66820a290584))
* **notifications:** optional end date on announcements ([bcb83b5](https://github.com/Quent1L/skol-arena/commit/bcb83b55436f571f8f775ae49ad942a5ad2ecf07))
* **notifications:** organizer announcements and auto-read of match notifications ([bf0e2b8](https://github.com/Quent1L/skol-arena/commit/bf0e2b87059aca5d3faa31636a6fce52cb8b6b36))
* **profile:** "My profile" in every tournament, votes and team-aware stats ([ff7a897](https://github.com/Quent1L/skol-arena/commit/ff7a8970139b2e94e0fbe875a68311b391051763))
* **settings:** let each user choose to be pre-selected in match entry ([fd97c6d](https://github.com/Quent1L/skol-arena/commit/fd97c6d00cdd1589ef8a102abbdb624f2cd561a3))
* **stats:** rank fixed teams instead of each teammate ([c08acb6](https://github.com/Quent1L/skol-arena/commit/c08acb69534c394fc09754691a8f08882968c7d6))
* **tournament:** add a "Format & rules" sub-tab to the info tab ([f776387](https://github.com/Quent1L/skol-arena/commit/f776387d580b26d200bed845b21c03fbad62fb9b))
* **tournament:** tell the format apart from the written rulebook ([bd12821](https://github.com/Quent1L/skol-arena/commit/bd12821ad65844280bbdd74d4901701f8bc677aa))
* **votes:** fair-play and MVP awards in the season recap ([086196c](https://github.com/Quent1L/skol-arena/commit/086196cb24b8f39d157e99f313e63e8767566589))
* **votes:** fair-play and MVP sections on the match page ([d2a58dd](https://github.com/Quent1L/skol-arena/commit/d2a58ddd7dca773de94d4c5e13a5d9cf8f775b2c))
* **votes:** fair-play and MVP stats, organizer moderation view ([42b5dee](https://github.com/Quent1L/skol-arena/commit/42b5deefe6d5b485d714d26c60065900be116da8))
* **votes:** fair-play and MVP votes on matches ([6d30e1d](https://github.com/Quent1L/skol-arena/commit/6d30e1d0c92bd3df01c59812640d027ba79fbc19))
* **votes:** hide the vote panels once voting has closed ([1b4834f](https://github.com/Quent1L/skol-arena/commit/1b4834faa721a57e0d2d726fed52f7462ab402ed))
* **votes:** live 30-day MVP ranking and MVP of the week ([ccaa2a8](https://github.com/Quent1L/skol-arena/commit/ccaa2a869802947d865e7d9f6d1592dbe0657c9d))
* **votes:** live MVP everywhere, a vote card that asks rather than notifies ([e98fb7b](https://github.com/Quent1L/skol-arena/commit/e98fb7becf199edc6d3aad88e117704d431f01a5))
* **votes:** live vote rankings, tied players of the week, fair-play tooltip ([8590fad](https://github.com/Quent1L/skol-arena/commit/8590fad04319bc432013cd88e699cfbdcca0c724))
* **votes:** open vote rankings on the top 5 with a "show more" ([2108dcd](https://github.com/Quent1L/skol-arena/commit/2108dcd05607eb1245189b033c23c0f9ee3a8175))
* **votes:** polish the post-match vote prompt ([b875f0a](https://github.com/Quent1L/skol-arena/commit/b875f0a3fb99366abc745dc08437ce0cf5fb7f13))
* **votes:** rank fair-play on real rate × √votes ([9e7f9d6](https://github.com/Quent1L/skol-arena/commit/9e7f9d60786572fc83db10080941228785229cbd))
* **votes:** rank fair-play over the last 30 days ([6f0645a](https://github.com/Quent1L/skol-arena/commit/6f0645ac08043fe1805d2d633533879aa1609024))
* **votes:** show the MVP medal alone on match cards ([75a2a25](https://github.com/Quent1L/skol-arena/commit/75a2a25315c40d8e95e3c9223646f63ed9d5c813))
* **votes:** two-step vote prompt after a match ([ec7c189](https://github.com/Quent1L/skol-arena/commit/ec7c189c6ecebf7082a6ab144320962a36b5dd57))
* **votes:** vote card only on the match's tournament page, never under a reveal ([f601070](https://github.com/Quent1L/skol-arena/commit/f601070b5cf5301e81800cf7701624554ad26481))

### 🐛 Bug Fixes

* **a11y:** use output elements for status regions and label bare inputs ([f11baaa](https://github.com/Quent1L/skol-arena/commit/f11baaa34c0c8dc9b0954f72c788d1978e83821b))
* address the beta review findings ([2c45048](https://github.com/Quent1L/skol-arena/commit/2c45048c6af1c6259fb359bb746ced98edd99798))
* **admin:** drop the empty team size from the tournament list ([1f5a14b](https://github.com/Quent1L/skol-arena/commit/1f5a14bf20e84d8806ef5f6875214732a9b834c5))
* **auth:** sign in right after email sign-up instead of bouncing to /login ([dbc702a](https://github.com/Quent1L/skol-arena/commit/dbc702aeb8f30fefdf00d5253082516ffcdbaaa4))
* **backend:** enter demo ranked pool matches without scores ([82b06b2](https://github.com/Quent1L/skol-arena/commit/82b06b28398c5c54b533a42fb812229b0d46f6c3))
* **championship:** ignore the same-partner cap for fixed teams ([a46255a](https://github.com/Quent1L/skol-arena/commit/a46255a1702f5c9d6c5df05a54703a16bf0ef90a))
* **demo:** point the demo compose file at the published image ([596e502](https://github.com/Quent1L/skol-arena/commit/596e5026f963c366f0aed5f72c1a77176d902257))
* **disputes:** notify every tournament admin and super admin ([9f632e2](https://github.com/Quent1L/skol-arena/commit/9f632e2f41e75d12a606f1639f9f5945a0a4e546))
* **frontend:** make the type-check actually check the app ([4f7dcac](https://github.com/Quent1L/skol-arena/commit/4f7dcac680d19b3e3e56ee4ae5b84e2997f2657e))
* **frontend:** open a confirmation more than once per page ([4107bea](https://github.com/Quent1L/skol-arena/commit/4107beadfb029f3ada3cdbea1bcae0966be93c78))
* **frontend:** restore the image toolbar handler broken by Prettier ([4e5c246](https://github.com/Quent1L/skol-arena/commit/4e5c246426cb95bad95b96ff31619b07c79f1f83))
* linear-time regexes, unbiased shuffle and CSPRNG draws ([eba0019](https://github.com/Quent1L/skol-arena/commit/eba0019b4c471950538a8dfe2d77a302e11218e1))
* **lint:** reference the caught error in the boot recovery script ([39bad6a](https://github.com/Quent1L/skol-arena/commit/39bad6ad5710469af9318c45d2220cd8f57a1ee4))
* **matches:** finalize a match only once under concurrent confirmations ([6086ef5](https://github.com/Quent1L/skol-arena/commit/6086ef599400ce5c4f88a764bc1c9aa598ce1074))
* **matches:** restore the match list scroll when coming back ([00fefa1](https://github.com/Quent1L/skol-arena/commit/00fefa1e8306297c08cab401fbbda75a9f9b40e5))
* **matches:** show fixed teams in the result step, let scores be typed ([30ba1a0](https://github.com/Quent1L/skol-arena/commit/30ba1a0b1f8675a31168f0ecd365038705e396fb))
* **notifications:** give each announcement channel checkbox its own id ([e35008e](https://github.com/Quent1L/skol-arena/commit/e35008e928ab4a67534062f493b22bbbbabd5750))
* **notifications:** remove a deleted announcement from open bells ([6037d58](https://github.com/Quent1L/skol-arena/commit/6037d58932952ef515d0d6dc55f4cc62921e34ca))
* **ranked:** save team sizes, organization and cleared description on season update ([8df3a81](https://github.com/Quent1L/skol-arena/commit/8df3a81baf1a57da0a1794e0be3d3b988461bdfc))
* **tournament:** open the default tab when returning to a kept-alive tournament ([b775655](https://github.com/Quent1L/skol-arena/commit/b77565513e3a12645d905d9d291d833950c7bd56))
* **tournament:** show start dates and a join button before kickoff ([35add13](https://github.com/Quent1L/skol-arena/commit/35add13f6fe209bb7f1d7dc332a7509843d196e6))
* **votes:** keep the player's name readable next to the MVP badge on mobile ([b38b385](https://github.com/Quent1L/skol-arena/commit/b38b3852ef358f7b61a031a317f21b00fa0071e9))
* **votes:** vote card easier to use on phones ([960dc0a](https://github.com/Quent1L/skol-arena/commit/960dc0adb7435646e379bc8df008e6a611e5e675))
* **ws:** keep tournament subscriptions per connection ([a141cb7](https://github.com/Quent1L/skol-arena/commit/a141cb702ecc338c651163aa999f407d02d1bf8d))

### ⚡ Performance

* **tournament:** keep the tournament page alive across match and player visits ([31b816a](https://github.com/Quent1L/skol-arena/commit/31b816a51086800a86f7ac315d508d3c778ff246))

### ♻️ Refactoring

* address SonarQube maintainability findings ([c4b6d4c](https://github.com/Quent1L/skol-arena/commit/c4b6d4c5aac670a29101b5d267d7091058992904))
* clear the remaining SonarQube code smells ([a5e7e10](https://github.com/Quent1L/skol-arena/commit/a5e7e10e78dd8b4125340b8a021c32b966613dd0))
* clear the SonarQube findings on beta ([8e4ca63](https://github.com/Quent1L/skol-arena/commit/8e4ca636e70ab00e33549e04982d163873215b06))
* flatten nested ternaries and merge duplicate imports ([9b2a95f](https://github.com/Quent1L/skol-arena/commit/9b2a95ffaf4c556c39d8aa31e6c8d342ec5f6768))
* **frontend:** move useNow to a scheduler for @vueuse/core 15 ([fc77188](https://github.com/Quent1L/skol-arena/commit/fc7718887f630b78838d29195bd2fd37f51e25c7))
* replace deprecated zod, hono and ZodIssue APIs ([c106b29](https://github.com/Quent1L/skol-arena/commit/c106b292ebc9b18370cebd130812a6c9ec923bae))
* **scripts:** parse release-note frontmatter without a backtracking regex ([63c75ac](https://github.com/Quent1L/skol-arena/commit/63c75acfc80c1255c8e018d773a435b95c9bc15f))
* **tournament:** drop the Teams tab, already reachable from Info ([efaa06e](https://github.com/Quent1L/skol-arena/commit/efaa06eb04725316a6be3877454a3576fe17a917))

### 🔧 Maintenance

* **deps-dev:** bump vite-plugin-pwa from 1.3.0 to 2.0.0 ([26097f0](https://github.com/Quent1L/skol-arena/commit/26097f01e9c7d7b43879950e18a2e2544914750f))
* **deps:** bump @vueuse/core from 14.4.0 to 15.0.0 ([3255009](https://github.com/Quent1L/skol-arena/commit/3255009c0c7863b76c00cb2f17e129c83f8547e7))
* **deps:** bump dotenv from 17.4.2 to 18.0.9 ([8a6efcf](https://github.com/Quent1L/skol-arena/commit/8a6efcf96c8c6d442678f5e759b76d764ec5aceb))
* **deps:** bump i18next, web-push, pinia, vitest, jsdom and friends ([b7d8812](https://github.com/Quent1L/skol-arena/commit/b7d8812d2d47ef8c77f2e8e91bdcced4ad247d36))
* **deps:** bump the minor-and-patch group across 1 directory with 64 updates ([8ffed5d](https://github.com/Quent1L/skol-arena/commit/8ffed5d5ca10f724e2374f6447bbe78ce9ca1a84))
* **frontend:** drop the removed FairPlayOfTheWeek from components.d.ts ([4891ce1](https://github.com/Quent1L/skol-arena/commit/4891ce1b1fddd932dfd82d59fb0904ee33ba662a))

### 🎨 Style

* **backend:** add a Prettier config, format and check it in lint ([b6b0349](https://github.com/Quent1L/skol-arena/commit/b6b03493de6e7e0d4af788104a36bbfb4a1a231a))
* **frontend:** format with Prettier and check it in lint ([b8d1658](https://github.com/Quent1L/skol-arena/commit/b8d165814af2877af760c97f2853f65c67648224))
* **notifications:** give notification cards the app's card surface ([0b2ab03](https://github.com/Quent1L/skol-arena/commit/0b2ab03923499c42768cde5b04012f04e567bdae))
* **profile:** align the vote stats card with the profile above it ([cfc1fe7](https://github.com/Quent1L/skol-arena/commit/cfc1fe7a07a31bfdbe09d171c2592112980d4670))
* **profile:** line "My votes" up with the other profile cards ([90172d2](https://github.com/Quent1L/skol-arena/commit/90172d2766e52522dac59424856b0bef8ea026ae))
* **shared:** add a Prettier config, format and check it in lint ([3d7402e](https://github.com/Quent1L/skol-arena/commit/3d7402e87dc3dd643e8b68041c405be4e96d0541))
* **stats:** give the fair-play of the week its own section ([e01b519](https://github.com/Quent1L/skol-arena/commit/e01b519d306065b481c1544ee711bd08184dccf3))
* **tournament:** drop the card around the participants page ([45fd18d](https://github.com/Quent1L/skol-arena/commit/45fd18de5ab9eefa2a304aea38aff1a3d03ff8af))

### 📝 Documentation

* point to the demo data from the self-hosting entry page ([faaa051](https://github.com/Quent1L/skol-arena/commit/faaa05177917d89d770cb7fc857ea6dd10c7c8b6))
* **release-notes:** tighten the notes of the next release ([5cb68a2](https://github.com/Quent1L/skol-arena/commit/5cb68a21e26487fa973ffb0de6c5795acef5e369))
* **site:** present fair-play and MVP votes with new screenshots ([9c7e330](https://github.com/Quent1L/skol-arena/commit/9c7e3300f4dabdce52471fd0bab4fedfa8cf847c))

## [2.5.0](https://github.com/Quent1L/skol-arena/compare/2.4.1...2.5.0) (2026-11-03)

### ✨ New Features

* **badges:** open a badge card for its full description ([72a3679](https://github.com/Quent1L/skol-arena/commit/72a3679ca773cbce830150399b8e81ed1b5d13d1))
* **rules:** add a season match counter condition ([31a1023](https://github.com/Quent1L/skol-arena/commit/31a1023157aae1a669b72168c1fe2e7d2d9741dc))
* **rules:** count matches across a discipline and show badge progress ([2a8664d](https://github.com/Quent1L/skol-arena/commit/2a8664da8c7d12e9e6f0b9405e341d5c06c39be4))
* **standings:** list players who left a competition as inactive ([41365de](https://github.com/Quent1L/skol-arena/commit/41365de2088263cad9694596f6cd50597ab51867))
* **standings:** refresh open pages when the ranking changes without a match ([673c209](https://github.com/Quent1L/skol-arena/commit/673c209dc074d13a4e8b52bf7f134f5d4eafb831))

### 🐛 Bug Fixes

* **deps:** bump nodemailer to 10 and vite to 8.2.4 for security advisories ([4536112](https://github.com/Quent1L/skol-arena/commit/453611228772657882289b29e89d34e266aedd92))
* **i18n:** keep the whole app in the chosen language ([b625583](https://github.com/Quent1L/skol-arena/commit/b625583c0e30257b744a7df569785619a6e97d59)), closes [#10](https://github.com/Quent1L/skol-arena/issues/10)
* **match:** refuse unregistered or removed players with a clear error ([a2b42e3](https://github.com/Quent1L/skol-arena/commit/a2b42e31b9fadea113907c2d4f09f64a3d1b5f64))
* **pwa:** let the dev service worker install ([9b18f31](https://github.com/Quent1L/skol-arena/commit/9b18f31da1822a34b17385b5cae03a996aa747d3))
* **ranked:** show teammates and opponents in a live MMR recap ([89cd381](https://github.com/Quent1L/skol-arena/commit/89cd381fc946a33464e0b37c1160fe735420942e))
* **rules:** keep match counter snapshots accurate ([590330e](https://github.com/Quent1L/skol-arena/commit/590330e7f212229b0c1a8fb6e371b0e81ffbb653))
* **rules:** notify badge loss only when no award remains ([831d269](https://github.com/Quent1L/skol-arena/commit/831d2698e62a90580d9263d48acf08092a994593))
* **rules:** register the custom operators in the badge reconciliation engine ([c76fece](https://github.com/Quent1L/skol-arena/commit/c76fece7bd3bb35756620125144822715738fe95))

### ⚡ Performance

* **rules:** keep match snapshots only while a rule counts matches ([4813c57](https://github.com/Quent1L/skol-arena/commit/4813c57b927b537524f2b73fe6c80cd121823074))

### 📝 Documentation

* **rules:** merge the two match counter release notes ([9b11b26](https://github.com/Quent1L/skol-arena/commit/9b11b2601234415d35494204104c2d5755dfbfe8))

## [2.4.1](https://github.com/Quent1L/skol-arena/compare/2.4.0...2.4.1) (2026-10-28)

### 🐛 Bug Fixes

* **frontend:** stop the ranked profile flashing "no MMR" while it loads ([1e8325f](https://github.com/Quent1L/skol-arena/commit/1e8325ffb6682207f74a71c29ae9d715b3651efc))

## [2.4.0](https://github.com/Quent1L/skol-arena/compare/2.3.0...2.4.0) (2026-10-19)

### ✨ New Features

* **rules:** show badge holders in tournament badges tab ([69b7d2f](https://github.com/Quent1L/skol-arena/commit/69b7d2fe01643f591989ed22f0c0af46559404e6))

### 🐛 Bug Fixes

* **rules-engine:** keep date conditions as YYYY-MM-DD ([1a5ab1d](https://github.com/Quent1L/skol-arena/commit/1a5ab1d5177190d838009344b4e10e2b585e877d))
* **rules:** hide already-held badges from global stats ([1cb9697](https://github.com/Quent1L/skol-arena/commit/1cb9697bdf88f431c95a0c271acc7c819b459da9))

## [2.3.0](https://github.com/Quent1L/skol-arena/compare/2.2.0...2.3.0) (2026-10-11)

### ✨ New Features

* **admin:** add a responsive admin layout with sidebar ([17204ed](https://github.com/Quent1L/skol-arena/commit/17204eddc0c27a203ffc938d81d57679d7aadbb0))
* **admin:** global rules engine stats screen with firing feed ([2c5dd65](https://github.com/Quent1L/skol-arena/commit/2c5dd65c732ce26c2ba744bcd519fedb1a98b8b7))
* **admin:** open a new discipline after creating it ([2dc1d91](https://github.com/Quent1L/skol-arena/commit/2dc1d9138bae95386f29adebc128384188525e02))
* **admin:** reach hidden table columns and sorting on a phone ([160c8d6](https://github.com/Quent1L/skol-arena/commit/160c8d6767f8fea3359cfc6c9c860c10c5911b0b))
* **frontend:** add Nuxt UI building blocks for the migration ([15deb77](https://github.com/Quent1L/skol-arena/commit/15deb77fdccaffe69a8c1186119a7962939271ff))
* **mobile:** route every back action through the header button ([480a0a5](https://github.com/Quent1L/skol-arena/commit/480a0a5d9532027fd050308c7c90b32e2f7fb4b6))
* **pwa:** apply routine updates quietly and announce them with a pill ([a810b66](https://github.com/Quent1L/skol-arena/commit/a810b6689b9cd0657b6636627e3034cde54b719e))
* **ranked:** show the profile's win rate per match format ([36245a5](https://github.com/Quent1L/skol-arena/commit/36245a52044a2dea2e520fa946e8666b36d7ae11))
* **standings:** render championship standings like a ranked leaderboard ([885f5e3](https://github.com/Quent1L/skol-arena/commit/885f5e3715fa20882ed0622e87ca6866e4b26f6d))
* **tournament:** show the start and end dates in the details tab ([f4b5554](https://github.com/Quent1L/skol-arena/commit/f4b5554b778754f14b151f742d7ba6d1658b1802))

### 🐛 Bug Fixes

* **admin:** hold the season form state in a ref ([71c0b9f](https://github.com/Quent1L/skol-arena/commit/71c0b9f947e6736db1a7f62b458f76e902324c58))
* **admin:** let a new tournament's general fields be filled in ([28ad79f](https://github.com/Quent1L/skol-arena/commit/28ad79f1e1624249e6f1ea09c3a21879af751321))
* **bracket:** show player avatars on match cards ([87518e7](https://github.com/Quent1L/skol-arena/commit/87518e7e523a5b383ddd9c4783fa93a061dad92f))
* **docker:** keep docs/tsconfig.json in the build context ([f1e15b9](https://github.com/Quent1L/skol-arena/commit/f1e15b9d80840f63f1614b1c3163907dc0a95564))
* **frontend:** bundle icons declared in .ts files ([996f4b1](https://github.com/Quent1L/skol-arena/commit/996f4b16fa5ae72ce4a2a32b3930863201a999cf))
* **i18n:** translate every backend error code ([2c9a88a](https://github.com/Quent1L/skol-arena/commit/2c9a88a5568b5d0e7fd0dfd1fc5efc9b1788c3bd))
* **maintenance:** drop NODE_ENV from the application card ([822e1fa](https://github.com/Quent1L/skol-arena/commit/822e1fade5152fe7833f011701f55689f38776e7))
* **match:** accept the whole last day of a tournament as a match date ([6919b07](https://github.com/Quent1L/skol-arena/commit/6919b070c3ff4f9aeb3788873a8b692c11a9611b))
* **match:** round the ranked reporting floor up and keep it current ([38a66a5](https://github.com/Quent1L/skol-arena/commit/38a66a5d0a9fe73029b83f798f4ef8a1cf9f8729))
* **match:** show player names in white on match cards again ([b638690](https://github.com/Quent1L/skol-arena/commit/b6386904c2627806674b00415d9e1ff86c5262e8))
* **pwa:** keep the destination when recovering from a stale chunk ([df79c46](https://github.com/Quent1L/skol-arena/commit/df79c465c33c96895179206cdc3b869609f47600))
* **pwa:** never boot a shell from another deployment ([0b735ef](https://github.com/Quent1L/skol-arena/commit/0b735ef7537504ed906e8850daa6886540cee70c))
* **pwa:** rest the install banner on the bottom edge ([79752a5](https://github.com/Quent1L/skol-arena/commit/79752a5d83099216b184cdcb1c3c6c7c4e6807a9))
* **pwa:** stop forcing routine updates on the user at startup ([9d2c794](https://github.com/Quent1L/skol-arena/commit/9d2c794122dca3c80161e80bfd869e9e51311172))
* **ranked:** complete the copied tiers help text ([4e6c8c9](https://github.com/Quent1L/skol-arena/commit/4e6c8c9b8bff2021b7d9af80458dda84735a2c79))
* **ranked:** count unvalidated matches in provisional placement progress ([0e30f73](https://github.com/Quent1L/skol-arena/commit/0e30f73b8a30fa8106783fcad786fce84f4ae777))
* **rules:** drop an overview that answers after the range changed ([dbafa47](https://github.com/Quent1L/skol-arena/commit/dbafa47593c8084f98c68773d5590261957b5539))
* **standings:** refetch a view each time it is shown again ([37036bd](https://github.com/Quent1L/skol-arena/commit/37036bda9aa6d4008fcb55a0a5619055d180908a))
* **ui:** pointer cursor, match list width and stale admin chunks ([2b9f491](https://github.com/Quent1L/skol-arena/commit/2b9f4912fdfe1d2382bd214db16c3fbae775a0fa))

### ⚡ Performance

* **frontend:** trim fonts and charts out of the PWA precache ([3c53b67](https://github.com/Quent1L/skol-arena/commit/3c53b673bffb3e4d3eac53681dee5e8a252c7b1b))
* **pwa:** fetch the admin screens on demand instead of precaching them ([7bfb4f9](https://github.com/Quent1L/skol-arena/commit/7bfb4f95b4e81cc3d76ea5d7723896ae7cf785ff))

### ♻️ Refactoring

* **admin:** migrate outcome type management to Nuxt UI ([c40b263](https://github.com/Quent1L/skol-arena/commit/c40b2631d1d3308dbc4ca3862161f97788f9244b))
* **admin:** migrate the admin dashboard to Nuxt UI ([d249754](https://github.com/Quent1L/skol-arena/commit/d249754b7887b35f0aa67391fccfff4e3610c10b))
* **admin:** migrate the discipline list and form to Nuxt UI ([b631dfd](https://github.com/Quent1L/skol-arena/commit/b631dfd07bf82a93fb8696b6a41b9529d3987b41))
* **admin:** migrate the game rules screens to Nuxt UI ([1431a0d](https://github.com/Quent1L/skol-arena/commit/1431a0db9c4af05716e151ae3f2f3abfe688b7ba))
* **admin:** migrate the icon picker to Nuxt UI ([8787693](https://github.com/Quent1L/skol-arena/commit/8787693bfaeca01bbc3adf0dfe927c2615c360e4))
* **admin:** migrate the invitations screen to Nuxt UI ([4110152](https://github.com/Quent1L/skol-arena/commit/4110152ff09faf44432b4dd20724747e2d506460))
* **admin:** migrate the maintenance screen to Nuxt UI ([ea96bb2](https://github.com/Quent1L/skol-arena/commit/ea96bb2d1166ee887986c2def72068f259cde7df))
* **admin:** migrate the organizations screen to Nuxt UI ([7f7d8ab](https://github.com/Quent1L/skol-arena/commit/7f7d8ab9936ee896f2a4fdb684cf8c1cb90dbe53))
* **admin:** migrate the ranked seasons list to Nuxt UI ([e1524ec](https://github.com/Quent1L/skol-arena/commit/e1524ecfa5132e809ae53df4241a498668ad5ddb))
* **admin:** migrate the ranked tiers editor to Nuxt UI ([278def4](https://github.com/Quent1L/skol-arena/commit/278def497f1ccf2efb3589c8b2770a181d2e7219))
* **admin:** migrate the rules engine condition builder ([e1e6753](https://github.com/Quent1L/skol-arena/commit/e1e6753e170673b8d93f8eb4737dff34bbd05f5a))
* **admin:** migrate the rules engine form to Nuxt UI ([7d7b377](https://github.com/Quent1L/skol-arena/commit/7d7b3772d9148558f265ed0036ae5c06781660df))
* **admin:** migrate the rules engine list and stats to Nuxt UI ([eb6c784](https://github.com/Quent1L/skol-arena/commit/eb6c784a9a126d1981484afe55b84df779c323a4))
* **admin:** migrate the tournament and ranked season forms ([b82421e](https://github.com/Quent1L/skol-arena/commit/b82421ebe6e5d7e2b165af86f4ad16477b75786a))
* **admin:** migrate the tournament list to Nuxt UI ([292e15a](https://github.com/Quent1L/skol-arena/commit/292e15adb8a221f1c8403163af249aac063f404c))
* **admin:** migrate the user edit form to Nuxt UI ([9b59b42](https://github.com/Quent1L/skol-arena/commit/9b59b426bb6c6f17b2d37ec3c8099ceaee47db1a))
* **admin:** migrate the users list to Nuxt UI ([5df7f6e](https://github.com/Quent1L/skol-arena/commit/5df7f6e1b09cf44e78afa5584a5802503788824a))
* **auth:** migrate auth screens to UForm ([52af0ea](https://github.com/Quent1L/skol-arena/commit/52af0ea8f19da9782e8fb2c5c1c99e0c6b6e879b))
* **bracket:** migrate bracket screens to Nuxt UI ([3257479](https://github.com/Quent1L/skol-arena/commit/325747940f5cf0785583f7d123aecd14e6bb39d8))
* **frontend:** migrate app shell to Nuxt UI ([928ac98](https://github.com/Quent1L/skol-arena/commit/928ac98aaad7316dfe6116a87711f69b195d67f0))
* **frontend:** migrate avatar components to Nuxt UI ([158df39](https://github.com/Quent1L/skol-arena/commit/158df39508de75535fcc86d5b1fa22d762475d54))
* **frontend:** route app toasts through Nuxt UI ([7e2c57f](https://github.com/Quent1L/skol-arena/commit/7e2c57fb1dee3dbfc9bedb365ba4bbd304688a7f))
* **match:** migrate match detail and list to Nuxt UI ([b470be9](https://github.com/Quent1L/skol-arena/commit/b470be9194a76b472b170662594970f873c28dac))
* **match:** migrate match form steppers and skeleton to Nuxt UI ([5f4fab5](https://github.com/Quent1L/skol-arena/commit/5f4fab5cbbacb8947189a1fb7a9ae4983f0b1e4f))
* **match:** migrate match form steps to Nuxt UI ([e835e3a](https://github.com/Quent1L/skol-arena/commit/e835e3ad983036d8983530625dff56af89cda517))
* **player:** migrate player profile and comparison to Nuxt UI ([f809fe9](https://github.com/Quent1L/skol-arena/commit/f809fe9d05af0ae36e50405458093eb777ea0cc1))
* **ranked:** migrate ranked components to Nuxt UI ([271a743](https://github.com/Quent1L/skol-arena/commit/271a743990d5e43dfc3619518d90bf04676672df))
* **rewind:** migrate rewind screens and rules content to Nuxt UI ([0f485f1](https://github.com/Quent1L/skol-arena/commit/0f485f1baaf2902612f9ada26bf1d582161362d4))
* **settings:** migrate settings screen to Nuxt UI ([51688c3](https://github.com/Quent1L/skol-arena/commit/51688c38dae9aefc6955a375e4aecee22c2af0b7))
* **tournament:** migrate standings table to Nuxt UI ([d2b308b](https://github.com/Quent1L/skol-arena/commit/d2b308b4c2c8f450cc82e878cf437f6f6345de5c))
* **tournament:** migrate team management panel to Nuxt UI ([47ca062](https://github.com/Quent1L/skol-arena/commit/47ca062c129368328ff9202d13bfe3d18d5114c3))
* **tournament:** migrate tournament detail and tabs to Nuxt UI ([69c2499](https://github.com/Quent1L/skol-arena/commit/69c2499477352d97136ecd4b516e2d0f3699df49))
* **tournament:** migrate tournaments list to Nuxt UI ([843b4fc](https://github.com/Quent1L/skol-arena/commit/843b4fcc7cb5892aeb9245478d304de2becea74e))

### 🔧 Maintenance

* **frontend:** regenerate component type declarations ([e36b07e](https://github.com/Quent1L/skol-arena/commit/e36b07e92c08aa0995dae7bd1827488c9eccd28b))
* **frontend:** remove PrimeVue ([f4f60ab](https://github.com/Quent1L/skol-arena/commit/f4f60ab667575b30a0145ceaac6c1e55aa8f7e7d))
* **frontend:** set up Nuxt UI alongside PrimeVue ([73c5ba6](https://github.com/Quent1L/skol-arena/commit/73c5ba6db8f78914388c4cb52d2b9d07298a5609))

### 🎨 Style

* **admin:** drop the hover spotlight on dashboard cards ([49b02fb](https://github.com/Quent1L/skol-arena/commit/49b02fb3c7924ba1475b503b93b083d7cafe9f9e))

### 📝 Documentation

* drop the leftover PrimeVue mentions ([4f85903](https://github.com/Quent1L/skol-arena/commit/4f8590331b3abef555f6a1cff4e33b996cd68c5f))
* **release-notes:** keep only what changed since main ([d770832](https://github.com/Quent1L/skol-arena/commit/d770832b598c2801ee8225cafc44b779de325e5c))
* **release-notes:** note the administration on phones ([3b49835](https://github.com/Quent1L/skol-arena/commit/3b49835b97e300ef5578bac63567b949ff07f6ab))
* **release-notes:** note the player screens rework ([656c957](https://github.com/Quent1L/skol-arena/commit/656c957b74daf2be539e7bdc0df2393fb5b8baec))
* **screenshots:** refresh captures after the Nuxt UI migration ([7a8e48a](https://github.com/Quent1L/skol-arena/commit/7a8e48aab345c4025770880f6ba5b12e46656836))

## [2.2.0](https://github.com/Quent1L/skol-arena/compare/2.1.0...2.2.0) (2026-10-07)

### ✨ New Features

* **match:** allow correcting a finalized result ([f3e1d34](https://github.com/Quent1L/skol-arena/commit/f3e1d34bde2f6f8a8f099f84d755b722ffbfdc51))

### 🐛 Bug Fixes

* **badges:** date awards from the match played_at ([54aef83](https://github.com/Quent1L/skol-arena/commit/54aef8383179225fa28a0b23b1a82ac7beb03e30))
* **ranked:** drop unseen cancelled match from MMR recap ([dcd1f75](https://github.com/Quent1L/skol-arena/commit/dcd1f75ff82f7aeca9310343ee070cda0693d7ec))

### 📝 Documentation

* **changelog:** rework v2.1.0 release notes ([b231996](https://github.com/Quent1L/skol-arena/commit/b231996efe7a70ff6d251c52a19b34c26850668f))

## [2.1.0](https://github.com/Quent1L/skol-arena/compare/2.0.4...2.1.0) (2026-10-04)

### ✨ New Features

* **admin:** add maintenance screen and avatar migration ([1ab68d6](https://github.com/Quent1L/skol-arena/commit/1ab68d682dfa4dacfb1ffd9a53188c742a368f87))
* **avatar:** add player avatars ([17035fa](https://github.com/Quent1L/skol-arena/commit/17035fa0ac51cfd9e450f6f9180b4d9bceaa7ec0))
* **avatar:** open player photo full screen ([655a3f9](https://github.com/Quent1L/skol-arena/commit/655a3f9411cfeee65ee14951cff906bbfa60f8d5))
* **icons:** add Iconify sport icons to icon picker ([5a38857](https://github.com/Quent1L/skol-arena/commit/5a38857ae66535e3b6965a5d976b95744e47e1f0))
* **logger:** default to plain readable log output ([9c65fb8](https://github.com/Quent1L/skol-arena/commit/9c65fb82281c397b3f300bce3c378f1a81596ce5))
* **match:** add auto team composition to match wizard ([b5f6d7e](https://github.com/Quent1L/skol-arena/commit/b5f6d7e4d4830d97efc56764a91c85651a91877c))
* **ranked:** chain ranked seasons automatically ([57d0ba6](https://github.com/Quent1L/skol-arena/commit/57d0ba67e6dbdd3064de9c3ca428a5e4a408eb68))
* **ranked:** close a season automatically without chaining ([e8c5f10](https://github.com/Quent1L/skol-arena/commit/e8c5f10a729cfd259159d89617580fc098984313))
* **release-notes:** publish functional changelog and what's new ([6e880d6](https://github.com/Quent1L/skol-arena/commit/6e880d6be7c9d5c75cd145740e6719c6ca0b9e15))
* **search:** fold accents in player and user search ([5f3e289](https://github.com/Quent1L/skol-arena/commit/5f3e28988d9b4978475eb9d70a21138bb0c2bd45))

### 🐛 Bug Fixes

* **api:** require auth on all versioned routes by default ([17669b5](https://github.com/Quent1L/skol-arena/commit/17669b5a858b3e7ff3543f6fb745489341b70ca1))
* **authz:** align backend roles with the admin screens ([5c490b6](https://github.com/Quent1L/skol-arena/commit/5c490b631b41f7f680f87c8988c54eabc3042863))
* **avatar:** keep image pipelines under their concurrency limit ([1869232](https://github.com/Quent1L/skol-arena/commit/18692321975712f1b9bdc77391bd282933bb460b))
* **avatar:** leave no orphan when two uploads race ([7d511f3](https://github.com/Quent1L/skol-arena/commit/7d511f322f4d8921960e63350465ba55f82f2ed5))
* **avatar:** show upload limits under 1 MiB ([dfa3186](https://github.com/Quent1L/skol-arena/commit/dfa3186abe0f62846b2aa5d68daab0030a2eb2b0))
* **invitation:** make code redemption atomic and rate limited ([b6689fc](https://github.com/Quent1L/skol-arena/commit/b6689fc0d76418f0dd006ba2e20abb46c68b7d54))
* **match:** close lifecycle shortcuts that skipped validation ([4e94ee4](https://github.com/Quent1L/skol-arena/commit/4e94ee4355e7c260349bdb9190bbd9ee24fde36e))
* **match:** make optimal composition deterministic ([229e9c0](https://github.com/Quent1L/skol-arena/commit/229e9c042000cf332a76bb536b47ef7d75c4a6c8))
* **privacy:** scope public reads by organization ([056d0f8](https://github.com/Quent1L/skol-arena/commit/056d0f85b6c8b2b83ec4286b183f1be3d6bcc798))
* **push:** restrict push endpoints to browser push services ([259504f](https://github.com/Quent1L/skol-arena/commit/259504f40185cc9065c77ab6e11c3a5e7fdaa9e5))
* **security:** sanitize stored rich text and add a CSP ([2bfa1b3](https://github.com/Quent1L/skol-arena/commit/2bfa1b3a1513200d2196c0f9b66c59f28b59e0e5))
* **stats:** compute every win rate on matches played ([1fa8e95](https://github.com/Quent1L/skol-arena/commit/1fa8e958f74de1a641bb8e2c6276b1b24ae6dacf))
* **team:** keep team actions inside the tournament in the URL ([74fe731](https://github.com/Quent1L/skol-arena/commit/74fe731615572e937b7c0f78c813ca9ae1cae8ee))
* **trust:** take back trust earned by withdrawn or disputed results ([8cf1b11](https://github.com/Quent1L/skol-arena/commit/8cf1b11cf2709a387a33bfe9d893bd20eff5045d))

### ⚡ Performance

* **avatar:** check the avatar version once per image request ([176522e](https://github.com/Quent1L/skol-arena/commit/176522e3f9a1d7fcc130245f0302eb619ecfcf25))
* **avatar:** decode the uploaded image once ([d65f253](https://github.com/Quent1L/skol-arena/commit/d65f253285223e13427832feb0bfa9bd37d77506))

### ♻️ Refactoring

* **storage:** drop unused deleteMany ([f9a7209](https://github.com/Quent1L/skol-arena/commit/f9a720919ae40be2b0aad057906337a219b034bb))

### 🔧 Maintenance

* **frontend:** derive dev URLs from vite mode, not NODE_ENV ([29efd6e](https://github.com/Quent1L/skol-arena/commit/29efd6e0a5f7ee5f87d53b9d78611371c5bf6570))
* **worker:** skip graphile-worker crontab file lookup ([eaecaae](https://github.com/Quent1L/skol-arena/commit/eaecaaea11fd03bd48339d69455d2739ed40662a))

### 🎨 Style

* **match:** use compact date format on mobile ([fe62601](https://github.com/Quent1L/skol-arena/commit/fe626014a4be0882f959442657bd8df3f0192f35))

## [2.0.4](https://github.com/Quent1L/skol-arena/compare/2.0.3...2.0.4) (2026-09-13)

### 🐛 Bug Fixes

* **security:** close the audit findings on scoping, roles and limits ([838cea0](https://github.com/Quent1L/skol-arena/commit/838cea0ee5d258fe05ae204b4f762ca959ef4efc))
* **security:** name the same caller in the logs as in the limits ([1db08ae](https://github.com/Quent1L/skol-arena/commit/1db08ae179415bc9f2e124bcbccfe73f4f099c67))
* **security:** resolve the client address without trusting the caller ([fa9d8f2](https://github.com/Quent1L/skol-arena/commit/fa9d8f2a4624ab047b79c9ef3e696cd6cdcc7015))
* **security:** tell a throttled caller how long to wait, in their locale ([18342f9](https://github.com/Quent1L/skol-arena/commit/18342f92a71158497c734039059f74a0b2d05a14))

## [2.0.3](https://github.com/Quent1L/skol-arena/compare/2.0.2...2.0.3) (2026-09-08)

### 🐛 Bug Fixes

* **ranked:** move a player by the same MMR in a 2v2 as in a 1v1 ([36226c6](https://github.com/Quent1L/skol-arena/commit/36226c645dd629a67997c78bfdbe670583cb277a))

## [2.0.2](https://github.com/Quent1L/skol-arena/compare/2.0.1...2.0.2) (2026-09-04)

### 🐛 Bug Fixes

* **i18n:** translate rank tiers and bracket round names ([2de0d37](https://github.com/Quent1L/skol-arena/commit/2de0d37898fb362d71b201db585d112c568aac50))
* **ranked:** keep tier nameKey when the ladder label is written back ([4617428](https://github.com/Quent1L/skol-arena/commit/46174286d8e1cc70682a820e21b6210b7b3a51bb))

### 🔧 Maintenance

* require bun >= 1.4 for the test isolation flag ([2041253](https://github.com/Quent1L/skol-arena/commit/2041253fe10b8b06615f28c29a1ebb48430dbac2))

## [2.0.1](https://github.com/Quent1L/skol-arena/compare/2.0.0...2.0.1) (2026-08-29)

### 🔧 Maintenance

* **deps:** bump docs astro to 7.2.9, sharp to 0.35 ([b6a0bd3](https://github.com/Quent1L/skol-arena/commit/b6a0bd3b3c80c0512b036c9adf4bea553d646bfc))

## [2.0.0](https://github.com/Quent1L/skol-arena/compare/1.20.2...2.0.0) (2026-08-29)

### ⚠ BREAKING CHANGES

* **rules:** badges already awarded change meaning. They are season
  trophies now, and every existing badge rule becomes `per_season` — a
  rule meant as a one-off has to be set back to `once` by hand. The first
  reconciliation pass after deploy backfills the seasons that were never
  awarded; it is enqueued by the nightly cron at 03:00, or on demand from
  the admin badge reconciliation button, not at startup.
* **stats:** bestTeams, bestDuoPlayers, bestSoloPlayers and
  bestAsymmetricSoloPlayers in the tournament stats payload are now
  boards ({ entries, isLowSample }) instead of arrays. Entries carry a
  weighted `score`, and a team carries its `players` roster.
* **notifications:** GET /me/notifications takes `limit`/`cursor` and
  returns { data, hasMore, nextCursor, unreadCount, total } instead of a
  bare array. FORCE_UPDATE already stands on this branch.
* **mmr:** MMR of ongoing ranked seasons is recalculated on the
  first boot after the update and standings will move. Team matches now
  split the team delta instead of handing it whole to each player, so
  per-match variation in a 2v2 is halved. Finished seasons keep their
  frozen values.
* **tournaments:** the tournament response nests the knobs under
  `scoringConfig` / `championshipConfig`. FORCE_UPDATE ships in this
  commit so old clients are held until they reload.

### ✨ New Features

* **api:** negotiate API major by accept-version header ([5cb6b11](https://github.com/Quent1L/skol-arena/commit/5cb6b11ddaeb541040a1ce346e4d6e3bb5eabd59))
* **backend:** add a bulk match generator script ([68281ea](https://github.com/Quent1L/skol-arena/commit/68281ea2d572ca4fe74ecdd2911f07d9b045f8a1))
* **disciplines:** archive instead of delete, and protect match history ([588bc4d](https://github.com/Quent1L/skol-arena/commit/588bc4db9ecd10afb3b7c29a7444cf7d2e96c6ad))
* **match:** fold post-match contestation into the thread ([853c12f](https://github.com/Quent1L/skol-arena/commit/853c12f85eac9abf81c86611f2f17721846c5800))
* **match:** replace score proposals with a discussion thread ([4f49afc](https://github.com/Quent1L/skol-arena/commit/4f49afc3e74128bfda50bae525fe6cdf9bb4452f))
* **match:** show a skeleton while the match form loads ([626559f](https://github.com/Quent1L/skol-arena/commit/626559f11a0618866fd95146c70f7eed9f1e636b))
* **match:** show the MMR multiplier on ranked outcome types ([f32e415](https://github.com/Quent1L/skol-arena/commit/f32e4154611d53c162a8eb7615657240b5c4a86b))
* **mmr:** split team delta into normalised shares ([a656afe](https://github.com/Quent1L/skol-arena/commit/a656afe0098749f44fc44e81687cc796a15bad2d))
* **ranked:** a player's peak is a career, not a season ([de88c14](https://github.com/Quent1L/skol-arena/commit/de88c14aeac764befdd4140ba63c3fdccc7c2714))
* **ranked:** a season's dates are the ones it really had ([1e7dcd1](https://github.com/Quent1L/skol-arena/commit/1e7dcd18ea1677b80d9ff2c0603e531f2066f785))
* **ranked:** make the match reporting window configurable ([f129749](https://github.com/Quent1L/skol-arena/commit/f1297495363feb351411729928895eb11128efc0))
* **ranked:** show match balance from pre-match MMR ([dbd69cb](https://github.com/Quent1L/skol-arena/commit/dbd69cbe7edd3cff195fa694ffdd6c6051eb9b9e))
* **rules:** condition on how a match ended ([aed85c9](https://github.com/Quent1L/skol-arena/commit/aed85c90912b0a7ab91454fb7d6bbd24a2e4daf0))
* **rulesets:** freeze the discipline a competition is played under ([5135adb](https://github.com/Quent1L/skol-arena/commit/5135adbefee83f09881f626eb0037ec5363bb68c))
* **rules:** explain priority and hide it on badge rules ([60efec9](https://github.com/Quent1L/skol-arena/commit/60efec94953f384029c4e81b5eb88ca0579cbf5f))
* **rules:** make a badge a season trophy, not a lifetime one ([5820a45](https://github.com/Quent1L/skol-arena/commit/5820a453ae164e01ae5a39c01844cf7e00148a88))
* **rules:** record every firing and what became of it ([7c30f4a](https://github.com/Quent1L/skol-arena/commit/7c30f4a2c66e2c538a4019517be5365131bf6e3f))
* **rules:** version stored rules and migrate them forward ([b2f75ff](https://github.com/Quent1L/skol-arena/commit/b2f75ff1857dd4fede4048bd4e0ad704f1c7e20c))
* **stats:** rank cards show roster, links and ranking bar ([0b2a277](https://github.com/Quent1L/skol-arena/commit/0b2a277df7974965b38d85a5e4656bd54f868160))
* **tournament:** make loading and background refresh legible ([694e066](https://github.com/Quent1L/skol-arena/commit/694e066734213caf67c419f9e50ce7a7dbcf6ea9))
* **tournaments:** one editability policy, and enforce status transitions ([93275c5](https://github.com/Quent1L/skol-arena/commit/93275c5ffb1a75c37772584590eb0cef76a31588))

### 🐛 Bug Fixes

* **backend:** warn that a bulk seed run saturates the MMR queue ([b7a7b10](https://github.com/Quent1L/skol-arena/commit/b7a7b10901cacf012a81ca3ecc7ba7a451b17d9d))
* **db:** apply migrations one transaction each ([ce32b7e](https://github.com/Quent1L/skol-arena/commit/ce32b7ef2e2e3c53a24a982f927ab57940dc937c))
* **db:** repair the drizzle-kit snapshot chain ([11f8969](https://github.com/Quent1L/skol-arena/commit/11f8969991ced01c58da8bd5145e602fe64eb7fa))
* **disciplines:** make propagation selectable and tie it to the real edits ([9ecf0bc](https://github.com/Quent1L/skol-arena/commit/9ecf0bc09612f113ec4f5ac10179729067a81920))
* **header:** read the display name from app_users ([3a4123a](https://github.com/Quent1L/skol-arena/commit/3a4123adce25c27a5a962a922186bf7bd8adcb3d))
* **i18n:** fix iOS PWA install instruction wording ([1c7475a](https://github.com/Quent1L/skol-arena/commit/1c7475a2d746f8007c7fd15efc0c0087fad99060))
* **i18n:** label match balance sides A/B ([2942f39](https://github.com/Quent1L/skol-arena/commit/2942f39b2a18df322d7354a3667400ca083efffa))
* **i18n:** translate French leftovers on the player and match screens ([16d595c](https://github.com/Quent1L/skol-arena/commit/16d595cd1fae3d19d5fd98a6fb72936ef0a7ec1a))
* **match:** keep the match form on a single root node ([83f6920](https://github.com/Quent1L/skol-arena/commit/83f6920b3e83e5f6099f4a2c1ccf8eca49f0728e))
* **match:** validate revisions against the stored score ([fca2c6e](https://github.com/Quent1L/skol-arena/commit/fca2c6e7356c5607c00ccdca3c9fade2a7116e38))
* **notifications:** free action notifs once their action is settled ([6308fe6](https://github.com/Quent1L/skol-arena/commit/6308fe6c4764831b30a59ef5081b5ff3c7b2b070))
* **ranked:** keep the rule message on its match event ([dac7bc3](https://github.com/Quent1L/skol-arena/commit/dac7bc3669a84afaa4700f2ab9fbc40b583bbeaf))
* **ranked:** show a profile only to whoever has one ([6a3c5bb](https://github.com/Quent1L/skol-arena/commit/6a3c5bb438a157ad1a2760f69f1bbb8297c4f45e))
* **ranked:** stop locked fields blocking a season update ([affd849](https://github.com/Quent1L/skol-arena/commit/affd849fd72d76b129934e6bdf7469db5ec9cd27))
* **rewind:** keep "Top N" on one line in stat labels ([d60db69](https://github.com/Quent1L/skol-arena/commit/d60db69790b69fad253b26456d020f05be6c9844))
* **rules:** make contains work on string facts ([178f082](https://github.com/Quent1L/skol-arena/commit/178f082aeba6eb8bf699c5a72f5618fadd9035b0))
* **tournament:** redirect to appropriate edit path for ranked tournaments ([2b46b97](https://github.com/Quent1L/skol-arena/commit/2b46b9751e98bdf5f0731093bfe2ca6559889aba))
* **tournament:** stop layout shift on desktop tab switch ([b0bd99b](https://github.com/Quent1L/skol-arena/commit/b0bd99bd92db8603790a05171361cf869f18f835))
* **worker:** drop a job whose subject is gone ([ca95f70](https://github.com/Quent1L/skol-arena/commit/ca95f706afb23a298c117ab5bb90b6b16ae9d80c))

### ⚡ Performance

* **db:** generate row ids as UUID v7 ([64ef7b5](https://github.com/Quent1L/skol-arena/commit/64ef7b5c183d8e3e311ae20b91fde107ebb60309))
* **editor:** dedupe prosemirror copies ([99e42be](https://github.com/Quent1L/skol-arena/commit/99e42be31388eba075e8ce1fab68d149c5a7f4bd))
* **notifications:** drop duplicate boot fetch ([c178441](https://github.com/Quent1L/skol-arena/commit/c17844137422a6c22b9e6897ec614034f102474e))
* **notifications:** paginate the feed, clear it in one request ([8b87e99](https://github.com/Quent1L/skol-arena/commit/8b87e996226783a6723a1972b3a4eeb086fde5b6))

### ♻️ Refactoring

* **mmr:** own the placement rule in the engine ([9790a29](https://github.com/Quent1L/skol-arena/commit/9790a296fa06e8a622cd0a45be47c809c5d0cad1))
* **ranked:** drop the skip from the MMR reveal and recap ([3f649cd](https://github.com/Quent1L/skol-arena/commit/3f649cd2ebcaf90eedd84df4f50bf51ebd0e5b90))
* **tournaments:** extract per-mode config ([0e04c7b](https://github.com/Quent1L/skol-arena/commit/0e04c7b093a2646c10305de65a1376d5b988b8dd))

### 📝 Documentation

* add open source community health files ([b1d3f73](https://github.com/Quent1L/skol-arena/commit/b1d3f736502674b94fb81b1359aa1faaf2c86e25))
* **site:** add a blog and announce going open source ([e5aa62c](https://github.com/Quent1L/skol-arena/commit/e5aa62c5ee76cb3047a8ac103fabece5eacc360d))
* **site:** add a copy button, unstyle code inside blocks ([95adcb7](https://github.com/Quent1L/skol-arena/commit/95adcb75952b5943873b80d355839aaa4693ac99))
* **site:** add SEO metadata, sitemap and llms.txt ([4c80661](https://github.com/Quent1L/skol-arena/commit/4c8066118db581f5cbff348a2774df828450b438))
* **site:** move product reference into the docs site ([4fecaf4](https://github.com/Quent1L/skol-arena/commit/4fecaf48b60abe8e1043c0876038d618751e8544))
* **site:** one-command reset for the screenshot database ([1bcac4f](https://github.com/Quent1L/skol-arena/commit/1bcac4f36ad90daf8d70ae457667c591236377f1))
* **site:** redesign the landing page around real product screenshots ([69f6547](https://github.com/Quent1L/skol-arena/commit/69f6547881d678015738b6b701ed099c50818879))
* **site:** state the two-side match limit and host sizing ([5c7d2eb](https://github.com/Quent1L/skol-arena/commit/5c7d2eb763d4e802e359ce0c8e7f4df7499fcc65))
* **test:** translate French test titles and comments to English ([3319ee0](https://github.com/Quent1L/skol-arena/commit/3319ee06dce02c10e017b449b4d3fd3d4bc8fed4))

### 🔧 Maintenance

* **backend:** cap the test pool at 2 connections ([edfe513](https://github.com/Quent1L/skol-arena/commit/edfe513d307d986898f1176dc7e0ba77869d048d))
* **db:** drop unused contestation_proof column ([1f42617](https://github.com/Quent1L/skol-arena/commit/1f42617e3f4a020d7c99d0b8a06aa00c087ffaee))
* **deps:** minor/patch bumps dependencies across workspaces ([27ba69d](https://github.com/Quent1L/skol-arena/commit/27ba69d7ce76a9801cda41707ff0df1d803deab4))
* **deps:** upgrade release-it to v21 ([d777757](https://github.com/Quent1L/skol-arena/commit/d7777572df80dc96a498e3a4d669ca3a3afcbe2d))
* **docker:** bump bun to 1.4 and patch OS packages on build ([9d1603a](https://github.com/Quent1L/skol-arena/commit/9d1603a672ffab2faed9a0e1318b85f5b388c4db))
* drop stale per-workspace lockfiles ([1c4016b](https://github.com/Quent1L/skol-arena/commit/1c4016b0fcf25c92275e320c22b9a70aef4227f7))
* **hooks:** skip the app suite on docs-only commits ([744db39](https://github.com/Quent1L/skol-arena/commit/744db39840652b9cf257019553e9a8010e98cc26))
* **mmr:** drop the one-shot ranked recalc script ([41a4d7f](https://github.com/Quent1L/skol-arena/commit/41a4d7fc71ae85cc20c381d62b84e3d2194d9836))

### 🎨 Style

* **brand:** rebrand to Skol Arena ([07f2edf](https://github.com/Quent1L/skol-arena/commit/07f2edfa7c62aae066d562490ecb057238eabaf0)), references [#551DC8](https://github.com/Quent1L/skol-arena/issues/551DC8)
* **match:** rebuild the match detail screen ([6595c0f](https://github.com/Quent1L/skol-arena/commit/6595c0f979ab02681683645e3269466ef04a69f7))
* **match:** tidy the mobile scoreboard and ranked profile ([1799cfd](https://github.com/Quent1L/skol-arena/commit/1799cfd74d552f0fa163cb2f75ee2f663b3023d4))
* **ranked:** rework MMR reveal and recap animations ([b880f07](https://github.com/Quent1L/skol-arena/commit/b880f071c28334bc0c5a09d7a6ced1ff7befc766))

## [1.20.2](https://github.com/Quent1L/skol-arena/compare/1.20.1...1.20.2) (2026-08-09)

### 🎨 Style

* **stats:** stack outcome-type card header on mobile ([b957724](https://github.com/Quent1L/skol-arena/commit/b9577240f6a97a1810ddb6b36bcaddd460ef5564))

## [1.20.1](https://github.com/Quent1L/skol-arena/compare/1.20.0...1.20.1) (2026-08-09)

### 🔧 Maintenance

* **docker:** switch base image to bun slim ([2f7c162](https://github.com/Quent1L/skol-arena/commit/2f7c1626ceec0c17c7fe722814742bcacbbefc80))

## [1.20.0](https://github.com/Quent1L/skol-arena/compare/1.19.0...1.20.0) (2026-08-09)

### ✨ New Features

* **home:** rebuild the tournaments hub around the player ([3f35fce](https://github.com/Quent1L/skol-arena/commit/3f35fcef163ff348534d3ddadabeb635e467ad58))
* **ranked:** add end-of-season rewind ([c03de5f](https://github.com/Quent1L/skol-arena/commit/c03de5f4c5a59e7b7c955059de7ef355d01f80ed)), closes [#1](https://github.com/Quent1L/skol-arena/issues/1)
* **ranked:** add peak and average MMR season leaderboards ([0ced6f8](https://github.com/Quent1L/skol-arena/commit/0ced6f89115cbe1a502839788a20e0f9fc662e11))
* **ranked:** fix cross-season MMR carry-over ([566961a](https://github.com/Quent1L/skol-arena/commit/566961aea4b85612b8df9b0a1917b5d9a423c7c9))
* **ranked:** give leaderboard views the stats sub-tab system ([c058d3a](https://github.com/Quent1L/skol-arena/commit/c058d3af91fbc6567284ac40ccf17203f573bb74))
* **ranked:** make mobile stats sub-tabs draggable ([49b52cd](https://github.com/Quent1L/skol-arena/commit/49b52cd6ce42c4b73a179c835e29c700bb8ec990))
* **rewind:** refine deck stats, layout and mobile UX ([c6dd97f](https://github.com/Quent1L/skol-arena/commit/c6dd97f6d6e52df61a50fb80272c00af77353686))
* **stats:** rank leaderboards on competition ranks ([5a14290](https://github.com/Quent1L/skol-arena/commit/5a14290557574d9f3eb1aff4dc730044a0fb2f72))
* **users:** record last activity, not just last login ([9c4e5a2](https://github.com/Quent1L/skol-arena/commit/9c4e5a2d5523b0e1bfa8cad8b52d2b64d8156588))

### 🐛 Bug Fixes

* **auth:** await sign-out before leaving for the login page ([ef37523](https://github.com/Quent1L/skol-arena/commit/ef3752397e5148912350519e5c9cd29d461b1841))
* **auth:** forward refreshed session cookies to the client ([b1c04fe](https://github.com/Quent1L/skol-arena/commit/b1c04fe7acba525debaa0f993b4fd337c47aa2a0))
* **ranked:** persist stats sub-tab in URL ([64b3b33](https://github.com/Quent1L/skol-arena/commit/64b3b337ff48b3699e202ed32fdfa2cd7302c019))
* resolve code review findings on beta ([5bc7dd8](https://github.com/Quent1L/skol-arena/commit/5bc7dd8c8b43d2027101ef1d987f4f43f8160958))
* **router:** add component to empty tournament-detail child route ([8b4a324](https://github.com/Quent1L/skol-arena/commit/8b4a32499b858196045d4651489c37ca23551da8))
* **stats:** stop leaderboard cutoff from counting groups instead of ranks ([e0f166d](https://github.com/Quent1L/skol-arena/commit/e0f166d0ee6293f15c952d0cea9bebdc768d0401))

### 🎨 Style

* **auth:** update text color for better readability ([0a5bfcb](https://github.com/Quent1L/skol-arena/commit/0a5bfcbce64574fb699f308eb3e56c7e221c894e))
* **ranked:** center MMR explainer row icons ([7eff606](https://github.com/Quent1L/skol-arena/commit/7eff606d66613dc4b060cd274bdb76f95a4f5a84))
* **rewind:** add tap-hint label, keep it on screen ([bfa078a](https://github.com/Quent1L/skol-arena/commit/bfa078a05f8bea4790cb251b68bd0d1ec6365c29))
* **stats:** move outcome-type winners/losers toggle onto each card ([57da769](https://github.com/Quent1L/skol-arena/commit/57da7691489caf1394b3ea4f03a2cc28aa464da7))

## [1.19.0](https://github.com/Quent1L/skol-arena/compare/1.18.1...1.19.0) (2026-08-03)

### ✨ New Features

* **pwa:** split forced and background update flows ([0a25421](https://github.com/Quent1L/skol-arena/commit/0a25421562fbc1c7d09e012ac101ffa0d58ffb82))

### 🐛 Bug Fixes

* **comparison:** clear stale results when filters emptied ([e8f874a](https://github.com/Quent1L/skol-arena/commit/e8f874aa7af95abe038537fad8d5aeb4fc432a1b))
* **errors:** stop reporting failures caused by leaving the page ([89b8a5a](https://github.com/Quent1L/skol-arena/commit/89b8a5a399cb9f668dda6b489e6f2801b67b8c23))
* **ranked:** keep rank tier levels contiguous ([589bb44](https://github.com/Quent1L/skol-arena/commit/589bb442275b4215770dae501e05d635bc0a4347))
* **ranked:** refresh weekly MMR movers on match finalization ([1eca138](https://github.com/Quent1L/skol-arena/commit/1eca138596a00f84e00a7131cc2b8c98e1c53cd8))
* **ranked:** revalidate stale caches on tournament remount ([ba2d5e4](https://github.com/Quent1L/skol-arena/commit/ba2d5e421ee0281668d33bc38ea966a6b515e04a))

## [1.18.1](https://github.com/Quent1L/skol-arena/compare/1.18.0...1.18.1) (2026-08-03)

### 🐛 Bug Fixes

* **pwa:** stop the update overlay from looping on slow networks ([d873a35](https://github.com/Quent1L/skol-arena/commit/d873a35975e9cc97984a0be39235b3e6b7b31de6))

## [1.18.0](https://github.com/Quent1L/skol-arena/compare/1.17.0...1.18.0) (2026-08-02)

### ✨ New Features

* **admin:** user management dashboard with archiving ([28412c2](https://github.com/Quent1L/skol-arena/commit/28412c28e0e5a42ffca02441662fc4b85243b49d))
* **player-mmr:** add match-count filter to MMR chart ([0492948](https://github.com/Quent1L/skol-arena/commit/0492948ae197e014d013405d60a5b43b88a485a8))
* **player-stats:** weight best partners and nemeses by match count ([d7e692f](https://github.com/Quent1L/skol-arena/commit/d7e692f7e325094a0b57ef2737dd1e296f62b030))
* **ranked:** add peak MMR and weekly MMR stats ([d7ed63d](https://github.com/Quent1L/skol-arena/commit/d7ed63db192556da777798f8197b27d4ce8bb73c))
* **tournament-stats:** rank outcome types by volume and rate ([9bfdd00](https://github.com/Quent1L/skol-arena/commit/9bfdd0020d89d368e16cab6b149bb2715fd88c2c))

### 🐛 Bug Fixes

* **cache:** flush stale names on player rename ([18b5ed7](https://github.com/Quent1L/skol-arena/commit/18b5ed77d70d80f8b411a98111fd8bf655348c58))
* **email:** surface SMTP failures on admin password reset ([06fc05b](https://github.com/Quent1L/skol-arena/commit/06fc05bf9962e6f8ed336e3930e4bab9c0a05720))
* **notifications:** use the shipped icon for push payloads ([64394c5](https://github.com/Quent1L/skol-arena/commit/64394c52bf92d27577f04a365644dca625846f35))
* **pwa:** precache fonts so icons survive a deploy ([39d00c7](https://github.com/Quent1L/skol-arena/commit/39d00c7fe98514ec1f65bd879eb4bc8258f138e0))

### 🔧 Maintenance

* **deps:** pin typescript to 6.x ([9b2bbf9](https://github.com/Quent1L/skol-arena/commit/9b2bbf9f51d76fab611419f32f724ff93080b53b))
* **frontend:** stop watching generated artifacts in dev ([83df8cc](https://github.com/Quent1L/skol-arena/commit/83df8cc036be66fb0adea0afcfb41600e04afd83))

### 🎨 Style

* **stats:** redesign match outcome distribution layout ([73e7c70](https://github.com/Quent1L/skol-arena/commit/73e7c70216c9da7b56ce7e39700337610741c527))
* **tournament-stats:** collapse streak lists to top 3 ([294b17d](https://github.com/Quent1L/skol-arena/commit/294b17d718042a8662a693f4a48851a75c3f62c2))

## [1.17.0](https://github.com/Quent1L/skol-arena/compare/1.16.0...1.17.0) (2026-07-19)

### ✨ New Features

* **auth:** rotate bootstrap admin password until first login ([d441bb0](https://github.com/Quent1L/skol-arena/commit/d441bb090c6fddac8f3c4fb80473cdea8e016a36))
* **rules:** add player targeting and random gating facts ([48e2fcf](https://github.com/Quent1L/skol-arena/commit/48e2fcfebbf950c151332950131f34dd8a61faaf))

### 🐛 Bug Fixes

* **env:** preset FRONTEND_BUILD_PATH, sync env docs ([7b8b077](https://github.com/Quent1L/skol-arena/commit/7b8b077e8104478ea54408aa3eea55671d7dc5c0))
* **invitations:** look up code by id when deactivating ([93dfa54](https://github.com/Quent1L/skol-arena/commit/93dfa5466dd376e80de709004d5e834b9a6d9ab6))
* **rules:** validate merged rule on partial update ([e5bcf41](https://github.com/Quent1L/skol-arena/commit/e5bcf419cf10eed24336ab1285601a4f7199f685))

### 📝 Documentation

* add Astro showcase site as new workspace package ([9968c73](https://github.com/Quent1L/skol-arena/commit/9968c73db9f2fe89bdbd01b023f8d0d47641b4cd))
* add self-hosting technical docs (env vars, deployment) ([cf5f0ed](https://github.com/Quent1L/skol-arena/commit/cf5f0ed45f78bb5661727b594b4c05ad75828de6))
* add site-wide search with Pagefind ([33bb87d](https://github.com/Quent1L/skol-arena/commit/33bb87db152cfeccd7c29420eed90cb5db2db188))
* **backend:** translate remaining French log messages ([2be4b61](https://github.com/Quent1L/skol-arena/commit/2be4b61500d3827e7a68cab739714544dfc19fe1))
* document organizations and invitation codes ([491eb6b](https://github.com/Quent1L/skol-arena/commit/491eb6b64c8191c07ce2caa25b5baaf062e3ea06))
* document the docs workspace in CLAUDE.md ([f250940](https://github.com/Quent1L/skol-arena/commit/f2509404285c004b3b99f8a785cb8871821746a7))
* redesign showcase site and deepen feature content ([9e15508](https://github.com/Quent1L/skol-arena/commit/9e155087f4c9f6e74852c676df60b9a6fd84127f))
* reposition showcase site around player-first workflow ([5916ead](https://github.com/Quent1L/skol-arena/commit/5916eadd8e87b5c1178ad53d538c41ae2a311deb))

### 🔧 Maintenance

* **deps:** bump dependencies across workspaces ([24ba9fe](https://github.com/Quent1L/skol-arena/commit/24ba9fe7739d365a7c7555bd52452ec479124086))

## [1.16.0](https://github.com/Quent1L/skol-arena/compare/1.15.2...1.16.0) (2026-07-18)

### ✨ New Features

* **match:** add rematch action to match detail ([ea0e334](https://github.com/Quent1L/skol-arena/commit/ea0e334ade37707b5c84a8d8673dc847171d5374))
* **pwa:** apply updates at navigation boundaries ([0b7118f](https://github.com/Quent1L/skol-arena/commit/0b7118fe52842a79953fc1697fd9456b61040361))

### 🐛 Bug Fixes

* **auth:** stop treating network failures as logout ([86ceb0f](https://github.com/Quent1L/skol-arena/commit/86ceb0f89d8406a7613561ba1e4e11b3047f6fe0))
* **notifications:** matchFormat, i18n race, enum casing ([7f23c0b](https://github.com/Quent1L/skol-arena/commit/7f23c0b6a8ae01667091aa8e75937d29b9152952))
* **notifications:** render match date client-side ([3e9f185](https://github.com/Quent1L/skol-arena/commit/3e9f185728af806968a2e9168d4bb72033df477d))
* **ranked:** fix MMR recalc divergence and close finalize/delete/update integrity gaps ([f0cd897](https://github.com/Quent1L/skol-arena/commit/f0cd8974be3fa0edc1adec45520750427e2d0970))
* **ui:** report unreachable server without blaming the user ([c724c34](https://github.com/Quent1L/skol-arena/commit/c724c34a6d2e17f3d16514008abac5c5b17e25a9))

### ⚡ Performance

* **auth:** cache session in cookie for 5 minutes ([84d747a](https://github.com/Quent1L/skol-arena/commit/84d747a5f945bbd037f42605eb6328b1a71707c5))

### 📝 Documentation

* require --isolate for backend tests ([8f4ba03](https://github.com/Quent1L/skol-arena/commit/8f4ba030f02c0b53edea940fdebd1ba190266c68))
* translate French comments to English ([d60ce33](https://github.com/Quent1L/skol-arena/commit/d60ce339bc231813099b699337464a6b73e4b17f))

### 🔧 Maintenance

* ignore dev-dist and local Claude Code settings ([5b5b0c9](https://github.com/Quent1L/skol-arena/commit/5b5b0c9a8cc3f252bc4cba82c5a9b523349edfcf))

## [1.15.2](https://github.com/Quent1L/skol-arena/compare/1.15.1...1.15.2) (2026-07-02)

### 🐛 Bug Fixes

* **match:** sync /validate rule checks with match creation ([e6ffdfc](https://github.com/Quent1L/skol-arena/commit/e6ffdfca0fccae62c9fad8b9b72aeb64f4110602))
* **stats:** hide outcome-type UI when discipline has none ([b83108c](https://github.com/Quent1L/skol-arena/commit/b83108c0e120e66371f59c3bf7448e9a978df078))

## [1.15.1](https://github.com/Quent1L/skol-arena/compare/1.15.0...1.15.1) (2026-07-01)

## [1.15.0](https://skol-arena/Quent1L/skol-arena/compare/1.14.2...1.15.0) (2026-06-29)

### ✨ New Features

* **discipline:** add icon picker and display in tournament card ([368a3ac](https://skol-arena/Quent1L/skol-arena/commit/368a3ac5899c438174856af189cd6cc0c84bafc6))
* **ranked:** custom FA icon per rank tier ([f15daf0](https://skol-arena/Quent1L/skol-arena/commit/f15daf00a2a6c9733837ae5e9d4283d363111664))

### 🐛 Bug Fixes

* **ranked:** batch recalc recap, deliver as one grouped card ([64d2b7e](https://skol-arena/Quent1L/skol-arena/commit/64d2b7ec2ae91bcd6cdc6b679155703dbadaa23f))
* **ranked:** notify recalculated matches, stop phantom recap ([b46a3e6](https://skol-arena/Quent1L/skol-arena/commit/b46a3e6b0f086b73549133ec98e024d789006f12))
* **ranked:** refresh leaderboard after match save ([9b82efa](https://skol-arena/Quent1L/skol-arena/commit/9b82efa950bbba18fc601feac4802edea86b478f))
* **ranked:** show recalc differential in MMR recap, not full deltas ([9c33484](https://skol-arena/Quent1L/skol-arena/commit/9c334840ff15005c1ddca2ecd862d5245892e9ed))
* **ranked:** support draw matches end-to-end ([fbdeef9](https://skol-arena/Quent1L/skol-arena/commit/fbdeef958bbd1518df9f7d7204d0251919f9a003))

## [1.14.2](https://skol-arena/Quent1L/skol-arena/compare/1.14.1...1.14.2) (2026-06-28)

### 🐛 Bug Fixes

* **tournament:** show badges tab on mobile ([9230db5](https://skol-arena/Quent1L/skol-arena/commit/9230db5d571382bf61a3716001ca90091fe97559))

### 🔧 Maintenance

* **icon:** update fa-icons JSON ([89f7726](https://skol-arena/Quent1L/skol-arena/commit/89f77265dde5b55b3df83f362eba5f9e36b039dc))

## [1.14.1](https://skol-arena/Quent1L/skol-arena/compare/1.14.0...1.14.1) (2026-06-28)

### 🐛 Bug Fixes

* **ranked:** fix stats grid layout on mobile for long FR labels ([090c6da](https://skol-arena/Quent1L/skol-arena/commit/090c6dafbf436f4c656c3ee728a5a6e970857a54))

## [1.14.0](https://skol-arena/Quent1L/skol-arena/compare/1.13.1...1.14.0) (2026-06-28)

### ✨ New Features

* **admin:** add Beta tag and warning to rules engine pages ([1aa6ed1](https://skol-arena/Quent1L/skol-arena/commit/1aa6ed1a24e98c39bfdd355ce62c6d1b4dc05afe))
* **badges:** dedicated tab with earned/unearned distinction + square cards ([ff158af](https://skol-arena/Quent1L/skol-arena/commit/ff158af5c025068a0021fa26a40da2982bfb25a0))
* **comparison:** add player comparison view with discipline/tournament scope ([8473139](https://skol-arena/Quent1L/skol-arena/commit/8473139f0038400811f96422df903ac03e51c4d5))
* **i18n:** add i18n frontend setup ([ee2abe7](https://skol-arena/Quent1L/skol-arena/commit/ee2abe710cb87524bfdc55a46c82be3da46c83cd))
* **i18n:** migrate all frontend strings to vue-i18n ([e68af05](https://skol-arena/Quent1L/skol-arena/commit/e68af052296c32700f1cdd1828c350cd15f3d901))
* **player:** extract shared StatsFiltersBar component ([ee36c65](https://skol-arena/Quent1L/skol-arena/commit/ee36c658f3949264ed5d29ce07d13e1a652ed7b9))
* **ranked:** expose lossStreak in leaderboard, player profile and global stats ([30955a0](https://skol-arena/Quent1L/skol-arena/commit/30955a027e81b1dabed80867478742e1f20d1cb4))
* **rules-engine:** add contextual message & badge system ([0ac226f](https://skol-arena/Quent1L/skol-arena/commit/0ac226f71289965b7913daaf0d160068c1ae5c1a))
* **rules:** badge lifecycle — recalc, revocation, nightly reconcile ([9cce1b3](https://skol-arena/Quent1L/skol-arena/commit/9cce1b3903ad878221310b9e5b7614d51381a740))
* **rules:** enrich condition builder with typed pickers ([b26000e](https://skol-arena/Quent1L/skol-arena/commit/b26000edf00e6334f93b29e74bb4abeabb313593))

### 🐛 Bug Fixes

* **deps:** bump better-auth to 1.6.22 ([a43cfa4](https://skol-arena/Quent1L/skol-arena/commit/a43cfa4ffa1401bd68c56d048d1bc5734367eaf7))
* **i18n:** escape @ in email placeholders ([3adeb09](https://skol-arena/Quent1L/skol-arena/commit/3adeb09c7615178c2404a182e43a17c06660a634))
* **ranked:** use real tier range for LP progress bar ([447d91b](https://skol-arena/Quent1L/skol-arena/commit/447d91b49878fad402b3c12cf901d609d4956b4b))
* **rules:** restore DatePicker value on condition edit ([41147c8](https://skol-arena/Quent1L/skol-arena/commit/41147c8f17f161d109a8e24072a26db668d16be6))

### ⚡ Performance

* **frontend:** slim Font Awesome metadata for icon picker ([f41e1a1](https://skol-arena/Quent1L/skol-arena/commit/f41e1a1a0d6382faa351c852ce963dc9c1f583a9))

### 📝 Documentation

* **changelog:** translate to English + backfill pre-1.9.0 history ([c9126f7](https://skol-arena/Quent1L/skol-arena/commit/c9126f7618706ac3b84b9f251a49a73e9696d8df))
* translate README to English and align with current stack ([bef0846](https://skol-arena/Quent1L/skol-arena/commit/bef0846f298accc3a497b2dd6a433bbd9df60e20))

### 🔧 Maintenance

* **frontend:** update dependencies ([4676b80](https://skol-arena/Quent1L/skol-arena/commit/4676b80b77eea1e4408fe5261bddf6b967594ead))
* rename skill-arena to skol-arena ([c74dc1c](https://skol-arena/Quent1L/skol-arena/commit/c74dc1ca6a6a433d448d7b120b48624f4280205f))

### 🎨 Style

* **admin:** improve breadcrumb ([96a357d](https://skol-arena/Quent1L/skol-arena/commit/96a357d02628b7669ad2f1fc4c550108c56cab0a))

## [1.13.1](https://github.com/Quent1L/skol-arena/compare/1.13.0...1.13.1) (2026-06-22)

### 🐛 Bug Fixes

* **ranked:** embed chart series in player MMR endpoint ([d56732b](https://github.com/Quent1L/skol-arena/commit/d56732bd4067cad11945c1c635deedb3d7584dec))

## [1.13.0](https://github.com/Quent1L/skol-arena/compare/1.12.2...1.13.0) (2026-06-15)

### ✨ New Features

* **ranked:** enrich outcome distribution with W/D/L breakdown ([657281d](https://github.com/Quent1L/skol-arena/commit/657281d23dd24197feb92d7d9b6a82d6443a2996))
* **ui:** unify info tooltip pattern with mobile support ([16499f6](https://github.com/Quent1L/skol-arena/commit/16499f6105c27f5450deb0e96dbf7fd0a254fbd0))

### 🐛 Bug Fixes

* **ranked:** remove ghost playerMmr rows after match cancellation ([26b8ce7](https://github.com/Quent1L/skol-arena/commit/26b8ce7b3ce5cb0eb23b971ef4f6f1e64c95507e))

## [1.12.2](https://github.com/Quent1L/skol-arena/compare/1.12.1...1.12.2) (2026-06-08)

### 🐛 Bug Fixes

* **ranked:** disable swipe to provisional when showModeToggle is false ([4a32502](https://github.com/Quent1L/skol-arena/commit/4a32502f159e544b34018282f91e9504870eb26f))
* **ranked:** fix provisional leaderboard streak/order divergence ([1faae3a](https://github.com/Quent1L/skol-arena/commit/1faae3a53df36bea1189f5eab26024a2983e6f08))

## [1.12.1](https://github.com/Quent1L/skol-arena/compare/1.12.0...1.12.1) (2026-06-07)

### 🐛 Bug Fixes

* **ranked:** show all outcome types regardless of match count ([41dc149](https://github.com/Quent1L/skol-arena/commit/41dc149742ce687a6850fb556f13268f265c496e))

### ♻️ Refactoring

* **stats:** replace doughnut chart with MatchOutcomeDistribution ([57d15bb](https://github.com/Quent1L/skol-arena/commit/57d15bb3e639de9249b4d5c7dbe1b8673e989f1b))

## [1.12.0](https://github.com/Quent1L/skol-arena/compare/1.11.1...1.12.0) (2026-06-05)

### ✨ New Features

* **ranked:** add outcome distribution to player MMR profile ([ae55f2d](https://github.com/Quent1L/skol-arena/commit/ae55f2d2661f3a5069df69a8dc0b5dc3edd21872))

### 🐛 Bug Fixes

* **match:** drag-and-drop crashes on mobile when long-press ([f58a5f7](https://github.com/Quent1L/skol-arena/commit/f58a5f7d9d712cfd1b67692a2a4f8474983e1184))
* **player:** carry tournamentId in players stats link ([14d14d3](https://github.com/Quent1L/skol-arena/commit/14d14d340ac171a0eeba5703768d3c38bb2810fe))
* **ranked:** reload animation queue on mobile reconnect ([2816645](https://github.com/Quent1L/skol-arena/commit/2816645f512cdb508cbee07dec8caab5e061d6a7))
* **router:** redirect authenticated users away from /login ([d1008b1](https://github.com/Quent1L/skol-arena/commit/d1008b1346bdf99173fa34a32511a7024b84bd90))

### 🔧 Maintenance

* **deps:** bump all dependencies across workspaces ([4cfe50d](https://github.com/Quent1L/skol-arena/commit/4cfe50d58ff959eefa07e0fcac52ceb95319a28a))

## [1.11.1](https://github.com/Quent1L/skol-arena/compare/1.11.0...1.11.1) (2026-05-31)

### 🐛 Bug Fixes

* **player:** replace v-tooltip with Popover on RecentFormSection info icon ([a08cfc4](https://github.com/Quent1L/skol-arena/commit/a08cfc4023f8472d38eefa5cf71d3517f0c5dc4a))
* **ranked:** prevent winStreak/recentResults mismatch on leaderboard ([2c96bfb](https://github.com/Quent1L/skol-arena/commit/2c96bfb8ffdebe1ba966b8f225bb4c42a5d53f44))

## [1.11.0](https://github.com/Quent1L/skol-arena/compare/1.10.0...1.11.0) (2026-05-31)

### ✨ New Features

* **ux:** suppress non-error toasts on mobile ([0b9cc4d](https://github.com/Quent1L/skol-arena/commit/0b9cc4d6d494b444200b2b0199376dc2d9b3f24d))

### 🐛 Bug Fixes

* **pwa:** make dismiss button reactively hide install banner ([ff46cb0](https://github.com/Quent1L/skol-arena/commit/ff46cb00a7f3a069a94271e96af46258e29e9073))
* **ranked:** prevent no-MMR flash while player profile loads ([96ee980](https://github.com/Quent1L/skol-arena/commit/96ee98006bc35f33e3a4f43edf8b1996e2a403))

### 🔧 Maintenance

* **docker:** cache bun install packages between builds ([5887c51](https://github.com/Quent1L/skol-arena/commit/5887c51cb7fe286962bde10f7b3a35b6741678dd))
* **release:** prevent release-it from bumping package.json ([7d70bc1](https://github.com/Quent1L/skol-arena/commit/7d70bc16632c6fbe7f7d18fcc3a9ce3582e3252a))

## [1.10.0](https://github.com/Quent1L/skol-arena/compare/1.9.0...1.10.0) (2026-05-31)

### ✨ New Features

* **stats:** add 5 new player stat sections ([2382d4b](https://github.com/Quent1L/skol-arena/commit/2382d4bdff675997b2b57637d1a5dc106493f2c8))
* **tournament:** refresh data on WS reconnect and leaderboard update ([1500ae8](https://github.com/Quent1L/skol-arena/commit/1500ae89bffb8dbef649db2d790fc32db3958681))
* **ux:** show update overlay before SW-triggered reload ([1a7a967](https://github.com/Quent1L/skol-arena/commit/1a7a96791a44aaf2037fe26bff25d785e6fca459))

### 🐛 Bug Fixes

* **mobile:** load player profile on stats tab refresh ([5289efe](https://github.com/Quent1L/skol-arena/commit/5289efe7cfabc6d4b9b8919636fe76949db27b86))

### ⚡ Performance

* **player-stats:** cache per-tournament stats in player_computed_data ([4e7eb2c](https://github.com/Quent1L/skol-arena/commit/4e7eb2c0508d559fd1bef40e7aa0d2c343e9fa9a))

### ♻️ Refactoring

* extract helpers and dedupe across stats/match logic ([29e5d28](https://github.com/Quent1L/skol-arena/commit/29e5d283d5cceb79faa2edb0a83044c52c8f6838))
* **player:** extract stat sections + add discipline filter ([1505ba6](https://github.com/Quent1L/skol-arena/commit/1505ba68cb290b000343d9a9278bae538d3b3322))

### 🎨 Style

* **stats:** modify grid of filter on PlayerStat ([fc7251d](https://github.com/Quent1L/skol-arena/commit/fc7251dfb435a2bb9b7fd78e4d6395619615ded4))

## [1.9.0](https://github.com/Quent1L/skol-arena/compare/1.8.1...1.9.0) (2026-05-26)

### ✨ New Features

* **mobile:** add clearable search in PlayerPickerDialog ([fea6072](https://github.com/Quent1L/skol-arena/commit/fea6072df8da205bc7443a2c78e20d614c766a50))
* **stats:** add solo & asymmetric solo player rankings ([510f3fd](https://github.com/Quent1L/skol-arena/commit/510f3fdc173f0e0651f5b64f7a2f0b91304ef325))
* **tournament:** add admin cache-clear action ([2b569ef](https://github.com/Quent1L/skol-arena/commit/2b569eff9160f93676e2e53fc65b484c9cb7c0cb))

### 🐛 Bug Fixes

* **mobile:** link players stats into RankedLeaderboard ([f77e3a2](https://github.com/Quent1L/skol-arena/commit/f77e3a2bf82e0867e0da1e1b670fdc695ce40ed0))

### 🔧 Maintenance

* add release-it ([716f132](https://github.com/Quent1L/skol-arena/commit/716f132386e2c8bd3ff6a4d9fb6e0e2a071006b8))

## [1.8.1](https://github.com/Quent1L/skol-arena/compare/1.8.0...1.8.1) (2026-05-24)

### 🎨 Style

* **frontend:** make MatchList grid layout and scroll configurable ([b6cfa55](https://github.com/Quent1L/skol-arena/commit/b6cfa552c808d975b99912eb03ecba563afc706c))

## [1.8.0](https://github.com/Quent1L/skol-arena/compare/1.7.0...1.8.0) (2026-05-24)

### ✨ New Features

* **match:** add MATCH_POST_DISPUTE notification and expose creator ([0fbc150](https://github.com/Quent1L/skol-arena/commit/0fbc1509343fe5252cdb21455d9ebacb5d7094cd))
* **mobile:** add swipe gesture with slide animation to ranked stats sub-tabs ([9c59fa7](https://github.com/Quent1L/skol-arena/commit/9c59fa7d4629d6540b8f9102d882f4785f4bad46))

## [1.7.0](https://github.com/Quent1L/skol-arena/compare/1.6.2...1.7.0) (2026-05-24)

### ✨ New Features

* **AppHeader:** show back-chevron on mobile tournament detail ([12ebbeb](https://github.com/Quent1L/skol-arena/commit/12ebbeba09fd5b174de3c4ebf7f58b2f080ac615))
* **disciplines:** add team_interaction_mode enum field ([7e29941](https://github.com/Quent1L/skol-arena/commit/7e299411a4a688e6ecd2a0a34279347775353da8))
* **match:** add allPlayerIds validation path + debounced live validation ([70a8d27](https://github.com/Quent1L/skol-arena/commit/70a8d270f5cec05e9596aa086bb6a27fc9056960))
* **match:** add "none" validation mode with immediate finalization ([2d0b46d](https://github.com/Quent1L/skol-arena/commit/2d0b46daf5fe18112c9c19af6e9b2e5709be2af7))
* **match:** add configurable validation mode and trust score ([389789a](https://github.com/Quent1L/skol-arena/commit/389789ae9c9d669ebe7e3d4b46eb469a0e12c33f))
* **match:** add PlayerAvatar to match detail + mobile layout ([1dc5b38](https://github.com/Quent1L/skol-arena/commit/1dc5b380edc8613a314011d61db8063806b7b21d))
* **match:** lock bracket match player steps ([bc8671f](https://github.com/Quent1L/skol-arena/commit/bc8671f9eb000460496fa543ed1271da379caf34))
* **match:** unified respond endpoint + post-finalization disputes ([2041eec](https://github.com/Quent1L/skol-arena/commit/2041eeccea42d11eb0fa012559f9ea89a8e461c6))
* **mmr:** wire match scores into K-factor calculation ([8def8b5](https://github.com/Quent1L/skol-arena/commit/8def8b5c9bb11caf0b736bc248c50c8f375316ea))
* **mobile:** add floating create-match button to bottom nav ([6aed15c](https://github.com/Quent1L/skol-arena/commit/6aed15c6055eeadf966de7626863a1ba9283a63c))
* **outcome-type:** add mmrMultiplier field for per-outcome MMR scaling ([436d537](https://github.com/Quent1L/skol-arena/commit/436d5376b02bbb32a5e51c8fae80262eda5bb4e2))
* **player:** add mode tag in tournament select + ranked filter ([7b56dc6](https://github.com/Quent1L/skol-arena/commit/7b56dc6f926f16f272b144f901110ae9b1bd2106))
* **player:** disable infinite scroll in player profile MatchList ([5bcbba2](https://github.com/Quent1L/skol-arena/commit/5bcbba25f4c775d3d5c951c54ac79bef30df4983))
* **player:** redesign profile view + add partner/nemesis panels ([d3c967c](https://github.com/Quent1L/skol-arena/commit/d3c967cca266ff67c2f431b7b6fe17c1728dd2c2))
* **ranked:** add encouragement messages for MMR events ([3ffcb21](https://github.com/Quent1L/skol-arena/commit/3ffcb2120ecf824f5cd8b30c35b17b3fc2805e4e))
* **ranked:** add MMR explainer card and improve season form validation ([a0c1078](https://github.com/Quent1L/skol-arena/commit/a0c1078b827dcfbd1711037fb324dd3ea561b8bd))
* **ranked:** cascade MMR recalculation on match cancellation ([94160c6](https://github.com/Quent1L/skol-arena/commit/94160c66f0525db712ee93a1eab4eacb79def499))
* **ranked:** improve MmrReveal UX + extract tier-style utils ([e387e7d](https://github.com/Quent1L/skol-arena/commit/e387e7d8543573a90469ee533e3a0b32c62260bf))
* **ranked:** offload MMR recalculation to async job queue ([d61f5d7](https://github.com/Quent1L/skol-arena/commit/d61f5d7e1f4e992659371441ab67699eda498dd6))
* **ranked:** surface MMR recalculations in match recap card ([18f185c](https://github.com/Quent1L/skol-arena/commit/18f185c8382d7487afed44ee12cc5707020e710a))
* **ranked:** team-aware MMR distribution per teamInteractionMode ([b1f8728](https://github.com/Quent1L/skol-arena/commit/b1f8728539201e5427ba7f17a2e26a6dfe64acfd))

### 🐛 Bug Fixes

* **auth:** replace forgetPassword by requestPasswordReset ([3298863](https://github.com/Quent1L/skol-arena/commit/32988633ab076c3299eab0b482ef9d34eaecbf5d))
* **perf:** prevent RAM growth in auto-finalize batch job ([37f7e3b](https://github.com/Quent1L/skol-arena/commit/37f7e3bd9c688381bce1d848c3c81210f5847641))
* **ranked:** sort MMR recap events by match date instead of creation date ([3b82a3c](https://github.com/Quent1L/skol-arena/commit/3b82a3c7dfb5c19048d278280d95c3b44f761174))
* **serviceWorker:** improve service worker update handling and prevent double reloads ([c242475](https://github.com/Quent1L/skol-arena/commit/c2424759981e310e51142f7ced6b81c5c90ea4fb))

### ⚡ Performance

* **ranked:** optimize MMR recalculation with incremental replay ([0a07f1b](https://github.com/Quent1L/skol-arena/commit/0a07f1b21250d2737dcbb6de564a1913c0146984))

### ♻️ Refactoring

* **forms:** extract shared season/tournament form schema ([c21685a](https://github.com/Quent1L/skol-arena/commit/c21685a2a8057b3c26a9614dfaf60cdad99b9919))
* **jobs:** replace setInterval scheduler with Bun.cron + pg advisory lock ([a00fd9b](https://github.com/Quent1L/skol-arena/commit/a00fd9b430fa0cb2bba5a771fc197b128f70104f))
* **match:** replace A/B side model with position-based sides ([c58e03c](https://github.com/Quent1L/skol-arena/commit/c58e03c5cd86246c1d884c787b5176ab11b12647))
* **match:** split service into notification + finalization helpers ([4b592bc](https://github.com/Quent1L/skol-arena/commit/4b592bcf970dbca79c811a66ee84aa7f57f61c92))
* **services:** split oversized functions and clear SonarLint smells ([7d55a10](https://github.com/Quent1L/skol-arena/commit/7d55a10c17624ae168123c7b4060679d2b09beac))
* **tournament:** merge profile tab into Stats tab ([d928300](https://github.com/Quent1L/skol-arena/commit/d928300f8757b76d871aa605624adfe7d9111b0b))

## [1.6.2](https://github.com/Quent1L/skol-arena/compare/1.6.1...1.6.2) (2026-05-07)

### ♻️ Refactoring

* improve database pooling, optimize server startup, and refactor match service ([0b31fad](https://github.com/Quent1L/skol-arena/commit/0b31fad492f945d8ee638f9f21c6ce57a74b130a))

## [1.6.1](https://github.com/Quent1L/skol-arena/compare/1.6.0...1.6.1) (2026-05-05)

### 🐛 Bug Fixes

* **match:** allow participants to update their own scheduled matches ([2201e39](https://github.com/Quent1L/skol-arena/commit/2201e393b42b51fd14c1ad7c3e98260184ae2282))

## [1.6.0](https://github.com/Quent1L/skol-arena/compare/1.5.1...1.6.0) (2026-05-04)

### ✨ New Features

* add organization feature ([a9f7684](https://github.com/Quent1L/skol-arena/commit/a9f7684c64084af1a10cc56cd9821e40e02f49fd))
* add PlayerAvatar + rework BracketMatchCard layout ([d25dd99](https://github.com/Quent1L/skol-arena/commit/d25dd9909e0c8c23da843b589e734d2c4f5cdae2))
* add sub rank for ranked ([0e2c15e](https://github.com/Quent1L/skol-arena/commit/0e2c15e9065155cc3f117fb89f15e8af1b94224e))
* **bracket:** replace CSS layout with canvas + SVG connectors ([9aac63e](https://github.com/Quent1L/skol-arena/commit/9aac63e2ec55d7b4a36b360da2a3b6caa8809dd8))
* **match:** auto-confirm admin update when updater is participant ([6c5e66f](https://github.com/Quent1L/skol-arena/commit/6c5e66fb20f012978eaea0dbfb84e6bfec7d7187))
* **match:** prevent double-booking players at the same time slot ([b5c3d2d](https://github.com/Quent1L/skol-arena/commit/b5c3d2dec213f065feb53dbe436a3cec611b69b8))
* **match:** scope points to championship; show MMR delta for ranked ([2f435ba](https://github.com/Quent1L/skol-arena/commit/2f435ba5a89b8507c4b62b2aa577f9e0d7eae6d8))
* **mmr:** scale K factor by outcome type points ([8ec3c8f](https://github.com/Quent1L/skol-arena/commit/8ec3c8fde9da5ede91cee950476834ef1095f1bf))
* **ranked:** add MMR animation event system ([90d1d4b](https://github.com/Quent1L/skol-arena/commit/90d1d4ba299eae6dea32b3c152ea914d860eb46e))
* **ranked:** add provisional leaderboard + redesign leaderboard UI ([4abbdb4](https://github.com/Quent1L/skol-arena/commit/4abbdb41dd621912dd7db5b3746fe064f68f7d7d))
* **ranked:** LP display + MMR symmetry fix ([2f5dba9](https://github.com/Quent1L/skol-arena/commit/2f5dba918aefc6a009c4565fdcab4ed6279238e2))
* **user:** enforce display name format via shared regex ([8bf098e](https://github.com/Quent1L/skol-arena/commit/8bf098efd0cb5eaf14433479d4030464a10b81f5))

### 🐛 Bug Fixes

* fix: remove duplicate text + standings help tooltip ([1e4c6d6](https://github.com/Quent1L/skol-arena/commit/1e4c6d68d28d716331dc67e752e42c19233c87d5))
* **dates:** use local timezone when serializing/parsing date-only fields ([a00287a](https://github.com/Quent1L/skol-arena/commit/a00287ac0e545ef9bf2f78dbd1b9ec1515e1bbf6))
* **match:** forward playedAt to repository on create and update ([53c23da](https://github.com/Quent1L/skol-arena/commit/53c23da6f358fc30cba5ec08fcf75d40b7452708))
* **tournament:** invalidate stats cache on match finalization + surface stats error in UI ([14ea0fa](https://github.com/Quent1L/skol-arena/commit/14ea0fa92b9c5cbd0a1b3f492ff47b2022a0d6b7))
* **ui:** swap Avatar for PlayerAvatar in PlayerPickerDialog ([970cb05](https://github.com/Quent1L/skol-arena/commit/970cb057fa48339c5d35cce5c3fd8eb1c038d3b5))

### ♻️ Refactoring

* **match:** lean GET /matches/:id response using sides[] ([b63a182](https://github.com/Quent1L/skol-arena/commit/b63a182c850e9cfdfbcbd2cb1c1f63f4b99a2a7b))
* **standings:** remove BP/BC columns, use CSS for mobile visibility ([c55813b](https://github.com/Quent1L/skol-arena/commit/c55813bbd9552ebbf5de6488ec72b3728329a5b2))
* **tournament:** centralize overflow menu into store and component ([4fa52a8](https://github.com/Quent1L/skol-arena/commit/4fa52a83c150ba5b2c5253bd68249f316b1c4af8))

## [1.5.1](https://github.com/Quent1L/skol-arena/compare/1.5.0...1.5.1) (2026-04-19)

### 🐛 Bug Fixes

* avatar style in match card ([953aaae](https://github.com/Quent1L/skol-arena/commit/953aaae3f675314c949c8db36e1b4afdfdc7a258))
* hide effectivePointsAwarded for ranked match ([1fd0ee7](https://github.com/Quent1L/skol-arena/commit/1fd0ee7d0a53a14eccef4782981c2c3af8b5c994))
* z-index SpeedDial create match ([9b3830b](https://github.com/Quent1L/skol-arena/commit/9b3830b1fdc78761045aaa0d57d433ac9553761f))

### ♻️ Refactoring

* info tab of tournaments ([a80deb4](https://github.com/Quent1L/skol-arena/commit/a80deb49aaf7dcf47d37ff8696d008ba746e0ecb))

## [1.5.0](https://github.com/Quent1L/skol-arena/compare/1.4.1...1.5.0) (2026-04-19)

### ✨ New Features

* add match filters ([372bd29](https://github.com/Quent1L/skol-arena/commit/372bd2915f9e9dc0e11d2820e9608e0e03731fa8))
* add match history ([9872f98](https://github.com/Quent1L/skol-arena/commit/9872f9859b5eafd489f2bb48d2778fd121300b0a))
* add points on match card ([3059117](https://github.com/Quent1L/skol-arena/commit/3059117816054ef9592e6014106b16d704013ae9))
* add ranked mode with score config + participant join ([5cea3d9](https://github.com/Quent1L/skol-arena/commit/5cea3d9e644e12940747fed45f415ccffa042170))
* add victoryQuality by points tiebreak for outcome type ([e2e7b80](https://github.com/Quent1L/skol-arena/commit/e2e7b806b97ea49218330e8403a34cab384d1285))
* change MobileBottomNav ([9dccd4d](https://github.com/Quent1L/skol-arena/commit/9dccd4d1ecb32b90b68187036943be53cf21fc1b))
* enhance mobile navigation ([27800cf](https://github.com/Quent1L/skol-arena/commit/27800cfd8007fa84737ac6bf6f3e4105be0d4a99))
* enhance tournaments stats and surface style ([604c5a0](https://github.com/Quent1L/skol-arena/commit/604c5a077988bad3b4a22c781034d108676b39b2))
* optimize matches routes ([132c93b](https://github.com/Quent1L/skol-arena/commit/132c93be4f8b08d4e5ae5e5bdbe7f226b70d0a08))
* refactor rank tier + layout ranked ([20ea701](https://github.com/Quent1L/skol-arena/commit/20ea70100c1771b2b20479134b3d6ef22fd8ac4a))
* redesign tournament/ranked UI ([ce300f8](https://github.com/Quent1L/skol-arena/commit/ce300f81a0f415fdcfd00b0694f211eab2019cd8))
* review calculate standings ([9af38d8](https://github.com/Quent1L/skol-arena/commit/9af38d8d550539ebf50e22f7af86d4a298a69be7))
* store stats in computed_data instead of calculating on the fly ([6cdbc42](https://github.com/Quent1L/skol-arena/commit/6cdbc425228e2bbdc679ba2f15a5a3bcda8ceb4b))
* add individual points for performance ([387144a](https://github.com/Quent1L/skol-arena/commit/387144a7b61ad46f7ac30c705da23cabdf18eda0))
* add tournament context for player link ([c9c91e3](https://github.com/Quent1L/skol-arena/commit/c9c91e3bce9e507c9cfb6eb5946c499e1b6e8275))

### 🐛 Bug Fixes

* Buchholz sum in standings ([7e090bf](https://github.com/Quent1L/skol-arena/commit/7e090bfd59e14210bfd762b37ea6b84473ba45e3))

### ♻️ Refactoring

* matchList with PlayerMatchHistory ([7cb1d90](https://github.com/Quent1L/skol-arena/commit/7cb1d9046911436f8dbbcd3c177b41ecf522e8c9))

### 🎨 Style

* change match detail surface ([ef84575](https://github.com/Quent1L/skol-arena/commit/ef84575eb7334cf06c43be0678eea47a6b639cba))

## [1.4.1](https://github.com/Quent1L/skol-arena/compare/1.4.0...1.4.1) (2026-04-12)

### 🐛 Bug Fixes

* resize mobile detection ([9aaec9d](https://github.com/Quent1L/skol-arena/commit/9aaec9d9906225202e0cb7f042f1c7321c36e44b))

## [1.4.0](https://github.com/Quent1L/skol-arena/compare/1.3.1...1.4.0) (2026-04-12)

### ✨ New Features

* add multiple participant management for admin ([d8bbb2b](https://github.com/Quent1L/skol-arena/commit/d8bbb2b46c18e77df6eac1229507a4045daf872c))

### 🐛 Bug Fixes

* bracket generation from standings ([7701b19](https://github.com/Quent1L/skol-arena/commit/7701b19ad2b7f67d028451fb5de3cc7f49ebe110))
* touch device detection ([ea49bde](https://github.com/Quent1L/skol-arena/commit/ea49bde21309fd55aa66fabc453a26a105fbb784))

## [1.3.1](https://github.com/Quent1L/skol-arena/compare/1.3.0...1.3.1) (2026-04-09)

### 🐛 Bug Fixes

* add kiosk migration into journal.json ([9f97e1e](https://github.com/Quent1L/skol-arena/commit/9f97e1e8d11be13d291f4e41307b394de7c178d7))

## [1.3.0](https://github.com/Quent1L/skol-arena/compare/1.2.0...1.3.0) (2026-04-08)

### ✨ New Features

* add kiosk user ([f8ab199](https://github.com/Quent1L/skol-arena/commit/f8ab19975f03ac7fe2bb7e1ffe5f236619d68b5f))
* add setting lock for kiosk user ([653c491](https://github.com/Quent1L/skol-arena/commit/653c49161de1bd95503f78835f3b940461373b6a))
* add touch device detection for mobile layout ([b53c260](https://github.com/Quent1L/skol-arena/commit/b53c260b72b0446045b74ceabfc008af6f9f5908))
* added gesture redirection to native auth for PWA ([d0d9d56](https://github.com/Quent1L/skol-arena/commit/d0d9d563452eaef850321f32e8924d9adfd9509e))
* convert all timestamp columns to timestampz ([f2f9081](https://github.com/Quent1L/skol-arena/commit/f2f90815723e0a782300ba1c2e0d65c0bd980c18))
* increase better-auth session to 30 days ([5b344e5](https://github.com/Quent1L/skol-arena/commit/5b344e5c738ceba65cb6db1c2ae7211f6edff5a9))

### 🐛 Bug Fixes

* replace timestamp by timestampz ([d2810d2](https://github.com/Quent1L/skol-arena/commit/d2810d2f640f4bd452afaae7bf81db4cb14f88e2))
* router.back() on MatchDetailView when no history ([6d19c82](https://github.com/Quent1L/skol-arena/commit/6d19c82c392e443c4054de0ef569806a2eb4107e))

## [1.2.0](https://github.com/Quent1L/skol-arena/compare/1.1.0...1.2.0) (2026-04-06)

### ✨ New Features

* increase shortName limit and add rules page ([8e3412e](https://github.com/Quent1L/skol-arena/commit/8e3412e88d010d3b9a75eb59c6459a95c379a132))

### 🐛 Bug Fixes

* replace pino transports with sync logfmt formatter for Docker compatibility ([a7c9b91](https://github.com/Quent1L/skol-arena/commit/a7c9b91884cf9f31413461d188f931a46af20544))

### 🔧 Maintenance

* add structured logging with Pino and configurable log level/format ([07600b0](https://github.com/Quent1L/skol-arena/commit/07600b03b2a89f61fabdd308e8e0b5d2f7ef4205))

## [1.1.0](https://github.com/Quent1L/skol-arena/compare/1.0.0-beta.4...1.1.0) (2026-03-22)

### ✨ New Features

* add Offline View ([9d424e6](https://github.com/Quent1L/skol-arena/commit/9d424e6f9205ccca954e20becd3a26652e533eb1))
* add support for static teams ([8e21ab4](https://github.com/Quent1L/skol-arena/commit/8e21ab4f3aced4ce5c88a95a2c5c78addf82d7d7))
* add min and max input score ([589d604](https://github.com/Quent1L/skol-arena/commit/589d604124bf76bfad6b22766e71fb02c6274bc5))
* add bool for disable score entry ([7b39b7a](https://github.com/Quent1L/skol-arena/commit/7b39b7a459b22776b7a8d193c46f1bebfff67822))
* change rules for exceed match limit in championship ([100daa9](https://github.com/Quent1L/skol-arena/commit/100daa937c5c8b7539c1f3de1e06ff983dca59b2))
* enhance UX with smart loading and swipe feature ([8067a8c](https://github.com/Quent1L/skol-arena/commit/8067a8c8a6019776c082f7f0dfa1abb006b2e023))
* implement bracket feature ([d4f3810](https://github.com/Quent1L/skol-arena/commit/d4f38101ed4cbc236011b9185821fe209e28e185))
* use Tiptap editor for tournament description ([e5e1a81](https://github.com/Quent1L/skol-arena/commit/e5e1a819be7115a40a4828fdae414723f6857b90))
* **tournament:** add endpoint to recalculate match points ([4033d93](https://github.com/Quent1L/skol-arena/commit/4033d9397d70bfe0f63e656479067effa469c6be))

### 🐛 Bug Fixes

* **match:** exclude cancelled matches from queries ([905ca42](https://github.com/Quent1L/skol-arena/commit/905ca4219b901623995c1cdb1cd7b81313b93438))

## [1.0.0-beta.4](https://github.com/Quent1L/skol-arena/compare/1.0.0-beta.3...1.0.0-beta.4) (2026-03-04)

### 🐛 Bug Fixes

* refresh service worker ([9f63d6a](https://github.com/Quent1L/skol-arena/commit/9f63d6a5e8ab3b4d192481bc628c5f3b4d915eec))

## [1.0.0-beta.3](https://github.com/Quent1L/skol-arena/compare/1.0.0-beta.2...1.0.0-beta.3) (2026-03-04)

### 🐛 Bug Fixes

* **match:** force select winner match in mobile view ([c42cab0](https://github.com/Quent1L/skol-arena/commit/c42cab072bff4a996fb076b12b9f7b1545cb9ea8))
* **notification:** delete action notification automatically ([f42c69f](https://github.com/Quent1L/skol-arena/commit/f42c69f3353903a1eb40da31ea6886b4c82eb639))

## [1.0.0-beta.2](https://github.com/Quent1L/skol-arena/compare/1.0.0-beta.1...1.0.0-beta.2) (2026-03-04)

### ✨ New Features

* add cancel match ([881e4df](https://github.com/Quent1L/skol-arena/commit/881e4df1c580e02f382d358d067817c108ef47c9))
* add PKCE support for Keycloak authentication ([7798c3f](https://github.com/Quent1L/skol-arena/commit/7798c3f943ebc037b23444c68bfdcc117964053e))
* keep same tab after page refresh ([6c9ccc7](https://github.com/Quent1L/skol-arena/commit/6c9ccc7120593bea97092b354c1e6d4771f13d11))

### 🐛 Bug Fixes

* calcul standings service ([03f24a9](https://github.com/Quent1L/skol-arena/commit/03f24a9aa38fc0acce5b29c18ee8061be1468b82))
* check match validation ([c40712b](https://github.com/Quent1L/skol-arena/commit/c40712b519ac3a9fe85c23951645a326662f7637))
* players stats source ([cfca6e7](https://github.com/Quent1L/skol-arena/commit/cfca6e7e4483c70f2750da8ccc759a461148f1e7))

## 1.0.0-beta.1 (2026-03-03)

Initial release.
