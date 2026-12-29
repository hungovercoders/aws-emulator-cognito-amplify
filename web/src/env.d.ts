interface ImportMetaEnv {
  readonly VITE_USER_POOL_ID: string;
  readonly VITE_USER_POOL_CLIENT_ID: string;
  /** Set only locally, to reach the emulator. Empty means Cognito itself. */
  readonly VITE_USER_POOL_ENDPOINT?: string;
  readonly VITE_API_URL: string;
}
