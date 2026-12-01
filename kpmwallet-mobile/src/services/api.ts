
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { LocalizedAlert } from '../components/LocalizedAlert';
import navigationRef from '../navigation/navigationRef';

let handlingExpiredSession = false;

const api = axios.create({
  baseURL: 'http://192.168.0.32:3000',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const resolveApiImageUrl = (imageUrl?: string | null) => {
  if (!imageUrl) return null;
  if (/^https?:\/\//i.test(imageUrl)) return imageUrl;
  return `${api.defaults.baseURL?.replace(/\/$/, '')}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`;
};

// Attach JWT automatically to API requests
api.interceptors.request.use(
  async (config) => {
    const isAuthRequest = config.url?.includes('/auth/');
    const token = isAuthRequest
      ? null
      : await SecureStore.getItemAsync('access_token');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const hasAuthHeader = Boolean(error.config?.headers?.Authorization);

    if (error.response?.status === 401 && hasAuthHeader && !handlingExpiredSession) {
      handlingExpiredSession = true;

      try {
        await SecureStore.deleteItemAsync('access_token');
      } catch {}

      LocalizedAlert.setExpiredSessionActive(true);

      if (navigationRef.isReady()) {
        navigationRef.resetRoot({
          index: 0,
          routes: [{ name: 'Auth', params: { screen: 'RoleSelect' } }],
        });
      }

      LocalizedAlert.alert(
        'Session expired',
        'Your session has expired. Please log in again to continue using the app.',
        [{ text: 'OK', onPress: () => {
          handlingExpiredSession = false;
          LocalizedAlert.setExpiredSessionActive(false);
        } }],
        { cancelable: false },
      );
    }

    return Promise.reject(error);
  },
);

export default api;
