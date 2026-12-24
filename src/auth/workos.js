import { AuthKitProvider, useAuth as useAuthKit } from '@workos-inc/authkit-react';
import { createElement } from 'react';
import PropTypes from 'prop-types';
import { decodeJwt } from 'jose';

// Plain .js: this file exports a hook too, which a component file should not.
export const AuthProvider = ({ children }) =>
  createElement(AuthKitProvider, { clientId: import.meta.env.VITE_WORKOS_CLIENT_ID, devMode: true }, children);

AuthProvider.propTypes = {
  children: PropTypes.node,
};

// WorkOS writes what someone has paid for into their token.
const getEntitlements = async (accessToken) => decodeJwt(accessToken)?.entitlements ?? [];

export const useAuth = () => ({ ...useAuthKit(), getEntitlements });
