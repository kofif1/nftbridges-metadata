# nftbridges-metadata

Color-coded metadata for the OnChain Bridges V2 NFT bridge canary on
Base Sepolia + Solana devnet (Test Bridge NFT / TBNFT). Each token id
maps to a unique HSL hue via the golden-angle sequence so neighbouring
ids are visibly distinct.

Used by both base URIs:
- EVM (Base Sepolia TBNFT): `TBNFT.baseURI + tokenId + ".json"`
- Solana (asset program wrapped collection): `collection_info.base_uri + tokenId + ".json"`

So bridging an NFT shows the same colour on both sides.
