import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { acquireSocket, releaseSocket } from "../../../services/realtime.js";
import { getNightFeed, getNightStatus } from "../api/nightMartApi.js";

/**
 * Night Mart status: open/closed, my block, what's blocking me.
 * Re-fetched when staff change something (night:status), when the tab comes
 * back, and right when the window opens or closes. Countdowns use the
 * server's clock (`skew`), never the phone's.
 */
export const useNightStatus = ({ enabled = true } = {}) => {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);
  const [skew, setSkew] = useState(0);
  const inflight = useRef(null);

  const refresh = useCallback(async () => {
    if (!enabled) return null;
    if (inflight.current) return inflight.current;
    const p = (async () => {
      try {
        const s = await getNightStatus();
        if (s?.serverNow) setSkew(new Date(s.serverNow).getTime() - Date.now());
        setStatus(s);
        setError(null);
        return s;
      } catch (err) {
        setError(err?.response?.data?.message || "Couldn't load Night Deals.");
        return null;
      } finally {
        setLoading(false);
        inflight.current = null;
      }
    })();
    inflight.current = p;
    return p;
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    const onVisible = () => !document.hidden && refresh();
    document.addEventListener("visibilitychange", onVisible);
    const socket = acquireSocket();
    const onStatus = () => refresh();
    socket.on("night:status", onStatus);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      socket.off("night:status", onStatus);
      releaseSocket(socket);
    };
  }, [enabled, refresh]);

  // Flip open/closed on time without a reload (for students: an admin's
  // isOpen is always true, so follow publicOpen).
  useEffect(() => {
    if (!status?.enabled) return undefined;
    const open = status.publicOpen ?? status.isOpen;
    const next = open ? status.closesAt : status.opensAt;
    if (!next) return undefined;
    const ms = new Date(next).getTime() - (Date.now() + skew);
    if (ms <= 0 || ms > 24 * 3600 * 1000) return undefined;
    const t = setTimeout(refresh, ms + 1500);
    return () => clearTimeout(t);
  }, [status, skew, refresh]);

  return { status, setStatus, loading, error, refresh, skew };
};

const gateKey = (userId) => `unideals:block-gate:${userId}`;
const readGate = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return "unavailable"; // storage blocked: don't ask on every page
  }
};

/**
 * The one-time "which block do you live in?" step after campus and gender
 * (MainLayout). Asked only when the campus has Night Deals on, the student
 * has no block and hasn't said they're a day scholar. Picking, skipping or
 * "I don't live in a hostel" are remembered per account on this device.
 */
export const useStartBlockGate = ({ enabled, userId }) => {
  const key = userId ? gateKey(userId) : null;
  const [, setTick] = useState(0);
  const active = Boolean(enabled && key && !readGate(key));
  const { status } = useNightStatus({ enabled: active });
  const needs = Boolean(status?.enabled && status.blockers?.includes("HOSTEL_REQUIRED") && !status.dayScholar);

  const finish = useCallback(
    (why = "done") => {
      if (!key) return;
      try {
        localStorage.setItem(key, String(why));
      } catch {
        /* private mode: asked again next visit */
      }
      setTick((t) => t + 1);
    },
    [key],
  );

  // Already has a block or said day scholar: nothing to ask, ever.
  const settled = Boolean(status?.enabled && !needs);
  useEffect(() => {
    if (active && settled) finish("not-needed");
  }, [active, settled, finish]);

  return { show: active && needs, finish };
};

/** Server-clock "now", ticking every `everyMs`. */
export const useServerNow = (skew = 0, everyMs = 1000) => {
  const [now, setNow] = useState(() => Date.now() + skew);
  useEffect(() => {
    setNow(Date.now() + skew);
    const t = setInterval(() => setNow(Date.now() + skew), everyMs);
    return () => clearInterval(t);
  }, [skew, everyMs]);
  return now;
};

const upsert = (list, post) => {
  const i = list.findIndex((p) => p._id === post._id);
  if (i === -1) return [post, ...list];
  const copy = list.slice();
  // Socket payloads don't know who's looking: keep my own view fields.
  copy[i] = { ...copy[i], ...post, isMine: copy[i].isMine || post.isMine, myThreadId: copy[i].myThreadId ?? post.myThreadId ?? null };
  return copy;
};

/**
 * My block's live feed. The server puts this socket in the right room
 * (night:join carries no block), and REST stays the source of truth.
 */
export const useNightFeed = ({ enabled, type = "all", category = "", q = "", meId = null }) => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  // Same filters as the products page: type tab, category tile, search.
  const query = q.trim();
  const params = useMemo(
    () => ({ ...(type === "all" ? {} : { type }), ...(category ? { category } : {}), ...(query ? { q: query } : {}) }),
    [type, category, query],
  );
  const filterRef = useRef({ type, category, query });
  filterRef.current = { type, category, query };
  const meRef = useRef(meId);
  meRef.current = meId;

  const load = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const res = await getNightFeed(params);
      setPosts(res?.posts || []);
      setNextCursor(res?.nextCursor || null);
      setError(null);
    } catch (err) {
      setError(err?.response?.data || { message: "Couldn't load the feed." });
    } finally {
      setLoading(false);
    }
  }, [enabled, params]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await getNightFeed({ ...params, cursor: nextCursor });
      setPosts((prev) => [...prev, ...(res?.posts || []).filter((p) => !prev.some((x) => x._id === p._id))]);
      setNextCursor(res?.nextCursor || null);
    } catch {
      // keep what we have
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore, params]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!enabled) return undefined;
    const socket = acquireSocket();
    const join = () => socket.emit("night:join", {}, () => {});
    const onNew = (post) => {
      if (!post?._id) return;
      const f = filterRef.current;
      if (f.type !== "all" && post.type !== f.type) return;
      if (f.category && post.category !== f.category) return;
      if (f.query && !String(post.title || "").toLowerCase().includes(f.query.toLowerCase())) return;
      const mine = Boolean(meRef.current && post.author?._id === String(meRef.current));
      setPosts((prev) => upsert(prev, { ...post, isMine: mine }));
    };
    const onUpdate = (patch) => {
      if (!patch?._id) return;
      setPosts((prev) => (prev.some((p) => p._id === patch._id) ? upsert(prev, patch) : prev));
    };
    const onRemove = ({ postId } = {}) => setPosts((prev) => prev.filter((p) => p._id !== postId));
    join();
    socket.on("connect", join);
    socket.on("night:post:new", onNew);
    socket.on("night:post:update", onUpdate);
    socket.on("night:post:remove", onRemove);
    // Safety net while the socket is down or a room join was missed.
    const poll = setInterval(() => !document.hidden && load(), socket.connected ? 60000 : 15000);
    return () => {
      socket.emit("night:leave");
      socket.off("connect", join);
      socket.off("night:post:new", onNew);
      socket.off("night:post:update", onUpdate);
      socket.off("night:post:remove", onRemove);
      clearInterval(poll);
      releaseSocket(socket);
    };
  }, [enabled, load]);

  // Expired cards drop off locally even before the server job runs.
  useEffect(() => {
    if (!posts.length) return undefined;
    const t = setInterval(() => {
      const now = Date.now();
      setPosts((prev) => {
        const next = prev.filter((p) => !p.expires_at || new Date(p.expires_at).getTime() > now);
        return next.length === prev.length ? prev : next;
      });
    }, 30000);
    return () => clearInterval(t);
  }, [posts.length]);

  return { posts, setPosts, loading, error, reload: load, loadMore, nextCursor, loadingMore };
};
