// The night thread state the API returns ({ status, doneBy, doneQty,
// readOnlyAfter }) in the shape of a conversation's `night` field.
export const getNightThreadState = (state = {}) => ({
  ...(state.status ? { status: state.status } : {}),
  ...(Array.isArray(state.doneBy) ? { done_by: state.doneBy } : {}),
  ...(state.doneQty !== undefined ? { done_qty: state.doneQty } : {}),
  ...(state.readOnlyAfter !== undefined ? { read_only_after: state.readOnlyAfter } : {}),
});
