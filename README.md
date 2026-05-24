# nftbridges-metadata

Color-coded metadata for the OnChain Bridges V2 NFT bridge canary on
Base Sepolia + Solana devnet (Test Bridge NFT / TBNFT). Each token id
maps to a unique HSL hue via the golden-angle sequence so neighbouring
ids are visibly distinct.

## Canonical source = IPFS (content-addressed)

The metadata is pinned to IPFS so both chains reference the exact same,
immutable bytes (the CID changes if any file changes). Images are
**inline SVG data URIs** - self-contained inside each JSON, with no
external image host, so a token renders identically on every chain even
if any web host goes down.

- Pinned directory CID: `bafybeidpm7xhnt6bnbj3g6fb6aj6nuwj7vr32el4prmu5lpjnw3qdcgzou`
- On-chain base URI: `https://bafybeidpm7xhnt6bnbj3g6fb6aj6nuwj7vr32el4prmu5lpjnw3qdcgzou.ipfs.dweb.link/`
- Token uri pattern: `<base><id>.json` (e.g. `.../5.json`)
- Collection uri: `<base>collection.json`

Used by both base URIs (kept byte-identical via the shared CID):
- EVM (Base Sepolia TBNFT): `TBNFT.baseURI + tokenId + ".json"`
- Solana (asset program wrapped collection): `collection_info.base_uri + tokenId + ".json"`

The gateway host is swappable without re-pinning: because the CID is in
the URL, any IPFS gateway (or `ipfs://<CID>/`) serves the same content.
To move gateways, just call `setBaseURI` on EVM and update the Solana
`collection_info.base_uri` to the new gateway with the same CID.

## Re-pinning after a metadata change

1. Edit the JSON files here.
2. Put a Pinata JWT (V3 key, `Files: Write` permission) in `.env` as
   `PINATA_JWT=...` (this file is gitignored).
3. `node pin-to-ipfs.mjs` - uploads the directory, prints the new CID and
   the gateway base URL, and probes gateways to confirm resolution.
4. Repoint both chains' base URIs to the new CID (EVM `setBaseURI`,
   Solana `collection_info.base_uri`).
