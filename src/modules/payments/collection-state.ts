export function paymentCollectionState(onlinePaymentsEnabled = false) {
  // Capability must change only when a real gateway implementation is ready.
  const paymentIntegrationReady = false;
  return {
    onlinePaymentsEnabled,
    paymentIntegrationReady,
    onlinePaymentsActive: onlinePaymentsEnabled && paymentIntegrationReady,
  };
}
