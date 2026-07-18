export const SEP_TOKEN_URL = "https://sep.shaparak.ir/onlinepg/onlinepg";
export const SEP_SEND_TOKEN_URL = "https://sep.shaparak.ir/OnlinePG/SendToken";
export const SEP_VERIFY_URL =
  "https://sep.shaparak.ir/verifyTxnRandomSessionkey/ipg/VerifyTransaction";

export function createSepTokenPayload({
  terminalId,
  amountRials,
  resNumber,
  callbackUrl,
  cellNumber,
}: {
  terminalId: string;
  amountRials: number;
  resNumber: string;
  callbackUrl: string;
  cellNumber: string;
}) {
  return {
    action: "token",
    TerminalId: terminalId,
    Amount: amountRials,
    ResNum: resNumber,
    RedirectUrl: callbackUrl,
    CellNumber: cellNumber,
  };
}

export function createSepVerificationPayload(
  refNum: string,
  terminalId: string,
) {
  return {
    RefNum: refNum,
    TerminalNumber: terminalId,
  };
}

export function isSuccessfulSepVerification(
  response: Record<string, unknown> | null,
): boolean {
  return response?.ResultCode === 0;
}
