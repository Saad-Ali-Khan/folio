export const DISPATCH_TEMPLATE_NAME = "folio_order_dispatched_v1";
export const DISPATCH_TEMPLATE_LANGUAGE = "en";
export const DISPATCH_TEMPLATE_BODY = "Your Folio order #{{1}} has been dispatched. Courier: {{2}}. Tracking number: {{3}}. Keep this message for your delivery reference.";
export function dispatchText(orderId: number, courier: string, tracking: string) {
  return `Your Folio order #${orderId} has been dispatched. Courier: ${courier}. Tracking number: ${tracking}. Keep this message for your delivery reference.`;
}
