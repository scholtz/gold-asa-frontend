# ASA.Gold IPFS mirror

This branch mirrors every IPFS file of the [ASA.Gold](https://www.asa.gold) project (mainnet and testnet):
the ARC-3 metadata documents of the tokens and gold coin NFTs and all pictures and thumbnails they reference.

## Layout

For every IPFS hash (CIDv0) there are two files in the root of the branch:

| File | Content |
| --- | --- |
| `{hash}.meta.json` | descriptor of the file: `file` (name of the data file), `contentType` (mime type), `size`, `sha256` (base64, the ARC-3 integrity value), `kind` (`metadata` \| `image`), the `networks` using it, token `names` and on-chain `assets` (`network:assetId`) |
| `{hash}.{ext}` | the IPFS content itself, with the standard extension of its mime type (`.json`, `.png`, `.jpg`) |

Example: [`QmaSYNkK5hggTo9KyR5u8fcEsdWoN81e5c4LcRZZGzhXJM.meta.json`](QmaSYNkK5hggTo9KyR5u8fcEsdWoN81e5c4LcRZZGzhXJM.meta.json)
describes [`QmaSYNkK5hggTo9KyR5u8fcEsdWoN81e5c4LcRZZGzhXJM.json`](QmaSYNkK5hggTo9KyR5u8fcEsdWoN81e5c4LcRZZGzhXJM.json).

[`index.json`](index.json) holds all descriptors in one document, keyed by hash.

The content of every data file was verified to hash to its name (`ipfs add --only-hash` defaults).

## Loading a file

It is a two step process, because the extension is not known from the hash:

1. `GET https://raw.githubusercontent.com/scholtz/gold-asa-frontend/ipfs/{hash}.meta.json`
2. `GET https://raw.githubusercontent.com/scholtz/gold-asa-frontend/ipfs/{file}` and serve it as `contentType`
   (raw.githubusercontent.com itself serves everything as `text/plain`)

The BFF (`scholtz/AsaGoldBff`, `GET /ipfs/{hash}`) does this in parallel with the IPFS gateways and returns whichever answers first.

## Adding files

When a new token or coin is created, add its metadata JSON and pictures:

1. `npx ipfs-only-hash <file>` prints the hash; store the file as `{hash}.{ext}`
2. add `{hash}.meta.json` and the entry in `index.json`

`.gitattributes` disables line-ending conversion: a single changed byte changes the hash.

## Not mirrored

Two thumbnails referenced only by the unused draft `arc0003/gold-coin-1-10-oz-sn-1.json`
(`QmXFHvaPaQ6wguXqS6aTWNYs7d9aTqQSsF6vP7zebmUpye`, not minted on any network) could not be retrieved from IPFS:
`QmSoF4uD1nHEpaJYs1Qdiz29gN7mzdiafGNHWg5zNf1nKn`, `Qma7GHoewqe12Ua1qGM1Sb4sbx1AeA5P6aGhbEo2g8UTqw`.
