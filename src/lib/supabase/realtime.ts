/**
 * Status callback for `channel.subscribe()` that runs `refresh` each time the live connection
 * comes back. Changes made while it was down are never replayed, so the page has to refetch.
 */
export function onReconnect(refresh: () => void) {
  let connected = false;
  return (status: string) => {
    if (status !== "SUBSCRIBED") return;
    if (connected) refresh();
    connected = true;
  };
}
