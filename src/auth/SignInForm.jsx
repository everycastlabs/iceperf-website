import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import PropTypes from 'prop-types';

import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Layout } from '../layout/Layout';
import { Typography } from '../components/Typography';
import { authClient } from './client';
import { safeReturnTo } from './returnTo';

const LABELS = { google: 'Google', github: 'GitHub', passkey: 'a passkey', email: 'your email and password' };

const fetchSocial = async () => {
  const resp = await fetch(`${import.meta.env.VITE_API_BASE_URI}/api/sign-in-methods`);
  return resp.ok ? (await resp.json()).social : [];
};

// The space keeps the two apart for screen readers.
const LastUsed = () => (
  <>
    {' '}
    <span className='ml-1 rounded-full bg-ipblue-100 px-2 py-0.5 text-xs font-semibold text-ipblue-900'>Last used</span>
  </>
);

const Option = ({ lastUsed, children, ...props }) => (
  <Button className='w-full h-11' highlight={lastUsed} {...props}>
    {children}
    {lastUsed && <LastUsed />}
  </Button>
);

Option.propTypes = {
  lastUsed: PropTypes.bool,
  children: PropTypes.node,
};

export function SignInForm() {
  const params = new URLSearchParams(window.location.search);
  const returnTo = safeReturnTo(params.get('returnTo'));
  // Where the emails and Google or GitHub send people back to.
  const backHere = `${window.location.origin}${returnTo}`;

  const [mode, setMode] = useState(params.get('mode') === 'sign-up' ? 'sign-up' : 'sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(params.get('error') ? 'That sign-in did not work. Please try again.' : '');
  const [notice, setNotice] = useState('');

  const { data: social = [] } = useQuery({ queryKey: ['sign-in-methods'], queryFn: fetchSocial });

  const passkeys = !!window.PublicKeyCredential;
  const offered = ['email', ...social, ...(passkeys ? ['passkey'] : [])];
  // How this browser signed in last time, if that is still something we offer.
  const remembered = authClient.getLastUsedLoginMethod();
  const lastUsed = mode === 'sign-in' && offered.includes(remembered) ? remembered : null;

  const attempt = async (action) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch {
      setError('Something went wrong. Please try again.');
    }
    setBusy(false);
  };

  const changeMode = (next) => {
    setMode(next);
    setError('');
    setNotice('');
  };

  const submit = (ev) => {
    ev.preventDefault();
    attempt(async () => {
      if (mode === 'forgot') {
        const { error } = await authClient.requestPasswordReset({ email, redirectTo: `${window.location.origin}/reset-password` });
        if (error) {
          setError(error.message);
        } else {
          setNotice('If there is an account for that address, we have emailed it a link.');
        }
      } else if (mode === 'sign-up') {
        const { error } = await authClient.signUp.email({ email, password, name, callbackURL: backHere });
        if (error) {
          setError(error.message);
        } else {
          setNotice('Check your email for a link to confirm your address.');
        }
      } else {
        const { error } = await authClient.signIn.email({ email, password, callbackURL: backHere });
        if (error?.code === 'EMAIL_NOT_VERIFIED') {
          setNotice('Confirm your email address first. We have sent you a new link.');
        } else if (error) {
          setError(error.message);
        } else {
          window.location.assign(returnTo);
        }
      }
    });
  };

  const withSocial = (provider) => attempt(async () => {
    const { error } = await authClient.signIn.social({ provider, callbackURL: backHere, errorCallbackURL: `${window.location.origin}/login` });
    if (error) {
      setError(error.message);
    }
  });

  const withPasskey = () => attempt(async () => {
    const result = await authClient.signIn.passkey();
    if (result?.error) {
      setError('No passkey was used. Sign in another way, then add one in your settings.');
    } else {
      window.location.assign(returnTo);
    }
  });

  const form = (
    <form className='space-y-3' onSubmit={submit}>
      {mode === 'sign-up' && (
        <Input id='name' label='Name' placeholder='Name' autoComplete='name' required value={name} onChange={(ev) => setName(ev.target.value)} />
      )}
      <Input id='email' type='email' label='Email' placeholder='Email' autoComplete='email' required value={email} onChange={(ev) => setEmail(ev.target.value)} />
      {mode !== 'forgot' && (
        <Input
          id='password'
          type='password'
          label='Password'
          placeholder='Password'
          autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
          required
          value={password}
          onChange={(ev) => setPassword(ev.target.value)}
        />
      )}
      <Button type='submit' className='w-full h-11' highlight={!lastUsed || lastUsed === 'email'} disabled={busy}>
        {{ 'sign-in': 'Sign in', 'sign-up': 'Create account', forgot: 'Email me a link' }[mode]}
        {lastUsed === 'email' && <LastUsed />}
      </Button>
    </form>
  );

  // The way used last goes first.
  const others = mode === 'forgot' ? [] : offered
    .filter((method) => method !== 'email' && (mode === 'sign-in' || method !== 'passkey'))
    .sort((a, b) => (b === lastUsed) - (a === lastUsed));

  const buttons = others.length > 0 && (
    <div className='space-y-3'>
      {others.map((method) => (
        <Option key={method} lastUsed={method === lastUsed} disabled={busy} onClick={method === 'passkey' ? withPasskey : () => withSocial(method)}>
          {method === 'passkey' ? 'Sign in with a passkey' : `Continue with ${LABELS[method]}`}
        </Option>
      ))}
    </div>
  );

  const [first, second] = lastUsed === 'email' || !buttons ? [form, buttons] : [buttons, form];

  return (
    <Layout>
      <div className='mx-auto max-w-sm'>
        <Typography style='h3' className='text-center'>
          {{ 'sign-in': 'Log into your ICEPerf.com account', 'sign-up': 'Create your ICEPerf.com account', forgot: 'Reset your password' }[mode]}
        </Typography>
        {lastUsed && (
          <p className='mb-4 text-center text-sm text-gray-500 dark:text-neutral-400'>You last signed in with {LABELS[lastUsed]}.</p>
        )}

        <div className='mt-6'>{first}</div>
        {second && (
          <>
            <p className='my-4 text-center text-xs uppercase text-gray-400'>or</p>
            {second}
          </>
        )}

        <div aria-live='polite'>
          {error && <p className='mt-4 text-sm text-redBad'>{error}</p>}
          {notice && <p className='mt-4 text-sm text-gray-800 dark:text-neutral-200'>{notice}</p>}
        </div>

        <div className='mt-6 flex justify-between text-sm text-ipblue-900 dark:text-ipblue-100'>
          {mode === 'sign-in' ? (
            <>
              <button type='button' onClick={() => changeMode('sign-up')}>Create an account</button>
              <button type='button' onClick={() => changeMode('forgot')}>Forgotten your password?</button>
            </>
          ) : (
            <button type='button' onClick={() => changeMode('sign-in')}>Back to sign in</button>
          )}
        </div>
      </div>
    </Layout>
  );
}
