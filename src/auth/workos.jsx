import { AuthKitProvider, useAuth as useAuthKit } from '@workos-inc/authkit-react';
import PropTypes from 'prop-types';
import { decodeJwt } from 'jose';

export const AuthProvider = ({ children }) => (
  <AuthKitProvider clientId={import.meta.env.VITE_WORKOS_CLIENT_ID} devMode={true}>
    {children}
  </AuthKitProvider>
);

AuthProvider.propTypes = {
  children: PropTypes.node,
};

// WorkOS writes what someone has paid for into their token.
const getEntitlements = async (accessToken) => decodeJwt(accessToken)?.entitlements ?? [];

export const useAuth = () => ({ ...useAuthKit(), getEntitlements });
