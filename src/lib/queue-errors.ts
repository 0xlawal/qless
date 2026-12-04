/** Convert raw Supabase/Postgres errors into messages safe for customers. */
export function friendlyQueueError(raw: string): string {
  const msg = raw.toLowerCase();
  if (msg.includes("gen_random_bytes") || msg.includes("pgcrypto"))
    return "Joining is temporarily unavailable — the shop needs one database setting enabled. Please try again in a few minutes.";
  if (msg.includes("queue is paused") || msg.includes("queue_paused"))
    return "This queue is paused right now. Please check with staff or try again later.";
  if (msg.includes("service is not available") || msg.includes("service_inactive"))
    return "That service isn't available right now. Please pick another one.";
  if (msg.includes("business not found"))
    return "We couldn't find that shop. Check the link and try again.";
  if (msg.includes("slot") && (msg.includes("taken") || msg.includes("overlap") || msg.includes("booked")))
    return "That time was just taken. Please pick another slot.";
  if (msg.includes("ticket not found") || msg.includes("invalid") || msg.includes("expired"))
    return "We couldn't find that ticket. Check the link and try again.";
  if (msg.includes("network") || msg.includes("fetch") || msg.includes("failed"))
    return "Connection problem. Check your internet and try again.";
  return "Something went wrong. Please try again.";
}
