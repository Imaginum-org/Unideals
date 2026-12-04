// Night Mart 🌙 live feed. The client never names a block: the server works
// out the room from the account, after the same checks the REST API makes.
import { assertNightUsable, loadNightContext } from "../services/nightMart.service.js";
import { feedKeyFor, nightRoom } from "../utils/nightMart.js";

const leaveNightRooms = (socket) => {
  for (const room of socket.rooms) if (room.startsWith("night:")) socket.leave(room);
};

export const registerNightMartHandlers = (socket) => {
  socket.on("night:join", async (_payload, ack) => {
    if (typeof ack !== "function") ack = typeof _payload === "function" ? _payload : null;
    const now = Date.now();
    if (now - (socket._lastNightJoin || 0) < 1000) {
      ack?.({ ok: false, error: "Too fast" });
      return;
    }
    socket._lastNightJoin = now;
    try {
      const ctx = await loadNightContext(socket.userId);
      assertNightUsable(ctx, { requireOpen: false });
      leaveNightRooms(socket);
      socket.join(nightRoom(feedKeyFor(ctx.hostel)));
      ack?.({ ok: true });
    } catch (error) {
      leaveNightRooms(socket);
      ack?.({ ok: false, code: typeof error?.code === "string" ? error.code : null });
    }
  });

  socket.on("night:leave", () => leaveNightRooms(socket));
};

export default registerNightMartHandlers;
