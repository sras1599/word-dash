# Changelog

## [1.3.0](https://github.com/sras1599/word-dash/compare/v1.2.0...v1.3.0) (2026-12-11)


### Features

* **bot:** tune pacing and word choice by difficulty ([1886931](https://github.com/sras1599/word-dash/commit/1886931c6969c48b401d2739ac71216114716646))
* **game:** add bot mode ([97df509](https://github.com/sras1599/word-dash/commit/97df509a8a4c03222f38778bb9027ad9be88eaa1))
* **game:** redesign gameplay and allow hand reordering ([ab2f509](https://github.com/sras1599/word-dash/commit/ab2f50931fddd53395f1eaf560ee865a3cd28eb2))
* **game:** support tap-to-place board controls ([36987a1](https://github.com/sras1599/word-dash/commit/36987a107982a44921922cf0c106b8755ef211d4))
* **home:** apply the tabletop design ([0b70324](https://github.com/sras1599/word-dash/commit/0b70324827e3167cf2ee5c25a53d24e48d839a2b))
* **home:** expand the how-to-play tutorial ([6d201aa](https://github.com/sras1599/word-dash/commit/6d201aace07bd1e6e466e8e721c197c9e33430cf))
* **home:** show active game reconnection in a banner ([b6e7a23](https://github.com/sras1599/word-dash/commit/b6e7a2307e0ce5561a44d9fedaa5cb2e2d6df3fe))
* **invite:** show the inviter on the join page ([5339904](https://github.com/sras1599/word-dash/commit/5339904b6aafdd81c06766d66a229747416e45fb))
* **lobby:** add a mobile word length selector ([4082889](https://github.com/sras1599/word-dash/commit/408288928773953303dcc7cf69e2bfbdc5250260))
* **lobby:** add personalized invite previews ([a232466](https://github.com/sras1599/word-dash/commit/a23246609d2b1970835b71422c71e10c9806dcf8))
* **lobby:** apply the tabletop design ([38a9c3b](https://github.com/sras1599/word-dash/commit/38a9c3b1de943c5556a41e5bfb528247369c8039))
* **lobby:** redesign room setup and invite flow ([e0d2309](https://github.com/sras1599/word-dash/commit/e0d2309d8d22d23d0ba76cf52e0d194f2daa9ab6))
* **navigation:** warn before leaving a lobby or active game ([31a7db3](https://github.com/sras1599/word-dash/commit/31a7db36193a431ab8ec95390effefde13638b85))
* remove lobby requirement of players having to set ready before being able to start a game ([e0ef697](https://github.com/sras1599/word-dash/commit/e0ef697ec1b0f92f18812b7147e58883d0c346a4))
* **room:** add invite links and resumable sessions ([3079e39](https://github.com/sras1599/word-dash/commit/3079e39d90ecc1566a9882bdc123a2429cfc756d))
* **ui:** add tabletop design primitives ([fe710fc](https://github.com/sras1599/word-dash/commit/fe710fccade7760acd4ce5236d5981e08a3c43c5))
* **ui:** standardize the blueberry and peach design ([de44dd8](https://github.com/sras1599/word-dash/commit/de44dd89e0c1eafcd3ec5a543f178f4edcea7ef6))
* **ui:** use letter cards for Word Dash branding ([bbfe763](https://github.com/sras1599/word-dash/commit/bbfe76396742b6d426e10e4619e353c8694672e9))
* use only one backend port insteat of separate ports for exposing rest and ws endpoints ([71fe9a5](https://github.com/sras1599/word-dash/commit/71fe9a5301b20af7e9f1b6d697e13450be07208b))


### Bug Fixes

* **dev:** proxy game traffic through Vite ([cc8fea3](https://github.com/sras1599/word-dash/commit/cc8fea3df7fd5ce8967a7033c2010e6d043f4bae))
* **game:** align the draw and discard piles ([f7c3b7d](https://github.com/sras1599/word-dash/commit/f7c3b7d93694264817fe4352f98b46073c0db94c))
* **game:** improve pile layout and card feedback ([35d7691](https://github.com/sras1599/word-dash/commit/35d76912212d86378cbf18e68bc4516a51d5ccd6))
* **game:** prevent player status card overlap ([2bda3b2](https://github.com/sras1599/word-dash/commit/2bda3b2466c6bdbe1c7d183b9468d546b1319004))
* **game:** reconcile discarded cards with pending moves ([5ebc0c4](https://github.com/sras1599/word-dash/commit/5ebc0c4b425bdcd7744361f3726bad64127b39ec))
* **home:** defer form handlers until submit ([fec5d36](https://github.com/sras1599/word-dash/commit/fec5d3654c0147b3163704f6a8fd2f0acf22c7a4))
* **home:** disable spell-check for the player name ([61bcee4](https://github.com/sras1599/word-dash/commit/61bcee4372e9a4c6d0b25951c964683e5eecc3f4))
* **home:** rejoin from the countdown callback ([eca90bf](https://github.com/sras1599/word-dash/commit/eca90bfc44f98219b49f182d278fe6bb192b029e))
* **home:** stabilize the lobby creation form ([b64880d](https://github.com/sras1599/word-dash/commit/b64880ded1091657a1b93a36dc3121a0c474341b))
* **lobby:** align mobile seat and settings controls ([ab5f9a2](https://github.com/sras1599/word-dash/commit/ab5f9a275801fc1af23a3fb0b2b017e4486abfe2))
* **lobby:** distribute player seats evenly ([a268276](https://github.com/sras1599/word-dash/commit/a268276593bfbd153f0d9e2d430b62f7ea770293))
* **lobby:** improve mobile seats and controls ([3804789](https://github.com/sras1599/word-dash/commit/380478924354c6e1d60959f8ac5b4652e1b948ab))
* **lobby:** invalidate pending invite copies on cleanup ([f6cf0ce](https://github.com/sras1599/word-dash/commit/f6cf0ce04b4899dbee232cb24ae9609ffbb59998))
* **lobby:** scope connection checks to live game starts ([8acc276](https://github.com/sras1599/word-dash/commit/8acc276d83bff2a9acbe4f9ad4e378de7cdb1910))
* **lobby:** show connection status and require connected players ([e9e1462](https://github.com/sras1599/word-dash/commit/e9e1462bc0fb0efd9e302a37160162bb621b4923))
* **ui:** remove touch focus and text highlights ([63991fd](https://github.com/sras1599/word-dash/commit/63991fd0fe7f94b12e6f4e23aa51f4682e10f1e1))
* **ui:** simplify keyboard focus indicators ([cbd5c58](https://github.com/sras1599/word-dash/commit/cbd5c5811295ce9a094ba27a28d070e256685b67))


### Performance Improvements

* **frontend:** load room routes on demand ([fdcf95d](https://github.com/sras1599/word-dash/commit/fdcf95d900e5e4e269478a5f83b2374ce64f9a3a))
* **game:** reduce board renders and replay work ([e4369ee](https://github.com/sras1599/word-dash/commit/e4369eefcd05699d7ee006d2d45d4c37808b0dc4))
* **ws:** reduce room deadline polling ([d0a14c4](https://github.com/sras1599/word-dash/commit/d0a14c40f1a485eb1f55a0d62ada0a6d661f5486))
* **ws:** reuse encoded room events ([323c5d9](https://github.com/sras1599/word-dash/commit/323c5d9100ebebfd7ea2e7badf70a91707bbca64))

## [1.2.0](https://github.com/sras1599/word-dash/compare/v1.1.0...v1.2.0) (2026-07-21)


### Features

* **ui:** complete layout redesign on game page ([9e8d394](https://github.com/sras1599/word-dash/commit/9e8d3942556756acd292cce2449cd473ee7e5ef9))

## [1.1.0](https://github.com/sras1599/word-dash/compare/v1.0.0...v1.1.0) (2026-07-20)


### Features

* **backend:** add board reconciliation metadata ([319267f](https://github.com/sras1599/word-dash/commit/319267ff8ae3be5be87ebbc449119bad75da47ac))
* **frontend:** reconcile optimistic board actions ([4d9732b](https://github.com/sras1599/word-dash/commit/4d9732b497e3a88dc83f8e57b6d15e0143d7e4f6))

## 1.0.0 (2026-07-13)


### Features

* add ability for player to mark themselves as not ready, and update UI when a player is disconnected ([0437cc9](https://github.com/sras1599/word-dash/commit/0437cc97d4baee54be21c39c949b208b14720e38))
* add deployment manifests ([0479cd6](https://github.com/sras1599/word-dash/commit/0479cd61b0ab553afda2c624e532b950424aa4ea))
* add docker-compose with definition for redis container ([267934a](https://github.com/sras1599/word-dash/commit/267934a1cf6ddb31a1de8fd657f12067d35696ef))
* allow a player to rearrange cards on the boards and discard card from the board ([0ae35ec](https://github.com/sras1599/word-dash/commit/0ae35ec2bed50f9388ea1a584ea72e6f89ed4887))
* allow cards to be swapped between words, and between the hand and the board ([4980e84](https://github.com/sras1599/word-dash/commit/4980e84f7d8b0760df9a86611c71f442dc92cb17))
* allow player to be not ready and handle player disconnects ([0cffdd5](https://github.com/sras1599/word-dash/commit/0cffdd53e26ca164dd7482a9d509425321fd0c93))
* allow word row and word board to be cleared by buttons ([4404e92](https://github.com/sras1599/word-dash/commit/4404e9217c69fda0ae8b971916112b6c3d5b0041))
* auto discard the drawn card from a player's hand if they have not discarded any other card in their turn ([4283c0e](https://github.com/sras1599/word-dash/commit/4283c0e5dd8bee464e2d783629790978b56dab98))
* handle client ws event game:place_card ([caa6fb7](https://github.com/sras1599/word-dash/commit/caa6fb7238b9357085a8fbc14cf7879489b00afa))
* implement file dictionary ([bfa0f09](https://github.com/sras1599/word-dash/commit/bfa0f097cdec137154ef34413bd573d0bb3b1814))
* implement redis store ([c5ada1a](https://github.com/sras1599/word-dash/commit/c5ada1aa535911390a6ae9a34ed433757f3809eb))
* implement turn timer and make it a configurable parameter, along with default word length ([1fbeee4](https://github.com/sras1599/word-dash/commit/1fbeee424782ada2ed6ac219c8abb7b67f07e901))
* implement win check ([cd6789e](https://github.com/sras1599/word-dash/commit/cd6789ece87b03f53ecc0ac33f1b0b09f76e4c93))
* improve keyboard play by allowing left/right arrow keys to work in the hand as well ([64b43c2](https://github.com/sras1599/word-dash/commit/64b43c2cd9512f6fc19ac0e0d2c6455e2005ca7c))
* keyboard shortcuts ([1188fbf](https://github.com/sras1599/word-dash/commit/1188fbf6bfb04260bb114351a98ce06854024d09))
* local optimistic updates ([c863841](https://github.com/sras1599/word-dash/commit/c863841ce9d01cff390304338e99e30b0a0c6eea))
* make the card slot the same shape as the card ([2ba7945](https://github.com/sras1599/word-dash/commit/2ba7945235941470d4c0d941f7a68e9b6ce1a26d))
* more keyboard controls and subtle UI feedbacks when a card is active ([1667de6](https://github.com/sras1599/word-dash/commit/1667de6d25cc2e2ed36f51d2e115442e3e7cff6c))
* scaffold server related backend logic ([19b86c6](https://github.com/sras1599/word-dash/commit/19b86c6388260817b725a5ee95c8530050aba15e))
* update game settings UI in lobby and add support for configuring turn length ([a7a4207](https://github.com/sras1599/word-dash/commit/a7a42078cff816d1002e8457ad152cce6e06a8ad))
* update game:unplace_card condition and add backend implementation for it ([72e91c1](https://github.com/sras1599/word-dash/commit/72e91c1bc28ef18fc14e5a19ba2fc45d959b7018))
* update turn timer implementation ([3f63769](https://github.com/sras1599/word-dash/commit/3f63769432b0b34344da22e90ec0ca78c196f524))


### Bug Fixes

* add nginx.conf for frontend docker deployment ([764d3b4](https://github.com/sras1599/word-dash/commit/764d3b4bb3aea6442814ef276b5119f7b5bc6e2e))
* allow all players to place cards on the word board, irrespective of their turn ([a062b16](https://github.com/sras1599/word-dash/commit/a062b167ad90c402de5fc14f2612c4c4e4be0549))
* always broadcast the game:player_reconnected event when a player rejoins the game ([d4db85c](https://github.com/sras1599/word-dash/commit/d4db85ce50f151b5596979167a462e499596a789))
* do not create word boards until the room creator starts a game ([01cbd65](https://github.com/sras1599/word-dash/commit/01cbd65d247386cf5698799372d58b99ff7f0212))
* don't delete lobby immediately after a player disconnects. Wait 15 minutes ([86dcddf](https://github.com/sras1599/word-dash/commit/86dcddf39789955d097f637b8cc6a470d24c3498))
* fix issue with room creation logic where variation info sent from the frontend was being ignored by the backend ([e76694c](https://github.com/sras1599/word-dash/commit/e76694c910d1fab59aa813b94f86a233b32dd9c6))
* flash auto-discard candidate in the word board as well and don't reset turn timer in arrange phase ([6e7ccb6](https://github.com/sras1599/word-dash/commit/6e7ccb69ea2bfaebed49c1d497e7b3c92f71a8be))
* preserve card updates when using the redis store ([1859abe](https://github.com/sras1599/word-dash/commit/1859abefeeac2f1b131e09b3b44f79f9437aa765))
* unplace card should be allowed when its not a player's turn ([ddc8d4b](https://github.com/sras1599/word-dash/commit/ddc8d4b0bf28a6162dcef82f8a584e9279393357))
* use the same turn timer for the draw and arrange phase ([e4cd520](https://github.com/sras1599/word-dash/commit/e4cd52018a77910432e0c87c59e305e19fa45ddb))

## Changelog

Notable changes to Word Dash will be recorded here by Release Please.
