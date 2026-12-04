# ASA.Gold IPFS mirror

This branch mirrors every IPFS file of the [ASA.Gold](https://www.asa.gold) project (mainnet and testnet):
the ARC-3 metadata documents of the tokens and gold coin NFTs and all pictures and thumbnails they reference.

- Every file is stored in the root of the branch under its IPFS hash (CIDv0), without extension,
  e.g. [`QmaSYNkK5hggTo9KyR5u8fcEsdWoN81e5c4LcRZZGzhXJM`](QmaSYNkK5hggTo9KyR5u8fcEsdWoN81e5c4LcRZZGzhXJM).
- The content of every file was verified to hash to its file name (`ipfs add --only-hash` defaults).
- [`index.json`](index.json) describes each file: `kind` (`metadata` | `image`), `contentType`, `size`,
  `sha256` (base64, the ARC-3 integrity value), the `networks` using it, token `names` and on-chain `assets` (`network:assetId`).

The BFF (`scholtz/AsaGoldBff`, `GET /ipfs/{hash}`) reads the files from
`https://raw.githubusercontent.com/scholtz/gold-asa-frontend/ipfs/{hash}` in parallel with the IPFS gateways and
returns whichever answers first. raw.githubusercontent.com serves everything as `text/plain`, the BFF detects the real content type.

## Adding files

When a new token or coin is created, add its metadata JSON and pictures here under their IPFS hash
(`npx ipfs-only-hash <file>` must print the file name) and add them to `index.json`.

`.gitattributes` disables line-ending conversion: a single changed byte changes the hash.

## Not mirrored

Two thumbnails referenced only by the unused draft `arc0003/gold-coin-1-10-oz-sn-1.json`
(`QmXFHvaPaQ6wguXqS6aTWNYs7d9aTqQSsF6vP7zebmUpye`, not minted on any network) could not be retrieved from IPFS:
`QmSoF4uD1nHEpaJYs1Qdiz29gN7mzdiafGNHWg5zNf1nKn`, `Qma7GHoewqe12Ua1qGM1Sb4sbx1AeA5P6aGhbEo2g8UTqw`.
