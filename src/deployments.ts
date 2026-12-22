export const TESTNET = {
  rpcUrl: "https://soroban-testnet.stellar.org",
  passphrase: "Test SDF Network ; September 2015",
  friendbot: "https://friendbot.stellar.org",
  auditorId: 0,
  contracts: {
    token: "CCHXDQOS5ZULT56HBHTURBGBZEB32A47O25PCPVGWYLDH5RDC6OYJWD5",
    verifier: "CCKP6V2F4JAGQKWI6MR6VMD5Q724ZQR54XIF4PVDRQAYMQQ2F34TB2EF",
    auditor: "CA6MTNOC3NGLNYILFKTXLCRJACBENEMO2FF6BYRALJOYIVKV45IWWJYK",
  },
  paybookContractId: "CDIZS6SKLZR4QIX7JU2SNASTVUQUSUVHOZA6AEXOSBBX5PBPW7P7NAG4",
  deployedAtLedger: 6227790,
} as const;

/** Published demo auditor secret for auditor 0 on the shared testnet token. */
export const AUDITOR_SECRET = 0x170362dadcd2d53d47da38556a13ae04f12164d0726d0042d8170c990fcddc17n;
