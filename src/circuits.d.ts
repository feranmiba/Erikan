declare module "stellar-confidential-token-sdk/circuits/*.json" {
  const circuit: { bytecode: string } & Record<string, unknown>;
  export default circuit;
}
