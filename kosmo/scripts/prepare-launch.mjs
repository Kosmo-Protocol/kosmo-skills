#!/usr/bin/env node
// Kosmo Protocol V5: prepare an UNSIGNED Instant Launch transaction.
// This script never signs, never sends, and never reads a private key.
// It mines the vanity salt, computes the start tick, simulates createLaunchV5,
// and prints an unsigned transaction for the agent's own wallet to sign.
//
// Usage (every required setting flag must be passed; the script fills nothing in by itself):
//   node prepare-launch.mjs --creator 0x... --chain 4663 --name "Example" --symbol EXMPL \
//     --supply 1000000000 --holder-bps 0 --burn-bps 0 --buy-fee-bps 100 --sell-fee-bps 100 \
//     --suffix fee [--quote 0x...] [--first-buy 0.01] [--creator-recipient 0x...] \
//     [--protect-window 30] [--max-tx-bps 50] [--max-total-bps 500] [--rpc https://...]

import { concat, createPublicClient, defineChain, encodeAbiParameters, encodeFunctionData, encodePacked, getAddress, http, isAddress, keccak256, parseAbi, parseUnits, zeroAddress } from "viem";
import { base, bsc, ink, mainnet } from "viem/chains";

const robinhood = defineChain({
  id: 4663, name: "Robinhood Chain",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.mainnet.chain.robinhood.com"] } },
});
const elysium = defineChain({
  id: 99901, name: "Elysium",
  nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.elysium.kinetiq.xyz"] } },
});

const ETH_RESERVE = 1391772000000000000n;
const BNB_RESERVE = 4390000000000000000n;
const HYPE_RESERVE = 58500000000000000000n;

// V5 stack. Robinhood Chain first.
const CHAINS = {
  4663:  { name: "Robinhood Chain", factory: "0x2F6275b7E22a8F794C8d670E5E8E05116bEfcF65", executor: "0xd8c651DCd92c291D04E8255b3b759C5a00E517d1", hook: "0x2f9abc69ae225B484D2C22343d6a2a2D571960Cc", feeSplitter: "0xa7A8630dE44Cf3288aE4c5fc728aa115077728D4", reserve: ETH_RESERVE, chain: robinhood, bankrSubmit: true },
  1:     { name: "Ethereum",        factory: "0x24976753169fb39919c1BF1e1E65e7f3EA0F0862", executor: "0xEFC534dc23141265bC35299F2D479f687e34696E", hook: "0xb86E7430f52f578672675A35260475519001A0CC", feeSplitter: "0xC3be6b688311fA05A9E46e5032aF2CF08f213b12", reserve: ETH_RESERVE, chain: mainnet,   bankrSubmit: true },
  56:    { name: "BNB Chain",       factory: "0xbd894713f0Ce4A9c1eD573289687c96a1bE67F6b", executor: "0x1e498B7354d88d0cF3f548eDdedF779a0D619572", hook: "0x3f330674ED5e43B78E8CcF493779A229ed4C60cc", feeSplitter: "0x1E0d8040E5651f9B0872e48d0f38028A712a00C8", reserve: BNB_RESERVE, chain: bsc,       bankrSubmit: true },
  8453:  { name: "Base",            factory: "0x28d15292bBBad35B278f7236604B7A1c2D11dcfF", executor: "0x38dCA8B59d8C4053e7d6549553324254B1e5166a", hook: "0xd68ae813A037f0CD9A3503aaC269fBE5679060Cc", feeSplitter: "0xEFC534dc23141265bC35299F2D479f687e34696E", reserve: ETH_RESERVE, chain: base,      bankrSubmit: true },
  57073: { name: "Ink",             factory: "0xEf10632a4fED22CB492227d86B295DA6c5F61122", executor: "0x53a8e730961Fdd1C94878eB1e90235B1Eb2E4377", hook: "0x554bcF333f8cA8c38eBd1615F93C3A86cDEAA0CC", feeSplitter: "0x57C7854621Af4f485f95187345C84Cef44f0BC79", reserve: ETH_RESERVE, chain: ink,       bankrSubmit: false },
  99901: { name: "Elysium",         factory: "0x742de3a198C4bC51a5F2Dc17b6778E9C2433B2D2", executor: "0xB53793176E5e20786a5F8ff8f650ad2140229C8F", hook: "0xA74C97e5975Cf7376A4453361A8d5845E8e3a0cC", feeSplitter: "0xcf59CCb4017EBB0740fe8931894AaB83ABCEdc13", reserve: HYPE_RESERVE, chain: elysium,   bankrSubmit: false },
};

const FACTORY_ABI = parseAbi([
  "struct ProtectionParams { uint32 windowSeconds; uint16 maxTxBps; uint16 maxTotalBps; }",
  "struct VanityParams { bytes32 salt; uint8 suffixLength; uint32 suffixValue; }",
  "function createLaunchV5(string name, string symbol, uint256 tokenSupply, uint256 holderShareBps, uint256 burnShareBps, uint256 creatorBuyFeeBps, uint256 creatorSellFeeBps, int24 startTick, address quoteAsset, uint256 minTokensOut, ProtectionParams protection, address creatorPayAsset, uint256 creatorPayAmount, address creatorRecipient, VanityParams vanity) payable returns (address token, address buybackAdapter)",
]);
const EXECUTOR_ABI = parseAbi(["function quoteAssetConfigs(address) view returns (bool approved, uint256 graduationThreshold, uint256 virtualReserve)"]);
// LauncherToken creation prefix, used to pull the per-chain CREATE2 init code out of the V5 factory runtime.
const TOKEN_CREATION_PREFIX = "6080604052346103e057610b6d80380380610019816103e4565b9283398101906060818303126103e057";

function extractTokenCreationCode(factoryBytecode) {
  const hex = factoryBytecode.startsWith("0x") ? factoryBytecode.slice(2) : factoryBytecode;
  const idx = hex.indexOf(TOKEN_CREATION_PREFIX);
  if (idx < 0) fail("Could not find LauncherToken creation code in the V5 factory runtime.");
  const strippedBytes = 2872;
  const stripped = hex.slice(idx, idx + strippedBytes * 2);
  const meta = hex.slice(idx + strippedBytes * 2);
  if (!meta.startsWith("a264697066735822")) fail("Unexpected LauncherToken metadata trailer in the V5 factory runtime.");
  // CBOR metadata is 51 bytes (0x0033) plus a 2 byte length field.
  const trailer = meta.slice(0, 53 * 2);
  if (!trailer.endsWith("0033")) fail("LauncherToken metadata length did not match the V5 factory runtime.");
  return "0x" + stripped + trailer;
}

function create2Address(factory, creator, salt, initCodeHash) {
  const derivedSalt = keccak256(encodePacked(["address", "bytes32"], [creator, salt]));
  const raw = keccak256(concat(["0xff", factory, derivedSalt, initCodeHash]));
  return getAddress("0x" + raw.slice(-40));
}

function mineVanitySalt(factory, creator, suffix, initCodeHash) {
  const want = suffix.toLowerCase();
  for (let i = 0; i < 5_000_000; i++) {
    const salt = ("0x" + i.toString(16).padStart(64, "0"));
    const address = create2Address(factory, creator, salt, initCodeHash);
    if (address.toLowerCase().endsWith(want)) return { salt, address, attempts: i + 1 };
  }
  fail("Vanity mining did not find a salt for suffix " + suffix + ".");
}

function fail(msg) { console.error(JSON.stringify({ ok: false, error: msg }, null, 2)); process.exit(1); }

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith("--")) fail("Unexpected argument: " + a);
  const key = a.slice(2);
  const val = process.argv[i + 1];
  if (val === undefined || val.startsWith("--")) fail("Missing value for --" + key);
  args[key] = val; i++;
}

const REQUIRED = ["creator", "chain", "name", "symbol", "supply", "holder-bps", "burn-bps", "buy-fee-bps", "sell-fee-bps", "suffix"];
const missing = REQUIRED.filter((k) => args[k] === undefined);
if (missing.length) fail("Missing required setting(s): " + missing.map((k) => "--" + k).join(", ") + ". These belong to the owner. Ask, or offer the suggestions in SKILL.md and get them confirmed.");

const chainId = Number(args.chain);
const c = CHAINS[chainId];
if (!c) fail("Unsupported --chain " + args.chain + ". Supported: 4663, 1, 56, 8453, 57073, 99901.");
if (!isAddress(args.creator)) fail("--creator must be a 0x address (the agent wallet that will sign).");
const creator = getAddress(args.creator.toLowerCase());

const intIn = (k, max, required = true) => {
  if (args[k] === undefined) {
    if (required) fail("Missing --" + k);
    return 0n;
  }
  if (!/^\d+$/.test(args[k])) fail("--" + k + " must be a whole number.");
  const v = Number(args[k]);
  if (v > max) fail("--" + k + " must be from 0 to " + max + ".");
  return BigInt(v);
};
const holder = intIn("holder-bps", 10000), burn = intIn("burn-bps", 10000);
const buyFee = intIn("buy-fee-bps", 1000), sellFee = intIn("sell-fee-bps", 1000);

if (!/^\d+$/.test(args.supply)) fail("--supply must be whole tokens, e.g. 1000000000.");
const supplyRaw = parseUnits(args.supply, 18);
if (supplyRaw < parseUnits("1000000", 18) || supplyRaw > parseUnits("1000000000000", 18)) fail("--supply must be between 1,000,000 and 1,000,000,000,000.");

const suffix = args.suffix.toLowerCase();
if (!/^[0-9a-f]{3,5}$/.test(suffix)) fail("--suffix must be 3 to 5 hex characters.");

let quote = zeroAddress;
if (args.quote && args.quote.toLowerCase() !== zeroAddress) {
  if (!isAddress(args.quote)) fail("--quote must be a 0x address.");
  quote = getAddress(args.quote.toLowerCase());
}
let value = 0n;
if (args["first-buy"] !== undefined) {
  if (!/^\d+(\.\d+)?$/.test(args["first-buy"])) fail("--first-buy must be a decimal amount of the native coin.");
  value = parseUnits(args["first-buy"], 18);
}
if (value > 0n && quote !== zeroAddress) fail("--first-buy only works with the native coin as quote.");

let creatorRecipient = zeroAddress;
if (args["creator-recipient"]) {
  if (!isAddress(args["creator-recipient"])) fail("--creator-recipient must be a 0x address.");
  creatorRecipient = getAddress(args["creator-recipient"].toLowerCase());
}

const windowSeconds = Number(intIn("protect-window", 600, false));
const maxTxBps = Number(intIn("max-tx-bps", 10000, false));
const maxTotalBps = Number(intIn("max-total-bps", 10000, false));
if (windowSeconds === 0) {
  if (maxTxBps !== 0 || maxTotalBps !== 0) fail("Opening caps need --protect-window from 10 to 600.");
} else {
  if (windowSeconds < 10) fail("--protect-window must be 0 (off) or from 10 to 600.");
  if (maxTxBps === 0 && maxTotalBps === 0) fail("A protection window needs --max-tx-bps and/or --max-total-bps.");
  if (maxTxBps !== 0 && maxTxBps < 10) fail("--max-tx-bps must be 0 (none) or at least 10 (0.1% of supply).");
  if (maxTxBps !== 0 && maxTotalBps !== 0 && maxTotalBps < maxTxBps) fail("--max-total-bps must be at least --max-tx-bps when both are set.");
}

const rpc = args.rpc || process.env["KOSMO_RPC_" + chainId] || c.chain.rpcUrls.default.http[0];
if (!rpc) fail("No RPC for " + c.name + ". Pass --rpc.");
const client = createPublicClient({ chain: c.chain, transport: http(rpc, { timeout: 20_000 }) });

try {
  let reserveRaw = c.reserve;
  if (quote !== zeroAddress) {
    const [approved, , virtualReserve] = await client.readContract({ address: c.executor, abi: EXECUTOR_ABI, functionName: "quoteAssetConfigs", args: [quote] });
    if (!approved) fail("Quote asset " + quote + " is not approved on " + c.name + ".");
    reserveRaw = virtualReserve;
  }

  const factoryCode = await client.getBytecode({ address: c.factory });
  if (!factoryCode) fail("No bytecode at V5 factory " + c.factory + " on " + c.name + ".");
  const tokenCreation = extractTokenCreationCode(factoryCode);
  const ctor = encodeAbiParameters(
    [{ type: "string" }, { type: "string" }, { type: "uint256" }],
    [args.name, args.symbol, supplyRaw],
  );
  const initCodeHash = keccak256(concat([tokenCreation, ctor]));
  const mined = mineVanitySalt(getAddress(c.factory), creator, suffix, initCodeHash);
  const token = mined.address;
  if (!token.toLowerCase().endsWith(suffix)) fail("Mined address " + token + " does not end with " + suffix + ".");

  // Start tick orientation rule from https://kosmoprotocol.com/docs/agents.md
  const quoteFirst = quote === zeroAddress || BigInt(quote) < BigInt(token);
  const ratio = quoteFirst ? Number(supplyRaw) / Number(reserveRaw) : Number(reserveRaw) / Number(supplyRaw);
  const startTick = Math.floor(Math.log(ratio) / Math.log(1.0001));

  const minTokensOut = value > 0n ? ((value * supplyRaw) / reserveRaw) / 4n : 0n;

  const protection = { windowSeconds, maxTxBps, maxTotalBps };
  const vanity = { salt: mined.salt, suffixLength: suffix.length, suffixValue: parseInt(suffix, 16) };
  const callArgs = [
    args.name, args.symbol, supplyRaw, holder, burn, buyFee, sellFee, startTick, quote, minTokensOut,
    protection, zeroAddress, 0n, creatorRecipient, vanity,
  ];
  const sim = await client.simulateContract({ address: c.factory, abi: FACTORY_ABI, functionName: "createLaunchV5", args: callArgs, account: creator, value });
  if (sim.result[0].toLowerCase() !== token.toLowerCase()) fail("Simulation created " + sim.result[0] + ", not the mined " + token + ". Do not send.");

  const data = encodeFunctionData({ abi: FACTORY_ABI, functionName: "createLaunchV5", args: callArgs });
  const out = {
    ok: true,
    chainId, chainName: c.name,
    creator,
    factory: getAddress(c.factory),
    executor: getAddress(c.executor),
    hook: getAddress(c.hook),
    feeSplitter: getAddress(c.feeSplitter),
    functionName: "createLaunchV5",
    predictedToken: token,
    startTick,
    quoteAsset: quote,
    creatorRecipient: creatorRecipient === zeroAddress ? creator : creatorRecipient,
    protection,
    simulation: "passed",
    unsignedTransaction: { from: creator, to: getAddress(c.factory), data, value: value.toString() },
    bankrSubmit: c.bankrSubmit
      ? { method: "POST", url: "https://api.bankr.bot/wallet/submit",
          body: { transaction: { to: getAddress(c.factory), chainId, data, value: value.toString(), gas: "9000000" }, description: "Kosmo launch " + args.symbol, waitForConfirmation: true } }
      : null,
    bankrNote: c.bankrSubmit ? "Submit only after the owner confirms the summary." : "Bankr does not list this chain for /wallet/submit. Sign unsignedTransaction with a wallet the agent already has.",
    summary: {
      name: args.name, symbol: args.symbol, tokenSupply: args.supply,
      holderShareBps: Number(holder), burnShareBps: Number(burn),
      creatorBuyFeeBps: Number(buyFee), creatorSellFeeBps: Number(sellFee),
      suffix, firstBuyWei: value.toString(),
      creatorRecipient: creatorRecipient === zeroAddress ? creator : creatorRecipient,
      protection,
    },
    nextSteps: [
      "Show summary, predictedToken and value to the owner and get a clear yes.",
      "Sign and send unsignedTransaction with the agent's own wallet. Kosmo never holds a key.",
      "Optional: the creator fee wallet may call registerCreatorSplit once, after confirmation.",
      "Sign the Kosmo metadata message with the launching wallet, then upload the logo and save metadata.",
    ],
  };
  console.log(JSON.stringify(out, null, 2));
} catch (e) {
  fail(e instanceof Error ? (e.shortMessage || e.message) : String(e));
}
