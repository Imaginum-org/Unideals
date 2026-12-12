import axios from "../../../services/axiosInstance";

// Night Mart 🌙 (docs/features/night-mart.md). The server decides the block,
// the window and every limit; the client only asks.
const BASE = "/api/night";
const data = (r) => r.data?.data;

export const getNightStatus = () => axios.get(`${BASE}/status`).then(data);
export const listNightHostels = () => axios.get(`${BASE}/hostels`).then(data);
export const setNightHostel = (body) => axios.put(`${BASE}/hostel`, body).then(data);
export const requestHostelChange = (hostelId, file, { onUploadProgress } = {}) => {
  const form = new FormData();
  form.append("hostel_id", hostelId);
  form.append("proof", file, file.name || "hostel-id.jpg");
  return axios.post(`${BASE}/hostel/change-request`, form, { onUploadProgress, timeout: 60000 }).then(data);
};
export const cancelHostelChange = () => axios.delete(`${BASE}/hostel/change-request`).then(data);
export const updateNightPreferences = (body) => axios.patch(`${BASE}/preferences`, body).then(data);
export const acceptNightRules = (version) => axios.post(`${BASE}/rules/accept`, { version }).then(data);

export const getNightFeed = (params = {}) => axios.get(`${BASE}/feed`, { params }).then(data);
export const getMyNightPosts = (params = {}) => axios.get(`${BASE}/my-posts`, { params }).then(data);
// Every night chat I'm in, for Orders → Night Deals (role: buying | selling).
export const getMyNightDeals = (params = {}) => axios.get(`${BASE}/my-deals`, { params }).then(data);
export const getNightPost = (postId) => axios.get(`${BASE}/posts/${postId}`).then(data);
export const createNightPost = (body) => axios.post(`${BASE}/posts`, body).then(data);
export const updateNightPost = (id, body) => axios.patch(`${BASE}/posts/${id}`, body).then(data);
export const closeNightPost = (id) => axios.post(`${BASE}/posts/${id}/close`).then(data);
export const respondToNightPost = (id) => axios.post(`${BASE}/posts/${id}/respond`).then(data);
export const reportNightPost = (id, body) => axios.post(`${BASE}/posts/${id}/report`, body).then(data);

export const markNightDone = (conversationId, qty) =>
  axios.post(`${BASE}/threads/${conversationId}/done`, qty ? { qty } : {}).then(data);
export const cancelNightThread = (conversationId) => axios.post(`${BASE}/threads/${conversationId}/cancel`).then(data);
export const reportNightNoShow = (conversationId) => axios.post(`${BASE}/threads/${conversationId}/no-show`).then(data);

/** Message + code (+ opensAt / limit ...) of a failed night request. */
export const nightErrorOf = (err, fallback = "Something went wrong. Please try again.") => {
  const body = err?.response?.data || {};
  return { message: body.message || fallback, code: body.code || null, opensAt: body.opensAt || null, status: err?.response?.status || 0 };
};
