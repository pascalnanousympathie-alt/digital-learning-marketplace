import { prepareCommissionPosting } from "../../_shared/commission-posting.js";
import { authenticateRequest, authErrorResponse } from "../../_shared/rbac.js";
import { readBoundedJson } from "../../_shared/http.js";
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const TX_HASH = /^0x[0-9a-fA-F]{64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN = "0x55d398326f99059fF775485246999027B3197955".toLowerCase();
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const MIN_CONFIRMATIONS = 12;
const MAX_RPC_RESPONSE_BYTES = 256 * 1024;
const RPC_TIMEOUT_MS = 10_000;

async function readRpcPayload(response) {
  const declared = response.headers.get("content-length");
  if (declared !== null) {
    if (!/^\\d+$/.test(declared) || !Number.isSafeInteger(Number(declared))) {
      try { await response.body?.cancel(); } catch { /* Reject malformed RPC response. */ }
    if (!/^[0-9]+$/.test(declared) || !Number.isSafeInteger(Number(declared))) {
    }
    if (Number(declared) > MAX_RPC_RESPONSE_BYTES) {
      try { await response.body?.cancel(); } catch { /* Reject oversized RPC response. */ }
      throw new Error("RPC response exceeded the configured size limit.");
    }
  }
  if (!response.body) throw new Error("RPC response is empty.");
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > MAX_RPC_RESPONSE_BYTES - total) {
        try { await reader.cancel(); } catch { /* Reject oversized RPC response. */ }
        throw new Error("RPC response exceeded the configured size limit.");
      }
      total += value.byteLength;
      chunks.push(value);
    }
  } catch (error) {
    if (String(error?.message || "").includes("configured size limit")) throw error;
    throw new Error("RPC response could not be read.");
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("RPC response is not valid UTF-8.");
  }
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error("RPC response JSON is invalid.");
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
      payload.jsonrpc !== "2.0" || payload.id !== 1 ||
      Object.hasOwn(payload, "error") && payload.error !== null ||
      !Object.hasOwn(payload, "result")) {
    throw new Error("RPC response does not match the JSON-RPC contract.");
  }
  return payload;
}

async function rpc(url, method, params) {
  let endpoint;
  try { endpoint = new URL(url); } catch { throw new Error("RPC endpoint is invalid."); }
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password) {
    throw new Error("RPC endpoint must use HTTPS without embedded credentials.");
  }
  const response = await fetch(endpoint.toString(), {
    method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({jsonrpc:"2.0",id:1,method,params}),
    signal:AbortSignal.timeout(RPC_TIMEOUT_MS)
  });
  if (!response.ok) {
    try { await response.body?.cancel(); } catch { /* The HTTP status already failed. */ }
    throw new Error("RPC unavailable");
  }
  const payload = await readRpcPayload(response);
  return payload.result;
}
function topicAddress(topic) { return typeof topic === "string" && /^0x[0-9a-f]{64}$/i.test(topic) ? `0x${topic.slice(-40)}`.toLowerCase() : ""; }
export async function onRequestPost({ request, env }) {
  let user;
  try { user = await authenticateRequest(request, env); } catch (error) { return authErrorResponse(error); }
  if (env.BSC_CHECKOUT_ENABLED !== "true" || env.BSC_LIVE_PAYMENTS_APPROVED !== "true") {
    return Response.json({ error: "La confirmation des paiements BNB est désactivée ou non autorisée sur cet environnement." }, {
      status: 503,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  }
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return Response.json({error:"Content-Type application/json requis."},{status:415});
  const parsed = await readBoundedJson(request, 4096);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: parsed.status, headers: { "Cache-Control": "no-store" } });
  const body = parsed.value;
  if (!body || typeof body !== "object" || Array.isArray(body) || !UUID.test(body.purchaseId || "") || !TX_HASH.test(body.transactionHash||"") || !ADDRESS.test(body.walletAddress||"")) return Response.json({error:"Identifiants de paiement invalides."},{status:400});
  try {
    const attempt=await env.DB.prepare(`SELECT c.id,c.purchase_id AS purchaseId,c.expected_amount_units AS expectedAmount,c.recipient_address AS recipient,c.token_contract AS tokenContract,c.status,c.transaction_hash AS transactionHash,c.sender_wallet_address AS senderWalletAddress,c.expires_at AS expiresAt,p.status AS purchaseStatus FROM crypto_payment_attempts c JOIN purchases p ON p.id=c.purchase_id WHERE c.purchase_id=? AND c.buyer_user_id=? LIMIT 1`).bind(body.purchaseId,user.id).first();
    if(!attempt)return Response.json({error:"Commande introuvable."},{status:404});
    if(attempt.status==="paid"||attempt.purchaseStatus==="paid")return Response.json({status:"paid"},{headers:{"Cache-Control":"no-store"}});
    if(attempt.status!=="pending"||attempt.purchaseStatus!=="pending")return Response.json({error:"Cette commande n'est plus payable."},{status:409});
    const receiptHash=body.transactionHash.toLowerCase();
    const sender=body.walletAddress.toLowerCase();
    if(attempt.transactionHash&&attempt.transactionHash.toLowerCase()!==receiptHash)return Response.json({error:"Une autre transaction est déjà associée à cette commande."},{status:409});
    if(attempt.senderWalletAddress&&attempt.senderWalletAddress.toLowerCase()!==sender)return Response.json({error:"Cette commande est associée à une autre adresse wallet."},{status:409});
    if(!attempt.transactionHash||!attempt.senderWalletAddress){
      const saved=await env.DB.prepare(`UPDATE crypto_payment_attempts SET transaction_hash=?,sender_wallet_address=?,updated_at=? WHERE id=? AND buyer_user_id=? AND status='pending' AND (transaction_hash IS NULL OR transaction_hash=?) AND (sender_wallet_address IS NULL OR lower(sender_wallet_address)=?) AND EXISTS(SELECT 1 FROM purchases WHERE id=? AND status='pending' AND buyer_user_id=?)`).bind(receiptHash,sender,new Date().toISOString(),attempt.id,user.id,receiptHash,sender,attempt.purchaseId,user.id).run();
      if(!saved?.meta?.changes){
        const current=await env.DB.prepare(`SELECT transaction_hash AS transactionHash,sender_wallet_address AS senderWalletAddress FROM crypto_payment_attempts WHERE id=? AND buyer_user_id=?`).bind(attempt.id,user.id).first();
        if(current?.transactionHash?.toLowerCase()!==receiptHash||current?.senderWalletAddress?.toLowerCase()!==sender)return Response.json({error:"Une autre transaction est déjà associée à cette commande."},{status:409});
      }
    }
    const rpcUrl=env.BSC_RPC_URL||"https://bsc-dataseed.bnbchain.org";
    if(await rpc(rpcUrl,"eth_chainId",[])!=="0x38")return Response.json({error:"Le RPC ne pointe pas vers BNB Smart Chain mainnet."},{status:503});
    const receipt=await rpc(rpcUrl,"eth_getTransactionReceipt",[receiptHash]);
    if(!receipt)return Response.json({status:"confirming",confirmations:0,required:MIN_CONFIRMATIONS},{status:202,headers:{"Cache-Control":"no-store"}});
    if(receipt.status!=="0x1"||receipt.transactionHash?.toLowerCase()!==receiptHash)return Response.json({error:"Transaction échouée ou hash incohérent."},{status:422});
    const minedBlock=await rpc(rpcUrl,"eth_getBlockByNumber",[receipt.blockNumber,false]);
    if(!minedBlock||typeof minedBlock.timestamp!=="string"||!/^0x[0-9a-f]+$/i.test(minedBlock.timestamp))return Response.json({error:"Horodatage du bloc indisponible."},{status:503});
    const minedAt=Number(BigInt(minedBlock.timestamp)*1000n);
    if(!Number.isFinite(minedAt))return Response.json({error:"Horodatage du bloc invalide."},{status:503});
    const latePayment=minedAt>Date.parse(attempt.expiresAt);
    if(receipt.blockHash&&minedBlock.hash&&receipt.blockHash.toLowerCase()!==minedBlock.hash.toLowerCase())return Response.json({error:"Bloc de reçu incohérent."},{status:422});
    const recipient=attempt.recipient.toLowerCase(), contract=attempt.tokenContract.toLowerCase(), expected=BigInt(attempt.expectedAmount);
    const matching=(receipt.logs||[]).filter(log=>log.address?.toLowerCase()===contract&&log.topics?.[0]?.toLowerCase()===TRANSFER_TOPIC&&topicAddress(log.topics?.[1])===sender&&topicAddress(log.topics?.[2])===recipient&&typeof log.data==="string"&&/^0x[0-9a-f]+$/i.test(log.data)&&BigInt(log.data)===expected);
    if(contract!==TOKEN||matching.length!==1)return Response.json({error:"Aucun transfert BEP-20 exact ne correspond à cette commande."},{status:422});
    const currentBlock=BigInt(await rpc(rpcUrl,"eth_blockNumber",[])), receiptBlock=BigInt(receipt.blockNumber);
    const confirmations=currentBlock>=receiptBlock?Number(currentBlock-receiptBlock+1n):0;
    if(confirmations<MIN_CONFIRMATIONS)return Response.json({status:"confirming",confirmations,required:MIN_CONFIRMATIONS},{status:202,headers:{"Cache-Control":"no-store"}});
    const now=new Date().toISOString();
    const commission = await prepareCommissionPosting(env.DB, attempt.purchaseId, user.id, now);
    const results=await env.DB.batch([
      env.DB.prepare(`UPDATE crypto_payment_attempts SET status='paid',updated_at=? WHERE id=? AND status='pending' AND transaction_hash=? AND lower(sender_wallet_address)=? AND EXISTS(SELECT 1 FROM purchases WHERE id=? AND status='pending' AND buyer_user_id=?)`).bind(now,attempt.id,receiptHash,sender,attempt.purchaseId,user.id),
      env.DB.prepare(`UPDATE purchases SET status='paid',paid_at=? WHERE id=? AND buyer_user_id=? AND status='pending' AND EXISTS(SELECT 1 FROM crypto_payment_attempts WHERE id=? AND status='paid' AND transaction_hash=?)`).bind(now,attempt.purchaseId,user.id,attempt.id,receiptHash),
      env.DB.prepare(`INSERT INTO audit_log(id,actor_user_id,action,resource_type,resource_id,metadata_json) SELECT ?,?,'crypto_payment_confirmed','purchase',?,? WHERE EXISTS(SELECT 1 FROM purchases WHERE id=? AND status='paid' AND paid_at=?)`).bind(crypto.randomUUID(),user.id,attempt.purchaseId,JSON.stringify({chainId:56,transactionHash:receiptHash,confirmations,latePayment}),attempt.purchaseId,now),
      ...commission.statements
    ]);
    if(!results?.[0]?.meta?.changes||!results?.[1]?.meta?.changes)return Response.json({error:"Paiement déjà traité ou cotation expirée; contactez le support si les fonds ont été transférés."},{status:409});
    return Response.json({status:"paid",confirmations,transactionHash:receiptHash,latePayment},{headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
  } catch { return Response.json({error:"Vérification blockchain momentanément indisponible."},{status:503,headers:{"Cache-Control":"no-store"}}); }
}
