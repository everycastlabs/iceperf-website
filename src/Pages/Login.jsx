import { useLocation } from '@tanstack/react-router';

import { Button } from '../components/Button';
import { Layout } from '../layout/Layout';
import { Typography } from '../components/Typography';
import { useUserContext } from '../contexts/userContext';
import { isBetterAuth } from '../auth';
import { SignInForm } from '../auth/SignInForm';

export function Login() {
  return isBetterAuth ? <SignInForm /> : <HostedLogin />;
}

// WorkOS has its own sign-in page.
function HostedLogin() {
  const { isLoading, signIn } = useUserContext();
  const location = useLocation();

  return (
    <Layout>
      <Typography style='h2'>Log into your ICEPerf.com account</Typography>
      <Button
        onClick={() => signIn({
          context: location.search.context ?? undefined,
          state: { returnTo: location.pathname },
        })}
        disabled={isLoading}
      >
        Login
      </Button>
    </Layout>
  );
}
