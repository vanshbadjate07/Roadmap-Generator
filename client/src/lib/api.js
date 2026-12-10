import axios from 'axios';
import { auth } from '../firebase';

const api = axios.create({
    baseURL: `${import.meta.env.VITE_API_URL || ''}/api`,
    timeout: 30000,
});

// Every request carries the signed-in user's Firebase token, so pages never handle tokens themselves.
api.interceptors.request.use(async (config) => {
    const user = auth.currentUser;
    if (user) config.headers.Authorization = `Bearer ${await user.getIdToken()}`;
    return config;
});

export const isCancelled = (err) => axios.isCancel(err) || err?.code === 'ERR_CANCELED';

export const errorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
    if (err?.response?.data?.error) return err.response.data.error;
    if (err?.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.';
    if (err?.request && !err.response) return "Can't reach the server. Check your connection and try again.";
    return fallback;
};

export default api;
