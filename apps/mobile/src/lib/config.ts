import { Platform } from 'react-native';

// iOS simulator can use localhost; physical devices should use LAN IP.
const DEFAULT_API_URL =
  Platform.OS === 'ios' ? 'http://localhost:8000' : 'http://10.0.2.2:8000';
const DEFAULT_WS_URL =
  Platform.OS === 'ios' ? 'ws://localhost:8000' : 'ws://10.0.2.2:8000';

export const API_URL = DEFAULT_API_URL;
export const WS_URL = DEFAULT_WS_URL;
