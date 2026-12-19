let handler = null;

export const listenMapPick = next => {
  handler = next;
  return () => {
    if (handler === next) {
      handler = null;
    }
  };
};

// `pick`: { address, latitude, longitude } (the coordinates may be missing).
export const confirmMapPick = pick => {
  if (handler) {
    handler(pick);
  }
};
