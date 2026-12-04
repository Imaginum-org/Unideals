import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "../../../components/ui/toast.js";
import { closeNightPost, nightErrorOf, respondToNightPost } from "../api/nightMartApi.js";

const GONE = ["NIGHT_POST_CLOSED", "NIGHT_POST_NOT_FOUND"];

/**
 * Reply to a post (opens, or reopens, the private night chat) and close my
 * own post. Shared by the grid cards and the post page.
 * `onGone(post)` runs when the post turned out to be closed or removed.
 */
export const useNightActions = ({ onGone, onClosed } = {}) => {
  const navigate = useNavigate();
  const [respondingId, setRespondingId] = useState(null);
  const [closingId, setClosingId] = useState(null);

  const respond = useCallback(
    async (post) => {
      if (!post?._id) return;
      if (post.myThreadId) {
        navigate(`/chat?conversation=${post.myThreadId}`);
        return;
      }
      setRespondingId(post._id);
      try {
        const res = await respondToNightPost(post._id);
        navigate(`/chat?conversation=${res.conversationId}`);
      } catch (err) {
        const e = nightErrorOf(err);
        toast.error(e.message);
        if (GONE.includes(e.code)) onGone?.(post);
      } finally {
        setRespondingId(null);
      }
    },
    [navigate, onGone],
  );

  const close = useCallback(
    async (post) => {
      if (!post?._id) return;
      setClosingId(post._id);
      try {
        await closeNightPost(post._id);
        toast.success("Post closed.");
        onClosed?.(post);
      } catch (err) {
        toast.error(nightErrorOf(err).message);
      } finally {
        setClosingId(null);
      }
    },
    [onClosed],
  );

  return { respond, close, respondingId, closingId };
};
