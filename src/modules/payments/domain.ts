export function quote(
  unitPriceCop: number,
  guests: number,
  commissionBps: number,
) {
  if (
    !Number.isSafeInteger(unitPriceCop) ||
    unitPriceCop <= 0 ||
    !Number.isInteger(guests) ||
    guests < 1 ||
    guests > 50 ||
    !Number.isInteger(commissionBps) ||
    commissionBps < 0 ||
    commissionBps > 10000
  )
    throw new Error("Invalid monetary input");
  const totalCop = unitPriceCop * guests;
  if (!Number.isSafeInteger(totalCop) || totalCop > 2147483647)
    throw new Error("Amount exceeds storage limit");
  const commissionCop = Math.round((totalCop * commissionBps) / 10000);
  return {
    unitPriceCop,
    guests,
    totalCop,
    commissionBps,
    commissionCop,
    providerAmountCop: totalCop - commissionCop,
  };
}
export interface PaymentGateway {
  createCheckout(input: {
    bookingId: string;
    amountCop: number;
    idempotencyKey: string;
  }): Promise<{ reference: string; checkoutUrl: string }>;
  verifyWebhook(
    rawBody: string,
    signature: string,
  ): Promise<{
    externalId: string;
    reference: string;
    amountCop: number;
    currency: "COP";
    status: "SUCCEEDED" | "FAILED";
  }>;
  refund(input: {
    reference: string;
    amountCop: number;
    idempotencyKey: string;
  }): Promise<{ reference: string }>;
}
