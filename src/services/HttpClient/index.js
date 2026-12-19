import axios from "axios";
import DeviceInfo from 'react-native-device-info';
import {deviceInfo} from '../../assets/deviceInfo';
import {baseUrl} from '../../constants/url';
import { currentLanguage } from '../language';
import { getAuthToken, isSessionExpired, refreshToken, signOut } from '../api/auth';
import dispatch from "../../utils/dispatch/dispatch";
import {
  dataAPIFailure,
  dataAPIRequest,
  dataAPISuccess,
} from '../../state/data';
import {isEmpty} from "lodash";
import {show_toast} from "../../state/snackbars";
import {toastMessageTypes} from "../../state/snackbars/types";


const requestConfig = {
  baseURL: baseUrl,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
};

const HttpClient = axios.create(requestConfig);

const handleRequest = async config => {
  const token = await getAuthToken();
  dispatch(
    dataAPIRequest({
      endpoint: `${config?.method} ${config?.url}`,
      params: config?.params,
    }),
  );
  if (config.headers) {
    // The backend picks the response language from Accept-Language (or ?lang=).
    config.headers['Accept-Language'] = currentLanguage();
    try {
      const res = await DeviceInfo.getUniqueId();
      if (deviceInfo.ios) {
        config.headers.guid_id = res;
      } else {
        config.headers.app_id = res;
      }
    } catch (deviceError) {
      console.error('Failed to get unique ID:', deviceError);
    }
    if (!isEmpty(token)) {

      config.headers.Authorization = `Bearer ${token}`;
    }
  }

  return config;
};

const handleResponse = response => {
  dispatch(
      dataAPISuccess({
        endpoint: `${response?.config?.method} ${response?.config?.url}`,
        response: response?.data?.message,
      }),
  );
  return response;
};

const handleError = async error => {
  const status = error?.response?.status;
  const originalRequest = error?.config;

  // The backend answers 403 "Access token invalid or expired": get a new access
  // token and replay the request once. The request interceptor reads the new
  // token from storage, so the replay carries it. A 403 on a request sent
  // without a token (sign-in, verify) is not an expired session.
  const sentToken = Boolean(originalRequest?.headers?.Authorization);
  if (status === 403 && sentToken && !originalRequest._retry) {
    originalRequest._retry = true;
    try {
      await refreshToken();
      return HttpClient(originalRequest);
    } catch (tokenRefreshError) {
      if (__DEV__) console.log('token refresh:', tokenRefreshError?.response?.status ?? tokenRefreshError?.message);
      if (isSessionExpired(tokenRefreshError)) {
        await signOut();
      }
    }
  }

  dispatch(
      dataAPIFailure({
        endpoint: `${error?.config?.method} ${error?.config?.url}`,
      }),
  );
  // Requests sent with `silent: true` (RTK Query reads) show their own error
  // state, so they skip the global toast.
  if (!originalRequest?.silent) {
    dispatch(
      show_toast({
        message: 'Ops, something went wrong',
        type: toastMessageTypes.ERROR,
      }),
    );
  }
  // Method, URL and status only: the request and reply can carry tokens.
  if (__DEV__) console.log(`${originalRequest?.method} ${originalRequest?.url}: ${status}`);

  return Promise.reject(error);
};

HttpClient.interceptors.request.use(handleRequest);

HttpClient.interceptors.response.use(handleResponse, handleError);

export default HttpClient;